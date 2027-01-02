# Worked examples — chrysalis-art-direction-steelman applied

Status: design review only. No repository was modified. Scene facts come from the Work Order 002 scene specs (`/workspace/chrysalis-wo-002/scenes/shader-stack.md`, `ink-bloom.md`) and the halted-pass diagnoses; they are tagged as recorded there. Reference values come from `findings.md`. Nothing here is a new runtime measurement.

---

## Example 1 — Shader Stack

### Reference intake
| Reference | Technique IDs | What it contributes | License |
|---|---|---|---|
| Originkit Caustic Weave | T08 | Satin/caustic fold field with gaussian waist, analytic band-limit, specular from field gradient, grain ±0.0075 | (b) |
| Originkit Liquid Glass Cube | T09 | Three-sample dispersive refraction, Fresnel-carried alpha, stepped face separation | (b) |
| Originkit Prism Film | T10 | Rest split 3 px, pointer split up to 14 px, thin-film hue only in mid-tones | (b) |
| Originkit Halftone Bloom | T15 | Area-true dots, cap 0.55 cell | (b) |
| orchestrated.nl (Awwwards SOTD + Dev Award) | T11 | HDR → threshold bloom → ACES → triangle dither 2/255 | (b) |
| Originkit control panel | T16 | Inspector rows, variant presets with undo/redo, advanced disclosure | (b) |
| uberdesigner Nacre | T17 | Material transformation across chapters | (b) |

### Concept brief
- **Intent:** A real-time optical material compositor: stack optical, material and reaction-diffusion layers over the owner's mandala and watch materials transform it. The user can author a layered material study that a static editor cannot animate or modulate.
- **Material language:** Optical bench. Each layer is a physical medium: fluted glass (refraction + dispersion), thin-film nacre, liquid film, mineral/agate, print (halftone/Risograph). Layers combine by transmission, not by tinting.
- **References:** Alembic Shader Lab (owner benchmark); T08, T09, T10, T11, T15.
- **Motion grammar:** Idle: slow drift of optical layers ≤ 0.2 Hz. Gesture: pointer acts as a lens that locally magnifies/disperses (reach ≈ 200–260 px gaussian, T10). Preset change: morph crossfade 600 ms, ease cubic-bezier(0.22, 1, 0.36, 1). Loop: seamless, phase accumulators so speed changes never snap (T08).
- **Composition:** Mandala centred, Ø 80–95% of width (art spec). Dark ground #050310. Layer stack reads as depth: base artwork → material → optics → finish.
- **Color and light:** Mandala colours lead (PALMIX ≈ .10–.16 as in production). Each preset owns a distinct accent and material: Turing coral #ff5a76 on #062a2a, Liquid Film teal/rose, Glass Lens clear with spectral rim, Noir Print duotone #0a0618/#f4eefc. HDR in RGBA16F, ACES, bloom threshold ≥ .72.
- **Signature moment:** Hold-to-bypass: holding the canvas shows the clean mandala; release returns the stack, revealing what each layer did.
- **Mandala role:** The source image that every layer transmits, refracts or prints.
- **Controls:** Essential: source, preset, layer stack (enable/opacity/reorder), exposure, audio transport. Advanced: per-layer inspector, Gray–Scott F/k/dt, modulation matrix.
- **Alternatives:** A) Optical bench (chosen: matches Alembic identity and WO-002 proving-ground role). B) Print shop / Risograph misregistration as the lead identity (kept as a preset family). C) Generative RD garden (kept as one layer, not the identity).

### Steelman
Shader Stack is a dark optical bench where the owner's mandala is seen through stacked physical media: a fluted glass layer that disperses edges into spectral fringes, a thin-film layer whose hue shifts with thickness, a live Gray–Scott layer that grows coral patterns along the mandala lines, and a print finish. Each preset is a different instrument setting with its own material and accent, and the layer stack is visible and editable. Holding the canvas reveals the untouched mandala.

Award question: SOTD-level work here means one coherent material idea executed precisely, restrained colour, crafted transitions between presets, and a control surface that feels like an instrument. The Developer Award adds performance, accessibility and responsive craft.

### Critique (current state, from recorded evidence)
| Severity | Finding | Evidence |
|---|---|---|
| STRUCTURAL | Muddy midtones: global darken and desaturate flatten figure/ground | PR #67 shader-stack.html L606 `col*=.58`, L607 saturation mix .72 (WO-002 spec, partially confirmed) |
| STRUCTURAL | Presets share a blue-violet hue | measured mean hues 264.1°, 293.6°, 237.0° at 6116d7c |
| IMPORTANT | Gray–Scott RD dropped in production | origin/main had it; production lost it (WO-002) |
| IMPORTANT | 99 visible sub-44 px controls on phone; dock always present | WO-002 spec |
| IMPORTANT | Controls read as sliders, not materials | 22 overlapping tint sliders noted in spec |
| LOCAL | No context-loss recovery or tab pause | WO-002 spec |

