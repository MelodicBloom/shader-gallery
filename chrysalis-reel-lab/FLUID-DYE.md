# Fluid dye engine

Original WebGL2 stable-fluids module: `fluid-dye.js`. No build step and no network requests.

The visual principle is a full-viewport dye field that blooms from pointer motion, with curl, pressure projection, and dissipation. Implementation is original Chrysalis code. No third-party fluid or cursor library is bundled.

## Drop-in

```html
<canvas data-fluid-dye data-backdrop="dark" data-mandala="mandala.jpg"
        data-palette="#e8c87a,#7c3aed,#22d3ee,#e879c6"
        style="position:fixed;inset:0;width:100%;height:100%"></canvas>
<script src="fluid-dye.js"></script>
```

Or:

```js
FluidDye.mount(canvas, {
  palette, splatRadius, splatForce, curl, dissipation,
  backdrop, mandala
});
```

The canvas uses `pointer-events: none` so clicks pass through. `prefers-reduced-motion` keeps the field nearly still.

## Numerics

Operator split: splat → curl → vorticity confinement → divergence → Jacobi pressure → gradient subtract → advect velocity → advect dye.

`advectScale` (optional) switches advection from the legacy texel-scaled step to a UV step so dye actually travels with the pointer. Ink Bloom and Solstice Fluid use MacCormack advection, a full-resolution dye buffer, and a clamped unsharp display so filaments stay crisp without halos. Highlight rolloff keeps dye off near-white.

Half-float colour buffers when `EXT_color_buffer_float` is present; otherwise RGBA8. Context loss is handled with restore.

Adaptive DPR starts at `min(devicePixelRatio, 2)`, steps down when frame time stays over 20 ms, floors at 0.75, and caps the drawing buffer near 2.2 megapixels.
