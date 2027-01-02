# Shared System 05 — Glitch & Signal Pack

**Epistemic status:** `proposed` (formalizing the scattered `glitch`, `sort`, `slit`, `feed`, `bayer`, and `poster` passes in `shader-stack.html`, `observatory.html`, and `chrysalis-dither-shift`).
**Honesty rule (Section 8C):** Every effect must declare its mechanism accurately — never claim true codec/macroblock datamoshing unless operating on actual encoded video motion vectors. All screen-space approximations are tagged `artistic-stylized`.

## 1. Included Effect Modules
1. **`signal.feedback-echo`:** Ping-pong temporal frame persistence with scale, rotation, chromatic RGB drift, luminance AGC soft-clamp (preserving `observatory.html`'s anti-blowout AGC), and decay (`0.0..0.95`, clamped below `1.0` to prevent permanent whiteout).
2. **`signal.scanline-tear`:** Horizontal raster displacement, sync-loss jitter, and deterministic PRNG seed (`seed: int`) with burst density, duration, and recovery rate.
3. **`signal.pixel-sort-approx`:** Thresholded luminance directional smear/sort approximation along configurable angle (explicitly labeled screen-space approximation).
4. **`signal.slit-scan`:** Temporal ring-buffer slit-scan (4–16 frame history texture atlas) for authentic time-displacement ribbons without unbounded VRAM.
5. **`signal.quantize-dither`:** Ordered Bayer 4×4 / 8×8 dither matrix (preserving `chrysalis-dither-shift`), bit-depth reduction, and palette duotone mapping.
6. **`signal.chroma-offset`:** YIQ/RGB channel phase separation with spatial mask and audio-onset trigger gate.

## 2. Safety & Determinism Controls
- **Deterministic Seed:** Every stochastic module takes an explicit `seed` parameter and frame index so offline renders and snapshots are reproducible.
- **Readability Guard:** `maxPersistence <= 0.95`, automatic luminance AGC ceiling, and instant "Recover / Flush Feedback" trigger so output never locks into permanent unreadable snow unless explicitly overridden.
- **Audio Trigger Integration:** Accepts `AudioFeatureFrame.onset` and `spectralFlux` via System 02 `ModulationRoute` with configurable gate threshold and release decay.

## 3. Quality Tiers
- `low`: 4-frame slit-scan cap, half-res feedback buffer, Bayer/scanline full-res.
- `balanced`: 8-frame slit-scan, full-res `RGBA8`/`RGBA16F` feedback.
- `high` / `ultra`: 16-frame slit-scan, `RGBA16F` feedback with spectral chroma drift.

## 4. Validation Tests, DoD & DoF
- **Tests:** Same-seed determinism test (2 identical runs → 0 pixel diff); feedback blowout test (1000 frames at max safe decay → mean luminance stays `<= 120/255`, zero NaN); bypass identity test (`amount == 0` → 0 pixel diff); `prefers-reduced-motion` disables strobe/high-frequency flicker automatically.
- **Definition of Done:** All 6 modules pass schema, determinism, safety-guard, and reduced-motion tests.
- **Definition of Failure:** Unbounded feedback whiteout, undisclosed fake codec claims, or unguarded strobe flashing under `prefers-reduced-motion`.
