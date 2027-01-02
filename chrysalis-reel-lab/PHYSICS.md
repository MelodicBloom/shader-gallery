# Chrysalis Reel Lab — expert scenes (Ribbon Reef, Petal Portals, Orb Fractal, Ink Bloom)

Original shaders by Jennipher Laura / MelodicBloom. SDR web; no HDR claim.
`controls.js` interface unchanged: scenes read `window.__lab`
(`effSpeed/effHue/effTwist/effGlow/symmetry/bass/mid/treble`).

## Two separate channels

- **Audio (AV wiring):** `bass/mid/treble` arrive only via `window.__lab` from
  `controls.js` (mic/file analysis). Scenes never write them.
- **Touch/pointer (scene-local):** position, spring velocity, pressure
  (`PointerEvent.pressure`, 0.55 fallback), tap ripples (two slots), and
  two-pointer pinch (persists; double-tap resets; wheel = desktop pinch).
  State is exposed as `window.__touch` and mirrored in `window.__state.touch`.
  Touch terms and audio terms are always separate summands/factors in shader code.

## Physics / math, with named constants

### Snell refraction (Orb Fractal)
`n1·sin θ1 = n2·sin θ2`. GLSL `refract(I, N, eta)` with `eta = n_incident/n_transmitted`:
entry `eta = N_AIR/n`, chord through the sphere, exit `eta = n/N_AIR`.
When `refract` returns the zero vector (total internal reflection, `sin²θt ≥ 1`)
the ray falls back to `reflect`.

### Cauchy dispersion (Orb Fractal)
`n(λ) = CAUCHY_A + CAUCHY_B/λ²`, λ in µm, `CAUCHY_A = 1.5046`,
`CAUCHY_B = 0.00420 µm²` (BK7-like crown glass), `N_AIR = 1.0003`.
Rays are traced at λ = 650/550/450 nm; the physical Δn ≈ 0.011 is widened by a
named artistic factor `dispExagg = 6·(1 + 1.2·treble + 0.7·pressure·touch)` —
audio and touch scale it as separate terms. Absorption along the chord is
Beer–Lambert: `I = I0·exp(−σ·chord)`, σ per channel from the orb tint.

### Fresnel reflectance
- Orb glass: full dielectric Fresnel, unpolarised `F = (Rs + Rp)/2`,
  `Rs = ((n1·cosθi − n2·cosθt)/(n1·cosθi + n2·cosθt))²`,
  `Rp = ((n1·cosθt − n2·cosθi)/(n1·cosθt + n2·cosθi))²`, `cosθt` from Snell,
  `F = 1` under TIR. Evaluated at 550 nm.
- Petal/Ribbon surfaces: Schlick approximation `F = F0 + (1−F0)(1−cosθ)^5`,
  `F0 = ((n1−n2)/(n1+n2))² ≈ 0.04–0.045`, inside a GGX specular lobe
  (`D·G·F/(4·NoV·NoL)`, roughness-driven).

### Thin-film interference (all three + bubbles)
Phase `δ = (2π/λ)·2·n_film·d·cosθt + π` (one π phase flip at the first surface),
`cosθt` from Snell into the film. `N_FILM = 1.40` (scenes.js) / `1.46` (orb coat),
one thickness unit `FILM_D_UNIT_UM = 0.18 µm`, evaluated at 650/550/450 nm.

### SDF raymarching / sphere tracing (Petal Portals)
The gate field `d(p)` is a signed-distance estimate, so stepping `s += d(p)`
never overshoots the surface (under-stepped ×0.72 because the petal-wave
modulation is not exactly 1-Lipschitz). Soft shadows use the penumbra bound
`min over steps of k·h/s` (`h` = SDF clearance at distance `s` along the light
ray); ambient occlusion samples `d(p + n·h)` at five heights. Volumetric
in-scatter accumulates along the march with per-channel transmittance
`T *= exp(−density·σ)`, σ = (0.030, 0.022, 0.014) (violet absorbed last).

### Volumetric shafts (Ribbon Reef)
Ray-marched density with forward-scatter phase `0.35 + 0.65·max(r̂d·ŝun,0)²`,
caustic-modulated density, and wavelength-dependent transmittance
`exp(−density·(0.16, 0.10, 0.06))` — red is absorbed fastest underwater.
Kelp blades add subsurface-scattering translucency (backlit, peaks edge-on),
thin-film edges, dappled self-shadow, root AO, and chromatic caustics
(three offset taps).

