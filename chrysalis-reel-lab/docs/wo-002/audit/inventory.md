# Phase 1(b) — Complete Scene & Hub Page Inventory

**Epistemic status:** `observed` (Production source at `dpl_E22H1pAGYrCU6ZTMkRPgaNu2rKeH` + Git log across `main`, PR #66, PR #67).

## 12 Contract Scenes + 3 Extra Hub Pages

| # | Scene | Entry File | Route | Size (Prod) | Backend / Shared Modules | Audio | Assets | Last Commit (`main` / PR #66 / PR #67) |
|---|---|---|---|---|---|---|---|---|
| 1 | **tunnel** | `chrysalis-reel-lab/tunnel.html` | `/chrysalis-reel-lab/tunnel.html` | 1290L (74,174 B) | WebGL2 | Tone/WebAudio (4 refs) | https://cdn.jsdelivr.net/npm/mp4-muxer@5/+esm | `d31c08f` / `c80e840` / `6116d7c` |
| 2 | **mandala-planet** | `chrysalis-reel-lab/mandala-planet.html` | `/chrysalis-reel-lab/mandala-planet.html` | 11L (1,475 B) | scenes.js + controls.js | via controls.js | via scenes.js | `55ca116` / `c80e840` / `c80e840` |
| 3 | **ink-bloom** | `chrysalis-reel-lab/ink-bloom.html` | `/chrysalis-reel-lab/ink-bloom.html` | 12L (1,484 B) | scenes.js + controls.js | via controls.js | via scenes.js | `d31c08f` / `3f8411d` / `8114184` |
| 4 | **solstice-fluid** | `chrysalis-reel-lab/solstice-fluid.html` | `/chrysalis-reel-lab/solstice-fluid.html` | 635L (33,164 B) | WebGL1, controls.js | via controls.js | mandala-lotus.jpg | `240b698` / `3f8411d` / `8114184` |
| 5 | **petal-portals** | `chrysalis-reel-lab/petal-portals.html` | `/chrysalis-reel-lab/petal-portals.html` | 11L (1,507 B) | scenes.js + controls.js | via controls.js | via scenes.js | `875e61b` / `c80e840` / `c80e840` |
| 6 | **orb-fractal** | `chrysalis-reel-lab/orb-fractal.html` | `/chrysalis-reel-lab/orb-fractal.html` | 169L (14,052 B) | Three.js r188, three-lab.js + controls.js | Tone/WebAudio (2 refs) | http://www.w3.org/2000/svg%22, https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.js, https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/, https://cdn.jsdelivr.net/npm/tone@15.1.22/build/Tone.js | `c77a24d` / `c80e840` / `6116d7c` |
| 7 | **chrysalis-dither-shift** | `chrysalis-dither-shift/index.html` | `/chrysalis-dither-shift/index.html` | 274L (15,772 B) | WebGL2, controls.js | via controls.js | None | `187a2b1` / `187a2b1` / `187a2b1` |
| 8 | **creature-stage** | `chrysalis-reel-lab/creature-stage.html` | `/chrysalis-reel-lab/creature-stage.html` | 224L (18,855 B) | controls.js | via controls.js | mandala-, mandala-hero.jpg, mandala-ember.jpg, mandala-crystal.jpg | `240b698` / `c80e840` / `6116d7c` |
| 9 | **nebula-zoom** | `chrysalis-reel-lab/nebula-zoom.html` | `/chrysalis-reel-lab/nebula-zoom.html` | 144L (10,105 B) | WebGL2, controls.js | via controls.js | mandala-crystal.jpg | `240b698` / `c80e840` / `6116d7c` |
| 10 | **shader-stack** | `chrysalis-reel-lab/shader-stack.html` | `/chrysalis-reel-lab/shader-stack.html` | 856L (59,983 B) | Three.js r188, WebGL2 | Tone/WebAudio (18 refs) | http://www.w3.org/2000/svg%22, mandala-hero.jpg, mandala-lotus.jpg, mandala-ember.jpg | `8295131` / `c80e840` / `6116d7c` |
| 11 | **ribbon-reef** | `chrysalis-reel-lab/ribbon-reef.html` | `/chrysalis-reel-lab/ribbon-reef.html` | 11L (1,486 B) | scenes.js + controls.js | via controls.js | via scenes.js | `875e61b` / `c80e840` / `c80e840` |
| 12 | **marble-voyage** | `chrysalis-reel-lab/marble-voyage.html` | `/chrysalis-reel-lab/marble-voyage.html` | 230L (21,643 B) | Three.js r188, three-lab.js + controls.js | Tone/WebAudio (2 refs) | http://www.w3.org/2000/svg%22, https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.js, https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/, https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.21.0/+esm | `c77a24d` / `c80e840` / `6116d7c` |
| 13 | **observatory (extra)** | `chrysalis-reel-lab/observatory.html` | `/chrysalis-reel-lab/observatory.html` | 998L (68,087 B) | Three.js r188, WebGL2, observatory-core.js | Tone/WebAudio (19 refs) | http://www.w3.org/2000/svg%22, https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.webgpu.js, https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.tsl.js, https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/ | `-` / `c80e840` / `c80e840` |
| 14 | **recursive-geometry (extra)** | `chrysalis-reel-lab/recursive-geometry.html` | `/chrysalis-reel-lab/recursive-geometry.html` | 583L (38,234 B) | Canvas 2D / Redirect | None | mandala-hero.jpg, mandala-crystal.jpg, mandala-ember.jpg, mandala-lotus.jpg | `-` / `c80e840` / `c80e840` |
| 15 | **ferrofluid-bloom (redirect)** | `chrysalis-reel-lab/ferrofluid-bloom.html` | `/chrysalis-reel-lab/ferrofluid-bloom.html` | 1L (97 B) | Canvas 2D / Redirect | None | None | `875e61b` / `c80e840` / `c80e840` |

## Architecture Generations Observed

The 12 scenes do **not** share a single implementation generation. Four distinct generations coexist in Production:

1. **Generation 1 — Shared WebGL2 Multi-Mode Shell (`scenes.js` + `controls.js`):** `petal-portals` (mode 0), `ribbon-reef` (mode 1), `mandala-planet` (mode 2), `ink-bloom` (mode 3). Each HTML file is an 11–12 line stub setting `window.__sceneMode` and loading `scenes.js` + `controls.js`. *(In PR #66, `ink-bloom.html` broke out of `scenes.js` onto `fluid-dye.js`.)*
2. **Generation 2 — Standalone Custom Canvas/WebGL Shaders + `controls.js`:** `solstice-fluid` (WebGL1 Navier-Stokes/fluid + 6 materials), `creature-stage` (Canvas 2D / procedural rig + 4 blendable decks), `nebula-zoom` (WebGL2 log-polar dive), `chrysalis-dither-shift` (WebGL2 8×8 Bayer dither, separate root folder, only scene with `webglcontextlost`).
3. **Generation 3 — Three.js r188 + `three-lab.js` + `controls.js`:** `orb-fractal` (Three.js + GSAP + Tone.js) and `marble-voyage` (Three.js + Rapier3D WASM + GSAP + Tone.js). Both depend on `vendor/addons/*` (missing from Git!).
4. **Generation 4 — Monolithic Standalone Studios (no `controls.js`):** `tunnel` (1,290L WebGL2 kaleidoscope + dual-deck Web Audio + offline 60fps MP4), `shader-stack` (856L WebGL2 41-uniform post-stack + Tone.js + HDR tone mapping; RD dropped from `main`), plus extra hub pages `observatory` (998L WebGPU/WebGL2 transform-feedback + Hydra fallback + `observatory-core.js`) and `recursive-geometry` (583L standalone).
5. **Legacy Redirect:** `ferrofluid-bloom.html` (1 line, 97 B meta-refresh redirect to `ink-bloom.html`).
