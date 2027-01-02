# Chrysalis art-direction research — forensic findings

Access date: 2027-01-02 (ET). Method: curl for HTML/RSC payloads, headless Python Playwright (google-chrome, SwiftShader) run sequentially at 1440×900 and 390×844, init-script hooks on `HTMLCanvasElement.getContext` and `shaderSource` to capture GLSL, computed-style sweeps for fonts/transitions/custom properties, and scripted pointer paths ("stir") for interaction shots. Screenshots: `/workspace/art-direction-research/shots/`. Raw captures: `raw/` (working files, not deliverables).

Evidence tags: **[src]** read in the component's source as shipped in the page payload · **[glsl]** captured from the live WebGL shader · **[css]** computed style · **[obs]** observed in a screenshot or page text · **[doc]** stated by the site's own description.

Licensing shorthand: **(a)** reusable code under a permissive license · **(b)** measurements/technique only, re-implement originally.

---

## 1. Licensing summary per site

| Site | Where checked | What the terms say | Status for Chrysalis |
|---|---|---|---|
| originkit.dev | https://www.originkit.dev/docs/licensing (updated 19 Aug 2026), /docs/terms, /pricing | Custom license, not OSI. You may use components in personal and commercial projects, modify them, and ship them inside a larger product; no attribution required. You may **not** redistribute components as a component library, UI kit, snippet collection, template, starter kit or marketplace, and "if your customers receive the component rather than the result" you need a partnership. Third-party dependencies keep their own licenses. | **(b)** for all Originkit code. Chrysalis repos are public, so committing Originkit source would be redistribution. The Aura solver is a port of Pavel Dobryakov's WebGL-Fluid-Simulation, whose upstream license should be checked separately before any reuse of *that* upstream; the Originkit wrapper and tuning are Originkit IP. |
| uberdesigner.ai | https://uberdesigner.ai/license (updated 2026-12-24), /terms | Free account: personal, non-commercial use only. Paid: commercial/client work allowed. Never resell, share or redistribute templates, prompts, project or Figma files; never post prompts or files publicly; no competing library; **no AI/ML training or datasets** from templates, previews, demos, images or text. Terms forbid scraping or automated collection beyond their MCP. | **(b)**, and only from public preview pages and descriptions. No template files or prompts were taken. |
| awwwards.com | Footer links "Legal Terms"; listings are editorial | Listings, scores and screenshots are Awwwards/author content. | **(b)** — scores and evaluation weights used as rubric reference only. |
| Award-winning live sites (orchestrated.nl, andreas.vision, pyzhevsky.estate, monkay.co) | Live pages | No permissive license; all rights reserved by default. | **(b)** |
| open-design.ai | GitHub nexu-io/open-design shows "Apache License 2.0" | Apache-2.0 for the repository (attribution + NOTICE if code is reused). | **(a)** for repository code if ever reused with attribution; the site's hero shader was inspected only. |
| meshy.ai | curl 403, Playwright 403 Cloudflare "Verify you are human" | Not accessed. | Unknown. |
| behance.net | Playwright HTTP 400 "This page isn't working", curl 403 | Not accessed. | Unknown. |

---

## 2. Originkit — Aura Cursor (benchmark for dye/stir feel)

URL: https://www.originkit.dev/components/aura-cursor?preset=base · Shots: `shots/originkit-aura.png`, `shots/originkit-aura-stir.png`, `shots/ok-aura-mobile*.png`

### 2.1 Solver constants [src]
| Parameter | Value | Notes |
|---|---|---|
| Solver | WebGL2 stable fluids (Stam), semi-Lagrangian advection | WebGL1 fallback with OES half-float |
| SIM_RESOLUTION | 128 (short side) | velocity, pressure, curl, divergence |
| DYE_RESOLUTION | 1440 (short side) | capped to 256 if no linear filtering of half-float |
| PRESSURE_ITERATIONS | 20 Jacobi | |
| PRESSURE decay | 1/20 = 0.05 per frame | pressure carried over, decayed |
| VELOCITY_DISSIPATION | 2 | decay = 1/(1 + d·dt) |
| densityDissipation (slider "Color Fade") | default 7 → ×0.5 = **3.5** | comment: "1 = dye lingers … 20 = snaps away" |
| curl (slider "Swirl") | default **3** | vorticity confinement strength |
| splatRadius (slider "Size") | default 4 → ÷20 = **0.2**, then radius uniform = splatRadius/100 = **0.002** (gaussian exp(−r²/radius)), ×aspect if landscape | |
| splatForce (slider "Force") | default 6 → ×1000 = **6000** | velocity splat = pointer delta × 6000 |
| dt cap | min(elapsed, 0.016666) s | "a long stall cannot blow up the solver" |
| Canvas DPR | floor(css × devicePixelRatio), no cap | preview canvas 792×600 at DPR 1 |
| Texture format | RGBA16F / RG16F / R16F half-float | |
| COLOR_SPEED | 0.125 palette laps/s | colour walks the palette continuously |
| Palette (base) | #A855F7, #EC4899, #3B82F6 | linear RGB lerp between neighbours, wrapped |
| Dye tint | 0.5 on dark backdrop, 0.85 on light | comment: reference 0.15 "left the trail all but invisible on a dark page" |
| Click splat | random velocity 10·(rand−.5) x, 30·(rand−.5) y; colour ×10 | |
| Display | shading on: normal from dye-length gradient, diffuse = clamp(dot(n,l)+0.7, 0.7, 1.0); alpha = max(r,g,b); blend ONE, ONE_MINUS_SRC_ALPHA | embossed "wet" look |
| Lifecycle | ResizeObserver for resize; IntersectionObserver + visibilitychange pause; context-loss restore | |

