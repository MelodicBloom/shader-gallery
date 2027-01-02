/**
 * Typed parameter registry validated against
 * docs/wo-002/systems/schema/parameter.schema.json (runtime subset).
 */

export const SCHEMA_VERSION = "1.0.0";

const PARAM_TYPES = new Set([
  "float",
  "int",
  "bool",
  "enum",
  "color",
  "vec2",
  "vec3",
  "curve",
  "asset",
]);
const PARAM_TIERS = new Set(["essential", "advanced", "internal"]);
const PACKS = new Set([
  "composition",
  "audio",
  "hdr-optical",
  "spatial-3d",
  "glitch-signal",
  "material-morphology",
  "simulation",
]);
const KINDS = new Set([
  "input",
  "simulation",
  "material",
  "geometry",
  "effect",
  "compositor",
  "output",
]);

export function validateParameterSpec(spec) {
  const errors = [];
  if (!spec || typeof spec !== "object") return ["parameter is not an object"];
  if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(spec.id || "")) {
    errors.push(`invalid parameter id: ${spec.id}`);
  }
  if (!spec.label) errors.push(`${spec.id}: missing label`);
  if (!PARAM_TYPES.has(spec.type)) errors.push(`${spec.id}: invalid type ${spec.type}`);
  if (!PARAM_TIERS.has(spec.tier)) errors.push(`${spec.id}: invalid tier ${spec.tier}`);
  if (spec.default === undefined) errors.push(`${spec.id}: missing default`);
  if (spec.type === "enum") {
    if (!Array.isArray(spec.options) || spec.options.length === 0) {
      errors.push(`${spec.id}: enum requires options`);
    }
  }
  if ((spec.type === "float" || spec.type === "int") && spec.min != null && spec.max != null) {
    if (spec.min > spec.max) errors.push(`${spec.id}: min > max`);
  }
  return errors;
}

export function validateEffectDescriptor(desc) {
  const errors = [];
  if (!desc || typeof desc !== "object") return ["descriptor is not an object"];
  if (desc.schemaVersion !== SCHEMA_VERSION) errors.push(`${desc.id}: schemaVersion`);
  if (!/^[a-z0-9]+([.-][a-z0-9]+)*$/.test(desc.id || "")) errors.push(`invalid effect id: ${desc.id}`);
  if (!PACKS.has(desc.pack)) errors.push(`${desc.id}: invalid pack`);
  if (!KINDS.has(desc.kind)) errors.push(`${desc.id}: invalid kind`);
  if (!Array.isArray(desc.backends) || desc.backends.length === 0) {
    errors.push(`${desc.id}: backends required`);
  }
  if (!Array.isArray(desc.parameters)) errors.push(`${desc.id}: parameters required`);
  else desc.parameters.forEach((p) => errors.push(...validateParameterSpec(p)));
  return errors;
}

export function clampParam(spec, value) {
  if (spec.type === "bool") return Boolean(value);
  if (spec.type === "enum") {
    const ok = (spec.options || []).some((o) => o.value === value);
    return ok ? value : spec.default;
  }
  if (spec.type === "int") {
    let n = Math.round(Number(value));
    if (!Number.isFinite(n)) n = spec.default;
    if (spec.min != null) n = Math.max(spec.min, n);
    if (spec.max != null) n = Math.min(spec.max, n);
    return n;
  }
  if (spec.type === "float") {
    let n = Number(value);
    if (!Number.isFinite(n)) n = spec.default;
    if (spec.step) n = Math.round(n / spec.step) * spec.step;
    if (spec.min != null) n = Math.max(spec.min, n);
    if (spec.max != null) n = Math.min(spec.max, n);
    const safe = spec.safeRange;
    if (safe) n = Math.min(safe[1], Math.max(safe[0], n));
    return n;
  }
  if (spec.type === "color") return typeof value === "string" ? value : spec.default;
  return value ?? spec.default;
}

export function defaultsFromDescriptor(desc) {
  const out = {};
  for (const p of desc.parameters) out[p.id] = p.default;
  return out;
}

