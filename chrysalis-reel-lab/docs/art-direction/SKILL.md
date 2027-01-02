---
name: chrysalis-art-direction-steelman
description: Use before designing, redesigning or reviewing any Chrysalis scene, material, motion or control surface (Reel Lab scenes, Prism Bloom Forge, Kaleido-Glyph Atelier, spatial engine demos). Turns benchmark sites (originkit, uberdesigner, Awwwards, Behance, open-design, Meshy) into measured technique references, writes a concept brief and a steelman critique per scene, scores against an award-level rubric with measurable thresholds, records license status for every extracted technique, and feeds the Chrysalis Creative Systems Compiler scene brief (section 11) and Work Order 002 Phase 3 per-scene specs.
---

# Chrysalis art-direction steelman

Purpose: stop scenes from looking "basic" by forcing three things before any build: a measured reference base, the strongest version of the scene's idea, and a critique that can fail. Spec-first. Evidence before claims. Inspired, never copied.

Companion data (update as research grows):
- Findings with exact values and URLs: `/workspace/art-direction-research/findings.md`
- Technique library: `/workspace/art-direction-research/techniques.json`
- Worked examples: `/workspace/art-direction-research/examples.md`

Alignment with existing skills:
- **Compiler contract** (`chrysalis-creative-systems-compiler`): keep its evidence tags (observed, measured, tested, inferred, proposed), its section 11 16-field scene brief, its section 13 reference record, and its approval boundaries.
- **Impeccable**: critique = independent design review + detector/browser evidence; "go all out" ambition; motion must explain or earn its moment; iterate visually in a browser.
- **visual-drafting**: at least 3 alternatives per study, value study before material, deterministic seeds, decision records.
- **visual-candidate-audition**: common specimen, fixed seed, honest lineage labels (upstream runtime / authored approximation / composite / speculative), Play/Pause/Replay/Reset, reduced motion.
- **heretic-review**: steelman first, then lenses and mandatory attacks; classify findings; exactly three highest-leverage changes.
- **motion-directive-audit**: timing arithmetic, units, loop contract, determinism, provenance.
- **multi-persona-spec-comparison**: when two or three concept directions compete, rotate a persona panel and record what was chosen against.

## 1. Reference intake (what to measure, how)

