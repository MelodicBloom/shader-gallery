import numpy as np, json, time

def hash21(px, py):
  return np.mod(np.sin(px * 127.1 + py * 311.7) * 43758.5453, 1.0)

def value_noise(x, y):
  ix, iy = np.floor(x), np.floor(y)
  fx, fy = x - ix, y - iy
  fx = fx * fx * (3.0 - 2.0 * fx)
  fy = fy * fy * (3.0 - 2.0 * fy)
  a = hash21(ix, iy)
  b = hash21(ix + 1, iy)
  c = hash21(ix, iy + 1)
  d = hash21(ix + 1, iy + 1)
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy

def smoothstep(e0, e1, x):
  t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
  return t * t * (3.0 - 2.0 * t)

def seed_origin_main(N=128):
  # Match shader-stack.html L256-258
  uv = (np.arange(N) + 0.5) / N
  X, Y = np.meshgrid(uv, uv)
  n = value_noise(X * 14.0, Y * 14.0) * 0.65 + value_noise(X * 34.0 + 7.0, Y * 34.0 + 7.0) * 0.35
  v = smoothstep(0.58, 0.78, n) * 0.55
  u = 1.0 - v
  return u, v

def laplacian_9pt(A):
  return (
    -A
    + 0.2 * (np.roll(A, 1, 0) + np.roll(A, -1, 0) + np.roll(A, 1, 1) + np.roll(A, -1, 1))
    + 0.05 * (np.roll(np.roll(A, 1, 0), 1, 1) + np.roll(np.roll(A, 1, 0), -1, 1)
            + np.roll(np.roll(A, -1, 0), 1, 1) + np.roll(np.roll(A, -1, 0), -1, 1))
  )

def run_gs(u, v, Du=0.85, Dv=0.42, F=0.0545, k=0.062, dt=1.0, steps=500, quant="f64"):
  u = u.astype(np.float64).copy()
  v = v.astype(np.float64).copy()
  if quant == "f16":
    u, v = u.astype(np.float16).astype(np.float64), v.astype(np.float16).astype(np.float64)
  elif quant == "u8":
    u, v = np.round(u * 255.0) / 255.0, np.round(v * 255.0) / 255.0
  t0 = time.perf_counter()
  for _ in range(steps):
    lu = laplacian_9pt(u)
    lv = laplacian_9pt(v)
    uvv = u * v * v
    du = Du * lu - uvv + F * (1.0 - u)
    dv = Dv * lv + uvv - (F + k) * v
    u = np.clip(u + dt * du, 0.0, 1.0)
    v = np.clip(v + dt * dv, 0.0, 1.0)
    if quant == "f16":
      u = u.astype(np.float16).astype(np.float64)
      v = v.astype(np.float16).astype(np.float64)
    elif quant == "u8":
      u = np.round(u * 255.0) / 255.0
      v = np.round(v * 255.0) / 255.0
  ms = (time.perf_counter() - t0) * 1000
  return u, v, {
    "quant": quant, "steps": steps, "dt": dt, "Du": Du, "Dv": Dv, "F": F, "k": k,
    "u_min": float(u.min()), "u_max": float(u.max()), "u_mean": float(u.mean()), "u_std": float(u.std()),
    "v_min": float(v.min()), "v_max": float(v.max()), "v_mean": float(v.mean()), "v_std": float(v.std()),
    "finite": bool(np.all(np.isfinite(u)) and np.all(np.isfinite(v))),
    "cpu_ms": round(ms, 2)
  }

results = {}
# 1. Constant steady-state test: u=1, v=0 should remain u=1, v=0
u0 = np.ones((64, 64)); v0 = np.zeros((64, 64))
u1, v1, st_const = run_gs(u0, v0, steps=100)
results["constant_steady_state"] = {
  "max_u_err": float(np.max(np.abs(u1 - 1.0))),
  "max_v_err": float(np.max(np.abs(v1 - 0.0))),
  "passed": bool(np.max(np.abs(u1 - 1.0)) < 1e-12 and np.max(np.abs(v1)) < 1e-12)
}

# 2. Seeded run at N=128 comparing f64, f16, u8 at 220 steps (initial seed burst) and 1000 steps
su, sv = seed_origin_main(128)
results["seed_stats"] = {"v_mean": float(sv.mean()), "v_max": float(sv.max()), "v_nonzero_frac": float((sv > 0.01).mean())}

for steps in [220, 1000]:
  uf64, vf64, m64 = run_gs(su, sv, steps=steps, quant="f64")
  uf16, vf16, m16 = run_gs(su, sv, steps=steps, quant="f16")
  uu8,  vu8,  mu8 = run_gs(su, sv, steps=steps, quant="u8")
  m16["rmse_vs_f64_v"] = float(np.sqrt(np.mean((vf16 - vf64)**2)))
  mu8["rmse_vs_f64_v"] = float(np.sqrt(np.mean((vu8 - vf64)**2)))
  results[f"precision_{steps}steps"] = {"f64": m64, "f16": m16, "u8": mu8}

# 3. Stability sweep on dt (Du=0.85, Dv=0.42, 9pt Laplacian max eigenvalue = -1.6 -> stability limit dt < 2/(1.6*0.85) = 1.4706)
sweep = []
for dt in [0.5, 1.0, 1.25, 1.45, 1.55, 1.8]:
  _, vv, m = run_gs(su, sv, dt=dt, steps=300, quant="f64")
  # Check checkerboard energy (high-freq alternating sign)
  cb = np.abs(vv[:-1,:-1] - vv[1:,:-1] - vv[:-1,1:] + vv[1:,1:]).mean()
  m["checkerboard_energy"] = round(float(cb), 5)
  sweep.append(m)
results["dt_stability_sweep"] = sweep

# 4. Canonical regime sweep (F, k) at Du=0.85, Dv=0.42, dt=1.0, 800 steps
regimes = [
  ("coral_origin_main", 0.0545, 0.062),
  ("mitosis", 0.0367, 0.0649),
  ("spots", 0.030, 0.062),
  ("waves_stripes", 0.014, 0.045),
  ("extinction_high_k", 0.020, 0.070),
]
reg_out = []
for name, F, k in regimes:
  _, _, m = run_gs(su, sv, F=F, k=k, dt=1.0, steps=800, quant="f64")
  m["regime"] = name
  reg_out.append(m)
results["regime_sweep"] = reg_out

with open("/tmp/wo002_rd_results.json", "w") as f:
  json.dump(results, f, indent=2)

print(json.dumps(results, indent=2))
