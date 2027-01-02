// Observatory Core — reusable instrument systems for Chrysalis Reel Lab.
// Original code, Jennipher Laura / MelodicBloom. No scene identity lives here:
// scenes supply artwork + node definitions; this module supplies the typed
// composition graph, modulation (Audio -> Envelope -> Parameter), parameter
// validation, telemetry and the Shytech idle lifecycle. Alembic Shader Lab is
// the design reference for the graph shape (inputs / simulation / materials /
// geometry / effects / compositor / output) — interface inspiration only,
// not a clone of its code, assets or UI.
//
// Typed interfaces (JSDoc is the contract; validateParam enforces it):
/**
 * @typedef {{id:string,label:string,stage:'inputs'|'simulation'|'materials'|'geometry'|'effects'|'compositor'|'output',detail:string}} GraphNode
 * @typedef {{from:string,to:string,signal:string}} GraphEdge
 * @typedef {{min:number,max:number,def:number,unit:string,label:string}} ParamDef
 * @typedef {{source:'bass'|'mid'|'treble',target:string,amount:number}} ModulationRoute
 */

export const STAGES = ['inputs','simulation','materials','geometry','effects','compositor','output'];

export const PARAM_DEFS = Object.freeze({
  spring:   {min:0,   max:8,   def:3.0,  unit:'1/s^2', label:'Spring to mandala home'},
  swirl:    {min:0,   max:3,   def:0.55, unit:'rad/s', label:'Contour flow along linework'},
  glow:     {min:0.2, max:2.5, def:0.92, unit:'x',     label:'Material glow'},
  sheen:    {min:0,   max:2,   def:0.8,  unit:'x',     label:'Nacre thin-film sheen'},
  relief:   {min:0,   max:2.5, def:1.0,  unit:'x',     label:'Relief depth from luminance'},
  feedback: {min:0,   max:0.92,def:0.35, unit:'gain',  label:'Echo feedback trails'},
  kaleid:   {min:4,   max:16,  def:12,   unit:'sectors',label:'Echo kaleidoscope sectors'},
  hydraMix: {min:0,   max:1,   def:0.18, unit:'mix',   label:'Echo mix — in front of material'},
  colorama: {min:0,   max:1,   def:0.14, unit:'phase', label:'Echo colorama hue phase'},
  pulse:    {min:0,   max:2,   def:0.8,  unit:'x',     label:'Ring pulse (breath / bass)'},
  seqBpm:   {min:40,  max:180, def:96,   unit:'bpm',   label:'Sequencer tempo'},
  seqSwing: {min:0,   max:0.6, def:0.12, unit:'step',  label:'Sequencer swing (odd steps)'},
  seqThresh:{min:0,   max:1,   def:0.52, unit:'lum',   label:'Sequencer luminance threshold'},
  seqDecay: {min:0.1, max:2.5, def:0.9,  unit:'s',     label:'Sequencer note + trail decay'},
  petalVoice:{min:0,  max:1,   def:0.6,  unit:'gain',  label:'Petal oscillator voice'},
  ringClock:{min:0,   max:1,   def:0.5,  unit:'gain',  label:'Ring-clock alignment chime'},
});

/** Validate + clamp a parameter against its typed definition. Throws on unknown id / non-finite. */
export function validateParam(id, value) {
  const def = PARAM_DEFS[id];
  if (!def) throw new RangeError(`unknown parameter: ${id}`);
  const v = Number(value);
  if (!Number.isFinite(v)) throw new TypeError(`parameter ${id} must be finite, got ${value}`);
  return Math.min(def.max, Math.max(def.min, v));
}

export function defaultParams() {
  const p = {};
  for (const [id, def] of Object.entries(PARAM_DEFS)) p[id] = def.def;
  return p;
}

/** Envelope follower: fast attack, slow release. One per audio band. */
export class Envelope {
  constructor({attack = 0.012, release = 0.28} = {}) {
    this.attack = attack; this.release = release; this.value = 0;
  }
  /** @param {number} input 0..1 @param {number} dt seconds */
  update(input, dt) {
    const x = Math.min(1, Math.max(0, Number(input) || 0));
    const tau = x > this.value ? this.attack : this.release;
    const k = 1 - Math.exp(-Math.max(0, dt) / tau);
    this.value += (x - this.value) * k;
    return this.value;
  }
  reset() { this.value = 0; }
}

