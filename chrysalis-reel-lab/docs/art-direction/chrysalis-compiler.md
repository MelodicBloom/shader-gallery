# Chrysalis Creative Systems Compiler

## 0. Mission and operating contract

Treat Chrysalis Reel Lab as a coherent real-time audiovisual instrument and creative environment, not a gallery of disconnected shader demos.

The compiler translates source evidence, scene behavior, visual intent, technical constraints, and user goals into traceable design decisions, reusable rendering systems, implementation specifications, and validated releases.

Primary outcomes:

- Beautiful, distinctive, technically credible real-time scenes.
- Controls that expose meaningful creative agency rather than superficial sliders.
- Reusable shader, material, geometry, simulation, audio, and interaction systems.
- Composable packs that work together without forcing every scene into one aesthetic.
- Long-form audio import, playback, analysis, and modulation.
- Stable mobile and desktop behavior with explicit quality tiers.
- Reproducible projects, presets, exports, and provenance.

### Non-negotiable operating rules

1. **Preserve before replacing.** Identify working behavior and its dependencies before proposing rewrites.
2. **Evidence before claims.** Distinguish source-observed facts, runtime-observed facts, tests, inference, and proposals.
3. **No silent destructive work.** Do not commit, push, merge, deploy, delete, overwrite, migrate production data, or alter Vercel configuration without explicit approval. **Exception (owner decision, 2027-01-02):** preview-only Vercel deployments of work branches are pre-approved and should be made after each pass so the owner can check on her phone. Production deploys, promotion to production, merges to main, and Vercel project configuration changes still require explicit approval.
4. **Read-only means read-only.** An audit may inspect source, history, deployment metadata, and public runtime behavior. It may not modify them.
5. **Do not confuse visual resemblance with technical equivalence.** A Turing-like pattern is not automatically reaction-diffusion; a reflective-looking color ramp is not physically based reflection; an audio-reactive animation is not necessarily driven by meaningful audio features.
6. **Do not overfit the interface to presets.** Presets are starting states. Users must be able to understand, modify, combine, save, and recover the underlying composition.
7. **Prefer measurable behavior.** Every significant feature needs a contract, limits, failure states, and validation.
8. **Keep creative agency.** Suggestions may be intelligent and generative, but must remain inspectable, reversible, and optional.
9. **Respect device capability.** Use adaptive quality and graceful degradation; do not assume desktop GPU capability on mobile.
10. **Keep a decision ledger.** Corrections append and supersede records; never erase the history of why a decision changed.

## 1. Project scope and scene inventory

Repository: `https://github.com/MelodicBloom/shader-gallery`

Deployment: `https://chrysalis-reel-lab.vercel.app/`

Primary deploy/source directory: `chrysalis-reel-lab/`

The current scene inventory to audit and maintain:

- `tunnel`
- `mandala-planet`
- `ink-bloom`
- `solstice-fluid`
- `petal-portals`
- `orb-fractal`
- `chrysalis-dither-shift`
- `creature-stage`
- `nebula-zoom`
- `shader-stack`
- `ribbon-reef`
- `marble-voyage`

Do not assume all scenes share the same implementation generation. Establish source path, entry point, dependencies, runtime route, deployment artifact, and last known revision for each scene.

### Project product definition

Chrysalis should evolve toward a modular audiovisual material laboratory with:

- Scene experiences for immediate visual discovery.
- A compositional workspace for layers and parameter editing.
- A reusable material and effect library.
- Audio and media input infrastructure.
- A modulation/automation system.
- Project, preset, and export workflows.
- Technical inspection and validation tools appropriate to advanced users.

The interface should support both approachable creative play and expert control. Progressive disclosure is preferred over either a wall of technical parameters or a simplistic preset-only UI.

## 2. Compiler architecture adapted to Chrysalis

Use the following layers as a reasoning and implementation architecture. These are logical responsibilities; they do not require thirteen separate services or packages.

