# Fluid pass 4 — translucent ink, cover-fit lotus, CSS-resolution canvases

Branch: `cursor/fluid-dye-engine-291a`. Draft PR #66. Baseline commit: `3f8411d`.
Owner review: real spiral pointer drag, about 60 moves over 1.5 s, at 390×844.
This spec is committed before any implementation change.

## 1. Intent and art direction

Ink Bloom should feel like wet translucent ink stirred through dark water: dense in the stroke core, feathering to nothing, with fine curling filaments. Orange `#f97316` and green `#1f7a45` / `#2f9a58` stay two distinct inks that interleave. They do not collapse into one mustard slab. Her ember mandala (`assets/mandala-ember.jpg`, 512×512) remains readable through thin ink.

Solstice Fluid should feel like a lotus photograph seen through a thin liquid film: cover-fit artwork filling the viewport, glass, and oil-slick thin-film rainbow edges on the stir. No rectangular plate, no hard horizontal crop, no stretched bars.

Hub stays a calm cursor bloom on deep ground.

Palette:
- Ground `#050310`
- Ink / type `#f4eefc`
- Gold `#e8c87a`
- Violet `#7c3aed`
- Teal `#22d3ee`
- Rose `#e879c6`
- Ink Bloom pigments `#f97316`, `#1f7a45`, `#2f9a58` on `#070a06`

Material references: Beer–Lambert absorption for ink, cover-fit photographic plate, thin-film interference 130–700 nm, glass bubbles. Decorative neon is out of scope.

Mandala as material source:
- Hub: `mandala-hero.jpg` faintly through thin dye, amount 0.26
- Ink Bloom: `mandala-ember.jpg` through thin ink, amount 0.50
- Solstice: `mandala-lotus.jpg` (576×576) as the cover-fit plate, not a UV-clamped square

## 2. Diagnosis

Baseline reproduced on SwiftShader at 390×844 with a real spiral drag (60 `pointermove` events over 1500 ms, radius 18 px to ~109 px). Scripted splat seeds are not used as the acceptance shot.

### Ink Bloom — flat opaque mustard slabs

Before shot: `/opt/cursor/artifacts/pass4_ink_before_spiral_390x844.png`

A real stir fills the centre with a hard-edged mustard mass. Orange and green do not read as separate inks. Edges are blocky.

Root causes in `chrysalis-reel-lab/fluid-dye.js` and `ink-bloom.html`:

1. Display threshold, `fluid-dye.js:169-170`. When `sharp` is true, density becomes `pow(smoothstep(0.045, 0.20, dens), 1.18)`. Values below 0.045 vanish; values above 0.20 jump toward opaque. That is a posterize, not a feather.
2. Opaque mix, `fluid-dye.js:180`. `mix(ground, pigment, dens)` uses the thresholded density, so the core becomes a flat slab and the mandala disappears.
3. Pigment reconstruction, `fluid-dye.js:171-172`. `dye.rgb / dye.a` after orange and green have already been added in the same texels yields a yellow-olive average.
4. Splat accumulation, `fluid-dye.js:23-24` and `ink-bloom.html:40`. Each move adds `g * 0.55 * paintGain`. A 60-move spiral overlaps the same texels many times, alpha clamps at 0.86, and the threshold turns that plateau into a slab.
5. Pointer colour cycling, `fluid-dye.js:534-536` and `ink-bloom.html:23`. Palette is orange, green, orange, green, but overlapping splats still mix in RGB before display.
6. Clamped unsharp, `fluid-dye.js:158-167`. Neighbourhood clamp plus the density threshold hardens the slab edge.

The previous pass failed the other way (soft smudge). This pass must land between those failures: translucent, two-tone, filamented.

### Solstice Fluid — rectangular lotus plate

Before shot: `/opt/cursor/artifacts/pass4_solstice_before_spiral_390x844.png`

The lotus is readable and the rainbow stir edges are good. The artwork sits on a square plate. Hard horizontal edges appear near 15% and 85% of the 844 px height, with dark or stretched bands above and below.

Root cause: `solstice-fluid.html:174-176` and `:326`, `:346`, `:372`.