### 2.2 Observed behaviour [obs]
- Idle preview shows nothing until the pointer enters; the dye is hidden until first hover.
- After a scripted 60-step figure path the trail is a **thin, translucent, smoky ribbon** with a curled tip and soft edges; hue drifts violet → blue along the stroke; it fades over a few seconds. No opaque slabs, no hard edges. This is the feel Jennipher set as the Ink Bloom / Solstice benchmark.
- At 390×844 the component page stacks the preview above the description; the controls panel moves below.

### 2.3 Control panel UX [css/obs] (`shots/ok-aura-variants.png`)
| Element | Measured |
|---|---|
| Panel width | 292 px at 1440 (20.3% of width), right side |
| Panel rows | label 13 px #f7f7f7 left; control right, 150 px wide column starting x=1268 |
| Slider | 100×36 px track, radius 10 px, bg #070808, filled portion lighter grey with a vertical thumb bar; numeric text field (28×16, 12 px) + 7 px stepper arrows |
| Dropdown / variant / colour-list buttons | 150×36 px, radius 10 px |
| Segmented toggle (Show/Hide) | two 73×32 px segments |
| Colour | 26×26 swatch radius 7 px + hex text input |
| Undo / redo | 28×32 px icon buttons beside the variant picker; "+" create instance 32×32 |
| Switches (Helper Mode, Responsive Editor) | 30×17 px pills |
| Motion tokens | `--motion-duration: 220ms`, `--motion-ease: cubic-bezier(0.16, 1, 0.3, 1)` (easeOutExpo) |
| Most common transitions | 0.22 s cubic-bezier(0.16,1,0.3,1) on colour/bg/transform (34 + 21 elements); 0.15 s cubic-bezier(0.4,0,0.2,1) colour (20); opacity 0.3 s (24) |
| Fonts | Inter (UI) 12/13/14/16 px, letter-spacing −0.015em approx (−0.21 to −0.24 px at 14–16 px); Geist Mono 14 px for code; label in preview Inter Bold 48 px |
| Page ground | body bg rgb(15,15,16), text rgb(247,247,247) |
| API table | Every prop listed with Type, Default, plain-language Description ("How much the fluid swirls…") |
| Grouping | Sections LAYOUT / ANIMATION / COLORS; compound props shown as "50 · 60" (e.g. Ink Flow Field Cursor) |
| Presets | "Variant 1" dropdown + "Create New"; presets are baked prop sets (`__originkitPresetProps`) |
| Disclosure | Fine-tuning moved into "Advanced" groups on some components (iridescent-reverie, iridescent-knot: `MOVED_CONTROLS`) |
| AI edit | Prompt box "Tell AI what you'd like to change…" under the preview |

Control design rules visible in source comments [src]: quality tiers are the component's job, not a control; rates are per second, not per frame; injection is per second so 120 Hz is not denser than 60 Hz; props are read from a live ref so changing a control never rebuilds the GL context; pointer coordinates use offsetWidth, not getBoundingClientRect, to survive canvas zoom.

---

## 3. Originkit — other material and fluid components

### 3.1 Fluid Trail — https://www.originkit.dev/components/fluidtrail [src][obs]
| Item | Value |
|---|---|
| Fixed | SPLAT_FORCE 6000, PRESSURE_ITERATIONS 20, CURL_STRENGTH 30, SIM_RESOLUTION 128, DYE_RESOLUTION 1024 |
| DPR | min(devicePixelRatio, **1.5**) |
| Radius | mouseRadius × 0.005 / 100 (preset mouseRadius 7) |
| Trail Duration | seconds → dyeDiss = 3/dur (≈95% gone after dur); preset 10 s, component default 6.5 s |
| Fade outside | coord −= (uv − 0.5) × 0.6·dt, dye drifts outward as it fades |
| Velocity splat | radial outward push (u_radial = 1) so existing waves collide with the cursor |
| Palette (preset) | #FF0000, #00FF13, #0023FF; intensity 80; fade "inside" |
| Look [obs] | Chain of separated round dye beads in red/green/blue along the path — reads as dots, not a continuous ribbon. Useful as a counter-example: splat spacing vs radius matters. |

