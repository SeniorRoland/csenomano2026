import test from 'node:test';
import assert from 'node:assert/strict';
import { Gait, grip, GRIP } from '../src/gait.js';

/** Végigfuttat egy sebességprofilt, és méri, mennyit mozdul a talajon egy letett láb. */
function walk(vel, secs, fps = 60) {
  const g = new Gait(); g.reset(1.2); let x = 0, v = 0, slip = 0, reach = 0, steps = 0, prev = [null, null], yaw = 1.2;
  for (let i = 0; i < secs * fps; i++) {
    const dt = 1 / fps, want = vel(i / fps); v += Math.max(-34 * dt, Math.min(34 * dt, want - v)); x += v * dt;
    yaw += ((want < 0 ? -1.2 : 1.2) - yaw) * Math.min(1, dt * 14);
    g.step(v * dt, 0, dt, yaw); steps += g.landed;
    g.feet.forEach((f, k) => { const w = f.planted ? [x + f.x, f.z] : null; if (w && prev[k]) slip = Math.max(slip, Math.hypot(w[0] - prev[k][0], w[1] - prev[k][1])); prev[k] = w; reach = Math.max(reach, Math.hypot(f.x, f.z)); });
  }
  return { slip, reach, steps, g };
}
const cases = { 'lopakodás': () => 1.9, 'futás': () => 5, 'gyorsítás': t => t * 2.5, 'irányváltás': t => Math.floor(t / 0.7) % 2 ? -5 : 5, 'megállás': t => t % 1.2 < 0.6 ? 5 : 0 };
for (const [name, vel] of Object.entries(cases)) for (const fps of [40, 60, 165]) test(`nem csúszik a letett láb: ${name}, ${fps} kép/mp`, () => {
  const r = walk(vel, 3, fps); assert.ok(r.slip < 1e-9, `csúszás ${r.slip}`); assert.ok(r.reach < 0.62, `túl messze nyúlik: ${r.reach}`); assert.ok(r.steps >= 6, `lépések: ${r.steps}`);
});
test('a két láb felváltva lép', () => { const { g } = walk(() => 1.9, 2); let both = 0; for (let i = 0; i < 120; i++) { g.step(1.9 / 60, 0, 1 / 60, 1.2); if (!g.feet[0].planted && !g.feet[1].planted) both++; } assert.equal(both, 0); });
test('megállás után a lábak a test alá kerülnek', () => { const { g } = walk(t => t < 1 ? 5 : 0, 2.5); for (const f of g.feet) { assert.ok(f.planted); assert.ok(Math.hypot(f.x, f.z) < 0.17); } });
test('mászáskor a fogás a kötélhez rögzül', () => { for (let p = 0.02; p < 0.45; p += 0.05) assert.ok(Math.abs((grip(p).s - grip(p + 0.02).s) - 0.02 * 4 * GRIP) < 1e-9); });
