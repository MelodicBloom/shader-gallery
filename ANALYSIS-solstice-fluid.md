# Instagram post DhOc6V9GKaX — analysis + adaptation

Source: https://www.instagram.com/p/DhOc6V9GKaX/?img_index=3
Creator: Jade Cicada (@jadecicada), coauthor L A I A (@l_a_i_a__), Red Rocks, posted Dec 21, 2026 (winter solstice). Carousel, 3 video slides, 4,306 likes / 161 comments at read time Dec 31, 2026.

## All slides (stored media understanding)
1. Iridescent fluid on black: swirling/expanding neon blue, magenta, purple, cyan; rainbow refraction, translucent bubble spheres.
2. Glossy metallic purple/blue tubes with green-yellow highlights undulating toward center: tunnel/vortex, multiplying forms, occasional kaleidoscope symmetry.
3. **Linked slide (img_index=3):** deep blue/vibrant purple liquid morphing between wavy lines, rippling grids, bubble textures, smooth undulating glossy surfaces.

Pattern: black ground, blue-violet iridescence, continuous non-narrative loop, liquid/tube/glass material as the whole subject — VJ visualizer language, no text/people/objects. Caption frames it as solstice gift + full Red Rocks set on YouTube/SoundCloud (summary, not reproduced).

## Adaptation: Chrysalis Solstice Fluid (original)
Single WebGL fragment shader, three switchable scenes matching the carousel structure, defaulting to Liquid grid (linked slide):
- Bubbles: domain-warped fbm + three scales of drifting bubble cells, iridescent palette.
- Vortex: polar twist tubes + rings flowing to center, green gloss highlights.
- Liquid grid: warped grid lines over fbm waves + bubble cells, deep blue/purple with cyan line glow.
Controls: scene buttons, swipe/arrow keys, drag to stir (smoothed pointer), Flow / Hue race / Warp sliders, reduced-motion still frame, DPR capped 1.75.
No source assets, audio, text, or footage copied; technique/palette family only.