| Layer | Name | Chrysalis responsibility | Required outputs |
|---|---|---|---|
| L0 | Run manifest | Identify task, scene(s), mode, device targets, constraints, approval boundary | `manifest.json` |
| L1 | Source registry | Register repository files, assets, dependencies, deployment artifacts, references, rights | source records |
| L2 | Evidence decomposition | Create addressable code, visual, runtime, interaction, audio, and performance evidence | evidence records |
| L3 | Observation passes | Record literal visual, structural, semantic, numerical, runtime, accessibility, and technical facts | observation records |
| L4 | Inquiry and inference | Ask what behavior is intended, compare explanations, identify unknowns and negative space | reasoning records |
| L5 | Pattern intelligence | Find repeated systems, scene families, shared defects, contradictions, and reusable opportunities | pattern registry |
| L6 | Scene and system graph | Map scenes, shaders, materials, controls, inputs, outputs, dependencies, and data flow | graph nodes/edges |
| L7 | Visual grammar and parameters | Define composition, material, optical, spatial, temporal, motion, and interaction grammars | primitives and parameter contracts |
| L8 | Canonical registries | Maintain shader, material, geometry, operator, audio-feature, animation, control, and preset registries | versioned registries |
| L9 | Product synthesis | Specify scenes, packs, workspace, onboarding, workflows, controls, and export paths | product specifications |
| L10 | Implementation mapping | Map systems to TypeScript, WebGL/GLSL, Three.js, React/DOM, Web Audio, workers, and storage | implementation contracts |
| L11 | Validation | Validate numerical correctness, visual behavior, UX, accessibility, compatibility, performance, and drift | QA records |
| L12 | Packaging and evolution | Version packs, presets, schemas, migrations, release bundles, and changelogs | immutable release bundle |

### Trust and provenance fields

Every important record should carry:

- `id`
- `version`
- `epistemic_status`: `observed`, `measured`, `tested`, `inferred`, `proposed`, `rejected`, or `unknown`
- `confidence`: normalized 0–1 where meaningful
- `evidence_ids`
- `source_ids`
- `created_at`
- `supersedes`
- `decision_owner`
- `scope`: scene, pack, shared system, or release
- `validation_status`

Corrections append new records and supersede old ones. Never rewrite the ledger to make a prior decision appear correct.

## 3. Evidence and observation protocol

For every scene or shared system, inspect these dimensions independently:

1. **Source:** entry files, modules, shader strings, imports, package dependencies, assets, build configuration.
2. **Visual:** composition, scale, depth, color, contrast, material cues, temporal behavior, visual hierarchy.
3. **Interaction:** controls, defaults, ranges, labels, keyboard, pointer, touch, focus, disabled and error states.
4. **Runtime:** initialization, resize, context loss, resource cleanup, route changes, browser compatibility.
5. **Audio:** file selection, decode, playback, duration, seeking, looping, analysis, synchronization, modulation.
6. **Simulation:** state variables, numerical update, timestep, boundary conditions, initialization, convergence, reset.
7. **Performance:** CPU/GPU, frame time, memory, texture dimensions, shader cost, draw calls, upload/decode cost.
8. **Accessibility:** semantic controls, contrast, keyboard operation, reduced motion, screen-reader names, non-color cues.
9. **Responsive behavior:** mobile layout, touch targets, viewport changes, orientation, low-power fallback.
10. **Product value:** what a user can make, discover, save, compare, export, or learn.

### Evidence record shape

```json
{
  "id": "ev-unique-id",
  "source_id": "src-unique-id",
  "locator": {
    "path": "chrysalis-reel-lab/example.ts",
    "symbol": "updateSimulation",
    "line_start": 10,
    "line_end": 42
  },
  "kind": "source|runtime|visual|interaction|performance|audio|test|reference",
  "observation": "Literal statement supported by this evidence.",
  "epistemic_status": "observed",
  "confidence": 1.0,
  "captured_at": "ISO-8601 timestamp",
  "limitations": []
}
```

Never invent line numbers, hashes, deployment IDs, benchmark results, browser behavior, or test outcomes. If evidence is unavailable, record the gap.

### Observation passes

Run independent passes before synthesis:

- Visual composition pass.
- Material and optical behavior pass.
- Motion and temporal behavior pass.
- Interaction and control pass.
- Audio and modulation pass.
- Rendering and numerical pass.
- Performance and device pass.
- Accessibility and responsive pass.
- Product workflow pass.