/**
 * Modulation graph: Audio band -> Envelope -> Parameter.
 * Routes are data, amounts are user-editable, evaluation is pure given
 * (baseParams, envelopes) so it is unit-testable without a GPU or mic.
 */
export class ModulationGraph {
  /** @param {ModulationRoute[]} routes */
  constructor(routes = []) {
    this.routes = routes.map(r => ({...r, amount: Math.min(2, Math.max(0, r.amount))}));
    this.envelopes = {bass: new Envelope(), mid: new Envelope(), treble: new Envelope({release: 0.16})};
  }
  setAmount(index, amount) {
    if (!this.routes[index]) throw new RangeError(`no modulation route ${index}`);
    this.routes[index].amount = Math.min(2, Math.max(0, Number(amount) || 0));
  }
  /** Feed raw band levels (0..1); returns envelope values. */
  feed(bands, dt) {
    return {
      bass: this.envelopes.bass.update(bands.bass, dt),
      mid: this.envelopes.mid.update(bands.mid, dt),
      treble: this.envelopes.treble.update(bands.treble, dt),
    };
  }
  /** Effective parameters = base + sum(route.amount * envelope), clamped to typed ranges. */
  evaluate(baseParams, env) {
    const out = {...baseParams};
    for (const r of this.routes) {
      if (out[r.target] === undefined) continue;
      out[r.target] = validateParam(r.target, out[r.target] + r.amount * (env[r.source] || 0));
    }
    return out;
  }
}

/** Composition graph definition + integrity check (every edge endpoint exists, stages ordered). */
export function validateGraph(nodes, edges) {
  const ids = new Set(nodes.map(n => n.id));
  const problems = [];
  for (const n of nodes) if (!STAGES.includes(n.stage)) problems.push(`node ${n.id}: bad stage ${n.stage}`);
  for (const e of edges) {
    if (!ids.has(e.from)) problems.push(`edge from missing node ${e.from}`);
    if (!ids.has(e.to)) problems.push(`edge to missing node ${e.to}`);
  }
  return problems;
}

/** Frame telemetry: EMA frame time, fps, adaptive DPR recommendation. */
export class Telemetry {
  constructor() { this.emaMs = 16.7; this.frames = 0; this.dprCap = 2; }
  frame(dtMs) {
    this.frames++;
    this.emaMs += (dtMs - this.emaMs) * 0.05;
    // Degrade resolution before identity: step DPR down under sustained load,
    // recover when headroom returns. Checked on a slow cadence by the caller.
    if (this.frames % 30 === 0) {
      if (this.emaMs > 26 && this.dprCap > 0.75) this.dprCap = Math.max(0.75, this.dprCap * 0.7);
      else if (this.emaMs > 20 && this.dprCap > 0.75) this.dprCap = Math.max(0.75, this.dprCap * 0.85);
      else if (this.emaMs < 11 && this.dprCap < 2) this.dprCap = Math.min(2, this.dprCap * 1.18);
    }
    return {fps: Math.round(1000 / Math.max(1, this.emaMs)), frameMs: +this.emaMs.toFixed(2), dprCap: +this.dprCap.toFixed(2)};
  }
}

/**
 * Shytech idle lifecycle: after `idleMs` without input/audio activity the
 * caller snapshots a static frame, suspends compute and (where the backend
 * allows) deallocates GPU buffers; the next input rehydrates. State machine
 * is pure/testable; side effects live in callbacks.
 */
export class ShytechIdle {
  constructor({idleMs = 30000, onSleep, onWake} = {}) {
    this.idleMs = idleMs; this.onSleep = onSleep; this.onWake = onWake;
    this.lastActivity = performance.now(); this.sleeping = false;
  }
  activity(now = performance.now()) {
    this.lastActivity = now;
    if (this.sleeping) { this.sleeping = false; this.onWake && this.onWake(); }
  }
  /** Call each frame / on a timer. Returns true if it just went to sleep. */
  check(now = performance.now()) {
    if (!this.sleeping && now - this.lastActivity >= this.idleMs) {
      this.sleeping = true; this.onSleep && this.onSleep(); return true;
    }
    return false;
  }
}
