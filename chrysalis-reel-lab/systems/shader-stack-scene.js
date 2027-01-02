/**
 * Shader Stack Pass 2 scene.
 * Restores the Step 0 modifier vocabulary on the shared systems.
 */

import { createRegistry, makeEffect } from "./parameter-registry.js";
import { createFboPool } from "./fbo-pool.js";
import { createCompositionEngine } from "./composition-engine.js";
import { createHdrTonemap, TONEMAP_OPS } from "./hdr-tonemap.js";
import { createAudioIntelligence } from "./audio-intelligence.js";
import { createGrayScott, aspectGrid, measureRmse, clampDt } from "./gray-scott.js";
import { createInspector, createHistory } from "./inspector.js";
import { COMP_FS } from "./shader-stack-compositor.js";
import {
  MODIFIERS,
  STEP0_PRESETS,
  PALETTES,
  PALMIX,
  TONEMAP_FOR,
  modifierEffects,
  slug,
} from "./shader-stack-catalog.js";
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
    { id: "sourceKind", label: "Source", type: "enum", default: "ember", tier: "essential", modulatable: false, options: SOURCES.map((s) => ({ value: s.id, label: s.label })) },
    { id: "presetId", label: "Preset", type: "enum", default: "turing-coral", tier: "essential", modulatable: false, options: [] },
    { id: "exposureEv", label: "Exposure", type: "float", default: 0, min: -3, max: 3, step: 0.01, unit: "EV", tier: "essential" },
    { id: "tonemapOp", label: "Tonemap", type: "enum", default: "aces", tier: "essential", options: TONEMAP_OPS.map((o) => ({ value: o.value, label: o.label })) },
    { id: "bloomThreshold", label: "Bloom threshold", type: "float", default: 0.78, min: 0.72, max: 1.2, step: 0.01, tier: "advanced", safeRange: [0.72, 1.2] },
    { id: "bloomStrength", label: "Bloom strength", type: "float", default: 0.22, min: 0, max: 0.5, step: 0.01, tier: "advanced", safeRange: [0, 0.5] },
    { id: "stir", label: "Stir", type: "float", default: 1, min: 0, max: 1, step: 0.01, tier: "advanced" },
  ],
});

const SOURCE_DESC = makeEffect({
  id: "input.source",
  pack: "composition",
  kind: "input",
  parameters: [{ id: "palMix", label: "Palette mix", type: "float", default: 0.1, min: 0, max: 1, step: 0.01, tier: "advanced" }],
});