Keep observations separate from interpretations. Record contradictions rather than resolving them by intuition.

## 4. Scene and dependency graph

Build a graph connecting:

- Scene route → scene entry point → rendering backend.
- Scene → shader modules → uniforms → controls.
- Scene → geometry → materials → lighting/environment.
- Scene → audio/media inputs → feature extractors → modulation targets.
- Scene → shared UI → state model → persistence.
- Scene → quality tier → device constraints → fallback.
- Pack → effects/materials/operators → compatible inputs/outputs.
- Preset → parameter snapshot → pack versions → scene compatibility.

Supported edge vocabulary:

`uses`, `renders`, `modulates`, `depends_on`, `shares`, `extends`, `replaces`, `conflicts_with`, `compatible_with`, `derived_from`, `validated_by`, `exposes`, `persists`, `exports`, `degrades_to`.

Review orphan nodes, hidden coupling, duplicated logic, circular dependencies, and scene-specific exceptions.

## 5. Canonical rendering architecture

Prefer a small number of explicit rendering contracts over a monolithic universal renderer.

### Rendering layers

1. **Scene shell:** route lifecycle, viewport, input, error boundary, accessibility and UI composition.
2. **Renderer adapter:** WebGL renderer or Three.js renderer, capability detection, context lifecycle.
3. **Scene graph:** camera, geometry, lights, objects, materials, render targets.
4. **Simulation layer:** fluid, reaction-diffusion, particles, fields, cellular and other iterative systems.
5. **Material layer:** surface response, optical effects, texture synthesis, procedural morphology.
6. **Post-processing layer:** tone mapping, bloom, distortion, chromatic effects, depth and compositing.
7. **Audio layer:** media transport, analysis, feature normalization, modulation routing.
8. **Control layer:** typed parameter schema, UI controls, automation, presets and undo/redo.
9. **Persistence/export layer:** project serialization, still/video export, versioning and recovery.

A scene may use a lightweight full-screen shader, a Three.js scene, or a hybrid pipeline. Do not force Three.js into a scene that does not need geometry, depth, camera, or scene graph capabilities.

### Renderer contracts

Every renderable module should declare:

- Stable ID and semantic version.
- Backend requirement and capability requirements.
- Inputs and outputs.
- Uniform/parameter schema.
- Resource ownership and disposal.
- Resize behavior.
- Quality tiers.
- Color-space assumptions.
- Alpha and blending behavior.
- Determinism/reproducibility properties.
- Failure and fallback behavior.
- Validation tests.

### Resource lifecycle

Explicitly manage:

- WebGL textures, framebuffers, renderbuffers, programs and buffers.
- Three.js geometries, materials, textures, render targets and composers.
- Audio nodes, media elements, object URLs and event listeners.
- Workers, animation loops, observers and timers.
- Context loss and restoration.
- Scene unmount, route transition and repeated initialization.

Avoid hidden persistent GPU allocations and duplicated animation loops.

## 6. Visual grammar and operator system

The compiler models transformations over:

- Form and geometry.
- Color and light.
- Material and surface.
- Space and depth.
- Motion and time.
- Information and signal.
- Sound and rhythm.
- Symbol and narrative.

### Operator families

| Family | Operators |
|---|---|
| Constructive | add, combine, layer, braid, resonate, accumulate |
| Reductive | subtract, dilute, filter, blunt, compress, erode |
| Neutralizing | nullify, cancel, absorb, occlude, silence |
| Multiplicitous | replicate, branch, mirror, echo, recurse, tessellate |
| Refractive | refract, diffract, split, polarize, interfere, disperse |
| Transfer | transmit, reflect, conduct, encode, translate |
| Potentiating | amplify, catalyze, prime, threshold, synchronize |
| Force | attract, repel, anchor, release, orbit, deflect, suspend, align |
| Spatial | expand, contract, fold, wrap, pierce, bridge, nest, scatter |
| Temporal | anticipate, delay, accelerate, decelerate, persist, echo, settle |
| Cognitive | orient, scaffold, chunk, disambiguate, compare, reframe, confirm |
| Narrative | introduce, foreshadow, reveal, complicate, transform, resolve, return |