### 3.2 Ink Flow Field — https://www.originkit.dev/components/ink-flow-field [src]
| Item | Value |
|---|---|
| SIM_RES / DYE_RES | 128 / 512 ("dye runs finer than velocity because the eye reads the colour boundary, not the flow field") |
| PRESSURE_ITERATIONS / PRESSURE_DECAY | 20 / 0.8 |
| VELOCITY_DISSIPATION | 0.2 (frozen, not a control) |
| CURL_AT_50 | 30; swirl slider default **0** ("at zero the ink spreads softly like smoke") |
| INJECT_RATE | 4.5 dye per second |
| DPR_CAP | 1.5 |
| Background | #07060D; glow #0000008C radial vignette (transparent 35% → glow 100%) |
| Colors | up to 5; default #4E5BF2, #00D3B8, #F25C9B; colour phase += dt·0.25 |
| Dissipation | (max(1, dissipation)/100) × 2.2, default 50 |
| Speed | speed/50, default 99 |
| Cursor | reach 50, force 60; r = 0.008 + (reach/100)·0.16, radius = r²; gain = (force/100)·0.9·(1 + down) |
| Drift (autonomous stirrer) | 21; path x = 0.5 + 0.32·sin(0.55t)·cos(0.17t), y = 0.5 + 0.28·sin(0.43t + 1.7); force = measured delta of that path |
| Seeds | 3 fixed splats [(0.28,0.62,140,60), (0.66,0.38,−120,90), (0.5,0.5,40,−140)] so first frame is not empty and runs are comparable |
| Display | premultiplied, alpha = ink brightness; **soft-knee c/(1 + 0.8c)** instead of clamp — "two overlapping filaments still read as brighter than one, but neither clips to a flat white slab" |
| Walls | free-slip |
| Look [obs] | Dark field with soft coloured smoke blooms; low contrast. |

### 3.3 Inkbleed Cursor — https://www.originkit.dev/components/inkbleed-cursor [src]
DOM chain, not WebGL. Defaults: pixelCount 30, pixelSize 20 px, circle, trailSpacing 2 px, solid.
| Item | Value |
|---|---|
| Spring | k = STIFFNESS·72·(FOLLOW_SPEED/10) = **720 s⁻²**; retain = 1 − DAMPING/20 = 0.5 per 1/60 s; decay = retain^(dt·60) |
| Spacing constraint | if dist > spacing: pull by ((dist − spacing)/dist) · (1 − exp(−dt/0.028)) |
| Taper | opacity = 1 − i/N; scale = 1 − 0.5·i/N |
| Idle fade | activity rises over 0.2 s while moving (move within last 100 ms), falls over 1.5 s with ease cubic-bezier(0.4,0,0.2,1) |
| dt clamp | ≤ 0.05 s |
| Styles | dashed = i mod 5 < 3; wave = perpendicular offset sin(i·0.3)·size·2 |

### 3.4 Nacre Spine — https://www.originkit.dev/components/nacre-spine [src] (Canvas 2D)
| Item | Value |
|---|---|
| Geometry | trefoil-type knot, 221 discs threaded on the strand; depth 7.6; discSize 6.1; thickness 3 |
| Palette (7) | #F4F5F9 → #BCE9E0 → #8CCDF2 → #5B7BF0 → #3A2AE0 → #7A3CF0 → #D6BEF7 (pearl, mint, aqua, royal, indigo, violet, lilac), wrapping |
| Background | #161618 |
| Surface defaults | translucency 5, sheen 5, specular 5, rim 6 (0–10 scale) |
| Camera | CAM_DIST 5.0 (near/far ratio ≈1.5), yaw −18°, tilt 14°, FIT 0.33 |
| Light | key direction (−0.42, 0.72, −0.55) |
| Shading | shade = 0.44 + 0.56·Lambert (two-sided); fres = (1 − facing)³ |
| Iridescence | kk = facing·3.4 + (i/n)·2π + clock·0.15; pastel = (205 + 50 sin kk, 214 + 41 sin(kk+2.1), 242 + 13 sin(kk+4.2)); mix amount = clamp(fres·rimK·0.9, 0, 1) |
| Aerial fade | fog = depth·FOG(0.24) toward background; no contact shadows |
| Glass alpha | clearA = 1 − 0.78·(translucency/10); alpha = clearA + (1 − clearA)·(1 − facing)^1.6 (clear head-on, solid at grazing) |
| Face gradient | 3 stops along light: dark 1 − 0.3·sheenK, mid, highlight mix 0.2 + 0.55·sheenK toward white |
| Specular bloom | radial gradient, white α 0.5·specK → 0, radius max(1.5, 0.62·major), offset 0.42·extent toward light |
| Rim stroke | width clamp(0.055·major + 0.4, 0.5, 2.6) px; α (0.35 + 0.65·fres)·rimK; colour 70% toward white |
| Body | swept hull (Minkowski sum) of the two faces, colour ×(0.82, 0.82, 0.86), α ×0.8; skipped if span < 0.75 px |
| Motion | SPIN_RATE 0.09, MORPH_RATE 0.32, DRIFT_RATE 0.012, hover reach 0.16 |

