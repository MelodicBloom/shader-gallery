# Scene Spec 08 — Petal Portals (`petal-portals`)

**Shared Systems USED:** `01 Composition Engine`, `02 Audio Intelligence` (optional gate-pulse & flight-speed modulation), `03 HDR & Optical Pack` (smoked-glass refraction, bloom >=0.75), `06 Material Morphology` (`mat.liquid-glass`, `mat.thin-film-nacre`).
**Shared Systems MUST NOT Use:** `04 Three.js/3D Pack`, `05 Glitch & Signal Pack`, Rapier physics, Reaction-Diffusion, 2D fluid solver.

## 16-Field Scene Brief (Section 11)
1. **Identity & User Promise:** Forward architectural flight through alternating scalloped-petal and hexagonal smoked-glass portals toward a crisp lotus mandala vanishing point.
2. **Current Implementation & Source Lineage:** Production `chrysalis-reel-lab/petal-portals.html` (11L stub → `scenes.js` mode 0, WebGL2 SDF raymarcher + `controls.js`).
3. **What Already Works (Preserve):** `assets/mandala-lotus.jpg` crisp at the vanishing point (`mandDisc`), smooth scalloped petal rings alternating with hex gates (no harsh spikes), smoked-glass depth fog, touch-steer parallax + tap ripple.
4. **Visual Signature & Composition Grammar:** Architectural depth corridor on `#050310` ground with translucent smoked-glass and gold-rimmed petal portals framing the central lotus medallion.
5. **Core Rendering Technique:** WebGL2 SDF tunnel/gate raymarcher with depth-attenuated Beer–Lambert fog feeding `03 HDR & Optical Pack`.
6. **Materials, Geometry, Simulation & Effects:** `mat.liquid-glass` smoked portal rings, thin-film edge sheen, subtle sparse dust particles.
7. **Audio & Media Opportunities:** Low band gently widens portal aperture breathing; onset sends a light wave forward through sequential gates.
8. **Primary Creative Tasks:** Steer flight path by touch/drag, tune petal symmetry & gate spacing, choose glass tint/mood, capture vertical reel or PNG.
9. **Essential vs Advanced Controls:** *Essential (48px collapsed drawer):* Portal Mood, Symmetry Fold, Flight Speed, Lotus Aperture Size. *Advanced:* Gate Spacing, Glass Opacity, Fog Depth, Audio Pulse Depth.
10. **Presets & Meaningful Variation:** 4 portal architectures (*Smoked Lotus*, *Cathedral Hex*, *Nacre Corridor*, *Midnight Gold*).
11. **Mobile Behavior & Quality Tiers:** 48px collapsed drawer button; adaptive DPR `0.75..2.0`; `low` 44 raymarch steps, `balanced` 64, `high` 88.
12. **Performance Budget:** `<=16.7 ms` desktop, `<=20 ms` mobile `balanced`; single RAF loop.
13. **Accessibility & Recovery:** `webglcontextlost`, `visibilitychange` pause, `prefers-reduced-motion` slows forward flight by 75% to prevent motion discomfort.
14. **Export & Persistence:** PNG snapshot, WebM clip, preset JSON.
15. **Known Defects & Uncertainty:** Inherits `scenes.js` missing context-loss, tab-pause, `dispose()`, double RAF, and sub-44px toggle.
16. **Acceptance Criteria & Tests:** Lotus vanishing point sharp & centered; smooth smoked-glass shading; `prefers-reduced-motion` verified; 0 controls `<44px`; rubric `>=14/16`.
