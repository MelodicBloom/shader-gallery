/**
 * Shader Stack proving-ground scene.
 * Mounts shared systems, restores Gray–Scott, and keeps mandala artwork
 * as the visible material source.
 */

import { createRegistry, makeEffect } from "./parameter-registry.js";
import { createFboPool } from "./fbo-pool.js";
import { createCompositionEngine } from "./composition-engine.js";
import { createHdrTonemap, TONEMAP_OPS } from "./hdr-tonemap.js";
import { createAudioIntelligence } from "./audio-intelligence.js";
import { createGrayScott, aspectGrid, measureRmse, clampDt } from "./gray-scott.js";
import { createInspector, createHistory } from "./inspector.js";
import {
  FULLSCREEN_VS,
  compileProgram,
  createFullscreenQuad,
  drawQuad,
  hexToRgb,
} from "./gl-utils.js";

const SOURCES = [
  { id: "hero", label: "Hero", src: "assets/mandala-hero.jpg" },
  { id: "lotus", label: "Lotus", src: "assets/mandala-lotus.jpg" },
  { id: "ember", label: "Ember", src: "assets/mandala-ember.jpg" },
  { id: "crystal", label: "Crystal", src: "assets/mandala-crystal.jpg" },
  { id: "procedural", label: "Procedural" },
  { id: "text", label: "Text" },
  { id: "upload", label: "Upload" },
];

const SCENE_DESC = makeEffect({
  id: "scene.shader-stack",
  pack: "composition",
  kind: "compositor",
  parameters: [
    {
      id: "sourceKind",
      label: "Source",
      type: "enum",
      default: "ember",
      tier: "essential",
      modulatable: false,
      options: SOURCES.map((s) => ({ value: s.id, label: s.label })),
    },
    {
      id: "presetId",
      label: "Preset",
      type: "enum",
      default: "turing-coral",
      tier: "essential",
      modulatable: false,
      options: [],
    },
    { id: "exposureEv", label: "Exposure", type: "float", default: 0.12, min: -3, max: 3, step: 0.01, unit: "EV", tier: "essential" },
    {
      id: "tonemapOp",
      label: "Tonemap",
      type: "enum",
      default: "aces",
      tier: "essential",
      options: TONEMAP_OPS.map((o) => ({ value: o.value, label: o.label })),
    },
    { id: "bloomThreshold", label: "Bloom threshold", type: "float", default: 0.78, min: 0.72, max: 1.2, step: 0.01, tier: "advanced", safeRange: [0.72, 1.2] },
    { id: "bloomStrength", label: "Bloom strength", type: "float", default: 0.26, min: 0, max: 0.5, step: 0.01, tier: "advanced", safeRange: [0, 0.5] },
    { id: "audioPlay", label: "Audio", type: "bool", default: false, tier: "essential", modulatable: false },
    { id: "modDepth", label: "Mod depth", type: "float", default: 0.28, min: 0, max: 1, step: 0.01, tier: "advanced" },
  ],
});

function amountParam(id = "amount", label = "Amount", def = 0) {
  return { id, label, type: "float", default: def, min: 0, max: 1, step: 0.01, tier: "essential" };
}

