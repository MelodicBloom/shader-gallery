# Shader Stack Step 1 — Implementation Spec

- **Work order:** WO-002 Step 1
- **Scene:** `shader-stack`
- **Branch:** `feat/wo002-step1-shader-stack`
- **Owner:** Jennipher Laura Troup
- **Status:** `READY_FOR_IMPLEMENTATION` (spec committed before code)
- **Epistemic status of this document:** `proposed` until QA records measurements
- **Approval boundary:** work branch + preview deploys only. No merge to `main`. No production deploy. No Vercel project setting changes. PRs #66, #67, and #68 stay untouched.

Evidence tags follow the compiler: `observed`, `measured`, `tested`, `inferred`, `proposed`.

---

## 1. Scope

Prove the WO-002 shared architecture on Shader Stack only.

**In scope**

- Shared ES modules under `chrysalis-reel-lab/systems/` that later scenes can adopt: composition engine core, typed parameter registry, HDR/tonemap pass, audio intelligence v1, Gray–Scott simulation, inspector that reads a scene registry.
- Restore verified Gray–Scott reaction-diffusion as a first-class layer (`Turing Coral`).
- Remove the PR #67 muddy-grade approach (`col*=.58`, `col=mix(vec3(satL),col,.72)`). Current Step 0 tree is production-reconciled and does not contain those two lines (`observed` in `shader-stack.html` grade block); Step 1 must still refuse that approach and keep local value structure.
- Distinct presets, including a warm red/amber glass preset using T19 targets `#A83319` / `#C7724E`.
- Inspector per findings §9 and techniques T10 / T26 / T28.
- Preserve: 5 tonemap operators, image/video/text/mandala sources, URL preset sharing, PNG/WebM export, touch separate from AV.

**Out of scope**

- Migrating the other 11 scenes.
- Three.js / Rapier on Shader Stack boot.
- Copying Originkit, uberdesigner, or award-site source. Those items are measurements/technique only `(b)`.
- Claiming phone FPS from software GL.
- Production deploys, merges, or edits to PRs #66/#67/#68.

---

## 2. Parameters

Every user-facing control is a `ParameterSpec` validated at runtime against `docs/wo-002/systems/schema/parameter.schema.json`. The inspector renders only the selected layer's parameters plus scene-level essential controls. There is no generic 12-scene panel.

### 2.1 Scene-level essential parameters

| id | type | default | min | max | step | unit | tier | notes |
|---|---|---|---|---|---|---|---|---|
| `sourceKind` | enum | `ember` | | | | | essential | `hero`, `lotus`, `ember`, `crystal`, `procedural`, `upload`, `text` |
| `presetId` | enum | `turing-coral` | | | | | essential | baked starting states |
| `exposureEv` | float | 0.15 | -3 | 3 | 0.01 | EV | essential | applied in the single tonemap pass |
| `tonemapOp` | enum | `aces` | | | | | essential | `aces`, `agx`, `uchimura`, `reinhard`, `neutral` |
| `bloomThreshold` | float | 0.78 | 0.72 | 1.2 | 0.01 | linear | advanced | floor `.72` |
| `bloomStrength` | float | 0.28 | 0 | 0.5 | 0.01 | | advanced | cap `.5` |
| `audioPlay` | bool | false | | | | | essential | transport, not a shader mix |
| `modDepth` | float | 0.35 | 0 | 1 | 0.01 | | advanced | global modulation depth |

### 2.2 Layer contract

Each layer is a `LayerNode`: `id`, `effectId`, `effectVersion`, `name`, `enabled`, `visible`, `locked`, `order`, `params`, `blendMode`, `opacity`, `modulationRoutes`, `serializationVersion: "1.0.0"`.

Selecting a layer shows **that layer's parameters only**. Layer enable and opacity stay on the stack row.

### 2.3 Gray–Scott layer (`sim.gray-scott`)

