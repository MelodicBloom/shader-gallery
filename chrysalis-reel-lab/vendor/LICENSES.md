# Vendored third-party libraries — Chrysalis Reel Lab

These files are committed verbatim from the Vercel production deployment
`dpl_E22H1pAGYrCU6ZTMkRPgaNu2rKeH` (WO-002 Step 0, lineage reconciliation).
No library is loaded from a CDN by this commit; the files below are the
self-hosted copies. Byte integrity is recorded in `CHECKSUMS.sha256`.

| Library | Version | License | Files |
|---|---|---|---|
| Three.js | r188 (`REVISION = '188'`, header "Copyright 2010-2026 Three.js Authors", `SPDX-License-Identifier: MIT`) | MIT | `three.core.js`, `three.module.js` |
| Three.js addons (`three/examples/jsm`) | r188 (paired with the vendored Three.js build) | MIT | `addons/environments/RoomEnvironment.js`, `addons/postprocessing/EffectComposer.js`, `addons/postprocessing/MaskPass.js`, `addons/postprocessing/OutputPass.js`, `addons/postprocessing/Pass.js`, `addons/postprocessing/RenderPass.js`, `addons/postprocessing/ShaderPass.js`, `addons/postprocessing/UnrealBloomPass.js`, `addons/shaders/CopyShader.js`, `addons/shaders/LuminosityHighPassShader.js`, `addons/shaders/OutputShader.js` |
| Rapier 3D compat (`@dimforge/rapier3d-compat`) | 0.21.0 (per `../THREE-LAB.md`; the bundle header carries no version string) | Apache-2.0 | `rapier.mjs`, license text `LICENSE-rapier.txt` |
| GSAP | 3.13.0 (file banner) | GSAP Standard "No Charge" License — <https://gsap.com/standard-license> (banner: "Copyright 2025, GreenSock. All rights reserved.") | `gsap.min.js` |
| Tone.js | 15.1.22 (embedded version constant; matches `../THREE-LAB.md`) | MIT | `Tone.js` |

## License texts

### Three.js and Three.js addons — MIT License

The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.

### Rapier — Apache License 2.0

The full Apache License 2.0 text ships beside the bundle as `LICENSE-rapier.txt`.
Upstream: <https://github.com/dimforge/rapier> (Copyright the Rapier authors, Apache-2.0).

### Tone.js — MIT License

Copyright (c) Yotam Mann

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

The distributed bundle carries the banner "For license information please see Tone.js.LICENSE.txt";
that sidecar file is not part of the production deployment and is therefore not committed here.

### GSAP — Standard "No Charge" License

GSAP 3.13.0 is distributed under GreenSock's Standard License
(<https://gsap.com/standard-license>), which permits use at no charge, including
commercial use. It is not an OSI open-source license; the banner and terms are
retained in `gsap.min.js`.

## Note on runtime loading

Some production pages still resolve libraries through pinned jsDelivr import maps
or script tags (Marble Voyage, Orb Fractal, Observatory, and Tunnel's lazy
`mp4-muxer` import). Those references are part of the production bytes and were
left unchanged so this step stays zero-visual-change. Switching them to the
vendored copies is a separate, later change.
