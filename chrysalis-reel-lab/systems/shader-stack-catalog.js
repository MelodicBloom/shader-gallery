/**
 * Step 0 modifier vocabulary restored as typed layers.
 * 51 Step 0 modifiers + Gray–Scott + Amber Lens.
 */

import { makeEffect } from "./parameter-registry.js";

export const MODIFIERS = [
  ["kaleido", "Kaleidoscope symmetry", "Symmetry & warp", "geometry.kaleido"],
  ["warp", "FBM domain warp", "Symmetry & warp", "geometry.warp"],
  ["polar", "Polar tunnel", "Symmetry & warp", "geometry.polar"],
  ["swirl", "Swirl", "Symmetry & warp", "geometry.swirl"],
  ["bulge", "Bulge / pinch", "Symmetry & warp", "geometry.bulge"],
  ["slit", "Slit-scan smear", "Symmetry & warp", "geometry.slit"],
  ["ripple", "Sine ripple", "Symmetry & warp", "geometry.ripple"],
  ["sort", "Pixel sort melt", "Symmetry & warp", "geometry.sort"],
  ["glitch", "Glitch slices", "Symmetry & warp", "geometry.glitch"],
  ["portal", "Impossible geometry portal", "Symmetry & warp", "geometry.portal"],
  ["flute", "Fluted glass", "Glass & light", "optical.flute"],
  ["refr", "Refraction", "Glass & light", "optical.refr"],
  ["chroma", "Chromatic split", "Glass & light", "optical.chroma"],
  ["mag", "Magnify lens", "Glass & light", "optical.mag"],
  ["blur", "Blur glow", "Glass & light", "optical.blur"],
  ["zoom", "Radial zoom blur", "Glass & light", "optical.zoom"],
  ["bloom", "Bloom bright-pass", "Glass & light", "optical.bloom"],
  ["film", "Thin-film iridescence", "Glass & light", "mat.thin-film"],
  ["caustic", "Caustic water", "Glass & light", "optical.caustic"],
  ["anam", "Anamorphic flare", "Glass & light", "optical.anam"],
  ["tilt", "Tilt-shift focus", "Glass & light", "optical.tilt"],
  ["lens", "Glass lens (drag / pinch)", "Glass & light", "optical.lens"],
  ["extrude", "Luminance extrusion", "Relief & print", "geometry.extrude"],
  ["emboss", "Edge emboss", "Relief & print", "relief.emboss"],
  ["sobel", "Sobel neon edge", "Relief & print", "relief.sobel"],
  ["half", "Halftone", "Relief & print", "print.half"],
  ["dot", "Dot matrix", "Relief & print", "print.dot"],
  ["wire", "Wireframe", "Relief & print", "print.wire"],
  ["bayer", "Bayer duotone", "Relief & print", "print.bayer"],
  ["poster", "Posterize", "Relief & print", "print.poster"],
  ["pixel", "Pixelate", "Relief & print", "print.pixel"],
  ["feed", "Chromatic feedback", "Relief & print", "signal.feedback-echo"],
  ["clock", "Clockwork iris", "Mechanical", "geometry.clock"],
  ["iso", "Isometric extrusion", "Mechanical", "geometry.iso"],
  ["louvre", "Louvre blinds", "Mechanical", "geometry.louvre"],
  ["voro", "Voronoi fracture", "Mechanical", "geometry.voro"],
  ["thermal", "Thermal erosion", "Elemental", "field.thermal"],
  ["ink", "Ink wash", "Elemental", "field.ink"],
  ["curl", "Curl-noise smoke", "Elemental", "field.curl"],
  ["fluid", "Fluid memory dye", "Elemental", "field.fluid"],
  ["braid", "Fusion braid conductor", "Elemental", "field.braid"],
  ["hdr", "HDR tonemap", "HDR & grade", "hdr.tonemap"],
  ["exposure", "Exposure", "HDR & grade", "hdr.exposure"],
  ["huecyc", "Hue cycle", "HDR & grade", "grade.huecyc"],
  ["satcon", "Saturation / contrast", "HDR & grade", "grade.satcon"],
  ["clarity", "Clarity / unsharp", "HDR & grade", "grade.clarity"],
  ["vibrance", "Vibrance", "HDR & grade", "grade.vibrance"],
  ["temp", "Temperature", "HDR & grade", "grade.temp"],
  ["gradmap", "Gradient map", "HDR & grade", "grade.gradmap"],
  ["grain", "Film grain", "HDR & grade", "grade.grain"],
  ["vignette", "Vignette", "HDR & grade", "grade.vignette"],
];

