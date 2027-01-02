# Shared System 02 — Audio Intelligence & Modulation Graph

**Epistemic status:** `proposed` (directly resolving DEF-02: the 8-second truncation & `decodeAudioData` OOM in `tunnel.html`, and consolidating 4 separate FFT engines).

## 1. Purpose & Architectural Scope
Provides a single, long-form-safe audio transport, normalized spectral/temporal feature extractor, and inspectable modulation router:
`Audio Source → Feature Extractor → Envelope / Conditioning → Mapping → Parameter Target`

## 2. Audio Transport Contract (Long-Form Safe)
- **Supported Sources:** Local file picker + drag/drop (MP3, WAV, FLAC, OGG, M4A/AAC where browser-supported, with clear unsupported-format error), live microphone (`getUserMedia`), system/tab audio (`getDisplayMedia` where supported), and optional Tone.js interactive synth (separated on its own bus).
- **Streaming Transport (Mandatory Default):** Uses `HTMLAudioElement` + `URL.createObjectURL(file)` → `MediaElementAudioSourceNode` → `AnalyserNode` → `GainNode` → `AudioContext.destination`.
  - **Eliminates the 8-second restriction:** Playback duration is always the file's full native duration, completely decoupled from reel-export duration (`8s/15s/30s`).
  - **O(1) Memory:** Never calls `decodeAudioData` on whole long-form files. (`OfflineAudioContext` + bounded segment decode is restricted strictly to opt-in offline MP4 export `<=60s` with explicit memory guard.)
- **Transport Controls:** Play, Pause, Stop, Seek/Scrub bar, `currentTime / duration` readout, Loop toggle, Loop Region `[loopStart, loopEnd]`, Playback Rate (`0.25×–2.0×`), Volume/Mute, Track Replace, and Clear (which immediately calls `URL.revokeObjectURL` and disconnects nodes).

## 3. Feature Extractor Specification (`AudioFeatureFrame`)
- **FFT Configuration:** `fftSize = 1024` (`512` bins; ~21.3 ms window at 48 kHz; configurable to `512` on `low` tier), `smoothingTimeConstant = 0.0` on the Web Audio node (all smoothing performed explicitly in JS with frame-rate-independent exponential attack/release so behavior is identical at 30/60/120 Hz).
- **Normalized Outputs (all clamped `[0, 1]` except `bpmEstimate`):**
  1. `rms`: Time-domain root-mean-square amplitude, AGC-normalized with configurable floor.
  2. `peak`: Instantaneous absolute sample peak with fast attack (5 ms) / medium release (120 ms).
  3. `low` (20–250 Hz), `mid` (250–2500 Hz), `high` (2500–16000 Hz): Log-scaled band energies normalized by bin count and perceptual weighting.
  4. `spectralCentroid`: Energy-weighted mean frequency normalized to `[0, 1]` over Nyquist.
  5. `spectralFlux`: Half-wave rectified L1 frame-to-frame magnitude spectrum difference (primary onset driver).
  6. `spectralRolloff`: Frequency below which 85% of spectral energy resides, normalized to `[0, 1]`.
  7. `onset`: Adaptive-threshold trigger when `spectralFlux > movingMean(flux) * sensitivity`, shaped by attack/release envelope.
  8. `bpmEstimate` & `beatConfidence`: Autocorrelation on onset-strength buffer (60–180 BPM) + manual Tap-Tempo override (preserved from `tunnel.html`).

## 4. Modulation Graph Contract (`ModulationRoute`)
- Every route is inspectable, bypassable, color-coded, and serialized in the project JSON.
- Conditioning chain: `raw → threshold/gate → attack/release envelope → normalize(inMin,inMax) → curve(linear|easeIn|easeOut|sCurve|step) → invert → gain+bias → depth → target safeRange clamp`.
- **Channel Isolation Rule:** Audio modulation never writes to pointer/touch state; both sum cleanly into target parameters via declared routes.

## 5. Quality Tiers
- `low`: `fftSize = 512`, update at 30 Hz, spectral centroid/rolloff optional.
- `balanced`: `fftSize = 1024`, update at 60 Hz, all 8 core features active.
- `high` / `ultra`: `fftSize = 2048`, 60–120 Hz update, full onset autocorrelation.

## 6. Long-File Validation Plan, DoD & DoF
- **Tests:** Automated tests with short (10s), medium (5m), and long (>=60m) audio fixtures measuring: time-to-playable (`<500 ms`), seek latency (`<150 ms`), JS heap delta over 10 min playback (`<15 MB`, zero object-URL leaks across 10 track swaps), hidden-tab suspend/resume recovery, unsupported-file error recovery, and synthetic sine-sweep verification of `low/mid/high/centroid`.
- **Definition of Done:** Full-length playback verified for >=60m file without OOM; zero 8s truncation; modulation routes serialize/deserialize cleanly; all tests pass.
- **Definition of Failure:** Calling `decodeAudioData` on arbitrary user uploads for live playback, unnormalized raw FFT bins driving parameters, or leaked `AudioContext`/`ObjectURL` on track replace.
