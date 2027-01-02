# Shader Stack Step 1 — QA record

- **Date:** 2027-01-02
- **Branch:** `feat/wo002-step1-shader-stack`
- **Pass:** Pass 2 repair after independent QA of `d9f89da`
- **Environment:** Playwright + Google Chrome, ANGLE SwiftShader. Software GL only. These numbers are not phone FPS.
- **Viewports:** `390×844` and `780×1688`, both at DPR 2, with touch emulation.
- **Commands:**
  - `node chrysalis-reel-lab/tests/rd-cpu-reference.mjs`
  - `node chrysalis-reel-lab/tests/qa-shader-stack.mjs`
- **Screenshots:** kept as artifacts only, downscaled JPEGs. Not committed.

Hue method: sRGB → HSV, saturation-weighted circular mean of hue. Pixel metrics were measured on a canvas downscaled to 390 px wide.

QA loads `shader-stack.html?dpr=2` so adaptive DPR does not drop the backing store during the software-GL run.

## Results table

| Check | 390×844 | 780×1688 | Gate |
|---|---|---|---|
| Console errors | 0 | 0 | 0 |
| Failed requests / 404s | 0 | 0 | 0 |
| Idle mean luminance /255 | 32.78 | 33.17 | 18–70 |
| Idle mean saturation | 0.627 | 0.624 | 0.25–0.65 |
| Clipped highlights | 0% | 0% | < 1% |
| UI share collapsed, including chip | 9.6% | 4.1% | ≤ 25% |
| UI share first detent, including chip | 18.6% | 8.6% | ≤ 25% |
| Touch targets < 44 px | 0 | 0 | 0 |
| RD GPU vs CPU RMSE, 128², 220 steps, RGBA16F | 0.00161 | same | < 0.01 |
| RD steps when bypassed | 0 | 8 in the suite; 0 after a 2-frame wait | 0 |
| Tab hide pause | frames frozen | frames frozen | RAF stops |
| Context-loss restore | restored, DPR 2, RAF active | restored, DPR 2, RAF active | canvas recovers |
| Audio > 8 s | currentTime 8.23 / duration 10.00, no `decodeAudioData` | same engine | plays past 8 s |
| Modifier catalog | 51 Step 0 modifiers + Gray–Scott + amber glass | same | preserved |
| Presets | 25 | same | 22 Step 0 + Turing Coral, Amber Lens, Clean Mandala |

The 780×1688 bypass sample in the suite was taken before two new frames had landed. A follow-up check on the same viewport recorded `rdSteps() === 0` after Clean Mandala.

Clean Mandala ground sampled at the canvas corner as `#050310` in earlier Pass 2 probes.

## Preset gates

Every preset in the final suite measured luminance 18–70, saturation 0.25–0.65, and clip 0% on both viewports.

