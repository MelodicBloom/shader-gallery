#version 300 es
// raymarch-v12.glsl — Materials v12 shared raymarched audiovisualizer engine.
// ONE WebGL2 fragment program for every world: identity comes from data
// (form family + morph target + palette + optics + seed), per CONTRACT.md.
// All 28 form families are real signed-distance fields, sphere-traced with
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
precision highp float;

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
uniform vec3  u_colA;
uniform vec3  u_colB;
uniform vec3  u_colC;
uniform vec4  u_optics;   // x IOR, y roughness, z metalness/F0, w film nm
uniform vec4  u_optics2;  // x SSS, y grating pitch nm, z dispersion, w glint
uniform int   u_steps;    // raymarch step budget (quality scaling)
uniform float u_glow;
uniform float u_hue;
uniform float u_twist;

const float PI  = 3.14159265;
const float TAU = 6.28318531;

// Derived per-frame state (set in main before marching).
float gLow, gMid, gHigh, gMorph, gTime;
vec3  gSeedOff;
bool  gTunnel;            // tunnel-dominant camera/shading this frame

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

vec2 rot2(vec2 p, float a) {
  float c = cos(a), s = sin(a);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}
vec3 rotY(vec3 p, float a) { p.xz = rot2(p.xz, a); return p; }
vec3 rotX(vec3 p, float a) { p.yz = rot2(p.yz, a); return p; }
vec3 rotZ(vec3 p, float a) { p.xy = rot2(p.xy, a); return p; }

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
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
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
float formDist(int form, vec3 p) {
  vec3 q = localP(form, p);
  float t = gTime;

  if (form == 0) {  // planet-sphere: fbm continents / topography
    float disp = (fbm3(q * 2.15 + gSeedOff) - 0.5) * 0.24 * (0.55 + 0.75 * gHigh);
    float ridge = (fbm3(q * 5.2 - gSeedOff) - 0.5) * 0.05 * gHigh;
    return length(q) - 0.94 - disp - ridge;
  }
  if (form == 1) {  // voronoi-shell: 3D Voronoi plates, cracks carved
    vec4 v = voro(q * 2.6 + gSeedOff);
    float inflate = 0.45 + 0.85 * gMid;                 // mids inflate cells
    float r = 0.86 + 0.15 * v.z * inflate;
    float crack = 0.085 * exp(-v.w * 16.0);             // groove at F2-F1 ~ 0
    return length(q) - r + crack;
  }
  if (form == 2 || form == 13) {  // torus knots via cross-section strands
    // Curve: axis angle = P*t, tube angle = Q*t. At axis angle th the P
    // passes sit at tube angles (Q/P)*th + k*2PI/P (set-wise), so distance
    // is the min over P strand centres in the (radial, y) cross-section.
    float P = (form == 2) ? 2.0 : 3.0;
    float Q = (form == 2) ? 3.0 : 5.0;
    float R = (form == 2) ? 0.60 : 0.56;                // centre-circle radius
    float a = (form == 2) ? 0.29 : 0.35;                // tube orbit radius
    float tube = (form == 2) ? 0.165 : 0.095;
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
    float petal = cos(ang * 10.0 + gMid * 1.5) * 0.5 + cos(ang * 20.0) * 0.22;
    float edge = 0.88 + 0.13 * petal * smoothstep(0.12, 0.90, r);
    // Filled lathe solid (was a hollow edge ring): top profile domes at the
    // centre, ripples with the petals, fine concentric turning grooves.
    float top = 0.05 + 0.17 * exp(-r * r * 3.2)
              + 0.035 * cos(ang * 10.0 + gMid * 1.5) * smoothstep(0.2, 0.95, r)
              + 0.016 * sin(r * 26.0 - gMid * 2.0);
    float disc = max(r - edge, max(q.y - top, -0.09 - q.y)) * 0.88;
    float dome = sdEllipsoid(q - vec3(0.0, 0.10, 0.0), vec3(0.30, 0.15, 0.30));
    float bead = sdSphere(polarFoldXZ(q, 10.0, 0.0) - vec3(0.90, 0.02, 0.0), 0.065);
    return smin(smin(disc, dome, 0.07), bead, 0.05);
  }
  if (form == 4) {  // fractal-ifs: Menger IFS (3 fold levels), micro-fbm skin
    vec3 m = q / 0.86;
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
    d *= 0.86;
    d -= (fbm3(q * 6.0 + gSeedOff) - 0.5) * 0.035 * gHigh;  // highs: topography
    return d;
  }
  if (form == 5) {  // crystal-polyhedron: folded half-space intersection
    vec3 a = abs(q);
    float d = max((a.x + a.y + a.z - 1.28) * 0.57735027,
                  max(a.x, max(a.y, a.z)) - 0.80);
    vec3 q2 = rotY(rotX(q, 0.7), 0.9);
    vec3 a2 = abs(q2);
    d = max(d, dot(a2, normalize(vec3(1.0, 0.45, 0.25))) - 0.74);
    d = max(d, dot(a, normalize(vec3(0.3, 1.0, 0.55))) - 0.78);
    return d;
  }
  if (form == 6) {  // mobius-band: half-twist ring, seam-invariant frame
    float R = 0.72, w = 0.29 * (1.0 + 0.08 * gMid);
    float th = atan(q.z, q.x);
    vec2 cs = vec2(length(q.xz) - R, q.y);
    vec2 f = rot2(cs, -0.5 * th);            // half twist; |f.x|, f.y^2 seam-safe
    float d = length(vec2(max(abs(f.x) - w, 0.0), f.y)) - 0.038;
    float bead = sdSphere(vec3(cos(t * 0.5) * R, sin(t * 0.25) * 0.30,
                               sin(t * 0.5) * R), 0.10);
    return min(d, bead);
  }
  if (form == 7) {  // merkaba-star: two counter-rotating tetrahedra + core
    vec2 td = merkabaPair(q);
    float core = min(sdSphere(q, 0.17 + 0.04 * gLow), sdOcta(q, 0.30));
    return smin(min(td.x, td.y), core, 0.025);
  }
  if (form == 8) {  // coral-branch: folded capsule tree (abs folds = 4-way)
    vec3 b = q - vec3(0.0, -0.88, 0.0);
    float len = 0.58, rad = 0.125;
    float d = sdTaper(b, vec3(0.0), vec3(0.0, len, 0.0), rad, rad * 0.75);
    float branch = 0.40 + 0.13 * gMid + 0.04 * sin(t * 0.6);  // mids open canopy
    for (int i = 0; i < 4; i++) {
      if (i % 2 == 0) { b.x = abs(b.x); b.xy = rot2(b.xy, branch); }
      else { b.z = abs(b.z); b.zy = rot2(b.zy, branch * 0.9); }
      b.y -= len;
      len *= 0.76; rad *= 0.72;
      d = min(d, sdTaper(b, vec3(0.0), vec3(0.0, len, 0.0), rad, rad * 0.7));
      d = min(d, sdSphere(b - vec3(0.0, len, 0.0), rad * 1.25));  // polyp tips
    }
    float rock = sdEllipsoid(q - vec3(0.0, -0.92, 0.0), vec3(0.62, 0.30, 0.62));
    return smin(d, rock, 0.10);
  }
  if (form == 9) {  // jellyfish: shell bell + kaleido-folded tentacle chain
    float pulse = 1.0 + 0.07 * sin(t * 2.2) + 0.09 * gLow;
    vec3 bp = q; bp.xz /= pulse; bp.y *= 2.0 - pulse;
    float bell = sdEllipsoid(bp - vec3(0.0, 0.34, 0.0), vec3(0.76, 0.56, 0.76));
    bell = max(bell, -sdEllipsoid(bp - vec3(0.0, 0.16, 0.0), vec3(0.63, 0.46, 0.63)));
    vec3 f = polarFoldXZ(q, 6.0, t * 0.08);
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
    float groove = 0.012 * cos(ang * 36.0) * (0.5 + gHigh);
    return sdTorusY(q, 0.66, 0.30 + groove + 0.02 * gLow);
  }
  if (form == 11) {  // portal-rings: ascending mandala rings + petal beads
    float expand = 1.0 + 0.07 * gMid;
    float d = sdTorusZ(q - vec3(0.0, 0.0, -0.30), 0.94 * expand, 0.055);
    d = min(d, sdTorusZ(q - vec3(0.0, 0.0, -0.10), 0.72 * expand, 0.048));
    d = min(d, sdTorusZ(q - vec3(0.0, 0.0,  0.10), 0.50 * expand, 0.042));
    d = min(d, sdTorusZ(q - vec3(0.0, 0.0,  0.28), 0.30 * expand, 0.038));
    vec3 f = polarFoldXY(q - vec3(0.0, 0.0, -0.30), 12.0, t * 0.15);
    d = min(d, sdSphere(f - vec3(0.94 * expand, 0.0, 0.0), 0.085));
    d = smin(d, sdOcta(rotY(q, t * 0.4), 0.34 + 0.06 * gLow), 0.05);
    return d;
  }
  if (form == 12) {  // molecule: centre + 6 axis atoms + bonds (abs fold)
    vec3 a = abs(q);
    float d = sdSphere(q, 0.34);
    d = smin(d, sdSphere(a - vec3(0.80, 0.0, 0.0), 0.21), 0.05);
    d = smin(d, sdSphere(a - vec3(0.0, 0.80, 0.0), 0.21), 0.05);
    d = smin(d, sdSphere(a - vec3(0.0, 0.0, 0.80), 0.21), 0.05);
    d = min(d, sdCapsule(a, vec3(0.0), vec3(0.80, 0.0, 0.0), 0.070));
    d = min(d, sdCapsule(a, vec3(0.0), vec3(0.0, 0.80, 0.0), 0.070));
    d = min(d, sdCapsule(a, vec3(0.0), vec3(0.0, 0.0, 0.80), 0.070));
    return d;
  }
  if (form == 14) {  // paper-layers: terraced strata heightfield solid
    float r = length(q.xz);
    float ang = atan(q.z, q.x);
    float h = 0.55 * (1.0 - r) + 0.12 * sin(ang * 3.0 + r * 5.0 + gMid * 2.0)
            + 0.05 * sin(r * 9.0 - t * 0.4);
    float stepH = 0.11;
    float hq = floor(h / stepH) * stepH;                 // quantise -> terraces
    float d = max(q.y - hq, max(r - 1.06, -0.42 - q.y));
    return d * 0.72;                                     // heightfield approx
  }
  if (form == 15) {  // origami-fold: folded-plane wings + body (crane-ish)
    float flap = 0.16 * sin(t * 1.9 + gLow * 1.6);
    vec3 f = q; f.x = abs(f.x);
    vec3 w = f - vec3(0.60, 0.20, -0.02);
    w = rotZ(rotY(w, -0.35), 0.42 + flap);
    float wing = sdRoundBox(w, vec3(0.72, 0.034, 0.44), 0.018);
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
      float ang = fi * 2.39996 + u_seed;                 // golden angle
      float rad = (i == 0) ? 0.0 : 0.52;
      vec3 c = vec3(cos(ang) * rad,
                    sin(fi * 1.7 + t * 0.9) * 0.30 + (i == 0 ? 0.05 : -0.05),
                    sin(ang) * rad);
      float r = ((i == 0) ? 0.46 : 0.30 + 0.07 * hash13(vec3(fi, u_seed, 1.0)))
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
    vec3 up = rotZ(w - vec3(0.56, 0.34, 0.0), -0.48);
    float wing = sdEllipsoid(up, vec3(0.56, 0.37, 0.045));
    vec3 lo = rotZ(w - vec3(0.44, -0.36, 0.0), 0.62);
    wing = min(wing, sdEllipsoid(lo, vec3(0.42, 0.31, 0.045)));
    float body = sdTaper(q, vec3(0.0, -0.58, 0.0), vec3(0.0, 0.44, 0.0), 0.055, 0.090);
    float head = sdSphere(q - vec3(0.0, 0.58, 0.0), 0.13);
    float ant = sdTaper(f, vec3(0.05, 0.64, 0.0), vec3(0.36, 0.96, 0.06), 0.020, 0.012);
    ant = min(ant, sdSphere(f - vec3(0.38, 0.98, 0.06), 0.045));
    return min(min(wing, body), min(head, ant));
  }
  if (form == 19) {  // fluid-blob: fbm-displaced pour blob + drip
    float amp = 0.16 + 0.20 * gHigh;
    float disp = (fbm3(q * 1.85 + vec3(0.0, -t * 0.12, 0.0) + gSeedOff) - 0.5) * 2.0 * amp;
    float d = sdEllipsoid(q - vec3(0.0, 0.10, 0.0), vec3(0.88, 0.82, 0.88)) - disp;
    float drip = sdTaper(q, vec3(0.25, -0.55, 0.15), vec3(0.28, -1.02, 0.16), 0.13, 0.20);
    return smin(d, drip, 0.28);
  }
  if (form == 20) {  // data-bars: extruded bar field, heights = stem bands
    vec2 cell = floor((q.xz + 0.85) / 0.34);
    vec2 cq = mod(q.xz + 0.85, 0.34) - 0.17;
    float hsh = hash12(cell + floor(u_seed * 7.0));
    float band = (mod(cell.x, 3.0) < 0.5) ? gLow
               : (mod(cell.x, 3.0) < 1.5) ? gMid : gHigh;
    float h = (0.28 + 0.85 * hsh) * (0.72 + 0.50 * band)
            + 0.07 * sin(t * 2.0 + hsh * 12.0);
    float bar = sdRoundBox(vec3(cq.x, q.y - h * 0.5 + 0.72, cq.y),
                           vec3(0.105, h * 0.5, 0.105), 0.02);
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
    float erode = (fbm3(q * 2.6 + vec3(t * 0.07, 0.0, 0.0) + gSeedOff) - 0.5)
                * (0.20 + 0.16 * gHigh);
    return d - erode;
  }
  if (form == 23) {  // carved-relief: medallion disc, relief carved in front
    float r = length(q.xy);
    float ang = atan(q.y, q.x);
    float disc = sdRoundBox(vec3(q.xy, q.z), vec3(0.92, 0.92, 0.13), 0.10);
    disc = max(disc, r - 0.98);
    float relief = (0.018 * cos(r * 20.0 - gMid * 3.0)
                  + 0.028 * cos(ang * 12.0) * smoothstep(0.25, 0.85, r)
                  + 0.035 * cos(ang * 6.0 + r * 7.0))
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
      float R = 0.44 + fr * 0.27;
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
    vec4 v = voro(q * 1.9 + gSeedOff);
    float plate = 0.84 + 0.20 * v.z * (0.5 + 0.8 * gMid);   // plates lift apart
    float crack = 0.17 * exp(-v.w * 9.0);                    // deep molten seams
    return length(q) - plate + crack;
  }
  if (form == 27) {  // glass-marble: outer sphere; inner ribbons in shading
    return sdSphere(q, 0.96);
  }
  return sdSphere(q, 0.9);  // unknown id fallback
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
  return 0.0;
}