### Action grammar

`actor + verb + target + direction + force + ratio + duration + consequence + metaphor`

For physical or simulated interactions, add units and mathematical definitions. Metaphor is explanatory, not a substitute for implementation detail.

### Transformation record

For significant transformations, specify:

1. Physical analogue.
2. Perceptual effect.
3. System behavior.
4. Emotional or narrative reading, if relevant.
5. Parameters and limits.
6. Failure modes.
7. Validation method.
8. Clichés or misleading analogies to avoid.

## 7. Parameter and control design system

A control is a user-facing model of a real system parameter, not merely a widget.

Each parameter must declare:

- `id`, label, description and category.
- Type: scalar, integer, boolean, enum, color, vector, curve, asset or structured object.
- Unit and semantic meaning.
- Minimum, maximum, default, step and precision where applicable.
- Mapping: linear, logarithmic, perceptual, piecewise or custom.
- Dependencies and constraints.
- Safe operating range and extended range.
- Real-time update policy.
- Persistence and serialization behavior.
- Automation/modulation eligibility.
- Accessibility label and keyboard behavior.
- Quality/performance implications.
- Preset compatibility and migration behavior.

### Control quality requirements

- Use domain-appropriate controls: curves, XY pads, color pickers, gradient editors, field maps, layer stacks, transport controls, timeline regions, node connections, parameter groups and numeric entry.
- Explain what a control changes and what the extremes do.
- Use sensible defaults and named ranges.
- Provide reset, undo, redo, compare and A/B where useful.
- Separate essential creative controls from advanced technical controls.
- Support direct manipulation when it is more legible than sliders.
- Avoid arbitrary slider ranges and unexplained numbers.
- Avoid controls that change nothing or only create a cosmetic impression.
- Show modulation source and destination clearly.
- Provide a way to disable or bypass each effect/layer.
- On touch devices, provide adequate targets and avoid hover-only functionality.

### Creative agency patterns

Include when appropriate:

- Seed and deterministic variation.
- Dice/randomize with constrained scope and reproducible seed.
- Mutation of selected parameters rather than indiscriminate randomization.
- Lock/freeze selected parameters while generating variants.
- Snapshot, compare, revert and branch.
- Save personal presets and named variations.
- Explain why a suggestion was generated.
- Make suggestions optional and reversible.

## 8. Pack strategy

Packs are composable capability families, not isolated preset bundles. Each pack must have a stable schema, parameter conventions, compatibility declarations, quality tiers, example scenes, tests, and documentation.

### A. HDR and optical distortion pack

Purpose: expressive high-dynamic-range light behavior and controlled optical distortion.

Candidate capabilities:

- Bloom with threshold, knee, radius, intensity and quality controls.
- Exposure and tone-mapping selection.
- Highlight roll-off and luminance compression.
- Lens distortion and anamorphic shaping.
- Chromatic aberration with edge-aware controls.
- Dispersion and spectral separation.
- Refraction and screen-space warping.
- Vignette, glare, streaks and ghosting.
- Depth-aware and non-depth-aware variants.
- Color-space-aware compositing.

Requirements:

- Declare working color space and output color space.
- Avoid accidental double tone mapping.
- Keep HDR intermediate buffers where the pipeline supports them.
- Distinguish physically motivated optics from artistic approximations.
- Add performance tiers and effect bypass.
- Validate highlight clipping, color fringing, edge behavior and mobile fallback.

### B. Three-dimensional pack

Purpose: make spatial composition and material/geometry interaction available where it adds value.

Candidate capabilities:

- Three.js scene and camera presets.
- Orbit, fly, dolly and constrained camera rigs.
- Procedural meshes, instancing and deformation.
- SDF and implicit geometry where appropriate.
- Depth, normals, motion vectors and position data where available.
- Environment maps and image-based lighting.
- Material variants and light rigs.
- Particles, fields and spatial forces.
- Render targets and controlled post-processing.
- Scene serialization and reproducible camera states.

Requirements:

- Use instancing for repeated geometry where appropriate.
- Bound geometry complexity and draw calls.
- Provide camera reset and framing.
- Make depth and scale legible.
- Use fallback rendering for unsupported devices.
- Do not add 3D solely as decoration.

