# Phase 1(g) — Preserve List (Working Capabilities That Must Not Regress)

**Epistemic status:** `observed` in Production (`dpl_E22H1pAGYrCU6ZTMkRPgaNu2rKeH`) and `origin/main` (`c77a24d`).
Per Operating Rule 1 (**Preserve before replacing**), every item below is working today and must be carried forward or upgraded without regression:

1. **Jennipher's Mandala Artwork as Visible Material Source:**
   - All four mandala assets (`assets/mandala-hero.jpg`, `mandala-crystal.jpg`, `mandala-ember.jpg`, `mandala-lotus.jpg`) load cleanly with zero 404s in Production and are integrated into scenes (`scenes.js` `mandDisc`/`mandTex`, `three-lab.js` `mandalaDiscTexture`/`mandalaArtTexture`, `shader-stack.html`, `solstice-fluid.html`, `creature-stage.html`, `nebula-zoom.html`, `orb-fractal.html`, `marble-voyage.html`).
2. **Chrysalis Shared Palette & Aesthetic Restraint:**
   - Ground `#050310`, ink `#f4eefc`, gold `#e8c87a`, violet `#7c3aed`, teal `#22d3ee`, rose `#e879c6`. Low-`PALMIX` tinting in `shader-stack.html` so artwork colors lead rather than getting washed out.
3. **`observatory-core.js` Schema & Validation Seed:**
   - Typed `PARAM_DEFS` (`min`, `max`, `def`, `unit`, `label`), `validateParam`, `defaultParams`, `validateGraph`, and attack/release envelope follower (`feed(bands, dt)`). Preserve and promote into System 01 & System 02.
4. **`three-lab.js` Shared Three.js r188 Stage:**
   - `RoomEnvironment` PMREM IBL, ACES Filmic tone mapping, half-res `UnrealBloomPass` (threshold `0.78 >= 0.70`), hysteresis-based adaptive DPR (`0.75..2.0`), `Spring` physics helper, and `mandalaDiscTexture`/`mandalaArtTexture`.
5. **`tunnel.html` Deterministic Offline 60fps MP4 & Seamless Loop Quantizer:**
   - `computeLoop(durationSec)` exact spatial-period quantization, aspect framing (`9:16` / `16:9` / `Full`), 1080p/4K toggle, tap-tempo BPM, Web MIDI support, and URL preset sharing (`copyPresetURL`). *(Keep these while decoupling live audio playback from the 8s/15s/30s export duration!)*
6. **`shader-stack.html` Rich Modifier Vocabulary & HDR Operators:**
   - 5 HDR tone-mapping operators (ACES Filmic, AgX Punchy, Uchimura, Reinhard, Neutral), image/video/text/mandala source switching, touch-separate-from-AV channel discipline, URL stack sharing, and PNG/WebM export.
7. **`chrysalis-dither-shift/index.html` WebGL Context-Loss Recovery:**
   - The only scene currently implementing `webglcontextlost` / `webglcontextrestored` cleanly; preserve its night-to-dawn 8×8 ordered Bayer dither aesthetic and recovery pattern.
8. **`solstice-fluid.html` Background-Tab Pause & 6-Material Paintable Concept:**
   - `visibilitychange` pause discipline and distinct material surface targets (glass bubbles, glossy vortex, caustic grid).
9. **`marble-voyage.html` Rapier3D Physics + Tilt/Keyboard Gameplay & Tone.js Sound Mapping:**
   - Real Rapier3D rigid-body simulation, jump/bumper/portal/gem loop, and pentatonic Tone.js feedback (preserve mechanics while upgrading visuals from grey track / candy bumpers to physically plausible materials).
10. **`orb-fractal.html` Glass Mandala Medallion & Tap-to-Ring Interaction:**
    - Physical transmission/dispersion/iridescence orb cluster with mandala visible inside glass and GSAP elastic spring response.
11. **`vercel.json` Security/Permissions Headers & Clean URLs:**
    - `cleanUrls: true` and `Permissions-Policy: microphone=(self), gyroscope=(self), accelerometer=(self), display-capture=(self)` — must be committed to Git so Git deploys preserve mic, tilt, and system-audio capture.
12. **Channel Separation Principle (`scenes.js` L9, `shader-stack.html` L317):**
    - Touch/pointer position, velocity, and pressure remain strictly separate from audio band channels so gestures never fight audio modulation.