| id | type | default | min | max | step | unit | tier | safeRange |
|---|---|---|---|---|---|---|---|---|
| `feed` | float | 0.0545 | 0.01 | 0.09 | 0.0001 | | essential | [0.014, 0.07] |
| `kill` | float | 0.062 | 0.04 | 0.075 | 0.0001 | | essential | [0.045, 0.07] |
| `du` | float | 0.85 | 0.2 | 1.0 | 0.01 | | advanced | [0.6, 1.0] |
| `dv` | float | 0.42 | 0.1 | 0.5 | 0.01 | | advanced | [0.3, 0.5] |
| `dt` | float | 1.0 | 0.1 | 1.1 | 0.01 | | advanced | [0.5, 1.1] |
| `stepsPerFrame` | int | 8 | 0 | 16 | 1 | | advanced | [0, 12] |
| `seed` | int | 1 | 0 | 9999 | 1 | | advanced | |
| `paused` | bool | false | | | | | advanced | |
| `brushInject` | float | 0.45 | 0 | 1 | 0.01 | | essential | |
| `mix` | float | 0.72 | 0 | 1 | 0.01 | | essential | visualization mix over the mandala |
| `shortEdge` | int | 384 | 128 | 512 | 32 | px | internal | quality-tier grid |

`dt` is clamped to `<= 1.1` in the solver. The hard instability gate is `dt < 1.45`.

### 2.4 Representative optical / material layers

Preserved modifier vocabulary is re-homed as typed layers. Each layer exposes `amount` (`float`, 0..1, step 0.01, essential) plus domain params where they exist:

- `optical.flute`: `ior` 1.0–1.9, `dispersion` 0–0.08
- `mat.thin-film`: `thicknessNm` 150–900
- `mat.liquid-glass` / Amber Lens: `absorption` `#A83319`, `thinTint` `#C7724E`, `ior`, `thickness`
- `signal.feedback-echo`: `decay` 0–0.95
- `hdr.grade`: hue/sat/contrast/temp/grain/vignette as advanced params, never a global `.58` multiply

Internal params (`tier: internal`) stay hidden.

---

## 3. Implementations

| Path | Role |
|---|---|
| `chrysalis-reel-lab/systems/parameter-registry.js` | Schema-shaped registry, clamp, serialize, modulation resolve |
| `chrysalis-reel-lab/systems/composition-engine.js` | Single RAF clock, adaptive DPR, context loss, visibility pause, dispose |
| `chrysalis-reel-lab/systems/fbo-pool.js` | Reference-counted RGBA16F/RGBA8 ping-pong targets |
| `chrysalis-reel-lab/systems/hdr-tonemap.js` | Bloom + single tonemap + sRGB out |
| `chrysalis-reel-lab/systems/audio-intelligence.js` | Streaming transport, FFT/RMS/onset, inspectable routes |
| `chrysalis-reel-lab/systems/gray-scott.js` | GPU solver + CPU reference + RMSE helper |
| `chrysalis-reel-lab/systems/inspector.js` | Registry-driven inspector, undo, presets, mobile sheet |
| `chrysalis-reel-lab/systems/shader-stack-scene.js` | Scene compositor, sources, presets, export |
| `chrysalis-reel-lab/shader-stack.html` | Thin entry shell |
| `chrysalis-reel-lab/NOTICE` | MIT attribution if any 21st.dev pattern is adapted |

Modules are plain ES modules. No bundler is required.

---

## 4. Features

1. Layer stack with enable, opacity, reorder, and select.
2. Live Gray–Scott RD over the mandala; pointer stir injects `v`.
3. Hold-to-bypass signature: holding the canvas shows the clean source; release restores the stack.
4. Five HDR operators, exposure, bloom with threshold `>= .72` and strength `<= .5`.
5. Sources: four mandalas, procedural mandala, image, video, text.
6. Streaming audio file playback with play/pause/seek, no 8 s cap, no whole-file `decodeAudioData`.
7. Inspectable modulation routes `Audio → Envelope → Parameter`. Touch stays a separate channel.
8. URL preset sharing and `.chrysalis.json` / stack JSON import-export.
9. PNG and WebM export.
10. Inspector: label-drag scrub, numeric entry, Edited state, reset, save-as-new, mandala-rendered thumbnails, undo/redo.
11. Lifecycle: `webglcontextlost` / `restored`, `visibilitychange` pause, `dispose()`.

---

## 5. Math and algorithms

### 5.1 Gray–Scott

