#version 300 es
// raymarch-v12.glsl — Materials v17 shared raymarched audiovisualizer engine
// (filename kept for host compatibility).
// ONE WebGL2 fragment program for every world: identity comes from data
// (form family + morph target + palette + optics + seed + world number),
// per CONTRACT.md. v13 adds a deterministic per-world variant (gVar, hashed
// from u_world + u_seed): anisotropic scale, integer harmonic lobing,
// domain-warp frequency/phase, orientation offsets and in-form parameter
// variation (petal/groove/bead counts, Voronoi/planet/data-cell scales,
// crystal cuts, molecule radii, droplet layout, ...) so worlds sharing a
// form family no longer read as the same shape recoloured. Eight new form
// families (28 gyroid-lattice, 29 helix-coil, 30 star-prism, 31 nested-
// shells, 32 crystal-cluster, 33 wave-ribbon, 34 lotus-bud, 35 spiro-
// torus) join the original 28. Identity is host-authored per world via
// u_identity (motif 0..18 + strength + optical character 0..6 + texture
// scale): the motif layer (voronoi / ribbed / glitch / cloud / petal /
// sacred geometry / kaleido / lattice / chladni / marbling / spiral /
// agate / scales / eye / feather / ui / foil) is drawn in object space
// in the world's own palette and suppresses the generic lobing/etch so
// it leads. Baseline optics are gated by optical character — matte
// worlds stay matte, film/grating/glint/SSS/metal/glass baselines only
// appear for the matching character; authored optics are always
// honoured. u_deform + u_respond drive six travelling deformation
// modes (ripple / vortex / bloom / fracture / melt / kaleido fold),
// each scaled by the world's elastic/brittle/fluid response, envelope
// ~2.5 s from wave arrival; tunnel is exempt except a gentle ripple.
// Tunnel (21) keeps its readable prism; glass-marble (27) stays
// near-spherical; all variation/deformation amplitudes are bounded so
// object forms still fit the r<1.62 bounding sphere. Unset identity /
// deform uniforms default to motif 0 / matte / no deformation.
// v17: dedicated material motifs 31-41 (tiger-eye chatoyancy, anodized
// Ti oxide field, brushed steel, concrete, woodgrain, polished marble,
// bismuth hopper, gold-foil crinkle, morpho multilayer, bubble membrane,
// moonstone adularescence) on material form 36 (slab/cabochon/sheet/
// shell/hopper by motif); Motif engine fields roughMap/sssCol/filmNmField/
// anisoDir+Amt/emisCol/coat/f0/transAmt/aoMul; anisotropic GGX + sheen +
// clearcoat lobes; transmission=0 when metal>0.5; emissive default 0 for
// dedicated motifs (hi no longer glows); morph suppressed motif>=18.
// All 37 form families are real signed-distance fields, sphere-traced with
// tetrahedron normals, soft shadows, 5-tap AO and depth fog. Optics are
// analytic approximations (GGX / Schlick-from-IOR / thin-film + Bragg-Snell /
// grating / dispersion / SSS wrap+backlight / Beer-Lambert / Voronoi glints)
// with RGB wavelength proxies — not spectral path tracing. See
// README-shader.md for formulas and honest limits.
//
// Audio moves GEOMETRY, not just brightness:
//   lows  -> breathing scale + domain twist/bend (+ shadow/AO depth via shape)
//   mids  -> morph blend form -> formB (topology change), Voronoi cell
//            inflation, fold/branch phase
//   highs -> fractal-noise displacement amplitude (topography), glint
//            density, dispersion split, grating order intensity
// Pointer = movable light + local SDF bulge field. Tap = impulse shockwave
// ring deforming the surface. Form 21 is the raymarched kaleidoscopic
// diamond-facet prism tunnel (reel DhBuDqMsEww equivalent, upgraded to 3D).
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;  // SDF/raymarch positions need highp on mobile
#else
precision mediump float;  // fallback: relief amplitudes are bounded
#endif

in vec2 v_uv;
out vec4 outColor;

uniform vec2  u_resolution;
uniform float u_time;
uniform vec3  u_bands;    // lows / mids / highs, 0..~1.4
uniform vec3  u_map;      // mixer gains
uniform vec3  u_stem;     // per-world stem weights
uniform vec2  u_orbit;    // camera yaw / pitch (drag)
uniform float u_zoom;     // ~0.7..1.8
uniform vec3  u_pointer;  // xy NDC -1..1, z strength 0..1
uniform vec2  u_impulse;  // x seconds since tap (>3 inactive), y strength
uniform int   u_form;
uniform int   u_formB;    // morph target form
uniform float u_seed;
uniform float u_world;    // world number: per-world variant hash input
uniform vec3  u_colA;
uniform vec3  u_colB;
uniform vec3  u_colC;
uniform vec4  u_optics;   // x IOR, y roughness, z metalness/F0, w film nm
uniform vec4  u_optics2;  // x SSS, y grating pitch nm, z dispersion, w glint
uniform int   u_steps;    // raymarch step budget (quality scaling)
uniform float u_glow;
uniform float u_hue;
uniform float u_twist;
uniform vec4  u_identity; // x motif 0..18, y strength 0..1,
                          // z optical character 0 matte, 1 thin-film,
                          // 2 grating, 3 glint/gem, 4 SSS/soft, 5 metal,
                          // 6 glass/dispersion; w texture scale
uniform vec3  u_respond;  // x elastic, y brittle, z fluid (0..1)
uniform vec4  u_deform;   // x mode 0..6, y seconds since wave reached
                          // this world, z strength 0..1, w seed/offset

const float PI  = 3.14159265;
const float TAU = 6.28318531;

// Derived per-frame state (set in main before marching).
float gLow, gMid, gHigh, gMorph, gTime;
vec3  gSeedOff;
bool  gTunnel;            // tunnel-dominant camera/shading this frame
// Per-world variant state (v13, set in main from u_world + u_seed).
vec4  gVar;               // deterministic hash in [0,1)^4
vec3  gAniso;             // anisotropic scale (volume-preserving-ish)
float gLobes;             // integer harmonic lobe count, 3..9
float gVarAmp;            // variation amplitude for the dominant form(s)
mat3  gVarRot;            // variant orientation offset (full)
mat3  gVarRotSoft;        // variant orientation offset (recognisable forms)
// Host-authored identity + deformation state (set in main; zero-safe).
int   gMotif;             // motif id 0..17
float gMotifStr;          // motif strength 0..1
int   gOptChar;           // optical character 0..6
float gTexScale;          // motif texture scale (1 when unset)
vec3  gRespond;           // elastic / brittle / fluid, clamped 0..1
int   gDeformMode;        // 0 none, 1 ripple, 2 vortex, 3 bloom,
                          // 4 fracture, 5 melt, 6 kaleido fold
float gDeformPhase;       // seconds since the wave reached this world
float gDeformAmt;         // envelope (~2.5 s) x strength, 0..1
float gDeformFactor;      // per-world response factor for the mode
float gDeformSeed;
float gDeformDir;         // +/-1 from the deform seed
float gKaleidoN;          // fold sector count for mode 6
vec2  gDripXZ;            // melt drip centre offset from the seed

// ---------------------------------------------------------------- utilities
float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
vec3 hash33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

// Cheap decorrelated sub-variants: golden-ratio stepping through salts
// gives each parameter its own deterministic value from the one gVar hash
// without another hash call in the march hot path.
float vPick(float salt) {
  return fract(gVar.x * 12.9898 + gVar.y * 78.233 + gVar.z * 37.719
             + gVar.w * 17.171 + salt * 0.61803399);
}
// How much shape variation a form tolerates before it stops reading as
// itself: tunnel none, glass-marble a whisper (near-spherical), butterfly
// / ui-slab gentle, flat discs moderate, everything else full.
float varAmpOf(int form) {
  if (form == 21) return 0.0;
  if (form == 27) return 0.25;
  if (form == 36) return 0.0;  // material slab: no shape variation
  if (form == 17 || form == 18) return 0.45;
  if (form == 3 || form == 14 || form == 23 || form == 30) return 0.60;
  return 1.0;
}
// Face-on forms carry their pattern in the xy plane (fold/motif axis z);
// everything else is organised around the y axis (xz plane).
bool faceXYForm(int form) {
  return form == 11 || form == 17 || form == 18 || form == 21
      || form == 23 || form == 24 || form == 30 || form == 36;
}
int domForm() { return gMorph < 0.5 ? u_form : u_formB; }
// Shared SDF/albedo parameters (must agree between geometry and pattern).
float pMandalaPetals() { return 7.0 + floor(vPick(1.0) * 7.0); }   // 7..13
float pVoroShell()     { return mix(2.15, 3.15, vPick(2.0)); }
float pVoroShatter()   { return mix(1.55, 2.35, vPick(3.0)); }
float pTorusGrooves()  { return 24.0 + floor(vPick(4.0) * 25.0); } // 24..48
float pDataCell()      { return mix(0.28, 0.42, vPick(5.0)); }
float pReliefPetals()  { return 8.0 + floor(vPick(6.0) * 9.0); }   // 8..16
float pPortalBeads()   { return 8.0 + floor(vPick(7.0) * 9.0); }   // 8..16
float pJellyTent()     { return 5.0 + floor(vPick(8.0) * 5.0); }   // 5..9
float pCrystalCutA()   { return mix(1.16, 1.38, vPick(15.0)); }
float pCrystalCutB()   { return mix(0.74, 0.86, vPick(16.0)); }
float pCrystalCutC()   { return mix(0.66, 0.80, vPick(17.0)); }
float pCrystalCutD()   { return mix(0.70, 0.84, vPick(18.0)); }
float pPaperStep()     { return mix(0.085, 0.14, vPick(19.0)); }
float pPlanetFreq()    { return mix(1.80, 2.55, vPick(20.0)); }
float pMolCentre()     { return mix(0.30, 0.38, vPick(28.0)); }
float pButterflyScale(){ return mix(0.92, 1.06, vPick(29.0)); }

vec2 rot2(vec2 p, float a) {
  float c = cos(a), s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}
vec3 rotY(vec3 p, float a) { p.xz = rot2(p.xz, a); return p; }
vec3 rotX(vec3 p, float a) { p.yz = rot2(p.yz, a); return p; }
vec3 rotZ(vec3 p, float a) { p.xy = rot2(p.xy, a); return p; }
// Rotation matrices matching rotY/rotX (column-major), built once in main
// so the variant orientation costs a mat3 multiply, not trig, per map().
mat3 rotYMat(float a) {
  float c = cos(a), s = sin(a);
  return mat3(c, 0.0, s,  0.0, 1.0, 0.0,  -s, 0.0, c);
}
mat3 rotXMat(float a) {
  float c = cos(a), s = sin(a);
  return mat3(1.0, 0.0, 0.0,  0.0, c, s,  0.0, -s, c);
}
float sdSeg2(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}

// Hue rotation (YIQ-space rotation, cheap and stable).
vec3 hueRot(vec3 col, float a) {
  const vec3 k = vec3(0.57735027);
  float c = cos(a);
  return col * c + cross(k, col) * sin(a) + k * dot(k, col) * (1.0 - c);
}
// Cosine palette (iq): spectral tint generator for grating/dispersion/film.
vec3 cosPal(float t) {
  return 0.5 + 0.5 * cos(TAU * (t + vec3(0.00, 0.33, 0.67)));
}

// ------------------------------------------------------------- noise fields
// Trilinear value noise; fbm with <=4 octaves (map budget). Rotation-ish
// octave offsets break axis alignment without a matrix multiply per octave.
float vnoise(vec3 p) {
  vec3 ip = floor(p), fp = fract(p);
  vec3 u = fp * fp * (3.0 - 2.0 * fp);
  float n000 = hash13(ip);
  float n100 = hash13(ip + vec3(1, 0, 0));
  float n010 = hash13(ip + vec3(0, 1, 0));
  float n110 = hash13(ip + vec3(1, 1, 0));
  float n001 = hash13(ip + vec3(0, 0, 1));
  float n101 = hash13(ip + vec3(1, 0, 1));
  float n011 = hash13(ip + vec3(0, 1, 1));
  float n111 = hash13(ip + vec3(1, 1, 1));
  return mix(mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
             mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y), u.z);
}
float fbm3(vec3 p) {
  float f = 0.5 * vnoise(p);
  p = p * 2.03 + vec3(1.7, 9.2, 4.1);
  f += 0.25 * vnoise(p);
  p = p * 2.01 + vec3(8.3, 2.8, 6.5);
  f += 0.125 * vnoise(p);
  return f / 0.875;
}
float fbm4(vec3 p) {
  float f = 0.5 * vnoise(p);
  p = p * 2.03 + vec3(1.7, 9.2, 4.1);
  f += 0.25 * vnoise(p);
  p = p * 2.01 + vec3(8.3, 2.8, 6.5);
  f += 0.125 * vnoise(p);
  p = p * 2.02 + vec3(3.9, 7.1, 1.3);
  f += 0.0625 * vnoise(p);
  return f / 0.9375;
}

// 3D Voronoi (Worley): returns (F1, F2, cellIdHash, F2-F1 edge distance).
// Only evaluated by the forms/patterns that need it (1, 19, 26, glints).
vec4 voro(vec3 p) {
  vec3 ip = floor(p), fp = fract(p);
  float f1 = 8.0, f2 = 8.0;
  vec3 id = vec3(0.0);
  for (int k = -1; k <= 1; k++)
  for (int j = -1; j <= 1; j++)
  for (int i = -1; i <= 1; i++) {
    vec3 g = vec3(float(i), float(j), float(k));
    vec3 o = hash33(ip + g);
    vec3 r = g + o - fp;
    float d = dot(r, r);
    if (d < f1) { f2 = f1; f1 = d; id = ip + g; }
    else if (d < f2) { f2 = d; }
  }
  f1 = sqrt(f1); f2 = sqrt(f2);
  return vec4(f1, f2, hash13(id + gSeedOff), f2 - f1);
}

// ---------------------------------------------------------------- SDF atoms
float sdSphere(vec3 p, float r) { return length(p) - r; }
float sdEllipsoid(vec3 p, vec3 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-5);
}
float sdRoundBox(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}
float sdCapsule(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}
// Tapered capsule (round-cone approximation; exact enough at these radii).
float sdTaper(vec3 p, vec3 a, vec3 b, float r1, float r2) {
  vec3 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - mix(r1, r2, h);
}
float sdTorusY(vec3 p, float R, float r) {  // ring in xz plane
  return length(vec2(length(p.xz) - R, p.y)) - r;
}
float sdTorusZ(vec3 p, float R, float r) {  // ring in xy plane, facing +z
  return length(vec2(length(p.xy) - R, p.z)) - r;
}
float sdOcta(vec3 p, float s) {
  vec3 q = abs(p);
  return (q.x + q.y + q.z - s) * 0.57735027;
}
// Tetrahedron with vertices (±1,±1,±1) of even parity, face distance s/√3.
float sdTetra(vec3 p, float s) {
  float d = max(max(-p.x - p.y - p.z, -p.x + p.y + p.z),
                max( p.x - p.y + p.z,  p.x + p.y - p.z));
  return (d - s) * 0.57735027;
}
// Polynomial smooth-min (iq): metaball / organic union.
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
// Kaleidoscope polar fold in the xy plane: n wedges around z, phase offset.
vec3 polarFoldXY(vec3 p, float n, float phase) {
  float r = length(p.xy);
  float a = atan(p.y, p.x) - phase;
  float sec = TAU / n;
  a = mod(a, sec) - 0.5 * sec;
  return vec3(cos(a) * r, sin(a) * r, p.z);
}
// Kaleidoscope polar fold in the xz plane: n wedges around y.
vec3 polarFoldXZ(vec3 p, float n, float phase) {
  float r = length(p.xz);
  float a = atan(p.z, p.x) - phase;
  float sec = TAU / n;
  a = mod(a, sec) - 0.5 * sec;
  return vec3(cos(a) * r, p.y, sin(a) * r);
}

// Cheap fracture field (no Voronoi in the march): nodal lines of three
// warped plane-wave families are the cracks, their product is a smooth
// per-plate buckling sign. Returns (crack mask 0..1, plate -1..1); the
// mask widens with amt so cracks visibly open as the wave passes.
// Shared by map() (groove + plate offset) and shade() (dark seams).
vec2 crackField(vec3 q, float amt) {
  vec3 d1 = normalize(vec3(0.83, 0.41, 0.37) + (gVar.xyz - 0.5) * 0.5);
  vec3 d2 = normalize(vec3(-0.35, 0.88, 0.32) + (gVar.yzx - 0.5) * 0.5);
  vec3 d3 = normalize(vec3(0.28, -0.44, 0.85) + (gVar.zxy - 0.5) * 0.5);
  float ph = gDeformSeed * 3.7 + gVar.w * TAU;
  float a = sin(dot(q, d1) * 3.1 * gTexScale + ph
              + 0.7 * sin(dot(q, d2) * 2.2));
  float b = sin(dot(q, d2) * 2.7 * gTexScale - ph * 1.3
              + 0.7 * sin(dot(q, d3) * 2.0));
  float c = sin(dot(q, d3) * 3.7 * gTexScale + ph * 0.6);
  float nodal = min(abs(a), min(abs(b), abs(c)));
  float width = mix(0.05, 0.34, clamp(amt, 0.0, 1.0));
  float mask = 1.0 - smoothstep(0.0, width, nodal);
  return vec2(mask * mask, a * b * c);
}

// Tunnel section twist: deliberately bounded. The generic domain twist
// (u_twist ~1 + lows) sheared/rotated the diamond section by ~0.97 rad/unit
// and turned nested frames into organic folds at stage aspect; the tunnel
// keeps only a slow breathing rotation, and the twist slider is centred
// at 1 (its stage default) so default presentation stays diamond-up.
float tunnelTwist(float z) {
  return 0.10 * sin(z * 0.45 - gTime * 0.3)
       + (u_twist - 1.0) * 0.15 + gLow * 0.05;
}

// Per-form base orientation (pure rotation) so face-on forms (discs, slabs,
// butterfly, portal) read correctly at orbit (0,0). Shared by SDF + albedo.
vec3 localP(int form, vec3 p) {
  if (form == 21) return p;  // tunnel: no variant reorientation, ever
  if (form == 36) return rotX(rotY(p, 0.10), -0.14);  // material slab face
  // Per-world orientation offset under the form's own pose (soft version
  // for butterfly/ui so they stay instantly recognisable).
  p = (form == 17 || form == 18) ? gVarRotSoft * p : gVarRot * p;
  float osc = 0.22 * sin(gTime * 0.35 + u_seed);
  if (form == 2 || form == 13) return rotX(rotY(p, osc), 0.52);      // knots
  if (form == 3)  return rotX(rotY(p, osc * 0.6), -0.92);             // mandala disc face-on
  if (form == 4)  return rotX(rotY(p, 0.6 + osc + gMid * 0.45), 0.42); // IFS fold phase
  if (form == 5)  return rotX(rotY(p, osc * 1.4), 0.22);              // crystal
  if (form == 6)  return rotX(rotY(p, osc), -0.65);  // axis toward camera: hole reads                    // mobius
  if (form == 7)  return rotX(rotY(p, 0.52 + osc * 0.35), 0.16);      // merkaba star pose
  if (form == 10) return rotX(rotY(p, osc), -0.70);                    // ring torus
  if (form == 11) return rotX(rotY(p, osc * 0.5), 0.34);              // portal
  if (form == 12) return rotX(rotY(p, gTime * 0.18 + osc), 0.35);     // molecule spin
  if (form == 14) return rotX(rotY(p, osc * 0.6), -0.78);             // paper strata top toward camera
  if (form == 17) return rotY(rotX(p, -0.10), osc * 0.8);             // ui slab
  if (form == 20) return rotY(p, 0.34 + osc * 0.7);                   // data bars
  if (form == 23) return rotX(rotY(p, osc * 0.6), 0.28);              // medallion
  if (form == 24) return rotX(rotY(p, osc * 0.4), 0.58);
  if (form == 15) return rotX(rotY(p, 0.38 + osc * 0.5), -0.58);       // origami wing tops toward camera
  if (form == 28) return rotX(rotY(p, osc * 0.7), 0.30);              // gyroid lattice
  if (form == 29) return rotX(rotY(p, osc), 0.38);                    // helix coil
  if (form == 30) return rotX(rotY(p, osc * 0.5), 0.24);              // star prism face-on
  if (form == 31) return rotX(rotY(p, osc * 0.6), 0.34);              // nested shells
  if (form == 32) return rotX(rotY(p, osc * 0.5), 0.20);              // crystal cluster
  if (form == 33) return rotX(rotY(p, osc), -0.62);                   // wave ribbon ring
  if (form == 34) return rotX(rotY(p, osc * 0.5), 0.30);              // lotus bud
  if (form == 35) return rotX(rotY(p, osc), -0.68);                   // spiro torus
  return p;
}

// Merkaba helpers: rotate a tetrahedron so a vertex points +Y (apex-up
// star pose). sdTetra vertices are (±s,±s,±s) even-parity, circumradius
// sqrt(3)*s, so s=0.64 keeps tips (r=1.11) inside the bounding sphere;
// the old s=1.02 put tips at r=1.77, clipped into a folded plane.
vec3 apexUp(vec3 p) { return rotX(rotY(p, 0.78539816), -0.95531662); }
vec2 merkabaPair(vec3 q) {  // (up tetra, down tetra), counter-rotating
  float a = 0.14 * sin(gTime * 0.45) + gMid * 0.30;
  return vec2(sdTetra(apexUp(rotY(q, a)), 0.64),
              sdTetra(apexUp(rotY(-q, -a)), 0.64));
}

