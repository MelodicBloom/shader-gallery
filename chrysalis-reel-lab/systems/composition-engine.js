/**
 * System 01 core: one RAF clock, adaptive DPR, context-loss recovery,
 * visibility pause, and dispose. Later scenes can mount this shell.
 */

const DPR_FLOOR = 0.75;
const DPR_CAP = 2;
const MAX_PIXELS = 6_000_000;
const SLOW_MS = 20;
const SLOW_WINDOW = 12;

export function computeBackingSize(cssW, cssH, dpr) {
  let w = Math.max(1, Math.round(cssW * dpr));
  let h = Math.max(1, Math.round(cssH * dpr));
  const pixels = w * h;
  if (pixels > MAX_PIXELS) {
    const s = Math.sqrt(MAX_PIXELS / pixels);
    w = Math.max(1, Math.round(w * s));
    h = Math.max(1, Math.round(h * s));
  }
  return { width: w, height: h, dpr: w / Math.max(1, cssW) };
}

export function createCompositionEngine({
  canvas,
  onFrame,
  onResize,
  onContextLost,
  onContextRestored,
  getContextAttributes,
} = {}) {
  let gl = canvas.getContext("webgl2", {
    preserveDrawingBuffer: true,
    antialias: false,
    alpha: false,
    ...(getContextAttributes || {}),
  });
  if (!gl) throw new Error("WebGL2 unavailable");

  let raf = 0;
  let running = false;
  let paused = false;
  let hidden = document.hidden;
  let disposed = false;
  let timeSec = 0;
  let frameIndex = 0;
  let lastNow = 0;
  let cssW = 1;
  let cssH = 1;
  const lockDpr = new URLSearchParams(location.search).get("dpr");
  let dpr = lockDpr ? Math.min(Number(lockDpr) || 1, DPR_CAP) : Math.min(window.devicePixelRatio || 1, DPR_CAP);
  let slowCount = 0;
  let lost = false;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const banner = document.createElement("div");
  banner.id = "gl-recover";
  banner.hidden = true;
  banner.setAttribute("role", "status");
  banner.textContent = "Graphics context lost — restoring…";
  Object.assign(banner.style, {
    position: "fixed",
    left: "50%",
    top: "18px",
    transform: "translateX(-50%)",
    zIndex: "80",
    padding: "12px 16px",
    minHeight: "44px",
    background: "#0d0a18ee",
    color: "#f4eefc",
    border: "1px solid #e879c688",
    borderRadius: "12px",
    font: "600 13px system-ui",
  });
  document.body.appendChild(banner);

  function applySize() {
    cssW = canvas.clientWidth || window.innerWidth;
    cssH = canvas.clientHeight || window.innerHeight;
    const backing = computeBackingSize(cssW, cssH, dpr);
    if (canvas.width !== backing.width || canvas.height !== backing.height) {
      canvas.width = backing.width;
      canvas.height = backing.height;
    }
    if (gl && !lost) gl.viewport(0, 0, canvas.width, canvas.height);
    onResize?.({
      gl,
      width: canvas.width,
      height: canvas.height,
      cssW,
      cssH,
      dpr: backing.dpr,
    });
    return backing;
  }

  let fastCount = 0;
  const dprCeil = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  function adapt(dtMs) {
    if (lockDpr) return;
    if (dtMs > SLOW_MS) {
      slowCount += 1;
      fastCount = 0;
    } else if (dtMs < 16) {
      fastCount += 1;
      slowCount = Math.max(0, slowCount - 1);
    } else {
      slowCount = Math.max(0, slowCount - 1);
      fastCount = Math.max(0, fastCount - 1);
    }
    if (slowCount >= SLOW_WINDOW && dpr > DPR_FLOOR) {
      dpr = Math.max(DPR_FLOOR, +(dpr - 0.25).toFixed(2));
      slowCount = 0;
      applySize();
    } else if (fastCount >= SLOW_WINDOW * 2 && dpr < dprCeil) {
      dpr = Math.min(dprCeil, +(dpr + 0.25).toFixed(2));
      fastCount = 0;
      applySize();
    }
  }

  function tick(now) {
    raf = 0;
    if (disposed || paused || hidden || lost) return;
    const dtMs = lastNow ? now - lastNow : 16.7;
    lastNow = now;
    const dtSec = Math.min(0.05, dtMs / 1000);
    if (!reducedMotion) timeSec += dtSec;
    else timeSec += dtSec * 0.25;
    frameIndex += 1;
    adapt(dtMs);
    onFrame?.({
      gl,
      timeSec,
      dtSec,
      dtMs,
      frameIndex,
      width: canvas.width,
      height: canvas.height,
      cssW,
      cssH,
      dpr,
      reducedMotion,
    });
    raf = requestAnimationFrame(tick);
  }

  function start() {
    if (disposed || running) return;
    running = true;
    lastNow = 0;
    if (!hidden && !paused && !lost) raf = requestAnimationFrame(tick);
  }

  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  function onVis() {
    hidden = document.hidden;
    if (hidden) {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      lastNow = 0;
    } else if (running && !paused && !lost && !disposed) {
      raf = requestAnimationFrame(tick);
    }
  }

  function handleLost(ev) {
    ev.preventDefault();
    lost = true;
    banner.hidden = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    onContextLost?.();
  }

  function handleRestored() {
    lost = false;
    banner.hidden = true;
    gl = canvas.getContext("webgl2", {
      preserveDrawingBuffer: true,
      antialias: false,
      alpha: false,
    });
    applySize();
    onContextRestored?.(gl);
    if (running && !hidden && !paused) raf = requestAnimationFrame(tick);
  }

  canvas.addEventListener("webglcontextlost", handleLost, false);
  canvas.addEventListener("webglcontextrestored", handleRestored, false);
  document.addEventListener("visibilitychange", onVis);
  window.addEventListener("resize", applySize);

  applySize();

  return {
    get gl() {
      return gl;
    },
    get timeSec() {
      return timeSec;
    },
    get frameIndex() {
      return frameIndex;
    },
    get dpr() {
      return dpr;
    },
    get paused() {
      return paused || hidden || lost;
    },
    get reducedMotion() {
      return reducedMotion;
    },
    start,
    stop,
    resize: applySize,
    setPaused(v) {
      paused = Boolean(v);
      if (!paused && running && !hidden && !lost && !raf) raf = requestAnimationFrame(tick);
    },
    stats() {
      return {
        frameIndex,
        timeSec,
        dpr,
        hidden,
        lost,
        paused,
        width: canvas.width,
        height: canvas.height,
        rafActive: Boolean(raf),
      };
    },
    simulateContextLoss() {
      const ext = gl.getExtension("WEBGL_lose_context");
      if (!ext) return false;
      ext.loseContext();
      setTimeout(() => ext.restoreContext(), 80);
      return true;
    },
    dispose() {
      disposed = true;
      stop();
      canvas.removeEventListener("webglcontextlost", handleLost);
      canvas.removeEventListener("webglcontextrestored", handleRestored);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("resize", applySize);
      banner.remove();
    },
  };
}
