# Shared System 06 — Material Morphology Pack

**Epistemic status:** `proposed` (aligned directly with Jennipher's tactile physical-material language: optics, glass, nacre/abalone thin-film interference, mineral veining, translucent membranes, weave/stitch systems, and physically plausible surfaces over generic digital-art aesthetics).

## 1. Epistemic Honesty Contract (Section 8D)
Every material preset and shader declares one of three classifications:
- **`physically-based`:** Uses energy-conserving PBR BRDF/BSDF (e.g., GGX microfacet specular, Schlick Fresnel, Airy thin-film interference phase `Δφ = 4π n d cos(θ) / λ`, Beer–Lambert absorption `exp(-σ d)`).
- **`physically-inspired`:** Approximates optical/material cues (e.g., screen-space subsurface wrap lighting, analytical normal perturbation, curl-advected marbling) without full transport.
- **`artistic-stylized`:** Expressive material language (e.g., Risograph misregistration ink plates, Bayer halftone print, bioluminescent dark neumorphism).

Every material separates **Geometry/Height**, **Micro/Macro Surface Structure**, **Lighting/IBL**, and **Post-Processing** so materials can be tested across multiple lighting environments.

## 2. Material Families & Modules
1. **`mat.thin-film-nacre` (`physically-based`):** Airy thin-film interference iridescence (film thickness `150–900 nm`, film IOR `1.3–2.2`, base roughness, pearlescent abalone/opal micro-flake normal).
2. **`mat.liquid-glass` (`physically-based` in 3D / `physically-inspired` in 2D):** Transmissive dielectric with IOR (`1.33–1.85`), thickness-modulated Beer–Lambert tint, dispersion strength, clearcoat, and mandala-underlay refraction.
3. **`mat.mineral-agate` (`physically-inspired`):** Domain-warped sedimentary veining, crystalline fracture facets, anisotropic polish vs matte cleft roughness, macro/micro scale controls.
4. **`mat.organic-membrane` (`physically-inspired`):** Translucent cellular tissue with wrap subsurface scattering approximation, wet specular sheen, and optional reaction-diffusion or curl-advected vein heightmap.
5. **`mat.textile-risograph` (`artistic-stylized`):** Physically inspired woven/stitched relief micro-normals + multi-plate Risograph ink misregistration (overprint multiply blending, paper grain, controlled registration offset).
6. **`mat.translucent-dye` (`physically-inspired`):** Beer–Lambert optical density ink/pigment mixing (preserving translucent two-tone orange/green filaments and feathered edges — directly fixing the PR #66 Ink Bloom opaque-mustard cutoff defect).

## 3. Shared Parameter Contract
Every material exposes coherent physical/tactile units: `macroScale` (mm/m or UV cycles), `microScale`, `roughness` (`0..1`), `anisotropy` (`-1..1`), `ior` (`1.0..2.5`), `thicknessNm` or `thicknessMm`, `absorptionColor`, `normalStrength` (`0..2`), and `mandalaSourceMix` (`0..1`, guaranteeing Jennipher's mandala artwork can act as an authentic surface/albedo/height/refraction substrate).

## 4. Quality Tiers
- `low`: Single-octave micro-normal, analytical Fresnel, no multi-tap transmission.
- `balanced`: Full Airy spectral LUT (1D texture lookup), 2-octave micro/macro height, single-pass transmission.
- `high` / `ultra`: Analytic spectral integration, parallax occlusion micro-relief, dual-lobe clearcoat + sheen.

## 5. Validation Tests, DoD & DoF
- **Tests:** Multi-lighting test harness (dark studio, warm ember, cool lunar IBL) verifying no energy blow-up or flat-plastic collapse; thin-film grazing-angle color shift check; translucent-dye Beer–Lambert monotonicity check (zero hard opaque cutoff); mandala substrate visibility check.
- **Definition of Done:** All 6 families conform to `EffectDescriptor`, declare accurate epistemic claims, and pass multi-lighting & rubric checks (saturation `0.25..0.65`, luminance `18..70/255`, clipped `<1%`).
- **Definition of Failure:** Flat neon/candy-plastic shading, hard opaque cutoffs in translucent media, or false "physically accurate" claims on stylized approximations.
