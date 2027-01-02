# Observatory — Phase 1 + 2, and the Reel Lab Restoration & Upgrade Plan

Objective, undiluted: a professional interconnected real-time audiovisual creative
instrument. Product / rendering-system rehabilitation, not cosmetic. Preserve
artwork and scene identities; rebuild the underlying reusable systems.

Sources: Jennipher's Observatory docx parts 3–4 (WebGPU/TSL compute, Hydra
feedback, Abalone Resonance specimen HYDRA-SPEC-2026-1113, Cybernetic/Quantum
specimen, Shytech thermal protocol, Nacre-Field) and Alembic Shader Lab as the
primary design reference for composition-graph shape. Alembic is interface
inspiration only — no code, assets, text or UI cloned. Hydra (AGPL) is loaded
from its CDN and credited in-page; Three.js (MIT) from CDN pinned 0.188.0.

## v2 — material, not overlay (Jan 1, 2027, Jennipher: "effects just overlay a transparent photo")

She was right: v1 composited a 34%-opacity mandala disc under the particles
and fed Hydra / the fallback shader the mandala-lotus image as a
screen-blended layer. All of that is removed. There is now **no artwork
image anywhere in the render path** — no disc, no CSS background, no Hydra
image source, no fallback texture from file. The artwork file is read once
at seed time and converted into per-shard material properties; after that
the mandala exists only as simulated matter:

- **Stratified shard mosaic.** grid×grid opaque beveled shards (256×256 =
  65,536 default) tile the square slab with grout seams, so at rest the
  whole artwork — butterflies, pearl centre — is recognisable as solid
  mosaic, crisp, with a squircle fringe where corner shards sit loose.
- **Sampled physics.** Per shard: albedo (hers, saturation-restored),
  nacre thickness (luminance+saturation), spring stiffness (edge ridges
  hold form, valleys flow), mass, relief height, luminance gradient.
  Forces: per-shard spring home, contour-tangent flow along her linework
  (rings counter-rotate), bass ring-wave through the material, pointer
  vortex + velocity sweep + lift with local melt (stiffness softens under
  the finger, then the form remembers itself).
- **Sampled optics.** Fragment thin-film interference with OPD from sampled
  thickness + view angle + speed; bevel normal tilted by her gradient;
  Fresnel, specular glint on ridges, filmic shoulder. Opaque, depth-tested,
  normal blending — no additive/screen wash.
- **Echo, not overlay.** Kaleid/feedback (Hydra when CDN loads, built-in
  shader otherwise) is fed **only by the material canvas**, sits behind the
  opaque slab at low mix, AGC-clamped. State reports
  `photoOverlay:false`, `hydraSource:'material-canvas-only'`.
- Both engines implement the same force/optics model: WebGPU TSL compute
  (vec4 storage buffers incl. mat/grad) and WebGL2 transform feedback.
  New typed params: `sheen`, `relief`. Adaptive DPR steps down faster
  under sustained load (resolution before identity).

QA v2 (headless Chromium, phone 390×844, SwiftShader): rest frame solid
and recognisable at 65k and 16k; synthetic drag visibly smears/lifts the
material and it reforms on release; overlay audit in-page confirms no disc
element and no artwork img; zero console errors. Software fps (3–8) is
SwiftShader only — real phone fps/finger/mic/Hydra remain Jennipher's check,
and the WebGPU/Hydra CDN paths could not load in the sandbox, so their
on-phone behaviour is not claimed.

## What shipped in the first slice (v1, superseded above)

`observatory.html` + `observatory-core.js`, linked from the Reel Lab hub.