```text
∂u/∂t = Du ∇²u − u v² + F(1 − u)
∂v/∂t = Dv ∇²v + u v² − (F + k)v
```

- Karl Sims 9-point Laplacian: center `-1`, axial `+0.2`, diagonal `+0.05`.
- Periodic `REPEAT` boundaries, matching `audit/rd_reference.py`.
- Forward Euler, state stored as `u` in R and `v` in G.
- Seed matches origin/main: value noise at 14 and 34, `v = smoothstep(0.58, 0.78, n) * 0.55`, `u = 1 - v`. Seed uniform offsets the noise domain so reset is deterministic.
- Defaults: `Du=0.85`, `Dv=0.42`, `F=0.0545`, `k=0.062`, `dt=1.0`.
- **Format:** `RGBA16F` + `HALF_FLOAT` when `EXT_color_buffer_float` **or** `EXT_color_buffer_half_float` is present. If neither exists, use packed 16-bit RG encoding in RGBA8. Never store RD state as raw 8-bit `u`/`v`.
- **Grid:** aspect-aware. Short edge from quality tier (`low` 256, `balanced` 384, `high` 512). Long edge = `round(short * max(aspect, 1/aspect))` on the matching axis. Texel size is `1/width`, `1/height`.
- **Bypass:** if the RD layer is disabled or `mix == 0` and the layer is not being inspected as live, `stepsPerFrame` effective count is **0**. No 220-step stall on a bypassed boot.
- **dt:** clamp to `[0.1, 1.1]`. Reject or clamp any request `>= 1.45`.
- Ping-pong: read `1-cur`, write `cur`, then sample the latest write. No read/write hazard. No 1-step stale display.
- Visualization is separate from state: `field = v + (1-u)*0.35`, mixed over the mandala so artwork remains the material source. Coral accent `#ff5a76` on dark teal ground `#062a2a` for Turing Coral, with mandala luminance gating the growth.

CPU reference for QA is a JavaScript port of `audit/rd_reference.py` at `N=128`, 220 steps. GPU readback vs CPU `RMSE(v) < 0.01`.

### 5.2 Composition clock and DPR

- One `requestAnimationFrame` owner.
- DPR starts at `min(devicePixelRatio, 2)`.
- Backing-store pixels capped at `2_200_000`.
- If frame time stays `> 20 ms` for a sustained window, DPR steps down by `0.25`, floor `0.75`.
- Hidden tab: RAF work drops to 0 Hz; clock does not accumulate.
- Context loss: prevent default, show banner, rebuild programs/FBOs/textures on restore.

### 5.3 HDR / tonemap

- Scene composite writes linear `RGBA16F`.
- Bloom: bright-pass `max(c - threshold, 0)` with `threshold >= 0.72`, strength `<= 0.5`.
- **Single** tonemap pass: exposure, operator, highlight shoulder, linear→sRGB.
- Operators: ACES filmic, AgX punchy, Uchimura, Reinhard, Neutral.
- Intermediate layers never tonemap.

### 5.4 Audio intelligence v1

```text
HTMLAudioElement + object URL
  → MediaElementAudioSourceNode
  → AnalyserNode (fftSize 1024, smoothingTimeConstant 0)
  → GainNode
  → destination
```

- Duration is the file duration. No 8/15/30 s clamp.
- Features, clamped `[0,1]` except BPM: `rms`, `peak`, `low`, `mid`, `high`, `spectralCentroid`, `spectralFlux`, `spectralRolloff`, `onset`.
- Envelope: attack/release in milliseconds, frame-rate independent.
- Route: `resolved = clamp(safeRange, base + envelope(feature) * depth)`.
- Audio never writes pointer/touch fields.

### 5.5 Grade

- No `col *= .58`.
- No `mix(vec3(luma), col, .72)`.
- Local contrast: dark ground `#050310`, brighter focal surfaces from the mandala, existing highlight rolloff in the tonemap.
- `PALMIX` stays in the production `.10–.16` band for artwork-led presets so mandala colours lead.
- Preset pairs must differ by `>= 30°` chroma-weighted circular mean hue **or** a clearly different material/value structure.

---

## 6. Art direction