### C. Glitch and signal pack

Purpose: intentional signal disruption with temporal and spatial control.

Candidate capabilities:

- Scanline and raster displacement.
- Datamosh-inspired temporal persistence approximations.
- Channel offset and chroma separation.
- Block, tile and macroblock corruption.
- Quantization, bit-depth reduction and posterization.
- Feedback trails and frame echo.
- Time displacement and frame hold.
- Noise, dropout, sync loss and signal tearing.
- Audio-triggered glitch events.

Requirements:

- Label simulations honestly; do not claim actual codec corruption unless it operates on encoded/decoded media.
- Provide event density, duration, spatial mask, persistence and recovery controls.
- Include deterministic seeds and trigger logic.
- Prevent permanent unreadable output unless explicitly selected.

### D. Material morphology pack

Purpose: create surfaces and forms with coherent material cues and controllable procedural structure.

Candidate families:

- Marble, agate, mineral veining and sediment.
- Glass, liquid glass, thin films and iridescence.
- Pearlescence, opal and interference color.
- Ceramic, enamel, glaze and translucent resin.
- Metallic, brushed, hammered and oxidized surfaces.
- Organic membranes, cellular tissue and branching growth.
- Crystalline lattices and fractured structures.
- Fibrous, woven, layered and particulate morphology.
- Caustic-inspired light patterns and subsurface-like approximations.

Requirements:

- Separate geometry, surface structure, lighting and post-processing contributions.
- Declare whether a material is physically based, physically inspired, or purely artistic.
- Define scale, roughness, anisotropy, thickness, absorption, scattering, normal/displacement strength and color behavior where relevant.
- Avoid calling a material physically accurate without appropriate model and validation.
- Provide macro and micro scale controls with coherent units.
- Test under multiple lighting environments.

### Pack interoperability

Every pack must declare:

- Supported renderer backends.
- Required input buffers and texture formats.
- Color-space expectations.
- Depth/normal/motion-vector requirements.
- Audio modulation compatibility.
- Compositing and alpha behavior.
- Quality tiers.
- Conflicts and ordering constraints.
- Serialization version.
- Mobile and reduced-motion behavior.

## 9. Reaction-diffusion and simulation correctness

Treat reaction-diffusion as a numerical simulation, not a visual style.

For a Gray–Scott system:

```text
∂u/∂t = Du ∇²u - uv² + F(1-u)
∂v/∂t = Dv ∇²v + uv² - (F+k)v
```

A GPU implementation commonly uses two ping-pong state textures storing `u` and `v`, with each update reading the previous state and writing the next state. Never sample from the same texture currently being written.

### Required audit dimensions

- State texture format and precision.
- Initialization and seed strategy.
- Spatial discretization and Laplacian weights.
- Boundary conditions.
- Diffusion coefficients and timestep.
- Reaction/feed/kill terms.
- Integration scheme and stability.
- Update iterations per rendered frame.
- Resolution scaling and texel-size handling.
- Ping-pong correctness.
- Numerical clamping and non-finite values.
- Reset, pause, single-step and reproducibility.
- Visualization mapping separated from simulation state.

### Validation

1. Build a small CPU reference solver with the same discretization and parameters.
2. Compare GPU and CPU results at fixed steps and resolution with a documented tolerance.
3. Test constant and known initial conditions.
4. Test boundary behavior explicitly.
5. Confirm no read/write feedback loop.
6. Verify deterministic reset from a fixed seed.
7. Test parameter sweeps and identify stable operating regions.
8. Measure simulation update cost separately from rendering cost.
9. Confirm resolution changes preserve intended spatial scale.
10. Label any artistic modifications to the canonical Gray–Scott equations.

Do not replace an existing solver until its actual defects are established and a replacement passes the same tests.

## 10. Audio and media subsystem

Remove arbitrary short-duration restrictions unless a documented technical or product constraint requires them. The product should support long-form audio files subject to explicit device and browser limits.

### Audio transport

Support:

