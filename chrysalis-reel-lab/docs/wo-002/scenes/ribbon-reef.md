# Scene Spec 09 — Ribbon Reef (`ribbon-reef`)

**Shared Systems USED:** `01 Composition Engine`, `02 Audio Intelligence` (optional current sway & bioluminescent shimmer), `03 HDR & Optical Pack` (water-surface caustics, restrained bloom >=0.75), `06 Material Morphology` (`mat.organic-membrane`, `mat.thin-film-nacre`).
**Shared Systems MUST NOT Use:** `04 Three.js/3D Pack`, `05 Glitch & Signal Pack`, Rapier physics, Reaction-Diffusion, 2D fluid solver.

## 16-Field Scene Brief (Section 11)
1. **Identity & User Promise:** Luminous abyssal reef — translucent silk-kelp ribbons swaying over a dark crystal-mandala seabed dappled with gold-teal caustics.
2. **Current Implementation & Source Lineage:** Production `chrysalis-reel-lab/ribbon-reef.html` (11L stub → `scenes.js` mode 1, WebGL2 SDF raymarcher + `controls.js`).
3. **What Already Works (Preserve):** `assets/mandala-crystal.jpg` woven into the dark reef floor with gold-teal caustics (not washed yellow), translucent silk-kelp ribbon silhouettes, touch current push + tap ripples.
4. **Visual Signature & Composition Grammar:** Deep pelagic indigo (`#050310`) with delicate bioluminescent silk ribbons catching caustic light over the crystal mandala floor.
5. **Core Rendering Technique:** WebGL2 SDF ribbon/seabed raymarcher + analytical caustic projection feeding `03 HDR & Optical Pack`.
6. **Materials, Geometry, Simulation & Effects:** `mat.organic-membrane` subsurface-lit translucent kelp ribbons, `optical.caustics` seabed projection, gentle depth absorption.
7. **Audio & Media Opportunities:** Low band swells ocean current sway; high band shimmers caustic highlights along ribbon edges.
8. **Primary Creative Tasks:** Drag to push ocean currents through the kelp, tune current speed & ribbon translucency, adjust caustic intensity, export PNG/WebM.
9. **Essential vs Advanced Controls:** *Essential (48px collapsed drawer):* Reef Mood, Current Flow, Caustic Brightness, Ribbon Density. *Advanced:* Subsurface Glow, Floor Mandala Mix, Depth Fog, Audio Sway Depth.
10. **Presets & Meaningful Variation:** 4 marine lighting moods (*Abyssal Teal*, *Gold Caustic*, *Bioluminescent Rose*, *Moonlit Kelp*).
11. **Mobile Behavior & Quality Tiers:** 48px drawer trigger; adaptive DPR `0.75..2.0`; `low` 44 raymarch steps, `balanced` 64, `high` 88.
12. **Performance Budget:** `<=16.7 ms` desktop, `<=20 ms` mobile `balanced`; single RAF loop.
13. **Accessibility & Recovery:** `webglcontextlost`, `visibilitychange` pause, `prefers-reduced-motion` calms sway amplitude.
14. **Export & Persistence:** PNG snapshot, WebM clip, preset JSON.
15. **Known Defects & Uncertainty:** Inherits `scenes.js` missing context-loss, tab-pause, `dispose()`, double RAF, and sub-44px toggle.
16. **Acceptance Criteria & Tests:** Crystal mandala floor legible under caustics; kelp reads as translucent silk (not flat neon); 0 controls `<44px`; rubric `>=14/16`.
