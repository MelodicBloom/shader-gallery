# Vendor licenses — Chrysalis Reel Lab (WO-002 Step 0)

| Library | Files | Version | License |
|---|---|---|---|
| Three.js | vendor/three.core.js, vendor/three.module.js, vendor/addons/** (11 files) | r188 | MIT — https://github.com/mrdoob/three.js/blob/dev/LICENSE |
| Rapier3D | vendor/rapier.mjs | JS/WASM bundle (minor not in header) | Apache-2.0 — full text in LICENSE-rapier.txt |
| GSAP | vendor/gsap.min.js | 3.13.0 | GSAP Standard License — https://gsap.com/standard-license |
| Tone.js | vendor/Tone.js | 15.1.22 | MIT — https://github.com/Tonejs/Tone.js/blob/dev/LICENSE.md |

Checksums for every vendor file: CHECKSUMS.sha256 (SHA-256, repo-relative paths).
The 12 files missing from all Git refs before WO-002 Step 0: the 11 vendor/addons/** modules + vendor/rapier.mjs, committed byte-identical to production.