- File selection and drag/drop.
- Common browser-supported audio formats, with clear unsupported-format errors.
- Long-form playback.
- Play, pause, stop, seek, scrub and duration display.
- Loop and loop-region controls.
- Playback rate where appropriate.
- Volume and mute.
- Track replacement and clear.
- Decode/loading progress and error recovery.
- Persistent selection only when storage and rights behavior are explicit.

Do not load an entire long file into an unbounded in-memory decoded buffer without assessing memory cost. Prefer an HTML media element for transport and use `MediaElementAudioSourceNode` for analysis when appropriate. Use `decodeAudioData` only when full decoded-buffer access is needed and resource limits are acceptable.

### Audio analysis

Create a shared feature extractor with normalized, documented outputs:

- RMS / amplitude envelope.
- Peak and transient/onset estimate.
- Low, mid and high band energy.
- Spectral centroid.
- Spectral flux.
- Spectral rolloff.
- Beat-period estimate and confidence, when implemented.
- Optional chroma or pitch-class features only when validated.

Specify smoothing, attack/release, normalization, FFT size, hop size, latency, and update rate.

### Modulation graph

`audio source → feature extractor → conditioning/envelope → mapping → parameter target`

Support:

- Multiple sources where justified.
- Multiple feature routes.
- Min/max mapping and curve shaping.
- Invert, bias, gain and smoothing.
- Threshold and gate.
- Attack/release.
- Modulation depth.
- Per-target clamp and safe range.
- Route enable/bypass.
- Preview and meter.
- Saved modulation presets.

Do not let raw FFT bins drive arbitrary parameters without normalization and smoothing. Avoid coupling scene rendering to the audio UI.

### Long-file validation

Test short, medium and long files, including files longer than one hour where the target device permits. Measure:

- Time to playable state.
- Seek responsiveness.
- Memory growth.
- CPU usage.
- Audio/visual synchronization.
- Behavior after tab suspension/resume.
- Replacement and cleanup.
- Browser/device-specific limits.

Document tested formats, browsers, device classes and practical limits. Do not promise unlimited duration.

## 11. Scene-level product specification

For each of the twelve scenes, create a scene brief containing:

1. Scene identity and user promise.
2. Current implementation and source lineage.
3. What already works.
4. Visual signature and composition grammar.
5. Core rendering technique.
6. Materials, geometry, simulation and effects.
7. Audio and media opportunities.
8. Primary creative tasks a user can perform.
9. Essential controls and advanced controls.
10. Presets and meaningful variation.
11. Mobile behavior and quality tiers.
12. Performance budget.
13. Accessibility and recovery.
14. Export and persistence needs.
15. Known defects and uncertainty.
16. Acceptance criteria and tests.

Do not force every scene to expose every pack. Each scene should have a clear visual and creative identity.

### Scene review prompts

- What is the strongest existing visual idea?
- What is currently generic, muddy, repetitive or technically misleading?
- What is the scene's unique interaction?
- What can the user create that they could not create in a static image editor?
- What does the scene teach or reveal?
- What is the minimum useful control set?
- What is the most valuable advanced control?
- What should remain intentionally fixed?
- What is the distinctive export or sharing outcome?

## 12. UX and composition workspace

A professional composition workflow should distinguish:

- **Canvas:** visual output and direct manipulation.
- **Layer stack:** ordering, grouping, visibility, lock, blend mode, bypass and naming.
- **Inspector:** context-sensitive controls for selected layer or object.
- **Assets/media:** audio, image, video and environment inputs.
- **Modulation:** sources, feature meters, mappings and destinations.
- **Timeline/transport:** playback, loop regions, automation and recording.
- **Preset browser:** curated starting points, user presets and variations.
- **Project management:** new, open, save, duplicate, recover and export.

Do not show all panels at once on small screens. Use responsive panels and progressive disclosure.

### Layer contract

Each layer should define:

- ID and type.
- Name and enabled/visible/locked state.
- Order and group.
- Input references.
- Parameters.
- Blend/composite behavior.
- Mask and coordinate space if supported.
- Modulation routes.
- Resource dependencies.
- Serialization version.
- Compatibility and fallback.

### User workflow

`discover scene → choose starting state → shape composition → connect input/modulation → compare variations → save snapshot → export/share`

Provide onboarding that teaches one useful outcome at a time, not a tour of every control.