### 3.5 Caustic Weave — https://www.originkit.dev/components/caustic-weave [src][glsl]
| Item | Value |
|---|---|
| Field | scale 5 (exponential mapping 2.4^((scale−5)/2.5)), angle −45°, folds 14, pinch 2.2, pinchWidth 3, crossFreq 4, crossMix 0.25 |
| Warp | amount 2, scale 2.5, detail 2 folds; each fold feeds the next, amplitude /fi |
| Waist | pinch = 1 + uPinch·exp(−uPinchWidth·q.x²) |
| Band-limit | fade = 1/(1 + fw²·0.35), fw = pixel footprint × |∇phi| |
| Ramp | shaped = t^ramp, ramp 5.5; 8 stops #050126 #12006B #2C00A0 #6A0BB0 #B20A66 #E60C2C #FF5A3C #FFF2F7 |
| Specular | LIGHT_DIR (−0.5503, 0.6003, 0.5803), SPEC_BUMP 1.6, SPEC_SHINE 14, sheen 5.5 |
| Glow | glow 3 × smoothstep(0.72, 1.0, shaped) |
| Ground | bg × (1 − smoothstep(0, 0.35, shaped)) |
| Grain | (hash − 0.5) × grain·0.006, grain 2.5 → **±0.0075** (≈ ±1.9/255) |
| AA | 3 taps across the ramp at ±0.5·fwidth |
| DPR | cap 2; single full-screen triangle |
| Time | second phase accumulator detuned ≈0.86 of the first; rotation/breathe accumulators so speed changes never snap |

### 3.6 Liquid Glass Cube — https://www.originkit.dev/components/liquid-glass-cube [src] (Three.js)
| Item | Value |
|---|---|
| Geometry | SphereGeometry(1, 192, 144) pushed to superellipsoid, exponent 2 + (1 − rounding/20)^1.6 · 48; rounding default 15 |
| IOR | 1.05 + refraction·0.042 → default 20 → **1.89** |
| Dispersion | dispersion·0.004 → default 20 → **0.08**; R sampled at eta·(1+d), B at eta·(1−d) |
| Fresnel | Schlick exponent fixed at 5, scaled by edge·0.09 (default 1.8) |
| Back faces | normal flipped for back faces; back-face contribution ×0.45 |
| Lights | view-space KEY (0.55, 0.72, 0.42) exp 28, FILL (−0.62, −0.28, 0.73) exp 12 |
| Face separation | stepped: 0.72 + 0.55·smoothstep(−0.35, 0.9, N·KEY) |
| Gloss | exponent 20 + gloss·34 → default **700**; spec = 1.35·key + 0.5·fill(exp·0.35) + 0.12·broad(exp 6) |
| Alpha | 0.05 + rim·0.85 + spec·0.75 + (1 − clarity)·0.16 + face·0.1 |
| Highlight colour | #FFC500 |

### 3.7 Prism Film — https://www.originkit.dev/components/prism-film [src]
| Item | Value |
|---|---|
| Split | resting red/blue offset **3 px** (slider split 40 → mapped 3); pointer adds up to NEAR_SPLIT 14 px × gaussian weight, reach 260 CSS px |
| Split axis | angle = t·0.22·0.7 + uv.y·1.6, steered by eased tilt |
| Velocity smear | pointer velocity × SMEAR 0.012 s × weight |
| Thin-film hue | phase = intensity·4 + dot(uv,(1.6,−1.2)) + t + dot(tilt,(2.4,−1.6)); hue shift sin(phase)·(0.07 + 0.1·w)·coat; saturation + (1−s)·coat·0.22 |
| Coat mask | smoothstep(0.04,0.28,I)·(1 − smoothstep(0.72,1,I)) — colour lives in mid-tones, not cores |
| Pointer easing | presence 1 − exp(−5dt); position 1 − exp(−16dt); velocity 1 − exp(−8dt), capped at 3 frame-heights/s; tilt rate 4 s⁻¹ |
| Composite | dark ground: screen; light ground: pigment (bg·(1−strength) + L·0.96) |
| Dither | ±0.5/255 interleaved gradient noise, updated at 24 fps |
| Field target | half resolution, half-float where possible |
| Colours | bg #0B0A10, #FF5FA2, #6C7BFF |

### 3.8 Halftone Bloom — https://www.originkit.dev/components/halftone-bloom [src]
TURN 0.32 rad grid rotation; dot radius = cell·sqrt(lvl^0.9/π) (area ∝ tone); SWELL 1.1; REST 0.42; **CAP 0.55 cell** (< 0.707 half-diagonal so dots never merge into flat colour); pointer swells whole dots by cell-centre weight.

### 3.9 Iridescent Reverie (OpalDrape) — https://www.originkit.dev/components/iridescent-reverie [src]
10 sheets; spread 91%; size 476 px; camera pitch 28°, yaw 25°, distance 9; cloth dome 16, sag 12, saddle 10, wave 12; iridescence 100, sheen 45, frost opacity 62, glass opacity 30, glitter 35, grain 0 (grain cells ≈1.5 CSS px). Timing: cycle 3000 ms, rise 1140, hold 1650, fall 2650, **stagger 30 ms** per sheet. Bend spring: ζ = 0.85 − 0.6·(followThrough/100) → **ζ 0.55** at default 50 (underdamped, wobbles after landing); velocity smoothing τ 0.04 s; two half-steps for 30 fps stability. Sheet types: opaque iridescent, frosted, clear glass.

### 3.10 Acrylic Pour — https://www.originkit.dev/components/acrylic-pour [src][doc]
Grid NX 160 columns (rows follow aspect); NL 28 cup layers; POUR_END at progress 0.75; **K_MAR 18.0** (Marangoni mobility, cells²/s per unit c); surfactant decay C_DECAY 0.45 s⁻¹; fixed step H_STEP 1/120 s, max 6 substeps/frame; DPR cap 2; minTime 4 s; flowStrength 1. Area-preserving point source; matte shading from film height [doc].

