# Shared System 03 — HDR & Optical Pack

**Epistemic status:** `proposed` (consolidating 9 separate tone-mapping implementations and 16 bloom/optical snippets across Production).

## 1. Purpose & Architectural Scope
Provides a single, linear-light HDR post-processing and physically inspired optical effects library operating on `RGBA16F` linear buffers with explicit display transform at output.

## 2. Included Effect Modules (all conform to `EffectDescriptor`)
1. **`hdr.tonemap` (`physically-inspired`):** Exposure (EV `-3..+3`), operator selector (`ACES Filmic`, `AgX Punchy`, `Uchimura`, `Reinhard`, `Neutral`), contrast, vibrance, highlight roll-off, linear→sRGB OETF output. Preserves all 5 operators from `shader-stack.html`.
2. **`optical.bloom` (`physically-inspired`):** Dual-Kawase / 5-level half-resolution mip-chain bloom with strict **minimum threshold `>= 0.70`** (per owner rubric), soft knee (`0.0..1.0`), intensity (`0.0..1.5`), and radius. Guarantees clipped highlights `< 1%`.
3. **`optical.dispersion` (`physically-inspired`):** Cauchy-approximation spectral chromatic dispersion (`n(λ) = A + B/λ²`, 3-tap or 5-tap spectral sampling) driven by normal/gradient or radial lens curvature.
4. **`optical.refraction` (`physically-inspired`):** Snell's-law screen-space refraction + fluted-glass / lenticular / convex-lens UV displacement with edge-clamped mirror wrap (no black edge tear).
5. **`optical.caustics` (`artistic-stylized` / `physically-inspired`):** Dual-layer curl-advected interference caustic projection, explicitly labeled as physically inspired approximation (never claimed as photon-traced caustics).
6. **`optical.chromatic-aberration` (`artistic-stylized`):** Radial + directional RGB offset with smooth edge mask and zero-offset bypass at `0.0`.

## 3. Color-Space & Precision Contract
- **Working space:** `linear-srgb` in `RGBA16F` (`HALF_FLOAT`). If `EXT_color_buffer_float` and `EXT_color_buffer_half_float` are both unavailable, degrade gracefully to `RGBA8` with pre-tonemapped soft-knee bloom and log degradation in `manifest`.
- **Single Tone-Map Rule:** Only the final `hdr.tonemap` compositor pass applies display tone mapping + sRGB encoding. Intermediate effects must NEVER double-tonemap.

## 4. Quality Tiers
- `low`: 3-level bloom mip chain, 3-tap dispersion, half-res caustics.
- `balanced`: 5-level bloom mip chain, 3-tap dispersion, full-res refraction.
- `high` / `ultra`: 6-level bloom mip chain, 5-tap spectral dispersion, anamorphic horizontal streak option.

## 5. Validation Tests, DoD & DoF
- **Tests:** Clipped-highlight histogram check (`<1%` pixels at `255` on standard test mandala); mean luminance check (`18..70 / 255` on dark Chrysalis ground `#050310`); zero-amount identity bypass test (`max pixel diff == 0` when `amount == 0`); half-float fallback test.
- **Definition of Done:** All 6 modules registered with JSON Schema validation, single-tonemap pipeline verified, rubric luminance/clipping checks green.
- **Definition of Failure:** Bloom threshold `< 0.70` by default, double tone-mapping, black-border UV sampling artifacts, or blown-out highlights (`>=1%` clipped).
