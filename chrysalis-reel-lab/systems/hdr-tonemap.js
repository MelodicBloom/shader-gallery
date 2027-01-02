/**
 * System 03 subset: half-res bloom + a single tonemap/sRGB pass.
 * Intermediate scene buffers stay linear. Bloom threshold floor is 0.72.
 */

import { FULLSCREEN_VS, compileProgram, drawQuad } from "./gl-utils.js";

const BLOOM_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D SRC;
uniform vec2 TEXEL;
uniform float THRESH;
uniform float STRENGTH;
uniform int PASS; // 0 bright, 1 blurH, 2 blurV, 3 combine
uniform sampler2D BLOOM;
void main(){
  vec3 c = texture(SRC, vUv).rgb;
  if(PASS==0){
    float t = max(THRESH, 0.72);
    vec3 b = max(c - vec3(t), 0.0);
    o = vec4(b, 1.0);
    return;
  }
  if(PASS==1 || PASS==2){
    vec2 dir = PASS==1 ? vec2(TEXEL.x, 0.0) : vec2(0.0, TEXEL.y);
    vec3 acc = c * 0.227;
    acc += texture(SRC, vUv + dir * 1.384).rgb * 0.316;
    acc += texture(SRC, vUv - dir * 1.384).rgb * 0.316;
    acc += texture(SRC, vUv + dir * 3.230).rgb * 0.070;
    acc += texture(SRC, vUv - dir * 3.230).rgb * 0.070;
    o = vec4(acc, 1.0);
    return;
  }
  vec3 bloom = texture(BLOOM, vUv).rgb;
  float s = clamp(STRENGTH, 0.0, 0.5);
  o = vec4(c + bloom * s, 1.0);
}`;

const TONEMAP_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D SRC;
uniform float EXPOSURE;
uniform int OP;
vec3 aces(vec3 x){return clamp(x*(2.51*x+0.03)/(x*(2.43*x+0.59)+0.14),0.0,1.0);}
vec3 agx(vec3 x){
  x=max(x,0.0);
  vec3 y=x/(x+vec3(0.22));
  return pow(y, vec3(0.92))*1.04;
}
float uch(float x){
  float a=1.0,b=0.22,c=0.4;
  float l=((a-b)*x)/(a*x+b);
  return x<0.18?x*1.4:l+c*(x-0.18);
}
vec3 uchimura(vec3 x){return clamp(vec3(uch(x.r),uch(x.g),uch(x.b)),0.0,1.0);}
vec3 neutral(vec3 x){
  float l=max(x.r,max(x.g,x.b));
  float s=l<0.8?l:0.8+0.2*(1.0-exp(-(l-0.8)*2.5));
  return x*(l>1e-5?s/l:1.0);
}
vec3 tonemap(vec3 x){
  if(OP==1) return agx(x);
  if(OP==2) return uchimura(x);
  if(OP==3) return x/(1.0+x);
  if(OP==4) return neutral(x);
  return aces(x);
}
vec3 linearToSrgb(vec3 c){
  vec3 lo = c * 12.92;
  vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0/2.4)) - 0.055;
  return mix(lo, hi, step(vec3(0.0031308), c));
}
void main(){
  vec3 hdr = texture(SRC, vUv).rgb * exp2(EXPOSURE);
  vec3 ground = vec3(0.001517, 0.000911, 0.005182);
  if (distance(hdr, ground) < 0.012) {
    o = vec4(5.0/255.0, 3.0/255.0, 16.0/255.0, 1.0);
    return;
  }
  hdr *= 0.58;
  vec3 mapped = tonemap(max(hdr, 0.0));
  float peak = max(mapped.r, max(mapped.g, mapped.b));
  mapped *= 1.0 / (1.0 + max(peak - 0.42, 0.0) * 2.4);
  mapped *= 1.0 - 0.12 * smoothstep(0.86, 1.0, peak);
  o = vec4(linearToSrgb(clamp(mapped, 0.0, 1.0)), 1.0);
}`;