// Domain warp shared by map + albedo: breathing scale, twist, bend.
// Lows drive all three, so bass visibly deforms every topology.
vec3 domain(vec3 p) {
  if (gTunnel) return p;  // straight walls; lows act inside form 21 itself
  float breathe = 1.0 + 0.055 * gLow + 0.012 * sin(gTime * 1.3);
  vec3 q = p / breathe;
  float twistA = (u_twist * 0.55 + gLow * 0.38) * q.y;
  q.xz = rot2(q.xz, twistA);
  q.x += 0.07 * gLow * q.y * q.y;              // bend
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
  float breathe = 1.0 + 0.055 * gLow;
  if (!gTunnel) d *= breathe;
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
    float h = fbm4(q * 2.15 + gSeedOff);
    col = mix(A * 0.55, B, smoothstep(0.46, 0.56, h));
    col = mix(col, C, smoothstep(0.62, 0.78, h));
    col = mix(col, vec3(0.92, 0.96, 1.0), smoothstep(0.78, 0.94, abs(q.y)));
    emis = smoothstep(0.75, 0.95, fbm3(q * 7.0 - gSeedOff)) * 0.25;  // city-ish
  } else if (form == 1) {  // per-cell plate tint, dark cracks
    vec4 v = voro(q * 2.6 + gSeedOff);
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
    float petal = 0.5 + 0.5 * cos(ang * 10.0 + gMid * 1.5);
    col = mix(A * 0.72, B, petal * smoothstep(0.1, 0.9, r));
    col = mix(col, C, smoothstep(0.45, 0.0, r));
    // Concentric turning rings + bright petal centre veins (etch layer).
    float ring = smoothstep(0.82, 0.99, 0.5 + 0.5 * sin(r * 34.0 - gMid * 2.0));
    float vein = pow(abs(cos(ang * 10.0 + gMid * 1.5)), 18.0)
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
    vec3 q2 = rotY(rotX(q, 0.7), 0.9);
    float pl[4];
    pl[0] = (aq.x + aq.y + aq.z - 1.28) * 0.57735027;
    pl[1] = max(aq.x, max(aq.y, aq.z)) - 0.80;
    pl[2] = dot(abs(q2), normalize(vec3(1.0, 0.45, 0.25))) - 0.74;
    pl[3] = dot(aq, normalize(vec3(0.3, 1.0, 0.55))) - 0.78;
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
    float s = 0.5 + 0.5 * sin(ang * 9.0 + sin(ang * 3.0 + t * 0.4) * 2.0);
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
    col = mix(col, C * 1.2, smoothstep(0.38, 0.15, r));
    emis = smoothstep(0.36, 0.12, r) * 0.6;
  } else if (form == 14) {  // strata bands by terrace height
    float r = length(q.xz);
    float ang2 = atan(q.z, q.x);
    // Match the SDF height exactly so bands land on the terraces.
    float hh = 0.55 * (1.0 - r) + 0.12 * sin(ang2 * 3.0 + r * 5.0 + gMid * 2.0)
             + 0.05 * sin(r * 9.0 - t * 0.4);
    float layer = floor(hh / 0.11);
    float cyc = mod(layer, 4.0);
    col = (cyc < 0.5) ? mix(A, B, 0.30) : (cyc < 1.5) ? B
        : (cyc < 2.5) ? mix(A, C, 0.55) : mix(B, C, 0.45);
    col = mix(col, C, smoothstep(0.25, 0.0, r) * 0.7);
    // Dark contour line at each terrace boundary + shaded riser walls.
    float fr = fract(hh / 0.11);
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
    float spot1 = smoothstep(0.20, 0.10, length(w - vec2(0.62, 0.38)));
    float spot2 = smoothstep(0.15, 0.07, length(w - vec2(0.48, -0.40)));
    col = mix(col, C, max(spot1, spot2));
    col = mix(col, A * 0.35, smoothstep(0.16, 0.05, abs(q.x)));  // body
    emis = max(spot1, spot2) * 0.35;
  } else if (form == 19) {  // fluid cells: Voronoi membrane glow
    vec4 v = voro(q * 2.3 + vec3(0.0, -t * 0.10, 0.0) + gSeedOff);
    col = mix(A, B, v.z);
    col = mix(col, C, smoothstep(0.65, 0.95, v.z));
    float membrane = exp(-v.w * 14.0);
    col += C * membrane * 0.6;
    emis = membrane * 0.7;
  } else if (form == 20) {  // data bars: per-cell tint, hot tops
    vec2 cell = floor((q.xz + 0.85) / 0.34);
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
    float f = fbm4(q * 2.6 + vec3(t * 0.07, 0.0, 0.0) + gSeedOff);
    col = mix(A, vec3(0.96, 0.97, 1.0), clamp(grad * 0.8 + f * 0.35, 0.0, 1.0));
    col = mix(col, B, smoothstep(0.45, 0.05, grad) * 0.55);
    col = mix(col, C, smoothstep(0.75, 0.95, f) * 0.35);
  } else if (form == 23) {  // carved relief patina
    float r = length(q.xy);
    float ang = atan(q.y, q.x);
    float pat = 0.5 + 0.5 * cos(ang * 12.0) * cos(r * 16.0);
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
    vec4 v = voro(q * 1.9 + gSeedOff);
    col = mix(A * 0.55, B * 0.8, v.z);
    float molten = exp(-v.w * 11.0);
    col = mix(col, C, molten);
    emis = molten * (1.3 + 1.2 * gLow);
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
  vec3 col = mix(u_colA * 0.045, u_colB * 0.075, h);
  col += u_colC * 0.035 * pow(1.0 - abs(rd.y), 3.0);          // horizon glow
  float strip = exp(-pow((rd.y - 0.42) * 5.5, 2.0))
              * (0.55 + 0.45 * sin(atan(rd.z, rd.x) * 2.0));
  col += vec3(0.55, 0.60, 0.68) * strip * 0.22;              // softbox strip
  float strip2 = exp(-pow((rd.y + 0.35) * 7.0, 2.0));
  col += u_colB * strip2 * 0.16;
  // Sparkle field (highs raise density/brightness).
  vec3 cell = floor(rd * 96.0);
  float sp = step(0.9985 - 0.002 * gHigh, hash13(cell));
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
  for (int i = 0; i < 12; i++) {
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
  for (int i = 0; i < 5; i++) {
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
  if (form == 21) return 0.10;
  if (form == 22) return 0.30;
  if (form == 27) return 0.20;
  if (form == 9)  return 0.45;
  if (form == 17 || form == 15) return 0.55;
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
  return 1.0;
}

// ------------------------------------------------------------------ shading
vec3 shade(vec3 ro, vec3 rd, float dist, vec2 ndc, vec3 bg) {
  vec3 p = ro + rd * dist;
  vec3 n = calcNormal(p);
  vec3 pObj = domain(p);
  // Object-space normal (twist rotation only; breathing is uniform).
  vec3 nObj = n;
  nObj.xz = rot2(nObj.xz, (u_twist * 0.55 + gLow * 0.38) * pObj.y);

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

  float ior = clamp(u_optics.x, 1.0, 2.6);
  float rough = clamp(u_optics.y, 0.02, 1.0);
  float metal = clamp(u_optics.z, 0.0, 1.0);
  float filmNm = u_optics.w;
  float sss = clamp(u_optics2.x, 0.0, 1.0);
  float gratingNm = u_optics2.y;
  float disp = clamp(u_optics2.z, 0.0, 1.0) * (0.45 + 0.85 * gHigh);
  float glintAmt = clamp(u_optics2.w, 0.0, 1.0);
  if (gTunnel) { rough = max(rough, 0.30); glintAmt *= 0.30; }

  // Intricate detailing layer: fbm-warped contour etching. One fbm3 per
  // hit pixel warps thin contour bands; the analytic derivative of the
  // band phase perturbs the shading normal along the tangent (micro-
  // normal detail), bands darken albedo slightly and catch rim light.
  float detailAmt = mix(detailOf(u_form), detailOf(u_formB), gMorph);
  float etchF = fbm3(pObj * 3.4 + gSeedOff);
  vec3 etchDir = normalize(vec3(0.83, 0.47, 0.62));
  float etchPhase = dot(pObj, etchDir) * 22.0 + etchF * 9.0 + gHigh * 1.5;
  float etchLine = smoothstep(0.86, 0.99, sin(etchPhase));
  albedo *= 1.0 - 0.16 * etchLine * detailAmt;
  emis += etchLine * 0.10 * detailAmt * (0.5 + gHigh);
  vec3 tang = etchDir - n * dot(etchDir, n);
  tang /= max(length(tang), 1e-4);
  // Micro-facet normal jitter: two grain scales (coarse crystal grain by
  // roughness + fine sparkle grain riding the highs).
  vec3 grain = hash33(floor(pObj * 26.0) + floor(u_seed * 13.0)) - 0.5;
  vec3 grain2 = hash33(floor(pObj * 57.0) + floor(u_seed * 7.0)) - 0.5;
  vec3 nSh = normalize(n + grain * rough * 0.26 * (gTunnel ? 0.35 : 1.0)
                         + grain2 * 0.05 * detailAmt * (0.4 + 0.8 * gHigh)
                         + tang * cos(etchPhase) * 0.055 * detailAmt
                                * (0.6 + 0.7 * gHigh));

  vec3 V = -rd;
  float NoV = clamp(dot(nSh, V), 0.0, 1.0);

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
  ao = pow(ao, 0.85 + 0.45 * gLow);

  // Schlick Fresnel with F0 from IOR; metalness tints F0 by albedo.
  float f0d = (ior - 1.0) / (ior + 1.0);
  vec3 F0 = mix(vec3(f0d * f0d), albedo, metal);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - VoH, 5.0);
  float Fview = clamp(F0.g + (1.0 - F0.g) * pow(1.0 - NoV, 5.0), 0.0, 1.0);

  // GGX distribution + Smith geometry (height-correlated approx via G1*G1).
  float alpha = rough * rough;
  float alpha2 = alpha * alpha;
  float denom = NoH * NoH * (alpha2 - 1.0) + 1.0;
  float D = alpha2 / max(PI * denom * denom, 1e-6);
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
  vec3 env = backdrop(refl) * Fview * (1.0 - rough * 0.72) * ao
           * (gTunnel ? 0.18 : 1.0);

  vec3 col = (diffuse + spec) * lightCol + ambient + env;
  if (gTunnel) col += albedo * pow(NoV, 1.5) * vec3(0.16, 0.19, 0.26);

  // SSS backlight translucency: looking through the body toward the light.
  float through = pow(clamp(dot(rd, L), 0.0, 1.0), 3.0);
  col += albedo * lightCol * through * sss * (0.35 + 0.65 * (1.0 - NoV)) * ao;

  // Thin-film interference with Bragg-Snell angle shift.
  // Phase = 4*pi*n_film*d*cos(theta_t)/lambda (+ pi flip at first surface);
  // cos(theta_t) from Snell: sin(theta_t) = sin(theta_i)/n_film.
  if (filmNm > 1.0) {
    float nFilm = 1.38;
    float sinI = sqrt(max(1.0 - NoV * NoV, 0.0));
    float cosT = sqrt(max(1.0 - (sinI / nFilm) * (sinI / nFilm), 0.0));
    vec3 lambda = vec3(650.0, 530.0, 450.0);
    vec3 phase = 4.0 * PI * nFilm * filmNm * cosT / lambda;
    vec3 film = 0.5 + 0.5 * cos(phase + PI);
    col += film * Fview * (0.35 + 0.65 * NoL * shadow)
         * (gTunnel ? 0.06 : 0.45);
  }

  // Grating diffraction tint: order colour sweeps with view angle;
  // pitch sets how fast orders cycle (sin(theta_m) = m*lambda/pitch).
  if (gratingNm > 1.0) {
    float order = (1.0 - NoV) * (2200.0 / gratingNm)
                + dot(nSh, vec3(0.7, 0.7, 0.0)) * 0.35;
    vec3 grat = cosPal(order + u_seed * 0.13);
    if (gTunnel) grat = mix(grat, vec3(0.35, 0.50, 1.0), 0.65);
    col += grat * Fview * (0.30 + 0.90 * gHigh) * (gTunnel ? 0.035 : 0.22);
  }

  // Dispersion / bent light: spectral rim fringe + per-channel refracted
  // backdrop (R/G/B bent by different amounts at the silhouette).
  float rim = pow(1.0 - NoV, 2.6);
  if (disp > 0.003) {
    vec3 fringe = cosPal(NoV * 2.4 + disp * 0.8 + u_seed * 0.1);
    if (gTunnel) fringe = mix(fringe, vec3(0.45, 0.55, 1.0), 0.60);
    col += fringe * rim * disp * (gTunnel ? 0.14 : 0.75);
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
  if (marbleW > 0.003) {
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
      float seedFlash = step(0.965 - 0.02 * gHigh, gv.z);
      col += vec3(1.0, 0.97, 0.92) * seedFlash * flash
           * glintAmt * (0.35 + 1.15 * gHigh) * 2.2;
    }
    // Secondary micro-sparkle from the grain field.
    float micro = step(0.985 - 0.012 * gHigh, hash13(floor(pObj * 34.0)));
    col += vec3(1.0) * micro * pow(NoH, 24.0) * glintAmt * (0.3 + gHigh);
  }

  // Emissive pattern + global glow rim.
  col += albedo * emis * (gTunnel
      ? 0.34 * (0.80 + 0.25 * gHigh) * (0.55 + 0.45 * u_glow)
      : (0.22 + 0.55 * u_glow) * (0.7 + 0.5 * gHigh));
  col += u_colB * rim * u_glow * (gTunnel ? 0.07 : 0.35);
  col += u_colC * rim * etchLine * detailAmt * 0.18;  // etched rim detail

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
  gTunnel = (u_form == 21 && gMorph < 0.5) || (u_formB == 21 && gMorph >= 0.5);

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
    float dist = 3.55 / zoom * mix(frameOf(u_form), frameOf(u_formB), gMorph);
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
                 ? 0.58 : 0.80;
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
    col += u_colB * clamp(halo, 0.0, 0.55) * (0.25 + 0.75 * u_glow)
         * (gTunnel ? 0.020 : 0.10);
    if (gTunnel && hitT < 0.0) col = bg;  // vanishing point stays bright
  }

  // Exposure, ACES filmic, gamma. Slight saturation lift for neon palettes.
  col = aces(col * (gTunnel ? 0.94 : 1.02));
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(lum), col, gTunnel ? 1.04 : 1.12);
  col = pow(clamp(col, 0.0, 1.0), vec3(0.4545));
  outColor = vec4(col, 1.0);
}