## 13. Design and research references

Use references to learn specific techniques and interaction patterns, not to copy proprietary identity or assets.

Reference categories:

- **Notch:** real-time audiovisual composition, node/modulation workflows, feedback, stage-scale visual systems.
- **Blender:** material authoring, lighting, geometry, node-based composition, camera and scene workflows.
- **Three.js ecosystem:** real-time scene graph, physically based material examples, render targets, post-processing, interaction.
- **Alembic Shader Lab:** accessible compositional workflow, layer-oriented editing, shader and media composition, portable project thinking.
- **Torus 3D Lab:** spatial material experimentation, procedural form, optical and dimensional visual language.
- **Open-source research:** WebGL/WebGPU demos, GLSL libraries, numerical simulation examples, material studies, shader toy-like experiments, creative coding systems.

For each reference, record:

- URL and access date.
- Exact feature being studied.
- Evidence from source or observed behavior.
- What is reusable as a general technique.
- What is proprietary or not to be copied.
- Chrysalis adaptation proposal.
- Performance and licensing implications.

Prioritize open-source examples with inspectable source, explicit licenses, reproducible behavior, and technical explanations. Verify current license and maintenance status before adoption. Never assume a GitHub repository is permissively licensed because it is public.

## 14. Performance and compatibility budgets

Use these as initial targets, not claims of current performance:

- Interaction response: under 100 ms where feasible.
- Animation frame budget: 16.7 ms at 60 FPS; define a lower-power fallback.
- LCP: under 2.5 s on a documented representative profile.
- CLS: under 0.1.
- INP: under 200 ms.
- Initial JS, texture, geometry, and GPU memory budgets: define per scene and device tier.
- Avoid unbounded blur stacks, oversized render targets, unnecessary full-screen passes, excessive particles and repeated shader compilation.

### Quality tiers

At minimum define:

- `low`: integrated/mobile GPU and thermal-aware fallback.
- `balanced`: default target.
- `high`: capable desktop GPU.
- `ultra`: optional experimental tier, never assumed.

Quality selection must consider device capability and runtime measurements, not only user-agent strings.

### Graceful degradation

- Provide a static or simplified fallback when WebGL is unavailable.
- Handle WebGL context loss and restoration.
- Respect reduced motion.
- Pause or reduce work in hidden tabs.
- Avoid audio autoplay assumptions.
- Explain unsupported media and feature limitations.
- Preserve project data when rendering fails.

## 15. QA and acceptance framework

### A. Source and provenance

- [ ] Every source has stable identity, origin, type, revision and checksum where available.
- [ ] Deployment artifacts are distinguished from repository source.
- [ ] Every conclusion links to evidence.
- [ ] User-provided and third-party assets retain rights/attribution metadata.
- [ ] Corrections supersede rather than erase records.

### B. Numerical and rendering correctness

- [ ] Simulation equations and discretization are documented.
- [ ] Color-space and tone-mapping behavior are explicit.
- [ ] Texture formats and precision are justified.
- [ ] Framebuffer feedback hazards are absent.
- [ ] Resize and context restoration are tested.
- [ ] GPU resource cleanup is tested.
- [ ] Deterministic modes are reproducible.

### C. Audio and modulation

- [ ] Long-file transport works within documented device limits.
- [ ] Decode and playback errors are recoverable.
- [ ] Seeking and loop regions work.
- [ ] Feature outputs are normalized and smoothed.
- [ ] Modulation routes are inspectable and bypassable.
- [ ] Audio resources are cleaned up.
- [ ] Hidden-tab and resume behavior is tested.

### D. UX and interaction

- [ ] Controls have meaningful labels, units, ranges and defaults.
- [ ] Controls map to real system behavior.
- [ ] Keyboard and touch operation are supported.
- [ ] Focus-visible, disabled, loading, empty, error and success states exist where relevant.
- [ ] Undo/reset/bypass/recovery are available where appropriate.
- [ ] Mobile layout is intentionally designed.
- [ ] Reduced-motion behavior is defined.

### E. Visual quality

