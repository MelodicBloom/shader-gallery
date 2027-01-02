# Shared System 01 — Composition Engine

**Epistemic status:** `proposed` (synthesizing Alembic Shader Lab compositional usability, Notch real-time AV routing, Blender node depth, Torus 3D Lab optics, and `observatory-core.js` validation patterns).
**Non-negotiable rule:** Every pack (02–06 + simulations) plugs into this engine exclusively through `systems/schema/parameter.schema.json` and `EffectModule` in `systems/schema/types.ts`.

## 1. Purpose & Architectural Scope
Replaces 17 ad-hoc DOM HUDs and the monolithic `controls.js` floating deck with a unified, responsive composition graph and scene shell supporting:
- **Graph stages:** `INPUTS → SIMULATION → MATERIALS → GEOMETRY → EFFECTS → COMPOSITOR → OUTPUT`.
- **Layer stack (Section 12 Layer Contract):** `id`, `effectId`, `effectVersion`, `name`, `enabled`, `visible`, `locked`, `order`, `group`, `inputRefs`, `params`, `blendMode`, `opacity`, `mask` (`uv`/`screen`/`world`), `modulationRoutes`, `serializationVersion`.
- **Undo / Redo:** Immutable command-snapshot ring buffer (depth >= 64) storing parameter edits, layer reorders, blend/mask changes, and modulation edits with deterministic `Ctrl/Cmd+Z` and `Shift+Ctrl/Cmd+Z`.
- **Presets & Portable Projects:** Versioned JSON (`.chrysalis.json`) capturing layer graph, parameter values, modulation routes, asset references, and pack semver constraints — with migration hooks and URL-hash compact share for lightweight presets.
- **Responsive Progressive Disclosure:** Canvas stays >=75% of viewport on mobile (`<640px`), controls collapsed by default into a single 44px+ bottom drawer trigger; desktop exposes dockable Layer Stack, Context-Sensitive Inspector, and Modulation drawers without forcing all panels open at once.

## 2. Core Contracts & Parameter Interface
- **Single RAF Master Clock:** One `requestAnimationFrame` owner in the Scene Shell drives `Audio → Modulation → Simulation → Render → UI meters`. Eliminates all duplicated RAF loops (DEF-07).
- **Mandatory Lifecycle:** `visibilitychange` auto-pause/throttle, `webglcontextlost`/`webglcontextrestored` graceful recovery with user banner, `prefers-reduced-motion` scaling, and strict `dispose()` on layer removal or scene unmount.
- **Adaptive DPR Controller:** Starts at `min(devicePixelRatio, 2)`, caps total backing-store pixels at ~`2.2 Mpx`, steps down on sustained `frameMs > 20ms` (floor `0.75`) with hysteresis (preserved from `three-lab.js`).
- **Parameter Inspector:** Auto-renders accessible controls (`>=44×44px` touch targets, `aria-label`, `focus-visible`, units, reset-to-default, lock-from-randomize) directly from `ParameterSpec[]`, separating `essential` (default view) from `advanced` (disclosure) and `internal` (hidden).

## 3. Algorithms & Data Flow
1. **DAG Topological Sort & Cycle Rejection:** Validates `inputRefs` and `mask.sourceLayerId` on every edit (extending `observatory-core.js:validateGraph`), rejecting cycles before GPU execution.
2. **Ping-Pong Render-Target Pool:** Shared FBO allocator keyed by `(width, height, format)` with reference counting; guarantees no read/write framebuffer feedback hazard and zero per-frame allocations.
3. **Parameter Resolution:** `resolvedValue = clamp(safeRange, baseValue + Σ(route_i(feature) * depth_i))` evaluated once per frame before `EffectModule.update()`.

## 4. Quality Tiers
- `low`: `dprMax: 1.0`, `maxPixels: 900_000`, max 6 active layers, half-res post-FX.
- `balanced`: `dprMax: 1.5`, `maxPixels: 1_600_000`, max 12 active layers.
- `high`: `dprMax: 2.0`, `maxPixels: 2_200_000`, max 24 active layers.
- `ultra`: `dprMax: 2.0`, `maxPixels: 3_686_400` (opt-in desktop only).

## 5. Integration Points
- Consumes `AudioFeatureFrame` from **02 Audio Intelligence**.
- Hosts `EffectModule` instances from **03 HDR/Optical**, **04 Three.js/3D**, **05 Glitch/Signal**, **06 Material Morphology**, and Simulation modules (Gray–Scott RD, Fluid Dye).
- Feeds PNG, WebM, and deterministic offline MP4 exporters (preserving `tunnel.html`'s loop quantizer).

## 6. Validation Tests, Definition of Done & Definition of Failure
- **Tests:** JSON Schema validation of all descriptors & project files; DAG cycle rejection unit test; undo/redo 50-op round-trip test; FBO pool zero-leak test across 20 layer add/remove cycles; simulated `WEBGL_lose_context` recovery test; mobile `390×844` touch-target audit (0 controls `<44px`, panel `<=25%` area when open).
- **Definition of Done:** All tests pass; single RAF loop verified; zero console errors; keyboard navigation + `focus-visible` verified.
- **Definition of Failure:** Any pack bypassing `ParameterSpec`, any duplicated RAF loop, any unhandled context loss, or any mobile control `<44px`.