export function createRegistry(descriptors) {
  const effects = new Map();
  const errors = [];
  for (const desc of descriptors) {
    const e = validateEffectDescriptor(desc);
    if (e.length) errors.push(...e);
    effects.set(desc.id, desc);
  }
  if (errors.length) {
    const err = new Error(`Parameter registry failed schema checks: ${errors.join("; ")}`);
    err.errors = errors;
    throw err;
  }

  const listeners = new Set();
  const state = {
    scene: {},
    layers: [],
    routes: [],
  };

  function emit(reason) {
    for (const fn of listeners) fn(state, reason);
  }

  function findLayer(id) {
    return state.layers.find((l) => l.id === id);
  }

  function specFor(layer, paramId) {
    const desc = effects.get(layer.effectId);
    return desc?.parameters.find((p) => p.id === paramId);
  }

  return {
    effects,
    state,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    setSceneParams(params) {
      const desc = effects.get("scene.shader-stack");
      const next = { ...state.scene };
      for (const [key, value] of Object.entries(params)) {
        const spec = desc?.parameters.find((p) => p.id === key);
        next[key] = spec ? clampParam(spec, value) : value;
      }
      state.scene = next;
      emit("scene");
    },
    setLayers(layers) {
      state.layers = layers.map((layer, order) => ({
        serializationVersion: "1.0.0",
        enabled: true,
        visible: true,
        locked: false,
        blendMode: "normal",
        opacity: 1,
        modulationRoutes: [],
        inputRefs: {},
        ...layer,
        order,
        params: { ...defaultsFromDescriptor(effects.get(layer.effectId)), ...layer.params },
      }));
      emit("layers");
    },
    getLayer(id) {
      return findLayer(id);
    },
    setLayerParam(layerId, paramId, value, { silent } = {}) {
      const layer = findLayer(layerId);
      if (!layer || layer.locked) return;
      const spec = specFor(layer, paramId);
      if (!spec) return;
      layer.params[paramId] = clampParam(spec, value);
      if (!silent) emit("param");
    },
    setLayerField(layerId, field, value) {
      const layer = findLayer(layerId);
      if (!layer) return;
      layer[field] = value;
      emit("layer-field");
    },
    moveLayer(layerId, dir) {
      const i = state.layers.findIndex((l) => l.id === layerId);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= state.layers.length) return;
      const tmp = state.layers[i];
      state.layers[i] = state.layers[j];
      state.layers[j] = tmp;
      state.layers.forEach((l, order) => {
        l.order = order;
      });
      emit("reorder");
    },
    snapshot() {
      return JSON.parse(JSON.stringify({ scene: state.scene, layers: state.layers, routes: state.routes }));
    },
    restore(snap) {
      state.scene = JSON.parse(JSON.stringify(snap.scene || {}));
      state.layers = JSON.parse(JSON.stringify(snap.layers || []));
      state.routes = JSON.parse(JSON.stringify(snap.routes || []));
      emit("restore");
    },
    resolve(audioFrame, envelopes) {
      const resolved = {};
      for (const layer of state.layers) {
        const desc = effects.get(layer.effectId);
        const values = { ...layer.params };
        if (layer.enabled && layer.visible) {
          for (const route of [...(layer.modulationRoutes || []), ...state.routes]) {
            if (!route.enabled) continue;
            if (route.targetLayerId && route.targetLayerId !== layer.id) continue;
            const spec = desc.parameters.find((p) => p.id === route.targetParamId);
            if (!spec || spec.modulatable === false) continue;
            const feature = audioFrame?.[route.feature] ?? 0;
            const env = envelopes?.[route.id] ?? feature;
            const depth = route.depth ?? 0;
            const next = Number(values[spec.id]) + env * depth;
            values[spec.id] = clampParam(spec, next);
          }
        }
        resolved[layer.id] = values;
      }
      return resolved;
    },
    descriptor(effectId) {
      return effects.get(effectId);
    },
  };
}

export function makeEffect(partial) {
  return {
    schemaVersion: SCHEMA_VERSION,
    version: "1.0.0",
    backends: ["webgl2"],
    colorSpace: "linear-srgb",
    alphaMode: "opaque",
    inputs: [{ name: "src", type: "rgba16f" }],
    outputs: [{ name: "dst", type: "rgba16f" }],
    qualityTiers: {
      low: { enabled: true, dprMax: 1, maxPixels: 900000 },
      balanced: { enabled: true, dprMax: 1.5, maxPixels: 1600000 },
      high: { enabled: true, dprMax: 2, maxPixels: 2200000 },
    },
    deterministic: false,
    reducedMotionBehavior: "hold idle drift",
    epistemicClaim: "artistic-stylized",
    ...partial,
  };
}