// ------------------------------------------------------------ form families
// Every family is a real SDF (some are controlled approximations: ellipsoid,
// tapered capsule, heightfield, torus-knot cross-section — see README).
// Distances from displaced/folded fields are not exact; the marcher uses a
// step-safety factor < 1 to compensate.
float formDistRaw(int form, vec3 p) {
  vec3 q = localP(form, p);
  float t = gTime;

  if (form == 0) {  // planet-sphere: fbm continents / topography
    float pf = pPlanetFreq();
    float disp = (fbm3(q * pf + gSeedOff) - 0.5)
               * mix(0.17, 0.30, vPick(30.0)) * (0.55 + 0.75 * gHigh)
               * (gMotif >= 18 ? 0.10 : 1.0);  // opal: polished cabochon
    float ridge = (fbm3(q * pf * mix(2.1, 2.9, vPick(31.0)) - gSeedOff) - 0.5)
                * 0.05 * gHigh;
    return length(q) - mix(0.90, 0.97, vPick(32.0)) - disp - ridge;
  }
  if (form == 1) {  // voronoi-shell: 3D Voronoi plates, cracks carved
    vec4 v = voro(q * pVoroShell() + gSeedOff);
    float inflate = 0.45 + 0.85 * gMid;                 // mids inflate cells
    float r = mix(0.82, 0.90, vPick(33.0))
            + mix(0.10, 0.19, vPick(34.0)) * v.z * inflate;
    float crack = mix(0.06, 0.11, vPick(35.0)) * exp(-v.w * 16.0);  // groove at F2-F1 ~ 0
    return length(q) - r + crack;
  }
  if (form == 2 || form == 13) {  // torus knots via cross-section strands
    // Curve: axis angle = P*t, tube angle = Q*t. At axis angle th the P
    // passes sit at tube angles (Q/P)*th + k*2PI/P (set-wise), so distance
    // is the min over P strand centres in the (radial, y) cross-section.
    float P = (form == 2) ? 2.0 : 3.0;
    float Q = (form == 2) ? 3.0 : 5.0;
    float R = ((form == 2) ? 0.60 : 0.56) * mix(0.92, 1.06, vPick(36.0));
    float a = ((form == 2) ? 0.29 : 0.35) * mix(0.88, 1.10, vPick(37.0));
    float tube = ((form == 2) ? 0.165 : 0.095) * mix(0.85, 1.18, vPick(38.0));
    tube *= 1.0 + 0.10 * gLow;
    float th = atan(q.z, q.x);
    vec2 cs = vec2(length(q.xz) - R, q.y);
    float alpha = (Q / P) * th + t * 0.12;
    float d = 1e5;
    for (int k = 0; k < 3; k++) {
      if (float(k) >= P) break;
      float ang = alpha + float(k) * TAU / P;
      d = min(d, length(cs - a * vec2(cos(ang), sin(ang))) - tube);
    }
    return d * 0.92;
  }
  if (form == 3) {  // mandala-lathe: revolved petal profile disc
    float r = length(q.xz);
    float ang = atan(q.z, q.x);
    float petals = pMandalaPetals();
    float petal = cos(ang * petals + gMid * 1.5) * 0.5
                + cos(ang * petals * 2.0) * 0.22;
    float edge = mix(0.84, 0.92, vPick(39.0))
               + mix(0.09, 0.16, vPick(40.0)) * petal * smoothstep(0.12, 0.90, r);
    // Filled lathe solid (was a hollow edge ring): top profile domes at the
    // centre, ripples with the petals, fine concentric turning grooves.
    float top = 0.05 + 0.17 * exp(-r * r * 3.2)
              + 0.035 * cos(ang * petals + gMid * 1.5) * smoothstep(0.2, 0.95, r)
              + 0.016 * sin(r * mix(20.0, 34.0, vPick(41.0)) - gMid * 2.0);
    float disc = max(r - edge, max(q.y - top, -0.09 - q.y)) * 0.88;
    float dome = sdEllipsoid(q - vec3(0.0, 0.10, 0.0), vec3(0.30, 0.15, 0.30));
    float bead = sdSphere(polarFoldXZ(q, petals, 0.0)
                          - vec3(0.90, 0.02, 0.0), mix(0.05, 0.08, vPick(42.0)));
    return smin(smin(disc, dome, 0.07), bead, 0.05);
  }
  if (form == 4) {  // fractal-ifs: Menger IFS (3 fold levels), micro-fbm skin
    float ifsS = mix(0.80, 0.92, vPick(43.0));
    vec3 m = q / ifsS;
    float d = sdRoundBox(m, vec3(0.98), 0.02);
    float s = 1.0;
    for (int i = 0; i < 3; i++) {
      vec3 a = mod(m * s, 2.0) - 1.0;
      s *= 3.0;
      vec3 r = abs(1.0 - 3.0 * abs(a));
      float da = max(r.x, r.y), db = max(r.y, r.z), dc = max(r.z, r.x);
      float c = (min(da, min(db, dc)) - 1.0) / s;
      d = max(d, c);
    }
    d *= ifsS;
    d -= (fbm3(q * mix(4.5, 7.5, vPick(44.0)) + gSeedOff) - 0.5)
       * 0.035 * gHigh;  // highs: topography
    return d;
  }
  if (form == 5) {  // crystal-polyhedron: folded half-space intersection
    vec3 a = abs(q);
    float d = max((a.x + a.y + a.z - pCrystalCutA()) * 0.57735027,
                  max(a.x, max(a.y, a.z)) - pCrystalCutB());
    vec3 q2 = rotY(rotX(q, mix(0.45, 0.95, vPick(45.0))),
                   mix(0.6, 1.2, vPick(46.0)));
    vec3 a2 = abs(q2);
    d = max(d, dot(a2, normalize(vec3(1.0, 0.45, 0.25))) - pCrystalCutC());
    d = max(d, dot(a, normalize(vec3(0.3, 1.0, 0.55))) - pCrystalCutD());
    return d;
  }
  if (form == 6) {  // mobius-band: half-twist ring, seam-invariant frame
    float R = mix(0.66, 0.78, vPick(47.0));
    float w = mix(0.23, 0.34, vPick(48.0)) * (1.0 + 0.08 * gMid);
    float th = atan(q.z, q.x);
    vec2 cs = vec2(length(q.xz) - R, q.y);
    vec2 f = rot2(cs, -0.5 * th);            // half twist; |f.x|, f.y^2 seam-safe
    float d = length(vec2(max(abs(f.x) - w, 0.0), f.y))
            - mix(0.030, 0.048, vPick(49.0));
    float bead = sdSphere(vec3(cos(t * 0.5) * R, sin(t * 0.25) * 0.30,
                               sin(t * 0.5) * R), 0.10);
    return min(d, bead);
  }
  if (form == 7) {  // merkaba-star: two counter-rotating tetrahedra + core
    vec2 td = merkabaPair(q);
    float core = min(sdSphere(q, mix(0.14, 0.21, vPick(50.0)) + 0.04 * gLow),
                     sdOcta(q, mix(0.25, 0.35, vPick(51.0))));
    return smin(min(td.x, td.y), core, 0.025);
  }
  if (form == 8) {  // coral-branch: folded capsule tree (abs folds = 4-way)
    vec3 b = q - vec3(0.0, -0.88, 0.0);
    float len = 0.58, rad = 0.125;
    float d = sdTaper(b, vec3(0.0), vec3(0.0, len, 0.0), rad, rad * 0.75);
    float branch = mix(0.32, 0.50, vPick(52.0)) + 0.13 * gMid
                 + 0.04 * sin(t * 0.6);  // mids open canopy
    for (int i = 0; i < 4; i++) {
      if (i % 2 == 0) { b.x = abs(b.x); b.xy = rot2(b.xy, branch); }
      else { b.z = abs(b.z); b.zy = rot2(b.zy, branch * 0.9); }
      b.y -= len;
      len *= mix(0.70, 0.82, vPick(53.0)); rad *= mix(0.66, 0.78, vPick(54.0));
      d = min(d, sdTaper(b, vec3(0.0), vec3(0.0, len, 0.0), rad, rad * 0.7));
      d = min(d, sdSphere(b - vec3(0.0, len, 0.0), rad * 1.25));  // polyp tips
    }
    float rock = sdEllipsoid(q - vec3(0.0, -0.92, 0.0), vec3(0.62, 0.30, 0.62));
    return smin(d, rock, 0.10);
  }
  if (form == 9) {  // jellyfish: shell bell + kaleido-folded tentacle chain
    float pulse = 1.0 + 0.07 * sin(t * 2.2) + 0.09 * gLow;
    vec3 bp = q; bp.xz /= pulse; bp.y *= 2.0 - pulse;
    float bellR = mix(0.68, 0.82, vPick(55.0));
    float bell = sdEllipsoid(bp - vec3(0.0, 0.34, 0.0),
                             vec3(bellR, bellR * mix(0.66, 0.82, vPick(56.0)), bellR));
    bell = max(bell, -sdEllipsoid(bp - vec3(0.0, 0.16, 0.0), vec3(0.63, 0.46, 0.63)));
    vec3 f = polarFoldXZ(q, pJellyTent(), t * 0.08);
    float sway = 0.09 * sin(t * 1.7 + q.y * 2.5);
    float tent = sdTaper(f, vec3(0.48, 0.18, 0.0), vec3(0.56 + sway, -0.30, 0.0), 0.050, 0.040);
    tent = min(tent, sdTaper(f, vec3(0.56 + sway, -0.30, 0.0),
                                vec3(0.44 - sway, -0.72, 0.0), 0.040, 0.028));
    tent = min(tent, sdTaper(f, vec3(0.44 - sway, -0.72, 0.0),
                                vec3(0.52 + sway, -1.04, 0.0), 0.028, 0.016));
    float oral = sdTaper(q, vec3(0.0, 0.12, 0.0), vec3(sway * 0.5, -0.52, 0.0), 0.15, 0.07);
    return smin(bell, min(tent, oral), 0.07);
  }
  if (form == 10) {  // ring-torus: nacre torus with fine radial grooving
    float ang = atan(q.z, q.x);
    float groove = mix(0.008, 0.018, vPick(57.0))
                 * cos(ang * pTorusGrooves()) * (0.5 + gHigh);
    return sdTorusY(q, mix(0.60, 0.72, vPick(58.0)),
                    mix(0.25, 0.34, vPick(59.0)) + groove + 0.02 * gLow);
  }
  if (form == 11) {  // portal-rings: ascending mandala rings + petal beads
    float expand = (1.0 + 0.07 * gMid) * mix(0.93, 1.04, vPick(60.0));
    float d = sdTorusZ(q - vec3(0.0, 0.0, -0.30), 0.94 * expand, 0.055);
    d = min(d, sdTorusZ(q - vec3(0.0, 0.0, -0.10), 0.72 * expand, 0.048));
    d = min(d, sdTorusZ(q - vec3(0.0, 0.0,  0.10), 0.50 * expand, 0.042));
    d = min(d, sdTorusZ(q - vec3(0.0, 0.0,  0.28), 0.30 * expand, 0.038));
    vec3 f = polarFoldXY(q - vec3(0.0, 0.0, -0.30), pPortalBeads(), t * 0.15);
    d = min(d, sdSphere(f - vec3(0.94 * expand, 0.0, 0.0),
                        mix(0.065, 0.10, vPick(61.0))));
    d = smin(d, sdOcta(rotY(q, t * 0.4), 0.34 + 0.06 * gLow), 0.05);
    return d;
  }
  if (form == 12) {  // molecule: centre + 6 axis atoms + bonds (abs fold)
    vec3 a = abs(q);
    float atomD = mix(0.72, 0.86, vPick(62.0));
    float atomR = mix(0.17, 0.25, vPick(63.0));
    float d = sdSphere(q, pMolCentre());
    d = smin(d, sdSphere(a - vec3(atomD, 0.0, 0.0), atomR), 0.05);
    d = smin(d, sdSphere(a - vec3(0.0, atomD, 0.0), atomR * mix(0.85, 1.1, vPick(64.0))), 0.05);
    d = smin(d, sdSphere(a - vec3(0.0, 0.0, atomD), atomR * mix(0.85, 1.1, vPick(65.0))), 0.05);
    float bondR = mix(0.055, 0.085, vPick(66.0));
    d = min(d, sdCapsule(a, vec3(0.0), vec3(atomD, 0.0, 0.0), bondR));
    d = min(d, sdCapsule(a, vec3(0.0), vec3(0.0, atomD, 0.0), bondR));
    d = min(d, sdCapsule(a, vec3(0.0), vec3(0.0, 0.0, atomD), bondR));
    return d;
  }
  if (form == 14) {  // paper-layers: terraced strata heightfield solid
    float r = length(q.xz);
    float ang = atan(q.z, q.x);
    float h = 0.55 * (1.0 - r)
            + 0.12 * sin(ang * (2.0 + floor(vPick(67.0) * 4.0))
                         + r * mix(3.5, 6.5, vPick(68.0)) + gMid * 2.0)
            + 0.05 * sin(r * 9.0 - t * 0.4);
    float stepH = pPaperStep();
    float hq = floor(h / stepH) * stepH;                 // quantise -> terraces
    float d = max(q.y - hq, max(r - 1.06, -0.42 - q.y));
    return d * 0.72;                                     // heightfield approx
  }
  if (form == 15) {  // origami-fold: folded-plane wings + body (crane-ish)
    float flap = 0.16 * sin(t * 1.9 + gLow * 1.6);
    vec3 f = q; f.x = abs(f.x);
    float wingS = mix(0.90, 1.05, vPick(69.0));
    vec3 w = f - vec3(0.60 * wingS, 0.20, -0.02);
    w = rotZ(rotY(w, -0.35), mix(0.34, 0.52, vPick(70.0)) + flap);
    float wing = sdRoundBox(w, vec3(0.72 * wingS, 0.034,
                                    0.44 * mix(0.88, 1.1, vPick(71.0))), 0.018);
    vec3 w2 = f - vec3(0.42, 0.04, -0.36);
    w2 = rotZ(rotY(w2, 0.55), 0.24 + flap * 0.7);
    wing = min(wing, sdRoundBox(w2, vec3(0.46, 0.030, 0.27), 0.018));
    float body = sdEllipsoid(q - vec3(0.0, 0.02, 0.0), vec3(0.22, 0.20, 0.66));
    float neck = sdTaper(q, vec3(0.0, 0.05, 0.42), vec3(0.0, 0.48, 0.64), 0.090, 0.055);
    float head = sdTaper(q, vec3(0.0, 0.48, 0.64), vec3(0.0, 0.40, 0.94), 0.065, 0.014);
    vec3 tail = rotX(q - vec3(0.0, 0.10, -0.62), -0.55);
    float tailD = sdRoundBox(tail, vec3(0.20, 0.030, 0.38), 0.018);
    return min(min(wing, body), min(min(neck, head), tailD));
  }
  if (form == 16) {  // droplet-cluster: smin metaballs, golden-angle layout
    float d = 1e5;
    for (int i = 0; i < 7; i++) {
      float fi = float(i);
      float ang = fi * mix(2.05, 2.75, vPick(72.0)) + u_seed + gVar.w * TAU;
      float rad = (i == 0) ? 0.0 : mix(0.43, 0.60, vPick(73.0));
      vec3 c = vec3(cos(ang) * rad,
                    sin(fi * mix(1.3, 2.1, vPick(74.0)) + t * 0.9)
                      * mix(0.22, 0.38, vPick(75.0))
                      + (i == 0 ? 0.05 : -0.05),
                    sin(ang) * rad);
      float r = ((i == 0) ? mix(0.40, 0.52, vPick(76.0))
                           : mix(0.24, 0.34, vPick(77.0))
                             + 0.07 * hash13(vec3(fi, u_seed, 1.0)))
              * (1.0 + 0.05 * gHigh * sin(t * 3.0 + fi));
      d = smin(d, sdSphere(q - c, r), 0.34);
    }
    float fall = 0.95 - 0.55 * fract(t * 0.14 + u_seed * 0.1);
    d = smin(d, sdEllipsoid(q - vec3(0.15, fall, 0.10), vec3(0.16, 0.22, 0.16)), 0.22);
    return d;
  }
  if (form == 17) {  // ui-slab: rounded slab + toggle track/knob + pills
    float d = sdRoundBox(q, vec3(0.92, 0.60, 0.11), 0.09);
    float track = sdRoundBox(q - vec3(0.0, 0.17, 0.13), vec3(0.54, 0.20, 0.060), 0.19);
    float knobX = mix(-0.38, 0.38, 0.5 + 0.5 * sin(t * 0.8 + gMid * 2.2));
    float knob = sdSphere(q - vec3(knobX, 0.17, 0.22), 0.19);
    d = min(d, min(track, knob));
    for (int i = 0; i < 3; i++) {
      float x = -0.46 + float(i) * 0.46;
      d = min(d, sdCapsule(q, vec3(x - 0.12, -0.30, 0.15),
                              vec3(x + 0.12, -0.30, 0.15), 0.090));
    }
    d = min(d, sdCapsule(q, vec3(-0.62, -0.54, 0.14), vec3(0.62, -0.54, 0.14), 0.042));
    return d;
  }
  if (form == 18) {  // butterfly: flapping wing ellipsoids + body/antennae
    float flap = 0.52 * sin(t * 2.7 + gLow * 1.8);
    vec3 f = q; f.x = abs(f.x);
    vec3 w = f; w.xz = rot2(w.xz, flap);                // fold about body axis
    float bs = pButterflyScale();
    vec3 up = rotZ(w - vec3(0.56 * bs, 0.34, 0.0), -0.48);
    float wing = sdEllipsoid(up, vec3(0.56 * bs, 0.37 * mix(0.9, 1.08, vPick(78.0)), 0.045));
    vec3 lo = rotZ(w - vec3(0.44 * bs, -0.36, 0.0), 0.62);
    wing = min(wing, sdEllipsoid(lo, vec3(0.42 * bs, 0.31, 0.045)));
    float body = sdTaper(q, vec3(0.0, -0.58, 0.0), vec3(0.0, 0.44, 0.0), 0.055, 0.090);
    float head = sdSphere(q - vec3(0.0, 0.58, 0.0), 0.13);
    float ant = sdTaper(f, vec3(0.05, 0.64, 0.0), vec3(0.36, 0.96, 0.06), 0.020, 0.012);
    ant = min(ant, sdSphere(f - vec3(0.38, 0.98, 0.06), 0.045));
    return min(min(wing, body), min(head, ant));
  }
  if (form == 19) {  // fluid-blob: fbm-displaced pour blob + drip
    float amp = mix(0.12, 0.20, vPick(79.0)) + 0.20 * gHigh;
    float disp = (fbm3(q * mix(1.45, 2.3, vPick(80.0))
                       + vec3(0.0, -t * 0.12, 0.0) + gSeedOff) - 0.5) * 2.0 * amp;
    float fr = mix(0.82, 0.92, vPick(81.0));
    float d = sdEllipsoid(q - vec3(0.0, 0.10, 0.0),
                          vec3(fr, fr * mix(0.86, 1.0, vPick(82.0)), fr)) - disp;
    float drip = sdTaper(q, vec3(0.25, -0.55, 0.15), vec3(0.28, -1.02, 0.16), 0.13, 0.20);
    return smin(d, drip, 0.28);
  }
  if (form == 20) {  // data-bars: extruded bar field, heights = stem bands
    float cellS = pDataCell();
    vec2 cell = floor((q.xz + 0.85) / cellS);
    vec2 cq = mod(q.xz + 0.85, cellS) - cellS * 0.5;
    float hsh = hash12(cell + floor(u_seed * 7.0));
    float band = (mod(cell.x, 3.0) < 0.5) ? gLow
               : (mod(cell.x, 3.0) < 1.5) ? gMid : gHigh;
    float h = (0.28 + 0.85 * hsh) * (0.72 + 0.50 * band)
            + 0.07 * sin(t * 2.0 + hsh * 12.0);
    float bar = sdRoundBox(vec3(cq.x, q.y - h * 0.5 + 0.72, cq.y),
                           vec3(cellS * mix(0.26, 0.36, vPick(83.0)),
                                h * 0.5,
                                cellS * mix(0.26, 0.36, vPick(83.0))), 0.02);
    bar = max(bar, sdRoundBox(q, vec3(0.90, 1.25, 0.90), 0.02));
    float base = sdRoundBox(q - vec3(0.0, -0.80, 0.0), vec3(0.92, 0.07, 0.92), 0.03);
    return min(bar, base);
  }
  if (form == 21) {  // waveform-tunnel: raymarched diamond-facet prism tunnel
    // Inside-out SDF: solid is OUTSIDE the diamond cross-section, so the
    // field is (wall radius - diamond metric), positive in the void.
    // Diamond metric (|x|+|y|)/sqrt(2) has unit gradient -> valid tracing.
    float speed = 1.15 + 0.85 * gLow;                   // lows: travel speed
    float travel = t * speed;
    vec2 xy = rot2(q.xy, tunnelTwist(q.z));
    float ang = atan(xy.y, xy.x);
    float segLen = 1.10;
    float seg = (q.z + travel) / segLen;
    float segF = fract(seg);
    // Nested diamond frames: radius pinches at each segment ridge, bevels
    // between; kaleido facet ripple around the section; waveform modulation
    // along z from the stems (lows = swell, highs = facet shimmer).
    float ridge = pow(0.5 + 0.5 * cos(segF * TAU), 4.0);
    // Deeper, narrower frame pinch: nested diamond frames protrude inward
    // as distinct ridges instead of a gentle swell (pass-2 readability).
    float R = 1.46 - 0.48 * ridge
            + 0.028 * cos(ang * 8.0 + seg * 1.7)
            + 0.020 * cos(ang * 4.0)
            + 0.045 * gLow * sin(q.z * 1.6 - t * 4.0)
            + 0.015 * gHigh * sin(ang * 8.0 + q.z * 3.0 - t * 6.0);
    // Impulse: pressure pulse travelling down the tunnel.
    if (u_impulse.x < 3.0) {
      float pz = 2.8 - u_impulse.x * 4.5;
      R += u_impulse.y * 0.22 * exp(-pow(q.z - pz, 2.0) * 1.6)
         * exp(-u_impulse.x * 0.9);
    }
    float diamond = (abs(xy.x) + abs(xy.y)) * 0.70710678;
    float d = R - diamond;
    // Orbiting material marbles riding the tunnel (cheap: 4 spheres).
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      // Nearest marble stays >=2.1 units from the z=2.8 camera so it
      // reads as an orbiting sphere, not a frame-filling ellipse.
      float mz = 0.7 - mod(t * (0.75 + 0.45 * gLow) + fi * 1.85, 7.4);
      float ma = t * 0.7 + fi * (PI * 0.5) + gMid * 1.2;
      vec3 mc = vec3(cos(ma) * 0.48, sin(ma) * 0.48, mz);
      d = min(d, sdSphere(q - mc, 0.17 + 0.015 * gHigh));
    }
    return d;
  }
  if (form == 22) {  // cloud-volume: puff cluster + fbm erosion (soft sphere)
    float d = sdEllipsoid(q - vec3(-0.38, -0.08, 0.0), vec3(0.58, 0.42, 0.52));
    d = smin(d, sdEllipsoid(q - vec3(0.34, -0.04, 0.10), vec3(0.62, 0.46, 0.55)), 0.30);
    d = smin(d, sdEllipsoid(q - vec3(0.0, 0.30, -0.05), vec3(0.55, 0.44, 0.50)), 0.30);
    d = smin(d, sdEllipsoid(q - vec3(0.05, -0.28, 0.28), vec3(0.52, 0.34, 0.44)), 0.28);
    float erode = (fbm3(q * mix(2.0, 3.3, vPick(84.0))
                        + vec3(t * 0.07, 0.0, 0.0) + gSeedOff) - 0.5)
                * (mix(0.15, 0.26, vPick(85.0)) + 0.16 * gHigh);
    return d - erode;
  }
  if (form == 23) {  // carved-relief: medallion disc, relief carved in front
    float r = length(q.xy);
    float ang = atan(q.y, q.x);
    float disc = sdRoundBox(vec3(q.xy, q.z), vec3(0.92, 0.92, 0.13), 0.10);
    disc = max(disc, r - 0.98);
    float rp = pReliefPetals();
    float relief = (0.018 * cos(r * mix(15.0, 26.0, vPick(86.0)) - gMid * 3.0)
                  + 0.028 * cos(ang * rp) * smoothstep(0.25, 0.85, r)
                  + 0.035 * cos(ang * rp * 0.5 + r * 7.0))
                 * smoothstep(0.0, 0.13, q.z) * (0.6 + 0.7 * gHigh);
    float d = disc - relief;
    d = min(d, sdTorusZ(q - vec3(0.0, 0.0, 0.10), 0.86, 0.055));
    d = smin(d, sdSphere(q - vec3(0.0, 0.0, 0.13), 0.15 + 0.03 * gLow), 0.06);
    return d;
  }
  if (form == 24) {  // polyrhythm: 36 dot-spheres on 3 rings (8+12+16)
    float d = sdSphere(q, 0.16 + 0.04 * gLow);
    // Ring speeds in 3:4:5 ratio; dots pulse as they cross the top.
    for (int ring = 0; ring < 3; ring++) {
      float fr = float(ring);
      float R = (0.44 + fr * 0.27) * mix(0.93, 1.03, vPick(87.0));
      float n = (ring == 0) ? 8.0 : (ring == 1) ? 12.0 : 16.0;
      float speed = (3.0 + fr) * 0.16 * (1.0 + 0.35 * gMid);
      vec3 f = polarFoldXY(q, n, t * speed + fr * 1.3);
      float dotR = 0.075 + 0.028 * gHigh + 0.012 * sin(t * (3.0 + fr) + fr);
      d = min(d, sdSphere(f - vec3(R, 0.0, (fr - 1.0) * 0.10), dotR));
      d = min(d, sdTorusZ(q - vec3(0.0, 0.0, (fr - 1.0) * 0.10), R, 0.012));
    }
    return d;
  }
  if (form == 25) {  // monster: body, eye stalks, horns, carved mouth, spots
    float d = sdEllipsoid(q - vec3(0.0, -0.08, 0.0), vec3(0.78, 0.74, 0.72));
    d -= 0.035 * smoothstep(0.55, 0.9, fbm3(q * 3.1 + gSeedOff));  // warty bumps
    vec3 f = q; f.x = abs(f.x);
    d = smin(d, sdTaper(f, vec3(0.34, 0.48, 0.22), vec3(0.52, 0.92, 0.34), 0.075, 0.060), 0.08);
    d = smin(d, sdSphere(f - vec3(0.54, 0.98, 0.36), 0.165), 0.05);
    d = smin(d, sdTaper(q, vec3(0.0, 0.60, 0.26), vec3(0.0, 1.02, 0.38), 0.070, 0.055), 0.08);
    d = smin(d, sdSphere(q - vec3(0.0, 1.09, 0.40), 0.155), 0.05);
    d = min(d, sdTaper(f, vec3(0.52, 0.40, -0.12), vec3(0.86, 0.82, -0.22), 0.115, 0.025));
    d = smin(d, sdTaper(f, vec3(0.66, -0.18, 0.10), vec3(0.94, -0.58, 0.24), 0.13, 0.09), 0.10);
    d = smin(d, sdEllipsoid(f - vec3(0.42, -0.80, 0.28), vec3(0.26, 0.14, 0.34)), 0.08);
    // Carved mouth, then teeth re-added inside the carve.
    d = max(d, -sdEllipsoid(q - vec3(0.0, -0.30, 0.62), vec3(0.38, 0.14, 0.30)));
    for (int i = -1; i <= 1; i++) {
      float x = float(i) * 0.20;
      d = min(d, sdTaper(q, vec3(x, -0.20, 0.70), vec3(x, -0.38, 0.72), 0.048, 0.010));
    }
    return d;
  }
  if (form == 26) {  // shattered: tilted Voronoi plates, molten cracks
    vec4 v = voro(q * pVoroShatter() + gSeedOff);
    float plate = mix(0.80, 0.88, vPick(88.0))
                + mix(0.14, 0.24, vPick(89.0)) * v.z * (0.5 + 0.8 * gMid);
    float crack = mix(0.13, 0.20, vPick(90.0)) * exp(-v.w * 9.0);  // molten seams
    return length(q) - plate + crack;
  }
  if (form == 27) {  // glass-marble: outer sphere; inner ribbons in shading
    return sdSphere(q, mix(0.93, 0.98, vPick(91.0)));
  }

  if (form == 28) {  // gyroid-lattice: triply-periodic minimal-surface walls
    // |gyroid| = thickness sheet, clipped to a ball. Distance is the
    // implicit value over a conservative gradient scale (march safety
    // covers the rest); freq/thickness/radius are per-world variant.
    float gf = mix(3.1, 4.7, vPick(92.0));
    vec3 gp = q * gf + gVar.w * TAU;
    float g = sin(gp.x) * cos(gp.y) + sin(gp.y) * cos(gp.z)
            + sin(gp.z) * cos(gp.x);
    float wall = (abs(g) - mix(0.35, 0.75, vPick(93.0))) / (gf * 1.45);
    float ball = length(q) - mix(0.92, 1.02, vPick(94.0));
    float core = sdSphere(q, mix(0.16, 0.26, vPick(95.0)) + 0.03 * gLow);
    return min(max(wall, ball), core);
  }
  if (form == 29) {  // helix-coil: double helix strands + central rod
    // Cross-section trick like the knots: at axis angle th the strand
    // centres sit at heights pitch*(th/TAU + k) (+ half-turn for strand B).
    // Distance to those centre points overestimates the true curve
    // distance slightly, so the result is scaled down for safe tracing.
    float R = mix(0.50, 0.66, vPick(96.0));
    float pitch = mix(0.40, 0.56, vPick(97.0));
    float tube = mix(0.115, 0.165, vPick(98.0)) * (1.0 + 0.08 * gLow);
    float th = atan(q.z, q.x);
    float spin = t * mix(0.15, 0.45, vPick(99.0)) + gMid * 0.6;
    float d = 1e5;
    float ra = PI * 0.5 - spin;
    vec3 rungDir = vec3(cos(ra) * R, 0.0, sin(ra) * R);
    for (int k = -1; k <= 1; k++) {
      float fk = float(k);
      float yA = pitch * ((th + spin) / TAU + fk);
      vec3 cA = vec3(cos(th) * R, yA, sin(th) * R);
      d = min(d, length(q - cA) - tube);
      float yB = pitch * ((th + spin) / TAU + fk + 0.5);
      vec3 cB = vec3(-cos(th) * R, yB, -sin(th) * R);
      d = min(d, length(q - cB) - tube);
      // Rungs between strands: at height pitch*(k+0.25) strand A sits at
      // angle TAU*0.25 - spin (same for every level), B opposite.
      d = min(d, sdCapsule(q, -rungDir + vec3(0.0, pitch * (fk + 0.25), 0.0),
                               rungDir + vec3(0.0, pitch * (fk + 0.25), 0.0),
                           0.035));
    }
    float rod = sdCapsule(q, vec3(0.0, -0.92, 0.0), vec3(0.0, 0.92, 0.0),
                          mix(0.05, 0.09, vPick(100.0)));
    float cap = min(sdSphere(q - vec3(0.0, 0.95, 0.0), 0.13),
                    sdSphere(q - vec3(0.0, -0.95, 0.0), 0.13));
    return min(d * 0.88, min(rod, cap));
  }
  if (form == 30) {  // star-prism: extruded star polygon + centre gem
    float points = 5.0 + floor(vPick(101.0) * 4.0);       // 5..8 points
    float outer = mix(0.92, 1.02, vPick(102.0));
    float inner = outer * mix(0.42, 0.62, vPick(103.0));
    float sec = TAU / points;
    float r = length(q.xy);
    float a = abs(mod(atan(q.y, q.x), sec) - 0.5 * sec);
    vec2 pf = vec2(cos(a), sin(a)) * r;
    vec2 vOut = vec2(outer, 0.0);
    vec2 vIn = vec2(cos(sec * 0.5), sin(sec * 0.5)) * inner;
    float d2 = sdSeg2(pf, vOut, vIn);
    // Inside the wedge polygon (centre-outer-inner) the edge cross
    // product is positive; flip the segment distance there.
    float crossE = (vIn.x - vOut.x) * (pf.y - vOut.y)
                 - (vIn.y - vOut.y) * (pf.x - vOut.x);
    if (crossE > 0.0) d2 = -d2;
    float depth = mix(0.24, 0.40, vPick(104.0)) * (1.0 + 0.10 * gMid);
    vec2 w = vec2(d2, abs(q.z) - depth);
    float prism = length(max(w, 0.0)) + min(max(w.x, w.y), 0.0) - 0.03;
    float gem = sdOcta(rotY(q - vec3(0.0, 0.0, depth + 0.04), t * 0.5),
                       mix(0.20, 0.30, vPick(105.0)) + 0.03 * gLow);
    return min(prism, gem);
  }
  if (form == 31) {  // nested-shells: cut spherical shells + glowing core
    float r = length(q);
    float thick = mix(0.055, 0.09, vPick(106.0));
    float open = mix(0.05, 0.45, vPick(107.0)) + 0.18 * gMid;  // mids open
    float d = 1e5;
    // Three shells, each cap-cut toward a different fixed direction so
    // the layers nest visibly; variant orientation re-aims the openings.
    d = min(d, max(abs(r - 0.96) - thick,
                   dot(q, normalize(vec3(0.55, 0.35, 0.76))) - open));
    d = min(d, max(abs(r - mix(0.64, 0.72, vPick(108.0))) - thick,
                   dot(q, normalize(vec3(-0.70, 0.45, 0.55))) - open * 0.7));
    d = min(d, max(abs(r - mix(0.38, 0.46, vPick(109.0))) - thick,
                   dot(q, normalize(vec3(0.20, -0.65, 0.73))) - open * 0.5));
    float core = sdSphere(q, mix(0.17, 0.25, vPick(110.0)) + 0.04 * gLow);
    return min(d, core);
  }
  if (form == 32) {  // crystal-cluster: folded side spikes + centre spike
    float spikes = 5.0 + floor(vPick(111.0) * 3.0);       // 5..7 around
    vec3 f = polarFoldXZ(q, spikes, gVar.w * TAU);
    float tilt = mix(0.50, 0.78, vPick(112.0));           // tip x offset
    float tipH = mix(0.42, 0.68, vPick(113.0)) + 0.08 * gMid;
    float side = sdTaper(f, vec3(0.40, -0.62, 0.0), vec3(tilt, tipH, 0.0),
                         mix(0.17, 0.23, vPick(114.0)), 0.025);
    // Flatten the outer face so spikes read as cut crystal, not cones.
    side = max(side, dot(f, normalize(vec3(0.85, 0.30, 0.0)))
                     - mix(0.88, 1.02, vPick(115.0)));
    float centre = sdTaper(q, vec3(0.0, -0.66, 0.0),
                           vec3(0.0, mix(0.82, 1.02, vPick(116.0)), 0.0),
                           mix(0.22, 0.30, vPick(117.0)), 0.03);
    centre = max(centre, dot(abs(q), normalize(vec3(0.55, 0.25, 0.80)))
                         - mix(0.62, 0.76, vPick(118.0)));
    float rock = sdEllipsoid(q - vec3(0.0, -0.78, 0.0), vec3(0.72, 0.34, 0.72));
    return smin(min(side, centre), rock, 0.08);
  }
  if (form == 33) {  // wave-ribbon: sine-wave band ring, optional full twist
    float R = mix(0.64, 0.78, vPick(119.0));
    float waves = 3.0 + floor(vPick(120.0) * 4.0);        // 3..6, seamless
    float amp = mix(0.16, 0.30, vPick(121.0)) * (0.8 + 0.4 * gMid);
    float th = atan(q.z, q.x);
    vec2 cs = vec2(length(q.xz) - R,
                   q.y - amp * sin(waves * th + gVar.w * TAU - t * 0.9));
    float twist = (vPick(122.0) < 0.5) ? 0.0 : 1.0;       // full twist only
    vec2 f = rot2(cs, -twist * th);
    vec2 b = vec2(mix(0.19, 0.29, vPick(123.0)), mix(0.030, 0.045, vPick(124.0)));
    vec2 w = abs(f) - b;
    float d = length(max(w, 0.0)) + min(max(w.x, w.y), 0.0);
    float bead = sdSphere(vec3(cos(t * 0.6) * R,
                               amp * sin(waves * t * 0.6 + gVar.w * TAU - t * 0.9),
                               sin(t * 0.6) * R), 0.09);
    return min(d * 0.94, bead);
  }
  if (form == 34) {  // lotus-bud: two petal layers around a centre bud
    float petals = 6.0 + floor(vPick(125.0) * 4.0);       // 6..9
    float open = mix(0.30, 0.55, vPick(126.0)) + 0.22 * gMid;  // mids bloom
    vec3 f = polarFoldXZ(q, petals, gVar.w * TAU);
    vec3 petalP = rotZ(f - vec3(0.46, 0.02, 0.0), -open);
    float outer = sdEllipsoid(petalP, vec3(0.27, mix(0.52, 0.66, vPick(127.0)), 0.15));
    vec3 f2 = polarFoldXZ(q, petals, gVar.w * TAU + PI / petals);
    vec3 petalP2 = rotZ(f2 - vec3(0.30, 0.16, 0.0), -open * 0.55);
    float inner = sdEllipsoid(petalP2, vec3(0.20, 0.46, 0.12));
    float bud = sdEllipsoid(q - vec3(0.0, 0.28, 0.0),
                            vec3(mix(0.24, 0.32, vPick(128.0)), 0.52,
                                 mix(0.24, 0.32, vPick(128.0))));
    float pod = sdEllipsoid(q - vec3(0.0, -0.52, 0.0), vec3(0.52, 0.34, 0.52));
    return smin(min(outer, inner), smin(bud, pod, 0.10), 0.06);
  }
  if (form == 36) {  // v17 material body, shape by dedicated motif
    if (gMotif == 40) return abs(length(q) - 0.95) - 0.012;  // bubble membrane shell
    if (gMotif == 31 || gMotif == 41)  // polished cabochon
      return sdEllipsoid(q, vec3(0.96, 0.80, 0.62));
    if (gMotif == 37) {  // bismuth hopper: square stepped terraces, centre pit
      float sq = max(abs(q.x), abs(q.y));
      float stepId = clamp(floor(sq * 4.2), 0.0, 3.0);
      float top = -0.10 + stepId * 0.16;          // terraces rise outward
      float d = max(sq - 0.92, max(q.z - top, -0.52 - q.z));
      return d * 0.92;
    }
    if (gMotif == 38)  // crinkled sheet (displacement in map)
      return sdRoundBox(q, vec3(0.96, 0.74, 0.055), 0.05);
    if (gMotif == 35)  // wood plank
      return sdRoundBox(q, vec3(0.99, 0.68, 0.34), 0.07);
    // slab: steel / titanium / concrete / marble / silver
    return sdRoundBox(q, vec3(0.93, 0.79, 0.40), 0.10);
  }
  if (form == 35) {  // spiro-torus: spirograph-modulated ring + inner ring
    float R = mix(0.58, 0.70, vPick(129.0));
    float m = 3.0 + floor(vPick(130.0) * 5.0);            // 3..7 lobes
    float th = atan(q.z, q.x);
    float ph = m * th + gVar.w * TAU + t * 0.25;
    float rMod = R + mix(0.08, 0.17, vPick(131.0)) * cos(ph);
    float yMod = mix(0.10, 0.22, vPick(132.0)) * sin(ph);
    float tube = mix(0.18, 0.26, vPick(133.0))
               + 0.025 * cos(ph * 2.0) * (0.5 + gHigh);
    float d = length(vec2(length(q.xz) - rMod, q.y - yMod)) - tube;
    float inner = sdTorusY(q, R * mix(0.42, 0.58, vPick(134.0)), 0.055);
    float core = sdSphere(q, mix(0.13, 0.20, vPick(135.0)) + 0.03 * gLow);
    return min(d * 0.94, min(inner, core));
  }
  return sdSphere(q, 0.9);  // unknown id fallback
}

