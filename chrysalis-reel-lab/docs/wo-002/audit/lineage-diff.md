# Phase 1(a) — GitHub vs Vercel Production Lineage Diff

**Epistemic status:** `observed` / `measured` (confidence 1.0, byte-level SHA-1 comparison).
**Production Deployment:** `dpl_E22H1pAGYrCU6ZTMkRPgaNu2rKeH` (project `prj_R0KacqYIRpF2NyzBkRpzudr2Urcg`, team `melodicbloom`, CLI-deployed, 48 files).
**Git Refs Inspected (read-only):**
- `origin/main`: `c77a24da568e32b5cf77f6baf94ea608dbbd632e` (22 files in scope)
- `origin/cursor/fluid-dye-engine-291a` (Draft PR #66): `e3a5e49ea7a9e0612e7f94e6ed1429f887604fd9` (38 files in scope)
- `origin/cursor/reel-lab-controls-upgrade-bdfd` (Draft PR #67): `6116d7ced54502b511935338ce29d516f32dcc79` (37 files in scope)

## Key Lineage Findings

1. **`origin/main` is severely stale relative to Production:** Only **2 of 48** production files match `origin/main` byte-for-byte (`chrysalis-dither-shift/index.html` and `chrysalis-reel-lab/THREE-LAB.md`). **27 production files are missing** from `origin/main` (all 4 mandala JPGs, all 17 `vendor/` files, `observatory.html`, `observatory-core.js`, `recursive-geometry.html`, `OBSERVATORY.md`, `package.json`, `vercel.json`), and **19 files differ**.
2. **14 Production files exist ONLY in the CLI-deployed Vercel artifact and are missing from ALL Git refs (`main`, PR #66, PR #67):**
   - All 11 Three.js addon modules under `chrysalis-reel-lab/vendor/addons/` (`RoomEnvironment.js`, `EffectComposer.js`, `MaskPass.js`, `OutputPass.js`, `Pass.js`, `RenderPass.js`, `ShaderPass.js`, `UnrealBloomPass.js`, `CopyShader.js`, `LuminosityHighPassShader.js`, `OutputShader.js`).
   - `chrysalis-reel-lab/vendor/rapier.mjs` (Rapier WASM/JS physics bundle).
   - Root `package.json` and `vercel.json` (which configures `cleanUrls: true` and `Permissions-Policy` for microphone/gyroscope/accelerometer/display-capture).
3. **PR #66 and PR #67 diverge from Production and from each other:**
   - PR #66 synced 30 production files byte-for-byte, added `fluid-dye.js`, `FLUID-DYE.md`, `docs/specs/fluid-pass4.md`, and modified `controls.js`, `index.html`, `ink-bloom.html`, `solstice-fluid.html`, `README.md`.
   - PR #67 branched from an earlier PR #66 commit (so its `fluid-dye.js` is 28,917 B vs PR #66's 34,341 B, and lacks `docs/specs/fluid-pass4.md`) and modified `controls.js`, `scenes.js`, `three-lab.js`, `creature-stage.html`, `marble-voyage.html`, `nebula-zoom.html`, `orb-fractal.html`, `shader-stack.html`, `tunnel.html`.
4. **`chrysalis-reel-lab/ANALYSIS-creature-nebula.md`** exists in Git (`main`, PR #66, PR #67) but is not in Production.

## Vendor Libraries & Verified Versions (Production)

| Library | Path | Version | License | Present in Git? |
|---|---|---|---|---|
| Three.js | `vendor/three.core.js`, `vendor/three.module.js` | **r188** (`REVISION = '188'`) | MIT | PR #66 & PR #67 only (missing in `main`) |
| Three.js Addons (11 files) | `vendor/addons/**` | r188 (paired with Three.js) | MIT | **MISSING in all Git refs** |
| GSAP | `vendor/gsap.min.js` | **3.13.0** | GSAP Standard License | PR #66 & PR #67 only (missing in `main`) |
| Tone.js | `vendor/Tone.js` | **15.1.22** (per `THREE-LAB.md`) | MIT | PR #66 & PR #67 only (missing in `main`) |
| Rapier3D | `vendor/rapier.mjs` + `LICENSE-rapier.txt` | Rapier JS/WASM (exact minor version not in header; license Apache-2.0) | Apache-2.0 | `rapier.mjs` **MISSING in all Git refs**; license in PR #66/#67 |

## Complete File-Level Diff Matrix (52 Unique Paths)

| Path | Prod SHA-1 (7) | `origin/main` | PR #66 (`fluid-dye`) | PR #67 (`controls-upgrade`) |
|---|---|---|---|---|
| `chrysalis-dither-shift/index.html` | `e4641ae` | = PROD | = PROD | = PROD |
| `chrysalis-reel-lab/ANALYSIS-creature-nebula.md` | NOT IN PROD | DIFF (`1b20b1f`, 2514 B) | DIFF (`1b20b1f`, 2514 B) | DIFF (`1b20b1f`, 2514 B) |
| `chrysalis-reel-lab/FLUID-DYE.md` | NOT IN PROD | MISSING | DIFF (`3e592ca`, 1621 B) | DIFF (`e036729`, 1289 B) |
| `chrysalis-reel-lab/OBSERVATORY.md` | `6c1e293` | MISSING | = PROD | = PROD |
| `chrysalis-reel-lab/PHYSICS.md` | `cbfb24d` | DIFF (`e4fde55`, 6971 B) | = PROD | = PROD |
| `chrysalis-reel-lab/README.md` | `faf30c6` | DIFF (`09b5e3d`, 662 B) | DIFF (`c2f81b4`, 1049 B) | DIFF (`c2f81b4`, 1049 B) |
| `chrysalis-reel-lab/THREE-LAB.md` | `f501565` | = PROD | = PROD | = PROD |
| `chrysalis-reel-lab/assets/mandala-crystal.jpg` | `3bc2f94` | MISSING | = PROD | = PROD |
| `chrysalis-reel-lab/assets/mandala-ember.jpg` | `65d9cfb` | MISSING | = PROD | = PROD |
| `chrysalis-reel-lab/assets/mandala-hero.jpg` | `9a8bfee` | MISSING | = PROD | = PROD |
| `chrysalis-reel-lab/assets/mandala-lotus.jpg` | `52c1e5a` | MISSING | = PROD | = PROD |
| `chrysalis-reel-lab/controls.js` | `d096a9b` | DIFF (`0ec54bd`, 9235 B) | DIFF (`cefc5d1`, 9664 B) | DIFF (`4910b40`, 17516 B) |
| `chrysalis-reel-lab/creature-stage.html` | `ceafbdf` | DIFF (`0d17da5`, 13055 B) | = PROD | DIFF (`b8e911d`, 19122 B) |
| `chrysalis-reel-lab/docs/specs/fluid-pass4.md` | NOT IN PROD | MISSING | DIFF (`b5b8e97`, 17914 B) | MISSING |
| `chrysalis-reel-lab/ferrofluid-bloom.html` | `aae121f` | DIFF (`1a9b4a8`, 1144 B) | = PROD | = PROD |
| `chrysalis-reel-lab/fluid-dye.js` | NOT IN PROD | MISSING | DIFF (`7391177`, 34341 B) | DIFF (`4304bb7`, 28917 B) |
| `chrysalis-reel-lab/index.html` | `9976219` | DIFF (`d21a012`, 3759 B) | DIFF (`7cc803b`, 5823 B) | DIFF (`7cc803b`, 5823 B) |
| `chrysalis-reel-lab/ink-bloom.html` | `c6046aa` | DIFF (`d8d779e`, 1078 B) | DIFF (`18b6f08`, 5206 B) | DIFF (`3f862f7`, 5005 B) |
| `chrysalis-reel-lab/mandala-planet.html` | `eaab313` | DIFF (`2e852d2`, 1005 B) | = PROD | = PROD |
| `chrysalis-reel-lab/marble-voyage.html` | `90f0dbd` | DIFF (`c9f735e`, 19425 B) | = PROD | DIFF (`1a3261b`, 22140 B) |
| `chrysalis-reel-lab/nebula-zoom.html` | `c1a4962` | DIFF (`4d355df`, 7017 B) | = PROD | DIFF (`66b1b17`, 10357 B) |
| `chrysalis-reel-lab/observatory-core.js` | `f2280a2` | MISSING | = PROD | = PROD |
| `chrysalis-reel-lab/observatory.html` | `4448d45` | MISSING | = PROD | = PROD |
| `chrysalis-reel-lab/orb-fractal.html` | `1ad432c` | DIFF (`7aaab52`, 11704 B) | = PROD | DIFF (`d5f5d61`, 14325 B) |
| `chrysalis-reel-lab/petal-portals.html` | `f8839f1` | DIFF (`6b56357`, 1001 B) | = PROD | = PROD |
| `chrysalis-reel-lab/recursive-geometry.html` | `e5874e8` | MISSING | = PROD | = PROD |
| `chrysalis-reel-lab/ribbon-reef.html` | `e924adf` | DIFF (`31a7538`, 987 B) | = PROD | = PROD |
| `chrysalis-reel-lab/scenes.js` | `6262d6f` | DIFF (`809daf4`, 19288 B) | = PROD | DIFF (`fbd4d3c`, 33900 B) |
| `chrysalis-reel-lab/shader-stack.html` | `8d0f7ee` | DIFF (`2f1132d`, 26020 B) | = PROD | DIFF (`77afefc`, 60651 B) |
| `chrysalis-reel-lab/solstice-fluid.html` | `aa3c1bc` | DIFF (`1788fce`, 30909 B) | DIFF (`7c1ea41`, 34982 B) | DIFF (`c66314b`, 33752 B) |
| `chrysalis-reel-lab/three-lab.js` | `5ef047b` | DIFF (`6dcc8a2`, 8160 B) | = PROD | DIFF (`b4697c4`, 11385 B) |
| `chrysalis-reel-lab/tunnel.html` | `6487e04` | DIFF (`cecff4b`, 8871 B) | = PROD | DIFF (`8e30ae4`, 76051 B) |
| `chrysalis-reel-lab/vendor/LICENSE-rapier.txt` | `a5cb245` | MISSING | = PROD | = PROD |
| `chrysalis-reel-lab/vendor/Tone.js` | `1189a23` | MISSING | = PROD | = PROD |
| `chrysalis-reel-lab/vendor/addons/environments/RoomEnvironment.js` | `e43badc` | MISSING | MISSING | MISSING |
| `chrysalis-reel-lab/vendor/addons/postprocessing/EffectComposer.js` | `ca34cc9` | MISSING | MISSING | MISSING |
| `chrysalis-reel-lab/vendor/addons/postprocessing/MaskPass.js` | `483cf37` | MISSING | MISSING | MISSING |
| `chrysalis-reel-lab/vendor/addons/postprocessing/OutputPass.js` | `cfc6311` | MISSING | MISSING | MISSING |
| `chrysalis-reel-lab/vendor/addons/postprocessing/Pass.js` | `98dcd8a` | MISSING | MISSING | MISSING |
| `chrysalis-reel-lab/vendor/addons/postprocessing/RenderPass.js` | `71ce897` | MISSING | MISSING | MISSING |
| `chrysalis-reel-lab/vendor/addons/postprocessing/ShaderPass.js` | `98a6324` | MISSING | MISSING | MISSING |
| `chrysalis-reel-lab/vendor/addons/postprocessing/UnrealBloomPass.js` | `3744b4c` | MISSING | MISSING | MISSING |
| `chrysalis-reel-lab/vendor/addons/shaders/CopyShader.js` | `c48cfff` | MISSING | MISSING | MISSING |
| `chrysalis-reel-lab/vendor/addons/shaders/LuminosityHighPassShader.js` | `2db7a43` | MISSING | MISSING | MISSING |
| `chrysalis-reel-lab/vendor/addons/shaders/OutputShader.js` | `6c2d151` | MISSING | MISSING | MISSING |
| `chrysalis-reel-lab/vendor/gsap.min.js` | `fa1aeab` | MISSING | = PROD | = PROD |
| `chrysalis-reel-lab/vendor/rapier.mjs` | `4175819` | MISSING | MISSING | MISSING |
| `chrysalis-reel-lab/vendor/three.core.js` | `3cdffe2` | MISSING | = PROD | = PROD |
| `chrysalis-reel-lab/vendor/three.module.js` | `5c54545` | MISSING | = PROD | = PROD |
| `index.html` | `25965d2` | DIFF (`7785a02`, 1012 B) | DIFF (`7785a02`, 1012 B) | DIFF (`7785a02`, 1012 B) |
| `package.json` | `e580b9c` | MISSING | MISSING | MISSING |
| `vercel.json` | `4bacbb4` | MISSING | MISSING | MISSING |