- **Phase 1 — WebGPU TSL particle compute.** `instancedArray` vec4 storage
  buffers (position / velocity / home / colour; vec4 = 16-byte alignment by
  construction, the doc's named corruption risk handled structurally).
  `Fn(...).compute(N)` dispatched per frame, `positionNode`/`colorNode` read
  the same buffers — zero CPU readback, zero per-frame upload. Forces: spring
  to mandala home, tangential swirl, curl-ish field, bass radial pulse,
  pointer attractor. Damping `exp(-2.1 dt)`, speed clamp 3.2, dt clamp 50 ms.
  16,384 / 65,536 / 131,072 particles (user-selectable; 65,536 default —
  phone-honest, not the doc's unmeasured 37M claim).
- **Her mandala is the material.** Particles are seeded by sampling her actual
  `assets/mandala-hero.jpg` (luminance+saturation weighted), coloured from her
  pixels thin-film-shifted toward the Abalone specimen palette
  (#ffc8dd #ffafcc #bde0fe #a2d2ff #b5e2fa #cdb4db #edf6f9 #e2ece9).
  Cybernetic preset uses the second specimen palette and 0.85 feedback.
- **Phase 2 — Hydra Abalone Resonance.** hydra-synth 1.4.0, non-global,
  `detectAudio:false`, manual tick. `s0` = her mandala-lotus image, `s1` =
  particle canvas (bound when the browser allows; state reports which).
  Chains from the specimen: `kaleid(12).modulate(osc(4,.3).kaleid(8))`,
  FFT segment expander `4 + mid*10` sectors, shape layer, `colorama`,
  feedback `blend(src(o0).scale(1.012).rotate(.0015), decay)` with decay
  0.35 Abalone / 0.85 Cybernetic, brightness/contrast clamp as AGC guard.
  If Hydra fails to load, a built-in WebGL2 feedback shader implements the
  same kaleid/feedback/colorama with a true luminance AGC soft clamp —
  the scene never dies because a CDN did.
- **WebGL2 fallback.** Transform-feedback ping-pong (position/velocity),
  same force model in GLSL, additive point sprites with crisp cores.
  `?force=webgl2` / `?force=webgpu` for QA. Backend is named in telemetry
  and `window.__observatoryState` — never silently downgraded.
- **Shytech idle.** 30 s without input (or audio energy): composite snapshot
  to WebP overlay, RAF/compute suspended, wake on pointer/key. Constraint,
  stated plainly: GPU buffers are retained while resting so rehydration is
  instant and lossless; full deallocation + rebuild is the hard mode still
  to wire per-backend (WebGPU `dispose()` exists; a lost WebGL2 context
  cannot be re-acquired on the same canvas). `?idle=<ms>` for testing.
- **Sound and belief.** Touch tones: pentatonic pitch by radius (centre =
  highest), sine with exponential decay — you hear the material's geometry.
  Mic/file FFT drives bass/mid/treble envelopes. Touch wiring and audio
  wiring are separate uniforms and separate code paths, always.
- **Output.** PNG composite at 2×, WebM recording of the composited stage,
  clean mode (H), reduced-motion respect, adaptive DPR (degrade resolution
  before identity), live telemetry (backend, count, fps, frame ms, DPR).

## Composition graph (Alembic-shaped, original interfaces)

Inputs (mandala / touch / audio) → Simulation (TSL compute | TF) →
Materials (thin-film palette) → Geometry (point disc) → Effects (Hydra
kaleid/feedback/colorama/AGC) → Compositor (screen blend, glow) → Output
(live / PNG / WebM / snapshot). Nodes and edges are data in the page,
rendered in the Graph panel, integrity-checked by `validateGraph`.

Modulation: **Audio → Envelope → Parameter.** Routes are data
(bass→pulse, mid→swirl, treble→colorama, bass→glow, mid→kaleid), amounts
user-editable, envelopes attack 12 ms / release 280 ms. Evaluation is a pure
function of (base params, envelopes) — unit-testable without GPU or mic.

Typed parameter contract (`observatory-core.js`): every parameter has
min/max/default/unit/label; `validateParam` clamps and throws on unknown id
or non-finite input. Public API: `window.__observatory`
{version, graph, getState, setParam, setModulationAmount, applyPreset,
snapshot}. Core classes: `Envelope`, `ModulationGraph`, `Telemetry`,
`ShytechIdle`, `validateGraph` — no scene identity inside; every Reel Lab
scene can adopt them without changing what it looks like.

## Restoration & upgrade plan for the whole Reel Lab

Preserve: all eleven scene identities, her artwork as material, palettes,
captions, URLs. Rebuild underneath, scene by scene, in this order:

1. **Shared core adoption.** Each scene imports `observatory-core.js` for
   params/modulation/telemetry/idle instead of its own ad-hoc wiring.
   Touch/audio separation becomes structural, not per-scene discipline.
2. **One compositor.** Screen-blend effects layer + AGC + ACES grade as a
   shared stage; scenes render into it rather than each rolling post.
3. **Backend honesty.** Every scene reports backend/count/fps/DPR in the
   same telemetry shape; software-QA numbers never presented as phone fps.
4. **Graph per scene.** Each scene declares its nodes/edges; the hub can
   then show the instrument as one interconnected system, presets can
   cross scenes, and modulation routes become global (one mic, many scenes).
5. **Output parity.** PNG/WebM/snapshot/Shytech from the shared core in
   every scene; recording composites audio where the scene makes sound.
6. **Then** Nacre-Field SDF raymarcher (temporal reprojection, audio step
   culling) and Phase 3 Svelte parameter graph / OSC / engine parity —
   measured on her phone before any latency or particle-count claim.

Weights, visible: benchmark fidelity and her artwork first, sellable finish
second, phone performance as the hard constraint that degrades resolution
before identity. No silent winner/loser between WebGPU and fallback — both
are first-class, named, and QA'd.

## QA

Headless Chromium, phone 390×844, both backends forced, screenshots +
state JSON + console errors captured in `qa-observatory/`. Software
rendering only — real phone fps, finger feel, mic and Hydra canvas-source
behaviour are Jennipher's check. Claims in this doc are limited to what
that QA measured; docx scores and 37M-particle / sub-ms figures were not
adopted as facts.