// Harmonic lobing wrapper (v13): every object form gets a gentle integer-
// lobe radial modulation (count/phase from the variant) so same-family
// worlds differ in silhouette, not just colour. Tunnel and glass-marble
// are exempt (readable prism / near-spherical); recognisable forms get
// the reduced varAmpOf amplitude. Displacement is <= ~0.045 total and
// fades toward the centre, keeping the r<1.62 bound intact.
float formDist(int form, vec3 p) {
  float d = formDistRaw(form, p);
  if (form == 21 || form == 27 || form == 36) return d;
  vec3 q = localP(form, p);
  float ang = (form == 11 || form == 17 || form == 18 || form == 23
               || form == 24 || form == 30)
            ? atan(q.y, q.x) : atan(q.z, q.x);
  // A strong authored motif leads the silhouette: generic lobing fades
  // out under it instead of fighting the world's own pattern.
  float amp = mix(0.008, 0.030, vPick(10.0)) * varAmpOf(form)
            * (1.0 - 0.72 * gMotifStr * (gMotif != 0 ? 1.0 : 0.30))
            * (gMotif >= 18 ? 0.08 : 1.0);
  float fall = smoothstep(0.25, 0.95, length(q));
  d -= amp * cos(ang * gLobes + gVar.w * TAU) * fall;
  d -= amp * 0.45 * cos(ang * (gLobes + 3.0) - gVar.x * TAU) * fall;
  return d;
}

// Transmissive fraction per form (Beer-Lambert + refracted backdrop path).
float transOf(int form) {
  if (form == 27) return 0.88;
  if (form == 5)  return 0.22;
  if (form == 9)  return 0.28;
  if (form == 16) return 0.32;
  if (form == 19) return 0.26;
  if (form == 1)  return 0.20;
  if (form == 10) return 0.16;
  if (form == 6)  return 0.12;
  if (form == 31) return 0.18;
  if (form == 32) return 0.22;
  if (form == 28) return 0.12;
  if (form == 34) return 0.10;
  if (form == 30) return 0.08;
  if (form == 33) return 0.08;
  return 0.0;
}

// Domain warp shared by map + albedo: breathing scale, twist, bend.
// Lows drive all three, so bass visibly deforms every topology.
vec3 domain(vec3 p) {
  if (gTunnel) return p;  // straight walls; lows act inside form 21 itself
  float breathe = 1.0 + 0.055 * gLow + 0.012 * sin(gTime * 1.3);
  vec3 q = p / breathe;
  // Per-world anisotropic scale (<= ~6% per axis, volume-preserving, with
  // a 1.8% overall shrink so expansion never threatens the bound sphere).
  q *= gAniso * (1.0 + 0.018 * gVarAmp);
  // Travelling deformation, domain half (vortex / bloom / melt /
  // kaleido): inverse-mapped so the motif, sampled in this same space,
  // rides the deformation. Ripple / fracture / drip live in map().
  // Tunnel never reaches here (early return above): exempt by design.
  if (gDeformAmt > 0.003) {
    float amt = gDeformAmt * gDeformFactor;
    if (gDeformMode == 2) {          // vortex twist, core-led
      float r2 = dot(q.xz, q.xz);
      float osc = 0.82 + 0.18 * sin(gDeformPhase * 6.0)
                        * exp(-gDeformPhase * 1.1);
      float angV = amt * 1.15 * osc * gDeformDir
                 * exp(-r2 * 0.55) * (1.15 - 0.45 * q.y);
      q.xz = rot2(q.xz, angV);
    } else if (gDeformMode == 3) {   // bloom pulse: swell + open top
      float pulse = min(amt, 1.0) * (0.78 + 0.22 * sin(gDeformPhase * 8.0));
      q /= 1.0 + 0.10 * pulse;
      q.y /= 1.0 + 0.05 * pulse;
      q.xz /= 1.0 + 0.06 * pulse * smoothstep(-0.2, 0.9, q.y);
    } else if (gDeformMode == 5) {   // melt: sag down, pinch a neck
      float amtM = min(amt, 1.0);    // cap keeps r<1.62 at peak sag
      float down = 1.0 - smoothstep(-0.85, 0.35, q.y);
      q.y *= 1.0 - 0.30 * amtM * down;
      float neck = exp(-pow(q.y + 0.62, 2.0) / 0.10);
      q.xz *= 1.0 + 0.38 * amtM * neck * down;
      q.x -= amtM * 0.05 * down * gDeformDir;
    } else if (gDeformMode == 6) {   // kaleido fold blend
      float foldAmt = clamp(amt, 0.0, 1.0);
      float fphase = gDeformSeed * 1.7 + gDeformPhase * 0.35;
      if (faceXYForm(domForm())) {
        vec3 folded = polarFoldXY(q, gKaleidoN, fphase);
        vec3 blended = mix(q, folded, foldAmt);
        float r0 = length(q.xy), r1 = length(blended.xy);
        blended.xy *= mix(1.0, r0 / max(r1, 1e-4),
                          smoothstep(0.05, 0.30, r0));
        q = blended;
      } else {
        vec3 folded = polarFoldXZ(q, gKaleidoN, fphase);
        vec3 blended = mix(q, folded, foldAmt);
        float r0 = length(q.xz), r1 = length(blended.xz);
        blended.xz *= mix(1.0, r0 / max(r1, 1e-4),
                          smoothstep(0.05, 0.30, r0));
        q = blended;
      }
    }
  }
  // Per-world domain warp: frequency/phase/amplitude from the variant.
  // Amplitude*frequency <= ~0.09, so the field stays marchable at the
  // existing step-safety factors. Fades under a strong motif.
  float wf = mix(1.7, 3.3, gVar.z);
  float wp = gVar.w * TAU;
  float wamp = mix(0.010, 0.028, vPick(9.0)) * gVarAmp
             * (1.0 - 0.45 * gMotifStr) * (gMotif >= 18 ? 0.15 : 1.0);
  q += wamp * vec3(sin(q.y * wf + wp),
                   sin(q.z * wf * 1.13 + wp * 1.7),
                   sin(q.x * wf * 0.87 - wp));
  float ded = (gMotif >= 31 || gMotif == 26) ? 0.08 : 1.0;  // slabs/sheets stay slabs under bass
  float twistA = (u_twist * 0.55 * (0.85 + 0.30 * gVar.y)
                  + gLow * 0.38) * q.y * ded;
  q.xz = rot2(q.xz, twistA);
  q.x += (0.05 + 0.05 * gVar.y) * gLow * q.y * q.y * ded;   // bend
  q.z += (gVar.x - 0.5) * 0.06 * gLow * q.y * q.y * ded;    // variant bend dir
  return q;
}

// Full scene field: morph blend + pointer bulge + impulse shockwave.
float map(vec3 p) {
  vec3 q = domain(p);
  float d;
  if (gMorph < 0.003 || u_form == u_formB) {
    d = formDist(u_form, q);
  } else if (gMorph > 0.997) {
    d = formDist(u_formB, q);
  } else {
    float da = formDist(u_form, q);
    float db = formDist(u_formB, q);
    // Interpolated field with a mid-morph swelling where the two surfaces
    // meet: topology genuinely passes through intermediate states.
    d = mix(da, db, gMorph)
      - 0.16 * sin(PI * gMorph) * exp(-abs(da - db) * 2.2);
  }
  // Pass2 geometry rebuild (motifs 19-29): true SDF displacement, not
  // palette. Silhouette + tetrahedron normals (calcNormal taps map())
  // carry the relief; specular/iridescence then ride real normals.
  // Amplitudes bounded <=0.09 so r<1.62 bound + step safety hold.
  // Audio: lows swell relief, highs shiver velvet/grass pile.
  // Touch: pointer bulge + impulse below compose on top.
  if (!gTunnel && gMotif >= 19 && gMotif != 31 && gMotif != 40 && gMotif != 41 && abs(d) < (gMotif==21?0.19:(gMotif>=32&&gMotif!=38?0.07:0.14))) { // near-surface only; polished/membrane motifs skip displacement taps
    float h = 0.0;
    if (gMotif == 19) {          // labradorite: stepped lamellar plates
      vec4 plate = voro(q * 2.6 + gSeedOff);
      float lam = sin(dot(q, normalize(vec3(0.7,0.5,0.5))) * 42.0 + plate.z * 6.28);
      h = (plate.z - 0.5) * 0.060 - exp(-plate.w * 9.0) * 0.038 + lam * 0.007;
    } else if (gMotif == 20) {   // abalone: terraced growth ridges
      float warp = fbm3(q * 1.8 + gSeedOff);
      float band = sin((length(q) * 7.0 + q.y * 3.0 + warp * 4.5) * 3.14159);
      h = smoothstep(-0.3, 0.9, band) * 0.048 + pow(max(band, 0.0), 6.0) * 0.020;
    } else if (gMotif == 21) {   // malachite v16: SURFACE botryoidal domes
      // Pass3 root cause: v15 dome centres sat inside the body, so exp()
      // falloff was near-constant at the surface -> bands without relief.
      // Centres now ON the unit sphere; chord distance dir<->centre makes
      // domes swell the silhouette and grooves carve between them.
      vec3 dir = q / max(length(q), 1e-4); // div0 safeguard
      float c1 = length(dir - normalize(vec3(0.55,0.45,0.70)));
      float c2 = length(dir - normalize(vec3(-0.75,-0.25,0.62)));
      float c3 = length(dir - normalize(vec3(0.05,-0.85,0.52)));
      float c4 = length(dir - normalize(vec3(-0.30,0.80,-0.52)));
      float cmin = min(min(c1,c2),min(c3,c4));
      float domes = exp(-c1*c1/0.16)+exp(-c2*c2/0.20)+exp(-c3*c3/0.18)+exp(-c4*c4/0.22);
      float rings = sin(cmin*30.0 + fbm3(q*2.2+gSeedOff)*3.5);
      h = 0.150*(domes-0.42)                       // |h|<=~0.13 bounded
        - 0.030*pow(max(-rings,0.0),3.0)           // carved concentric grooves
        + 0.010*pow(max(rings,0.0),4.0);           // polished ring crests
    } else if (gMotif == 22) {   // velvet: pile fuzz silhouette
      h = (fbm3(q * 13.0 + gSeedOff) - 0.5) * 0.055
        + (fbm3(q * 32.0 - gSeedOff) - 0.5) * 0.028 * (1.0 + 0.5 * gHigh);
    } else if (gMotif == 23) {   // pearl: near-smooth, faint orient swell
      h = (fbm3(q * 2.0 + gSeedOff) - 0.5) * 0.016;
    } else if (gMotif == 24) {   // plaster: relief continents
      h = (fbm3(q * 2.4 + gSeedOff) - 0.5) * 0.075;
    } else if (gMotif == 25) {   // obsidian: conchoidal facet steps
      vec4 fc = voro(q * 3.2 + gSeedOff);
      h = (fc.z - 0.5) * 0.045 - exp(-fc.w * 10.0) * 0.025;
    } else if (gMotif == 26) {   // silver: brushed micro-relief only
      h = sin(dot(q, normalize(vec3(0.2,1.0,0.3))) * 110.0) * 0.006;
    } else if (gMotif == 27) {   // grass: fibre spikes
      float pile = fbm3(q * 9.0 + gSeedOff);
      h = pow(pile, 2.0) * 0.085 * (1.0 + 0.4 * gHigh) - 0.02;
    } else if (gMotif == 28) {   // silicone: soft low swell, no drip
      h = (fbm3(q * 2.2 + gSeedOff) - 0.5) * 0.035;
    } else if (gMotif == 30) {   // granite: granular relief
      vec4 gr = voro(q * 7.0 + gSeedOff);
      h = (gr.z - 0.5) * 0.040 - exp(-gr.w * 9.0) * 0.022;
    } else if (gMotif == 29) {   // coral: polyp bumps
      vec4 po = voro(q * 4.5 + gSeedOff);
      h = smoothstep(0.4, 0.95, po.z) * 0.055 - exp(-po.w * 8.0) * 0.02;
    } else if (gMotif >= 31) {   // v17 dedicated material displacement
      vec3 mq = localP(36, q);   // slab-local coords (morpho: wing q below)
      if (gMotif == 31 || gMotif == 41) {
        h = 0.0;  // polished cabochon: no displacement, fibre/schiller are optical
      } else if (gMotif == 32 || gMotif == 33) {  // brushed micro-grooves |h|<=0.003
        h = 0.0025 * sin(dot(mq, vec3(0.0, 1.0, 0.0)) * 180.0 + fbm3(mq * 6.0 + gSeedOff) * 3.0);
      } else if (gMotif == 34) {  // concrete pits + grain, h in [-0.021,0.003]
        float pit = smoothstep(0.72, 0.95, fbm3(mq * 7.0 + gSeedOff));
        h = -0.018 * pit - 0.006 * (fbm3(mq * 22.0 - gSeedOff) - 0.5);
      } else if (gMotif == 35) {  // wood latewood groove, registered to rings
        float rr = length(mq.xy - vec2(0.15, 0.0)) + 0.10 * fbm3(mq * 2.2 + gSeedOff);
        float late = smoothstep(0.72, 0.95, fract(rr * 7.0));
        h = -0.008 * late;
      } else if (gMotif == 36) {  // marble vein micro-groove only
        float vein = pow(1.0 - abs(sin(dot(mq, vec3(1.6, 0.7, 1.1)) * 3.0
                       + fbm3(mq * 1.8 + gSeedOff) * 7.0)), 14.0);
        h = -0.003 * vein;
      } else if (gMotif == 37) {  // bismuth: terraces are form; micro step edge
        float sq = max(abs(mq.x), abs(mq.y));
        h = 0.004 * sin(sq * 52.0);
      } else if (gMotif == 38) {  // foil crinkle facets |h|<=0.045, safety 0.62
        vec4 fc = voro(mq * 3.4 + gSeedOff);
        h = (fc.z - 0.5) * 0.07 - exp(-fc.w * 8.0) * 0.02;
      } else if (gMotif == 39) {  // morpho scale-shingle rows on wing
        h = 0.010 * fract(q.y * 9.0 + abs(q.x) * 2.0);
      } else if (gMotif == 40) {  // bubble: membrane stays a shell
        h = 0.0;
      }
    }
    d -= h * (0.85 + 0.35 * gLow) * gMotifStr;
  }
  float breathe = 1.0 + 0.055 * gLow;
  if (!gTunnel) d *= breathe;
  // Travelling deformation, field half (ripple / bloom petals /
  // fracture / melt drip). Amplitudes are bounded (<= ~0.12 total on
  // top of the domain half) so the r<1.62 bound sphere still holds.
  if (gDeformAmt > 0.003) {
    float amt = gDeformAmt * gDeformFactor;
    if (gTunnel) {
      // Gentle only: a pressure ripple / facet pulse down the prism.
      if (gDeformMode == 1)
        d -= amt * 0.025 * sin(p.z * 4.5 - gDeformPhase * 9.0
                               + gDeformSeed * 3.1);
      else if (gDeformMode == 6)
        d -= amt * 0.012 * cos(atan(p.y, p.x) * 8.0
                               + gDeformPhase * 2.0);
    } else if (gDeformMode == 1) {   // ripple: radial harmonic rings
      float r = length(q);
      float fall = smoothstep(0.12, 0.55, r)
                 * (1.0 - smoothstep(1.18, 1.50, r));
      float wave = sin(r * mix(8.0, 11.0, vPick(189.0))
                       - gDeformPhase * 11.0 + gDeformSeed * 3.1)
                 + 0.35 * sin(r * 17.0 - gDeformPhase * 16.0);
      d -= amt * 0.058 * wave * fall;
    } else if (gDeformMode == 3) {   // bloom: petal-lobed swell
      float ang = faceXYForm(domForm()) ? atan(q.y, q.x) : atan(q.z, q.x);
      float petals = (gMotif == 5) ? 8.0 : gLobes;
      float pulse = 0.78 + 0.22 * sin(gDeformPhase * 8.0);
      d -= min(amt, 1.0) * 0.045 * pulse
         * (0.5 + 0.5 * cos(ang * petals + gVar.w * TAU))
         * smoothstep(0.25, 0.85, length(q));
    } else if (gDeformMode == 4) {   // fracture: cracks + plate offset
      vec2 cr = crackField(q, clamp(amt, 0.0, 1.0));
      d -= cr.y * 0.045 * amt;                    // plates buckle apart
      d += cr.x * (0.035 + 0.075 * amt);          // crack groove carve
    } else if (gDeformMode == 5) {   // melt: hanging drip blob
      if (amt > 0.08) {
        float dripR = mix(0.05, 0.23, clamp(amt, 0.0, 1.0));
        vec3 dripC = vec3(gDripXZ.x, -0.92 - 0.24 * min(amt, 1.0), gDripXZ.y);
        d = smin(d, sdSphere(q - dripC, dripR), 0.16);
      }
    } else if (gDeformMode == 6) {   // kaleido: facet sharpening
      float ang = faceXYForm(domForm()) ? atan(q.y, q.x) : atan(q.z, q.x);
      d -= amt * 0.020 * cos(ang * gKaleidoN + gDeformSeed * 1.7)
         * smoothstep(0.25, 0.85, length(q));
    }
  }
  if (!gTunnel) {
    // Pointer bulge: local Gaussian field at the front surface.
    if (u_pointer.z > 0.001) {
      vec3 pp = vec3(u_pointer.xy * 1.05, 0.85);
      float pd = length(p - pp);
      d -= u_pointer.z * 0.13 * exp(-pd * pd / 0.16);
    }
    // Impulse shockwave: expanding spherical shell deforming the surface.
    if (u_impulse.x < 3.0) {
      float ringR = 0.25 + u_impulse.x * 1.55;
      float shell = exp(-pow(length(p) - ringR, 2.0) / 0.018);
      d -= u_impulse.y * 0.11 * shell * exp(-u_impulse.x * 1.15);
    }
  }
  return d;
}

