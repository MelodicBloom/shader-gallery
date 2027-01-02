# Scene Spec 07 — Mandala Planet (`mandala-planet`)

**Shared Systems USED:** `01 Composition Engine`, `02 Audio Intelligence` (optional orbital/ring resonance), `03 HDR & Optical Pack` (atmospheric bloom >=0.75, subtle rim dispersion), `06 Material Morphology` (`mat.mineral-agate`, `mat.thin-film-nacre`). Optional future upgrade to `04 Three.js/3D Pack` if interactive camera/mesh rings are desired; keep WebGL2 raymarched SDF by default for lightweight mobile load.
**Shared Systems MUST NOT Use:** `05 Glitch & Signal Pack`, Rapier physics, 2D fluid solver, Reaction-Diffusion.

## 16-Field Scene Brief (Section 11)
1. **Identity & User Promise:** Luminous orbital world — a raymarched planetary sphere with Jennipher's hero mandala mapped as sculpted continents, encircled by scalloped petal-lace rings and 6 orbiting moons.
2. **Current Implementation & Source Lineage:** Production `chrysalis-reel-lab/mandala-planet.html` (11L stub → `scenes.js` mode 2, WebGL2 SDF raymarcher + `controls.js`). PR #67 (`60e2aa1`) regraded via `scenes.js` and scored well visually.
3. **What Already Works (Preserve):** `assets/mandala-hero.jpg` cleanly integrated onto planetary continents (`MAND_ON * 0.72`), ivory-gold banded ring disc, rose-gold petal torus, 6 orbiting moons, touch-drag orbit + pinch zoom.
4. **Visual Signature & Composition Grammar:** Deep celestial ground (`#050310`) framing a tactile mineral-and-nacre world with crisp terminator lighting, luminous atmospheric limb scatter, and restrained rose-gold lace rings.
5. **Core Rendering Technique:** WebGL2 SDF sphere-tracing (planet + tilted ring plane + petal torus + 6 moons) outputting linear HDR → `03 HDR & Optical Pack`.
6. **Materials, Geometry, Simulation & Effects:** `mat.mineral-agate` continental relief + specular ocean mask, `mat.thin-film-nacre` petal torus iridescence, Fresnel atmospheric rim glow.
7. **Audio & Media Opportunities:** Low band gently pulses atmospheric limb and ring tilt; mid/high shimmers moon trails; strictly separate from touch orbit.
8. **Primary Creative Tasks:** Orbit & zoom around the planet, adjust ring tilt/symmetry/illumination angle, swap mandala world texture, capture PNG/WebM.
9. **Essential vs Advanced Controls:** *Essential (collapsed 48px drawer):* Planet Mood Preset, Ring Symmetry, Sun Angle, Orbit Speed. *Advanced:* Atmosphere Density, Ocean Roughness, Moon Count, Audio Mod Depth.
10. **Presets & Meaningful Variation:** 4 celestial studies (*Hero Teal & Gold*, *Lunar Nacre*, *Ember Eclipse*, *Crystal Orbit*).
11. **Mobile Behavior & Quality Tiers:** Replaces sub-44px `controls.js` toggle with 48px drawer trigger; adaptive DPR `0.75..2.0` (removing hardcoded `1.5×` cap in `scenes.js`); `low` caps raymarch steps at 48, `balanced` 72, `high` 96.
12. **Performance Budget:** `<=16.7 ms` desktop, `<=20 ms` mobile `balanced`; single RAF loop (eliminates `controls.js` double RAF).
13. **Accessibility & Recovery:** `webglcontextlost` recovery, `visibilitychange` pause, keyboard orbit/zoom, `prefers-reduced-motion` slows rotation.
14. **Export & Persistence:** PNG snapshot, WebM orbital loop, preset JSON.
15. **Known Defects & Uncertainty:** Shares `scenes.js` lack of context-loss, tab-pause, and GPU `dispose()`; sub-44px toggle button; double RAF from `controls.js`.
16. **Acceptance Criteria & Tests:** Mandala continents razor-sharp; zero double RAF; context-loss recovers cleanly; 0 controls `<44px`; luminance `18–70/255`, saturation `0.25–0.65`, clipped `<1%`; rubric `>=14/16`.