const RD_DESC = makeEffect({
  id: "sim.gray-scott",
  pack: "simulation",
  kind: "simulation",
  epistemicClaim: "numerical-simulation",
  parameters: [
    { id: "mix", label: "Coral mix", type: "float", default: 0, min: 0, max: 1, step: 0.01, tier: "essential" },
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
});

const AMBER_DESC = makeEffect({
  id: "mat.liquid-glass",
  pack: "material-morphology",
  kind: "material",
  epistemicClaim: "physically-inspired",
  parameters: [
    { id: "amount", label: "Amber glass", type: "float", default: 0, min: 0, max: 1, step: 0.01, tier: "essential" },
    { id: "thickness", label: "Thickness", type: "float", default: 0.7, min: 0.05, max: 1.4, step: 0.01, tier: "essential" },
  ],
});

function layer(id, effectId, name, group, params = {}, enabled = false) {
  return {
    id, effectId, effectVersion: "1.0.0", name, group,
    enabled, visible: true, locked: false, order: 0,
    blendMode: "normal", opacity: 1, params, modulationRoutes: [],
    serializationVersion: "1.0.0",
  };
}

function baseLayers(amounts = {}, extras = {}) {
  const layers = [
    layer("src", "input.source", "Mandala source", "Source", { palMix: extras.palMix ?? 0.1 }, true),
    layer("rd", "sim.gray-scott", "Turing coral", "Simulation", { mix: extras.rdMix ?? 0, feed: 0.0545, kill: 0.062, stepsPerFrame: 8 }, Boolean(extras.rd)),
    layer("amber", "mat.liquid-glass", "Amber glass", "Glass & light", { amount: extras.amber ?? 0, thickness: 0.72 }, Boolean(extras.amber)),
  ];
  for (const [key, label, group] of MODIFIERS) {
    const effectId = MODIFIERS.find((m) => m[0] === key)[3];
    const neutral = key === "exposure" || key === "temp" ? 0.5 : 0;
    const amount = amounts[key] ?? neutral;
    const enabled = key === "exposure" || key === "temp" ? Math.abs(amount - 0.5) > 0.001 : amount > 0.001;
    layers.push(layer(key, effectId, label, group, { amount, ...(key === "kaleido" ? { segments: 12 } : {}) }, enabled || extras.enableAll));
  }
  return layers;
}

function makePreset(name, amounts, extras = {}) {
  const palette = PALETTES[name] || PALETTES["Clean Mandala"];
  return {
    id: slug(name),
    name,
    accent: palette[2],
    ground: "#050310",
    palette,
    palMix: PALMIX[name] ?? 0.12,
    tonemapOp: TONEMAP_FOR[name] || "aces",
    exposureEv: extras.exposureEv ?? (((amounts.exposure ?? 0.5) - 0.5) * 1.2 + (EXPOSURE_TRIM[name] ?? 0)),
    sourceKind: extras.sourceKind || "ember",
    layers: baseLayers(amounts, { palMix: PALMIX[name] ?? 0.12, ...extras }),
  };
}

const EXPOSURE_TRIM = {
  "Prism Bloom": -1.15,
  Euphoria: -1.55,
  "AgX Punchy": -0.85,
  "Impossible Portal": -0.45,
  "Feedback Echo": -0.45,
  "Kaleido Cathedral": -0.15,
  Cinematic: -0.1,
  Elemental: -0.1,
};

const PRESETS = [
  makePreset("Turing Coral", { film: 0.08, clarity: 0.12 }, { rd: true, rdMix: 0.28, sourceKind: "ember", exposureEv: -0.12 }),
  makePreset("Amber Lens", { flute: 0.08, film: 0.1, lens: 0.22 }, { amber: 0.94, sourceKind: "ember", exposureEv: -0.04 }),
  makePreset("Clean Mandala", {}, { sourceKind: "ember", exposureEv: -0.06 }),
  ...Object.entries(STEP0_PRESETS).map(([name, amounts]) => makePreset(name, amounts, {
    sourceKind: name === "Glass Lens" || name === "Feedback Echo" ? "crystal" : name === "Noir" || name === "Kaleido Cathedral" ? "hero" : "ember",
  })),
];

for (const preset of PRESETS) preset.layerParams = preset.layers.map((l) => ({ enabled: l.enabled, params: l.params }));
SCENE_DESC.parameters.find((p) => p.id === "presetId").options = PRESETS.map((p) => ({ value: p.id, label: p.name }));

const EFFECTS = [SCENE_DESC, SOURCE_DESC, RD_DESC, AMBER_DESC, ...modifierEffects()];

function $(id) { return document.getElementById(id); }

export async function bootShaderStack() {
  const canvas = $("gl");
  const registry = createRegistry(EFFECTS);
  const history = createHistory(registry);
  const audio = createAudioIntelligence();
  let gpuReady = false;
  const engine = createCompositionEngine({
    canvas,
    onResize: () => { if (gpuReady) resizeGpu(); },
    onFrame: (ctx) => frame(ctx),
    onContextRestored: () => rebuildGpu({ afterLoss: true }),
  });

  let gl = engine.gl;
  let quad = createFullscreenQuad(gl);
  let pool = createFboPool(gl);
  let hdr = createHdrTonemap(gl, pool, quad);
  let rd = createGrayScott(gl, quad);
  let comp = compileProgram(gl, FULLSCREEN_VS, COMP_FS);
  let sceneTarget = pool.alloc(Math.max(2, canvas.width), Math.max(2, canvas.height), { half: true });
  let prevPair = pool.pingPong(Math.max(2, canvas.width), Math.max(2, canvas.height), { half: true });
  let sourceTex = gl.createTexture();
  let useTex = 0;
  let videoEl = null;
  let objectUrls = [];
  let pointer = { x: 0.5, y: 0.5, vx: 0, vy: 0, pressure: 0, active: false };
  let lastPx = null, lastPy = null, lastPt = 0;
  let rec = null, chunks = [];
  let currentPreset = PRESETS[0];
  const thumbCache = new Map();
  const mandalaImages = {};
  let inspector;

  function trackUrl(url) { objectUrls.push(url); return url; }

  function upload(src) {
    gl.bindTexture(gl.TEXTURE_2D, sourceTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    useTex = 1;
  }

  function loadSource(kind) {
    registry.setSceneParams({ sourceKind: kind });
    videoEl = null;
    if (kind === "procedural") { useTex = 0; return; }
    if (kind === "text") {
      const t = document.createElement("canvas");
      t.width = 1024; t.height = 1024;
      const x = t.getContext("2d");
      x.fillStyle = "#050310"; x.fillRect(0, 0, 1024, 1024);
      x.fillStyle = "#f4eefc"; x.textAlign = "center"; x.font = "700 120px Georgia, serif";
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
      bloomThreshold: 0.78,
      bloomStrength: Math.min(0.22, 0.08 + (preset.layers.find((l) => l.id === "bloom")?.params.amount || 0) * 0.18),
      stir: 1,
    });
    registry.setLayers(preset.layers.map((l) => ({ ...l, params: { ...l.params } })));
    rd.reset();
    loadSource(preset.sourceKind);
    inspector?.setPresetId(preset.id);
    if (!silent) inspector?.render();
  }

  function resizeGpu() {
    if (!gpuReady || !engine.gl) return;
    gl = engine.gl;
    pool.release(sceneTarget);
    prevPair.dispose();
    sceneTarget = pool.alloc(canvas.width, canvas.height, { half: true });
    prevPair = pool.pingPong(canvas.width, canvas.height, { half: true });
    hdr.ensure(canvas.width, canvas.height);
    const grid = aspectGrid(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight, 384);
    rd.resize(grid.width, grid.height);
  }

  function rebuildGpu({ afterLoss } = {}) {
    gl = engine.gl;
    if (!afterLoss) {
      try { pool.dispose(); rd.dispose(); hdr.dispose(); } catch { /* old context already gone */ }
    }
    quad = createFullscreenQuad(gl);
    pool = createFboPool(gl);
    hdr = createHdrTonemap(gl, pool, quad);
    rd = createGrayScott(gl, quad);
    comp = compileProgram(gl, FULLSCREEN_VS, COMP_FS);
    sourceTex = gl.createTexture();
    sceneTarget = pool.alloc(canvas.width || 2, canvas.height || 2, { half: true });
    prevPair = pool.pingPong(canvas.width || 2, canvas.height || 2, { half: true });
    gpuReady = true;
    resizeGpu();
    loadSource(registry.state.scene.sourceKind || "ember");
  }

  function amount(id) {
    const l = registry.getLayer(id);
    if (!l || !l.enabled) {
      if (id === "exposure" || id === "temp") return 0.5;
      return 0;
    }
    return l.params.amount ?? 0;
  }

  function frame(ctx) {
    if (videoEl && videoEl.readyState >= 2) upload(videoEl);
    audio.update(performance.now());
    const rdLayer = registry.getLayer("rd");
    const rdParams = rdLayer.params;
    const rdEnabled = rdLayer.enabled && (rdParams.mix ?? 0) > 0.001;
    let steps = 0;
    if (rdEnabled && !rdParams.paused) {
      steps = rd.iterate({
        ...rdParams,
        dt: clampDt(rdParams.dt),
        brushX: pointer.active ? pointer.x : -10,
        brushY: pointer.active ? pointer.y : -10,
        brushAmt: pointer.active ? (rdParams.brushInject || 0) * 0.85 : 0,
      }, Math.max(0, rdParams.stepsPerFrame | 0));
    }
    rd.lastFrameSteps = steps;

    const scene = registry.state.scene;
    const U = (n) => gl.getUniformLocation(comp, n);
    const pal = currentPreset.palette.map(hexToRgb);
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
    gl.uniform2f(U("LENP"), pointer.x, pointer.y);
    gl.uniform1f(U("LENR"), 0.18);
    gl.uniform1f(U("T"), ctx.timeSec);
    gl.uniform1f(U("USE_TEX"), useTex);
    gl.uniform1f(U("PRESS"), pointer.pressure);
    gl.uniform1f(U("STIR"), scene.stir ?? 1);
    gl.uniform1f(U("GLOW"), 1);
    gl.uniform1f(U("BASS"), audio.frame.low || 0);
    gl.uniform1f(U("BEAT"), audio.frame.onset || 0);
    gl.uniform1f(U("KALSEG"), registry.getLayer("kaleido")?.params.segments ?? 12);
    gl.uniform1f(U("PALMIX"), registry.getLayer("src")?.params.palMix ?? 0.1);
    gl.uniform1f(U("PALEXP"), 1);
    gl.uniform3f(U("PA"), ...pal[0]);
    gl.uniform3f(U("PB"), ...pal[1]);
    gl.uniform3f(U("PC"), ...pal[2]);
    gl.uniform3f(U("PD"), ...pal[3]);
    for (const [key] of MODIFIERS) gl.uniform1f(U(key.toUpperCase()), amount(key));
    gl.uniform1f(U("EXPOSURE"), 0.5);
    gl.uniform1f(U("RDMIX"), rdEnabled ? rdParams.mix : 0);
    gl.uniform1f(U("RDON"), rdEnabled ? 1 : 0);
    const amber = registry.getLayer("amber");
    gl.uniform1f(U("AMBER"), amber?.enabled ? amber.params.amount : 0);
    gl.uniform1f(U("AMBTHICK"), amber?.params.thickness ?? 0.7);
    drawQuad(gl, quad);

    hdr.apply(sceneTarget, null, {
      exposureEv: scene.exposureEv,
      tonemapOp: scene.tonemapOp,
      bloomThreshold: Math.max(0.72, scene.bloomThreshold ?? 0.78),
      bloomStrength: Math.min(0.5, scene.bloomStrength ?? 0.22),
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
    lastPx = nx; lastPy = ny; lastPt = now;
    pointer.x = nx; pointer.y = ny;
    pointer.pressure = e.pressure > 0 ? e.pressure : e.buttons ? 0.6 : pointer.pressure;
  }

  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    lastPx = null;
    pointer.active = true;
    pointer.pressure = e.pressure > 0 ? e.pressure : 0.6;
    pointerEvent(e);
  });
  canvas.addEventListener("pointermove", (e) => {
    pointerEvent(e);
  });
  const endPtr = () => { pointer.active = false; pointer.pressure = 0; lastPx = null; };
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
      videoEl.src = url; videoEl.loop = true; videoEl.muted = true; videoEl.playsInline = true; videoEl.play();
    } else {
      const img = new Image();
      img.onload = () => upload(img);
      img.src = url;
    }
    registry.setSceneParams({ sourceKind: "upload" });
    inspector.render();
  });
  document.body.appendChild(uploadInput);

  inspector = createInspector({
    registry,
    presets: PRESETS,
    sources: SOURCES,
    catalog: MODIFIERS,
    audio,
    history,
    baseline: () => currentPreset,
    onPreset: (preset) => applyPreset(preset),
    onResetPreset: () => applyPreset(currentPreset),
    onSavePreset: () => {
      const name = `Custom ${PRESETS.length + 1}`;
      const saved = {
        ...currentPreset,
        id: `custom-${Date.now()}`,
        name,
        layers: registry.state.layers.map((l) => ({ ...l, params: { ...l.params } })),
        exposureEv: registry.state.scene.exposureEv,
        tonemapOp: registry.state.scene.tonemapOp,
        sourceKind: registry.state.scene.sourceKind,
      };
      saved.layerParams = saved.layers.map((l) => ({ enabled: l.enabled, params: l.params }));
      PRESETS.push(saved);
      applyPreset(saved);
    },
    onSource: (id) => { if (id === "upload") uploadInput.click(); else { loadSource(id); inspector.render(); } },
    onAddLayer: (key) => {
      history.begin("Add layer");
      registry.setLayerField(key, "enabled", true);
      const layerRef = registry.getLayer(key);
      if (layerRef && (layerRef.params.amount ?? 0) < 0.05) registry.setLayerParam(key, "amount", 0.45);
      history.commit();
      inspector.selectLayer(key);
    },
    onExportPng: () => canvas.toBlob((b) => { const a = document.createElement("a"); a.href = trackUrl(URL.createObjectURL(b)); a.download = `shader-stack-${currentPreset.id}.png`; a.click(); }, "image/png"),
    onExportWebm: () => {
      if (rec && rec.state === "recording") { rec.stop(); return; }
      if (!canvas.captureStream || !window.MediaRecorder) return;
      chunks = [];
      const mime = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m));
      rec = new MediaRecorder(canvas.captureStream(30), mime ? { mimeType: mime } : undefined);
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => { const a = document.createElement("a"); a.href = trackUrl(URL.createObjectURL(new Blob(chunks, { type: "video/webm" }))); a.download = `shader-stack-${currentPreset.id}.webm`; a.click(); };
      rec.start();
    },
    onShare: async () => {
      const q = new URLSearchParams({ preset: currentPreset.id, src: registry.state.scene.sourceKind });
      const url = `${location.origin}${location.pathname}?${q}`;
      try { await navigator.clipboard.writeText(url); } catch { prompt("Stack link", url); }
    },
    onUndo: () => { history.undo(); inspector.render(); },
    onRedo: () => { history.redo(); inspector.render(); },
    renderThumb: (thumb, preset) => renderPresetThumb(thumb, preset),
  });

  function renderPresetThumb(thumb, preset) {
    const c = thumb.getContext("2d");
    c.fillStyle = "#050310";
    c.fillRect(0, 0, thumb.width, thumb.height);
    const cached = thumbCache.get(preset.id);
    if (cached) {
      c.drawImage(cached, 0, 0, thumb.width, thumb.height);
      return;
    }
    if (preset.id === currentPreset.id && canvas.width > 2) {
      c.drawImage(canvas, 0, 0, thumb.width, thumb.height);
      const snap = document.createElement("canvas");
      snap.width = thumb.width;
      snap.height = thumb.height;
      snap.getContext("2d").drawImage(canvas, 0, 0, snap.width, snap.height);
      thumbCache.set(preset.id, snap);
    }
  }

  const q = new URLSearchParams(location.search);
  const start = PRESETS.find((p) => p.id === q.get("preset") || p.name === q.get("preset")) || PRESETS[0];
  registry.setSceneParams({
    sourceKind: "ember", presetId: start.id, exposureEv: start.exposureEv, tonemapOp: start.tonemapOp,
    bloomThreshold: 0.78, bloomStrength: 0.22, stir: 1,
  });
  applyPreset(start, { silent: true });
  if (q.get("src")) loadSource(q.get("src"));

  const ember = new Image();
  ember.onload = () => {
    mandalaImages.ember = ember;
    if ((registry.state.scene.sourceKind || "ember") === "ember") upload(ember);
    inspector.render();
  };
  ember.src = "assets/mandala-ember.jpg";
  for (const src of SOURCES) {
    if (!src.src || src.id === "ember") continue;
    const img = new Image();
    img.onload = () => { mandalaImages[src.id] = img; inspector.render(); };
    img.src = src.src;
  }

  gpuReady = true;
  resizeGpu();
  engine.start();

  window.__stack = {
    registry, audio, engine, presets: PRESETS,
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
    modifierCount: MODIFIERS.length,
    presetCount: PRESETS.length,
    dispose: () => { engine.dispose(); audio.dispose(); rd.dispose(); hdr.dispose(); pool.dispose(); objectUrls.forEach((u) => URL.revokeObjectURL(u)); },
  };
}

bootShaderStack().catch((err) => { console.error(err); });
