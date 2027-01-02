# Chrysalis Reel Lab

Fourteen original interactive scenes by Jennipher Laura, including Ink Bloom, Solstice Fluid, Observatory, and Recursive Geometry. The hub uses `fluid-dye.js`, an original WebGL2 stable-fluids cursor layer (see `FLUID-DYE.md`).

Every scene shares a control deck (`controls.js`): scene switcher, presets (Calm Bloom, Neon Race, Deep Violet, Hypercolor, Still Mandala), speed / hue race / twist / glow / symmetry sliders, LFO rate + depth, mic or audio-file reactivity (bass→glow, mid→twist, treble→hue; runs locally, nothing uploaded), PNG export, and WebM clip recording. Drag to steer. Reduced-motion respected in shader scenes.

Open `index.html`. No build step, no external assets.

Expert pass: Ribbon Reef, Petal Portals, Orb Fractal and Ink Bloom use documented Snell/Fresnel/thin-film/Cauchy/SDF/curl-noise advection (PHYSICS.md); touch/pointer is a separate channel from audio reactivity. Marble Voyage is a playable game (arrows/WASD, on-screen controls, device tilt, jump, obstacles, tunnels, portals, score).