```glsl
vec2 uv = (gl_FragCoord.xy - 0.5 * R) / min(R.x, R.y);
vec2 tco = clamp(uv * 0.5 + 0.5, 0.0, 1.0);
```

On 390×844, `uv.y` spans about ±1.082. `lotusScreen` maps that through `uv * 0.5 + 0.5` and clamps. The square texture is fitted to the short side, so the plate ends where `|uv.y|` leaves the mapped square, and texels outside clamp to the edge row. That is the visible plate and the stretched bands. `mandalaAt` (`:171-173`) still crops v 0.20–0.80 for bubbles/vortex; the liquid scene uses `lotusScreen`.

### Canvas below CSS resolution

Owner measure: Ink Bloom canvas 335×726 at a 390×844 viewport. 335/390 = 0.859, which is one adaptive step `dpr *= 0.86` from 1.0.

Root cause: `fluid-dye.js:765-773` and `:449-454`. After 48 slow frames (`frameEma > 20`), DPR drops by 0.86 and the canvas backing store shrinks below CSS size. Floor is 0.75. Hub uses the same path (`index.html:23-35`). On this SwiftShader run the canvas stayed 390×844, but the owner's preview stepped down. Hub dye/sim buffers are 164×354 because default `simScale`/`dyeScale` are 0.42 (`fluid-dye.js:262-263`).

Pass 4 rule: presented canvas width/height must be at least the CSS viewport at 390×844 and 780×1688. Adaptive DPR may still start at `min(devicePixelRatio, 2)`, honour the 2.2 Mpx cap, and step internal resolution down, but it must not present a canvas smaller than CSS pixels while `cssW * cssH <= 2.2e6`. Floor 0.75 remains for viewports that cannot fit the cap at DPR 1.

## 3. Features and controls

Shared deck (`controls.js`), unchanged ranges:

| Control | Range | Default | Step | Maps to |
|---|---|---|---|---|
| Speed | 0–2.5 | 0.8 | 0.01 | `__lab.speed` |
| Hue race | 0–2.5 | 0.45 | 0.01 | `__lab.hue` |
| Twist | −1–1 | 0.25 | 0.01 | `__lab.twist` |
| Glow | 0.3–1.8 | 0.95 | 0.01 | `__lab.glow` |
| Symmetry | 4–24 | 12 | 1 | `__lab.symmetry` |
| LFO rate | 0–2 | 0.22 | 0.01 | `__lab.lfoRate` |
| LFO depth | 0–1 | 0.22 | 0.01 | `__lab.lfoDepth` |
| Controls / Hide | toggle | collapsed if width < 640 | — | deck visibility |
| Mic reactive | button | off | — | audio only; touch must not write audio fields |
| Export PNG / Record | button | — | — | first canvas |

Solstice scene UI:

| Control | Range | Default | Step | Maps to |
|---|---|---|---|---|
| Tune | toggle | collapsed < 640 | — | panel |
| Bubbles / Vortex / Liquid surface | 0 / 1 / 2 | 2 | 1 | `MODEF` |
| Material chips | 0–5 | 0 Oil Slick | 1 | IOR, film nm, metal |
| Flow | 0–2.5 | 0.8 | 0.01 | liquid motion |
| Hue race | 0–2.5 | 0.25 | 0.01 | palette phase |
| Warp | 0–2 | 0.85 | 0.01 | domain warp |
| Glow | 0.3–1.8 | 0.9 | 0.01 | scene gain |
| Clear pigment | button | — | — | `fluid.clear()` |

Ink Bloom has no extra dye sliders. Stir is pointer drag; tap adds a small orange/green ripple.

## 4. Parameters