### 3.11 Liquid Marble Flow — https://www.originkit.dev/components/liquid-marble-flow [doc only; source not embedded]
Paint field as least-squares cubic B-spline over hue+amount, mapped through a measured LUT; lime edge and pink lines as traced curves with generalised-Gaussian falloff; diagonal bands with bridges that blend exit colours into entry colours; two-level domain warp; OKLCH hue turns around measured anchors so blends stay vivid; pointer wake relaxes over ~0.5 s; resolution scales down automatically to hold frame rate.

### 3.12 Dither Effect — https://www.originkit.dev/components/dither-effect [src]
bg #1D2128; colours #249D8F, #E9C46A, #E76F51; size 31, density 60, speed 40, scale 20; hover radius 200; hover release rate 0.16; dither types random / 2×2 / 4×4 / 8×8 Bayer; max pixel count 1920×1080×4.

### 3.13 Billow Silk — https://www.originkit.dev/components/billow-silk [src]
Reference frame 1124×638; shared S-path fit PATH_K 2.5645654 (k = 2π/2.45), axis 0.5061455 rad (29°); ribbons are 3D strips in the vertex shader with roll, lengthwise creases, bowed cross-section, curled edges; finish gloss 6, sheen 4, fibers 4, shadows 5; light angle −35°, height 45°; entrance delay 0.1 s, stagger 8; transition 2.6 s cubic-bezier(0.22, 1, 0.36, 1).

### 3.14 Component index — https://www.originkit.dev/components
873 components + 111 sections in the embedded catalog. Material-relevant families: glass (≈25 incl. glass-block-refraction, liquid-glass-cube, morphing-glass-torus), prism (≈14), iridescent (3), caustic-weave, nacre-spine, silk (4), cloth (2), marble (4), acrylic-pour, dither (7), halftone (4), chrome/metal (≈12), paper (4), cursor (24). Category counts shown on the Aura page: Image Gallery 62, Interactive Elements 149, Animations 118, Background 317, Games 8, Text 95, Button 30, Border 4, Image 44, Cursor 24, Loader 31.

---

## 4. uberdesigner.ai

Shots: `shots/ud-home.png`, `ud-library.png`, `ud-t-*.png`. Template previews are videos/images on the detail page (0 canvas, 0 shaders captured), so values below come from page text and computed styles only.

| Item | Measured |
|---|---|
| Fonts [css] | Instrument Sans 12–20 px UI; display 48/56 w500 ls −0.96 px, 52/55 ls −2.08 px; JetBrains Mono 13/20 |
| Transitions [css] | 0.18 s cubic-bezier(0.215, 0.61, 0.355, 1) (easeOutCubic) ×89; spring-like `linear()` over **0.81 s** peaking at 1.015 around 60–65% (≈1.5% overshoot) ×13; clip-path/transform 0.24 s cubic-bezier(0.4,0,1,1) |
| Library facets [obs] | kind (websites/sections/interfaces), free/pro, industry, style, sort popular; counts: 173 websites, 508 interfaces, 15 sections, 180 free templates |
| Template page anatomy [obs] | preview + chapter thumbnails, description, "What's inside" feature chips, stack, fonts, tags, colours, license line |

Concept references (descriptions only, (b)):
- **Nacre** (/t/nacre): one continuous three.js scene driven by scroll through six chapters (Discovery, Reveal, Awakening, Conversation, Possibilities, Connection); wet sand at dusk, lavender/rose horizon, shell opens to iridescent nacre lining and pearl; pearl becomes dark glass lit from inside by drifting veins. Palette #080910 #12152B #F3E9DB #E5C4D0 #A69AC9 #DDE1F5. Features: quality tiers, reduced motion, touch.
- **kitefold** (/t/kitefold): glass logo with rainbow dispersion; ribbon of twelve works on an S-curve; cloth sheets bend with inertia, ripple in wind, dent under cursor; headline splits red/blue on a fast cursor jerk; light/dark themes.
- **specimen lenticular** (/t/specimen-lenticular): lenticular ridges, tilt by cursor/drag/gyroscope, stripe-wave transition, cold iridescent sheen, slight chromatic split, parallax; keyboard stage stepping; reduced motion; `?rec` + `window.__render(t)` frame-exact capture. Palette #0B0C0F #0E1014 #1F2229 #262A31 #F2F2EE #A3A7AE #2CF6C3 #17304F.
- **grainfall** (/t/grainfall): stone cube of tens of thousands of glowing grains; cursor tears sandy trails, click scatters, spring physics reforms. Palette #04030A #1A1446 #0B0920 #9678FF #4D45A8 #C7DBFF.
- **glass search** (/t/glass-search): frosted glass pill, rainbow rim via conic gradient, rack focus, rolling text. Palette #050608 #0B0D12 #F3F5F7 #A4532A #2C4A63 #1F5B5A #9FE6FF.

Takeaway: the strongest uberdesigner ideas are **narrative sequencing** (one scene, scroll-driven chapters), **material transformation** (shell → nacre → pearl → lit glass), and **deterministic capture hooks** for video — all re-implementable originally.