### Ink advection (Ink Bloom, mode 3)
Navier–Stokes-ish, incompressible by construction: velocity is the curl of a
scalar potential, `v = ∇×ψ = (∂ψ/∂y, −∂ψ/∂x)` with `ψ = fbm`, so `∇·v = 0`.
Semi-Lagrangian advection samples ink at the backtraced position `q = x − v·dt`
(two iterations, unconditionally stable). The pointer adds a vortex of
circulation Γ (from touch velocity/pressure) plus a subtle magnet glow —
light only, no dark body. Ink, bubbles and mandala remain.

### Spring–mass pointer
The follower integrates `m·x″ = k·(target − x) − c·x′` with
`SPRING_M = 1`, `SPRING_K = 90`, `SPRING_C = 15`
(damping ratio ζ = c/(2√(km)) ≈ 0.79 — slight overshoot, no ringing),
semi-implicit Euler substepped at ≤ 8 ms. The shader velocity channel
`PVEL` is the spring velocity in screens/sec, clamped to ±1.6.

## Files

- `scenes.js` — modes 0 Petal Portals, 1 Ribbon Reef, 2 Mandala Planet (unchanged
  shading), 3 Ink Bloom.
- `orb-fractal.html` — Orb Fractal (self-contained shader + touch system).
- `ribbon-reef.html`, `petal-portals.html` — QA/entry pages (mode set + scripts).
- `ink-bloom-qa.html` — QA entry page for mode 3 (parent owns the real page/filename).
- `controls.js` — shared deck; switcher label "Ink Bloom" (URL filename unchanged
  pending parent rename).

## Shader Stack modifiers (25 layers)

Each modifier is a normalized 0–1 uniform with `mix(original, modified, amt)`
bypass at zero; presets/random/clear drive the same sliders. Touch
(position/velocity/pressure) is a separate channel from audio reactivity
(bass/beat touch glow/pulse only).

- **Clockwork iris** — 7 concentric rings, alternating angular velocity
  ωᵢ=(−1)ⁱ(ω₀+i·Δω), bevel shading from ring-boundary distance.
- **Isometric extrusion** — 30° isometric lattice; tile height = luminance at
  tile centre, uv sheared by −h, bevel from tile-edge distance.
- **Louvre blinds** — slat tilt θ(t), uv.y sheared by tan θ × slat phase,
  cos-profile shading.
- **Voronoi fracture** — F1/F2 cellular noise; shards drift on hash vectors,
  crack glow ∝ 1/(F2−F1).
- **Slit-scan** — column at pointer x frozen, neighbours stretched by
  exp(−|x−x₀|/λ) falloff.
- **Polar tunnel** — log-polar map u=θ/2π, v=−log r (zoom = translation),
  seam feathered at θ=±π.
- **Sine ripple** — harmonic displacement + pointer ring wave
  sin(kr−ωt)·e^(−r/λ).
- **Pixel sort** — luminance-threshold melt with column-hash streak lengths.
- **HDR packs** — ACES Narkowicz fit, AgX log-sigmoid approximation, Uchimura GT
  curve, Khronos Neutral shoulder, Reinhard; EV exposure `exp2((e-.5)*2.4)`.
  Operators follow the public tone-mapping literature collected by
  dmnsgn/shaders-tone-map (MIT); implementations here are original GLSL.
- **Grade looks** — Figma/Canva-style clarity (unsharp mask), vibrance
  (saturation-aware), temperature white balance, shadow-biased film grain,
  vignette, gradient-map, posterize, pixelate, tilt-shift, swirl, bulge/pinch
  and ink wash, recreated as original GLSL (no proprietary filter code).
- **Libraries** — GSAP (vendored) tweens preset morphs; Tone.js (vendored)
  plays pentatonic touch tones. Reference catalogues: pixijs/filters (MIT),
  evanw/glfx.js (MIT) — filter taxonomy only, no code copied.

- **Thermal erosion** — drip velocity ∝ luminance heat × column noise.
- **Curl smoke** — divergence-free advection v=(∂ψ/∂y,−∂ψ/∂x), ψ=fbm;
  pointer stir injects velocity.
- **Caustics** — iterative light-web refraction pattern, luminance-weighted.
- **Anamorphic flare** — horizontal bright-pass streak convolution,
  1/(1+|x|) falloff.
- **Sobel edge** — 3×3 gradient magnitude → neon contour.
- **Bayer duotone** — 4×4 ordered-dither threshold, two-ink mapping.
- **Chromatic feedback** — previous frame (ping-pong FBO) resampled at
  scale .98, rotation .02 rad, per-channel radial offsets, decay .95.