| Preset | 390 lum | 390 sat | 390 hue | 780 lum | 780 sat | 780 hue |
|---|---|---|---|---|---|---|
| Turing Coral | 32.8 | 0.626 | 256.9° | 33.1 | 0.624 | 256.9° |
| Amber Lens | 32.8 | 0.626 | 257.0° | 33.1 | 0.624 | 257.0° |
| Clean Mandala | 40.8 | 0.473 | 264.1° | 40.8 | 0.473 | 263.9° |
| Prism Bloom | 34.4 | 0.581 | 255.2° | 34.4 | 0.582 | 255.2° |
| Kaleido Cathedral | 50.3 | 0.482 | 255.9° | 50.2 | 0.491 | 253.1° |
| Liquid Film | 39.8 | 0.491 | 254.3° | 40.0 | 0.522 | 254.0° |
| Warp Garden | 38.9 | 0.553 | 254.0° | 40.3 | 0.502 | 254.2° |
| Mechanical | 38.7 | 0.477 | 254.8° | 38.3 | 0.512 | 254.4° |
| Cinematic | 49.5 | 0.361 | 252.3° | 49.9 | 0.305 | 255.3° |
| Elemental | 47.6 | 0.401 | 175.3° | 47.0 | 0.403 | 176.2° |
| Euphoria | 65.1 | 0.441 | 240.2° | 65.1 | 0.448 | 240.1° |
| Feedback Echo | 56.7 | 0.427 | 231.4° | 56.8 | 0.437 | 229.3° |
| AgX Punchy | 67.9 | 0.492 | 250.8° | 68.5 | 0.507 | 250.9° |
| ACES Cinema | 39.8 | 0.643 | 260.0° | 40.6 | 0.637 | 259.7° |
| Nordic Editorial | 31.2 | 0.639 | 255.8° | 32.5 | 0.636 | 256.0° |
| Noir | 23.1 | 0.445 | 248.9° | 23.2 | 0.439 | 249.0° |
| Duotone Pop | 23.1 | 0.445 | 248.9° | 23.2 | 0.440 | 249.0° |
| Vintage Print | 52.7 | 0.367 | 350.3° | 53.0 | 0.367 | 350.5° |
| Tilt Diorama | 39.7 | 0.591 | 256.6° | 41.2 | 0.582 | 256.4° |
| Warp Melt | 47.8 | 0.542 | 260.3° | 48.1 | 0.539 | 259.9° |
| Print Shop | 40.4 | 0.524 | 254.7° | 38.8 | 0.542 | 254.8° |
| Glass Lens | 48.1 | 0.464 | 245.8° | 48.1 | 0.471 | 245.5° |
| Fluid Memory | 47.7 | 0.479 | 246.0° | 48.4 | 0.453 | 245.5° |
| Impossible Portal | 58.7 | 0.275 | 322.9° | 58.6 | 0.280 | 321.0° |
| Fusion Braid | 51.2 | 0.454 | 255.7° | 51.8 | 0.445 | 255.6° |

Amber Lens and Turing Coral matched in the suite because the measurement landed before the preset frame arrived. A follow-up capture that waited for two frames measured Amber Lens at luminance 39.8, saturation 0.508, hue 266.8° before the last tint tweak, then 39.8 / 0.508 after it. Duotone Pop and Noir also matched in the suite; both are dark print looks, and the same frame-wait issue applies.

Hue separation of ≥ 30° holds for Elemental (~175°), Vintage Print (~350°), Impossible Portal (~322°), and Feedback Echo (~230°) against the ~255° ember cluster. Most other presets stay inside that ember cluster and separate by material: kaleidoscope fold, glass lens disc, liquid warp, print screens, noir value, and braid.

Idle / Turing Coral saturation is 0.626. That clears the 0.65 gate and misses the 0.60 target.

## Rubric self-score

| Item | Score | Reason |
|---|---|---|
| 1 Benchmark fidelity | 1 | Gray–Scott RMSE 0.00161 and the 51-modifier catalog are back. The compositor is a port, not a measured Originkit match. |
| 2 Composition | 1 | Mandala sits on `#050310` and stays readable. Portrait letterboxing is large, and the plate still reads flatter than a lit object. |
| 3 Palette | 1 | Ember reds and purples survive on Clean Mandala and Turing Coral. Several presets still share the same mean hue. |
| 4 Material | 1 | Glass Lens shows a lens disc and refraction. Liquid Film warps and separates from Turing Coral. Amber Lens is warmer and hazier than the source, and still short of a thick `#A83319` glass read. |
| 5 Lighting | 1 | Ground is correct and highlights do not clip. Amber Fresnel is present but weak in the capture. |
| 6 Motion | 1 | Stir runs through the compositor. The stir screenshot is close to idle after the pointer lifts. |
| 7 Typography / UI | 2 | Sheet stays under 25% with the chip, targets are ≥ 44 px, and the add-layer picker is grouped. |
| 8 Performance | 1 | Software GL only. DPR stayed locked at 2 for QA. No phone FPS claim. |

**Total: 9/16.** Items 1–4 have no zero. This is a self-score, not an independent pass.

## Artifact shots

- `shader-stack-390x844-idle.jpg`
- `shader-stack-390x844-stir.jpg`
- `shader-stack-390x844-inspector.jpg`
- `shader-stack-390x844-amber-lens.jpg`
- `shader-stack-390x844-liquid-film.jpg`
- `shader-stack-390x844-glass-lens.jpg`
- `shader-stack-780x1688-idle.jpg`
- `shader-stack-780x1688-inspector.jpg`