Steelman method from `docs/art-direction/SKILL.md`. References are measurements/technique only unless noted.

### 6.1 Reference intake

| Reference | Technique | License |
|---|---|---|
| Originkit Prism Film | T10 pointer-steered split, thin-film hue in mid-tones | (b) |
| Originkit Liquid Glass Cube | T09 Fresnel-carried glass | (b) |
| PANO red/amber glass | T19 `#A83319` / `#C7724E` | (b) |
| Originkit control panel | T16 inspector rows, 292 px, 150 px control column | (b) |
| 21st.dev Fine-tune Card | T26 scrub + Edited state | (a) MIT — adapt only with NOTICE; keep fractional steps and 44 px touch |
| 21st.dev Magnetic Drawer | T28 non-modal snap sheet | (a) MIT — adapt only with NOTICE |
| findings §9.5 | material-first inspector, gesture undo, collapsed mobile sheet | proposed |

### 6.2 Concept brief

| Field | Content |
|---|---|
| Intent | A real-time optical material compositor: stack media over the owner's mandala, including live Gray–Scott growth, and inspect every parameter. |
| Material language | Optical bench. Glass, thin film, liquid film, print, and Turing coral are media, not tints. |
| References | Alembic-style compositor identity; T09, T10, T16, T19, T26, T28. |
| Motion grammar | Idle drift `<= 0.2 Hz`. Pointer stir injects RD and lens. UI 150–300 ms `cubic-bezier(0.16, 1, 0.3, 1)`. Preset change crossfade ~600 ms. |
| Composition | Mandala centred, Ø 80–95% of the short side. Dark ground `#050310`. Stack reads as depth. |
| Color and light | Mandala colours lead. Each preset owns a material and accent. HDR RGBA16F, ACES default, bloom threshold `>= .72`. |
| Signature moment | Hold-to-bypass reveals the clean mandala; Turing Coral grows along mandala lines after a stir. |
| Mandala role | Visible source that every layer transmits, refracts, prints, or seeds. |
| Controls | Essential: source, preset, layer stack, exposure, tonemap, audio transport. Advanced: selected-layer inspector, RD F/k/dt, modulation routes. |
| Alternatives | A) Optical bench (chosen). B) Print-shop identity (kept as Noir Print). C) RD garden as the whole scene (rejected; RD is one layer). |

### 6.3 Steelman

Shader Stack is a dark optical bench. The owner's mandala is seen through stacked physical media: amber glass whose thick regions go deep red, a thin-film coat that lives in the mid-tones, and a live Gray–Scott coral that grows on the artwork. Each preset is a different instrument, not a hue slider. The inspector is an instrument panel: select a layer, scrub a labelled value, undo the gesture.

Award question: one coherent material idea, restrained colour, crafted preset transitions, and a control surface that stays out of the picture on a phone.

### 6.4 Critique of the Step 0 baseline

| Severity | Finding | Evidence |
|---|---|---|
| STRUCTURAL | Gray–Scott missing | Production / Step 0 `shader-stack.html` has no RD pass (`observed`) |
| STRUCTURAL | 99 sub-44 px controls | `audit/defects.md` DEF-06 (`measured`) |
| IMPORTANT | No context-loss or tab pause | DEF-04, DEF-05 |
| IMPORTANT | Bloom threshold `.55` in current shader | `shader-stack.html` bloom block (`observed`) |
| IMPORTANT | Single-pass tonemap mixed into the compositor | grade block (`observed`) |
| LOCAL | Audio file path exists but is not a full System 02 transport | audio block (`observed`) |

### 6.5 Three highest-leverage changes

1. Restore verified RGBA16F Gray–Scott as a layer and keep the mandala readable through it.
2. Replace the control crowd with a registry inspector: layer select, scrub + numeric entry, Edited presets, collapsed phone sheet.
3. Make presets materials with distinct hue or value structure, including Amber Lens `#A83319` / `#C7724E`, and finish with one tonemap.

---

## 7. Measurements

Recorded in `docs/specs/shader-stack-step1-qa.md` after the build. Required captures:

