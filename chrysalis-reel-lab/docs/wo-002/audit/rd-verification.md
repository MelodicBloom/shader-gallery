# Phase 1(d) — Reaction-Diffusion Mathematical Verification

**Epistemic status:** `observed` (source code in `origin/main:chrysalis-reel-lab/shader-stack.html`), `measured` (CPU Python/NumPy reference solver in `audit/rd_reference.py` and `audit/rd_results.json`), `tested` (constant steady state, precision comparison, stability sweep, regime sweep).

## 1. Where Reaction-Diffusion Exists (and Where It Vanished)

- **Present in `origin/main` (`c77a24d`):** `chrysalis-reel-lab/shader-stack.html` (lines 34–36, 58, 66, 68, 100–101, 190–196, 250–268, 281–293, 333–347) and documented in `chrysalis-reel-lab/PHYSICS.md` (lines 111–113).
- **ABSENT in Production (`dpl_E22H1pAGYrCU6ZTMkRPgaNu2rKeH`), PR #66 (`e3a5e49`), and PR #67 (`6116d7c`):** When `shader-stack.html` was rewritten to v2 (856 lines), the `react` layer, `RDTEX` uniform, `rdFs` pass, ping-pong `rdFbo`/`rdTex`, and `Turing Coral` preset were **silently dropped**. No other scene in the repository implements reaction-diffusion.

## 2. Exact Discretization Audited (`origin/main` L250–268, L281–293, L333–347)

Governing Gray–Scott PDEs:
```text
∂u/∂t = Du ∇²u - u v² + F(1 - u)
∂v/∂t = Dv ∇²v + u v² - (F + k)v
```

| Audit Dimension (Section 9) | Observed Implementation (`origin/main`) | Assessment |
|---|---|---|
| **State texture format** | `RGBA16F` (`HALF_FLOAT`) if `EXT_color_buffer_float` exists; else `RGBA8` (`UNSIGNED_BYTE`) (L284–286) | **Defect:** Does not check `EXT_color_buffer_half_float`; falls back to `RGBA8` on many mobile/iOS GPUs, causing severe quantization divergence. |
| **Resolution** | Fixed `RD = 320` (`320×320`) regardless of viewport aspect ratio (L293) | **Defect:** Stretches non-isotropically on 9:16 portrait phones (1:2.16 aspect distortion). |
| **Initialization / seed** | Value noise at freqs 14 & 34: `v = smoothstep(0.58, 0.78, n) * 0.55`, `u = 1 - v` (L256–258) | Deterministic for fixed shader, but `SEED` is not user-resettable and has no seed uniform. |
| **Laplacian stencil** | Karl Sims 9-point isotropic stencil: center `-1.0`, axial `+0.2` (×4), diagonal `+0.05` (×4); sum = `0.0` (L260–264) | Canonical Karl Sims 9-point stencil. |
| **Boundary conditions** | `gl.REPEAT` on both S and T (L282) — periodic toroidal boundaries | Canonical for seamless tiling; should also offer `CLAMP_TO_EDGE` (Neumann zero-flux) option. |
| **Parameters** | Hardcoded `Du = 0.85`, `Dv = 0.42`, `F = 0.0545`, `k = 0.062` ("coral" regime) (L265–267) | **Deviation:** Canonical Karl Sims uses `Du=1.0, Dv=0.5`; `0.85/0.42` preserves the ~2:1 ratio with slightly slower diffusion. Not exposed as parameters. |
| **Integration & timestep** | Explicit Forward Euler, implicit `dt = 1.0` (L268), clamped to `[0, 1]` | Stable at `dt = 1.0`; no NaN/Inf guard beyond `clamp`. |
| **Iterations per frame** | `!rdSeeded ? 220 : (val('react') > 0.001 ? 12 : 2)` (L335) | **Defect:** 220-step cold-start stall on frame 1 even when `react == 0`; burns 2 GPU passes every frame forever even when bypassed. |
| **Ping-pong correctness** | Reads `rdTex[1-rdCur]`, writes `rdFbo[rdCur]`, flips `rdCur = 1-rdCur` (L336–342). Main pass binds `rdTex[rdCur]` (L347). | **No read/write feedback hazard.** Minor off-by-one: main pass samples `rdTex[rdCur]` (1 iteration stale) instead of `rdTex[1-rdCur]`. |
| **Visualization coupling** | Separated from simulation state; composite pass computes `v = rd.g + (1 - rd.r)*0.6` and palette-maps it (L191–196). | Good architectural separation; note that `v` display blends `1 - u` with `v` (artistic visualization mapping, not raw `v`). |

## 3. CPU Reference Verification Results (`audit/rd_reference.py`)

