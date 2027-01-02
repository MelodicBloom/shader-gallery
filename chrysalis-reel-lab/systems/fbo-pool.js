/**
 * Reference-counted ping-pong render targets.
 * Prefers RGBA16F when the device can render to half-float.
 */

export function detectHalfFloat(gl) {
  const colorFloat = gl.getExtension("EXT_color_buffer_float");
  const colorHalf = gl.getExtension("EXT_color_buffer_half_float");
  const texFloat = gl.getExtension("OES_texture_float_linear");
  const texHalf = gl.getExtension("OES_texture_half_float_linear");
  return {
    colorFloat: Boolean(colorFloat),
    colorHalf: Boolean(colorHalf),
    renderable: Boolean(colorFloat || colorHalf),
    linear: Boolean(texFloat || texHalf || colorFloat),
  };
}

function createTarget(gl, width, height, half, wrap) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  const wrapMode = wrap === "repeat" ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapMode);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapMode);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  if (half) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
  } else {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  }
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { tex, fbo, width, height, half, status };
}

export function createFboPool(gl) {
  const caps = detectHalfFloat(gl);
  const live = new Set();

  function alloc(width, height, { half = caps.renderable, wrap = "clamp" } = {}) {
    const useHalf = Boolean(half && caps.renderable);
    const target = createTarget(gl, width, height, useHalf, wrap);
    if (target.status !== gl.FRAMEBUFFER_COMPLETE && useHalf) {
      gl.deleteTexture(target.tex);
      gl.deleteFramebuffer(target.fbo);
      const fallback = createTarget(gl, width, height, false, wrap);
      live.add(fallback);
      fallback.half = false;
      fallback.refs = 1;
      return fallback;
    }
    target.refs = 1;
    live.add(target);
    return target;
  }

  function pingPong(width, height, opts) {
    const a = alloc(width, height, opts);
    const b = alloc(width, height, opts);
    return {
      width,
      height,
      half: a.half,
      read: a,
      write: b,
      swap() {
        const t = this.read;
        this.read = this.write;
        this.write = t;
      },
      dispose() {
        release(a);
        release(b);
      },
    };
  }

  function release(target) {
    if (!target || !live.has(target)) return;
    target.refs -= 1;
    if (target.refs > 0) return;
    gl.deleteTexture(target.tex);
    gl.deleteFramebuffer(target.fbo);
    live.delete(target);
  }

  function dispose() {
    for (const t of [...live]) {
      t.refs = 1;
      release(t);
    }
  }

  return { caps, alloc, pingPong, release, dispose, liveCount: () => live.size };
}
