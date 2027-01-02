/**
 * Verified Gray–Scott reaction-diffusion.
 * Karl Sims 9-point stencil, periodic bounds, RGBA16F when half-float
 * colour buffers exist. Packed 16-bit fallback otherwise. Never raw 8-bit state.
 */

import { FULLSCREEN_VS, compileProgram, drawQuad } from "./gl-utils.js";
import { detectHalfFloat } from "./fbo-pool.js";

export const RD_DEFAULTS = {
  du: 0.85,
  dv: 0.42,
  feed: 0.0545,
  kill: 0.062,
  dt: 1.0,
};

export function clampDt(dt) {
  const n = Number(dt);
  if (!Number.isFinite(n)) return 1;
  return Math.min(1.1, Math.max(0.1, n));
}

export function aspectGrid(cssW, cssH, shortEdge) {
  const aspect = cssW / Math.max(1, cssH);
  if (aspect >= 1) {
    const h = shortEdge;
    const w = Math.max(shortEdge, Math.round(shortEdge * aspect));
    return { width: w, height: h };
  }
  const w = shortEdge;
  const h = Math.max(shortEdge, Math.round(shortEdge / aspect));
  return { width: w, height: h };
}

function hash21(px, py) {
  const n = Math.sin(px * 127.1 + py * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function valueNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let fx = x - ix;
  let fy = y - iy;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const a = hash21(ix, iy);
  const b = hash21(ix + 1, iy);
  const c = hash21(ix, iy + 1);
  const d = hash21(ix + 1, iy + 1);
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}

function smoothstep(e0, e1, x) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

export function seedCpu(n, seed = 1) {
  const u = new Float64Array(n * n);
  const v = new Float64Array(n * n);
  const ox = (seed % 97) * 0.137;
  const oy = ox;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const uvx = (x + 0.5) / n + ox;
      const uvy = (y + 0.5) / n + oy;
      const noise =
        valueNoise(uvx * 14, uvy * 14) * 0.65 + valueNoise(uvx * 34 + 7, uvy * 34 + 7) * 0.35;
      const vv = smoothstep(0.58, 0.78, noise) * 0.55;
      const i = y * n + x;
      v[i] = vv;
      u[i] = 1 - vv;
    }
  }
  return { u, v };
}

function lapAt(field, n, x, y) {
  const xm = (x + n - 1) % n;
  const xp = (x + 1) % n;
  const ym = (y + n - 1) % n;
  const yp = (y + 1) % n;
  const c = field[y * n + x];
  return (
    -c +
    0.2 * (field[y * n + xm] + field[y * n + xp] + field[ym * n + x] + field[yp * n + x]) +
    0.05 *
      (field[ym * n + xm] +
        field[ym * n + xp] +
        field[yp * n + xm] +
        field[yp * n + xp])
  );
}

export function stepCpu(u, v, n, params = {}) {
  const duC = params.du ?? RD_DEFAULTS.du;
  const dvC = params.dv ?? RD_DEFAULTS.dv;
  const F = params.feed ?? RD_DEFAULTS.feed;
  const k = params.kill ?? RD_DEFAULTS.kill;
  const dt = clampDt(params.dt ?? RD_DEFAULTS.dt);
  const u2 = new Float64Array(n * n);
  const v2 = new Float64Array(n * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      const uu = u[i];
      const vv = v[i];
      const uvv = uu * vv * vv;
      const du = duC * lapAt(u, n, x, y) - uvv + F * (1 - uu);
      const dv = dvC * lapAt(v, n, x, y) + uvv - (F + k) * vv;
      u2[i] = Math.min(1, Math.max(0, uu + dt * du));
      v2[i] = Math.min(1, Math.max(0, vv + dt * dv));
    }
  }
  return { u: u2, v: v2 };
}

export function runCpu(n, steps, params = {}) {
  let { u, v } = seedCpu(n, params.seed ?? 1);
  for (let s = 0; s < steps; s++) {
    const next = stepCpu(u, v, n, params);
    u = next.u;
    v = next.v;
  }
  return { u, v };
}

export function rmse(a, b) {
  const n = Math.min(a.length, b.length);
  let s = 0;
  for (let i = 0; i < n; i++) {
    const d = a[i] - b[i];
    s += d * d;
  }
  return Math.sqrt(s / n);
}