export const STEP0_PRESETS = {
  "Prism Bloom": { kaleido: 0.34, warp: 0.14, film: 0.3, bloom: 0.34, zoom: 0.12, chroma: 0.3, flute: 0.22, refr: 0.45, caustic: 0.18, anam: 0.22, clarity: 0.45, satcon: 0.3, huecyc: 0.1, vibrance: 0.3, hdr: 0.58, exposure: 0.5, emboss: 0.26, ripple: 0.12 },
  "Kaleido Cathedral": { kaleido: 0.92, extrude: 0.55, film: 0.5, bloom: 0.55, emboss: 0.45, clarity: 0.6, satcon: 0.55, chroma: 0.35, zoom: 0.25, hdr: 0.45, exposure: 0.55, vignette: 0.4 },
  "Liquid Film": { warp: 0.55, film: 0.72, curl: 0.28, caustic: 0.22, bloom: 0.28, chroma: 0.32, zoom: 0.12, satcon: 0.22, huecyc: 0.12, clarity: 0.28, exposure: 0.5 },
  "Warp Garden": { warp: 0.7, swirl: 0.55, bulge: 0.5, ripple: 0.65, kaleido: 0.35, film: 0.45, bloom: 0.45, satcon: 0.6, vibrance: 0.6, huecyc: 0.35, exposure: 0.55 },
  Mechanical: { clock: 0.85, iso: 0.6, louvre: 0.55, voro: 0.5, extrude: 0.5, emboss: 0.5, flute: 0.25, chroma: 0.3, clarity: 0.5, satcon: 0.45, exposure: 0.55 },
  Cinematic: { anam: 0.85, zoom: 0.45, bloom: 0.55, caustic: 0.35, flute: 0.5, refr: 0.6, chroma: 0.5, blur: 0.4, sobel: 0.25, film: 0.35, hdr: 0.55, exposure: 0.54, vignette: 0.45 },
  Elemental: { ink: 0.35, thermal: 0.45, curl: 0.6, caustic: 0.75, warp: 0.5, film: 0.4, bloom: 0.4, chroma: 0.3, hdr: 0.5, exposure: 0.6, vibrance: 0.55, grain: 0.25 },
  Euphoria: { swirl: 0.6, bulge: 0.45, chroma: 0.7, feed: 0.5, kaleido: 0.45, film: 0.6, bloom: 0.6, huecyc: 0.55, vibrance: 0.8, satcon: 0.6, hdr: 0.6, blur: 0.3, exposure: 0.55 },
  "Feedback Echo": { feed: 0.88, polar: 0.4, ripple: 0.45, chroma: 0.65, zoom: 0.5, bloom: 0.5, anam: 0.45, huecyc: 0.4, exposure: 0.55 },
  "AgX Punchy": { hdr: 0.92, exposure: 0.6, clarity: 0.6, vibrance: 0.75, satcon: 0.6, film: 0.35, bloom: 0.4, flute: 0.35, chroma: 0.3, vignette: 0.35 },
  "ACES Cinema": { hdr: 0.88, exposure: 0.55, anam: 0.6, clarity: 0.45, bloom: 0.45, vignette: 0.55, grain: 0.32, temp: 0.57, satcon: 0.4 },
  "Nordic Editorial": { hdr: 0.72, exposure: 0.64, vibrance: 0.3, temp: 0.36, clarity: 0.4, satcon: 0.3, vignette: 0.28, grain: 0.18, emboss: 0.3 },
  Noir: { hdr: 0.78, gradmap: 0.88, clarity: 0.65, grain: 0.55, vignette: 0.65, exposure: 0.5, emboss: 0.45, satcon: 0.35 },
  "Duotone Pop": { gradmap: 0.32, vibrance: 0.08, clarity: 0.28, hdr: 0.3, pixel: 0.08, kaleido: 0.22, satcon: 0.08, exposure: 0.58 },
  "Vintage Print": { poster: 0.5, grain: 0.68, temp: 0.7, vignette: 0.55, hdr: 0.55, half: 0.35, emboss: 0.35, exposure: 0.55 },
  "Tilt Diorama": { tilt: 0.88, clarity: 0.4, vibrance: 0.28, satcon: 0.22, bloom: 0.28, hdr: 0.45, exposure: 0.52 },
  "Warp Melt": { slit: 0.7, ripple: 0.75, sort: 0.65, curl: 0.55, warp: 0.6, chroma: 0.5, blur: 0.3, mag: 0.45, film: 0.4, exposure: 0.55 },
  "Print Shop": { half: 0.45, dot: 0.35, bayer: 0.4, wire: 0.28, sobel: 0.32, glitch: 0.2, emboss: 0.35, satcon: 0.18, exposure: 0.52 },
  "Glass Lens": { lens: 0.92, film: 0.38, bloom: 0.4, chroma: 0.35, clarity: 0.5, satcon: 0.32, caustic: 0.25, hdr: 0.5, exposure: 0.5 },
  "Fluid Memory": { fluid: 0.85, curl: 0.45, warp: 0.3, film: 0.25, bloom: 0.25, chroma: 0.35, feed: 0.3, satcon: 0.3, hdr: 0.55, exposure: 0.5 },
  "Impossible Portal": { portal: 0.92, kaleido: 0.3, extrude: 0.3, emboss: 0.3, zoom: 0.22, bloom: 0.42, film: 0.35, satcon: 0.35, hdr: 0.5, exposure: 0.5 },
  "Fusion Braid": { braid: 0.95, film: 0.3, bloom: 0.28, zoom: 0.08, chroma: 0.35, satcon: 0.32, huecyc: 0.18, hdr: 0.5, exposure: 0.5 },
};