const EFFECTS = [
  SCENE_DESC,
  makeEffect({
    id: "input.source",
    pack: "composition",
    kind: "input",
    parameters: [
      { id: "palMix", label: "Palette mix", type: "float", default: 0.12, min: 0, max: 0.4, step: 0.01, tier: "advanced" },
    ],
  }),
  makeEffect({
    id: "sim.gray-scott",
    pack: "simulation",
    kind: "simulation",
    epistemicClaim: "numerical-simulation",
    parameters: [
      amountParam("mix", "Coral mix", 0.72),
      { id: "feed", label: "Feed F", type: "float", default: 0.0545, min: 0.01, max: 0.09, step: 0.0001, tier: "essential", safeRange: [0.014, 0.07] },
      { id: "kill", label: "Kill k", type: "float", default: 0.062, min: 0.04, max: 0.075, step: 0.0001, tier: "essential", safeRange: [0.045, 0.07] },
      { id: "du", label: "Du", type: "float", default: 0.85, min: 0.2, max: 1, step: 0.01, tier: "advanced" },
      { id: "dv", label: "Dv", type: "float", default: 0.42, min: 0.1, max: 0.5, step: 0.01, tier: "advanced" },
      { id: "dt", label: "dt", type: "float", default: 1, min: 0.1, max: 1.1, step: 0.01, tier: "advanced", safeRange: [0.5, 1.1] },
      { id: "stepsPerFrame", label: "Steps / frame", type: "int", default: 8, min: 0, max: 16, step: 1, tier: "advanced" },
      { id: "seed", label: "Seed", type: "int", default: 1, min: 0, max: 9999, step: 1, tier: "advanced" },
      { id: "paused", label: "Pause RD", type: "bool", default: false, tier: "advanced" },
      { id: "brushInject", label: "Stir inject", type: "float", default: 0.45, min: 0, max: 1, step: 0.01, tier: "essential" },
    ],
  }),
  makeEffect({
    id: "geometry.kaleido",
    pack: "composition",
    kind: "geometry",
    parameters: [amountParam("amount", "Kaleido", 0), { id: "segments", label: "Segments", type: "int", default: 12, min: 3, max: 24, step: 1, tier: "advanced" }],
  }),
  makeEffect({
    id: "optical.flute",
    pack: "hdr-optical",
    kind: "effect",
    epistemicClaim: "physically-inspired",
    parameters: [
      amountParam("amount", "Fluted glass", 0),
      { id: "ior", label: "IOR", type: "float", default: 1.52, min: 1, max: 1.9, step: 0.01, tier: "advanced" },
      { id: "dispersion", label: "Dispersion", type: "float", default: 0.03, min: 0, max: 0.08, step: 0.001, tier: "advanced" },
    ],
  }),
  makeEffect({
    id: "mat.thin-film",
    pack: "material-morphology",
    kind: "material",
    epistemicClaim: "physically-inspired",
    parameters: [
      amountParam("amount", "Thin film", 0),
      { id: "thicknessNm", label: "Thickness", type: "float", default: 420, min: 150, max: 900, step: 1, unit: "nm", tier: "advanced" },
    ],
  }),
  makeEffect({
    id: "mat.liquid-glass",
    pack: "material-morphology",
    kind: "material",
    epistemicClaim: "physically-inspired",
    parameters: [
      amountParam("amount", "Amber glass", 0),
      { id: "ior", label: "IOR", type: "float", default: 1.5, min: 1.45, max: 1.55, step: 0.01, tier: "advanced" },
      { id: "thickness", label: "Thickness", type: "float", default: 0.55, min: 0.05, max: 1.4, step: 0.01, tier: "essential" },
      { id: "absorption", label: "Thick glass", type: "color", default: "#A83319", tier: "advanced", modulatable: false },
      { id: "thinTint", label: "Thin glass", type: "color", default: "#C7724E", tier: "advanced", modulatable: false },
    ],
  }),
  makeEffect({
    id: "signal.feedback-echo",
    pack: "glitch-signal",
    kind: "effect",
    parameters: [amountParam("amount", "Feedback", 0), { id: "decay", label: "Decay", type: "float", default: 0.86, min: 0, max: 0.95, step: 0.01, tier: "advanced", safeRange: [0, 0.95] }],
  }),
  makeEffect({
    id: "signal.print",
    pack: "glitch-signal",
    kind: "effect",
    parameters: [amountParam("amount", "Noir print", 0)],
  }),
  makeEffect({
    id: "geometry.warp",
    pack: "composition",
    kind: "geometry",
    parameters: [amountParam("amount", "Domain warp", 0)],
  }),
];

SCENE_DESC.parameters.find((p) => p.id === "presetId").options = [];

function layer(id, effectId, name, params = {}, enabled = true) {
  return {
    id,
    effectId,
    effectVersion: "1.0.0",
    name,
    enabled,
    visible: true,
    locked: false,
    order: 0,
    blendMode: "normal",
    opacity: 1,
    params,
    modulationRoutes: [],
    serializationVersion: "1.0.0",
  };
}

const BASE_LAYERS = [
  layer("src", "input.source", "Mandala source", { palMix: 0.12 }),
  layer("rd", "sim.gray-scott", "Turing coral", { mix: 0 }, false),
  layer("kaleido", "geometry.kaleido", "Kaleidoscope", { amount: 0, segments: 12 }, false),
  layer("warp", "geometry.warp", "Domain warp", { amount: 0 }, false),
  layer("flute", "optical.flute", "Fluted glass", { amount: 0, ior: 1.52, dispersion: 0.03 }, false),
  layer("film", "mat.thin-film", "Thin film", { amount: 0, thicknessNm: 420 }, false),
  layer("amber", "mat.liquid-glass", "Amber glass", { amount: 0, ior: 1.5, thickness: 0.55, absorption: "#A83319", thinTint: "#C7724E" }, false),
  layer("feed", "signal.feedback-echo", "Feedback echo", { amount: 0, decay: 0.86 }, false),
  layer("print", "signal.print", "Noir print", { amount: 0 }, false),
];