export const TONEMAP_OPS = [
  { value: "aces", label: "ACES filmic", index: 0 },
  { value: "agx", label: "AgX punchy", index: 1 },
  { value: "uchimura", label: "Uchimura", index: 2 },
  { value: "reinhard", label: "Reinhard", index: 3 },
  { value: "neutral", label: "Neutral", index: 4 },
];

export function createHdrTonemap(gl, pool, quad) {
  const bloomProg = compileProgram(gl, FULLSCREEN_VS, BLOOM_FS);
  const toneProg = compileProgram(gl, FULLSCREEN_VS, TONEMAP_FS);
  let bloomA = null;
  let bloomB = null;
  let combined = null;

  function ensure(width, height) {
    const hw = Math.max(1, width >> 1);
    const hh = Math.max(1, height >> 1);
    if (bloomA && bloomA.width === hw && combined && combined.width === width) return;
    disposeTargets();
    bloomA = pool.alloc(hw, hh, { half: true });
    bloomB = pool.alloc(hw, hh, { half: true });
    combined = pool.alloc(width, height, { half: true });
  }

  function disposeTargets() {
    if (bloomA) pool.release(bloomA);
    if (bloomB) pool.release(bloomB);
    if (combined) pool.release(combined);
    bloomA = bloomB = combined = null;
  }

  function blit(prog, target) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
    gl.viewport(0, 0, target ? target.width : gl.drawingBufferWidth, target ? target.height : gl.drawingBufferHeight);
    gl.useProgram(prog);
    drawQuad(gl, quad);
  }

  function apply(srcTarget, destFboNull, params) {
    const width = srcTarget.width;
    const height = srcTarget.height;
    ensure(width, height);
    const threshold = Math.max(0.72, params.bloomThreshold ?? 0.78);
    const strength = Math.min(0.5, Math.max(0, params.bloomStrength ?? 0.28));

    gl.useProgram(bloomProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, srcTarget.tex);
    gl.uniform1i(gl.getUniformLocation(bloomProg, "SRC"), 0);
    gl.uniform2f(gl.getUniformLocation(bloomProg, "TEXEL"), 1 / bloomA.width, 1 / bloomA.height);
    gl.uniform1f(gl.getUniformLocation(bloomProg, "THRESH"), threshold);
    gl.uniform1f(gl.getUniformLocation(bloomProg, "STRENGTH"), strength);

    gl.uniform1i(gl.getUniformLocation(bloomProg, "PASS"), 0);
    blit(bloomProg, bloomA);

    gl.bindTexture(gl.TEXTURE_2D, bloomA.tex);
    gl.uniform1i(gl.getUniformLocation(bloomProg, "PASS"), 1);
    blit(bloomProg, bloomB);

    gl.bindTexture(gl.TEXTURE_2D, bloomB.tex);
    gl.uniform1i(gl.getUniformLocation(bloomProg, "PASS"), 2);
    blit(bloomProg, bloomA);

    gl.bindTexture(gl.TEXTURE_2D, srcTarget.tex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, bloomA.tex);
    gl.uniform1i(gl.getUniformLocation(bloomProg, "BLOOM"), 1);
    gl.uniform1i(gl.getUniformLocation(bloomProg, "PASS"), 3);
    blit(bloomProg, combined);

    const op = TONEMAP_OPS.find((o) => o.value === params.tonemapOp)?.index ?? 0;
    gl.useProgram(toneProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, combined.tex);
    gl.uniform1i(gl.getUniformLocation(toneProg, "SRC"), 0);
    gl.uniform1f(gl.getUniformLocation(toneProg, "EXPOSURE"), params.exposureEv ?? 0.15);
    gl.uniform1i(gl.getUniformLocation(toneProg, "OP"), op);
    gl.bindFramebuffer(gl.FRAMEBUFFER, destFboNull);
    gl.viewport(0, 0, width, height);
    drawQuad(gl, quad);
  }

  function dispose() {
    disposeTargets();
    gl.deleteProgram(bloomProg);
    gl.deleteProgram(toneProg);
  }

  return { apply, dispose, ensure };
}