// ------------------------------------------------------------------- albedo
// Returns rgb albedo + w emissive mask. p is object space (domain-warped),
// n object-space normal. Patterns are procedural per form; palette A/B/C
// carries per-world identity, seed+hue rotate it.
vec4 albedoOf(int form, vec3 p, vec3 n) {
  vec3 q = localP(form, p);
  vec3 nq = localP(form, n);
  vec3 A = u_colA, B = u_colB, C = u_colC;
  float grad = clamp(nq.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 col = mix(A, B, grad);
  float emis = 0.0;
  float t = gTime;

  if (form == 0) {  // continents: fbm height bands + polar ice
    float h = fbm4(q * pPlanetFreq() + gSeedOff);
    col = mix(A * 0.55, B, smoothstep(0.46, 0.56, h));
    col = mix(col, C, smoothstep(0.62, 0.78, h));
    col = mix(col, vec3(0.92, 0.96, 1.0), smoothstep(0.78, 0.94, abs(q.y)));
    emis = smoothstep(0.75, 0.95, fbm3(q * 7.0 - gSeedOff)) * 0.25;  // city-ish
  } else if (form == 1) {  // per-cell plate tint, dark cracks
    vec4 v = voro(q * pVoroShell() + gSeedOff);
    col = mix(A, B, v.z);
    col = mix(col, C, smoothstep(0.7, 0.95, v.z));
    col *= 0.35 + 0.65 * smoothstep(0.0, 0.10, v.w);
    emis = exp(-v.w * 22.0) * 0.35;
  } else if (form == 2 || form == 13) {  // stripes travelling the knot
    float th = atan(q.z, q.x);
    float s = 0.5 + 0.5 * sin(th * (form == 2 ? 6.0 : 10.0) - t * 1.2);
    col = mix(A, B, s);
    col = mix(col, C, pow(s, 6.0) * 0.7);
    emis = pow(s, 10.0) * 0.30;
  } else if (form == 3) {  // petal bands
    float r = length(q.xz);
    float ang = atan(q.z, q.x);
    float petals = pMandalaPetals();
    float petal = 0.5 + 0.5 * cos(ang * petals + gMid * 1.5);
    col = mix(A * 0.72, B, petal * smoothstep(0.1, 0.9, r));
    col = mix(col, C, smoothstep(0.45, 0.0, r));
    // Concentric turning rings + bright petal centre veins (etch layer).
    float ring = smoothstep(0.82, 0.99, 0.5 + 0.5 * sin(r * 34.0 - gMid * 2.0));
    float vein = pow(abs(cos(ang * petals + gMid * 1.5)), 18.0)
               * smoothstep(0.18, 0.55, r) * smoothstep(1.05, 0.85, r);
    col *= 0.78 + 0.34 * sin(r * 22.0);
    col *= 1.0 - 0.42 * ring;
    col = mix(col, C * 1.15, vein * 0.65);
    col *= mix(0.50, 1.0, smoothstep(-0.35, 0.25, nq.y));  // dark underside
    emis = smoothstep(0.35, 0.0, r) * 0.45 + vein * 0.35 + ring * 0.06;
  } else if (form == 4) {  // fractal depth tint
    float f = fbm3(q * 4.0 + gSeedOff);
    col = mix(A, B, clamp(q.y * 0.6 + 0.5, 0.0, 1.0));
    col = mix(col, C, smoothstep(0.55, 0.85, f));
    emis = smoothstep(0.72, 0.95, f) * 0.45;
  } else if (form == 5) {  // facet tint by dominant normal axis
    vec3 an = abs(nq);
    float m = max(an.x, max(an.y, an.z));
    col = (m == an.x) ? A : (m == an.y) ? B : C;
    // Per-facet tint variation + saturation so facets separate (was pale).
    float facetHash = hash13(floor(nq * 2.5) + floor(u_seed));
    col = mix(col * 0.48,
              mix(A * vec3(0.42, 0.72, 1.12), B * vec3(0.82, 0.48, 1.18),
                  facetHash), 0.58);
    col = mix(vec3(dot(col, vec3(0.333))), col, 1.60);
    col *= 0.82 + 0.36 * fbm3(q * 5.0 + gSeedOff);
    // Internal fracture veins.
    float vein = smoothstep(0.965, 1.0,
        abs(sin(dot(q, vec3(4.1, 2.7, 3.3)) + fbm3(q * 3.0 + gSeedOff) * 5.0)));
    col = mix(col, C, vein * 0.55);
    // Edge glints: where the two largest half-space fields nearly tie, the
    // surface is on a facet edge — light it.
    vec3 aq = abs(q);
    vec3 q2 = rotY(rotX(q, mix(0.45, 0.95, vPick(45.0))),
                   mix(0.6, 1.2, vPick(46.0)));
    float pl[4];
    pl[0] = (aq.x + aq.y + aq.z - pCrystalCutA()) * 0.57735027;
    pl[1] = max(aq.x, max(aq.y, aq.z)) - pCrystalCutB();
    pl[2] = dot(abs(q2), normalize(vec3(1.0, 0.45, 0.25))) - pCrystalCutC();
    pl[3] = dot(aq, normalize(vec3(0.3, 1.0, 0.55))) - pCrystalCutD();
    float m1 = -1e5, m2 = -1e5;
    for (int i = 0; i < 4; i++) {
      if (pl[i] > m1) { m2 = m1; m1 = pl[i]; }
      else if (pl[i] > m2) { m2 = pl[i]; }
    }
    float edge = smoothstep(0.085, 0.012, m1 - m2);
    col = mix(col, vec3(0.88, 0.97, 1.0), edge * 0.55);
    emis = edge * 1.15 + vein * 0.35;
  } else if (form == 6) {  // mobius two-tone along the band
    float th = atan(q.z, q.x);
    float s = 0.5 + 0.5 * sin(th * 3.0 - t * 0.8);
    col = mix(A, B, s);
    col = mix(col, C, pow(0.5 + 0.5 * cos(th * 6.0), 4.0) * 0.6);
  } else if (form == 7) {  // merkaba halves + glowing core
    // Colour by owning tetrahedron (nearest field), per-face tint shift,
    // and a glowing seam where the two tetrahedra intersect.
    vec2 td = merkabaPair(q);
    col = (td.x < td.y) ? A : B;
    float faceHash = hash13(vec3(dot(step(0.0, nq), vec3(1.0, 2.0, 4.0)),
                                 td.x < td.y ? 1.0 : 7.0, floor(u_seed)));
    col = mix(col, C, faceHash * 0.28);
    col *= 0.74 + 0.48 * faceHash;
    float seam = smoothstep(0.040, 0.004, abs(td.x - td.y));
    col = mix(col, C * 1.2, seam * 0.75);
    float core = smoothstep(0.34, 0.14, length(q));
    col = mix(col, C, core);
    emis = core * 1.2 + seam * 0.95;
  } else if (form == 8) {  // coral: trunk to polyp-tip gradient + rings
    float hgt = clamp((q.y + 0.9) / 1.8, 0.0, 1.0);
    col = mix(A, B, hgt);
    col = mix(col, C, smoothstep(0.72, 1.0, hgt));
    col *= 0.88 + 0.18 * sin(q.y * 26.0);
    emis = smoothstep(0.82, 1.0, hgt) * 0.55;
  } else if (form == 9) {  // jelly: bell gradient, spots, tentacle fade
    float bell = smoothstep(0.0, 0.55, q.y);
    col = mix(B, A, bell);
    float spots = smoothstep(0.62, 0.85, fbm3(q * 4.5 + gSeedOff));
    col = mix(col, C, spots * bell);
    emis = 0.35 * bell + spots * 0.5 + smoothstep(-0.2, -1.0, q.y) * 0.35;
  } else if (form == 10) {  // nacre bands around the ring
    float ang = atan(q.z, q.x);
    float s = 0.5 + 0.5 * sin(ang * (pTorusGrooves() * 0.25)
                              + sin(ang * 3.0 + t * 0.4) * 2.0);
    col = mix(A, B, s);
    col = mix(col, C, pow(s, 5.0) * 0.55);
  } else if (form == 11) {  // portal ring bands by radius
    float r = length(q.xy);
    float band = fract(r * 3.4 - t * 0.12);
    col = mix(A, B, band);
    col = mix(col, C, smoothstep(0.38, 0.0, r));
    emis = 0.35 + smoothstep(0.35, 0.0, r) * 0.9;
  } else if (form == 12) {  // molecule: atoms by axis, pale bonds, hot centre
    vec3 a = abs(q);
    float r = length(q);
    vec3 atomCol = (a.x > a.y && a.x > a.z) ? A : (a.y > a.z) ? B : C;
    col = mix(vec3(0.82, 0.84, 0.88), atomCol, smoothstep(0.48, 0.62, r));
    col = mix(col, C * 1.2, smoothstep(pMolCentre() + 0.04, 0.15, r));
    emis = smoothstep(pMolCentre() + 0.02, 0.12, r) * 0.6;
  } else if (form == 14) {  // strata bands by terrace height
    float r = length(q.xz);
    float ang2 = atan(q.z, q.x);
    // Match the SDF height exactly so bands land on the terraces.
    float hh = 0.55 * (1.0 - r)
             + 0.12 * sin(ang2 * (2.0 + floor(vPick(67.0) * 4.0))
                          + r * mix(3.5, 6.5, vPick(68.0)) + gMid * 2.0)
             + 0.05 * sin(r * 9.0 - t * 0.4);
    float layer = floor(hh / pPaperStep());
    float cyc = mod(layer, 4.0);
    col = (cyc < 0.5) ? mix(A, B, 0.30) : (cyc < 1.5) ? B
        : (cyc < 2.5) ? mix(A, C, 0.55) : mix(B, C, 0.45);
    col = mix(col, C, smoothstep(0.25, 0.0, r) * 0.7);
    // Dark contour line at each terrace boundary + shaded riser walls.
    float fr = fract(hh / pPaperStep());
    float contour = smoothstep(0.13, 0.0, min(fr, 1.0 - fr));
    float riser = smoothstep(0.78, 0.28, abs(nq.y));
    col *= 1.0 - 0.52 * contour;
    col *= 1.0 - 0.42 * riser;
    col *= 0.94 + 0.09 * sin(ang2 * 60.0 + r * 30.0);   // paper fibre
    emis = contour * 0.10;
  } else if (form == 15) {  // origami paper facets
    float facet = hash13(floor(nq * 4.0) + floor(u_seed));
    col = mix(A * 0.94, B, smoothstep(0.55, 0.78, facet) * 0.88);
    col = mix(col, C, smoothstep(0.28, 0.10, facet) * 0.75);
    // Undersides take the accent colour; body/neck read as folded core.
    col = mix(col, B * 0.92, smoothstep(0.10, -0.45, nq.y) * 0.55);
    if (abs(q.x) < 0.25 && q.z > -0.72 && q.z < 0.45) col = mix(col, B, 0.62);
    if (abs(q.x) < 0.16 && q.z >= 0.40) col = mix(col, C, 0.78);
    // Diagonal crease lines across the wings.
    float ax = abs(q.x);
    float crease = smoothstep(0.035, 0.0, abs(ax - 0.60 + q.z * 0.38))
                 + smoothstep(0.035, 0.0, abs(q.z + 0.02 - ax * 0.42));
    col *= 1.0 - 0.45 * clamp(crease, 0.0, 1.0);
    col *= 0.94 + 0.08 * sin(q.x * 40.0) * sin(q.z * 40.0);  // paper grain
    emis = clamp(crease, 0.0, 1.0) * 0.08;
  } else if (form == 16) {  // droplet: depth gradient
    col = mix(A, B, clamp(q.y * 0.7 + 0.55, 0.0, 1.0));
    col = mix(col, C, smoothstep(0.55, 0.95, q.y));
  } else if (form == 17) {  // ui slab: dark body, lit track, accent knob/pills
    float knobX = mix(-0.38, 0.38, 0.5 + 0.5 * sin(t * 0.8 + gMid * 2.2));
    col = mix(A * 0.55, A * 1.05 + B * 0.10, grad);
    col *= 0.96 + 0.05 * sin(q.x * 44.0) * sin(q.y * 44.0);  // micro grid
    bool front = q.z > 0.10;
    if (front && (abs(q.x) > 0.86 || abs(q.y) > 0.55)) { col = B * 0.85; emis = 0.26; }
    if (front && abs(q.y - 0.17) < 0.21 && abs(q.x) < 0.56) {
      // Toggle track: filled progress left of the knob, dark inset right.
      col = (q.x < knobX) ? B * 1.05 : A * 0.38;
      emis = (q.x < knobX) ? 0.42 : 0.02;
    }
    float knobD = length(q - vec3(knobX, 0.17, 0.22));
    if (knobD < 0.205) { col = C; emis = 0.85; }
    if (knobD < 0.075) { col = vec3(0.97); emis = 1.0; }
    if (front && abs(q.y + 0.30) < 0.10 && abs(q.x) < 0.72) {
      col = (q.x < -0.23) ? B : (q.x < 0.23) ? C : vec3(0.96, 0.94, 0.90);
      emis = 0.48;
    }
    if (front && abs(q.y + 0.54) < 0.05) { col = B * 1.1; emis = 0.62; }
  } else if (form == 18) {  // butterfly wing pattern: bands + eye spots
    vec2 w = vec2(abs(q.x), q.y);
    float r = length(w);
    float bands = 0.5 + 0.5 * sin(r * 11.0 - 1.2);
    col = mix(A, B, bands);
    float bs = pButterflyScale();
    float spot1 = smoothstep(0.20, 0.10, length(w - vec2(0.62 * bs, 0.38)));
    float spot2 = smoothstep(0.15, 0.07, length(w - vec2(0.48 * bs, -0.40)));
    col = mix(col, C, max(spot1, spot2));
    col = mix(col, A * 0.35, smoothstep(0.16, 0.05, abs(q.x)));  // body
    emis = max(spot1, spot2) * 0.35;
  } else if (form == 19) {  // fluid cells: Voronoi membrane glow
    vec4 v = voro(q * mix(1.8, 2.9, vPick(136.0))
                  + vec3(0.0, -t * 0.10, 0.0) + gSeedOff);
    col = mix(A, B, v.z);
    col = mix(col, C, smoothstep(0.65, 0.95, v.z));
    float membrane = exp(-v.w * 14.0);
    col += C * membrane * 0.6;
    emis = membrane * 0.7;
  } else if (form == 20) {  // data bars: per-cell tint, hot tops
    vec2 cell = floor((q.xz + 0.85) / pDataCell());
    float hsh = hash12(cell + floor(u_seed * 7.0));
    col = mix(A, B, hsh);
    col = mix(col, C, smoothstep(0.75, 0.98, hsh));
    if (nq.y > 0.75) { col = mix(col, C, 0.65); emis = 0.65; }
    if (q.y < -0.68) { col = A * 0.45; emis = 0.0; }
  } else if (form == 21) {  // prism tunnel facets: sector x segment palette
    float speed = 1.15 + 0.85 * gLow;
    float seg = (q.z + t * speed) / 1.10;
    vec2 xy = rot2(q.xy, tunnelTwist(q.z));
    float ang = atan(xy.y, xy.x);
    float sector = floor((ang + PI) / (PI * 0.25));       // 8 kaleido facets
    float cyc = fract(sector * 0.125 + floor(seg) * 0.171 + u_seed * 0.07);
    col = mix(A, B, smoothstep(0.0, 0.5, cyc));
    col = mix(col, C, smoothstep(0.55, 1.0, cyc) * 0.55);  // C = accent only
    // Bounded palette rotation: the old (floor(seg)*0.13 - t*0.08) term is
    // ~2 rad at proof time/bands and rotated violet/blue into pink/orange.
    col = hueRot(col, (0.16 * sin(floor(seg) * 0.85 - t * 0.22)
                     + 0.10 * sin(t * 0.13)) * (0.35 + 0.65 * gMid));
    col = mix(vec3(dot(col, vec3(0.333))), col, 1.25);
    // Blue-dominance clamp: whatever the seed/palette cycle does, tunnel
    // panels stay deep violet/blue (red/green can never outrun blue).
    col = vec3(min(col.r, col.b * 0.72 + 0.04),
               min(col.g, col.b * 0.62 + 0.03),
               max(col.b, 0.35));
    // Cinematic depth (pass 2): panels deep, alternate sectors stepped,
    // groove darkening at facet boundaries, darkness toward vanishing point.
    float segF = fract(seg);
    col *= 0.78;
    col *= 0.80 + 0.30 * mod(sector, 2.0);
    col *= 0.62 + 0.55 * sin(segF * PI);                  // panel centre lit
    col *= 1.0 - 0.55 * pow(abs(cos(ang * 4.0)), 30.0);   // facet grooves
    col *= clamp((q.z + 6.5) / 9.5, 0.12, 1.0);           // depth falloff
    // Narrow bright frame line on each diamond ridge only.
    float ridgeLine = pow(0.5 + 0.5 * cos(segF * TAU), 42.0);
    float corner = pow(abs(cos(ang * 2.0)), 24.0);        // diamond corners
    col = mix(col, vec3(0.62, 0.78, 1.0), ridgeLine * 0.40);
    emis = 0.02 + ridgeLine * (0.26 + 0.24 * gLow) + corner * 0.06;
    // Marbles: exact centre test (same layout as the SDF) so they read as
    // distinct material spheres, not a painted centre blob.
    float md = 1e5; float midx = 0.0;
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float mz = 0.7 - mod(t * (0.75 + 0.45 * gLow) + fi * 1.85, 7.4);
      float ma = t * 0.7 + fi * (PI * 0.5) + gMid * 1.2;
      float dd = length(q - vec3(cos(ma) * 0.48, sin(ma) * 0.48, mz));
      if (dd < md) { md = dd; midx = fi; }
    }
    if (md < 0.195) {
      vec3 mcol = mix(C, B, 0.35 + 0.55 * fract(midx * 0.37 + 0.2));
      mcol = mix(vec3(dot(mcol, vec3(0.333))), mcol, 1.20);
      mcol = vec3(min(mcol.r, mcol.b * 0.80 + 0.05),
                  min(mcol.g, mcol.b * 0.70 + 0.04),
                  max(mcol.b, 0.40));
      float swirl = 0.5 + 0.5 * sin((q.y + q.z) * 16.0 + t * 2.0 + midx * 2.1);
      col = mcol * (0.45 + 0.85 * swirl);
      col *= clamp((q.z + 6.5) / 9.0, 0.30, 1.0);
      emis = 0.30 + 0.20 * swirl;
    }
  } else if (form == 22) {  // cloud: bright tops, shaded bellies, fbm detail
    float f = fbm4(q * mix(2.0, 3.3, vPick(84.0))
                   + vec3(t * 0.07, 0.0, 0.0) + gSeedOff);
    col = mix(A, vec3(0.96, 0.97, 1.0), clamp(grad * 0.8 + f * 0.35, 0.0, 1.0));
    col = mix(col, B, smoothstep(0.45, 0.05, grad) * 0.55);
    col = mix(col, C, smoothstep(0.75, 0.95, f) * 0.35);
  } else if (form == 23) {  // carved relief patina
    float r = length(q.xy);
    float ang = atan(q.y, q.x);
    float pat = 0.5 + 0.5 * cos(ang * pReliefPetals()) * cos(r * 16.0);
    col = mix(A, B, pat);
    col = mix(col, C, smoothstep(0.30, 0.05, r));
    col *= 0.85 + 0.30 * fbm3(q * 6.0 + gSeedOff);
    emis = smoothstep(0.28, 0.05, r) * 0.5;
  } else if (form == 24) {  // polyrhythm rings coloured by radius
    float r = length(q.xy);
    col = (r < 0.58) ? A : (r < 0.85) ? B : C;
    col = mix(col, C * 1.15, smoothstep(0.22, 0.05, r));
    emis = 0.75;
  } else if (form == 25) {  // monster: bioluminescent spots, eyes, teeth
    float spots = smoothstep(0.60, 0.82, fbm3(q * 3.4 + gSeedOff));
    col = mix(A, B, grad);
    col = mix(col, C, spots * 0.8);
    emis = spots * (0.7 + 0.8 * gHigh);
    vec3 f = q; f.x = abs(f.x);
    float eyeD = min(length(f - vec3(0.54, 0.98, 0.36)),
                     length(q - vec3(0.0, 1.09, 0.40)));
    if (eyeD < 0.175) {
      col = vec3(0.94, 0.96, 0.98); emis = 0.05;
      vec3 ec = (length(f - vec3(0.54, 0.98, 0.36)) <
                 length(q - vec3(0.0, 1.09, 0.40)))
              ? vec3(0.54, 0.98, 0.36) : vec3(0.0, 1.09, 0.40);
      vec2 rel = (ec.x > 0.1) ? (f.xy - ec.xy) : (q.xy - ec.xy);
      if (length(rel) < 0.075 && q.z > ec.z + 0.05) { col = C * 0.35; emis = 0.25; }
    }
    if (q.z > 0.55 && q.y < -0.14 && q.y > -0.48 && abs(q.x) < 0.42) {
      col = mix(col, vec3(0.92, 0.90, 0.82), 0.8); emis = 0.0;   // teeth/mouth
    }
    if (abs(q.x) > 0.62 && q.y > 0.35) col = mix(col, C, 0.55);  // horns
  } else if (form == 26) {  // shattered: dark plates, molten seams
    vec4 v = voro(q * pVoroShatter() + gSeedOff);
    col = mix(A * 0.55, B * 0.8, v.z);
    float molten = exp(-v.w * 11.0);
    col = mix(col, C, molten);
    emis = molten * (1.3 + 1.2 * gLow);
  } else if (form == 28) {  // gyroid: node glow, depth-banded walls
    float gf = mix(3.1, 4.7, vPick(92.0));
    vec3 gp = q * gf + gVar.w * TAU;
    float g = sin(gp.x) * cos(gp.y) + sin(gp.y) * cos(gp.z)
            + sin(gp.z) * cos(gp.x);
    float r = length(q);
    col = mix(A, B, clamp(r * 0.9, 0.0, 1.0));
    col = mix(col, C, smoothstep(0.55, 0.95, abs(g)) * 0.65);
    col *= 0.75 + 0.45 * smoothstep(0.0, 0.7, abs(g));
    emis = smoothstep(0.75, 1.05, abs(g)) * 0.55
         + smoothstep(0.30, 0.05, r) * 0.7;
  } else if (form == 29) {  // helix: strand two-tone by height phase
    float th = atan(q.z, q.x);
    float s = 0.5 + 0.5 * sin(th * 2.0 + q.y * mix(5.0, 8.0, vPick(137.0))
                              - t * 1.4);
    col = mix(A, B, s);
    col = mix(col, C, pow(s, 5.0) * 0.6);
    col = mix(col, C * 1.15, smoothstep(0.16, 0.05, length(q.xz)));
    emis = pow(s, 8.0) * 0.4 + smoothstep(0.16, 0.05, length(q.xz)) * 0.5;
  } else if (form == 30) {  // star prism: sector facets + radial bands
    float points = 5.0 + floor(vPick(101.0) * 4.0);
    float r = length(q.xy);
    float ang = atan(q.y, q.x);
    float sector = floor(mod(ang, TAU) / (TAU / points));
    float facet = fract(sector * 0.37 + vPick(138.0));
    col = mix(A, B, facet);
    col = mix(col, C, smoothstep(0.42, 0.05, r));
    col *= 0.82 + 0.30 * sin(r * mix(14.0, 22.0, vPick(139.0)));
    col = mix(col, C * 1.2, smoothstep(0.30, 0.10, r) * smoothstep(0.15, 0.35, q.z));
    emis = smoothstep(0.35, 0.05, r) * 0.7;
  } else if (form == 31) {  // nested shells: colour by shell radius
    float r = length(q);
    col = (r > 0.82) ? A : (r > 0.55) ? B : (r > 0.30) ? mix(B, C, 0.55) : C;
    col *= 0.85 + 0.30 * sin(atan(q.z, q.x) * gLobes + r * 9.0);
    emis = smoothstep(0.28, 0.05, r) * 1.1;
  } else if (form == 32) {  // crystal cluster: facet hash + tip glow
    float facet = hash13(floor(nq * 3.0) + floor(u_seed));
    col = mix(A, B, clamp((q.y + 0.7) / 1.7, 0.0, 1.0));
    col = mix(col, C, facet * 0.45);
    col = mix(vec3(dot(col, vec3(0.333))), col, 1.45);
    col *= 0.78 + 0.44 * facet;
    emis = smoothstep(0.45, 1.0, q.y) * 0.65;
  } else if (form == 33) {  // wave ribbon: travelling stripes, bright edges
    float th = atan(q.z, q.x);
    float waves = 3.0 + floor(vPick(120.0) * 4.0);
    float s = 0.5 + 0.5 * sin(th * waves * 2.0 - t * 2.0 + gVar.w * TAU);
    col = mix(A, B, s);
    col = mix(col, C, pow(s, 6.0) * 0.65);
    float edge = smoothstep(0.55, 0.95, abs(nq.y));
    col = mix(col, C * 1.15, edge * 0.35);
    emis = pow(s, 10.0) * 0.45;
  } else if (form == 34) {  // lotus: petal gradient, veins, glowing heart
    float r = length(q.xz);
    float ang = atan(q.z, q.x);
    float petals = 6.0 + floor(vPick(125.0) * 4.0);
    float vein = pow(abs(cos(ang * petals * 0.5 + gVar.w * PI)), 14.0);
    col = mix(A, B, clamp((q.y + 0.55) / 1.35, 0.0, 1.0));
    col = mix(col, C, smoothstep(0.38, 0.05, r) * smoothstep(-0.1, 0.45, q.y));
    col = mix(col, C * 1.1, vein * smoothstep(0.25, 0.75, r) * 0.45);
    col *= mix(0.55, 1.0, smoothstep(-0.75, -0.1, q.y));
    emis = smoothstep(0.34, 0.05, r) * smoothstep(0.0, 0.5, q.y) * 0.8
         + vein * 0.18;
  } else if (form == 35) {  // spiro torus: lobe bands around the ring
    float th = atan(q.z, q.x);
    float m = 3.0 + floor(vPick(130.0) * 5.0);
    float s = 0.5 + 0.5 * sin(th * m * 2.0 + gVar.w * TAU + t * 0.5);
    col = mix(A, B, s);
    col = mix(col, C, pow(s, 5.0) * 0.6);
    col = mix(col, C * 1.15, smoothstep(0.24, 0.05, length(q)));
    emis = pow(s, 9.0) * 0.4 + smoothstep(0.24, 0.05, length(q)) * 0.6;
  } else if (form == 36) {  // material slab: dedicated tint leads, no emissive
    col = vec3(0.5); emis = 0.0;
  } else if (form == 27) {  // glass marble tint (ribbons added in shading)
    float band = 0.5 + 0.5 * sin(dot(q, vec3(2.0, 3.0, 1.0)) * 2.2 + t * 0.5);
    col = mix(A, B, band);
    col = mix(col, C, pow(band, 5.0) * 0.6);
  }
  col = hueRot(col, u_hue + sin(u_seed * 12.9898) * 0.22
                    * (form == 21 ? 0.30 : 1.0));
  return vec4(max(col, vec3(0.0)), emis);
}

