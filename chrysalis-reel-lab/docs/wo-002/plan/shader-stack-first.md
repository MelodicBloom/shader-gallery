# Phase 4 — Incremental Build Plan (Shader Stack Proving Ground First)

**Epistemic status:** `proposed` (awaiting owner approval before any repository writes).
**Approval boundary:** Zero commits, pushes, PRs, merges, or production deploys happen until Jennipher approves WO-002. Once approved, work proceeds on work branches + preview-only Vercel deploys; production merges require explicit per-milestone approval.

## Step 0 — Lineage Reconciliation Gate (Prerequisite, Zero Visual Change)
Before writing new architecture code, create a clean baseline branch from `origin/main` synced with Production (`dpl_E22H1pAGYrCU6ZTMkRPgaNu2rKeH`):
- Add the **14 missing Production files** into Git: `vendor/addons/**` (11 files), `vendor/rapier.mjs`, `package.json`, `vercel.json`.
- Verify all 12 scenes load on a Vercel preview deploy with **0 HTTP 404s**.
- **Rollback:** Revert or close work branch; Production untouched.

## Step 1 — Proving Ground: `shader-stack` + Shared Core Modules
`shader-stack` exercises **layer composition, verified Gray–Scott reaction-diffusion, material stacking, HDR/optical distortion, long-form audio modulation, typed parameter schemas, and resource lifecycle** in one scene.

### File-Level Change Plan (Proposed)
```text
chrysalis-reel-lab/
  core/
    schema.js                  # Runtime validator matching systems/schema/parameter.schema.json
    scene-shell.js             # Single RAF clock, adaptive DPR (0.75..2.0, <=2.2Mpx), visibilitychange, webglcontextlost, reduced-motion
    fbo-pool.js                # Reference-counted RGBA16F/RGBA8 ping-pong FBO pool + strict dispose()
    compositor.js              # System 01: DAG sort, layer stack, blend modes, masks, undo/redo (depth 64), .chrysalis.json
    inspector-ui.js            # Progressive-disclosure 44px+ accessible Inspector + Layer Stack + Modulation drawer (<=25% mobile)
    audio-engine.js            # System 02: HTMLAudioElement streaming transport (no 8s cap, no OOM), FFT/envelopes/onset, ModulationRoute
    asset-registry.js          # Cached mandala & user image/video texture loader with URL.revokeObjectURL cleanup
  packs/
    hdr-optical.js             # System 03: ACES/AgX/Uchimura/Reinhard/Neutral, half-res bloom (>=0.70), Snell/Cauchy dispersion, caustics
    glitch-signal.js           # System 05: AGC-clamped feedback echo, deterministic scanline, Bayer 4x4/8x8, slit-scan
    material-morphology.js     # System 06: Thin-film nacre, liquid glass, mineral agate, organic membrane, Risograph, translucent dye
    sim-gray-scott.js          # Verified Gray-Scott RD (RGBA16F with half_float check, dt<=1.1, aspect-matched grid, 0 steps when bypassed)
  shader-stack.html            # Thin entry shell mounting SceneShell + Composition Engine + Shader Stack default preset
```

### Validation Gate for Step 1 (Must All Pass Before Migrating Scene 2)
1. **Numerical RD:** GPU readback vs `audit/rd_reference.py` at 220 steps `RMSE < 0.01`; 0 RD iterations when bypassed; `EXT_color_buffer_half_float` supported; safe fallback never uses raw `RGBA8`.
2. **Long-Form Audio:** 10s, 5m, and >=60m tracks play past 8s, scrub smoothly, swap cleanly with `<15 MB` heap delta, and drive visible modulation routes.
3. **Mobile UX & Rubric:** On `390×844`, **0 controls `<44px`** (down from 99!), drawer `<=25%` screen area, collapsed by default; luminance `18–70/255`, saturation `0.25–0.65`, clipped `<1%`, rubric `>=14/16`, 0 console/404 errors.
4. **Lifecycle:** Simulated `WEBGL_lose_context` restores cleanly; hidden tab drops RAF to 0 Hz; 20 layer add/remove cycles leak 0 FBOs/textures.

### Risks & Rollback Plan
- **Risk 1:** `RGBA16F` linear/renderable fallback on older iOS Safari GPUs → *Mitigation:* Check both `EXT_color_buffer_float` and `EXT_color_buffer_half_float`; if absent, run packed 16-bit RG-encoded dual-channel state (never 8-bit) and log capability flag.
- **Risk 2:** Shared inspector feeling generic across scenes → *Mitigation:* Every scene supplies its own `essential` curated control strip and custom stage interactions; `inspector-ui.js` renders only declared scene/layer parameters.
- **Rollback:** All changes stay on `work/wo002-shader-stack` branch + preview deploy. Existing Production (`dpl_E22H1pAGYrCU6ZTMkRPgaNu2rKeH`) is never modified until owner explicitly approves merge & release.

## Step 2 — Controlled Migration Order for the Remaining 11 Scenes

| Wave | Scenes | Shared Systems Adopted | Primary Defect Resolved |
|---|---|---|---|
| **Wave 1** | `tunnel` | 01, 02, 03 | Fixes **DEF-02** (8s audio truncation + `decodeAudioData` OOM), 45 sub-44px controls, 1 console 404, preserves offline 60fps MP4. |
| **Wave 2** | `ink-bloom`, `solstice-fluid` | 01, 02, 03, 06 + GPU Fluid Sim | Fixes PR #66 opaque mustard cutoff (Beer–Lambert `mat.translucent-dye`), removes Solstice hard rectangular plate seam, upgrades Solstice to WebGL2. |
| **Wave 3** | `orb-fractal`, `marble-voyage` | 01, 02, 03, **04 (Spatial Engine Adapter)**, 06 | Adopts/reconciles `MelodicBloom/chrysalis-spatial-engine` v0.1 schema; upgrades Marble track/bumpers from grey/candy to mineral/glass/nacre; fixes mobile controls. |
| **Wave 4** | `creature-stage` | 01, 02, 03, 06 | Replaces flat blue outlined tentacle tubes with WebGL2 lit translucent organic membranes; fixes PR #67 missing file. |
| **Wave 5** | `mandala-planet`, `petal-portals`, `ribbon-reef`, `nebula-zoom` | 01, 02, 03, 06 | Retires `scenes.js` / `controls.js` double-RAF shell; adds context-loss, tab-pause, adaptive DPR, 44px+ drawers while preserving each scene's distinct SDF/log-polar visual identity. |
| **Wave 6** | `chrysalis-dither-shift` | 01, 05, 06 (no bloom, no 3D) | Resolves cross-root-folder relative paths, upgrades mobile framing & 44px+ controls, preserves crisp 8×8 Bayer dither & context-loss recovery. |