export const PALETTES = {
  "Prism Bloom": ["#0d0221", "#6d28d9", "#ec4899", "#a5f3fc"],
  "Kaleido Cathedral": ["#0a0618", "#2a0a5e", "#c9a227", "#f7e3ae"],
  "Liquid Film": ["#04141a", "#0f5a6e", "#3fb8d8", "#e8f5d0"],
  "Warp Garden": ["#04140c", "#14532d", "#e879c6", "#fef9c3"],
  Mechanical: ["#0a0618", "#2a0a5e", "#e0aa3e", "#f7e3ae"],
  "Warp Melt": ["#14040f", "#8a1450", "#e879c6", "#7dd8e8"],
  Elemental: ["#04140c", "#14532d", "#c9a227", "#e8f5d0"],
  Cinematic: ["#04141a", "#0f5a6e", "#c94f7e", "#e8f0e9"],
  "AgX Punchy": ["#050310", "#3a0a6e", "#e879c6", "#ffe9a8"],
  "ACES Cinema": ["#041018", "#0f3a4a", "#c94f7e", "#f2e6cf"],
  "Nordic Editorial": ["#0a1218", "#35586e", "#9fc4d8", "#f4f7f5"],
  Noir: ["#050505", "#2a2a30", "#8a8a96", "#ffffff"],
  "Duotone Pop": ["#12042e", "#5b21b6", "#f59e0b", "#fff7d6"],
  "Vintage Print": ["#1a0f08", "#7a4a22", "#d8a86a", "#f7ead2"],
  Euphoria: ["#0d0221", "#6d28d9", "#ec4899", "#a5f3fc"],
  "Tilt Diorama": ["#04140c", "#166534", "#facc15", "#fef9c3"],
  "Feedback Echo": ["#050818", "#1d2a8a", "#3fb8d8", "#c9f2ff"],
  "Print Shop": ["#0a0618", "#3a3550", "#b8b0cc", "#f4eefc"],
  "Glass Lens": ["#04141a", "#0f5a6e", "#7dd8e8", "#ffffff"],
  "Fluid Memory": ["#0d0221", "#3a0a6e", "#3fb8d8", "#e879c6"],
  "Impossible Portal": ["#0a0618", "#2a0a5e", "#e0aa3e", "#a5f3fc"],
  "Fusion Braid": ["#14040f", "#8a1450", "#f59e0b", "#7dd8e8"],
  "Turing Coral": ["#062a2a", "#0d4a46", "#ff5a76", "#f4eefc"],
  "Amber Lens": ["#1a0b08", "#A83319", "#C7724E", "#f3d2b8"],
  "Clean Mandala": ["#050310", "#3a2048", "#e879c6", "#f4eefc"],
};

export const PALMIX = {
  "Prism Bloom": 0.1, "Kaleido Cathedral": 0.16, "Liquid Film": 0.14, "Warp Garden": 0.12,
  Mechanical: 0.3, "Warp Melt": 0.22, Elemental: 0.2, Cinematic: 0.18, "AgX Punchy": 0.14, "ACES Cinema": 0.16,
  "Nordic Editorial": 0.14, Noir: 0.42, "Duotone Pop": 0.28, "Vintage Print": 0.3, Euphoria: 0.14,
  "Tilt Diorama": 0.12, "Feedback Echo": 0.18, "Print Shop": 0.45, "Glass Lens": 0.1, "Fluid Memory": 0.14,
  "Impossible Portal": 0.16, "Fusion Braid": 0.14, "Turing Coral": 0.08, "Amber Lens": 0.08, "Clean Mandala": 0.02,
};

export const TONEMAP_FOR = {
  "AgX Punchy": "agx", "ACES Cinema": "aces", "Nordic Editorial": "neutral", Noir: "aces",
  "Duotone Pop": "reinhard", "Vintage Print": "uchimura", Euphoria: "agx", "Tilt Diorama": "uchimura",
  "Prism Bloom": "agx", "Kaleido Cathedral": "aces", "Liquid Film": "aces",
  "Turing Coral": "aces", "Amber Lens": "aces", "Clean Mandala": "neutral",
};

function amountParam(def = 0) {
  return { id: "amount", label: "Amount", type: "float", default: def, min: 0, max: 1, step: 0.01, tier: "essential" };
}

export function modifierEffects() {
  return MODIFIERS.map(([key, label, group, effectId]) =>
    makeEffect({
      id: effectId,
      pack: group.startsWith("HDR") ? "hdr-optical" : group.startsWith("Glass") ? "hdr-optical" : "composition",
      kind: "effect",
      parameters: [
        { ...amountParam(key === "exposure" || key === "temp" ? 0.5 : 0), label },
        ...(key === "kaleido" ? [{ id: "segments", label: "Segments", type: "int", default: 12, min: 3, max: 24, step: 1, tier: "advanced" }] : []),
      ],
    }),
  );
}

export function slug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
