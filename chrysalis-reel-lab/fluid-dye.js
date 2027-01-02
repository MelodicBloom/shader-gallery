/* Chrysalis fluid-dye — original WebGL2 stable-fluids engine.
   Jennipher Laura / MelodicBloom. No build step, no external requests.
   Principle only (pointer-bloomed dye, curl, dissipation): not a port of any
   third-party cursor component. Stam-style operator splitting: splat, curl,
   vorticity confinement, divergence, Jacobi pressure, projection, advection.
   Drop-in: FluidDye.mount(canvas, options) or data-fluid-dye on a canvas. */
(function (root) {
  'use strict';

  var VERT = '#version 300 es\n' +
    'in vec2 p; out vec2 vUv; void main(){ vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }';

  var FS_HEAD = '#version 300 es\nprecision highp float;\nin vec2 vUv; out vec4 o;\n';

  var SPLAT = FS_HEAD +
    'uniform sampler2D uTarget; uniform float uAspect, uRadius, uPaint;\n' +
    'uniform vec2 uPoint, uVel; uniform vec3 uColor; uniform float uPaintGain;\n' +
    'void main(){\n' +
    '  vec2 d = vUv - uPoint; d.x *= uAspect;\n' +
    '  float g = exp(-dot(d, d) / max(uRadius, 1e-5));\n' +
    '  vec4 base = texture(uTarget, vUv);\n' +
    '  if (uPaint > 0.5) {\n' +
    '    vec3 rgb = min(base.rgb + uColor * g * 0.72 * uPaintGain, vec3(0.82));\n' +
    '    float a = min(0.86, base.a + g * 0.55 * uPaintGain);\n' +
    '    o = vec4(rgb, a);\n' +
    '  } else {\n' +
    '    o = vec4(base.xy + uVel * g, 0.0, 1.0);\n' +
    '  }\n' +
    '}';

  var ADVECT = FS_HEAD +
    'uniform sampler2D uVel, uSrc; uniform vec2 uTexel;\n' +
    'uniform float uDt, uDissipation, uIsDye, uAdvect;\n' +
    'vec2 flow(vec2 vel){ return uAdvect > 0.0 ? vel * uAdvect : vel * uTexel * 48.0; }\n' +
    'void main(){\n' +
    '  vec2 vel = texture(uVel, vUv).xy;\n' +
    '  vec2 coord = vUv - uDt * flow(vel);\n' +
    '  vec4 src = texture(uSrc, coord);\n' +
    '  float decay = 1.0 / (1.0 + uDissipation * uDt);\n' +
    '  if (uIsDye > 0.5) o = src * decay;\n' +
    '  else o = vec4(src.xy * decay, 0.0, 1.0);\n' +
    '}';

  var ADVECT_REV = FS_HEAD +
    'uniform sampler2D uVel, uSrc; uniform vec2 uTexel;\n' +
    'uniform float uDt, uAdvect;\n' +
    'vec2 flow(vec2 vel){ return uAdvect > 0.0 ? vel * uAdvect : vel * uTexel * 48.0; }\n' +
    'void main(){\n' +
    '  vec2 vel = texture(uVel, vUv).xy;\n' +
    '  vec2 coord = vUv + uDt * flow(vel);\n' +
    '  o = texture(uSrc, coord);\n' +
    '}';

  var MACCORMACK = FS_HEAD +
    'uniform sampler2D uOrig, uFwd, uRev, uVel; uniform vec2 uTexel;\n' +
    'uniform float uDt, uDissipation, uAdvect;\n' +
    'vec2 flow(vec2 vel){ return uAdvect > 0.0 ? vel * uAdvect : vel * uTexel * 48.0; }\n' +
    'void main(){\n' +
    '  vec2 vel = texture(uVel, vUv).xy;\n' +
    '  vec2 coord = vUv - uDt * flow(vel);\n' +
    '  vec4 orig = texture(uOrig, vUv);\n' +
    '  vec4 fwd = texture(uFwd, vUv);\n' +
    '  vec4 rev = texture(uRev, vUv);\n' +
    '  vec4 corr = fwd + 0.5 * (orig - rev);\n' +
    '  vec4 n0 = texture(uOrig, coord);\n' +
    '  vec4 n1 = texture(uOrig, coord + vec2(uTexel.x, 0.0));\n' +
    '  vec4 n2 = texture(uOrig, coord - vec2(uTexel.x, 0.0));\n' +
    '  vec4 n3 = texture(uOrig, coord + vec2(0.0, uTexel.y));\n' +
    '  vec4 n4 = texture(uOrig, coord - vec2(0.0, uTexel.y));\n' +
    '  vec4 mn = min(n0, min(n1, min(n2, min(n3, n4))));\n' +
    '  vec4 mx = max(n0, max(n1, max(n2, max(n3, n4))));\n' +
    '  corr = clamp(corr, mn, mx);\n' +
    '  float decay = 1.0 / (1.0 + uDissipation * uDt);\n' +
    '  o = corr * decay;\n' +
    '}';

  var CURL = FS_HEAD +
    'uniform sampler2D uVel; uniform vec2 uTexel;\n' +
    'void main(){\n' +
    '  float L = texture(uVel, vUv - vec2(uTexel.x, 0.0)).y;\n' +
    '  float R = texture(uVel, vUv + vec2(uTexel.x, 0.0)).y;\n' +
    '  float B = texture(uVel, vUv - vec2(0.0, uTexel.y)).x;\n' +
    '  float T = texture(uVel, vUv + vec2(0.0, uTexel.y)).x;\n' +
    '  o = vec4(0.5 * (R - L - T + B), 0.0, 0.0, 1.0);\n' +
    '}';

  var VORT = FS_HEAD +
    'uniform sampler2D uVel, uCurl; uniform vec2 uTexel;\n' +
    'uniform float uCurlAmt, uDt;\n' +
    'void main(){\n' +
    '  float L = texture(uCurl, vUv - vec2(uTexel.x, 0.0)).x;\n' +
    '  float R = texture(uCurl, vUv + vec2(uTexel.x, 0.0)).x;\n' +
    '  float B = texture(uCurl, vUv - vec2(0.0, uTexel.y)).x;\n' +
    '  float T = texture(uCurl, vUv + vec2(0.0, uTexel.y)).x;\n' +
    '  float C = texture(uCurl, vUv).x;\n' +
    '  vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));\n' +
    '  force /= length(force) + 1e-4;\n' +
    '  force *= uCurlAmt * C;\n' +
    '  force.y *= -1.0;\n' +
    '  vec2 vel = texture(uVel, vUv).xy + force * uDt;\n' +
    '  o = vec4(clamp(vel, vec2(-12.0), vec2(12.0)), 0.0, 1.0);\n' +
    '}';

  var DIV = FS_HEAD +
    'uniform sampler2D uVel; uniform vec2 uTexel;\n' +
    'void main(){\n' +
    '  float L = texture(uVel, vUv - vec2(uTexel.x, 0.0)).x;\n' +
    '  float R = texture(uVel, vUv + vec2(uTexel.x, 0.0)).x;\n' +
    '  float B = texture(uVel, vUv - vec2(0.0, uTexel.y)).y;\n' +
    '  float T = texture(uVel, vUv + vec2(0.0, uTexel.y)).y;\n' +
    '  vec2 C = texture(uVel, vUv).xy;\n' +
    '  if (vUv.x - uTexel.x < 0.0) L = -C.x;\n' +
    '  if (vUv.x + uTexel.x > 1.0) R = -C.x;\n' +
    '  if (vUv.y - uTexel.y < 0.0) B = -C.y;\n' +
    '  if (vUv.y + uTexel.y > 1.0) T = -C.y;\n' +
    '  o = vec4(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);\n' +
    '}';

  var CLEAR = FS_HEAD +
    'uniform sampler2D uTex; uniform float uValue;\n' +
    'void main(){ o = uValue * texture(uTex, vUv); }';

  var PRESS = FS_HEAD +
    'uniform sampler2D uPressure, uDiv; uniform vec2 uTexel;\n' +
    'void main(){\n' +
    '  float L = texture(uPressure, vUv - vec2(uTexel.x, 0.0)).x;\n' +
    '  float R = texture(uPressure, vUv + vec2(uTexel.x, 0.0)).x;\n' +
    '  float B = texture(uPressure, vUv - vec2(0.0, uTexel.y)).x;\n' +
    '  float T = texture(uPressure, vUv + vec2(0.0, uTexel.y)).x;\n' +
    '  float d = texture(uDiv, vUv).x;\n' +
    '  o = vec4((L + R + B + T - d) * 0.25, 0.0, 0.0, 1.0);\n' +
    '}';

  var GRAD = FS_HEAD +
    'uniform sampler2D uPressure, uVel; uniform vec2 uTexel;\n' +
    'void main(){\n' +
    '  float L = texture(uPressure, vUv - vec2(uTexel.x, 0.0)).x;\n' +
    '  float R = texture(uPressure, vUv + vec2(uTexel.x, 0.0)).x;\n' +
    '  float B = texture(uPressure, vUv - vec2(0.0, uTexel.y)).x;\n' +
    '  float T = texture(uPressure, vUv + vec2(0.0, uTexel.y)).x;\n' +
    '  vec2 vel = texture(uVel, vUv).xy - vec2(R - L, T - B);\n' +
    '  o = vec4(vel, 0.0, 1.0);\n' +
    '}';

  var DISPLAY = FS_HEAD +
    'uniform sampler2D uDye, uMandala;\n' +
    'uniform vec3 uBack;\n' +
    'uniform float uHasMandala, uMandalaAmt, uLight, uDyeGain, uSharp;\n' +
    'uniform vec2 uTexel;\n' +
    'vec3 rolloff(vec3 c){\n' +
    '  float peak = max(c.r, max(c.g, c.b));\n' +
    '  float mapped = peak / (1.0 + peak * 1.15);\n' +
    '  c *= mapped / max(peak, 1e-4);\n' +
    '  return min(c, vec3(0.74));\n' +
    '}\n' +
    'void main(){\n' +
    '  vec4 dye = texture(uDye, vUv);\n' +
    '  if (uSharp > 0.5) {\n' +
    '    vec4 n1 = texture(uDye, vUv + vec2(uTexel.x, 0.0));\n' +
    '    vec4 n2 = texture(uDye, vUv - vec2(uTexel.x, 0.0));\n' +
    '    vec4 n3 = texture(uDye, vUv + vec2(0.0, uTexel.y));\n' +
    '    vec4 n4 = texture(uDye, vUv - vec2(0.0, uTexel.y));\n' +
    '    vec4 blur = (n1 + n2 + n3 + n4) * 0.25;\n' +
    '    vec4 sharp = dye + (dye - blur) * 0.85;\n' +
    '    vec4 mn = min(dye, min(n1, min(n2, min(n3, n4))));\n' +
    '    vec4 mx = max(dye, max(n1, max(n2, max(n3, n4))));\n' +
    '    dye = clamp(sharp, mn, mx);\n' +
    '  }\n' +
    '  float dens = clamp(dye.a, 0.0, 1.0);\n' +
    '  if (uSharp > 0.5) dens = pow(smoothstep(0.045, 0.20, dens), 1.18);\n' +
    '  vec3 pigment = dye.rgb * uDyeGain;\n' +
    '  if (dye.a > 0.03) pigment = (dye.rgb / max(dye.a, 0.10)) * uDyeGain;\n' +
    '  pigment = rolloff(pigment);\n' +
    '  vec3 ground = uBack;\n' +
    '  if (uHasMandala > 0.5) {\n' +
    '    vec3 art = texture(uMandala, vUv).rgb;\n' +
    '    float thin = pow(1.0 - dens, 1.55);\n' +
    '    ground = mix(ground, art * (uLight > 0.5 ? 0.92 : 0.55), thin * uMandalaAmt);\n' +
    '  }\n' +
    '  vec3 col = mix(ground, pigment, dens);\n' +
    '  float lum = dot(col, vec3(0.299, 0.587, 0.114));\n' +
    '  col = mix(vec3(lum), col, uSharp > 0.5 ? 1.12 : 0.92);\n' +
    '  col *= 0.84;\n' +
    '  col = rolloff(col);\n' +
    '  o = vec4(col, 1.0);\n' +
    '}';

  function hexToRgb(h) {
    if (!h) return [1, 1, 1];
    if (Array.isArray(h)) return h;
    var s = String(h).replace('#', '');
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    var n = parseInt(s, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function compile(gl, type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      var log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error(log || 'shader compile failed');
    }
    return sh;
  }

  function program(gl, fs) {
    var pr = gl.createProgram();
    gl.attachShader(pr, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(pr, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(pr, 0, 'p');
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(pr) || 'program link failed');
    }
    var uniforms = {};
    var n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) {
      var info = gl.getActiveUniform(pr, i);
      uniforms[info.name] = gl.getUniformLocation(pr, info.name);
    }
    return { prog: pr, u: uniforms };
  }

  function FluidDye(canvas, options) {
    this.canvas = canvas;
    this.opts = options || {};
    this.gl = null;
    this.ok = false;
    this.raf = 0;
    this.last = 0;
    this.frameEma = 16;
    this.slowFrames = 0;
    this.dpr = 1;
    this.simW = 0;
    this.simH = 0;
    this.halfFloat = false;
    this.paletteIndex = 0;
    this.pointers = new Map();
    this.reduced = false;
    this.mandalaTex = null;
    this.hasMandala = 0;
    this.lost = false;
    this._onLost = this._onLost.bind(this);
    this._onRestored = this._onRestored.bind(this);
    this._onPointer = this._onPointer.bind(this);
    this._frame = this._frame.bind(this);
    this._init();
  }

  FluidDye.prototype._defaults = function () {
    var o = this.opts;
    var pal = o.palette || ['#e8c87a', '#7c3aed', '#22d3ee', '#e879c6'];
    this.palette = pal.map(hexToRgb);
    this.splatRadius = o.splatRadius != null ? +o.splatRadius : 4;
    this.splatForce = o.splatForce != null ? +o.splatForce : 6;
    this.curl = o.curl != null ? +o.curl : 3;
    this.dissipation = o.dissipation != null ? +o.dissipation : 7;
    this.velocityDissipation = o.velocityDissipation != null ? +o.velocityDissipation : 0.22;
    this.backdrop = o.backdrop === 'light' ? 'light' : 'dark';
    this.backColor = hexToRgb(o.backdropColor || (this.backdrop === 'light' ? '#f4efe6' : '#050310'));
    this.mandalaAmt = o.mandalaAmount != null ? +o.mandalaAmount : 0.28;
    this.dyeGain = o.dyeGain != null ? +o.dyeGain : 0.72;
    this.frames = 0;
    this.pressureIters = o.pressureIters != null ? +o.pressureIters : 18;
    this.simScale = o.simScale != null ? +o.simScale : 0.42;
    this.dyeScale = o.dyeScale != null ? +o.dyeScale : this.simScale;
    this.sharp = !!o.sharp;
    this.maccormack = o.maccormack != null ? !!o.maccormack : this.sharp;
    this.advectScale = o.advectScale != null ? +o.advectScale : 0;
    this.paintGain = o.paintGain != null ? +o.paintGain : 1;
    this.autoPointer = o.autoPointer !== false;
    this.display = o.display !== false;
    this.autoStart = o.autoStart !== false;
    this.resizeCanvas = o.resizeCanvas !== false;
    this.seed = o.seed !== false;
    this.listenTarget = o.listenTarget || window;
  };

  FluidDye.prototype._init = function () {
    this._defaults();
    var canvas = this.canvas;
    if (this.opts.pointerEventsNone !== false) canvas.style.pointerEvents = 'none';
    canvas.style.touchAction = 'none';
    this.reduced = !!(root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    canvas.addEventListener('webglcontextlost', this._onLost, false);
    canvas.addEventListener('webglcontextrestored', this._onRestored, false);
    var gl = this.opts.gl || canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance'
    });
    if (!gl) {
      this._fallback2d();
      return;
    }
    this.gl = gl;
    try {
      this._setupGl();
      this.ok = true;
    } catch (err) {
      console.warn('FluidDye init failed', err);
      this._fallback2d();
      return;
    }
    this._bindInput();
    this._resize();
    if (this.seed && !this.reduced) this._seedBloom();
    this.last = performance.now();
    if (this.autoStart) this.raf = requestAnimationFrame(this._frame);
  };

  FluidDye.prototype._setupGl = function () {
    var gl = this.gl;
    this.halfFloat = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    gl.getExtension('OES_texture_float_linear');
    gl.getExtension('OES_texture_half_float_linear');
    this.quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    this.prog = {
      splat: program(gl, SPLAT),
      advect: program(gl, ADVECT),
      advectRev: program(gl, ADVECT_REV),
      maccormack: program(gl, MACCORMACK),
      curl: program(gl, CURL),
      vort: program(gl, VORT),
      div: program(gl, DIV),
      clear: program(gl, CLEAR),
      press: program(gl, PRESS),
      grad: program(gl, GRAD),
      display: program(gl, DISPLAY)
    };
    this.fbo = gl.createFramebuffer();
    this.velocity = null;
    this.dye = null;
    this.dyeTmp = null;
    this.dyeTmp2 = null;
    this.dyeW = 0;
    this.dyeH = 0;
    this.pressure = null;
    this.divergence = null;
    this.curlFbo = null;
    this.mandalaTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.mandalaTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([8, 4, 18, 255]));
    if (this.opts.mandala) this.setMandala(this.opts.mandala);
  };

  FluidDye.prototype._texFormat = function (channels) {
    var gl = this.gl;
    if (this.halfFloat) {
      if (channels === 1) return { internal: gl.R16F, format: gl.RED, type: gl.HALF_FLOAT, filter: gl.LINEAR };
      if (channels === 2) return { internal: gl.RG16F, format: gl.RG, type: gl.HALF_FLOAT, filter: gl.LINEAR };
      return { internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT, filter: gl.LINEAR };
    }
    if (channels === 1) return { internal: gl.R8, format: gl.RED, type: gl.UNSIGNED_BYTE, filter: gl.LINEAR };
    if (channels === 2) return { internal: gl.RG8, format: gl.RG, type: gl.UNSIGNED_BYTE, filter: gl.LINEAR };
    return { internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, filter: gl.LINEAR };
  };

  FluidDye.prototype._makeFbo = function (w, h, channels) {
    var gl = this.gl;
    var fmt = this._texFormat(channels);
    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, fmt.filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, fmt.filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, fmt.internal, w, h, 0, fmt.format, fmt.type, null);
    var statusCheck = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, statusCheck);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    var ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(statusCheck);
    if (!ok && this.halfFloat) {
      this.halfFloat = false;
      gl.deleteTexture(tex);
      return this._makeFbo(w, h, channels);
    }
    return { tex: tex, fbo: null, w: w, h: h, attach: function (engine) {
      engine.gl.bindFramebuffer(engine.gl.FRAMEBUFFER, engine.fbo);
      engine.gl.framebufferTexture2D(engine.gl.FRAMEBUFFER, engine.gl.COLOR_ATTACHMENT0, engine.gl.TEXTURE_2D, tex, 0);
      engine.gl.viewport(0, 0, w, h);
    } };
  };

  FluidDye.prototype._makeDouble = function (w, h, channels) {
    var a = this._makeFbo(w, h, channels);
    var b = this._makeFbo(w, h, channels);
    var self = this;
    return {
      w: w, h: h, texel: [1 / w, 1 / h],
      read: a, write: b,
      swap: function () { var t = this.read; this.read = this.write; this.write = t; },
      clear: function () {
        self._blitClear(this.read);
        self._blitClear(this.write);
      }
    };
  };

  FluidDye.prototype._blitClear = function (target) {
    var gl = this.gl;
    target.attach(this);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  };

  FluidDye.prototype._destroySim = function () {
    var gl = this.gl;
    if (!gl) return;
    var kill = function (d) {
      if (!d) return;
      if (d.read && d.read.tex) gl.deleteTexture(d.read.tex);
      if (d.write && d.write.tex) gl.deleteTexture(d.write.tex);
      if (d.tex) gl.deleteTexture(d.tex);
    };
    kill(this.velocity); kill(this.dye); kill(this.dyeTmp); kill(this.dyeTmp2); kill(this.pressure);
    kill(this.divergence); kill(this.curlFbo);
    this.velocity = this.dye = this.dyeTmp = this.dyeTmp2 = this.pressure = this.divergence = this.curlFbo = null;
  };

  FluidDye.prototype._chooseDpr = function () {
    var cssW = Math.max(1, this.canvas.clientWidth || root.innerWidth);
    var cssH = Math.max(1, this.canvas.clientHeight || root.innerHeight);
    var dpr = Math.min(root.devicePixelRatio || 1, 2);
    var cap = 2.2e6;
    while (cssW * dpr * cssH * dpr > cap && dpr > 0.75) dpr *= 0.9;
    if (dpr < 0.75) dpr = 0.75;
    return dpr;
  };

  FluidDye.prototype._resize = function () {
    var canvas = this.canvas;
    var cssW = Math.max(1, canvas.clientWidth || root.innerWidth);
    var cssH = Math.max(1, canvas.clientHeight || root.innerHeight);
    if (!this.dpr) this.dpr = this._chooseDpr();
    var w = Math.max(1, Math.round(cssW * this.dpr));
    var h = Math.max(1, Math.round(cssH * this.dpr));
    if (this.resizeCanvas && (canvas.width !== w || canvas.height !== h)) {
      canvas.width = w;
      canvas.height = h;
    }
    if (!this.resizeCanvas) {
      w = Math.max(1, canvas.width);
      h = Math.max(1, canvas.height);
    }
    if (!this.gl || this.lost) return;
    var simW = Math.max(64, Math.round(w * this.simScale));
    var simH = Math.max(64, Math.round(h * this.simScale));
    var dyeW = Math.max(64, Math.round(w * this.dyeScale));
    var dyeH = Math.max(64, Math.round(h * this.dyeScale));
    if (simW === this.simW && simH === this.simH && dyeW === this.dyeW && dyeH === this.dyeH && this.dye) return;
    this._destroySim();
    this.simW = simW;
    this.simH = simH;
    this.dyeW = dyeW;
    this.dyeH = dyeH;
    this.velocity = this._makeDouble(simW, simH, 2);
    this.dye = this._makeDouble(dyeW, dyeH, 4);
    this.dyeTmp = this._makeFbo(dyeW, dyeH, 4);
    this.dyeTmp2 = this._makeFbo(dyeW, dyeH, 4);
    this.pressure = this._makeDouble(simW, simH, 1);
    this.divergence = this._makeFbo(simW, simH, 1);
    this.curlFbo = this._makeFbo(simW, simH, 1);
    this.velocity.clear();
    this.dye.clear();
    this._blitClear(this.dyeTmp);
    this._blitClear(this.dyeTmp2);
    this.pressure.clear();
    this._blitClear(this.divergence);
    this._blitClear(this.curlFbo);
  };

  FluidDye.prototype._bindQuad = function (prog) {
    var gl = this.gl;
    gl.useProgram(prog.prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  };

  FluidDye.prototype._bindTex = function (unit, tex, loc) {
    var gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (loc) gl.uniform1i(loc, unit);
  };

  FluidDye.prototype._draw = function () {
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  };

  FluidDye.prototype.splat = function (x, y, dx, dy, color) {
    if (!this.ok || this.lost || !this.velocity) return;
    var aspect = this.dyeW / Math.max(1, this.dyeH);
    var radius = 0.00022 * this.splatRadius * this.splatRadius;
    radius = Math.max(this.sharp ? 0.00008 : 0.00045, radius);
    var force = this.splatForce;
    var col = color || this._nextColor();
    var gl = this.gl;
    var p = this.prog.splat;
    this._bindQuad(p);
    gl.uniform1f(p.u.uAspect, aspect);
    gl.uniform1f(p.u.uRadius, radius);
    gl.uniform2f(p.u.uPoint, x, y);
    gl.uniform2f(p.u.uVel, dx * force, dy * force);
    gl.uniform3f(p.u.uColor, col[0], col[1], col[2]);
    gl.uniform1f(p.u.uPaintGain, this.paintGain);
    gl.uniform1f(p.u.uPaint, 0);
    this._bindTex(0, this.velocity.read.tex, p.u.uTarget);
    this.velocity.write.attach(this);
    this._draw();
    this.velocity.swap();
    gl.uniform1f(p.u.uPaint, 1);
    this._bindTex(0, this.dye.read.tex, p.u.uTarget);
    this.dye.write.attach(this);
    this._draw();
    this.dye.swap();
  };

  FluidDye.prototype._nextColor = function () {
    var c = this.palette[this.paletteIndex % this.palette.length];
    this.paletteIndex++;
    return c;
  };

  FluidDye.prototype._seedBloom = function () {
    var colors = this.palette;
    this.splat(0.38, 0.62, 0.18, 0.04, colors[0]);
    this.splat(0.62, 0.48, -0.12, 0.08, colors[1 % colors.length]);
    this.splat(0.50, 0.34, 0.05, -0.10, colors[2 % colors.length]);
  };

  FluidDye.prototype.step = function (dt) {
    if (!this.ok || this.lost || !this.velocity) return;
    dt = Math.min(0.033, Math.max(0.008, dt || 0.016));
    if (this.reduced) dt *= 0.12;
    var gl = this.gl;
    var texel = this.velocity.texel;
    var p;

    p = this.prog.curl;
    this._bindQuad(p);
    gl.uniform2f(p.u.uTexel, texel[0], texel[1]);
    this._bindTex(0, this.velocity.read.tex, p.u.uVel);
    this.curlFbo.attach(this);
    this._draw();

    p = this.prog.vort;
    this._bindQuad(p);
    gl.uniform2f(p.u.uTexel, texel[0], texel[1]);
    gl.uniform1f(p.u.uCurlAmt, this.reduced ? this.curl * 0.15 : this.curl);
    gl.uniform1f(p.u.uDt, dt);
    this._bindTex(0, this.velocity.read.tex, p.u.uVel);
    this._bindTex(1, this.curlFbo.tex, p.u.uCurl);
    this.velocity.write.attach(this);
    this._draw();
    this.velocity.swap();

    p = this.prog.div;
    this._bindQuad(p);
    gl.uniform2f(p.u.uTexel, texel[0], texel[1]);
    this._bindTex(0, this.velocity.read.tex, p.u.uVel);
    this.divergence.attach(this);
    this._draw();

    p = this.prog.clear;
    this._bindQuad(p);
    gl.uniform1f(p.u.uValue, 0.8);
    this._bindTex(0, this.pressure.read.tex, p.u.uTex);
    this.pressure.write.attach(this);
    this._draw();
    this.pressure.swap();

    p = this.prog.press;
    this._bindQuad(p);
    gl.uniform2f(p.u.uTexel, texel[0], texel[1]);
    this._bindTex(1, this.divergence.tex, p.u.uDiv);
    var iters = this.reduced ? 8 : this.pressureIters;
    for (var i = 0; i < iters; i++) {
      this._bindTex(0, this.pressure.read.tex, p.u.uPressure);
      this.pressure.write.attach(this);
      this._draw();
      this.pressure.swap();
    }

    p = this.prog.grad;
    this._bindQuad(p);
    gl.uniform2f(p.u.uTexel, texel[0], texel[1]);
    this._bindTex(0, this.pressure.read.tex, p.u.uPressure);
    this._bindTex(1, this.velocity.read.tex, p.u.uVel);
    this.velocity.write.attach(this);
    this._draw();
    this.velocity.swap();

    p = this.prog.advect;
    this._bindQuad(p);
    gl.uniform2f(p.u.uTexel, texel[0], texel[1]);
    gl.uniform1f(p.u.uDt, dt);
    gl.uniform1f(p.u.uDissipation, this.velocityDissipation);
    gl.uniform1f(p.u.uIsDye, 0);
    gl.uniform1f(p.u.uAdvect, this.advectScale);
    this._bindTex(0, this.velocity.read.tex, p.u.uVel);
    this._bindTex(1, this.velocity.read.tex, p.u.uSrc);
    this.velocity.write.attach(this);
    this._draw();
    this.velocity.swap();

    if (this.maccormack && this.dyeTmp && this.dyeTmp2) {
      var dyeTexel = this.dye.texel;
      p = this.prog.advect;
      this._bindQuad(p);
      gl.uniform2f(p.u.uTexel, dyeTexel[0], dyeTexel[1]);
      gl.uniform1f(p.u.uDt, dt);
      gl.uniform1f(p.u.uDissipation, 0);
      gl.uniform1f(p.u.uIsDye, 1);
      gl.uniform1f(p.u.uAdvect, this.advectScale);
      this._bindTex(0, this.velocity.read.tex, p.u.uVel);
      this._bindTex(1, this.dye.read.tex, p.u.uSrc);
      this.dyeTmp.attach(this);
      this._draw();

      p = this.prog.advectRev;
      this._bindQuad(p);
      gl.uniform2f(p.u.uTexel, dyeTexel[0], dyeTexel[1]);
      gl.uniform1f(p.u.uDt, dt);
      gl.uniform1f(p.u.uAdvect, this.advectScale);
      this._bindTex(0, this.velocity.read.tex, p.u.uVel);
      this._bindTex(1, this.dyeTmp.tex, p.u.uSrc);
      this.dyeTmp2.attach(this);
      this._draw();

      p = this.prog.maccormack;
      this._bindQuad(p);
      gl.uniform2f(p.u.uTexel, dyeTexel[0], dyeTexel[1]);
      gl.uniform1f(p.u.uDt, dt);
      gl.uniform1f(p.u.uDissipation, this.dissipation);
      gl.uniform1f(p.u.uAdvect, this.advectScale);
      this._bindTex(0, this.dye.read.tex, p.u.uOrig);
      this._bindTex(1, this.dyeTmp.tex, p.u.uFwd);
      this._bindTex(2, this.dyeTmp2.tex, p.u.uRev);
      this._bindTex(3, this.velocity.read.tex, p.u.uVel);
      this.dye.write.attach(this);
      this._draw();
      this.dye.swap();
    } else {
      gl.uniform2f(p.u.uTexel, this.dye.texel[0], this.dye.texel[1]);
      gl.uniform1f(p.u.uDissipation, this.dissipation);
      gl.uniform1f(p.u.uIsDye, 1);
      gl.uniform1f(p.u.uAdvect, this.advectScale);
      this._bindTex(0, this.velocity.read.tex, p.u.uVel);
      this._bindTex(1, this.dye.read.tex, p.u.uSrc);
      this.dye.write.attach(this);
      this._draw();
      this.dye.swap();
    }
  };

  FluidDye.prototype.draw = function () {
    if (!this.ok || this.lost || !this.dye) return;
    var gl = this.gl;
    var p = this.prog.display;
    this._bindQuad(p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    this._bindTex(0, this.dye.read.tex, p.u.uDye);
    this._bindTex(1, this.mandalaTex, p.u.uMandala);
    gl.uniform3f(p.u.uBack, this.backColor[0], this.backColor[1], this.backColor[2]);
    gl.uniform1f(p.u.uHasMandala, this.hasMandala);
    gl.uniform1f(p.u.uMandalaAmt, this.mandalaAmt);
    gl.uniform1f(p.u.uLight, this.backdrop === 'light' ? 1 : 0);
    gl.uniform1f(p.u.uDyeGain, this.dyeGain);
    gl.uniform1f(p.u.uSharp, this.sharp ? 1 : 0);
    gl.uniform2f(p.u.uTexel, this.dye.texel[0], this.dye.texel[1]);
    this._draw();
  };

  FluidDye.prototype.getDyeTexture = function () {
    return this.dye ? this.dye.read.tex : null;
  };

  FluidDye.prototype.setMandala = function (src) {
    var self = this;
    if (!src || !this.gl) return;
    var img = src;
    if (typeof src === 'string') {
      img = new Image();
      img.decoding = 'async';
      img.onload = function () { self._uploadMandala(img); };
      img.onerror = function () { self.hasMandala = 0; };
      img.src = src;
      return;
    }
    this._uploadMandala(img);
  };

  FluidDye.prototype._uploadMandala = function (img) {
    var gl = this.gl;
    if (!gl || this.lost) return;
    gl.bindTexture(gl.TEXTURE_2D, this.mandalaTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    this.hasMandala = 1;
  };

  FluidDye.prototype.setPalette = function (palette) {
    this.palette = (palette || []).map(hexToRgb);
    this.paletteIndex = 0;
  };

  FluidDye.prototype.clear = function () {
    if (!this.dye) return;
    this.velocity.clear();
    this.dye.clear();
    this.pressure.clear();
  };

  FluidDye.prototype._bindInput = function () {
    if (!this.autoPointer) return;
    var t = this.listenTarget;
    t.addEventListener('pointermove', this._onPointer, { passive: true });
    t.addEventListener('pointerdown', this._onPointer, { passive: true });
    t.addEventListener('pointerup', this._onPointerEnd = this._onPointerEnd.bind(this), { passive: true });
    t.addEventListener('pointercancel', this._onPointerEnd, { passive: true });
    root.addEventListener('resize', this._resizeBound = this._resize.bind(this));
  };

  FluidDye.prototype._onPointer = function (e) {
    var rect = this.canvas.getBoundingClientRect();
    var x = (e.clientX - rect.left) / Math.max(1, rect.width);
    var y = 1 - (e.clientY - rect.top) / Math.max(1, rect.height);
    var prev = this.pointers.get(e.pointerId);
    var dx = 0, dy = 0;
    if (prev) {
      dx = (x - prev.x) * 8;
      dy = (y - prev.y) * 8;
    }
    this.pointers.set(e.pointerId, { x: x, y: y });
    if (e.type === 'pointerdown') {
      this.splat(x, y, dx || 0.02, dy || 0.02);
    } else if (prev && (Math.abs(dx) + Math.abs(dy) > 0.0008)) {
      var gain = this.reduced ? 0.12 : 1;
      this.splat(x, y, dx * gain, dy * gain);
    }
  };

  FluidDye.prototype._onPointerEnd = function (e) {
    this.pointers.delete(e.pointerId);
  };

  FluidDye.prototype._adapt = function (ms) {
    this.frameEma = this.frameEma * 0.9 + ms * 0.1;
    if (this.frameEma > 20) this.slowFrames++;
    else this.slowFrames = Math.max(0, this.slowFrames - 1);
    if (this.slowFrames > 48 && this.dpr > 0.75) {
      this.dpr = Math.max(0.75, this.dpr * 0.86);
      this.slowFrames = 0;
      this._resize();
    }
  };

  FluidDye.prototype._frame = function (now) {
    this.raf = requestAnimationFrame(this._frame);
    if (this.lost) return;
    var ms = now - this.last;
    this.last = now;
    this.frames++;
    if (this.frames > 40 && ms > 0 && ms < 250) this._adapt(ms);
    this._resize();
    var dt = Math.min(0.033, Math.max(0.008, ms / 1000));
    if (!this.reduced) this.step(dt);
    else if ((now / 1000) % 2 < dt) this.step(dt);
    if (this.display) this.draw();
    root.__fluidDye = {
      dpr: this.dpr,
      sim: [this.simW, this.simH],
      dye: [this.dyeW, this.dyeH],
      canvas: [this.canvas.width, this.canvas.height],
      halfFloat: this.halfFloat,
      reduced: this.reduced
    };
  };

  FluidDye.prototype._onLost = function (e) {
    e.preventDefault();
    this.lost = true;
    this.ok = false;
  };

  FluidDye.prototype._onRestored = function () {
    this.lost = false;
    try {
      this._setupGl();
      this.simW = this.simH = 0;
      this._resize();
      this.ok = true;
    } catch (err) {
      console.warn('FluidDye restore failed', err);
      this._fallback2d();
    }
  };

  FluidDye.prototype._fallback2d = function () {
    var canvas = this.canvas;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    this.ctx2d = ctx;
    this.ok = false;
    var self = this;
    function paint() {
      var w = canvas.clientWidth || root.innerWidth;
      var h = canvas.clientHeight || root.innerHeight;
      var dpr = Math.min(root.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = self.opts.backdropColor || '#050310';
      ctx.fillRect(0, 0, w, h);
    }
    paint();
    root.addEventListener('resize', paint);
  };

  FluidDye.prototype.destroy = function () {
    cancelAnimationFrame(this.raf);
    this.listenTarget.removeEventListener('pointermove', this._onPointer);
    this.listenTarget.removeEventListener('pointerdown', this._onPointer);
    if (this._onPointerEnd) {
      this.listenTarget.removeEventListener('pointerup', this._onPointerEnd);
      this.listenTarget.removeEventListener('pointercancel', this._onPointerEnd);
    }
    if (this._resizeBound) root.removeEventListener('resize', this._resizeBound);
    this.canvas.removeEventListener('webglcontextlost', this._onLost);
    this.canvas.removeEventListener('webglcontextrestored', this._onRestored);
    this._destroySim();
  };

  function parseAttr(el, name, fallback) {
    var v = el.getAttribute(name);
    return v == null || v === '' ? fallback : v;
  }

  function mount(canvas, options) {
    if (typeof canvas === 'string') canvas = document.querySelector(canvas);
    if (!canvas) throw new Error('FluidDye.mount needs a canvas');
    return new FluidDye(canvas, options || {});
  }

  function autoMount() {
    var nodes = document.querySelectorAll('canvas[data-fluid-dye]');
    for (var i = 0; i < nodes.length; i++) {
      var c = nodes[i];
      if (c.__fluidDye) continue;
      var pal = parseAttr(c, 'data-palette', '');
      c.__fluidDye = mount(c, {
        palette: pal ? pal.split(',').map(function (s) { return s.trim(); }) : undefined,
        splatRadius: parseAttr(c, 'data-splat-radius', 4),
        splatForce: parseAttr(c, 'data-splat-force', 6),
        curl: parseAttr(c, 'data-curl', 3),
        dissipation: parseAttr(c, 'data-dissipation', 7),
        backdrop: parseAttr(c, 'data-backdrop', 'dark'),
        backdropColor: parseAttr(c, 'data-backdrop-color', ''),
        mandala: parseAttr(c, 'data-mandala', ''),
        mandalaAmount: parseAttr(c, 'data-mandala-amount', 0.28)
      });
    }
  }

  var api = { mount: mount, create: mount, autoMount: autoMount, FluidDye: FluidDye, version: '1.0.0' };
  root.FluidDye = api;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', autoMount);
  else autoMount();
})(typeof window !== 'undefined' ? window : this);