All tests executed on CPU with Python/NumPy (`N = 128`, exact `origin/main` seed, 9-point stencil, periodic `np.roll`, `Du=0.85, Dv=0.42, F=0.0545, k=0.062`):

### Test 1 — Constant Steady State (`u = 1, v = 0`, 100 steps)
- `max_u_err = 0.0`, `max_v_err = 0.0` → **PASS**

### Test 2 — Precision Comparison (`float64` vs `float16` vs `uint8` fallback)

| Steps | Precision | `v_mean` | `v_std` | `v_max` | RMSE(`v`) vs `f64` | Verdict |
|---:|---|---:|---:|---:|---:|---|
| 220 | `f64` | 0.17135 | 0.13995 | 0.44839 | 0.00000 | Reference |
| 220 | `f16` (`RGBA16F`) | 0.17100 | 0.13996 | 0.44604 | **0.00169** | **PASS** (acceptable half-float drift) |
| 220 | `u8` (`RGBA8`) | 0.14883 | 0.14608 | 0.45490 | **0.07166** | **FAIL** (42× worse error than `f16`) |
| 1000 | `f64` | 0.20372 | 0.12734 | 0.42645 | 0.00000 | Reference |
| 1000 | `f16` (`RGBA16F`) | 0.20340 | 0.12735 | 0.42578 | **0.00771** | **PASS** |
| 1000 | `u8` (`RGBA8`) | 0.15324 | 0.14617 | 0.45882 | **0.16417** | **FAIL** (quantization stalling; 21× worse than `f16`) |

### Test 3 — Von Neumann Stability Sweep (`dt`, 300 steps, `f64`)

For the 9-point Karl Sims Laplacian, the Nyquist checkerboard eigenvalue is `λ(π,π) = -1 - 4(0.2) + 4(0.05) = -1.6`. Linear diffusion stability requires `dt < 2 / (1.6 × Du) = 1.4706`.

| `dt` | `u_min..u_max` | `v_mean` | Checkerboard Energy | Status |
|---:|---|---:|---:|---|
| 0.50 | 0.283..0.999 | 0.1630 | 0.00712 | Stable |
| **1.00** (`origin/main`) | 0.282..0.995 | 0.1795 | 0.00797 | **Stable** (safe margin) |
| 1.25 | 0.285..0.991 | 0.1855 | 0.00821 | Stable (near edge) |
| **1.45** | 0.000..1.000 | 0.8230 | **0.60753** | **UNSTABLE** (75× checkerboard blow-up; nonlinear term destabilizes below linear 1.47) |
| 1.55 | 0.000..1.000 | 0.7461 | 0.63097 | **UNSTABLE** |
| 1.80 | 0.000..1.000 | 7.6e-22 | 0.00000 | **COLLAPSED** (extinction after oscillation) |

### Test 4 — Regime Sweep (`Du=0.85, Dv=0.42, dt=1.0`, 800 steps)
- `coral_origin_main` (`F=0.0545, k=0.062`): rich sustained pattern (`v_mean=0.202, v_std=0.128`).
- `mitosis` (`F=0.0367, k=0.0649`): sparse dividing cells (`v_mean=0.054, v_std=0.102`).
- `spots` (`F=0.030, k=0.062`): Turing spots (`v_mean=0.086, v_std=0.110`).
- `waves_stripes` (`F=0.014, k=0.045`): extinguishes under this dense noise seed (`v_max=1.5e-16`); requires localized impulse seed.
- `extinction_high_k` (`F=0.020, k=0.070`): expected extinction (`v_max=2.9e-31`).

## 4. Verdict & Required Remediation

1. **Verdict:** The `origin/main` Gray–Scott solver was mathematically genuine (true Karl Sims 9-point Gray–Scott, stable at `dt=1.0` in `RGBA16F`), **but** it was silently lost in Production and suffered from 6 engineering defects (broken `RGBA8` fallback, missing `EXT_color_buffer_half_float` check, frame-1 220-step stall, always-on 2 steps/frame when bypassed, 1-step stale readback, non-aspect-aware `320×320` grid, hardcoded params).
2. **Remediation (Phase 4 — Shader Stack):** Restore Gray–Scott as a first-class Simulation Layer module using `RGBA16F` (checking both `EXT_color_buffer_float` and `EXT_color_buffer_half_float`, with explicit CPU-tile or packed-16-bit fallback if neither exists — never raw 8-bit!), clamp `dt <= 1.1`, expose `F`, `k`, `Du`, `Dv`, `dt`, `stepsPerFrame`, `seed`, `pause`, `singleStep`, `brushInject`, run 0 steps when bypassed, and match viewport aspect ratio.