---

## 5. Awwwards (secondary)

| Page | Observation |
|---|---|
| https://www.awwwards.com/ | SOTD Jan 2, 2027: Studio PLATO, score 7.27/10 |
| Evaluation weights [obs] | SOTD: Design 40%, Usability 30%, Creativity 20%, Content 10%. Developer Award: Semantics/SEO, Animations/Transitions, Accessibility, WPO (performance), Responsive Design, Markup/Meta-data |
| Orchestrated (SOTD Jan 1, 2027) 7.27; Dev Award 7.64 | WebGL, GSAP, GLSL; "motion-first portfolio. A WebGL world that lights up and responds… generative sound." Dev scores: animations 8.40, responsive 8.00 |
| Andreas Portfolio (Dec 31, 2026) 7.28 | palette #05AAFF / #000000; CSS, WebGL, Vite; elements: page transition, preloader, manifesto mouse interaction |
| Pyzhevsky (Dec 30, 2026) 7.28; Dev 7.31 | palette #75736D / #BDB6A9; WebGL, Three.js; interactive 3D map |
| Studio PLATO (Jan 2, 2027) 7.27 | palette #000000 / #ffffff; Three.js, Webflow |
| Nominees | Riotters (WebGL, GSAP, Three.js), Monkay (WebGL heat horizon, React, Next.js) |

Pattern: recent SOTDs are **restrained two-colour palettes** with one strong material/lighting idea, plus crafted transitions. Award level is not "more effects".

### Live sites [glsl][css]
| Site | Findings |
|---|---|
| orchestrated.nl | 34 shaders captured. Ground shading: 12-step soft shadow march, shininess mix(90, 8, rough), exposure shoulder **1 − exp(−ground·exposure)**, triangle-distributed dither (sum of two hashes − 1) × **2/255**, masked to where ground adds light. Post: ACES filmic + linear→gamma, bloom prefilter max(0, brightness − threshold)·strength², 4-tap box downsample with boost, vignette 1 − dot(q,q)²·4, additive triangle noise × _NoiseAmount. Particle sim with curl noise (snoise offsets 15.3/13.1/17.4), inertia, mouse attract. Glass with Schlick fresnel mix(pow(1−N·V, 5), 1, 0.04), spec 0.35·pow(V·R, 64). Font Metro Sans 40/48 w500 ls −2 px; transitions 0.35 s cubic-bezier(0.22,1,0.36,1). DPR: canvas 1425×900 at DPR 1. |
| monkay.co | Heat-horizon shader: fbm flow (angle·5 + t·0.03, d·3 − t·0.06), reveal front with drawn edge smoothstep(front−0.05, front) and haze to front−0.4, bright tip gaussian; **grain at 24 fps**, amplitude 0.05 + 0.18·light (stronger in light). Transitions 0.56 s cubic-bezier(0.65,0,0.35,1); reveals 0.7 s cubic-bezier(0.2,0,0,1). |
| andreas.vision | No WebGL shaders captured (8 canvases, likely 2D). Display "TRJN DaVinci" 132 px ls −5.28 px; transitions 0.6 s cubic-bezier(0.77,0,0.175,1); hover 0.1 s. |
| pyzhevsky.estate | No shaders captured. Halvar Breitschrift 107 px; Garamond Light body; transitions 0.6 s cubic-bezier(0.7,0,0.4,1), 0.4 s cubic-bezier(0.25,0.74,0.22,0.99). Canvas 479×389 backing for 960×780 CSS (half-res). |

## 6. open-design.ai
Loaded. Hero uses two WebGL2 canvases (alpha, premultiplied), 2 shaders captured (217 B vertex, 5375 B fragment) — a mist background, not inspected further. Fonts Albert Sans, DM Serif Text. Transitions 0.12–0.24 s ease/ease-out. Claims 150+ open-source design systems. Repo Apache-2.0.

## 7. Not accessed
- meshy.ai: HTTP 403 with Cloudflare human-verification page (curl and headless Chrome). Not bypassed.
- behance.net: Playwright HTTP 400, curl 403.

## 8. Contact sheets
- `/workspace/art-direction-research/contact-sheet.png` (key shots)
- `sheet-ok-1.png`, `sheet-ud-1.png`, `sheet-live.png`, `sheet-mobile.png`


---

## 9. Follow-up — design-reference connectors (2027-01-02)
Read-only pass. Nothing was saved to boards, installed, generated, or published. New techniques: T19–T30. Values marked [prop] are design proposals.