Three highest-leverage changes:
1. Remove the global grade; build value structure per layer with local contrast, and let the mandala palette lead.
2. Make each preset a material, not a tint: assign T09 glass, T10 thin film, T08 satin/caustic, T15 print to specific presets, each with its own accent.
3. Replace the control crowd with an inspector: layer stack + per-layer parameters, preset dropdown with undo/redo, advanced disclosure; one 48 px dock trigger on phone.

### Rubric pre-score (recorded state, not re-measured)
| Item | Score | Reason |
|---|---|---|
| 1 Benchmark fidelity | 1 | compositor idea present, RD missing |
| 2 Composition | 1 | dock strip heavy, mandala present |
| 3 Palette | 0–1 | muddy purple, presets not separated |
| 4 Material | 1 | tint layers rather than media |
| 5 Lighting | 1 | flat grade |
| 6 Motion | 1 | not assessed in depth |
| 7 Typography/UI | 1 | control crowd |
| 8 Performance | 1 | no context-loss handling |
Total ≈ 7–8/16, below 14. Proposed targets only.

### Control proposal
Layer stack on the left/bottom sheet: each layer row = enable toggle, name, opacity, blend. Selecting a layer opens its inspector with domain controls (IOR 1.0–1.9, dispersion 0–0.08, film thickness 130–700 nm, RD F/k). Preset dropdown with undo/redo. Dice with locked parameters for constrained variation.

### Added references — connector follow-up