// ----------------------------------------------------------------- backdrop
// Strip-light studio environment + palette gradient + sparkle field.
// Direction-based so reflections/refractions sample the same world.
vec3 backdrop(vec3 rd) {
  float h = clamp(rd.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 col = mix(u_colA * 0.018, u_colB * 0.032, h);
  col += u_colC * 0.014 * pow(1.0 - abs(rd.y), 3.0);          // horizon glow
  if (gMotif >= 31) {  // dedicated materials: neutral studio, no palette wash
    col = mix(vec3(0.012, 0.014, 0.020), vec3(0.030, 0.034, 0.044), h);
  }
  float strip = exp(-pow((rd.y - 0.42) * 5.5, 2.0))
              * (0.55 + 0.45 * sin(atan(rd.z, rd.x) * 2.0));
  col += vec3(0.55, 0.60, 0.68) * strip * 0.045;              // softbox strip
  float strip2 = exp(-pow((rd.y + 0.35) * 7.0, 2.0));
  col += u_colB * strip2 * 0.05;
  // Sparkle field (highs raise density/brightness).
  vec3 cell = floor(rd * 96.0);
  float sp = (gMotif >= 31 ? 0.0 : step(0.9993 - 0.0012 * gHigh, hash13(cell)));  // no sparkle stars on specimens
  col += vec3(0.9) * sp * (0.15 + 0.45 * gHigh);
  return col;
}
// Tunnel vanishing-point glow with per-channel chromatic fringing.
vec3 tunnelBg(vec2 ndc) {
  float r = length(ndc);
  float disp = u_optics2.z * (0.6 + 0.8 * gHigh);
  vec3 col;
  for (int i = 0; i < 3; i++) {
    float fi = float(i) - 1.0;
    float rr = r * (1.0 + fi * 0.025 * disp);
    float rings = 0.5 + 0.5 * sin(rr * 26.0 - gTime * 4.0 + fi * disp * 1.2);
    col[i] = exp(-rr * 2.6) * (0.15 + 0.09 * rings)
           + exp(-rr * 7.0) * 0.20;
  }
  // Vanishing point stays violet/blue: tint from colB with the same
  // blue-dominance clamp as the panels, never the pink colC.
  vec3 tint = vec3(min(u_colB.r, u_colB.b * 0.65 + 0.05),
                   min(u_colB.g, u_colB.b * 0.75 + 0.05),
                   max(u_colB.b, 0.55));
  return col * mix(vec3(0.85), tint * 1.25, 0.65) + u_colA * 0.018;
}

// ------------------------------------------------------- march helpers
vec3 calcNormal(vec3 p) {
  // Tetrahedron gradient (4 taps).
  const float e = 0.0022;
  const vec2 k = vec2(1.0, -1.0);
  return normalize(k.xyy * map(p + k.xyy * e) + k.yyx * map(p + k.yyx * e) +
                   k.yxy * map(p + k.yxy * e) + k.xxx * map(p + k.xxx * e));
}
float softShadow(vec3 ro, vec3 rd) {
  // iq soft shadow: penumbra from min(k*d/t) along the light ray.
  float res = 1.0;
  float t = 0.03;
  int shTaps = u_steps < 80 ? 7 : 12; // v16 throughput drill
  for (int i = 0; i < 12; i++) { if (i >= shTaps) break;
    float h = map(ro + rd * t);
    res = min(res, 11.0 * h / t);
    t += clamp(h, 0.025, 0.30);
    if (res < 0.02 || t > 2.6) break;
  }
  return clamp(res, 0.0, 1.0);
}
float calcAO(vec3 p, vec3 n) {
  // 5-tap ambient occlusion along the normal.
  float occ = 0.0;
  float sca = 1.0;
  int aoTaps = u_steps < 80 ? 3 : 5;
  for (int i = 0; i < 5; i++) { if (i >= aoTaps) break;
    float h = 0.02 + 0.11 * float(i);
    float d = map(p + n * h);
    occ += (h - d) * sca;
    sca *= 0.72;
  }
  return clamp(1.0 - 1.7 * occ, 0.0, 1.0);
}

// Intricate detailing layer strength per form (pass 2): soft/transmissive
// forms get a whisper, hard forms full etching. Applied once per hit pixel
// in shade() — never in the march — so cost is one fbm3 + two hashes.
float detailOf(int form) {
  if (form == 36) return 0.06;  // dedicated materials: no generic etch
  if (form == 21) return 0.10;
  if (form == 22) return 0.30;
  if (form == 27) return 0.20;
  if (form == 9)  return 0.45;
  if (form == 17 || form == 15) return 0.55;
  if (form == 34) return 0.55;
  if (form == 31) return 0.60;
  if (form == 28 || form == 33) return 0.70;
  if (form == 29 || form == 35) return 0.85;
  return 1.0;
}
// Per-form camera framing: small/flat forms sit closer so they fill the
// card like the sphere forms do. Morph-blended in main.
float frameOf(int form) {
  if (form == 3)  return 0.72;   // mandala-lathe
  if (form == 14) return 0.74;   // paper-layers
  if (form == 15) return 0.80;   // origami
  if (form == 17) return 0.70;   // ui-slab
  if (form == 7)  return 0.84;   // merkaba (tips now inside bounds)
  if (form == 5)  return 0.90;   // crystal
  if (form == 2 || form == 13) return 0.90;
  if (form == 12) return 0.92;
  if (form == 30) return 0.85;   // star-prism
  if (form == 33 || form == 34) return 0.90;
  if (form == 29 || form == 35) return 0.92;
  if (form == 36) return 0.88;  // material slab fills card
  if (form == 28 || form == 31 || form == 32) return 0.95;
  return 1.0;
}

// ------------------------------------------------------------ motif layer
// Host-authored identity pattern, evaluated once per hit pixel in
// object space (domain-warped, form-posed via localP) so it stays
// registered to the form and rides domain deformation. Returns a
// palette-space description, never raw colour: fill picks A->B, hi is
// the bright line/vein mask (toward C + emissive), lo the dark groove
// mask, var a per-cell/per-band variation, bump/bumpDir the micro-
// normal perturbation. Counts/frequencies are variant-parameterised
// and kept coarse enough to read at mobile card size; texture scale
// (u_identity.w) multiplies every frequency.
struct Motif {
  float fill; float hi; float lo; float vari;
  float bump; vec3 bumpDir; float emis;
  vec3 tint; float tintAmt;  // dedicated albedo / F0 tint (motifs >=18)
  // v17 engine fields; -1 = unset (legacy scalar path), else authored map.
  float roughMap;            // spatial roughness [0.03,0.96]
  vec3 sssCol; float sssAmt; // per-channel SSS colour + amount (0 = none)
  float filmNmField;         // film thickness field nm (-1 unset, 0 off)
  float filmAmt; float filmMetal;  // film strength; 1 = oxide-on-metal (no pi flip)
  vec3 anisoDir; float anisoAmt;   // anisotropic GGX axis + amount 0..1
  vec3 emisCol;              // authored emissive colour, default 0
  float coat;                // clearcoat amount approx (0..1, rough 0.08)
  float sheenAmt; vec3 sheenCol;   // Charlie-approx rim sheen
  vec3 f0; float f0Amt;      // authored linear F0 (metals)
  float transAmt;            // transmission override (-1 unset)
  float aoMul;               // pit/crease AO multiplier
  float metalAmt;            // metalness override (-1 unset)
};
Motif motifLayer(vec3 pObj, vec3 nObj) {
  Motif m;
  m.fill = 0.5; m.hi = 0.0; m.lo = 0.0; m.vari = vPick(160.0);
  m.bump = 0.0; m.bumpDir = vec3(0.0, 1.0, 0.0); m.emis = 0.0;
  m.tint = vec3(0.0); m.tintAmt = 0.0;
  m.roughMap = -1.0; m.sssCol = vec3(1.0); m.sssAmt = -1.0;
  m.filmNmField = -1.0; m.filmAmt = 0.0; m.filmMetal = 0.0;
  m.anisoDir = vec3(0.0, 1.0, 0.0); m.anisoAmt = 0.0;
  m.emisCol = vec3(0.0); m.coat = 0.0;
  m.sheenAmt = 0.0; m.sheenCol = vec3(1.0);
  m.f0 = vec3(0.04); m.f0Amt = 0.0; m.transAmt = -1.0; m.aoMul = 1.0;
  m.metalAmt = -1.0;
  if (gMotifStr <= 0.003) return m;
  int form = domForm();
  vec3 q = localP(form, pObj);
  vec3 nq = localP(form, nObj);
  bool face = faceXYForm(form);
  vec2 plane = face ? q.xy : q.xz;
  float rad = length(plane);
  float ang = face ? atan(q.y, q.x) : atan(q.z, q.x);
  float axis = face ? q.z : q.y;
  float r3 = length(q);
  vec3 dir = q / max(r3, 1e-4);
  vec3 tang = face ? vec3(-sin(ang), cos(ang), 0.0)
                   : vec3(-sin(ang), 0.0, cos(ang));
  vec3 radial = face ? vec3(cos(ang), sin(ang), 0.0)
                     : vec3(cos(ang), 0.0, sin(ang));
  vec3 axisDir = face ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  float s = gTexScale;
  float ph0 = gVar.w * TAU;

  if (gMotif == 0) {  // none/organic: soft mottling only
    float f = fbm3(q * (1.9 * s) + gSeedOff);
    m.fill = smoothstep(0.32, 0.78, f);
    m.hi = smoothstep(0.68, 0.90, f) * 0.45;
    m.lo = (1.0 - smoothstep(0.18, 0.42, f)) * 0.55;
    m.vari = f; m.bump = (f - 0.5) * 0.6; m.bumpDir = dir;
  } else if (gMotif == 1) {  // voronoi-cell: domed plates, dark walls
    vec4 v = voro(q * (mix(1.9, 2.9, vPick(162.0)) * s) + gSeedOff);
    m.fill = v.z; m.vari = v.z;
    m.lo = exp(-v.w * 9.0);
    m.hi = (1.0 - smoothstep(0.05, 0.35, v.x)) * 0.40;
    m.bump = (1.0 - smoothstep(0.05, 0.45, v.x)) - m.lo;
    m.bumpDir = dir; m.emis = m.lo * 0.15;
  } else if (gMotif == 2) {  // ribbed/helicoid: twisting ribs
    float n = 10.0 + floor(vPick(163.0) * 9.0);          // 10..18 ribs
    float phase = ang * n + axis * mix(2.0, 5.0, vPick(164.0)) * s + ph0;
    float rib = cos(phase);
    m.fill = 0.5 + 0.5 * rib; m.vari = m.fill;
    m.hi = smoothstep(0.60, 0.98, rib) * 0.75;
    m.lo = smoothstep(0.55, 0.95, -rib);
    m.bump = sin(phase); m.bumpDir = tang;
  } else if (gMotif == 3) {  // glitch/slice: shifted slice bands
    float bands = 6.0 + floor(vPick(165.0) * 5.0);       // 6..10 slices
    float sc = (axis * 0.5 + 0.5) * bands * s;
    float slice = floor(sc);
    float h = hash13(vec3(slice, floor(u_seed * 7.0), 3.0));
    float u = (plane.x + (h - 0.5) * 0.9)
            * mix(3.0, 5.0, vPick(166.0)) * s;
    m.fill = mix(h, step(0.5, fract(u)), 0.55);
    float fb = fract(sc);
    m.lo = 1.0 - smoothstep(0.0, 0.10, min(fb, 1.0 - fb));
    m.hi = step(0.82, h) * (0.55 + 0.45 * sin(plane.x * 20.0));
    m.vari = h; m.bump = (h - 0.5) * 1.2; m.bumpDir = vec3(1.0, 0.0, 0.0);
    m.emis = m.hi * 0.50;
  } else if (gMotif == 4) {  // cloud/soft: slow puff field
    float f = fbm3(q * (1.7 * s) + vec3(gTime * 0.03, 0.0, 0.0)
                   + gSeedOff);
    m.fill = smoothstep(0.28, 0.82, f);
    m.hi = smoothstep(0.62, 0.92, f) * 0.60;
    m.lo = (1.0 - smoothstep(0.22, 0.48, f)) * 0.55;
    m.vari = f; m.bump = (f - 0.5) * 0.5; m.bumpDir = dir;
  } else if (gMotif == 5) {  // phyllotaxis/petal: petal layers + seed heart
    float n = 6.0 + floor(vPick(167.0) * 6.0);           // 6..11 petals
    float petal = cos(ang * n + ph0);
    float rings = sin(rad * mix(7.0, 11.0, vPick(168.0)) * s
                      - abs(petal) * 2.0);
    float open = smoothstep(0.08, 0.75, rad);
    m.fill = clamp(0.5 + 0.38 * petal * open + 0.22 * rings, 0.0, 1.0);
    m.hi = pow(max(petal, 0.0), 10.0) * smoothstep(0.15, 0.60, rad)
         * (1.0 - smoothstep(0.95, 1.25, rad));
    m.hi += (1.0 - smoothstep(0.12, 0.30, rad))
          * (0.5 + 0.5 * sin(rad * 34.0 * s));
    m.lo = pow(max(-petal, 0.0), 6.0) * 0.70 * smoothstep(0.10, 0.70, rad);
    m.vari = 0.5 + 0.5 * rings;
    m.bump = sin(ang * n + ph0) * smoothstep(0.10, 0.80, rad);
    m.bumpDir = tang; m.emis = m.hi * 0.25;
  } else if (gMotif == 6) {  // sacred-geometry lines: rings/spokes/vesica
    float pick = vPick(169.0);
    float n = pick < 0.33 ? 6.0 : (pick < 0.66 ? 8.0 : 12.0);
    float ringD = abs(fract(rad * mix(2.6, 3.6, vPick(170.0)) * s
                            + ph0 * 0.1) - 0.5);
    float ringLine = 1.0 - smoothstep(0.03, 0.10, ringD);
    float spoke = smoothstep(0.84, 0.995, abs(cos(ang * n * 0.5 + ph0)));
    float circ = 0.0;
    for (int i = 0; i < 3; i++) {
      float a = ph0 + float(i) * TAU / 3.0;
      vec2 c = vec2(cos(a), sin(a)) * 0.42;
      float d = abs(length(plane - c) - 0.42);
      circ = max(circ, 1.0 - smoothstep(0.015, 0.06, d));
    }
    m.hi = max(ringLine, max(spoke, circ));
    m.fill = clamp(0.5 + 0.25 * cos(ang * n + ph0)
                   + 0.25 * sin(rad * 6.0 * s), 0.0, 1.0);
    float sector = mod(floor((ang + PI) / TAU * n), 2.0);
    m.lo = sector * 0.35 * (1.0 - m.hi);
    m.vari = m.fill; m.bump = m.hi - 0.3; m.bumpDir = radial;
    m.emis = m.hi * 0.45;
  } else if (gMotif == 7) {  // kaleido/orbit-trap: folded trap bands
    float n = 6.0 + floor(vPick(171.0) * 7.0);           // 6..12 sectors
    float sec = TAU / n;
    float fa = abs(mod(ang + ph0, sec) - sec * 0.5);
    float freq = mix(8.0, 13.0, vPick(172.0)) * s;
    float trap = sin(rad * freq + cos(fa * n) * 2.4 - gTime * 0.25);
    m.fill = 0.5 + 0.5 * trap;
    m.hi = pow(m.fill, 7.0);
    m.lo = 1.0 - smoothstep(0.02, 0.09, sec * 0.5 - fa);
    m.vari = 0.5 + 0.5 * cos(fa * n);
    m.bump = cos(rad * freq + cos(fa * n) * 2.4); m.bumpDir = radial;
    m.emis = m.hi * 0.50;
  } else if (gMotif == 8) {  // lattice/frame: cube-edge frame grid
    float freq = mix(2.2, 3.4, vPick(173.0)) * s;
    vec3 gp = q * freq + gSeedOff * 0.13;
    vec3 a = smoothstep(vec3(0.34), vec3(0.5), abs(fract(gp) - 0.5));
    float frame = max(min(a.x, a.y), max(min(a.y, a.z), min(a.z, a.x)));
    m.vari = hash13(floor(gp));
    m.fill = m.vari * 0.70 + 0.15;
    m.hi = frame; m.lo = (1.0 - frame) * 0.22;
    m.bump = frame - 0.35; m.bumpDir = dir; m.emis = frame * 0.30;
  } else if (gMotif == 9) {  // chladni/cymatic: nodal lines of modes
    float mx = 2.0 + floor(vPick(174.0) * 4.0);
    float my = 2.0 + floor(vPick(175.0) * 4.0);
    float mz = 2.0 + floor(vPick(176.0) * 4.0);
    float f = (sin(PI * mx * q.x * s + ph0) * sin(PI * my * q.y * s)
             + sin(PI * my * q.y * s) * sin(PI * mz * q.z * s)
             + sin(PI * mz * q.z * s)
             * sin(PI * mx * q.x * s + ph0)) / 1.5;
    m.fill = clamp(0.5 + 0.5 * f, 0.0, 1.0); m.vari = m.fill;
    m.lo = 1.0 - smoothstep(0.04, 0.22, abs(f));         // nodal lines
    m.hi = smoothstep(0.25, 0.75, abs(f)) * 0.45;        // antinodes
    m.bump = f * 0.8; m.bumpDir = dir; m.emis = m.lo * 0.20;
  } else if (gMotif == 10) {  // marbling/fluid veins: warped bands
    float warp = fbm3(q * (1.5 * s) + gSeedOff);
    float phase = (q.x * 1.6 + q.y * 0.7 + q.z * 1.1)
                * mix(4.5, 7.0, vPick(177.0)) * s + warp * 9.0;
    float v = sin(phase);
    m.fill = 0.5 + 0.5 * v; m.vari = warp;
    m.hi = smoothstep(0.78, 0.99, v);
    m.lo = smoothstep(0.78, 0.99, -v) * 0.80;
    m.bump = cos(phase) * 0.6;
    m.bumpDir = normalize(vec3(1.6, 0.7, 1.1)); m.emis = m.hi * 0.20;
  } else if (gMotif == 11) {  // log-spiral arms
    float arms = 1.0 + floor(vPick(178.0) * 3.0);        // 1..3 arms
    float sp = ang * arms
             - log(max(rad, 0.06)) * mix(3.5, 6.0, vPick(179.0)) * s
             + ph0;
    float f = cos(sp);
    m.fill = 0.5 + 0.5 * f; m.vari = m.fill;
    m.hi = pow(max(f, 0.0), 5.0) * smoothstep(0.04, 0.25, rad);
    m.lo = pow(max(-f, 0.0), 4.0) * 0.65;
    m.bump = sin(sp) * 0.7; m.bumpDir = tang; m.emis = m.hi * 0.35;
  } else if (gMotif == 12) {  // agate/contour bands: warped-radius strata
    float wr = r3 + 0.16 * sin(ang * 3.0 + ph0)
             + 0.10 * sin(axis * 4.2 + ph0 * 1.7)
             + 0.06 * sin(ang * 7.0 - axis * 3.0);
    float bc = wr * mix(4.5, 7.5, vPick(180.0)) * s;
    float bi = floor(bc), bf = fract(bc);
    m.vari = hash13(vec3(bi, floor(u_seed * 7.0), 1.0));
    m.fill = clamp(mix(m.vari, bf, 0.55), 0.0, 1.0);
    m.lo = 1.0 - smoothstep(0.0, 0.09, min(bf, 1.0 - bf));
    m.hi = step(0.78, m.vari) * smoothstep(0.35, 0.65, bf)
         * (1.0 - smoothstep(0.65, 0.95, bf));
    m.bump = sin(bc * TAU) * 0.55; m.bumpDir = dir; m.emis = m.hi * 0.25;
  } else if (gMotif == 13) {  // scale arcs: staggered overlapping rows
    float rows = mix(6.0, 9.0, vPick(181.0)) * s;
    float cols = 10.0 + floor(vPick(182.0) * 7.0);       // 10..16 around
    float vc = (q.y * 0.5 + 0.5) * rows;
    float row = floor(vc);
    float uc = face ? (plane.x * 0.5 + 0.5) * cols + mod(row, 2.0) * 0.5
                    : (ang / TAU + 0.5) * cols + mod(row, 2.0) * 0.5;
    float cu = fract(uc) - 0.5, cv = fract(vc);
    float arcD = length(vec2(cu * 1.15, cv - 0.15));
    m.vari = hash13(vec3(row, floor(uc), 2.0));
    m.fill = clamp(cv * 0.75 + 0.25 * m.vari, 0.0, 1.0);
    m.hi = (1.0 - smoothstep(0.03, 0.11, abs(arcD - 0.48))) * 0.75;
    m.lo = smoothstep(0.75, 0.95, cv) * 0.45;
    m.bump = sin(cv * PI) * 0.7; m.bumpDir = vec3(0.0, 1.0, 0.0);
  } else if (gMotif == 14) {  // eye/iris: pupil, striations, limbal ring
    vec3 eyeDir = normalize(vec3((gVar.x - 0.5) * 0.7,
                                 (gVar.y - 0.5) * 0.7, 1.0));
    float cosE = clamp(dot(dir, eyeDir), -1.0, 1.0);
    float e = sqrt(max(0.0, 2.0 - 2.0 * cosE));         // chord distance
    vec3 t1 = normalize(cross(vec3(0.0, 1.0, 0.0), eyeDir));
    vec3 t2 = cross(eyeDir, t1);
    float ea = atan(dot(dir, t2), dot(dir, t1));
    float stri = cos(ea * (18.0 + floor(vPick(183.0) * 14.0)));
    float rings = sin(e * mix(16.0, 24.0, vPick(184.0)) * s);
    float iris = 1.0 - smoothstep(0.50, 0.62, e);
    float pupil = 1.0 - smoothstep(0.14, 0.20, e);
    m.fill = clamp(0.5 + 0.30 * stri + 0.25 * rings, 0.0, 1.0) * iris;
    m.hi = (1.0 - smoothstep(0.02, 0.07, abs(e - 0.56))) * 0.90
         + smoothstep(0.70, 0.98, stri) * iris * 0.45;
    m.lo = max(pupil, (1.0 - iris) * 0.40);
    m.vari = 0.5 + 0.5 * stri;
    m.bump = stri * 0.5 * iris; m.bumpDir = tang; m.emis = m.hi * 0.30;
  } else if (gMotif == 15) {  // feather/barb: shaft + diagonal barbs
    float u = q.x, v = q.y;
    float width = 0.78 * sin(PI * clamp((v + 1.05) / 2.1, 0.0, 1.0))
                + 0.08;
    float vane = 1.0 - smoothstep(width - 0.08, width + 0.08, abs(u));
    float phase = (abs(u) * mix(7.0, 11.0, vPick(185.0))
                   - v * mix(5.0, 8.0, vPick(186.0))) * s + ph0;
    float barb = 0.5 + 0.5 * sin(phase);
    m.fill = clamp(0.25 + 0.65 * barb, 0.0, 1.0) * vane
           + 0.12 * (1.0 - vane);
    m.hi = pow(barb, 6.0) * vane * 0.70 + exp(-abs(u) * 14.0) * 0.90;
    m.lo = (1.0 - vane) * 0.50 + pow(1.0 - barb, 6.0) * vane * 0.55;
    m.vari = barb; m.bump = cos(phase) * 0.65 * vane;
    m.bumpDir = vec3(u >= 0.0 ? 1.0 : -1.0, 0.0, 0.0);
    m.emis = m.hi * 0.18;
  } else if (gMotif == 16) {  // ui/toggle/pill: pill grid with knobs
    float cols = 2.0 + floor(vPick(187.0) * 2.0);        // 2..3
    float rows = 2.0 + floor(vPick(200.0) * 2.0);
    vec2 g = vec2((plane.x * 0.5 + 0.5) * cols,
                  (plane.y * 0.5 + 0.5) * rows);
    vec2 cell = floor(g);
    vec2 local = fract(g) - 0.5;
    float d = sdSeg2(local, vec2(-0.20, 0.0), vec2(0.20, 0.0)) - 0.17;
    float inside = 1.0 - smoothstep(-0.02, 0.03, d);
    float outline = 1.0 - smoothstep(0.01, 0.06, abs(d));
    float h = hash13(vec3(cell, floor(u_seed * 7.0)));
    vec2 knobC = vec2(h < 0.5 ? -0.20 : 0.20, 0.0);
    float knob = 1.0 - smoothstep(0.10, 0.15, length(local - knobC));
    float fade = face ? mix(0.35, 1.0, abs(nq.z)) : 1.0;
    m.fill = mix(0.5, mix(0.18, 0.35 + 0.55 * h, inside), fade);
    m.hi = max(outline, knob) * fade;
    m.lo = (1.0 - inside) * 0.30 * fade;
    m.vari = h; m.bump = (inside - 0.3) * fade; m.bumpDir = axisDir;
    m.emis = m.hi * 0.55;
  } else if (gMotif == 17) {  // foil/silk/moire striation interference
    vec3 d1 = normalize(vec3(1.0, 0.35, 0.20)
                        + (gVar.xyz - 0.5) * 0.4);
    vec3 d2 = normalize(vec3(0.92, -0.42, 0.55)
                        + (gVar.yzx - 0.5) * 0.4);
    float freq = mix(13.0, 20.0, vPick(201.0)) * s;
    float p1 = dot(q, d1) * freq + ph0;
    float p2 = dot(q, d2) * freq * 1.06 - ph0;
    m.fill = 0.5 + 0.5 * sin(p1 - p2);                   // moire beat
    m.vari = m.fill;
    m.hi = pow(0.5 + 0.5 * sin(p1), 8.0) * 0.55
         + pow(0.5 + 0.5 * sin(p2), 8.0) * 0.35;
    m.lo = pow(0.5 - 0.5 * sin(p1), 8.0) * 0.40;
    m.bump = cos(p1) * 0.55; m.bumpDir = d1; m.emis = m.hi * 0.22;
  } else if (gMotif == 18) {  // opal: milky base, buried play-of-colour
    // NOT voronoi confetti: large soft harlequin domains + three buried
    // fbm layers at depth offsets + sparse pinfire, all under milk.
    float milk = fbm3(q * (1.35 * s) + gSeedOff);
    float milk2 = fbm3(q * (3.1 * s) - gSeedOff * 0.7);
    vec4 har = voro(q * (1.05 * s) + gSeedOff * 0.31);
    float harMask = smoothstep(0.015, 0.30, har.w)      // soft domain, no walls
                  * smoothstep(0.35, 0.75, milk);
    vec3 fire = cosPal(har.z * 0.38 + milk * 0.55 + 0.08);  // hue drifts, no hard cell tint jump
    // buried layers: sample deeper along view-ish radial offsets
    float l1 = fbm3((q - dir * 0.22) * (2.2 * s) + vec3(4.7, 1.3, 8.1));
    float l2 = fbm3((q - dir * 0.45) * (3.4 * s) + vec3(9.2, 5.5, 2.4));
    float l3 = fbm3((q - dir * 0.68) * (5.2 * s) + vec3(1.9, 7.7, 6.3));
    vec3 buried = cosPal(l1 * 0.9 + 0.55) * smoothstep(0.52, 0.82, l1) * 0.55
                + cosPal(l2 * 0.9 + 0.15) * smoothstep(0.55, 0.85, l2) * 0.45
                + cosPal(l3 * 0.9 + 0.80) * smoothstep(0.58, 0.88, l3) * 0.35;
    // pinfire: tiny sparse points, gated hard
    vec4 pin = voro(q * (10.5 * s) + gSeedOff * 1.7);
    float pinMask = (1.0 - smoothstep(0.02, 0.10, pin.x))
                  * step(0.72, pin.z);
    vec3 pinCol = cosPal(pin.z * 1.3 + gTime * 0.02);
    m.tint = clamp(fire * harMask * 1.05 + buried * 1.25 + pinCol * pinMask * 0.9,
                   0.0, 1.35);
    m.tintAmt = clamp(harMask * 0.62 + length(buried) * 0.38
                      + pinMask * 0.55, 0.0, 0.88);
    m.fill = clamp(0.38 + 0.34 * milk + 0.16 * milk2, 0.0, 1.0);
    m.vari = milk;
    m.hi = clamp(pinMask * 0.9 + harMask * 0.35, 0.0, 1.0);
    m.lo = (1.0 - smoothstep(0.25, 0.55, milk)) * 0.18;  // gentle, no grooves
    m.bump = (milk - 0.5) * 0.18; m.bumpDir = dir;        // polished, near-flat
    m.emis = pinMask * 0.55 + harMask * 0.10;
  } else if (gMotif == 19) {  // labradorite: dark base, lamellar schiller plates
    vec4 plate = voro(q * (2.6 * s) + gSeedOff);
    float lam = 0.5 + 0.5 * sin(dot(q, normalize(vec3(0.7,0.5,0.5))) * 42.0 * s + plate.z * 6.28);
    float flash = smoothstep(0.35,0.85,plate.z) * (0.35+0.65*lam);
    vec3 base = mix(vec3(0.035,0.045,0.07), vec3(0.10,0.13,0.16), fbm3(q*2.0*s+gSeedOff));
    vec3 schiller = mix(vec3(0.02,0.25,0.85), vec3(0.05,0.85,0.75), plate.z);
    schiller = mix(schiller, vec3(0.95,0.65,0.15), smoothstep(0.88,0.98,plate.z)*0.45);
    m.tint = base + schiller * flash * 0.62; m.tintAmt = 0.97;
    m.fill = plate.z; m.vari = plate.z; m.hi = flash; m.lo = exp(-plate.w*7.0)*0.7;
    m.bump = (lam-0.5)*0.35; m.bumpDir = dir; m.emis = flash*0.22;
  } else if (gMotif == 20) {  // abalone: nacre growth bands, green-pink thin film
    float warp = fbm3(q*(1.8*s)+gSeedOff);
    float band = 0.5+0.5*sin((r3*7.0 + axis*3.0 + warp*4.5)*s*3.14159);
    float band2 = 0.5+0.5*sin((ang*2.0 + r3*11.0 + warp*6.0)*s);
    vec3 nacre = mix(vec3(0.08,0.45,0.32), vec3(0.75,0.55,0.65), band);
    nacre = mix(nacre, vec3(0.25,0.55,0.85), band2*0.45);
    nacre = mix(nacre, vec3(0.92,0.88,0.72), smoothstep(0.75,0.95,band)*0.5);
    m.tint = nacre; m.tintAmt = 0.97; m.fill = band; m.vari = band2;
    m.hi = smoothstep(0.8,0.98,band)*0.7; m.lo = smoothstep(0.85,0.98,1.0-band)*0.35;
    m.bump = (band-0.5)*0.3; m.bumpDir = dir; m.emis = m.hi*0.12;
  } else if (gMotif == 21) {  // malachite: deep green botryoidal concentric bands
    float c1 = length(q - vec3(0.35,0.25,0.2)); float c2 = length(q - vec3(-0.4,-0.2,0.3));
    float c3 = length(q - vec3(0.0,-0.45,-0.25));
    float dmin = min(c1, min(c2,c3));
    float band = 0.5+0.5*sin(dmin*34.0*s + fbm3(q*2.2*s+gSeedOff)*3.0);
    vec3 green = mix(vec3(0.01,0.16,0.07), vec3(0.05,0.55,0.28), band);
    green = mix(green, vec3(0.45,0.95,0.62), smoothstep(0.82,0.98,band)*0.65);
    green = mix(green, vec3(0.0,0.05,0.03), smoothstep(0.85,0.98,1.0-band)*0.6);
    m.tint = green; m.tintAmt = 0.98; m.fill = band; m.vari = band;
    m.hi = smoothstep(0.85,0.99,band)*0.55; m.lo = smoothstep(0.85,0.99,1.0-band)*0.6;
    m.bump = (band-0.5)*0.45; m.bumpDir = dir; m.emis = 0.0;
  } else if (gMotif == 22) {  // velvet: magenta pile, fibre grain, no gloss
    float pile = fbm3(q*(7.0*s)+gSeedOff);
    float fibre = 0.5+0.5*sin(dot(q,normalize(vec3(0.8,0.3,0.5)))*90.0*s + pile*8.0);
    vec3 vel = mix(vec3(0.07,0.005,0.05), vec3(0.34,0.02,0.20), pile);
    vel *= 0.75+0.45*fibre;
    vel = mix(vel, vec3(0.55,0.10,0.34), smoothstep(0.78,0.96,pile)*0.35);
    m.tint = vel; m.tintAmt = 0.98; m.fill = pile; m.vari = fibre;
    m.sheenAmt = 0.8; m.sheenCol = vec3(0.85, 0.25, 0.55); m.sssAmt = 0.25;
    m.hi = smoothstep(0.85,0.99,fibre)*0.25; m.lo = (1.0-pile)*0.5;
    m.bump = (fibre-0.5)*0.8; m.bumpDir = tang; m.emis = 0.0;
  } else if (gMotif == 23) {  // pearl/moonstone: milky nacre, pastel orient
    float warp = fbm3(q*(1.6*s)+gSeedOff);
    float band = 0.5+0.5*sin((r3*6.0+axis*2.0+warp*4.0)*s*3.14159);
    vec3 nacre = mix(vec3(0.92,0.90,0.86), vec3(0.85,0.72,0.80), band);
    nacre = mix(nacre, vec3(0.62,0.80,0.82), smoothstep(0.6,0.95,warp)*0.55);
    nacre = mix(nacre, vec3(0.55,0.68,0.95), smoothstep(0.75,0.98,band)*0.35);
    m.tint=nacre; m.tintAmt=0.97; m.fill=band; m.vari=warp;
    m.hi=smoothstep(0.8,0.98,band)*0.5; m.lo=0.08; m.bump=(band-0.5)*0.15; m.bumpDir=dir; m.emis=m.hi*0.08;
  } else if (gMotif == 24) {  // plaster/white earth: pale relief, matte
    float rel = fbm3(q*(2.4*s)+gSeedOff);
    vec3 pl = mix(vec3(0.72,0.70,0.66), vec3(0.94,0.93,0.90), rel);
    pl = mix(pl, vec3(0.80,0.76,0.68), smoothstep(0.65,0.9,fbm3(q*4.0*s-gSeedOff))*0.5);
    m.tint=pl; m.tintAmt=0.97; m.fill=rel; m.vari=rel;
    m.hi=smoothstep(0.8,0.98,rel)*0.25; m.lo=(1.0-rel)*0.35; m.bump=(rel-0.5)*0.6; m.bumpDir=dir; m.emis=0.0;
  } else if (gMotif == 25) {  // obsidian: near-black volcanic glass
    float flow = fbm3(q*(3.0*s)+gSeedOff);
    vec3 ob = mix(vec3(0.008,0.008,0.014), vec3(0.05,0.045,0.07), flow);
    ob = mix(ob, vec3(0.16,0.10,0.10), smoothstep(0.82,0.97,flow)*0.35);
    m.tint=ob; m.tintAmt=0.98; m.fill=flow; m.vari=flow;
    m.hi=smoothstep(0.85,0.99,flow)*0.4; m.lo=0.2; m.bump=(flow-0.5)*0.2; m.bumpDir=dir; m.emis=0.0;
  } else if (gMotif == 26) {  // silver: neutral metal, brushed grain
    float brush = 0.5+0.5*sin(dot(q,normalize(vec3(0.2,1.0,0.3)))*110.0*s+fbm3(q*3.0*s+gSeedOff)*6.0);
    vec3 ag = mix(vec3(0.55,0.57,0.60), vec3(0.92,0.93,0.95), brush);
    m.tint=ag; m.tintAmt=0.97; m.fill=brush; m.vari=brush;
    m.hi=smoothstep(0.85,0.99,brush)*0.5; m.lo=(1.0-brush)*0.3; m.bump=(brush-0.5)*0.5; m.bumpDir=dir; m.emis=0.0;
    m.f0=vec3(0.97,0.96,0.92); m.f0Amt=1.0; m.metalAmt=1.0; m.transAmt=0.0;
    m.anisoDir=normalize(vec3(0.2,1.0,0.3)); m.anisoAmt=0.85;
    m.roughMap=clamp(0.05+0.07*brush,0.04,0.14); m.sssAmt=0.0;
  } else if (gMotif == 27) {  // grass: chlorophyll fibre
    float pile = fbm3(q*(6.0*s)+gSeedOff);
    float fibre = 0.5+0.5*sin(dot(q,normalize(vec3(0.3,1.0,0.2)))*80.0*s+pile*9.0);
    vec3 gr = mix(vec3(0.02,0.16,0.03), vec3(0.16,0.55,0.12), pile);
    gr *= 0.7+0.55*fibre; gr = mix(gr, vec3(0.55,0.85,0.25), smoothstep(0.8,0.97,pile)*0.4);
    m.tint=gr; m.tintAmt=0.98; m.fill=pile; m.vari=fibre;
    m.hi=smoothstep(0.85,0.99,fibre)*0.3; m.lo=(1.0-pile)*0.45; m.bump=(fibre-0.5)*0.8; m.bumpDir=tang; m.emis=0.0;
  } else if (gMotif == 28) {  // silicone: pale matte SSS, soft fuzz
    float soft = fbm3(q*(2.2*s)+gSeedOff);
    vec3 si = mix(vec3(0.78,0.68,0.66), vec3(0.94,0.86,0.82), soft);
    m.tint=si; m.tintAmt=0.97; m.fill=soft; m.vari=soft;
    m.hi=0.1; m.lo=(1.0-soft)*0.25; m.bump=(soft-0.5)*0.25; m.bumpDir=dir; m.emis=0.0;
  } else if (gMotif == 29) {  // coral: pink bases, cyan tips, green hearts (mech benchmark)
    float polyp = voro(q*(4.5*s)+gSeedOff).z;
    float tip = smoothstep(0.55,0.95,axis*0.5+0.5+fbm3(q*3.0*s+gSeedOff)*0.35);
    vec3 co = mix(vec3(0.72,0.28,0.42), vec3(0.15,0.75,0.80), tip);
    co = mix(co, vec3(0.15,0.65,0.30), smoothstep(0.8,0.97,polyp)*0.55);
    co = mix(co, vec3(0.95,0.55,0.35), smoothstep(0.2,0.45,polyp)*0.3);
    m.tint=co; m.tintAmt=0.97; m.fill=polyp; m.vari=tip;
    m.hi=smoothstep(0.85,0.99,polyp)*0.4; m.lo=(1.0-polyp)*0.3; m.bump=(polyp-0.5)*0.6; m.bumpDir=dir; m.emis=m.hi*0.1;
  } else if (gMotif == 30) {  // granite: grey feldspar/quartz/mica speckle
    vec4 gr = voro(q*(7.0*s)+gSeedOff);
    vec3 base = mix(vec3(0.32,0.33,0.36), vec3(0.62,0.60,0.58), gr.z);
    base = mix(base, vec3(0.78,0.72,0.66), smoothstep(0.75,0.95,gr.z)*0.6);
    base = mix(base, vec3(0.08,0.08,0.10), step(0.92,gr.z)*0.8); // mica
    base *= 0.75+0.45*fbm3(q*5.0*s-gSeedOff);
    m.tint=base; m.tintAmt=0.97; m.fill=gr.z; m.vari=gr.z;
    m.hi=step(0.92,gr.z)*0.8; m.lo=exp(-gr.w*8.0)*0.5; m.bump=(gr.z-0.5)*0.5; m.bumpDir=dir; m.emis=0.0;
  }
  else if (gMotif >= 31) {  // v17 dedicated materials (audit §3 formulas)
    vec3 mq = (gMotif == 39) ? q : localP(36, pObj);
    m.emis = 0.0; m.emisCol = vec3(0.0);  // emissive default gate: hi never glows
    if (gMotif == 31) {  // tiger's eye: fibre bands, chatoyancy in shade()
      vec3 A = normalize(vec3(0.0, 1.0, 0.15));
      float u = dot(mq, A);
      float band = 0.5 + 0.5 * sin(u * 26.0 + fbm3(mq * 3.0 + gSeedOff) * 4.0);
      float fibre = 0.5 + 0.5 * sin(dot(mq, vec3(1.0, 0.0, 0.2)) * 90.0 + band * 6.0);
      vec3 alb = mix(vec3(0.10, 0.045, 0.012), vec3(0.55, 0.30, 0.07), band);
      alb = mix(alb, vec3(0.85, 0.55, 0.16), smoothstep(0.75, 0.98, band) * 0.6);
      alb *= 0.82 + 0.36 * fibre;
      m.tint = alb; m.tintAmt = 0.98; m.fill = band; m.vari = fibre;
      m.hi = smoothstep(0.8, 0.98, band) * 0.5; m.lo = (1.0 - band) * 0.45;
      m.bump = (fibre - 0.5) * 0.25; m.bumpDir = vec3(1.0, 0.0, 0.0);
      m.roughMap = 0.10 + 0.06 * band; m.sssAmt = 0.0; m.filmNmField = 0.0;
      m.anisoDir = A; m.anisoAmt = 0.9; m.coat = 0.55; m.transAmt = 0.0; m.metalAmt = 0.0;
    } else if (gMotif == 32) {  // anodized Ti: oxide thickness field on opaque metal
      float zone = fbm3(mq * 1.6 + gSeedOff);
      float dNm = 90.0 + 150.0 * smoothstep(0.25, 0.85, zone);  // [90,240] nm voltage zones
      float brush = 0.5 + 0.5 * sin(mq.y * 140.0 + fbm3(mq * 5.0) * 4.0);
      m.tint = vec3(0.54, 0.50, 0.47) * (0.85 + 0.3 * brush); m.tintAmt = 0.98;
      m.fill = zone; m.vari = brush; m.hi = brush * 0.4; m.lo = (1.0 - brush) * 0.25;
      m.bump = (brush - 0.5) * 0.3; m.bumpDir = vec3(0.0, 1.0, 0.0);
      m.filmNmField = dNm; m.filmAmt = 0.42; m.filmMetal = 1.0;  // oxide hue zones, not psychedelic
      m.roughMap = clamp(0.24 + 0.08 * sin(mq.y * 140.0), 0.16, 0.34);
      m.f0 = vec3(0.54, 0.50, 0.47); m.f0Amt = 1.0; m.metalAmt = 1.0;
      m.anisoDir = vec3(0.0, 1.0, 0.0); m.anisoAmt = 0.7;
      m.sssAmt = 0.0; m.transAmt = 0.0;  // metal: no transmission, no ribbons
    } else if (gMotif == 33) {  // brushed steel: micro-grooves, linear F0, aniso
      float streak = fbm3(vec3(mq.x * 2.0, mq.y * 40.0, mq.z * 2.0) + gSeedOff);
      float brush = 0.5 + 0.5 * sin(mq.y * 180.0 + fbm3(mq * 6.0 + gSeedOff) * 3.0);
      m.tint = vec3(0.56, 0.57, 0.58) * (0.88 + 0.24 * brush); m.tintAmt = 0.98;
      m.fill = streak; m.vari = brush; m.hi = brush * 0.35; m.lo = (1.0 - brush) * 0.2;
      m.bump = (brush - 0.5) * 0.35; m.bumpDir = vec3(0.0, 1.0, 0.0);
      m.roughMap = clamp(0.25 + 0.05 * (streak - 0.5) * 2.0, 0.18, 0.32);
      m.f0 = vec3(0.56, 0.57, 0.58); m.f0Amt = 1.0; m.metalAmt = 1.0;
      m.anisoDir = vec3(0.0, 1.0, 0.0); m.anisoAmt = 0.85;
      m.sssAmt = 0.0; m.filmNmField = 0.0; m.transAmt = 0.0;
    } else if (gMotif == 34) {  // concrete: pits/aggregate, SSS exactly 0
      float pit = smoothstep(0.72, 0.95, fbm3(mq * 7.0 + gSeedOff));
      float grain = fbm3(mq * 22.0 - gSeedOff);
      vec4 agg = voro(mq * 9.0 + gSeedOff);
      vec3 alb = mix(vec3(0.30, 0.30, 0.31), vec3(0.48, 0.48, 0.49), fbm3(mq * 5.0 + gSeedOff));
      alb = mix(alb, vec3(0.62, 0.58, 0.52), step(0.93, agg.z) * 0.7);  // aggregate flecks
      alb *= 0.80 + 0.40 * grain; alb *= 1.0 - 0.45 * pit;
      m.tint = alb; m.tintAmt = 0.98; m.fill = grain; m.vari = agg.z;
      m.hi = step(0.93, agg.z) * 0.4; m.lo = pit * 0.7;
      m.bump = -pit * 0.8 + (grain - 0.5) * 0.5; m.bumpDir = dir;
      m.roughMap = clamp(0.86 + 0.09 * pit, 0.82, 0.96);
      m.sssAmt = 0.0; m.filmNmField = 0.0; m.transAmt = 0.0; m.metalAmt = 0.0;
      m.aoMul = 1.0 - 0.55 * pit;
    } else if (gMotif == 35) {  // woodgrain: one ring field -> colour/rough/aniso
      float rr = length(mq.xy - vec2(0.15, 0.0)) + 0.10 * fbm3(mq * 2.2 + gSeedOff);
      float ring = fract(rr * 7.0);
      float late = smoothstep(0.72, 0.95, ring);
      float pore = 0.5 + 0.5 * sin(atan(mq.y, mq.x - 0.15) * 60.0 + rr * 20.0);
      vec3 alb = mix(vec3(0.42, 0.26, 0.13), vec3(0.20, 0.11, 0.05), late);
      alb *= 0.88 + 0.24 * pore;
      m.tint = alb; m.tintAmt = 0.98; m.fill = ring; m.vari = late;
      m.hi = (1.0 - late) * 0.3; m.lo = late * 0.55;
      m.bump = -late * 0.6; m.bumpDir = vec3(-mq.y, mq.x - 0.15, 0.0) + vec3(1e-4);
      m.roughMap = mix(0.55, 0.35, late);
      m.anisoDir = normalize(vec3(-mq.y, mq.x - 0.15, 0.0) + vec3(1e-4, 0.0, 0.0));
      m.anisoAmt = 0.6; m.sssAmt = 0.06; m.sssCol = vec3(1.0, 0.75, 0.5);
      m.filmNmField = 0.0; m.transAmt = 0.0; m.metalAmt = 0.0; m.coat = 0.25;
    } else if (gMotif == 36) {  // marble: polished, sparse veins, per-channel SSS
      float vein = pow(1.0 - abs(sin(dot(mq, vec3(1.6, 0.7, 1.1)) * 3.0
                     + fbm3(mq * 1.8 + gSeedOff) * 7.0)), 14.0);
      float vein2 = pow(1.0 - abs(sin(dot(mq, vec3(-0.8, 1.9, 0.6)) * 4.5
                      + fbm3(mq * 2.6 - gSeedOff) * 6.0)), 32.0);
      vec3 alb = mix(vec3(0.92, 0.90, 0.85), vec3(0.30, 0.33, 0.38), clamp(vein + vein2 * 0.7, 0.0, 1.0));
      alb *= 0.94 + 0.10 * fbm3(mq * 3.0 + gSeedOff);
      m.tint = alb; m.tintAmt = 0.98; m.fill = vein; m.vari = vein2;
      m.hi = 0.0; m.lo = vein * 0.4;  // veins darker, never glowing
      m.bump = -vein * 0.2; m.bumpDir = dir;
      m.roughMap = mix(0.15, 0.28, vein);
      m.sssAmt = 0.55; m.sssCol = vec3(0.95, 0.82, 0.68);  // Jensen ld ratios in shade
      m.filmNmField = 0.0; m.transAmt = 0.0; m.metalAmt = 0.0; m.coat = 0.5;
    } else if (gMotif == 37) {  // bismuth: oxide d per hopper terrace, metal substrate
      float sq = max(abs(mq.x), abs(mq.y));
      float terr = clamp(floor(sq * 4.2), 0.0, 3.0);
      float th = hash13(vec3(terr, floor(u_seed * 7.0), 1.0));
      float dNm = 40.0 + 140.0 * th;  // [40,180] nm per terrace
      m.tint = vec3(0.62, 0.60, 0.58) * (0.85 + 0.3 * th); m.tintAmt = 0.98;
      m.fill = terr / 3.0; m.vari = th; m.hi = th * 0.4; m.lo = (1.0 - th) * 0.3;
      m.bump = 0.0; m.bumpDir = vec3(0.0, 0.0, 1.0);  // flat facet normals from form
      m.filmNmField = dNm; m.filmAmt = 0.58; m.filmMetal = 1.0;
      m.roughMap = 0.12 + 0.10 * hash13(vec3(terr, floor(u_seed * 7.0), 2.0));
      m.f0 = vec3(0.62, 0.60, 0.58); m.f0Amt = 1.0; m.metalAmt = 1.0;
      m.sssAmt = 0.0; m.transAmt = 0.0;
    } else if (gMotif == 38) {  // foil crinkle: F0 by world, facet rough, holo film field
      vec4 fc = voro(mq * 3.4 + gSeedOff);
      float crease = exp(-fc.w * 8.0);
      vec3 f0 = vec3(1.00, 0.71, 0.29);              // gold 158
      if (u_world > 181.5 && u_world < 182.5) f0 = vec3(0.55, 0.56, 0.58);  // chrome 182
      if (u_world > 106.5 && u_world < 107.5) f0 = vec3(0.85, 0.86, 0.88);  // holo silver 107
      m.tint = f0 * (0.82 + 0.36 * fc.z); m.tintAmt = 0.98;
      m.fill = fc.z; m.vari = fc.z; m.hi = crease * 0.6; m.lo = crease * 0.35;
      m.bump = (fc.z - 0.5) * 0.8; m.bumpDir = dir;
      m.roughMap = clamp(0.22 + 0.20 * crease, 0.16, 0.45);
      m.f0 = f0; m.f0Amt = 1.0; m.metalAmt = 1.0; m.sssAmt = 0.0; m.transAmt = 0.0;
      if (u_world > 106.5 && u_world < 107.5) {
        m.filmNmField = 180.0 + 320.0 * fc.z; m.filmAmt = 0.55; m.filmMetal = 1.0;
      } else m.filmNmField = 0.0;
      m.aoMul = 1.0 - 0.35 * crease;
    } else if (gMotif == 39) {  // morpho/peacock: blue multilayer, never red (shade)
      float row = fract(mq.y * 9.0 + abs(mq.x) * 2.0);
      float scale = 0.5 + 0.5 * sin((abs(mq.x) * 14.0 - mq.y * 7.0) * 3.14159);
      vec3 alb = mix(vec3(0.01, 0.03, 0.10), vec3(0.02, 0.10, 0.35), scale);
      if (u_world > 169.5 && u_world < 170.5) {  // peacock zones
        float eye = 1.0 - smoothstep(0.25, 0.55, length(vec2(abs(mq.x) - 0.55, mq.y - 0.30)));
        alb = mix(alb, vec3(0.02, 0.30, 0.22), eye * 0.7);
      }
      m.tint = alb; m.tintAmt = 0.98; m.fill = scale; m.vari = row;
      m.hi = scale * 0.5; m.lo = (1.0 - row) * 0.35;
      m.bump = (row - 0.5) * 0.5; m.bumpDir = vec3(0.0, 1.0, 0.0);
      m.roughMap = 0.25; m.sssAmt = 0.0; m.filmNmField = 0.0; m.transAmt = 0.0;
      m.metalAmt = 0.0; m.anisoDir = vec3(0.0, 1.0, 0.0); m.anisoAmt = 0.55;
    } else if (gMotif == 40) {  // bubble: drainage thickness field, black crown
      float drain = smoothstep(0.9, -0.9, dir.y);
      float dNm = 25.0 + 375.0 * drain * (0.6 + 0.4 * fbm3(mq * 2.4 + gSeedOff));
      m.tint = vec3(0.10, 0.14, 0.20); m.tintAmt = 0.98; m.fill = drain; m.vari = dNm / 400.0;
      m.hi = 0.0; m.lo = 0.0; m.bump = 0.0; m.bumpDir = dir;
      m.roughMap = 0.02; m.sssAmt = 0.0; m.metalAmt = 0.0;
      m.filmNmField = dNm; m.filmAmt = 1.45; m.filmMetal = 0.0;  // soap film: +pi correct
      m.transAmt = 0.35;  // see-through membrane; film must survive the mix
    } else if (gMotif == 41) {  // moonstone: milky feldspar, blue schiller in shade
      float billow = fbm3(mq * 1.5 + gSeedOff);
      vec3 alb = mix(vec3(0.88, 0.90, 0.94), vec3(0.62, 0.74, 0.96), billow);
      m.tint = alb; m.tintAmt = 0.98; m.fill = billow; m.vari = billow;
      m.hi = smoothstep(0.6, 0.9, billow) * 0.4; m.lo = (1.0 - billow) * 0.15;
      m.bump = (billow - 0.5) * 0.12; m.bumpDir = dir;
      m.roughMap = 0.12; m.sssAmt = 0.25; m.sssCol = vec3(0.75, 0.85, 1.0);
      m.filmNmField = 0.0; m.transAmt = 0.0; m.metalAmt = 0.0; m.coat = 0.45;
    }
  }
  m.hi = clamp(m.hi, 0.0, 1.0);
  m.lo = clamp(m.lo, 0.0, 1.0);
  m.fill = clamp(m.fill, 0.0, 1.0);
  return m;
}

// ------------------------------------------------------------------ shading
vec3 shade(vec3 ro, vec3 rd, float dist, vec2 ndc, vec3 bg) {
  vec3 p = ro + rd * dist;
  vec3 n = calcNormal(p);
  vec3 pObj = domain(p);
  // Object-space normal (twist rotation only; breathing is uniform).
  vec3 nObj = n;
  nObj.xz = rot2(nObj.xz, (u_twist * 0.55 * (0.85 + 0.30 * gVar.y)
                           + gLow * 0.38) * pObj.y);

  // Albedo: morph-blended between the two form patterns.
  vec4 albA = albedoOf(u_form, pObj, nObj);
  vec4 alb = albA;
  float trans = transOf(u_form);
  if (gMorph > 0.003 && u_form != u_formB) {
    vec4 albB = albedoOf(u_formB, pObj, nObj);
    alb = mix(albA, albB, gMorph);
    trans = mix(trans, transOf(u_formB), gMorph);
  }
  vec3 albedo = alb.rgb;
  float emis = alb.w;
  if (!gTunnel) {  // gentle saturation lift so palette reads at card size
    float albLum = dot(albedo, vec3(0.333));
    albedo = max(mix(vec3(albLum), albedo, 1.07), vec3(0.0));
  }

  // Identity motif layer: palette-integrated (A/B fill, C lines, same
  // hue grade as the form albedo) and luminance-modulated by the form
  // pattern so geometry shading survives under it. Strong at strength
  // 1 (80% blend + line contrast) so it reads at mobile card size;
  // gentle in the tunnel, whose prism identity leads.
  Motif mot = motifLayer(pObj, nObj);
  float mStr = gMotifStr * (gTunnel ? 0.35 : 1.0);
  float hueGrade = u_hue + sin(u_seed * 12.9898) * 0.22
                 * (gTunnel ? 0.30 : 1.0);
  vec3 cHue = hueRot(u_colC * 1.12, hueGrade);
  if (mStr > 0.003) {
    vec3 mCol = mix(mix(u_colA, u_colB, mot.fill), u_colC,
                    clamp(mot.hi * 0.75 + mot.vari * 0.20, 0.0, 1.0));
    mCol *= 1.0 - 0.58 * mot.lo;
    mCol = hueRot(mCol, hueGrade);
    float formLum = dot(albedo, vec3(0.333));
    float palLum = max(dot(mix(u_colA, u_colB, 0.5), vec3(0.333)), 0.08);
    mCol *= clamp(0.62 + 0.55 * formLum / palLum, 0.55, 1.30);
    albedo = mix(albedo, mCol, mStr * 0.80);
    if (gMotif == 18) {  // opal: milky body, fire buried under it
      float fl = clamp(0.72 + dot(albedo, vec3(0.333)) * 0.35, 0.72, 1.02);
      vec3 milkBase = vec3(0.90, 0.88, 0.84) * fl
                    * (0.88 + 0.20 * mot.fill);
      vec3 opalCol = mix(milkBase, mot.tint * (0.75 + 0.35 * fl),
                         mot.tintAmt);
      // milk veil over the fire so it reads buried, not painted on
      opalCol = mix(opalCol, milkBase, 0.16 * (1.0 - mot.hi));
      float oLum = dot(opalCol, vec3(0.333));
      opalCol = clamp(mix(vec3(oLum), opalCol, 1.38), 0.0, 1.25);
      albedo = mix(albedo, opalCol, mStr * 0.96);
    }
    if (gMotif >= 19) albedo = mix(albedo, mot.tint, clamp(mStr*1.2,0.0,1.0) * mot.tintAmt);
    albedo *= 1.0 - mot.lo * 0.38 * mStr;
    if (gMotif < 19) albedo = mix(albedo, cHue, mot.hi * 0.45 * mStr);
    emis += ((gMotif>=19?mot.hi*0.12:mot.hi*0.50) + mot.emis) * mStr;
    if (gMotif >= 31) emis = 0.0;  // v17 emissive default gate: hi never glows
  }
  // Deformation shading cues (geometry does the rest via normals):
  // fracture seams darken and glow in palette C, bloom flushes toward
  // C, melt gloss is applied to roughness below.
  float dAmt = gDeformAmt * gDeformFactor;
  float fracMask = 0.0;
  if (!gTunnel && dAmt > 0.003) {
    if (gDeformMode == 4) {
      fracMask = crackField(pObj, clamp(dAmt, 0.0, 1.0)).x;
      albedo *= 1.0 - fracMask * 0.55 * clamp(dAmt, 0.0, 1.0);
      emis += fracMask * dAmt * 0.35;
    } else if (gDeformMode == 3) {
      albedo = mix(albedo, cHue, 0.18 * clamp(dAmt, 0.0, 1.0));
      emis += 0.16 * dAmt;
    } else if (gDeformMode == 5) {
      emis += 0.05 * dAmt;
    }
  }

  float ior = clamp(u_optics.x, 1.0, 2.6);
  float rough = clamp(u_optics.y, 0.02, 1.0);
  float metal = clamp(u_optics.z, 0.0, 1.0);
  float filmNm = u_optics.w;
  float sss = clamp(u_optics2.x, 0.0, 1.0);
  float gratingNm = u_optics2.y;
  float glintAmt = clamp(u_optics2.w, 0.0, 1.0);
  // Optical character gating: authored optics (non-zero in the data)
  // are always honoured at full strength; baseline floors only appear
  // for the matching character, so matte worlds (0, incl. unset
  // identity) get no forced film/grating/glint/SSS/dispersion rainbow.
  // Motif grooves polish/roughen locally; melt glosses, fracture
  // roughens along the seams.
  rough = clamp(rough + (mot.lo - mot.hi) * 0.10 * mStr, 0.02, 1.0);
  if (gDeformMode == 5) rough *= 1.0 - 0.40 * clamp(dAmt, 0.0, 1.0);
  if (gDeformMode == 4)
    rough = clamp(rough + 0.25 * fracMask * clamp(dAmt, 0.0, 1.0),
                  0.02, 1.0);
  bool authFilm = filmNm > 1.0;
  bool authGrat = gratingNm > 1.0;
  float filmStr = authFilm ? 0.62 : 0.0;  // authored film: full strength
  if (!authFilm && gOptChar == 1) {        // thin-film baseline
    filmNm = mix(180.0, 620.0, vPick(141.0));
    filmStr = mix(0.30, 0.62, vPick(142.0));
  }
  filmStr *= (1.0 - rough * 0.55) * (0.75 + 0.45 * metal);
  float gratStr = authGrat ? 0.34 : 0.0;  // authored grating
  if (!authGrat && gOptChar == 2) {        // grating baseline
    gratingNm = mix(700.0, 1900.0, vPick(143.0));
    gratStr = mix(0.20, 0.42, vPick(144.0));
  }
  gratStr *= (1.0 - rough * 0.50) * (0.70 + 0.55 * metal);
  float dispBase = 0.0;
  if (gOptChar == 6) dispBase = mix(0.30, 0.65, vPick(145.0));
  else if (gOptChar == 3) dispBase = mix(0.08, 0.20, vPick(145.0));
  float disp = max(clamp(u_optics2.z, 0.0, 1.0),
                   dispBase * (1.0 - rough * 0.40))
             * (0.65 + 0.75 * gHigh);
  if (gOptChar == 3)                       // glint/gem baseline
    glintAmt = max(glintAmt,
                   mix(0.35, 0.75, vPick(146.0)) * (1.0 - rough * 0.40));
  if (gOptChar == 4)                       // SSS/soft baseline
    sss = max(sss, mix(0.35, 0.70, vPick(147.0)) * (1.0 - metal));
  if (gOptChar == 5 && metal < 0.05) {     // metal baseline (unauthored)
    metal = mix(0.60, 0.92, vPick(190.0));
    rough = min(rough, mix(0.22, 0.45, vPick(191.0)));
  }
  if (gOptChar == 6 && !gTunnel) {         // glass/dispersion baseline
    if (ior <= 1.01) ior = mix(1.38, 1.62, vPick(192.0));
    trans = max(trans, mix(0.32, 0.58, vPick(193.0)));
  }
  if (gMotif == 18) {  // opal optics: SSS milk + Bragg film, polished
    sss = max(sss, 0.68); rough = min(rough, 0.20);
    filmStr = max(filmStr, 0.48); glintAmt = max(glintAmt, 0.35);
  }
  if (gMotif == 19) { rough = min(rough,0.28); filmStr = 0.0; gratStr=0.0; disp = 0.0; trans = 0.0; glintAmt = max(glintAmt,0.4); } // no spectral rim: schiller is lamellar, not dispersion
  if (gMotif == 20) { rough = min(rough,0.22); filmStr = max(filmStr,0.65); sss = max(sss,0.35); }
  if (gMotif == 21) { rough = clamp(rough,0.18,0.42); filmStr = 0.0; gratStr = 0.0; disp = 0.0; sss = max(sss,0.25); }
  if (gMotif == 22) { rough = max(rough,0.92); filmStr = 0.0; gratStr = 0.0; glintAmt = 0.0; metal = 0.0; disp = 0.0; sss = max(sss,0.55); }
  if (gMotif == 23) { rough = min(rough,0.18); filmStr = max(filmStr,0.5); sss = max(sss,0.4); disp = min(disp,0.15); }
  if (gMotif == 24) { rough = max(rough,0.85); filmStr = 0.0; gratStr = 0.0; disp = 0.0; metal = 0.0; glintAmt = 0.0; }
  if (gMotif == 25) { rough = min(rough,0.12); filmStr = 0.0; gratStr = 0.0; disp = min(disp,0.2); }
  if (gMotif == 26) { metal = max(metal,0.95); rough = clamp(rough,0.08,0.3); filmStr = 0.0; gratStr = 0.0; disp = 0.0; }
  if (gMotif == 27) { rough = max(rough,0.8); filmStr = 0.0; gratStr = 0.0; disp = 0.0; metal = 0.0; sss = max(sss,0.45); }
  if (gMotif == 28) { rough = max(rough,0.75); filmStr = 0.0; gratStr = 0.0; disp = 0.0; metal = 0.0; sss = max(sss,0.6); }
  if (gMotif == 29) { rough = clamp(rough,0.35,0.65); filmStr = 0.0; gratStr = 0.0; disp = 0.0; metal = 0.0; sss = max(sss,0.35); }
  if (gMotif == 30) { rough = clamp(rough,0.45,0.75); filmStr = 0.0; gratStr = 0.0; disp = 0.0; metal = 0.0; glintAmt = max(glintAmt,0.5); }
  if (gMotif == 26) { glintAmt = 0.0; }  // silver: aniso sheen, no white glints
  // v17 engine fields override legacy scalars where authored.
  if (mot.roughMap >= 0.0) rough = clamp(mot.roughMap, 0.02, 1.0);
  if (mot.sssAmt >= 0.0) sss = clamp(mot.sssAmt, 0.0, 1.0);
  if (mot.metalAmt >= 0.0) metal = clamp(mot.metalAmt, 0.0, 1.0);
  if (mot.transAmt >= 0.0) trans = clamp(mot.transAmt, 0.0, 1.0);
  if (mot.filmNmField >= 0.0) {
    filmNm = mot.filmNmField;
    filmStr = mot.filmAmt * (1.0 - rough * 0.35);
    if (gMotif == 40) filmStr *= smoothstep(25.0, 45.0, filmNm);  // black-film crown
  }
  if (gMotif >= 31) {  // one structural mechanism, no stacked rainbow
    gratStr = 0.0; disp = 0.0; glintAmt = 0.0;
    if (mot.filmNmField == 0.0) filmStr = 0.0;
  }
  if (metal > 0.5) trans = 0.0;  // transmission=0 for metals, always
  if (gOptChar == 0 && metal < 0.30 && gMotif < 31)  // matte stays matte (dedicated polished exempt)
    rough = max(rough, 0.45);
  // Ripple/vortex excite existing optical layers only — a zero stays
  // zero, so deformation never paints rainbow onto a matte world.
  if (gDeformMode == 1 || gDeformMode == 2) {
    float boost = 1.0 + 0.35 * clamp(dAmt, 0.0, 1.0);
    filmStr *= boost; gratStr *= boost;
    glintAmt = clamp(glintAmt * boost, 0.0, 1.0);
  }
  if (gTunnel) {
    rough = max(rough, 0.30); glintAmt *= 0.30;
    filmStr *= 0.15; gratStr *= 0.15; sss *= 0.40;
  }

  // Intricate detailing layer: fbm-warped contour etching. One fbm3 per
  // hit pixel warps thin contour bands; the analytic derivative of the
  // band phase perturbs the shading normal along the tangent (micro-
  // normal detail), bands darken albedo slightly and catch rim light.
  // Generic etching fades under a strong motif so identity leads.
  float detailAmt = mix(detailOf(u_form), detailOf(u_formB), gMorph)
                  * (1.0 - 0.68 * mStr * (gMotif != 0 ? 1.0 : 0.35))
                  * (gMotif >= 18 ? 0.12 : 1.0);  // no etched grooves on opal
  float etchF = fbm3(pObj * mix(2.6, 4.4, vPick(148.0)) + gSeedOff);
  vec3 etchDir = normalize(vec3(mix(-1.0, 1.0, gVar.x),
                                mix(0.25, 0.85, gVar.y),
                                mix(-1.0, 1.0, gVar.z)));
  float etchPhase = dot(pObj, etchDir) * mix(16.0, 30.0, vPick(149.0))
                  + etchF * 9.0 + gHigh * 1.5;
  float etchLine = smoothstep(0.84, 0.99, sin(etchPhase));
  albedo *= 1.0 - 0.24 * etchLine * detailAmt;
  emis += etchLine * 0.15 * detailAmt * (0.5 + gHigh);
  vec3 tang = etchDir - n * dot(etchDir, n);
  tang /= max(length(tang), 1e-4);
  // Micro-facet normal jitter: two grain scales (coarse crystal grain by
  // roughness + fine sparkle grain riding the highs).
  vec3 grain = hash33(floor(pObj * 26.0) + floor(u_seed * 13.0)) - 0.5;
  vec3 grain2 = hash33(floor(pObj * 57.0) + floor(u_seed * 7.0)) - 0.5;
  // Motif micro-normal: pattern-registered bump along its own tangent.
  vec3 mTang = mot.bumpDir - n * dot(mot.bumpDir, n);
  mTang /= max(length(mTang), 1e-4);
  vec3 nSh = normalize(n + grain * rough * 0.26 * (gTunnel ? 0.35 : 1.0)
                         + grain2 * 0.05 * detailAmt * (0.4 + 0.8 * gHigh)
                         + tang * cos(etchPhase) * 0.075 * detailAmt
                                * (0.6 + 0.7 * gHigh)
                         + mTang * mot.bump * 0.20 * mStr);

  vec3 V = -rd;
  float NoV = clamp(dot(nSh, V), 0.0, 1.0);
  float rim = pow(1.0 - NoV, 2.6);

  // Lights: key + pointer light (movable) + tunnel vanishing-point light.
  vec3 keyDir = normalize(vec3(-0.55, 0.85, 0.75));
  vec3 ptrPos = vec3(u_pointer.xy * 2.3, 2.1);
  vec3 ptrDir = normalize(ptrPos - p);
  float ptrW = 0.25 + 0.95 * u_pointer.z;
  vec3 L = normalize(keyDir * 0.85 + ptrDir * ptrW);
  vec3 lightCol = vec3(1.05, 1.0, 0.94) * (0.85 + 0.35 * gLow);
  if (gTunnel) {
    L = normalize(vec3(-p.xy * 0.45, -1.35));
    lightCol = mix(u_colB, vec3(1.0), 0.45) * 0.72;  // cool, not pink colC
  }
  float NoL = clamp(dot(nSh, L), 0.0, 1.0);
  vec3 H = normalize(L + V);
  float NoH = clamp(dot(nSh, H), 0.0, 1.0);
  float VoH = clamp(dot(V, H), 0.0, 1.0);

  float shadow = gTunnel ? 1.0 : softShadow(p + n * 0.012, L);
  float ao = gTunnel ? 0.82 : calcAO(p, n);
  // Lows deepen occlusion: shadow/AO depth rides the bass.
  shadow = pow(shadow, 0.8 + 0.5 * gLow);
  ao = pow(ao, 0.85 + 0.45 * gLow) * clamp(mot.aoMul, 0.0, 1.0);

  // Schlick Fresnel with F0 from IOR; metalness tints F0 by albedo.
  float f0d = (ior - 1.0) / (ior + 1.0);
  vec3 F0 = mix(vec3(f0d * f0d), albedo, metal);
  if (mot.f0Amt > 0.0) F0 = mix(F0, mot.f0, clamp(mot.f0Amt, 0.0, 1.0));  // linear F0
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - VoH, 5.0);
  float Fview = clamp(F0.g + (1.0 - F0.g) * pow(1.0 - NoV, 5.0), 0.0, 1.0);

  // GGX distribution + Smith geometry (height-correlated approx via G1*G1).
  float alpha = rough * rough;
  float alpha2 = alpha * alpha;
  float denom = NoH * NoH * (alpha2 - 1.0) + 1.0;
  float D = alpha2 / max(PI * denom * denom, 1e-6);
  if (mot.anisoAmt > 0.003) {  // anisotropic GGX in authored tangent frame
    vec3 aT = mot.anisoDir - nSh * dot(mot.anisoDir, nSh);
    float aTl = length(aT);
    aT = aTl > 1e-3 ? aT / max(aTl, 1e-4) : normalize(cross(nSh, vec3(0.0, 1.0, 0.0)) + vec3(1e-4));
    vec3 aB = cross(nSh, aT);
    float aAmt = clamp(mot.anisoAmt, 0.0, 0.95);
    float alphaT = max(alpha * (1.0 - 0.75 * aAmt), 0.004);
    float alphaB = max(alpha / max(1.0 - 0.75 * aAmt, 0.25), 0.004);
    float hT = dot(H, aT) / alphaT;
    float hB = dot(H, aB) / alphaB;
    float aDen = hT * hT + hB * hB + NoH * NoH;
    D = 1.0 / max(PI * alphaT * alphaB * aDen * aDen, 1e-6);
    D = min(D, 400.0);  // bounded highlight
  }
  float kG = alpha * 0.5;
  float G1v = NoV / max(NoV * (1.0 - kG) + kG, 1e-5);
  float G1l = NoL / max(NoL * (1.0 - kG) + kG, 1e-5);
  vec3 spec = D * G1v * G1l * F / max(4.0 * NoV * NoL, 1e-4);
  spec *= NoL * shadow * (gTunnel ? 0.30 : 1.0);

  // Diffuse with SSS wrap: light bleeds past the terminator.
  float wrap = sss * 0.65;
  float wrapDiff = clamp((dot(nSh, L) + wrap) / (1.0 + wrap), 0.0, 1.0);
  wrapDiff *= wrapDiff;
  vec3 diffuse = albedo * (1.0 - metal) * (1.0 - Fview * 0.85)
               * mix(NoL, wrapDiff, sss) * shadow;

  // Hemisphere ambient + strip-light environment reflection.
  vec3 ambient = albedo * mix(u_colA * 0.12, vec3(0.16, 0.17, 0.20),
                              n.y * 0.5 + 0.5) * ao;
  vec3 refl = reflect(rd, nSh);
  // Env reflection: sqrt(Fview) lifts the dielectric face-on response
  // (F0 ~ 0.04 was invisible at card size); rim term keeps silhouettes
  // separated from the backdrop. Backdrop values are dim, ACES caps it.
  vec3 env = backdrop(refl)
           * (sqrt(Fview) * 1.35 + rim * 0.55 + 0.05)
           * (1.0 - rough * 0.62) * ao * (gTunnel ? 0.18 : 1.0)
           * ((gOptChar == 0 && metal < 0.30) ? 0.55 : 1.0);  // matte

  vec3 col = (diffuse + spec) * lightCol + ambient + env;
  if (mot.sheenAmt > 0.003)  // Charlie-approx rim sheen (not SSS body-glow)
    col += mot.sheenCol * pow(1.0 - NoV, 3.0) * mot.sheenAmt
         * (0.25 + 0.75 * NoL) * shadow * lightCol;
  if (mot.coat > 0.003)  // clearcoat approx: tight lobe over base
    col += vec3(1.0) * pow(NoH, 180.0) * mot.coat * (0.25 + 0.75 * Fview)
         * NoL * shadow * lightCol;
  if (gMotif == 31) {  // Kajiya-Kay chatoyant band across fibres, travels on orbit
    vec3 fA = normalize(vec3(0.0, 1.0, 0.15));
    vec3 fT = cross(fA, nSh);
    float fTl = length(fT);
    fT = fTl > 1e-3 ? fT / max(fTl, 1e-4) : vec3(1.0, 0.0, 0.0);
    vec3 fTs = normalize(fT + 0.06 * nSh);
    float sinTH = sqrt(max(0.0, 1.0 - dot(fTs, H) * dot(fTs, H)));
    col += vec3(1.0, 0.75, 0.40) * pow(sinTH, 90.0)
         * (0.55 + 0.45 * mot.fill) * 1.35 * NoL * shadow * lightCol;
  }
  if (gMotif == 39) {  // morpho multilayer: peak 460nm blue->violet, never red
    float sinI = sqrt(max(1.0 - NoV * NoV, 0.0));
    float lam0 = 460.0 * sqrt(max(0.0, 1.0 - (sinI / 1.56) * (sinI / 1.56)));
    vec3 lam = vec3(650.0, 530.0, 450.0);
    vec3 Rr = exp(-pow((lam - lam0) / 55.0, vec3(2.0)));
    Rr.r = min(Rr.r, 0.001);  // never-red gate at any tilt
    col += Rr * 0.85 * sqrt(Fview) * (0.35 + 0.65 * NoL * shadow)
         * (0.55 + 0.45 * mot.fill);
  }
  if (gMotif == 41) {  // moonstone adularescence: blue billow under surface
    float schiller = pow(clamp(dot(reflect(-L, nSh), V), 0.0, 1.0), 3.0)
                   * smoothstep(0.30, 0.75, mot.fill);
    col += vec3(0.35, 0.55, 1.0) * schiller * 0.95 * shadow;
  }
  if (gTunnel) col += albedo * pow(NoV, 1.5) * vec3(0.16, 0.19, 0.26);

  // SSS backlight translucency: looking through the body toward the light.
  float through = pow(clamp(dot(rd, L), 0.0, 1.0), 3.0);
  if (gMotif == 36) {  // marble Jensen ld 8.5/5.6/4.0 (x0.1), chord-dependent
    float chordM = 1.45 * pow(NoV, 0.65);
    vec3 sssExp = exp(-chordM / vec3(0.85, 0.56, 0.40));
    col += sssExp * mot.sssCol * lightCol * through * 0.55
         * (0.55 + 0.90 * (1.0 - NoV)) * ao;
  } else {
    vec3 sssTint = mot.sssAmt >= 0.0 ? mot.sssCol : albedo;
    col += sssTint * lightCol * through * sss
         * (0.55 + 0.90 * (1.0 - NoV)) * ao;
  }

  // Thin-film interference with Bragg-Snell angle shift.
  // Phase = 4*pi*n_film*d*cos(theta_t)/lambda (+ pi flip at first surface);
  // cos(theta_t) from Snell: sin(theta_t) = sin(theta_i)/n_film.
  if (filmNm > 1.0 && filmStr > 0.003) {
    float nFilm = mot.filmMetal > 0.5 ? 2.3 : (gMotif == 40 ? 1.33 : 1.38);
    float sinI = sqrt(max(1.0 - NoV * NoV, 0.0));
    float cosT = sqrt(max(1.0 - (sinI / nFilm) * (sinI / nFilm), 0.0));
    vec3 lambda = vec3(650.0, 530.0, 450.0);
    vec3 phase = 4.0 * PI * nFilm * filmNm * cosT / lambda;
    // oxide-on-metal: no dielectric pi flip; soap/dielectric: +pi
    vec3 film = 0.5 + 0.5 * cos(phase + (mot.filmMetal > 0.5 ? 0.0 : PI));
    // Centre the interference term so bands read as colour shift, not
    // grey wash; sqrt(Fview) keeps it visible face-on on dielectrics.
    float filmCap = mot.filmMetal > 0.5 ? 0.55 : 1.0;  // oxide amplitude cap
    col += (film * 1.18 - 0.30) * mix(0.20, 1.0, sqrt(Fview))
         * (0.35 + 0.65 * NoL * shadow) * filmStr * filmCap;
  }

  // Grating diffraction tint: order colour sweeps with view angle;
  // pitch sets how fast orders cycle (sin(theta_m) = m*lambda/pitch).
  if (gratingNm > 1.0) {
    float order = (1.0 - NoV) * (2200.0 / gratingNm)
                + dot(nSh, vec3(0.7, 0.7, 0.0)) * 0.35;
    vec3 grat = cosPal(order + u_seed * 0.13 + gVar.w);
    if (gTunnel) grat = mix(grat, vec3(0.35, 0.50, 1.0), 0.65);
    col += (grat * 1.15 - 0.30) * mix(0.18, 1.0, sqrt(Fview))
         * (0.45 + 0.85 * gHigh) * gratStr;
  }

  // Dispersion / bent light: spectral rim fringe + per-channel refracted
  // backdrop (R/G/B bent by different amounts at the silhouette).
  if (disp > 0.003) {
    vec3 fringe = cosPal(NoV * 2.4 + disp * 0.8 + u_seed * 0.1 + gVar.x);
    if (gTunnel) fringe = mix(fringe, vec3(0.45, 0.55, 1.0), 0.60);
    col += (fringe * 1.10 - 0.22) * rim * disp * (gTunnel ? 0.14 : 0.85);
  }

  // Transmissive path: Beer-Lambert absorption over an estimated chord,
  // refracted backdrop with per-channel dispersion offsets.
  if (trans > 0.003) {
    float chord = 1.45 * pow(NoV, 0.65);              // thick centre, thin rim
    vec3 absorb = exp(-(1.0 - albedo) * 2.1 * chord);
    vec3 refrBase = refract(rd, nSh, 1.0 / max(ior, 1.01));
    vec2 bend = nSh.xy * disp * 0.16 * (ior - 0.6);
    vec3 refrCol;
    refrCol.r = backdrop(normalize(refrBase + vec3( bend, 0.0))).r;
    refrCol.g = backdrop(refrBase).g;
    refrCol.b = backdrop(normalize(refrBase + vec3(-bend, 0.0))).b;
    // Brighten backdrop through the body so glass reads against dark bg.
    refrCol = refrCol * 1.7 + albedo * 0.22;
    float transAmt = trans * (1.0 - Fview * 0.75);
    col = mix(col, refrCol * absorb + spec * lightCol, transAmt);
  }

  // Glass-marble inner ribbons: swirling bands seen through the sphere,
  // sampled along the refracted ray (analytic stand-in for inner geometry).
  float marbleW = (u_form == 27) ? (1.0 - gMorph)
                : (u_formB == 27) ? gMorph : 0.0;
  if (marbleW > 0.003 && gMotif < 31) {  // no inner ribbons on dedicated metals/bubble
    vec3 refr = refract(rd, n, 1.0 / max(ior, 1.01));
    float swirl = atan(refr.y, refr.x) * 3.0 + refr.z * 4.0
                + sin(gTime * 0.6 + length(pObj.xy) * 5.0) * 1.6;
    vec3 ribbon = cosPal(swirl * 0.16 + u_seed * 0.2);
    float core = exp(-pow(length(cross(refr, -pObj)), 2.0) * 6.0);
    vec3 inner = ribbon * (0.55 + 0.45 * sin(swirl * 2.0)) + u_colC * core * 0.9;
    col = mix(col, inner * (0.75 + 0.5 * NoV) + spec * lightCol,
              marbleW * 0.82 * (1.0 - Fview * 0.6));
  }

  // Buried Voronoi glints: sparse cell seeds flash under the half-vector.
  if (glintAmt > 0.003) {
    float flash = pow(max(dot(reflect(-L, nSh), V), 0.0), 42.0);
    if (flash > 0.008) {  // only pay for Voronoi where a glint can show
      vec4 gv = voro(pObj * 13.0 + gSeedOff * 3.0);
      float seedFlash = step(0.94 - 0.03 * gHigh, gv.z);
      col += vec3(1.0, 0.97, 0.92) * seedFlash * flash
           * glintAmt * (0.45 + 1.15 * gHigh) * 2.4;
    }
    // Secondary micro-sparkle from the grain field.
    float micro = step(0.972 - 0.014 * gHigh, hash13(floor(pObj * 34.0)));
    col += vec3(1.0) * micro * pow(NoH, 24.0) * glintAmt * (0.45 + gHigh);
  }

  // Emissive pattern + global glow rim.
  col += albedo * emis * (gTunnel
      ? 0.34 * (0.80 + 0.25 * gHigh) * (0.55 + 0.45 * u_glow)
      : (0.22 + 0.55 * u_glow) * (0.7 + 0.5 * gHigh));
  col += mot.emisCol * mStr;  // authored emissive only, default 0
  col += (gMotif >= 19 ? albedo : u_colB) * rim * u_glow
       * (gTunnel ? 0.07 : (gMotif >= 31 ? 0.10 : 0.35));
  col += (gMotif >= 19 ? albedo : u_colC) * rim * etchLine * detailAmt * 0.26;  // etched rim detail
  col += cHue * fracMask * clamp(dAmt, 0.0, 1.0) * 0.50;  // fracture seams

  // Depth fog toward the backdrop (tunnel fogs to the vanishing glow).
  vec3 fogCol = bg;
  float fogDensity = gTunnel ? 0.028 : 0.045;
  float fogF = 1.0 - exp(-max(dist - (gTunnel ? 3.0 : 2.2), 0.0)
                         * fogDensity * 3.0);
  col = mix(col, fogCol, clamp(fogF, 0.0, gTunnel ? 0.38 : 0.55));
  return col;
}