| Name | Unit | Range | Default (pass 4) | Rationale |
|---|---|---|---|---|
| splatRadius (Ink) | engine units | 0.4–2.0 | 0.70 | thin stroke, not a filled disk |
| splatForce (Ink) | velocity gain | 2–12 | 7.6 | spiral drag still curls |
| curl (Ink) | confinement | 0–24 | 14 | filaments without tearing |
| dissipation (Ink) | 1/s | 0.04–0.40 | 0.16 | core lasts ≥ 8 s, edges thin |
| velocityDissipation (Ink) | 1/s | 0.02–0.30 | 0.06 | vortex persists |
| paintGain (Ink) | multiplier | 0.08–0.60 | 0.22 | 60-move spiral must not saturate alpha |
| dyeGain (Ink) | multiplier | 0.3–1.0 | 0.70 | chroma after Beer–Lambert |
| absorbK (Ink) | 1/density | 1.2–4.0 | 2.15 | cover = 1−exp(−k·a), cap 0.72 |
| mandalaAmount (Ink) | mix | 0.2–0.7 | 0.50 | ember art through thin ink |
| simScale (Ink) | fraction | 0.5–1.0 | 0.90 | curl resolution |
| dyeScale (Ink) | fraction | 0.75–1.0 | 1.0 | dye at canvas resolution |
| advectScale (Ink) | UV / velocity | 0.8–1.6 | 1.22 | dye follows the pointer |
| splatRadius (Solstice) | engine units | 0.4–2.0 | 0.74 | keep thin-film edges |
| paintGain (Solstice) | multiplier | 0.08–0.60 | 0.28 | rainbow edge, not a blob |
| dissipation (Solstice) | 1/s | 0.03–0.20 | 0.062 | ~18 s memory |
| lotus cover | — | cover-fit | cover | fill viewport, crop overflow |
| lotus safe inset | fraction of min side | 0.00–0.08 | 0.04 | keep outer petals inside the crop |
| DPR start | ratio | min(devicePixelRatio, 2) | as rule | adaptive DPR |
| DPR present floor | ratio | 1.0 if under cap | 1.0 | canvas ≥ CSS size |
| DPR adapt floor | ratio | 0.75 | 0.75 | only if cap requires it |
| slow-frame window | frames | 48 | 48 | sustained > 20 ms |
| pixel cap | px | 2.2e6 | 2.2e6 | existing rule |
| bloom threshold | linear | ≥ 0.72 | 0.72 | no extra bloom pass below this |
| bloom strength | mix | ≤ 0.5 | 0 | no added bloom in this pass |
| highlight cap | linear | ≤ 0.74 | 0.70 | no near-white dye |

Hub keeps splatRadius 4, splatForce 6, curl 3, dissipation 0.62, dyeGain 0.70, mandalaAmount 0.26. Hub `dyeScale` rises from 0.42 to 1.0 so the cursor dye is not a 164×354 upsample. Hub `sharp` stays false so the approved calm look holds.

## 5. Math and algorithms

### Advection
Keep MacCormack for Ink and Solstice:

1. Forward: `coord = uv − dt · vel · advectScale`
2. Reverse from the forward field
3. Correct: `fwd + 0.5 · (orig − rev)`, clamp to the 4-neighbour min/max of `orig`
4. Dissipate: `/(1 + dissipation · dt)`

Chosen over plain semi-Lagrangian because the last soft-smudge failure was numerical diffusion. Chosen over BFECC because MacCormack is already in the engine and the clamp limits overshoot.

### Splat
Gaussian `exp(−|d|² / r)` with aspect-corrected `d`. Paint adds premultiplied colour and alpha, then clamps alpha to 0.78 so a long drag cannot pin density at 1.

### Display density — Beer–Lambert, not a threshold
```
a = clamp(dye.a, 0, 1)
cover = 1 - exp(-absorbK * a)
cover = min(cover, 0.72)
```
Feather: `cover` is C1 at 0 and never uses `smoothstep(0.045, 0.20)`. Alternatives rejected: the current threshold (posterize), and `pow(a, 0.62)` (the earlier fat-edge mush).

### Two-tone ink
Do not display the mixed RGB average as the only pigment. Reconstruct chroma `dye.rgb / max(dye.a, 0.08)`, then bias toward the nearer palette ink:
```
orange = (0.976, 0.451, 0.086)
green  = (0.122, 0.478, 0.271)
w = smoothstep(-0.04, 0.04, chroma.g - chroma.r * 0.55)
pigment = mix(orange, green, w) * dyeGain
```
If the local chroma is clearly orange or green, the stroke keeps that ink. Mixed texels pick the nearer ink instead of mustard. Alternative rejected: subtractive KM mixing, which still yields olive where the stir overlaps.

