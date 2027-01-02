/**
 * System 02 v1: streaming HTMLAudioElement transport, feature extractor,
 * and inspectable Audio → Envelope → Parameter routes.
 * Touch/pointer state is never written here.
 */

function clamp01(x) {
  return Math.min(1, Math.max(0, x));
}

function bandEnergy(freq, sampleRate, fftSize, lo, hi) {
  const binHz = sampleRate / fftSize;
  const i0 = Math.max(1, Math.floor(lo / binHz));
  const i1 = Math.min(freq.length - 1, Math.ceil(hi / binHz));
  let sum = 0;
  let n = 0;
  for (let i = i0; i <= i1; i++) {
    sum += freq[i];
    n += 1;
  }
  return n ? sum / n : 0;
}

export function createAudioIntelligence() {
  const audio = new Audio();
  audio.preload = "auto";
  audio.crossOrigin = "anonymous";
  let objectUrl = null;
  let ctx = null;
  let sourceNode = null;
  let analyser = null;
  let gain = null;
  let freq = null;
  let time = null;
  let prevMag = null;
  let fluxMean = 0.02;
  const envelopes = new Map();
  const routes = [];
  let lastTs = 0;

  const frame = {
    timestampSec: 0,
    playing: false,
    currentTimeSec: 0,
    durationSec: 0,
    rms: 0,
    peak: 0,
    onset: 0,
    low: 0,
    mid: 0,
    high: 0,
    spectralCentroid: 0,
    spectralFlux: 0,
    spectralRolloff: 0,
    beatConfidence: 0,
    bpmEstimate: null,
  };

  async function ensureGraph() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") await ctx.resume();
    if (!sourceNode) {
      sourceNode = ctx.createMediaElementSource(audio);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0;
      gain = ctx.createGain();
      gain.gain.value = 1;
      sourceNode.connect(analyser);
      analyser.connect(gain);
      gain.connect(ctx.destination);
      freq = new Float32Array(analyser.frequencyBinCount);
      time = new Float32Array(analyser.fftSize);
      prevMag = new Float32Array(analyser.frequencyBinCount);
    }
  }

  function revoke() {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
  }

  async function loadFile(file) {
    await ensureGraph();
    audio.pause();
    revoke();
    objectUrl = URL.createObjectURL(file);
    audio.src = objectUrl;
    audio.loop = false;
    await audio.play().catch(() => {});
    audio.pause();
    audio.currentTime = 0;
    return { duration: audio.duration || 0, name: file.name };
  }

  async function play() {
    await ensureGraph();
    await audio.play();
  }

  function pause() {
    audio.pause();
  }

  function seek(t) {
    if (!Number.isFinite(audio.duration)) return;
    audio.currentTime = Math.min(Math.max(0, t), audio.duration);
  }

  function setRoute(route) {
    const i = routes.findIndex((r) => r.id === route.id);
    if (i >= 0) routes[i] = { ...routes[i], ...route };
    else routes.push({ enabled: true, attackMs: 15, releaseMs: 180, depth: 0.3, ...route });
  }

  function update(nowMs) {
    const dt = lastTs ? Math.min(0.05, (nowMs - lastTs) / 1000) : 1 / 60;
    lastTs = nowMs;
    frame.timestampSec = nowMs / 1000;
    frame.playing = !audio.paused && !audio.ended;
    frame.currentTimeSec = audio.currentTime || 0;
    frame.durationSec = Number.isFinite(audio.duration) ? audio.duration : 0;

    if (!analyser) return frame;
    analyser.getFloatFrequencyData(freq);
    analyser.getFloatTimeDomainData(time);

    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < time.length; i++) {
      const s = time[i];
      sumSq += s * s;
      peak = Math.max(peak, Math.abs(s));
    }
    const rms = Math.sqrt(sumSq / time.length);
    frame.rms = clamp01(rms * 3.2);
    frame.peak = clamp01(peak);

    const mag = new Float32Array(freq.length);
    let magSum = 0;
    let weighted = 0;
    let flux = 0;
    const nyquist = (ctx?.sampleRate || 48000) / 2;
    for (let i = 0; i < freq.length; i++) {
      const db = freq[i];
      const m = db <= -100 ? 0 : Math.pow(10, db / 20);
      mag[i] = m;
      magSum += m;
      weighted += m * (i / freq.length);
      const d = m - prevMag[i];
      if (d > 0) flux += d;
    }
    prevMag = mag;
    frame.spectralCentroid = magSum > 1e-8 ? clamp01(weighted / magSum) : 0;
    frame.spectralFlux = clamp01(flux * 4);
    fluxMean = fluxMean * 0.92 + frame.spectralFlux * 0.08;
    const onsetRaw = frame.spectralFlux > fluxMean * 1.35 + 0.02 ? 1 : 0;

    const sr = ctx?.sampleRate || 48000;
    const fftSize = analyser.fftSize;
    const lin = new Float32Array(freq.length);
    for (let i = 0; i < freq.length; i++) lin[i] = mag[i];
    frame.low = clamp01(bandEnergy(lin, sr, fftSize, 20, 250) * 8);
    frame.mid = clamp01(bandEnergy(lin, sr, fftSize, 250, 2500) * 10);
    frame.high = clamp01(bandEnergy(lin, sr, fftSize, 2500, 16000) * 14);

    let total = 0;
    for (let i = 1; i < mag.length; i++) total += mag[i];
    let acc = 0;
    let roll = 0;
    for (let i = 1; i < mag.length; i++) {
      acc += mag[i];
      if (acc >= total * 0.85) {
        roll = i / mag.length;
        break;
      }
    }
    frame.spectralRolloff = clamp01(roll);

    for (const route of routes) {
      const raw = frame[route.feature] ?? 0;
      const gated = raw < (route.threshold || 0) ? 0 : raw;
      const prev = envelopes.get(route.id) || 0;
      const attack = Math.max(0.001, (route.attackMs ?? 15) / 1000);
      const release = Math.max(0.001, (route.releaseMs ?? 180) / 1000);
      const coeff = gated > prev ? 1 - Math.exp(-dt / attack) : 1 - Math.exp(-dt / release);
      const env = prev + (gated - prev) * coeff;
      envelopes.set(route.id, env);
    }
    const onsetPrev = envelopes.get("_onset") || 0;
    const onsetCoeff = onsetRaw > onsetPrev ? 1 - Math.exp(-dt / 0.01) : 1 - Math.exp(-dt / 0.18);
    frame.onset = onsetPrev + (onsetRaw - onsetPrev) * onsetCoeff;
    envelopes.set("_onset", frame.onset);
    return frame;
  }

  function envelopeMap() {
    return Object.fromEntries(envelopes.entries());
  }

  function dispose() {
    audio.pause();
    revoke();
    audio.removeAttribute("src");
    try {
      sourceNode?.disconnect();
      analyser?.disconnect();
      gain?.disconnect();
    } catch {
      /* already disconnected */
    }
    if (ctx && ctx.state !== "closed") ctx.close().catch(() => {});
    ctx = null;
    sourceNode = null;
  }

  return {
    audio,
    frame,
    routes,
    loadFile,
    play,
    pause,
    seek,
    setRoute,
    update,
    envelopeMap,
    get duration() {
      return frame.durationSec;
    },
    get currentTime() {
      return frame.currentTimeSec;
    },
    dispose,
    usedDecodeAudioData: false,
  };
}