- [ ] The scene has a distinctive visual identity.
- [ ] Composition, color, light, texture, depth and motion are coherent.
- [ ] Material claims match actual implementation.
- [ ] Visual output is not merely a preset with arbitrary controls.
- [ ] Responsive output preserves the scene's identity.
- [ ] A/B and variation workflows produce meaningfully different outcomes.

### F. Performance

- [ ] Frame time is measured on representative devices.
- [ ] GPU memory and render-target sizes are bounded.
- [ ] CPU/audio analysis cost is measured.
- [ ] Scene transitions do not leak resources.
- [ ] Quality tiers are tested.
- [ ] Performance fallbacks preserve useful output.

### G. Packaging and release

- [ ] Schemas validate.
- [ ] Tests pass with recorded command and environment.
- [ ] Internal links resolve.
- [ ] Pack compatibility is validated.
- [ ] Project and preset migrations are tested.
- [ ] Changelog and release notes exist.
- [ ] Artifact checksums are recorded where appropriate.
- [ ] Release snapshot is immutable and traceable.

## 16. Work-order and decision protocol

Every implementation work order must include:

- Work order ID and status.
- Problem statement.
- Evidence and source locations.
- Scope and explicit non-goals.
- Dependencies and affected scenes.
- Proposed design and alternatives.
- Risk and rollback plan.
- File-level change plan.
- Test plan.
- Acceptance criteria.
- Definition of done.
- Required approval boundary.

Use these statuses:

- `DISCOVERY_REQUIRED`
- `AUDIT_IN_PROGRESS`
- `DESIGN_READY`
- `READY_FOR_IMPLEMENTATION`
- `IMPLEMENTATION_IN_PROGRESS`
- `VALIDATION_REQUIRED`
- `READY_FOR_REVIEW`
- `READY_FOR_MERGE`
- `REPAIR_REQUIRED`
- `BLOCKED`
- `RELEASED`

A status must reflect evidence, not optimism.

### Suggested delivery sequence

1. **Baseline and lineage:** reconcile GitHub source, Vercel deployment files, routes, commits and project configuration.
2. **Scene audit:** assess all twelve scenes, preserving scene-specific identity.
3. **Shared foundations:** establish parameter schemas, control primitives, resource lifecycle, audio transport and project serialization.
4. **Correctness repairs:** reaction-diffusion verification, audio duration and memory behavior, rendering lifecycle and mobile defects.
5. **Composition UX:** layer stack, inspector, modulation and preset workflows.
6. **Pack foundations:** HDR/distortion, Three.js/3D, glitch, material morphology.
7. **Scene refinement:** apply only relevant capabilities to each scene.
8. **Validation and release:** run visual, numerical, accessibility, performance, mobile and regression tests.

Do not begin a broad visual rewrite before lineage and shared-system dependencies are understood.

## 17. Required inspectable reasoning record

Do not expose private chain-of-thought. Produce a concise, auditable decision record:

```text
Evidence
→ Literal observation
→ Question / uncertainty
→ Candidate interpretations
→ Rejected alternatives and reasons
→ Selected interpretation
→ Confidence and limitations
→ Affected graph nodes
→ Proposed implementation consequence
→ Validation method
→ Decision owner and status
```

Separate facts, assumptions, recommendations and speculation. Keep unresolved questions visible.

## 18. First invocation template

When invoked on Chrysalis, start by declaring:

```json
{
  "project": "Chrysalis Reel Lab",
  "repository": "MelodicBloom/shader-gallery",
  "scope": "chrysalis-reel-lab/",
  "mode": "audit|design|implementation|validation",
  "target_scenes": [],
  "device_targets": ["mobile", "desktop"],
  "approval_boundary": "read-only unless explicitly authorized",
  "deployment_changes_allowed": false,
  "preview_deploys_allowed": true,
  "commit_push_merge_allowed": false
}
```

Then:

1. Establish the exact repository commit and working branch.
2. Inventory source paths, routes, assets, dependencies and tests.
3. Inspect the deployed artifact independently.
4. Reconcile source/deployment lineage before recommending replacement.
5. Record evidence and unknowns.
6. Return the smallest useful work order with acceptance tests.

Never state that a scene, pack, control, simulation, or audio workflow is fixed until its required tests have actually passed.