### Sharpen
Keep a weak unsharp (`0.35`) with neighbourhood clamp. Do not threshold density after it. Stronger unsharp plus the old threshold caused the blocky edge.

### Tone
Highlight rolloff `peak / (1 + 1.15·peak)`, cap 0.70. Ink Bloom has no ACES pass today; Solstice keeps ACES then sRGB-ish `pow(..., 0.92)`. No bloom pass is added. If a bloom term is present, threshold ≥ 0.72 and strength ≤ 0.5.

### Solstice lotus cover-fit
Use framebuffer UV `uv01 = gl_FragCoord.xy / R`, not the aspect-centred `uv`.
```
viewAspect = R.x / R.y          // 390/844 ≈ 0.462
texAspect = 1                   // 576×576
// cover: fit the long axis, crop the short axis
if viewAspect < texAspect:
  scale = viewAspect / texAspect
  tco.x = (uv01.x - 0.5) * scale / (1 - 2*inset) + 0.5
  tco.y = (uv01.y - 0.5) / (1 - 2*inset) + 0.5
```
`inset = 0.04` keeps a safe area so outer petals are not flush-cut. Sample with clamp-to-edge only after the cover map, so no edge-row stretch. Optional radial falloff is not required if cover-fit fills the frame. Alternative rejected: `lotusScreen` contain-fit, which created the plate.

Keep thin-film dye compositing (`solstice-fluid.html:387-399`).

### Adaptive DPR
Start `min(devicePixelRatio, 2)`. If `cssW*cssH*dpr² > 2.2e6`, step down. After 48 frames with EMA > 20 ms, reduce internal scale. Presented canvas size = `round(css * max(dpr, 1))` when `cssW*cssH ≤ 2.2e6`. Internal sim/dye may be smaller. Floor 0.75 only when CSS size at DPR 1 exceeds the cap.

## 6. Implementation plan

Files:
- `chrysalis-reel-lab/fluid-dye.js`: `DISPLAY` density/chroma, splat alpha cap, `_chooseDpr` / `_resize` / `_adapt` present-size floor, hub dyeScale default remains unless the page sets it
- `chrysalis-reel-lab/ink-bloom.html`: paintGain, splatRadius, dissipation, absorb via sharp display path, dyeScale 1
- `chrysalis-reel-lab/solstice-fluid.html`: replace `lotusScreen` with cover-fit; keep thin-film dye; seed stays a short stroke
- `chrysalis-reel-lab/index.html`: set `dyeScale: 1.0` so hub dye matches the canvas
- `chrysalis-reel-lab/docs/specs/fluid-pass4.md`: Results after measurement
- `chrysalis-reel-lab/FLUID-DYE.md`: note Beer–Lambert display and present-size floor

Data flow: pointer → splat velocity+dye → curl/vorticity → project → MacCormack advect → display or Solstice composite.

Integrations kept: `controls.js` deck, `FluidDye.mount` API, preset/share query keys, PNG/record of the first canvas, `prefers-reduced-motion`, touch separate from `__lab` audio.

## 7. Reasoning modes

Measured: console errors, failed requests, canvas vs CSS size, mean luminance, mean saturation, clip %, UI area fraction, control collapse, touch target size, dye persistence at 8 s.

Art-directed: translucent feather, two-tone interleave, filament curl, lotus cover-fit with no plate edge, rainbow thin-film edges, hub calm.

Conflict rule: art direction wins only inside the QA limits. If a prettier ink fails luminance, saturation, or clip, pull gain/cover back until the numbers pass, then re-check the picture. A passing number with a mustard slab or a plate edge is still a fail.

## 8. Constraints

- Viewports 390×844 and 780×1688
- 0 console errors, 0 failed or 400+ requests
- Clip under 1%
- Mean luminance 18–70 / 255
- Mean saturation 0.25–0.65
- UI at most 25% of the screen
- Controls collapsed under 640 px
- Targets at least 44 px
- Adaptive DPR: start `min(dpr, 2)`, step down on sustained frames over 20 ms, floor 0.75, cap about 2.2 Mpx
- Presented canvas at least CSS resolution at the two QA viewports
- Bloom threshold at least 0.72, strength at most 0.5
- ACES tone map where the scene already uses it; sRGB out
- `prefers-reduced-motion`: static or very calm
- No copied third-party fluid/cursor code or assets
- Draft PR only; no merge; no production deploy

