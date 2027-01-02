# Phase 1(e) — Forensic Trace of the 8-Second Audio Restriction

**Epistemic status:** `observed` (exact line numbers in Production `dpl_E22H1pAGYrCU6ZTMkRPgaNu2rKeH`).

## 1. Exact Root Cause

The 8-second audio restriction lives in **`chrysalis-reel-lab/tunnel.html`** (with a secondary 8-second video capture default in `chrysalis-reel-lab/recursive-geometry.html`):

### Primary Culprit — `chrysalis-reel-lab/tunnel.html`
- **L472:** `let aspectIdx=0, durIdx=0, is4K=false, loopLocked=true;`
- **L473:** `const DURATIONS=[8,15,30];`
- **L490:** `<button id="durBtn" title="Duration">8s</button>`
- **L505–506:** `$('durBtn').onclick=()=>{durIdx=(durIdx+1)%3;$('durBtn').textContent=DURATIONS[durIdx]+'s'; applyLiveLoopQuantization();};`
- **L509–511:** `$('loopBtn').onclick=()=>{loopLocked=!loopLocked; ... if(loopLocked)applyLiveLoopQuantization();};` *(Note: unlocking `loopBtn` after a track is already loaded does NOT update `loopState.duration`!)*
- **L779–784 (`loadTrack`):**
  ```js
  decodedBuffer = await AU.ctx.decodeAudioData(await file.arrayBuffer());
  AU.isMic = false;
  const target = loopLocked ? DURATIONS[durIdx] : 0;
  const len = (target > 0 && target < decodedBuffer.duration) ? target : decodedBuffer.duration;
  startLoop(0, len);
  ```
- **L790–811 (`startLoop`):** Plays `decodedBuffer` via `ctx.createBufferSource()` and hard-loops at `loopLen = Math.min(len || maxDur, maxDur)` with a JS `setTimeout` re-scheduler.

### Why This Fails for Long-Form Audio (Two Compounding Bugs)
1. **Default 8-Second Truncation:** Because `loopLocked` defaults to `true` and `durIdx` defaults to `0` (`DURATIONS[0] = 8`), **every uploaded audio file is truncated to an 8-second loop by default**, coupling playback length to the reel-export duration selector (`8s / 15s / 30s`).
2. **Unbounded In-Memory PCM Decode (`decodeAudioData`):** `await AU.ctx.decodeAudioData(await file.arrayBuffer())` decompresses the **entire** audio file into Float32 PCM in RAM before playback can even start:
   - 5-minute stereo 48 kHz track → `300 × 48,000 × 2 × 4` ≈ **115 MB** raw PCM (+ compressed `ArrayBuffer` during decode).
   - 60-minute stereo 48 kHz set → `3600 × 48,000 × 2 × 4` ≈ **1.38 GB** raw PCM → **instant tab crash / OOM on iOS Safari and mobile Chrome**.

### Secondary 8-Second Hardcode — `chrysalis-reel-lab/recursive-geometry.html`
- **L476:** `<button class="btn" id="exvid">⏺ Video 8s WebM</button>`
- **L563:** `if(st)st.textContent='Recording… 8s';` (hardcoded 8-second recording timer, not audio playback).

## 2. How Other Scenes Handle Audio Files (Comparison)

| File | Method | Truncates at 8s? | Long-Form Safe? | Observed Defects |
|---|---|---:|---:|---|
| `tunnel.html` (L779–824) | `decodeAudioData` + `AudioBufferSourceNode` | **YES (default 8s)** | **NO (OOM)** | Couples playback duration to export `DURATIONS=[8,15,30]`; decodes whole file to RAM; unlocking `∞` doesn't resize active track. |
| `controls.js` (L61) | `new Audio(URL.createObjectURL(f))` + `createMediaElementSource` | No | Partially | No play/pause/seek/scrub/duration UI; never calls `URL.revokeObjectURL`; leaks previous `Audio` element on track swap. |
| `shader-stack.html` (L752–760) | `new Audio(URL.createObjectURL(f))` + `createMediaElementSource` | No | Partially | No transport controls (no pause, seek, loop-region, duration); leaks object URL & element on replacement; separate `AudioContext` from `Tone.js`. |
| `observatory.html` (L745–755) | `HTMLAudioElement` + `createMediaElementSource` | No | Partially | Best existing pattern (uses `observatory-core.js` envelope follower), but still lacks full scrub/loop-region/cleanup contract. |

## 3. Fix Options (Evaluated)

- **Option A (Recommended — Shared MediaElement Transport in System 02 Audio Intelligence):**
  - Decouple **playback transport** from **reel export duration** (`8s/15s/30s` only applies to export/loop-quantize capture, never to track playback).
  - Stream uploaded files via `HTMLAudioElement` + `URL.createObjectURL(file)` → `MediaElementAudioSourceNode` → `AnalyserNode` (and optional biquad split) → `GainNode` → `destination`.
  - Revoke prior object URLs and disconnect nodes on track replacement or scene unmount.
  - Memory footprint stays **O(1)** (~few MB streaming buffer) even for >1-hour audio files; playback starts in <200 ms with native `currentTime` seeking and custom `[loopStart, loopEnd]` region support.
  - Retain `OfflineAudioContext` + `decodeAudioData` **only** as an opt-in path for deterministic offline MP4 export of short bounded segments (e.g. <= 60s), with explicit memory guard.
- **Option B (Rejected):** Keep `decodeAudioData` and just set `loopLocked = false`. *Rejected* because it leaves the 1.38 GB/hr RAM crash intact on mobile and desktop browsers.
