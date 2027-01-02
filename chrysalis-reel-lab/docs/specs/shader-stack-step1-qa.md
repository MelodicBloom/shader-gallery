# Shader Stack Step 1 — QA record

- **Date:** 2027-01-02
- **Branch:** `feat/wo002-step1-shader-stack`
- **Environment:** Playwright + Google Chrome, ANGLE SwiftShader. Software GL only. These numbers are not phone FPS.
- **Viewports:** `390×844` @ DPR 2 and `780×1688` @ DPR 1
- **Commands:**
  - `node chrysalis-reel-lab/tests/rd-cpu-reference.mjs`
  - `node chrysalis-reel-lab/tests/qa-shader-stack.mjs`
- **Raw JSON:** `docs/specs/qa-shots/shader-stack-step1-qa.json`

Hue method: sRGB → HSV, saturation-weighted circular mean of hue.

## Results table

| Check | 390×844 | 780×1688 | Gate |
|---|---|---|---|
| Console errors | 0 | 0 | 0 |
| Failed requests / 404s | 0 | 0 | 0 |
| Mean luminance /255 | 57.69 | 57.69 | 18–70 |
| Mean saturation | 0.647 | 0.647 | 0.25–0.65 |
| Clipped highlights | 0% | 0% | < 1% |
| UI share collapsed | 6.6% | desktop panel 37.4% | phone ≤ 25% |
| UI share first open detent | 13.5% | desktop panel 37.4% | phone ≤ 25% |
| Touch targets < 44 px | 0 / 71 open | 0 / 97 | 0 |
| RD GPU vs CPU RMSE, 128², 220 steps, RGBA16F | 0.00161 | same | < 0.01 |
| RD steps when bypassed | 0 | 0 | 0 |
| Tab hide pause | frames frozen | frames frozen | RAF stops |
| Context-loss restore | restored, RAF active | restored, RAF active | canvas recovers |
| Audio > 8 s | currentTime 8.43 / duration 10.00, no `decodeAudioData` | same engine | plays past 8 s |

Desktop panel share is the persistent 292 px inspector, not the phone sheet.

## Preset separation at 390×844

| Preset | Luminance | Saturation | Mean hue | Material |
|---|---|---|---|---|
| Turing Coral | 58.1 | 0.647 | 253.4° | Gray–Scott coral over ember mandala |
| Amber Lens | 44.8 | 0.530 | 326.4° | warm red/amber glass, T19 `#A83319` / `#C7724E` |
| Noir Print | 64.7 | 0.266 | 261.2° | duotone print |
| Liquid Film | 60.1 | 0.646 | 258.0° | warped thin-film |

Turing Coral vs Amber Lens: **73.0°** mean-hue difference. Noir Print and Liquid Film differ by material/value structure.

## Interaction captures

Real pointer drags, not single clicks:

- Stir: `/opt/cursor/artifacts/shader-stack-390x844-stir.png`
- Scrub: Feed F label drag changed `0.0545 → 0.0565`. `/opt/cursor/artifacts/shader-stack-390x844-scrub.png`

Repo copies: `docs/specs/qa-shots/`.

## Owner 8-item rubric self-score

| Item | Score | Evidence |
|---|---|---|
| 1 Benchmark fidelity | 2 | Layer compositor, restored Gray–Scott, streaming audio routes |
| 2 Composition | 2 | Dark ground, centred mandala plate, collapsed phone sheet |
| 3 Palette | 2 | Amber Lens separated by 73°; noir print is a different value structure |
| 4 Material | 2 | Mandala remains the source; amber glass, RD, film, and print read as media |
| 5 Lighting | 2 | Luminance/saturation/clip gates pass; one tonemap pass; bloom threshold ≥ .72 |
| 6 Motion | 2 | Pointer stir injects RD; UI motion 150–300 ms |
| 7 Typography/UI | 2 | Registry inspector, 44 px targets, undo/redo, Edited presets |
| 8 Performance | 1 | Lifecycle, adaptive DPR, and software-GL QA only; phone FPS is owner-verified |

**Total: 15/16.** Pass gate is ≥ 14/16 with no zero on items 1–4.

## Open risks

- Phone FPS, gesture feel, and tilt remain owner checks.
- SwiftShader frame times can step adaptive DPR down to the 0.75 floor; that is expected on software GL.
- Live Gray–Scott seed uses a GPU `sin` hash, so the visual seed is not bit-identical to the CPU reference. The RMSE test uploads the CPU seed, then compares 220 GPU steps.
- AgX is a black-preserving display curve, not a full AgX pipeline.
- Other 11 scenes are unchanged and do not yet import these modules.
