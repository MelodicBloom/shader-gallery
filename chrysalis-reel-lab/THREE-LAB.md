# Chrysalis Three Lab — Marble Voyage + Orb Fractal (Three.js refit)

Original scenes/code by Jennipher Laura / MelodicBloom. SDR web; no HDR claim.
Touch/keys/tilt are scene-local; `window.__lab` audio (controls.js) only
modulates glow/bloom/pulse — the two channels never write each other.

## Libraries researched + incorporated (pinned CDN; vendored locally for QA)

| Library | Version | Licence | Used for |
|---|---|---|---|
| three.js | r188 (0.188.0, Dec 21 2026) | MIT | WebGLRenderer, physical materials (transmission/IOR/dispersion/iridescence), PMREM RoomEnvironment IBL, shadows, ACES tone mapping |
| three addons | r188 | MIT | EffectComposer + UnrealBloom + custom grade ShaderPass + OutputPass |
| Rapier (`@dimforge/rapier3d-compat`) | 0.21.0 | Apache-2.0 (`vendor/LICENSE-rapier.txt`) | Marble rigid bodies, restitution/friction, CCD, raycast grounded probe, 120 Hz substeps |
| GSAP | 3.13.0 | GSAP no-charge licence (free incl. commercial since 3.13) | UI entrances, elastic click pops, message motion |
| Tone.js | 15.1.22 | MIT | Sound-mapped pentatonic tones, reverb + feedback delay, portal sweeps |

Considered, not incorporated: pmndrs/postprocessing 6.39.6 (Zlib) — peer range
lags three r188, so three's own composer is the safer pin; React Three Fiber /
drei (MIT) — React-only, this lab is vanilla modules; Theatre.js (Apache core /
AGPL studio) — studio licence + stale npm; Jolt (MIT) / three-mesh-bvh (MIT) —
Rapier covers this course; LYGIA — shader chunks, our grade pass is original.

Production loads pinned jsDelivr builds; identical versions were vendored
locally for headless QA. Rapier compat is 4.2 MB WASM-inlined and only loads
on the Marble page.

## Marble Voyage 3D
Rapier dynamic ball (density, damping, CCD), fixed cuboid/cylinder colliders,
restitution bumpers (1.55) with squash, glass tunnel (transmission, dispersion),
portal teleport, spinner impulse, spikes, checkpoints, 3 lives, combo scoring,
gem pitch climbs with combo, arrows/WASD/pads/tilt, jump with coyote time +
input buffer, spring camera (k=26, c=9.5), raycast-clickable gems/bumpers/
portals, cursor ring, particle bursts, adaptive DPR, bloom + chromatic grade.

## Orb Fractal 3D
28 MeshPhysicalMaterial orbs: transmission .96, IOR 1.52, thickness, dispersion
slider, iridescence thin-film, clearcoat, attenuation (Beer–Lambert-style
absorption), golden-angle cluster, spring-home impulses (k=42, c=6.5) on tap,
paint palette recolours colour/attenuation/emissive, pitch ∝ 1/radius,
orbit/pinch/wheel dolly with spring camera, mandala backdrop/floor painted by
dihedral-symmetry canvas stamps, ribbon tubes, dust, bloom + grade.

## Math underneath
Spring–mass–damper `m x'' = k(target−x) − c x'` (semi-implicit Euler, ≤8 ms
substeps); Snell/Fresnel/thin-film inside the physical material; chromatic
aberration ∝ r²; hue rotation about the grey axis; pentatonic log-frequency
pitch mapping; adaptive DPR from frame-time EMA.
