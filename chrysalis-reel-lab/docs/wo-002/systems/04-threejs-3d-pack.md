# Shared System 04 — Three.js / 3D Spatial Pack

**Epistemic status:** `proposed` (integrating Production's `three-lab.js` r188 stage with the parallel versioned package `MelodicBloom/chrysalis-spatial-engine`).
**Scope boundary:** Loaded **only** by scenes that genuinely require 3D scene graph, camera, depth, or physical meshes (`orb-fractal`, `marble-voyage`, optional 3D geometry layers in `shader-stack` and `mandala-planet`). Pure 2D/raymarched scenes (`ink-bloom`, `solstice-fluid`, `chrysalis-dither-shift`, `tunnel`) must **not** import Three.js.

## 1. Relationship to `MelodicBloom/chrysalis-spatial-engine`
A separate versioned repository (`MelodicBloom/chrysalis-spatial-engine`) is being built concurrently in two phases:
- **v0.1 (Procedural Core):** Blender Geometry Nodes-inspired composable graph with fields, parametric geometry, instancing, curves & spline deformation, physical materials, lights & shadows, environment maps, cameras, and asset/texture loading.
- **v0.2 (Volumetric & Dynamic):** SDF primitives with CSG operations, mesh deformation, GPU/instanced particle systems, and keyframe/spring animation systems.

Because `chrysalis-spatial-engine` delivers a **provisional** node and parameter schema before WO-002 is ratified, System 04 defines a strict **`SpatialEngineAdapter`** (`systems/schema/types.ts`) so Chrysalis Reel Lab can:
1. **Inspect & validate** the spatial engine's provisional schema against `systems/schema/parameter.schema.json`.
2. **Adopt natively** if fields match (`id`, `label`, `type`, `min/max/step/unit`, `default`, `tier`, `modulatable`, `safeRange`), or **reconcile via thin adapter** without allowing any scene to reach into Three.js internals directly.
3. **Pin exact semver** per scene so upgrades are controlled and testable.

## 2. Included Capabilities & Modules
1. **`spatial.stage`:** Three.js r188 `WebGLRenderer` (linear working space, `PMREMGenerator` + `RoomEnvironment` or HDRI IBL, shadow map management, explicit `webglcontextlost` recovery, full geometry/material/texture/RT disposal).
2. **`spatial.geometry-graph`:** Composable procedural geometry nodes (parametric surfaces, curve/spline sweep & deformation, `InstancedMesh` field-driven scattering, SDF/CSG in v0.2) outputting typed `geometry` ports.
3. **`spatial.camera-rig`:** Orbit, rail, dolly, tilt-parallax, and spring-damped camera controllers with `prefers-reduced-motion` dampening.
4. **`spatial.lighting-env`:** Directional/point/area rigs + procedural studio/mandala PMREM environment maps + calibrated exposure (never fighting **03 HDR & Optical Pack** tone mapping).
5. **`spatial.physics-bridge` (optional plugin):** Clean lifecycle wrapper around `vendor/rapier.mjs` (Apache-2.0) for `marble-voyage` (strict fixed timestep `1/60s` with accumulator clamp, zero NaN body states, explicit `world.free()` on unmount).

## 3. Prerequisite Lineage Repair
Before any Git-based preview or build uses System 04, the **12 missing vendor files** (`vendor/addons/**` + `vendor/rapier.mjs`) must be reconciled from Production `dpl_E22H1pAGYrCU6ZTMkRPgaNu2rKeH` or pinned via explicit npm/vendor manifest with checksums.

## 4. Quality Tiers
- `low`: `dprMax: 1.0`, shadows disabled or 512px PCF, instance cap `<= 256`, transmission resolution 0.5×.
- `balanced`: `dprMax: 1.5`, 1024px PCFSoft shadows, instance cap `<= 1024`, 1-pass transmission.
- `high`: `dprMax: 2.0`, 2048px shadows, instance cap `<= 4096`, full PMREM + physical clearcoat/iridescence.
- `ultra`: `dprMax: 2.0`, 4096px shadows, multi-bounce env probes (desktop only).

## 5. Validation Tests, DoD & DoF
- **Tests:** `SpatialEngineAdapter.validateCompatibility()` green on all v0.1 nodes; zero `renderer.info.memory.geometries` / `textures` leak after 10 mount/unmount cycles; context-loss restore test; zero vendor 404s; fixed-timestep physics determinism test.
- **Definition of Done:** Adapter verified against `chrysalis-spatial-engine` v0.1; `orb-fractal` and `marble-voyage` run on shared stage without vendor 404s or memory leaks.
- **Definition of Failure:** Scenes importing raw Three.js internals bypassing the pack interface, undisposed GPU buffers, or missing vendor addons in Git.