function cloneLayers(overrides) {
  return BASE_LAYERS.map((base) => {
    const over = overrides[base.id] || {};
    return {
      ...base,
      enabled: over.enabled ?? base.enabled,
      params: { ...base.params, ...(over.params || {}) },
    };
  });
}

const PRESETS = [
  {
    id: "turing-coral",
    name: "Turing Coral",
    accent: "#ff5a76",
    ground: "#062a2a",
    tonemapOp: "aces",
    exposureEv: 0.04,
    sourceKind: "ember",
    layers: cloneLayers({
      src: { params: { palMix: 0.1 } },
      rd: { enabled: true, params: { mix: 0.58, feed: 0.0545, kill: 0.062, stepsPerFrame: 8 } },
      film: { enabled: true, params: { amount: 0.22, thicknessNm: 380 } },
    }),
  },
  {
    id: "amber-lens",
    name: "Amber Lens",
    accent: "#C7724E",
    ground: "#1a0b08",
    tonemapOp: "aces",
    exposureEv: 0.18,
    sourceKind: "ember",
    layers: cloneLayers({
      src: { params: { palMix: 0.1 } },
      amber: { enabled: true, params: { amount: 0.86, ior: 1.5, thickness: 0.72 } },
      flute: { enabled: true, params: { amount: 0.28, ior: 1.5, dispersion: 0.035 } },
      film: { enabled: true, params: { amount: 0.18, thicknessNm: 510 } },
    }),
  },
  {
    id: "liquid-film",
    name: "Liquid Film",
    accent: "#3fb8d8",
    ground: "#04141a",
    tonemapOp: "aces",
    exposureEv: 0.08,
    sourceKind: "ember",
    layers: cloneLayers({
      src: { params: { palMix: 0.14 } },
      warp: { enabled: true, params: { amount: 0.55 } },
      film: { enabled: true, params: { amount: 0.62, thicknessNm: 460 } },
      flute: { enabled: true, params: { amount: 0.22 } },
    }),
  },
  {
    id: "glass-lens",
    name: "Glass Lens",
    accent: "#d7e7ef",
    ground: "#05070c",
    tonemapOp: "neutral",
    exposureEv: 0.08,
    sourceKind: "crystal",
    layers: cloneLayers({
      src: { params: { palMix: 0.08 } },
      flute: { enabled: true, params: { amount: 0.7, ior: 1.52, dispersion: 0.04 } },
      film: { enabled: true, params: { amount: 0.2, thicknessNm: 300 } },
    }),
  },
  {
    id: "noir-print",
    name: "Noir Print",
    accent: "#f4eefc",
    ground: "#050505",
    tonemapOp: "reinhard",
    exposureEv: 0.05,
    sourceKind: "hero",
    layers: cloneLayers({
      src: { params: { palMix: 0.2 } },
      print: { enabled: true, params: { amount: 0.88 } },
    }),
  },
  {
    id: "kaleido-cathedral",
    name: "Kaleido Cathedral",
    accent: "#e8c87a",
    ground: "#0a0618",
    tonemapOp: "aces",
    exposureEv: 0.16,
    sourceKind: "hero",
    layers: cloneLayers({
      src: { params: { palMix: 0.16 } },
      kaleido: { enabled: true, params: { amount: 0.86, segments: 14 } },
      film: { enabled: true, params: { amount: 0.28, thicknessNm: 540 } },
    }),
  },
  {
    id: "feedback-echo",
    name: "Feedback Echo",
    accent: "#7c3aed",
    ground: "#050818",
    tonemapOp: "agx",
    exposureEv: 0.1,
    sourceKind: "crystal",
    layers: cloneLayers({
      src: { params: { palMix: 0.12 } },
      feed: { enabled: true, params: { amount: 0.72, decay: 0.88 } },
      kaleido: { enabled: true, params: { amount: 0.25, segments: 8 } },
    }),
  },
  {
    id: "clean-mandala",
    name: "Clean Mandala",
    accent: "#e879c6",
    ground: "#050310",
    tonemapOp: "neutral",
    exposureEv: 0.06,
    sourceKind: "ember",
    layers: cloneLayers({
      src: { params: { palMix: 0.04 } },
    }),
  },
];

for (const preset of PRESETS) {
  preset.layerParams = preset.layers.map((l) => l.params);
}
SCENE_DESC.parameters.find((p) => p.id === "presetId").options = PRESETS.map((p) => ({ value: p.id, label: p.name }));