1. Pick references per scene: 1 primary benchmark (the owner's named reference), 2–4 technique references, 1 award-level composition reference. Record URL, access date, and why.
2. Load pages with headless Playwright (Chrome + SwiftShader), sequentially. Capture: idle screenshot, interaction screenshot after a scripted pointer path, 390×844 mobile screenshot.
3. Hook `getContext` and `shaderSource` before load to capture GLSL. Read the page payload/bundles for constants. Sweep computed styles for fonts, transitions, custom properties, keyframes. Measure control panels: panel width, row heights, control sizes, radii, undo/redo, preset UI.
4. Record exact values, never adjectives: cubic-bezier / linear() / spring constants, durations, delays and staggers, blur/grain/dither amplitudes, blend modes, colour tokens, type scale, spacing, radii, shadow stacks, solver constants (sim/dye resolution, dissipation, curl, splat radius/force, pressure iterations, dt caps), pointer physics (easing rates, velocity caps), performance tactics (DPR caps, half-res targets, pause when hidden).
5. Tag every value: [src] source, [glsl] captured shader, [css] computed style, [obs] screenshot/page text, [doc] site description, [inf] inferred, [prop] proposed.
6. Licensing: check footer, docs, LICENSE, terms and pricing. Mark each item **(a)** reusable under a permissive license (name license + attribution) or **(b)** measurements/technique only, re-implement originally. Public availability is not a license. If the target repo is public, treat copying non-permissive source as redistribution. Keep only short excerpts needed to document a technique.
7. Write each technique into the library (section 6 format).

## 2. Concept brief per scene

Write before any implementation. One page.

| Field | Content |
|---|---|
| Intent | The user promise in one sentence; what the user can make that a static editor cannot. |
| Material language | The physical material(s): glass, thin film, nacre, ink in water, silk, paper/Risograph, mineral. Name the optical model (Fresnel, Beer–Lambert, thin-film phase, caustics). |
| References | Primary benchmark + technique references with technique IDs and license status. |
| Motion grammar | Rest state, idle motion (amplitude, frequency), gesture response, settle (spring ζ, duration), loop contract. Use the compiler action grammar: actor + verb + target + direction + force + ratio + duration + consequence. |
| Composition | Focal point, hero size as % of frame, negative space %, depth layers, camera. |
| Color and light | Ground, key/rim/fill, palette stops, tonemap, bloom threshold, highlight rolloff. |
| Signature moment | The one authored moment the scene earns (e.g. stir leaves an iridescent edge). |
| Mandala role | How the owner's mandala artwork is a visible material source (texture, refraction interior, geometry). |
| Controls | Essential vs advanced, presets, direct manipulation. |
| Alternatives | At least 3 concept directions; record which was chosen and why. |

## 3. Steelman critique pass

1. **Steelman**: state the strongest version of the scene in 2–4 sentences, as if an award-winning studio built it.
2. **Award question**: "What would make this Awwwards Site of the Day / Developer Award or Behance featured?" Answer with concrete changes tied to Awwwards weights (Design 40%, Usability 30%, Creativity 20%, Content 10%; Dev Award: semantics, animation, accessibility, performance, responsive, markup).
3. **Run lenses**: material physicist (is the material claim true in the implementation?), cinematographer (light hierarchy, value structure), interaction designer (does the gesture feel physical?), phone user (touch, UI share, legibility), competitor (what would a top studio do differently?), maintainer.
4. **Mandatory attacks**: genericness (could this be any shader demo?), subtraction (remove 50% of effects), mud (value separation), cliché (neon glow, rainbow everything), evidence (are claims measured?), benchmark (can the tests fail?).
5. **Output**: verdict · strongest part · failures by severity (FATAL / STRUCTURAL / IMPORTANT / LOCAL / COSMETIC) with evidence · exactly three highest-leverage changes · what would change the verdict.

## 4. Award-level rubric (measurable)

Owner rubric stays authoritative: 8 items, 0–2 each, pass ≥ 14/16, no zero on items 1–4. QA at 390×844 and 780×1688: 0 console errors, 0 vendor 404s, clipped highlights < 1%, mean luminance 18–70/255, mean saturation .25–.65, UI ≤ 25% of screen, controls collapsed < 640 px, touch targets ≥ 44 px, adaptive DPR min(dpr,2) stepping down on sustained > 20 ms frames, floor .75, cap ≈ 2.2 Mpx, bloom threshold ≥ .7.

Award-level additions (proposed until measured on a real device):

| Dimension | Award-level threshold | How to measure |
|---|---|---|
| Material truth | Each named material shows its optical signature: Fresnel rim brighter at grazing angles; thin-film hue shifts with view/thickness; translucent media show background through thin regions | Crop comparison head-on vs grazing; background-through-thin-ink difference > 0 |
| Value structure | ≥ 3 distinct value bands (dark ground, mid material, highlight); midtone share not collapsed | Luminance histogram; no single 16-bin bucket > 60% |
| Highlight discipline | Clipped < 1%; highlights have colour, not flat white | Pixel count at ≥ 250/255 |
| Palette identity | Presets differ by ≥ 30° mean hue or clearly different value/material structure | Chroma-weighted circular mean hue per preset |
| Motion quality | No linear easing on hero motion; settle ζ .55–1.0; UI transitions 150–300 ms ease-out; idle motion ≤ .35 Hz | Record timing from code and capture |
| Gesture feel | Response within 1 frame of input; trails continuous (splat spacing < splat radius); no opaque slabs after a real stir | Real pointer-style drag capture, not scripted-only |
| Detail and crispness | No upscale blur; edges resolved at device DPR; no banding in gradients (dither present) | 1:1 crops at 780×1688; gradient band count |
| Signature moment | One identifiable authored moment per scene | Named in brief and visible in capture |
| Control craft | Every control changes something visible; labels in domain language; presets are starting states, editable, savable | Control audit table |
| Restraint | Effects serve the material; remove any effect that does not change the reading | Subtraction test |

Phone fps, gesture and tilt checks belong to the owner; never claim phone fps from software QA.

## 5. Control and preset UX patterns (from benchmarks)

- Inspector rows: label left (≈13 px), control right in a fixed ≈150 px column; panel ≈ 290 px on desktop, bottom sheet on phone.
- Slider + numeric field + small steppers, so values are readable and typeable; 36 px control height on desktop, ≥ 44 px touch targets on phone.
- Units in domain terms: seconds for trail life, % for reach, named ranges; plain-language description of what each extreme does.
- Presets as a variant dropdown with undo/redo beside it; presets are baked parameter sets, editable afterwards; "create new" to save a variant.
- Grouping: Layout / Animation / Colors, with Advanced disclosure for technical parameters.
- Compound controls shown compactly (e.g. "50 · 60") and expandable.
- Direct manipulation first: stir, drag, tilt; sliders refine.
- Live updates without rebuilding GPU resources; deterministic seeds; reset, compare, A/B.
- Quality tiers chosen by the component, not exposed as a user slider.

## 6. Technique library format

Each entry in `techniques.json`:

```json
{
  "id": "T00",
  "name": "",
  "source": "URL",
  "evidence": ["src", "glsl", "css", "obs", "doc"],
  "values": {},
  "algorithm": "short description of the method",
  "why_it_matters": "",
  "license": "(a) <license> + attribution | (b) measurements/technique only — re-implement originally",
  "chrysalis_use": ["scene-ids"],
  "note": ""
}
```

## 7. Feeding the compiler and Work Order 002

- **Compiler section 11 scene brief**: this skill supplies field 1 (promise), 4 (visual signature and composition grammar), 6 (materials), 9 (controls), 10 (presets), and adds the concept brief's signature moment and alternatives. Section 13 reference records get URL, feature studied, evidence, reusable technique, proprietary parts, adaptation, performance and licensing.
- **Work Order 002 Phase 3 (scene-by-scene restoration)**: for each scene run reference intake → concept brief → steelman critique → rubric pre-score on current captures → three highest-leverage changes → hand to the per-scene spec. Phase 4 builds Shader Stack first; its result becomes the shared-system reference for the others.
- Every claim in the output carries an evidence tag. Proposed thresholds stay labelled proposed until measured.
- No repo changes, deploys, merges or posts from this skill; it produces specs and reviews only.
