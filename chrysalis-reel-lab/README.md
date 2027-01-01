# Chrysalis Reel Lab

Seven original interactive scenes by Jennipher Laura: Marble Voyage, Fractal Tunnel, Orb Fractal, Petal Portals, Ribbon Reef, Mandala Planet, Ink Bloom (drag to stir).

Every scene shares a control deck (`controls.js`): scene switcher, presets (Calm Bloom, Neon Race, Deep Violet, Hypercolor, Still Mandala), speed / hue race / twist / glow / symmetry sliders, LFO rate + depth, mic or audio-file reactivity (bass→glow, mid→twist, treble→hue; runs locally, nothing uploaded), PNG export, and WebM clip recording. Drag to steer. Reduced-motion respected in shader scenes.

Open `index.html`. No build step, no external assets.

Expert pass: Ribbon Reef, Petal Portals, Orb Fractal and Ink Bloom use documented Snell/Fresnel/thin-film/Cauchy/SDF/curl-noise advection (PHYSICS.md); touch/pointer is a separate channel from audio reactivity. Marble Voyage is a playable game (arrows/WASD, on-screen controls, device tilt, jump, obstacles, tunnels, portals, score).