## 9. Measurements and QA method

All captures: Chrome headless, `--use-gl=angle --use-angle=swiftshader`. Label every number SwiftShader. Do not claim phone fps.

Interaction (required): real pointer drag, not scripted `fluid.splat` calls.
- Viewport 390×844, `deviceScaleFactor` 1
- Move to centre, `mouse.down`
- 60 moves over 1500 ms on a spiral: angle `t * 4.2π`, radius `18 + t * min(vw,vh) * 0.28`
- `mouse.up`, wait 280 ms, screenshot

Also run the same drag at 780×1688 for the numeric table.

Per screenshot:
- Mean luminance: Rec. 601 over every pixel
- Mean saturation: `(max−min)/max` over every pixel
- Clip: fraction of pixels with R,G,B all ≥ 250
- Canvas: `canvas.width/height` vs `clientWidth/height`
- Console and network listeners for the whole load+drag

Ink persistence: after the spiral, wait 8 s and confirm dye pixels with cover > 0.08 still occupy at least 1.5% of the frame.

UI fraction: union of visible control bounding boxes divided by viewport area, collapsed state on 390×844.

## 10. Definition of done

All must be true:

- Spec file exists and was committed alone before implementation
- Real-drag 390×844 shots exist for hub, Ink Bloom, Solstice
- Ink: translucent feather, orange and green both visible, filaments present, ember mandala readable through thin ink, no white hotspot, no mustard slab
- Solstice: lotus readable, rainbow stir edges kept, cover-fit plate, no hard horizontal plate edge, no stretched band
- Hub, Ink, Solstice canvases ≥ CSS size at both QA viewports
- QA table inside the rubric limits
- Rubric ≥ 12/16 per scene, aim 14, no zero on items 1–4
- Results section filled with measured values
- PR #66 remains draft

Rubric (0 fail, 1 partial, 2 pass), 16 points:

1. Zero console errors
2. Zero failed requests
3. Canvas ≥ CSS resolution
4. No hard seam or plate edge
5. Ink translucency / Solstice lotus readable / hub calm
6. Two-tone ink or thin-film edges as applicable
7. Curl filaments visible after the real drag
8. Mandala readable through thin dye
9. No near-white hotspot, clip < 1%
10. Mean luminance 18–70
11. Mean saturation 0.25–0.65
12. Controls collapsed under 640 px
13. Touch targets ≥ 44 px
14. UI ≤ 25% of the screen
15. Reduced-motion path still calm
16. Real pointer drag used for the acceptance shot

## 11. Definition of failure

The pass failed if any of these is true after implementation:

- Ink after a real spiral is a flat opaque slab, mustard-only, or hard-posterized
- Solstice shows a rectangular plate edge, hard horizontal seam, or stretched band
- Any acceptance canvas is below CSS resolution at 390×844 or 780×1688
- Any console error or failed request
- Clip ≥ 1%, luminance outside 18–70, or saturation outside 0.25–0.65
- Rubric < 12/16, or a zero on items 1–4
- A scene regresses versus the pass-3 measured numbers without an art-direction reason that still stays inside the limits

If a failure remains, report it in Results with the shot and the number. Do not retouch the screenshot or claim a scripted splat as the real drag.

## 12. Results

Pending implementation. Before numbers from the SwiftShader real-spiral capture on `3f8411d`:

| Scene | Canvas after drag | Notes |
|---|---|---|
| Hub 390×844 | 390×844 | dye buffer 164×354 |
| Ink Bloom 390×844 | 390×844 | mustard slab on the real spiral; owner preview measured 335×726 |
| Solstice 390×844 | 390×844 | square lotus plate, dark bands above and below |

Before shots:
- `/opt/cursor/artifacts/pass4_ink_before_spiral_390x844.png`
- `/opt/cursor/artifacts/pass4_solstice_before_spiral_390x844.png`
- `/opt/cursor/artifacts/pass4_hub_before_spiral_390x844.png`
