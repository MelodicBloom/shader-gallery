# Scene Spec 11 — Nebula Zoom (`nebula-zoom`)

**Shared Systems USED:** `01 Composition Engine`, `02 Audio Intelligence` (optional dive-speed & nebula bloom modulation), `03 HDR & Optical Pack` (ACES/AgX tone map, bloom >=0.75, subtle radial dispersion), `06 Material Morphology` (`mat.thin-film-nacre` volumetric gas shimmer).
**Shared Systems MUST NOT Use:** `04 Three.js/3D Pack`, `05 Glitch & Signal Pack`, Rapier physics, Reaction-Diffusion, 2D fluid solver.

## 16-Field Scene Brief (Section 11)
1. **Identity & User Promise:** Endless log-polar recursive dive through layered, blooming mandala nebulae — drag to steer through cosmic filaments and pinch to accelerate the dive.
2. **Current Implementation & Source Lineage:** Production `chrysalis-reel-lab/nebula-zoom.html` (144L, 10,105 B, WebGL2 + `controls.js`). PR #67 (`b199249`) updated deck styling. Already renders at full `780×1688` mobile backing store.
3. **What Already Works (Preserve):** Smooth continuous log-polar zoom math, mandala texture integration, intuitive drag-to-steer + pinch-to-dive gestures, full `2.0×` DPR backing store.
4. **Visual Signature & Composition Grammar:** Deep cosmic void (`#050310`) with sharp, layered translucent mandala filigree receding into luminous violet/teal/gold dust without muddy over-accumulation or washed-out center blowouts.
5. **Core Rendering Technique:** WebGL2 multi-octave log-polar coordinate fold + analytic parallax layer sampling feeding linear `RGBA16F` → `03 HDR & Optical Pack`.
6. **Materials, Geometry, Simulation & Effects:** Layered translucent mandala veil blending, thin-film spectral filament accents, controlled thresholded bloom (`>=0.75`).
7. **Audio & Media Opportunities:** Low band modulates dive velocity; mid/high illuminates nebula filament dust layers; onset triggers gentle depth-pulse.
8. **Primary Creative Tasks:** Steer endless dive, control zoom speed & spiral twist, switch mandala nebula source & palette mood, export PNG/WebM.
9. **Essential vs Advanced Controls:** *Essential (48px collapsed drawer):* Nebula Mood, Dive Speed, Spiral Twist, Mandala Source. *Advanced:* Layer Depth Count, Filament Contrast, Bloom Threshold, Audio Dive Depth.
10. **Presets & Meaningful Variation:** 4 cosmic studies (*Violet Chrysalis*, *Golden Spiral*, *Teal Deep-Field*, *Rose Supernova*).
11. **Mobile Behavior & Quality Tiers:** Single 48px drawer trigger (fixes 2 sub-44px controls); adaptive DPR `0.75..2.0`; `low` 4 parallax layers, `balanced` 6, `high` 8.
12. **Performance Budget:** `<=16.7 ms` desktop, `<=20 ms` mobile `balanced`; single RAF loop.
13. **Accessibility & Recovery:** `webglcontextlost`, `visibilitychange` pause, `prefers-reduced-motion` slows dive speed to gentle drift (0.15×) to prevent vestibular discomfort.
14. **Export & Persistence:** PNG snapshot, seamless WebM dive clip, preset JSON.
15. **Known Defects & Uncertainty:** No context-loss, tab-pause, or `dispose()`; double RAF from `controls.js`; 2 sub-44px controls on mobile.
16. **Acceptance Criteria & Tests:** Seamless infinite zoom with zero tiling seam or center blowout; `prefers-reduced-motion` verified; 0 controls `<44px`; luminance `18–70/255`, clipped `<1%`; rubric `>=14/16`.