const COMP_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D TEX, PREV, RDTEX;
uniform vec2 R, P, PV;
uniform float T, USE_TEX, PRESS, BYPASS;
uniform float PALMIX, KALEIDO, KALSEG, WARP, FLUTE, IOR, DISP, FILM, THICKNM;
uniform float AMBER, AMBTHICK, FEED, DECAY, PRINTA, RDMIX, RDON;
uniform vec3 ABSORB, THINTINT, GROUND, ACCENT;
float hash21(vec2 p){vec3 p3=fract(vec3(p.xyx)*0.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.0,a=0.5;for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.03+11.7;a*=0.5;}return v;}
float lum(vec3 c){return dot(c, vec3(0.299,0.587,0.114));}
mat2 rot(float a){float s=sin(a),c=cos(a);return mat2(c,-s,s,c);}
vec3 mandala(vec2 uv){
  vec2 p=(uv-0.5)*1.84; p.x*=R.x/R.y; float r=length(p), a=atan(p.y,p.x);
  float pet=0.5+0.5*cos(a*12.0+sin(r*7.0-T*0.35)*1.4);
  float ring=0.5+0.5*cos(r*34.0-T*0.7+pet*3.0);
  vec3 col=mix(GROUND, ACCENT, smoothstep(1.25,0.08,r));
  col=mix(col, vec3(0.91,0.78,0.48), smoothstep(0.72,0.98,pet)*smoothstep(0.35,0.9,ring)*0.85);
  col=mix(col, vec3(0.96,0.93,0.99), pow(ring,7.0)*0.55*smoothstep(1.0,0.15,r));
  col*=0.55+0.45*smoothstep(1.45,0.55,r);
  return col;
}
float plateRadius(){ return 0.44*min(R.x/R.y, R.y/R.x); }
float plateMask(vec2 uv){
  vec2 p=(uv-0.5)*vec2(R.x/R.y,1.0);
  float plate=plateRadius();
  return 1.0-smoothstep(plate*0.92, plate*1.08, length(p));
}
vec3 source(vec2 uv){
  vec2 p=(uv-0.5)*vec2(R.x/R.y,1.0);
  float r=length(p);
  float plate=plateRadius();
  vec3 ground=vec3(0.0196,0.0118,0.0627);
  if(r>plate*1.08) return ground;
  vec2 muv=p/plate*0.5+0.5;
  vec3 art;
  if(USE_TEX<0.5) art=mandala(muv);
  else art=texture(TEX, clamp(muv,0.0,1.0)).rgb;
  art=mix(art, mix(ground, ACCENT, lum(art)), PALMIX);
  return mix(ground, art, plateMask(uv));
}
void main(){
  vec2 uv=vUv; vec2 asp=vec2(R.x/R.y, 1.0);
  if(BYPASS>0.5){ o=vec4(source(uv),1.0); return; }
  float mask=plateMask(vUv);
  if(KALEIDO>0.001){
    vec2 p=(uv-0.5)*asp; float r=length(p); float a=atan(p.y,p.x)+T*0.03;
    float w=6.2831/max(KALSEG,3.0); a=abs(mod(a,w)-w*0.5);
    vec2 q=vec2(cos(a),sin(a))*r; uv=mix(uv, q/asp+0.5, clamp(KALEIDO*1.4,0.0,1.0)*mask);
  }
  if(WARP>0.001){
    vec2 p=uv*3.1; float q=fbm(p+vec2(0.0,T*0.05));
    float r2=fbm(p+2.1*vec2(q,q)+vec2(5.2-T*0.04,1.3));
    uv=mix(uv, uv+(vec2(q,r2)-0.5)*0.26*WARP, WARP*mask);
  }
  vec3 col;
  if(FLUTE>0.001){
    float phase=uv.x*26.0*6.2831; float slope=cos(phase);
    float bend=(1.0-1.0/max(IOR,1.01))*0.08*FLUTE;
    col.r=source(uv+vec2(slope*bend*(1.0+DISP*2.0),0.0)).r;
    col.g=source(uv+vec2(slope*bend,0.0)).g;
    col.b=source(uv+vec2(slope*bend*(1.0-DISP*2.0),0.0)).b;
    col=mix(source(uv), col, clamp(FLUTE,0.0,1.0));
  } else col=source(uv);
  if(RDON>0.5 && RDMIX>0.001){
    vec2 rd=texture(RDTEX, uv).rg;
    float field=rd.g+(1.0-rd.r)*0.35;
    float gate=smoothstep(0.08,0.55,lum(col));
    vec3 coral=mix(GROUND, ACCENT, clamp(field*1.35,0.0,1.0));
    coral=mix(coral, col, 0.42);
    col=mix(col, coral, RDMIX*mix(0.22,0.92,gate)*plateMask(vUv));
  }
  if(FILM>0.001){
    float r=length((uv-0.5)*asp);
    float thick=(THICKNM/900.0)*1.4 + lum(col)*0.8 + r*0.4;
    vec3 irid=0.5+0.5*cos(6.2831*(thick+vec3(0.0,0.33,0.67)));
    float mid=smoothstep(0.04,0.28,lum(col))*(1.0-smoothstep(0.72,1.0,lum(col)));
    vec3 filmed=col*(0.72+irid*0.45)+irid*mid*0.18;
    col=mix(col, filmed, FILM);
  }
  if(AMBER>0.001){
    float thickness=AMBTHICK*(0.35+0.9*lum(col));
    vec3 absorb=mix(THINTINT, ABSORB, smoothstep(0.12,0.9,thickness));
    vec3 transmitted=col*mix(THINTINT, ABSORB, 0.55)*exp(-absorb*thickness*1.8);
    transmitted=mix(transmitted, transmitted*vec3(1.08,0.78,0.52), 0.32);
    float fres=pow(1.0-abs(uv.y-0.5)*1.4, 3.0);
    transmitted+=THINTINT*fres*0.16;
    col=mix(col, transmitted, AMBER);
  }
  if(FEED>0.001){
    vec2 fp=(vUv-0.5)*asp; fp=rot(0.02)*fp*0.978; vec2 fuv=fp/asp+0.5;
    vec3 prev=texture(PREV, fuv).rgb * DECAY;
    col=mix(col, max(col, prev), FEED*0.82);
  }
  if(PRINTA>0.001){
    float l=lum(col);
    vec3 duo=mix(vec3(0.04,0.03,0.06), vec3(0.96,0.93,0.99), smoothstep(0.18,0.82,l));
    col=mix(col, duo, PRINTA);
  }
  float l=lum(col);
  col += (col-vec3(l))*0.08;
  col *= 0.48 + 0.42*smoothstep(0.06,0.58,l);
  o=vec4(max(col,0.0),1.0);
}`;

function $(id) {
  return document.getElementById(id);
}

export async function bootShaderStack() {
  const canvas = $("gl");
  const registry = createRegistry(EFFECTS);
  const history = createHistory(registry);
  const audio = createAudioIntelligence();
  let gpuReady = false;
  const engine = createCompositionEngine({
    canvas,
    onResize: () => {
      if (gpuReady) resizeGpu();
    },
    onFrame: (ctx) => frame(ctx),
    onContextLost: () => {},
    onContextRestored: () => rebuildGpu(),
  });

  let gl = engine.gl;
  let quad = createFullscreenQuad(gl);
  let pool = createFboPool(gl);
  let hdr = createHdrTonemap(gl, pool, quad);
  let rd = createGrayScott(gl, quad);
  let comp = compileProgram(gl, FULLSCREEN_VS, COMP_FS);
  let sceneTarget = pool.alloc(canvas.width, canvas.height, { half: true });
  let prevPair = pool.pingPong(canvas.width, canvas.height, { half: true });
  let sourceTex = gl.createTexture();
  let useTex = 0;
  let videoEl = null;
  let objectUrls = [];
  let pointer = { x: 0.5, y: 0.5, vx: 0, vy: 0, pressure: 0, active: false };
  let bypass = false;
  let lastPx = null;
  let lastPy = null;
  let lastPt = 0;
  let rec = null;
  let chunks = [];
  let currentPreset = PRESETS[0];
  const mandalaImages = {};

  function trackUrl(url) {
    objectUrls.push(url);
    return url;
  }

  function upload(src) {
    gl.bindTexture(gl.TEXTURE_2D, sourceTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    useTex = 1;
  }

  function loadSource(kind) {
    registry.setSceneParams({ sourceKind: kind });
    videoEl = null;
    if (kind === "procedural") {
      useTex = 0;
      return;
    }
    if (kind === "text") {
      const t = document.createElement("canvas");
      t.width = 1024;
      t.height = 1024;
      const x = t.getContext("2d");
      x.fillStyle = "#050310";
      x.fillRect(0, 0, 1024, 1024);
      x.fillStyle = "#f4eefc";
      x.textAlign = "center";
      x.font = "700 120px Georgia, serif";
      x.fillText("CHRYSALIS", 512, 540);
      upload(t);
      return;
    }
    const src = SOURCES.find((s) => s.id === kind);
    if (!src?.src) return;
    const img = mandalaImages[kind] || new Image();
    mandalaImages[kind] = img;
    img.onload = () => upload(img);
    img.src = src.src;
  }

  function applyPreset(preset, { silent } = {}) {
    currentPreset = preset;
    registry.setSceneParams({
      presetId: preset.id,
      tonemapOp: preset.tonemapOp,
      exposureEv: preset.exposureEv,
      sourceKind: preset.sourceKind,
    });
    registry.setLayers(preset.layers.map((l) => ({ ...l, params: { ...l.params } })));
    rd.reset();
    loadSource(preset.sourceKind);
    inspector.setPresetId(preset.id);
    if (!silent) inspector.render();
  }

  function resizeGpu() {
    if (!gpuReady || !engine.gl) return;
    gl = engine.gl;
    pool.release(sceneTarget);
    prevPair.dispose();
    sceneTarget = pool.alloc(canvas.width, canvas.height, { half: true });
    prevPair = pool.pingPong(canvas.width, canvas.height, { half: true });
    hdr.ensure(canvas.width, canvas.height);
    const rdLayer = registry.getLayer("rd");
    const short = 384;
    const grid = aspectGrid(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight, short);
    rd.resize(grid.width, grid.height);
    if (rdLayer) rdLayer.params.shortEdge = short;
  }

  function rebuildGpu() {
    gl = engine.gl;
    quad = createFullscreenQuad(gl);
    pool = createFboPool(gl);
    hdr = createHdrTonemap(gl, pool, quad);
    rd = createGrayScott(gl, quad);
    comp = compileProgram(gl, FULLSCREEN_VS, COMP_FS);
    sourceTex = gl.createTexture();
    sceneTarget = pool.alloc(canvas.width || 2, canvas.height || 2, { half: true });
    prevPair = pool.pingPong(canvas.width || 2, canvas.height || 2, { half: true });
    resizeGpu();
    loadSource(registry.state.scene.sourceKind || "ember");
  }

  function layerOn(id) {
    const l = registry.getLayer(id);
    return Boolean(l && l.enabled && l.visible);
  }
  function lp(id, key, fallback = 0) {
    const l = registry.getLayer(id);
    if (!l || !l.enabled) return fallback;
    return l.params[key] ?? fallback;
  }

  function frame(ctx) {
    if (videoEl && videoEl.readyState >= 2) upload(videoEl);
    const audioFrame = audio.update(performance.now());
    const resolved = registry.resolve(audioFrame, audio.envelopeMap());
    const rdParams = resolved.rd || registry.getLayer("rd").params;
    const rdEnabled = layerOn("rd") && (rdParams.mix ?? 0) > 0.001;
    let steps = 0;
    if (rdEnabled && !rdParams.paused) {
      const n = Math.max(0, rdParams.stepsPerFrame | 0);
      steps = rd.iterate(
        {
          ...rdParams,
          dt: clampDt(rdParams.dt),
          brushX: pointer.active ? pointer.x : -10,
          brushY: pointer.active ? pointer.y : -10,
          brushAmt: pointer.active ? (rdParams.brushInject || 0) * 0.85 : 0,
        },
        n,
      );
    }
    rd.lastFrameSteps = steps;

    const scene = registry.state.scene;
    const U = (n) => gl.getUniformLocation(comp, n);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneTarget.fbo);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(comp);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sourceTex);
    gl.uniform1i(U("TEX"), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, prevPair.read.tex);
    gl.uniform1i(U("PREV"), 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, rd.texture() || sourceTex);
    gl.uniform1i(U("RDTEX"), 2);
    gl.uniform2f(U("R"), canvas.width, canvas.height);
    gl.uniform2f(U("P"), pointer.x, pointer.y);
    gl.uniform2f(U("PV"), pointer.vx, pointer.vy);
    gl.uniform1f(U("T"), ctx.timeSec);
    gl.uniform1f(U("USE_TEX"), useTex);
    gl.uniform1f(U("PRESS"), pointer.pressure);
    gl.uniform1f(U("BYPASS"), bypass ? 1 : 0);
    gl.uniform1f(U("PALMIX"), lp("src", "palMix", 0.12));
    gl.uniform1f(U("KALEIDO"), lp("kaleido", "amount"));
    gl.uniform1f(U("KALSEG"), lp("kaleido", "segments", 12));
    gl.uniform1f(U("WARP"), lp("warp", "amount"));
    gl.uniform1f(U("FLUTE"), lp("flute", "amount"));
    gl.uniform1f(U("IOR"), lp("flute", "ior", 1.52));
    gl.uniform1f(U("DISP"), lp("flute", "dispersion", 0.03));
    gl.uniform1f(U("FILM"), lp("film", "amount"));
    gl.uniform1f(U("THICKNM"), lp("film", "thicknessNm", 420));
    gl.uniform1f(U("AMBER"), lp("amber", "amount"));
    gl.uniform1f(U("AMBTHICK"), lp("amber", "thickness", 0.55));
    gl.uniform1f(U("FEED"), lp("feed", "amount"));
    gl.uniform1f(U("DECAY"), lp("feed", "decay", 0.86));
    gl.uniform1f(U("PRINTA"), lp("print", "amount"));
    gl.uniform1f(U("RDMIX"), rdEnabled ? rdParams.mix : 0);
    gl.uniform1f(U("RDON"), rdEnabled ? 1 : 0);
    const absorb = hexToRgb(registry.getLayer("amber").params.absorption || "#A83319");
    const thin = hexToRgb(registry.getLayer("amber").params.thinTint || "#C7724E");
    const ground = hexToRgb(currentPreset.ground);
    const accent = hexToRgb(currentPreset.accent);
    gl.uniform3f(U("ABSORB"), absorb[0], absorb[1], absorb[2]);
    gl.uniform3f(U("THINTINT"), thin[0], thin[1], thin[2]);
    gl.uniform3f(U("GROUND"), ground[0], ground[1], ground[2]);
    gl.uniform3f(U("ACCENT"), accent[0], accent[1], accent[2]);
    drawQuad(gl, quad);

    hdr.apply(sceneTarget, null, {
      exposureEv: scene.exposureEv,
      tonemapOp: scene.tonemapOp,
      bloomThreshold: Math.max(0.72, scene.bloomThreshold ?? 0.78),
      bloomStrength: Math.min(0.5, scene.bloomStrength ?? 0.26),
    });

    gl.bindFramebuffer(gl.FRAMEBUFFER, prevPair.write.fbo);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(comp);
    drawQuad(gl, quad);
    prevPair.swap();

    pointer.vx *= 0.9;
    pointer.vy *= 0.9;
  }

  function pointerEvent(e) {
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = 1 - (e.clientY - rect.top) / rect.height;
    const now = performance.now();
    if (lastPx != null && now > lastPt) {
      const dt = (now - lastPt) / 1000;
      pointer.vx = pointer.vx * 0.6 + ((nx - lastPx) / Math.max(dt, 0.008)) * 0.4;
      pointer.vy = pointer.vy * 0.6 + ((ny - lastPy) / Math.max(dt, 0.008)) * 0.4;
    }
    lastPx = nx;
    lastPy = ny;
    lastPt = now;
    pointer.x = nx;
    pointer.y = ny;
    pointer.pressure = e.pressure > 0 ? e.pressure : e.buttons ? 0.6 : pointer.pressure;
  }

  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    lastPx = null;
    pointer.active = true;
    pointer.pressure = e.pressure > 0 ? e.pressure : 0.6;
    pointerEvent(e);
    bypass = true;
    canvas._hold = setTimeout(() => {
      bypass = true;
    }, 280);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!pointer.active && e.buttons === 0) {
      pointerEvent(e);
      return;
    }
    pointerEvent(e);
    if (Math.hypot(pointer.vx, pointer.vy) > 0.15) bypass = false;
  });
  const endPtr = () => {
    pointer.active = false;
    pointer.pressure = 0;
    lastPx = null;
    bypass = false;
    clearTimeout(canvas._hold);
  };
  canvas.addEventListener("pointerup", endPtr);
  canvas.addEventListener("pointercancel", endPtr);

  const uploadInput = document.createElement("input");
  uploadInput.type = "file";
  uploadInput.accept = "image/*,video/*";
  uploadInput.hidden = true;
  uploadInput.addEventListener("change", () => {
    const file = uploadInput.files?.[0];
    if (!file) return;
    const url = trackUrl(URL.createObjectURL(file));
    if (file.type.startsWith("video")) {
      videoEl = document.createElement("video");
      videoEl.src = url;
      videoEl.loop = true;
      videoEl.muted = true;
      videoEl.playsInline = true;
      videoEl.play();
      registry.setSceneParams({ sourceKind: "upload" });
    } else {
      videoEl = null;
      const img = new Image();
      img.onload = () => upload(img);
      img.src = url;
      registry.setSceneParams({ sourceKind: "upload" });
    }
    inspector.render();
  });
  document.body.appendChild(uploadInput);

  const inspector = createInspector({
    registry,
    presets: PRESETS,
    sources: SOURCES,
    audio,
    history,
    onPreset: (preset) => applyPreset(preset),
    onResetPreset: () => applyPreset(currentPreset),
    onSavePreset: () => {
      const name = `Custom ${PRESETS.length + 1}`;
      const id = `custom-${Date.now()}`;
      const saved = {
        ...currentPreset,
        id,
        name,
        layers: registry.state.layers.map((l) => ({ ...l, params: { ...l.params } })),
      };
      saved.layerParams = saved.layers.map((l) => l.params);
      PRESETS.push(saved);
      applyPreset(saved);
    },
    onSource: (id) => {
      if (id === "upload") {
        uploadInput.click();
        return;
      }
      loadSource(id);
      inspector.render();
    },
    onExportPng: () => {
      canvas.toBlob((b) => {
        const a = document.createElement("a");
        a.href = trackUrl(URL.createObjectURL(b));
        a.download = `shader-stack-${currentPreset.id}.png`;
        a.click();
      }, "image/png");
    },
    onExportWebm: () => {
      if (rec && rec.state === "recording") {
        rec.stop();
        return;
      }
      if (!canvas.captureStream || !window.MediaRecorder) return;
      chunks = [];
      const mime = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m));
      rec = new MediaRecorder(canvas.captureStream(30), mime ? { mimeType: mime } : undefined);
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        const a = document.createElement("a");
        a.href = trackUrl(URL.createObjectURL(new Blob(chunks, { type: "video/webm" })));
        a.download = `shader-stack-${currentPreset.id}.webm`;
        a.click();
      };
      rec.start();
    },
    onShare: async () => {
      const q = new URLSearchParams({ preset: currentPreset.id, src: registry.state.scene.sourceKind });
      const url = `${location.origin}${location.pathname}?${q}`;
      try {
        await navigator.clipboard.writeText(url);
      } catch {
        prompt("Stack link", url);
      }
    },
    onUndo: () => {
      history.undo();
      inspector.render();
    },
    onRedo: () => {
      history.redo();
      inspector.render();
    },
    renderThumb: (thumb, preset) => {
      const img = mandalaImages[preset.sourceKind] || mandalaImages.ember;
      const c = thumb.getContext("2d");
      c.fillStyle = preset.ground;
      c.fillRect(0, 0, 64, 64);
      if (img && img.complete) c.drawImage(img, 0, 0, 64, 64);
      c.fillStyle = preset.accent + "66";
      c.fillRect(0, 0, 64, 64);
    },
  });

  registry.state.routes = [
    {
      id: "route-low-feed",
      source: "audio",
      feature: "low",
      targetLayerId: "rd",
      targetParamId: "feed",
      depth: 0.004,
      enabled: true,
      attackMs: 20,
      releaseMs: 180,
    },
    {
      id: "route-onset-film",
      source: "audio",
      feature: "onset",
      targetLayerId: "film",
      targetParamId: "amount",
      depth: 0.18,
      enabled: true,
      attackMs: 12,
      releaseMs: 160,
    },
  ];
  audio.setRoute(registry.state.routes[0]);
  audio.setRoute(registry.state.routes[1]);

  const q = new URLSearchParams(location.search);
  const start = PRESETS.find((p) => p.id === q.get("preset") || p.name === q.get("preset")) || PRESETS[0];
  registry.setSceneParams({
    sourceKind: "ember",
    presetId: start.id,
    exposureEv: start.exposureEv,
    tonemapOp: start.tonemapOp,
    bloomThreshold: 0.78,
    bloomStrength: 0.26,
    audioPlay: false,
    modDepth: 0.28,
  });
  applyPreset(start, { silent: true });
  if (q.get("src")) loadSource(q.get("src"));
  if (q.get("hud") === "0") inspector.root.style.display = "none";

  const ember = new Image();
  ember.onload = () => {
    mandalaImages.ember = ember;
    if ((registry.state.scene.sourceKind || "ember") === "ember") upload(ember);
    inspector.render();
  };
  ember.src = "assets/mandala-ember.jpg";

  gpuReady = true;
  resizeGpu();
  engine.start();

  window.__stack = {
    registry,
    audio,
    engine,
    presets: PRESETS,
    applyPreset: (id) => applyPreset(PRESETS.find((p) => p.id === id || p.name === id) || PRESETS[0]),
    rdSteps: () => rd.lastFrameSteps || 0,
    rdState: () => ({ packed: rd.packed, size: rd.size, caps: rd.caps, steps: rd.lastFrameSteps || 0 }),
    measureRmse: () => measureRmse(engine.gl, quad, { n: 128, steps: 220 }),
    stats: () => engine.stats(),
    simulateContextLoss: () => engine.simulateContextLoss(),
    pointer,
    uiShare: () => inspector.uiShare(),
    setSnap: (s) => inspector.setSnap(s),
    loadAudioFile: (file) => audio.loadFile(file),
    playAudio: () => audio.play(),
    pauseAudio: () => audio.pause(),
    seekAudio: (t) => audio.seek(t),
    dispose: () => {
      engine.dispose();
      audio.dispose();
      rd.dispose();
      hdr.dispose();
      pool.dispose();
      objectUrls.forEach((u) => URL.revokeObjectURL(u));
    },
  };
}

bootShaderStack().catch((err) => {
  console.error(err);
});
