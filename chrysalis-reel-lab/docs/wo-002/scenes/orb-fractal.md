# Scene Spec 05 — Orb Fractal (`orb-fractal`)

**Shared Systems USED:** `01 Composition Engine`, `02 Audio Intelligence` (optional ring-resonance modulation + Tone.js tap chime), `03 HDR & Optical Pack` (calibrated IBL exposure + half-res bloom >=0.78), `04 Three.js/3D Pack` (via `chrysalis-spatial-engine` adapter), `06 Material Morphology` (`mat.liquid-glass`, `mat.thin-film-nacre`).
**Shared Systems MUST NOT Use:** `05 Glitch & Signal Pack`, Rapier physics, Reaction-Diffusion, 2D fluid solver.

## 16-Field Scene Brief (Section 11)
1. **Identity & User Promise:** Tactile 3D cluster of refractive glass & iridescent nacre orbs housing Jennipher's mandala inside the glass — tap orbs to ring pentatonic harmonic chimes and paint light across the cluster.
2. **Current Implementation & Source Lineage:** Production `chrysalis-reel-lab/orb-fractal.html` (169L, 14,052 B, `three-lab.js` + Three.js r188 + GSAP 3.13.0 + Tone.js 15.1.22 + `controls.js`). PR #67 (`763e9a3`) made it the visual standout (mandala clearly readable inside glass). Missing `vendor/addons/*` in Git (DEF-01).
3. **What Already Works (Preserve):** Mandala visibly refracted inside the glass cluster (PR #67 standout), tap-to-ring elastic GSAP spring + pentatonic Tone.js chimes, adaptive DPR in `three-lab.js`, half-res bloom threshold `0.78`.
4. **Visual Signature & Composition Grammar:** Floating glass/crystal spheres suspended in deep `#050310` void with crisp specular highlights, subtle Cauchy dispersion, thin-film iridescence, and glowing mandala core.
5. **Core Rendering Technique:** Three.js r188 physical transmission + iridescence + PMREM `RoomEnvironment` IBL via System 04 (`chrysalis-spatial-engine` v0.1 instanced/parametric spheres + lighting rig).
6. **Materials, Geometry, Simulation & Effects:** `MeshPhysicalMaterial` (`physically-based` transmission, IOR, thickness, iridescence, clearcoat) + spring oscillation physics.
7. **Audio & Media Opportunities:** Interactive tap-to-ring Tone.js chimes + System 02 audio modulation (low band pulses cluster breathing, onset rings orbital harmonics).
8. **Primary Creative Tasks:** Orbit/inspect the glass cluster, tap orbs to play & paint light ripples, tune glass IOR/dispersion/iridescence, swap mandala core texture, export PNG/WebM.
9. **Essential vs Advanced Controls:** *Essential (44px+ collapsed drawer):* Glass Material (Crystal / Opal / Smoked / Gold), Mandala Core, Sound On/Off, Cluster Formation. *Advanced:* IOR, Iridescence Thickness, Dispersion, Orbit Speed, Audio Mod Depth.
10. **Presets & Meaningful Variation:** 4 optical studies (*Crystal Mandala*, *Abalone Pearl*, *Smoked Obsidian*, *Solar Prism*).
11. **Mobile Behavior & Quality Tiers:** Single 48px drawer button; `low` reduces transmission render target to 0.5× and caps orb count; `balanced` full cluster at `1.5×` DPR; `high` `2.0×` DPR.
12. **Performance Budget:** `<=16.7 ms` desktop, `<=22 ms` mobile `balanced` (transmission pass bounded); full GPU `dispose()` on unmount.
13. **Accessibility & Recovery:** Keyboard orb focus/ring trigger, `webglcontextlost` recovery, `visibilitychange` pause, `prefers-reduced-motion` disables idle orbit/bounce.
14. **Export & Persistence:** PNG snapshot, WebM loop, optical preset JSON.
15. **Known Defects & Uncertainty:** DEF-01 (`vendor/addons/*` missing in Git); no `webglcontextlost` or `visibilitychange` or `dispose()`; 2 sub-44px controls on mobile.
16. **Acceptance Criteria & Tests:** Zero vendor 404s from Git build; mandala visibly sharp inside glass; tap rings chime + elastic spring; zero Three.js memory leak over 10 mount/unmount cycles; rubric `>=14/16`.
