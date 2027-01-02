# Scene Spec 12 — Dither Shift (`chrysalis-dither-shift`)

**Shared Systems USED:** `01 Composition Engine` (scene shell, typed inspector, DPR, lifecycle), `05 Glitch & Signal Pack` (`signal.quantize-dither` 4×4 / 8×8 ordered Bayer matrix), `06 Material Morphology` (`mat.textile-risograph` paper-grain & ink-plate print feel). Optional `02 Audio Intelligence` (subtle phase-drift modulation).
**Shared Systems MUST NOT Use:** `04 Three.js/3D Pack`, `03 HDR & Optical Pack` bloom (ordered dither must remain crisp pixel-sharp, never blurred by bloom!), Rapier physics, Reaction-Diffusion, 2D fluid solver.

## 16-Field Scene Brief (Section 11)
1. **Identity & User Promise:** Tactile editorial print study — watch night shift to dawn cell by cell across Jennipher's mandala through a razor-sharp 8×8 ordered Bayer dither and Risograph ink-plate texture.
2. **Current Implementation & Source Lineage:** Production `chrysalis-dither-shift/index.html` (274L, 15,772 B, standalone root folder, WebGL2 + `controls.js`). Byte-identical across Production, `origin/main`, PR #66, and PR #67. **Only scene currently implementing `webglcontextlost`!**
3. **What Already Works (Preserve):** Crisp 8×8 Bayer dither threshold transition (night → dawn), clean `webglcontextlost` / `webglcontextrestored` recovery, distinctive print-craft identity.
4. **Visual Signature & Composition Grammar:** High-craft editorial print on `#050310` ground — crisp pixel-aligned dither cells transitioning across Chrysalis ink palettes (indigo/gold/rose/cream) with Jennipher's mandala artwork visibly resolved through the halftone/Bayer lattice.
5. **Core Rendering Technique:** WebGL2 pixel-exact ordered Bayer dither & multi-plate ink-overprint shader (no bloom, no soft blur that smears pixel-sharp dither cells).
6. **Materials, Geometry, Simulation & Effects:** `signal.quantize-dither` (4×4, 8×8, Blue-Noise option) + `mat.textile-risograph` subtle paper tooth & optional 2-plate ink misregistration.
7. **Audio & Media Opportunities:** Optional audio RMS/low gently advances or breathes the night-to-dawn transition phase.
8. **Primary Creative Tasks:** Scrub night-to-dawn phase manually or animate slowly, switch Bayer cell size (1×/2×/4×) & ink duotone/tritone palette, swap mandala plate, export crisp PNG print.
9. **Essential vs Advanced Controls:** *Essential (48px collapsed drawer):* Dawn Phase scrub, Palette Ink Set, Dither Cell Scale, Play/Pause. *Advanced:* Matrix Type (Bayer 4×4 / 8×8), Risograph Plate Offset, Paper Grain, Mandala Source.
10. **Presets & Meaningful Variation:** 4 print editions (*Night to Dawn*, *Risograph Gold & Plum*, *Cyanotype Study*, *Obsidian Monograph*).
11. **Mobile Behavior & Quality Tiers:** Full-bleed responsive canvas (replacing the cramped `356×446` boxed canvas) or intentional framed print mat with 48px controls (fixing 4 sub-44px controls); lightweight enough to run `high` even on `low` mobile GPUs.
12. **Performance Budget:** `<=8 ms` desktop, `<=12 ms` mobile; single RAF loop; zero blur/FBO bloat.
13. **Accessibility & Recovery:** Preserve `webglcontextlost` recovery; add `visibilitychange` pause; `prefers-reduced-motion` pauses auto-shift so user scrubs manually; high-contrast ink legibility.
14. **Export & Persistence:** Pixel-exact PNG print export (1× or 2×), WebM transition clip, edition preset JSON.
15. **Known Defects & Uncertainty:** Separate root folder (`chrysalis-dither-shift/`) creates relative-path fragility for shared modules; 4 sub-44px controls; no `visibilitychange` pause or `dispose()`; double RAF from `controls.js`.
16. **Acceptance Criteria & Tests:** Crisp zero-blur Bayer cells verified; mandala visibly legible through dither; context-loss recovery preserved; 0 controls `<44px`; relative imports resolved cleanly; rubric `>=14/16`.