// --------------------------------------------------------------------- main
vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14),
               0.0, 1.0);
}

void main() {
  gTime = u_time;
  // Effective bands: bands x mixer gains x stem weights. A zeroed mixer or
  // stem vector is treated as unity so a surface that forgets to set them
  // still moves (documented guard, see README).
  vec3 mapG = (dot(u_map, vec3(1.0)) > 0.001) ? u_map : vec3(1.0);
  vec3 stemG = (dot(u_stem, vec3(1.0)) > 0.001) ? u_stem : vec3(1.0);
  vec3 eff = clamp(u_bands * mapG * stemG, 0.0, 1.6);
  gLow = eff.x; gMid = eff.y; gHigh = eff.z;
  // Mids drive the topology morph (dead-zone so quiet mids keep identity).
  gMorph = (u_form == u_formB) ? 0.0
         : clamp((gMid - 0.14) * 1.25, 0.0, 1.0);
  gMorph = gMorph * gMorph * (3.0 - 2.0 * gMorph);
  gSeedOff = vec3(fract(u_seed * 0.371) * 17.0,
                  fract(u_seed * 0.733) * 23.0,
                  fract(u_seed * 0.197) * 13.0);
  // Per-world variant (v13): deterministic hash of world number + seed.
  // Hosts that do not pass u_world get 0, which still varies by seed.
  gVar = vec4(hash33(vec3(u_world * 1.371 + 11.31 + u_seed * 0.913,
                          u_seed * 1.717 + 7.13 + u_world * 0.529,
                          u_world * 2.113 + 3.71 - u_seed * 0.371)),
              hash13(vec3(u_world * 3.17 + 5.30,
                          u_seed * 2.71 + 1.90,
                          u_world * 0.83 - u_seed * 1.31)));
  gLobes = 3.0 + floor(vPick(11.0) * 7.0);          // integer 3..9
  gVarAmp = mix(varAmpOf(u_form), varAmpOf(u_formB), gMorph);
  vec3 aniso = vec3(mix(0.94, 1.06, vPick(12.0)),
                    mix(0.94, 1.06, vPick(13.0)),
                    mix(0.94, 1.06, vPick(14.0)));
  aniso /= pow(aniso.x * aniso.y * aniso.z, 0.3333333);  // preserve volume
  gAniso = mix(vec3(1.0), aniso, gVarAmp);
  float varYaw = (gVar.x - 0.5) * 0.55;
  float varPitch = (gVar.y - 0.5) * 0.38;
  gVarRot = rotYMat(varYaw) * rotXMat(varPitch);
  gVarRotSoft = rotYMat(varYaw * 0.35) * rotXMat(varPitch * 0.35);
  gTunnel = (u_form == 21 && gMorph < 0.5) || (u_formB == 21 && gMorph >= 0.5);

  // Identity + deformation state. All zero-safe: unset uniforms give
  // motif 0 at strength 0, matte character, texture scale 1, neutral
  // response and no deformation.
  gMotif = int(clamp(floor(u_identity.x + 0.5), 0.0, 41.0));
  if (gMotif >= 18) gMorph = 0.0;  // benchmark identity worlds stay their form  // opal stays a polished cabochon, no voronoi-shell morph
  gMotifStr = clamp(u_identity.y, 0.0, 1.0);
  gOptChar = int(clamp(floor(u_identity.z + 0.5), 0.0, 6.0));
  gTexScale = u_identity.w <= 0.01 ? 1.0
            : clamp(u_identity.w, 0.35, 2.5);
  gRespond = clamp(u_respond, vec3(0.0), vec3(1.0));
  if (dot(gRespond, vec3(1.0)) < 0.001) gRespond = vec3(0.5);
  gDeformMode = int(clamp(floor(u_deform.x + 0.5), 0.0, 6.0));
  gDeformPhase = max(u_deform.y, 0.0);
  gDeformSeed = u_deform.w;
  gDeformDir = fract(gDeformSeed * 7.13 + 0.37) < 0.5 ? -1.0 : 1.0;
  gKaleidoN = 6.0 + floor(vPick(188.0) * 4.0);            // 6..9 sectors
  gDripXZ = vec2((fract(gDeformSeed * 3.71 + 0.19) - 0.5) * 0.55,
                 (fract(gDeformSeed * 5.37 + 0.63) - 0.5) * 0.55);
  // Envelope over ~2.5 s from wave arrival: fracture snaps in and
  // holds, melt creeps in slowly, the rest attack fast and relax.
  float dEnv = 0.0;
  if (gDeformMode > 0 && gDeformPhase < 2.5) {
    float u = gDeformPhase / 2.5;
    if (gDeformMode == 4)
      dEnv = smoothstep(0.0, 0.035, u) * (1.0 - smoothstep(0.64, 1.0, u));
    else if (gDeformMode == 5)
      dEnv = smoothstep(0.0, 0.20, u) * (1.0 - smoothstep(0.72, 1.0, u));
    else
      dEnv = smoothstep(0.0, 0.07, u) * (1.0 - smoothstep(0.58, 1.0, u));
  }
  gDeformAmt = dEnv * clamp(u_deform.z, 0.0, 1.0);
  // Per-world response factor: the same wave reads differently on an
  // elastic, brittle or fluid world (and on petal/kaleido identities).
  float elastic = gRespond.x, brittle = gRespond.y, fluid = gRespond.z;
  gDeformFactor = 0.0;
  if (gDeformMode == 1) {          // ripple scales with elasticity
    gDeformFactor = 0.25 + 0.95 * elastic;
  } else if (gDeformMode == 2) {   // vortex: inverse elastic/stiff
    gDeformFactor = mix(1.20, 0.40, elastic);
  } else if (gDeformMode == 3) {   // bloom: petal/soft/SSS swell
    gDeformFactor = clamp(0.30 + 0.55 * fluid + 0.35 * elastic
                          + (gOptChar == 4 ? 0.35 : 0.0)
                          + ((gMotif == 4 || gMotif == 5) ? 0.30 : 0.0),
                          0.0, 1.25);
  } else if (gDeformMode == 4) {   // fracture needs brittleness
    gDeformFactor = 0.06 + 1.10 * brittle;
  } else if (gDeformMode == 5) {   // melt needs fluid/SSS softness
    gDeformFactor = clamp(0.04 + 1.05 * max(fluid,
                                            gOptChar == 4 ? 0.75 : 0.0),
                          0.0, 1.20);
  } else if (gDeformMode == 6) {   // kaleido fold affinity
    int df = domForm();
    float affinity = gMotif == 7 ? 1.0
                   : gMotif == 6 ? 0.80
                   : gMotif == 5 ? 0.65
                   : (df == 3 || df == 11 || df == 23 || df == 24)
                     ? 0.70 : 0.25;
    gDeformFactor = 0.45 + 0.75 * affinity;
  }

  vec2 ndc = v_uv * 2.0 - 1.0;
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 suv = vec2(ndc.x * aspect, ndc.y);

  // Camera.
  vec3 ro, rd;
  float zoom = clamp(u_zoom, 0.45, 2.4);
  vec2 camSuv = suv;
  if (gTunnel) {
    // Inside the prism: pointer steers, orbit looks around the vanishing
    // point, zoom narrows the field (dive). Aspect-compensated FOV: raw
    // suv.x reaches +-1.6 at 1280x800 (110 deg horizontal), so edge rays
    // grazed the near wall and frames/marbles smeared; dividing by
    // aspect^0.85 keeps the horizontal half-angle near the square-card
    // ~42 deg at any wide aspect. Compensation is applied to the focal
    // length, not by squeezing suv.x, so marbles stay round and diamond
    // frames keep their proportions (anisotropic squeeze ovalised both).
    float aspectComp = pow(clamp(aspect, 1.0, 2.4), 0.85);
    camSuv = suv / aspectComp;
    ro = vec3(u_pointer.x * 0.28 * u_pointer.z,
              u_pointer.y * 0.22 * u_pointer.z, 2.8);
    vec3 fwd = normalize(vec3(sin(clamp(u_orbit.x, -0.6, 0.6)) * 0.35,
                              sin(clamp(u_orbit.y, -0.6, 0.6)) * 0.35, -1.0));
    vec3 right = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
    vec3 up = cross(right, fwd);
    rd = normalize(fwd * (1.18 * zoom * aspectComp)
                 + right * suv.x + up * suv.y);
  } else {
    float yaw = u_orbit.x;
    float pitch = clamp(u_orbit.y, -1.25, 1.25);
    float dist = 3.55 / max(zoom, 0.2) * mix(frameOf(u_form), frameOf(u_formB), gMorph);
    ro = dist * vec3(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch));
    vec3 fwd = normalize(-ro);
    vec3 right = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
    vec3 up = cross(right, fwd);
    rd = normalize(fwd * 1.55 + right * suv.x + up * suv.y);
  }

  vec3 bg = gTunnel ? tunnelBg(camSuv) : backdrop(rd);
  // Vignette baked into the backdrop so cards sit in a studio pool of light.
  bg *= 1.0 - 0.38 * dot(ndc, ndc) * 0.5;

  // Bounding-sphere reject (object forms fit r<1.45; bulge/impulse margin).
  float tNear = 0.0, tFar = gTunnel ? 15.0 : 9.0;
  bool mayHit = true;
  if (!gTunnel) {
    float b = dot(ro, rd);
    float c = dot(ro, ro) - 1.62 * 1.62;
    float disc = b * b - c;
    if (disc < 0.0) {
      mayHit = false;
    } else {
      float sq = sqrt(disc);
      tNear = max(-b - sq, 0.0);
      tFar = -b + sq;
    }
  }

  vec3 col = bg;
  if (mayHit) {
    float t = tNear;
    float halo = 0.0;
    float hitT = -1.0;
    // Step safety < 1: displaced/folded/heightfield fields underestimate
    // true distance in places; morphing fields need the most care.
    float safety = gTunnel ? 0.62 : (gMorph > 0.003 && gMorph < 0.997)
                 ? 0.58 : ((gMotif==21 || gMotif==37 || gMotif==38) ? 0.62 : 0.80); // stepped/crinkle Lipschitz
    // Fracture grooves / kaleido fold seams are the least Lipschitz
    // fields here; march them more carefully while the wave passes.
    if ((gDeformMode == 4 || gDeformMode == 6) && gDeformAmt > 0.003)
      safety = min(safety, mix(safety, 0.52,
                               clamp(gDeformAmt * gDeformFactor,
                                     0.0, 1.0)));
    int steps = u_steps < 8 ? 8 : (u_steps > 220 ? 220 : u_steps);
    for (int i = 0; i < 220; i++) {
      if (i >= steps) break;
      vec3 p = ro + rd * t;
      float d = map(p);
      // Volumetric-ish halo: near-miss glow, tinted by palette.
      halo += 0.010 / (0.015 + d * d) * clamp(d, 0.0, 0.4);
      if (d < 0.0024 * max(t, 1.0)) { hitT = t; break; }
      t += max(d * safety, 0.0018);
      if (t > tFar) break;
    }
    if (hitT > 0.0) {
      col = shade(ro, rd, hitT, camSuv, bg);
    }
    col += (gMotif >= 19 ? vec3(0.30,0.42,0.55) : u_colB) * clamp(halo, 0.0, 0.55) * (0.25 + 0.75 * u_glow)
         * (gTunnel ? 0.020 : (gMotif >= 31 ? 0.025 : (gMotif >= 19 ? 0.05 : 0.10)));
    if (gTunnel && hitT < 0.0) col = bg;  // vanishing point stays bright
  }

  // Exposure, ACES filmic, gamma. Slight saturation lift for neon palettes.
  col = aces(col * (gTunnel ? 0.94 : 1.02));
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(lum), col, gTunnel ? 1.04 : 1.12);
  col = pow(clamp(col, 0.0, 1.0), vec3(0.4545));
  outColor = vec4(col, 1.0);
}
