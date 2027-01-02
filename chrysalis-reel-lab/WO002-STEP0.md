# WO-002 Step 0 — Lineage reconciliation (match Git to production)

Branch `work/wo002-shader-stack` from `main` c77a24d. Production inspected: https://chrysalis-reel-lab.vercel.app/ (deployment dpl_E22H1pAGYrCU6ZTMkRPgaNu2rKeH per WO-002 audit).
Verified 2027-01-02: local deploy folder byte-identical to live production for all 46 served files; package.json/vercel.json present in bundle, not served (404 expected).
This commit syncs all 44 UTF-8 production files onto the work branch, including observatory.html, observatory-core.js, OBSERVATORY.md, recursive-geometry.html, and the 12 vendor files missing from all Git refs (11 addons + rapier.mjs; licenses in vendor/LICENSES.md, SHA-256 in vendor/CHECKSUMS.sha256).
Draft PR #66 and PR #67 untouched. No merge to main, no production deploy.

## Binary blocker (documented, not hidden)
The GitHub connector snapshot push is UTF-8-only, so the 4 mandala JPGs (already present in PR #66/#67 branches, missing from main) cannot be committed through it. Exact production files:
| Path | Bytes | SHA-1 | SHA-256 |
|---|---|---|---|
| `chrysalis-reel-lab/assets/mandala-hero.jpg` | 76800 | `9a8bfee3c40944750d77fbd23e92a137e47637a0` | `2e9421dc29a4038bd33baad30ddbc3422143c69c66403b2869c1feb54849aaa2` |
| `chrysalis-reel-lab/assets/mandala-crystal.jpg` | 87053 | `3bc2f940b5ffdc4d44c487b0fe5eee050720576b` | `5cfcda42bab0e43113cb2d727265fd3f834cfd5f8d9c106508bc2e7f0cf7779b` |
| `chrysalis-reel-lab/assets/mandala-ember.jpg` | 85389 | `65d9cfbd41f4bce3d7d9085b3a643b306d470b27` | `3d4ca53466b0c69805a8db871b1760306090ac08192fcdaeeddebd0778844ea9` |
| `chrysalis-reel-lab/assets/mandala-lotus.jpg` | 74083 | `52c1e5a6aee6af44a6a56d9ab2090cd650335902` | `7c5bf032000e8b7f25db38f317742cccc584a44f00fa8e7eee1daf9b034fca7d` |
They remain in the local deploy folder and in preview deploys built from it; committing them needs a binary-capable push (owner's git) or merging a branch that already carries them.