### 9.1 Connector capabilities
- **PANO (`user-inspiration`):** Search and item details worked, returning titles, descriptions, tags, palettes and image URLs. No code, shader values or timing. Motion results were viewed as stills. Visual search is sometimes loose; the first glass-site search returned mostly unrelated pricing and CTA pages. [PANO terms](https://pano.vasa.works/terms): source images remain the property of their rights holders; no image rights are granted. All PANO references are **(b)**.
- **21st.dev (`user-21st`):** Component search worked and also found real-product screens. No shader results; preset search returned sliders, selects and color pickers rather than a preset gallery. Search results do not include licenses, so licenses below were read from each public component page. Only Fine-tune Card code was fetched. Free tier: 2 code fetches per day; 1 remained after this pass (resets 2027-01-03 00:00 UTC / 2027-01-02 19:00 ET). [21st.dev terms](https://21st.dev/terms) say previews remain 21st Labs property even when code is MIT, and republishing marketplace components requires a clear link to the original component page. When vendoring, store the files locally with license and checksum.
- **Refero (`user-refero`):** Connected, but both screen searches (parameter inspector and preset gallery) returned `NO_SUBSCRIPTION`: the subscription is not active or has expired. No Refero evidence was collected. 21st.dev product-screen descriptions are recorded below as a partial substitute.

### 9.2 PANO references — all (b)
All images listed here were viewed. Palettes are PANO catalog metadata [doc], not new measurements.

| Reference | Observed [obs] | Catalog palette | Techniques |
|---|---|---|---|
| [Red and amber glass sculpture](https://pano.vasa.works/item/graphics/fUys1Yg) | Fragmented glass letter on a light gray ground; deep red in thick areas, glowing amber in thinner areas, clear and spectral edges at the right | #DBD1CC, #A83319, #C7724E | T19 |
| [3D Iridescent Bubble Sculpture](https://pano.vasa.works/item/graphics/MFvmDKz) | Glossy lavender-pink folded form with dense parallel ridges, nestled in rough dark rock | #DFCEEB, #292533, #B0A9CF, #8F87AB, #7F6E8A | T20 |
| [Organic ink flow motion study](https://pano.vasa.works/item/motion/tldIBVM) | Sage and cream beaded, foam-like ring around a clear circular opening | #B3B38B, #757847, #D9D9CA | T21 |
| [Animated liquid paint swirl motion](https://pano.vasa.works/item/motion/yYs_u1z) | Black rounded glyphs with open counters on white; some marks are cut thin or separated | #FFFFFF, #000000, #C8C8C8, #3E3E3E, #838383 | T22 |
| [Dorianlods portfolio](https://pano.vasa.works/item/website-sections/dorianlods) | Near-black portfolio with large iridescent decorative lettering and one small iridescent crystal | #07010F, #6C6D79, #2B2C36, #454146, #B7B9C0 | T23 |
| [Translucent Crystal Form](https://pano.vasa.works/item/graphics/IC2Lzze) | Pale frosted crystal, defined by soft facet changes and a faint contact shadow | #EDEDED, #E3E3E3, #D4D4D4, #DBDBDB, #CCCCCC | T24 |
| [Component builder panel](https://pano.vasa.works/item/ui-product/23b5d3acb7e07c22b50cc7b118dcb45c) | Layer hierarchy on the left of the panel, selected-element properties on the right | not needed | T25 |
| [Design tool button inspector](https://pano.vasa.works/item/ui-product/349989daa85a51131ab8e97fc064cbac) | Separate property cards for text, fill, stroke and shadow, linked by lines to the button preview | not needed | T25 |
| [Lightroom mobile mockup](https://pano.vasa.works/item/ui-product/j6UchtA) | Small bottom navigation labels; image content centered; a small sheet labeled "Add a photo" rises over a dimmed screen | not needed | T27, T28 |

PANO did not provide playback, so these do not establish timings for award-level motion. Use the first-pass live measurements in section 5 for that.

### 9.3 21st.dev components and licenses
| Component — author | Use | Catalog description | License |
|---|---|---|---|
| [Fine-tune Card](https://21st.dev/@shehryarali8709/components/fine-tune-card) — Shehryar Ali | Inspector (best fit) | Compact inspector panel an agent can adjust: layout segments, scrubbable numeric fields and a type select, with an edited state. Code inspected; upstream Beautiful UI MIT © 2026 Shane Levine. | (a) MIT |
| [Outline Inspector Panel](https://21st.dev/@aloksivastava1025/components/cue-outline-inspector-panel) — Alok | Inspector | A pixel-perfect design-tool settings panel with scrub sliders, a color picker, form menu, and mirror switch for configuring outline shapes. | (a) MIT |
| [Floating Dock](https://21st.dev/@manuarora700/components/floating-dock) — Manu Arora | Preset dock | A macOS-style dock navigation where icons magnify on hover, with a separate collapsible menu on mobile. MIT label is from the 21st.dev page; confirm the original Aceternity terms before vendoring. | (a) MIT |
| [Toolbar Dock](https://21st.dev/@ruixen.ui/components/toolbar-dock) — Ruixen | Preset dock / tooltips | React menu component- a Vercel-style floating icon dock with a single tooltip rail that slides and clip-path reveals each label above the hovered button. | Unknown — treat as (b); do not reuse |
| [Adaptive Sheet](https://21st.dev/@adit-firdaus/components/sheet) — adit-firdaus | Mobile sheet | A bottom sheet on phones that becomes a centered dialog on desktop, with drag-to-dismiss, a grabber, and configurable footer/side/size for modal content like confirmations or filters. | (a) MIT |
| [Drawer](https://21st.dev/@coss.com/components/drawer) — coss | Mobile sheet | A panel that slides in from the edge of the screen with swipe gestures, snap points, and nested drawer support. | (a) MIT |
| [Slider](https://21st.dev/@originui/components/slider) — Origin UI | Inspector slider | Enhanced shadcn/ui slider | (a) MIT |
| [Color Picker](https://21st.dev/@keyframery/components/keyframery-color-picker) — keyframery | Pigment swatches | The picker unfolds from its swatch, the thumb grows while you drag and the colour cross-fades. | (a) MIT |
| [Outline Inspector Panel](https://21st.dev/@aloksivastava1025/components/outline-inspector-panel) — Alok | Inspector | A design-tool style settings panel for outlines. | (a) MIT |
| [dock](https://21st.dev/@badtzx0/components/dock) — badtz | Dock | Here is dock component | Unknown — treat as (b); do not reuse |
| [Dock](https://21st.dev/@luv-jeri_c92deb60/components/dock) — Sanjay Kumar | Dock | A compact workspace launcher with a magnifying glass bar, raised shelf and labelled vertical rail. | (a) MIT |
| [Dock](https://21st.dev/@ruixen.ui/components/dock) — Ruixen | Dock | This Dock component is a modern, glassmorphic navigation bar inspired by the elegance of macOS but with a unique twist. | Unknown — treat as (b); do not reuse |
| [Drawer](https://21st.dev/@wensity/components/drawer) — Wensity Labs | Mobile sheet | A mobile bottom sheet drawer with drag to dismiss, snap points and a drag handle, plus side drawers for larger screens. | (a) MIT |
| [Magnetic Drawer](https://21st.dev/@animbits/components/specials-magnetic-drawer) — animbits | Mobile sheet (best fit) | A physics-based bottom drawer that can be dragged and snaps to configurable magnetic snap points with spring animation. | (a) MIT |
| [Sheet (Different Directions)](https://21st.dev/@shadcnspace/components/sheet-01) — ShadcnSpace | Side panel | A slide-out sheet (drawer) panel that can open from any edge — top, right, bottom, or left — with a header, form fields, and footer actions. | (a) MIT |

Before vendoring any component, check the license header in its code and keep a link to its 21st.dev page. Nothing was installed.

**Fine-tune Card, from code [src]:** easing `cubic-bezier(0.23,1,0.32,1)`; panel max-width 324 px; header 40 px; fields 26 px. Label scrub uses pointer capture and changes the value by one step per 2 px. Arrow keys change by one step, Shift ×10; typed values commit on Enter. Header changes from "Adjust" to "Edited" when any field differs from its initial value. The hover highlight moves in 220 ms; segmented selection in 300 ms. Reduced motion disables the custom pop and shimmer keyframes. **Adaptation needed:** the clamp function applies `Math.round`, so fractional shader parameters would be destroyed, and 26 px controls are below the 44 px touch minimum.

### 9.4 Real-product screens — substitute for Refero, all (b)
These come from 21st.dev screen search. Only catalog descriptions were available; the screens were not viewed.

| Product screen | Catalog description | Relevance |
|---|---|---|
| [Spline gradient editor](https://21st.dev/ref/live-screen-spline/657019e564bce5b7) | Cube selected on canvas with a properties inspector | T25 |
| [Spline material type](https://21st.dev/ref/live-screen-spline/8524c58e8e304ae1) | Text properties with a material-type dropdown open | T25: choose material first, then show its parameters |
| [Spline lighting](https://21st.dev/ref/live-screen-spline/0c9729be7885e3e8) | Selected directional light; light/shadow properties in the right panel | T25 |
| [Typeform image filters](https://21st.dev/ref/live-screen-typeform/4b79ed1824478739) | Image editor panel, Filters tab, grid of photo filter options | T27 |
| [Juicebox presets](https://21st.dev/ref/live-screen-juicebox/7c3219b7da16c787) | Preset dialog separates organization presets from general presets | T30 |
| [Craft whiteboard](https://21st.dev/ref/live-screen-craft/f8cffc009f9286ff) | Canvas with drawing tool palette, zoom controls and undo/redo | T29 |
| [Grammarly menu](https://21st.dev/ref/live-screen-grammarly/30431d79f3453a69) | Undo placed inside a more-options menu | T29: counterexample; don't hide undo |
| [Claude Design canvas](https://21st.dev/ref/live-screen-claude/20a16ae0e5a32470) | Homepage hero frame with a bottom tool palette | T27 |

No strong mobile bottom-sheet product screen was found in the 21st.dev screen search. Mobile sheet guidance rests on the 21st.dev drawer components and the Lightroom mockup.

### 9.5 Recommended control changes [prop]
1. **Material-first inspector:** choose or select a layer, choose its material, and show only that material's parameters.
2. **Edited state and reset:** show the preset name plus "Edited" when values differ; offer reset to preset and save as new preset.
3. **Scrub + exact entry:** drag labels on desktop, type fractional values, and use 44 px or larger targets on touch.
4. **Visual preset dock:** thumbnails rendered from the owner's mandala, built-in and saved presets separated, no hover-only labels.
5. **Gesture-based history:** one undo entry per completed drag, preset change, randomize or clear; keep undo/redo visible.
6. **Mobile sheet:** start collapsed under 640 px; open to a preset/quick-control detent, then a full inspector; keep it non-modal with no backdrop dimming while the user adjusts the live scene.