- [PANO — red and amber glass](https://pano.vasa.works/item/graphics/fUys1Yg) — T19 — (b). Proposed **Amber Lens** preset: absorption shifts from amber thin edges to deep red thick regions; use catalog colors #A83319 and #C7724E as targets and restrict spectral fringes to grazing edges. This breaks the existing presets' blue-violet sameness.
- [PANO — iridescent ridged sculpture](https://pano.vasa.works/item/graphics/MFvmDKz) — T20 — (b). Proposed **Opal Ridge** preset: align fine ridges with mandala contours and put glossy nacre against matte #292533 surroundings. Use local roughness contrast instead of the global darken/desaturate.
- [PANO — frosted crystal](https://pano.vasa.works/item/graphics/IC2Lzze) — T24 — (b). Proposed **Frosted Glass** preset with rough transmission (proposed roughness 0.35–0.6).
- [PANO — button inspector](https://pano.vasa.works/item/ui-product/349989daa85a51131ab8e97fc064cbac) — T25 — (b). Each enabled layer gets its own card linked to its effect on the canvas.
- [21st.dev — Fine-tune Card](https://21st.dev/@shehryarali8709/components/fine-tune-card) — T26 — (a) MIT. Use for per-layer IOR, dispersion, film thickness and RD values, only after replacing integer rounding with fractional steps and enlarging touch targets.
- Additional controls: [Magnetic Drawer](https://21st.dev/@animbits/components/specials-magnetic-drawer) T28 and [Floating Dock](https://21st.dev/@manuarora700/components/floating-dock) T27 are listed as MIT; Gesture history T29 is (b).

QA addition: compare thumbnails of the old and new presets; each preset needs a distinct material and dominant hue. Check that changing IOR from 1.45 to 1.46 works, marks the preset Edited, and is undone in one step.

---

## Example 2 — Ink Bloom

### Reference intake
| Reference | Technique IDs | What it contributes | License |
|---|---|---|---|
| Originkit Aura Cursor (owner benchmark) | T01, T02 | sim 128 / dye 1440, curl 3, dye dissipation 3.5, splat radius uniform 0.002, force 6000, dt cap 1/60, palette walk 0.125 laps/s, shading diffuse clamp(.7,1) | (b) |
| Originkit Ink Flow Field | T03, T04 | soft-knee c/(1+.8c), per-second injection 4.5/s, fixed seeds, dye finer than velocity | (b) |
| Originkit Fluid Trail | T05 | trail life in seconds (3/dur), outward fade | (b) |
| Originkit Acrylic Pour | T14 | Marangoni cells, film-height shading | (b) |
| Originkit Nacre Spine | T07 | thin-film pastel iridescence on bubble rims | (b) |

### Concept brief
- **Intent:** A meditative ink vessel: stir translucent amber-orange and emerald ink into filaments over a breathing ember mandala.
- **Material language:** Ink in water. Pigment absorbs light (Beer–Lambert), thin ink shows the mandala beneath, edges carry fine gold filaments; soap bubbles with thin-film rims.
- **References:** Aura Cursor feel; T03 for highlight handling.
- **Motion grammar:** Gesture: drag injects velocity along pointer delta and pigment proportional to distance travelled. Idle: slow autonomous drift (incommensurate path, T04) at low strength. Settle: velocity dissipation ≈ 0.2–2; dye persists ≥ 8 s (art spec). Tap: concentric ripple + bubble.
- **Composition:** Full-bleed vessel, mandala feathered underneath, no hard plate edges.
- **Color and light:** Ground #050310; pigments burnt orange #f97316 and emerald/teal; gold boundary filaments. Soft-knee highlights, no clipping.
- **Signature moment:** A fast stir folds orange and green into thin interleaved filaments with gold edges, then slowly relaxes.
- **Mandala role:** Underlay visible through thin ink; its brightness modulates where ink reads luminous.
- **Controls:** Essential: pigment pair, viscosity, mandala visibility, clear. Advanced: vorticity, dye dissipation (seconds), bubble density, audio breath.
- **Alternatives:** A) Two-pigment translucent ink (chosen). B) Marangoni acrylic cells (preset "cells"). C) Sumi ink wash monochrome (preset).

### Steelman
Ink Bloom is a dark vessel of water where two translucent pigments, burnt orange and emerald, are stirred by the finger into long silky filaments. The ink is lit from within where it is thin, the ember mandala glows through it, and the boundaries between pigments catch a thin gold line. Stirring feels immediate and weighty like the Aura Cursor ribbon; the ink keeps moving for many seconds and relaxes without turning opaque.

### Critique (recorded state)
| Severity | Finding | Evidence |
|---|---|---|
| FATAL (for material truth) | Real stirs produce flat opaque mustard slabs | PR #66 fluid-dye.js: density threshold `pow(smoothstep(0.045,0.20,dens),1.18)` makes dens ≥ .20 → 1 (WO-002, confirmed in source) |
| STRUCTURAL | Orange and green averaged into one pigment | `dye.rgb/max(dye.a,.10)` reconstruction |
| STRUCTURAL | Mandala faded by ink | `pow(1-dens,1.55)` |
| IMPORTANT | Production uses curl-noise, not a fluid solver | scenes.js mode 3 |
| IMPORTANT | Canvas below native resolution | PR #66 |
| LOCAL | No context-loss/tab pause | WO-002 |

Three highest-leverage changes:
1. Replace the threshold with continuous absorption: store orange and green as separate concentrations; composite `background * exp(-(σO·cO + σG·cG))` plus a small scattered term; soft-knee highlights (T03).
2. Make deposition depend on distance or time, cap per-texel concentration, and tune dissipation so dye persists ≥ 8 s (T05 seconds mapping).
3. Render at full adaptive resolution (dye grid ≥ 512–1440 short side, T01/T04) and add the gold boundary from the pigment-difference gradient.

### Rubric pre-score (recorded state)
| Item | Score | Reason |
|---|---|---|
| 1 Benchmark fidelity | 0–1 | slabs, not translucent ink |
| 2 Composition | 1 | mandala underlay present but faded |
| 3 Palette | 1 | mustard dominates |
| 4 Material | 0 | opaque, not translucent |
| 5 Lighting | 1 | no internal luminosity |
| 6 Motion | 1 | solver exists on PR #66 but look fails |
| 7 Typography/UI | 1 | not assessed |
| 8 Performance | 1 | sub-native resolution |
Below bar; material and fidelity zeros block a pass.

### QA for the next pass
Real pointer-style spiral drag, 60 moves over 1.5 s, at 390×844 and 780×1688. Count distinct orange and green pixels; require partial-opacity edge pixels; compare with and without mandala to prove it shows through thin ink; luminance 18–70, saturation .25–.65, clipped < 1%. Side-by-side with the Aura Cursor stir capture (`shots/originkit-aura-stir.png`) for feel.

### Added references — connector follow-up

- [PANO — organic ink flow study](https://pano.vasa.works/item/motion/tldIBVM) — T21 — (b). Optional **sage foam** preset in #B3B38B, #757847 and #D9D9CA. Keep its central opening as a place where the mandala remains fully visible. Do not use this opaque bead look for the default translucent ink.
- [PANO — monochrome liquid forms](https://pano.vasa.works/item/motion/yYs_u1z) — T22 — (b). For the **Sumi** alternative, draw black strokes with open counters; antialias edges over about one pixel rather than using a hard density threshold.
- [PANO — red and amber glass](https://pano.vasa.works/item/graphics/fUys1Yg) — T19 — (b). In the default ink, thin orange stays luminous amber and only the densest cores move toward deep red. This is a continuous absorption change, replacing the flat mustard slabs.
- [PANO — iridescent ridged sculpture](https://pano.vasa.works/item/graphics/MFvmDKz) — T20 — (b). Limit nacre color to bubble rims and thin folds, keeping most of the vessel dark.
- [PANO — Dorianlods portfolio](https://pano.vasa.works/item/website-sections/dorianlods) — T23 — (b). Keep controls neutral so pigment color remains the focus.
- [21st.dev — Keyframery Color Picker](https://21st.dev/@keyframery/components/keyframery-color-picker) — T30 — (a) MIT listing. Pigment pairs as a short swatch row; open the full picker only on demand.
- Mobile: start with a collapsed handle; the first sheet detent holds pigment pair, viscosity and mandala visibility, plus undo/redo. Clear is undoable. One stir is one undo entry if simulation history supports it; otherwise limit undo to control changes [prop] (T28, T29).

QA addition: sample thin, medium and dense orange ink and require a continuous progression from bright amber to deep red, with the mandala still visible through thin ink. No motion timings were taken from these still images.
