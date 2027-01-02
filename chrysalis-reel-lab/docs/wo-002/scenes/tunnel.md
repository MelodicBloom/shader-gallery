# Scene Spec 02 — Fractal Tunnel (`tunnel`)

**Shared Systems USED:** `01 Composition Engine` (scene shell, typed inspector, DPR, lifecycle), `02 Audio Intelligence` (long-form streaming transport + tap BPM + modulation), `03 HDR & Optical Pack` (ACES/AgX tone map, bloom >=0.70, chromatic dispersion).
**Shared Systems MUST NOT Use:** `04 Three.js/3D Pack`, Rapier physics, Reaction-Diffusion, heavy layer-stack IDE chrome (keep focused performance/reel studio UX).

## 16-Field Scene Brief (Section 11)
1. **Identity & User Promise:** Hypnotic 12-fold kaleidoscope dive with audio-synced hue racing, seamless loop math, and deterministic 60fps 1080p/4K reel export.
2. **Current Implementation & Source Lineage:** Production `chrysalis-reel-lab/tunnel.html` (1,290L, 74,174 B, SHA-1 `6487e04`, standalone WebGL2). Differs from `origin/main` (`12e74d4`, 8,871 B); PR #67 (`3c5e6dc`) updated deck styling.
3. **What Already Works (Preserve):** Exact `computeLoop(durationSec)` spatial-period quantizer, 9:16 / 16:9 / Full framing, deterministic offline 60fps MP4 exporter, Tap-BPM, Web MIDI learn, gyro tilt steer, parameter lock-from-dice, URL preset share.
4. **Visual Signature & Composition Grammar:** Deep radial vortex grounded in `#050310` with luminous gold/violet/teal rings and Jennipher's mandala artwork woven into the tunnel walls/aperture (not an opaque sticker).
5. **Core Rendering Technique:** Single-pass WebGL2 raymarched/analytic polar-kaleidoscope shader feeding linear `RGBA16F` → `03 HDR & Optical Pack`.
6. **Materials, Geometry, Simulation & Effects:** Analytic iridescent tunnel folds, thin-film ring sheen, controlled bloom (threshold `>=0.75`), optional subtle radial dispersion on audio onset.
7. **Audio & Media Opportunities:** **Primary fix target for DEF-02:** Decouple live track playback (unlimited streaming via System 02 `HTMLAudioElement`) from reel-capture duration (`8s/15s/30s`). Retain bounded `OfflineAudioContext` strictly for offline MP4 export `<=60s`.
8. **Primary Creative Tasks:** Fly & steer the kaleidoscope via touch/tilt/auto-pilot, play full-length music tracks with live stem/band reactivity, lock favorite params while rolling Dice, export seamless 8s/15s/30s vertical reels.
9. **Essential vs Advanced Controls:** *Essential (44px+ compact bar):* Play/Pause, Audio Transport (Track/Mic + scrub), Auto-Pilot, Symmetry Fold, Speed, Dice, Capture Drawer. *Advanced:* Loop Quantize Export (`9:16/16:9`, `8s/15s/30s`, `1080p/4K`, HQ MP4), MIDI Learn, Tap BPM, Modulation depths, Param Locks.
10. **Presets & Meaningful Variation:** 5 curated tunnel moods (*Cathedral Gold*, *Obsidian Abyss*, *Lotus Aperture*, *Bio-Electric*, *Slow Meditative*).
11. **Mobile Behavior & Quality Tiers:** Replaces **45 visible sub-44px controls** with collapsed bottom pill + tabbed drawer (`<=25%` screen); adaptive DPR `0.75..2.0` (fixes hardcoded `1.25×` DPR).
12. **Performance Budget:** `<=16.7 ms` desktop, `<=20 ms` mobile `balanced`; 0 GPU work when hidden.
13. **Accessibility & Recovery:** Fix missing 404 resource; add `webglcontextlost` recovery; label `∞` and `🎲` with accessible text; `prefers-reduced-motion` halves dive speed & disables strobe.
14. **Export & Persistence:** Seamless 8s/15s/30s WebM & offline 60fps MP4, PNG snapshot, URL preset share.
15. **Known Defects & Uncertainty:** DEF-02 (8s default audio truncation + `decodeAudioData` OOM), 45/45 sub-44px controls, 1 console 404, no context-loss/tab-pause, hardcoded 1.25× DPR.
16. **Acceptance Criteria & Tests:** 60-minute audio file plays past 8s and seeks smoothly without OOM; 8s/15s/30s offline MP4 loop still closes seamlessly; 0 console/404 errors; 0 controls `<44px` on `390×844`; rubric `>=14/16`.