- Idle and real pointer-drag frames at `390×844` and `780×1688`.
- Mean luminance, mean saturation, clipped highlight share.
- UI share and touch-target audit.
- Preset hue / material separation, including Turing Coral, Amber Lens, Noir Print, Liquid Film.
- RD RMSE, bypass step count, `dt` clamp.
- Audio `currentTime > 8` on a track longer than 8 s.
- Console errors and failed requests.

Hue method: convert sRGB to HSV, weight by saturation, circular mean of hue. Software GL only.

---

## 8. Constraints

- Preserve before replacing.
- Originkit / uberdesigner / award sites: re-implement originally.
- 21st.dev MIT: adaptation allowed only with NOTICE attribution; keep fractional values and 44 px targets.
- Touch targets `>= 44×44` CSS px.
- Phone UI collapsed by default; open sheet `<= 25%` of the screen at the first detent. Full inspector may expand further only after an explicit second snap, and QA measures the default open detent.
- Motion 150–300 ms, `cubic-bezier(0.16, 1, 0.3, 1)`.
- `prefers-reduced-motion` halts strobe and auto-drift.
- No `decodeAudioData` for live playback.
- Bloom threshold `>= .72`, strength `<= .5`.
- `dt < 1.45`, implementation clamp `<= 1.1`.

---

## 9. Integrations

- `shader-stack.html` mounts the composition engine and scene module.
- Other scenes are unchanged in Step 1; they may import `systems/*` later.
- `index.html` keeps its Shader Stack link.
- Vendor files from Step 0 stay in place. Shader Stack boot does not import Three.js.
- QA uses a local static server and Playwright + Chrome SwiftShader.

---

## 10. Definition of done

- Spec committed before implementation.
- Shared modules exist under `chrysalis-reel-lab/systems/`.
- Gray–Scott restored; GPU vs CPU `RMSE < 0.01` at 220 steps; 0 steps when bypassed.
- Muddy-grade approach absent; presets separated; Amber Lens present; mandala visible.
- Inspector meets the Step 1 UX bar; 0 controls `< 44 px` on `390×844` in the default collapsed and first-open states.
- Preserve list items for Shader Stack still work.
- QA doc, screenshots, and rubric self-score recorded.
- Draft PR into `main` with the required title and stacked-on-#68 body. Not merged.

---

## 11. Definition of failure

- RD missing, raw RGBA8 state, RMSE `>= 0.01`, or steps running while bypassed.
- `col*=.58` or `.72` saturation mix present.
- Presets still share one muddy hue with no material difference.
- Mandala washed out or hidden.
- Any visible control `< 44 px` on the phone QA viewport.
- Audio stops or loops at 8 s, or live playback uses whole-file decode.
- Console errors or vendor 404s.
- Context loss leaves a blank canvas; hidden tab keeps the RAF loop hot.
- Touch writes audio features or audio writes pointer fields.
- Merge, production deploy, or edits to PRs #66/#67/#68.

---

## 12. QA plan

Environment: Playwright, Google Chrome, ANGLE SwiftShader. Viewports `390×844` and `780×1688`. Software GL only. Do not report phone FPS.

1. Load `shader-stack.html`. Assert 0 console errors and 0 failed requests / 404s.
2. Screenshot idle default preset. Measure luminance 18–70, saturation .25–.65, clipped `< 1%`.
3. Real pointer drag on the canvas (move events, not a single click). Screenshot stir.
4. Open inspector, real drag-scrub a label, screenshot.
5. Touch-target audit of visible controls. UI share collapsed and first detent.
6. Simulate `WEBGL_lose_context` and restore.
7. Hide the tab / set `document.hidden` and confirm the frame counter stops.
8. Play a generated WAV longer than 8 s; assert `currentTime > 8` and duration `> 8`.
9. Run RD RMSE test at 128², 220 steps.
10. Capture Turing Coral, Amber Lens, Noir Print, Liquid Film; record hue method and pairwise differences.
11. Owner 8-item rubric self-score, 0–2 each: (1) Benchmark fidelity, (2) Composition, (3) Palette, (4) Material, (5) Lighting, (6) Motion, (7) Typography/UI, (8) Performance. Pass `>= 14/16`, no zero on items 1–4.

Artifacts: screenshots under `/opt/cursor/artifacts/` and copies referenced from the QA doc.