const RD_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D S;
uniform vec2 TX;
uniform float SEED;
uniform float SEEDOFF;
uniform float DU, DV, F, K, DT;
uniform int PACKED;
uniform vec2 BRUSH;
uniform float BRUSHAMT;
float hash21(vec2 p){return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);}
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash21(i), hash21(i+vec2(1,0)), f.x), mix(hash21(i+vec2(0,1)), hash21(i+vec2(1,1)), f.x), f.y);
}
vec2 unpackState(vec4 c){
  if(PACKED==1){
    float u = c.r + c.g / 255.0;
    float v = c.b + c.a / 255.0;
    return vec2(u, v);
  }
  return c.rg;
}
vec4 packState(vec2 s){
  if(PACKED==1){
    float u = clamp(s.x, 0.0, 1.0);
    float v = clamp(s.y, 0.0, 1.0);
    float u1 = floor(u * 255.0) / 255.0;
    float v1 = floor(v * 255.0) / 255.0;
    return vec4(u1, (u - u1) * 255.0, v1, (v - v1) * 255.0);
  }
  return vec4(clamp(s, 0.0, 1.0), 0.0, 1.0);
}
vec2 sampleState(vec2 uv){return unpackState(texture(S, uv));}
void main(){
  if(SEED > 0.5){
    vec2 uv = vUv + vec2(SEEDOFF);
    float n = noise(uv * 14.0) * 0.65 + noise(uv * 34.0 + 7.0) * 0.35;
    float v = smoothstep(0.58, 0.78, n) * 0.55;
    o = packState(vec2(1.0 - v, v));
    return;
  }
  vec2 c = sampleState(vUv);
  vec2 lap = -c;
  lap += 0.2 * (sampleState(vUv + vec2(TX.x, 0.0)) + sampleState(vUv - vec2(TX.x, 0.0))
              + sampleState(vUv + vec2(0.0, TX.y)) + sampleState(vUv - vec2(0.0, TX.y)));
  lap += 0.05 * (sampleState(vUv + TX) + sampleState(vUv - TX)
              + sampleState(vUv + vec2(TX.x, -TX.y)) + sampleState(vUv + vec2(-TX.x, TX.y)));
  float u = c.x, v = c.y;
  float uvv = u * v * v;
  float du = DU * lap.x - uvv + F * (1.0 - u);
  float dv = DV * lap.y + uvv - (F + K) * v;
  float dt = clamp(DT, 0.1, 1.1);
  u = clamp(u + dt * du, 0.0, 1.0);
  v = clamp(v + dt * dv, 0.0, 1.0);
  float d = distance(vUv, BRUSH);
  v = clamp(v + BRUSHAMT * exp(-d * d * 180.0), 0.0, 1.0);
  u = clamp(u - BRUSHAMT * 0.5 * exp(-d * d * 180.0), 0.0, 1.0);
  o = packState(vec2(u, v));
}`;

function makeStateTarget(gl, w, h, half) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  if (half) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { tex, fbo, width: w, height: h, half, ok };
}

export function createGrayScott(gl, quad) {
  const caps = detectHalfFloat(gl);
  const prog = compileProgram(gl, FULLSCREEN_VS, RD_FS);
  let pair = null;
  let packed = !caps.renderable;
  let seeded = false;
  let lastSteps = 0;
  let width = 0;
  let height = 0;

  function destroyPair() {
    if (!pair) return;
    for (const t of pair) {
      gl.deleteTexture(t.tex);
      gl.deleteFramebuffer(t.fbo);
    }
    pair = null;
  }

  function resize(w, h) {
    if (pair && width === w && height === h) return;
    destroyPair();
    width = w;
    height = h;
    packed = !caps.renderable;
    let a = makeStateTarget(gl, w, h, !packed);
    let b = makeStateTarget(gl, w, h, !packed);
    if (!a.ok || !b.ok) {
      packed = true;
      gl.deleteTexture(a.tex);
      gl.deleteFramebuffer(a.fbo);
      gl.deleteTexture(b.tex);
      gl.deleteFramebuffer(b.fbo);
      a = makeStateTarget(gl, w, h, false);
      b = makeStateTarget(gl, w, h, false);
    }
    pair = [a, b];
    pair.cur = 0;
    seeded = false;
  }

  function uniforms(params, seedPass) {
    gl.useProgram(prog);
    gl.uniform1i(gl.getUniformLocation(prog, "S"), 0);
    gl.uniform2f(gl.getUniformLocation(prog, "TX"), 1 / width, 1 / height);
    gl.uniform1f(gl.getUniformLocation(prog, "SEED"), seedPass ? 1 : 0);
    gl.uniform1f(gl.getUniformLocation(prog, "SEEDOFF"), ((params.seed ?? 1) % 97) * 0.137);
    gl.uniform1f(gl.getUniformLocation(prog, "DU"), params.du ?? RD_DEFAULTS.du);
    gl.uniform1f(gl.getUniformLocation(prog, "DV"), params.dv ?? RD_DEFAULTS.dv);
    gl.uniform1f(gl.getUniformLocation(prog, "F"), params.feed ?? RD_DEFAULTS.feed);
    gl.uniform1f(gl.getUniformLocation(prog, "K"), params.kill ?? RD_DEFAULTS.kill);
    gl.uniform1f(gl.getUniformLocation(prog, "DT"), clampDt(params.dt ?? 1));
    gl.uniform1i(gl.getUniformLocation(prog, "PACKED"), packed ? 1 : 0);
    gl.uniform2f(gl.getUniformLocation(prog, "BRUSH"), params.brushX ?? -10, params.brushY ?? -10);
    gl.uniform1f(gl.getUniformLocation(prog, "BRUSHAMT"), params.brushAmt ?? 0);
  }

  function iterate(params, steps) {
    lastSteps = 0;
    if (!pair || steps <= 0 || params.paused) return 0;
    gl.viewport(0, 0, width, height);
    if (!seeded) {
      const dst = pair[pair.cur];
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
      uniforms(params, true);
      drawQuad(gl, quad);
      pair.cur = 1 - pair.cur;
      seeded = true;
    }
    for (let i = 0; i < steps; i++) {
      const src = pair[1 - pair.cur];
      const dst = pair[pair.cur];
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, src.tex);
      uniforms(params, false);
      drawQuad(gl, quad);
      pair.cur = 1 - pair.cur;
      lastSteps += 1;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return lastSteps;
  }

  function texture() {
    if (!pair) return null;
    return pair[1 - pair.cur].tex;
  }

  function seedOnly(params = {}) {
    if (!pair) return;
    seeded = false;
    gl.viewport(0, 0, width, height);
    const dst = pair[pair.cur];
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
    uniforms(params, true);
    drawQuad(gl, quad);
    pair.cur = 1 - pair.cur;
    seeded = true;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function reset() {
    seeded = false;
  }

  function uploadState(u, v) {
    if (!pair) return;
    const n = width * height;
    const data = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      data[i * 4] = u[i];
      data[i * 4 + 1] = v[i];
      data[i * 4 + 2] = 0;
      data[i * 4 + 3] = 1;
    }
    const dst = pair[pair.cur];
    gl.bindTexture(gl.TEXTURE_2D, dst.tex);
    if (dst.half) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.FLOAT, data);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.FLOAT, data);
    pair.cur = 1 - pair.cur;
    seeded = true;
  }

  function readV() {
    const src = pair[1 - pair.cur];
    gl.bindFramebuffer(gl.FRAMEBUFFER, src.fbo);
    const n = width * height;
    const out = new Float32Array(n);
    if (src.half) {
      const buf = new Float32Array(n * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, buf);
      for (let i = 0; i < n; i++) out[i] = buf[i * 4 + 1];
    } else if (packed) {
      const buf = new Uint8Array(n * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      for (let i = 0; i < n; i++) out[i] = buf[i * 4 + 2] / 255 + buf[i * 4 + 3] / 65025;
    } else {
      const buf = new Uint8Array(n * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      for (let i = 0; i < n; i++) out[i] = buf[i * 4 + 1] / 255;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return out;
  }

  function dispose() {
    destroyPair();
    gl.deleteProgram(prog);
  }

  return {
    caps,
    resize,
    iterate,
    seedOnly,
    uploadState,
    texture,
    reset,
    readV,
    dispose,
    get packed() {
      return packed;
    },
    get lastSteps() {
      return lastSteps;
    },
    get size() {
      return { width, height };
    },
    get seeded() {
      return seeded;
    },
  };
}

export async function measureRmse(gl, quad, { n = 128, steps = 220 } = {}) {
  const sim = createGrayScott(gl, quad);
  sim.resize(n, n);
  const seed = seedCpu(n, 1);
  sim.uploadState(seed.u, seed.v);
  sim.iterate({ ...RD_DEFAULTS, seed: 1, brushAmt: 0 }, steps);
  const gpu = sim.readV();
  const cpu = runCpu(n, steps, { ...RD_DEFAULTS, seed: 1 });
  // GPU readPixels origin is bottom-left; CPU seed uses y-down meshgrid via vUv.
  // Fullscreen vUv.y=0 is bottom, matching readPixels. CPU y=0 is top of meshgrid
  // because numpy meshgrid uv y increases with row. Flip GPU rows to compare.
  const flipped = new Float32Array(n * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      flipped[y * n + x] = gpu[(n - 1 - y) * n + x];
    }
  }
  const err = rmse(flipped, cpu.v);
  const errNoFlip = rmse(gpu, cpu.v);
  const format = sim.packed ? "packed16" : "rgba16f";
  sim.dispose();
  return { rmse: err, rmseFlip: err, rmseRaw: errNoFlip, format, steps, n, seed: "cpu-upload" };
}
