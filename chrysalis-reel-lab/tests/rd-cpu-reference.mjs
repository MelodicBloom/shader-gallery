import { runCpu, seedCpu, rmse, clampDt } from "../systems/gray-scott.js";

const n = 128;
const seeded = seedCpu(n, 1);
if (Math.abs(seeded.u[0] + seeded.v[0] - 1) > 1e-9) {
  throw new Error("seed u+v should start near 1");
}

const a = runCpu(n, 220, { seed: 1 });
const b = runCpu(n, 220, { seed: 1 });
const self = rmse(a.v, b.v);
if (self !== 0) throw new Error(`CPU solver is not deterministic: ${self}`);

let finite = true;
for (const x of a.v) if (!Number.isFinite(x)) finite = false;
if (!finite) throw new Error("CPU RD produced non-finite values");

if (clampDt(1.8) !== 1.1) throw new Error("dt clamp failed");
if (clampDt(1.45) !== 1.1) throw new Error("dt 1.45 must clamp below instability");

const mean = a.v.reduce((s, x) => s + x, 0) / a.v.length;
if (mean < 0.05 || mean > 0.4) throw new Error(`unexpected coral v_mean ${mean}`);

console.log(JSON.stringify({ ok: true, n, steps: 220, vMean: mean, vMax: Math.max(...a.v) }, null, 2));
