import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, Stepper } from '../src/sim.js';

/** Futás közben, sokféle pillanatban nyomott ugrás: hányszor marad el? */
function missed(fps, run) {
  let miss = 0; const N = 200;
  for (let k = 0; k < N; k++) {
    const s = new Sim(); s.noEnemies = true; const b = s.platforms[4]; // széles ág
    Object.assign(s.p, { mode: 'tree', theta: b.theta - 0.3, y: b.y, highY: b.y, plat: b, grounded: true });
    const go = run(s), press = 8 + (k % 23); let jumped = false;
    for (let i = 0; i < press + 20; i++) { go({ x: 1, y: 0, jump: i === press, jumpHeld: i >= press }, 1 / fps + (k % 7) * 1e-5); if (s.events.some(e => e.type === 'jump')) jumped = true; }
    if (!jumped) miss++;
  }
  return miss;
}
const old = s => { let acc = 0; return (inp, dt) => { acc += dt; while (acc >= 1 / 120) { s.step(inp, 1 / 120); inp.jump = false; acc -= 1 / 120; } }; };
const now = s => { const st = new Stepper(); return (inp, dt) => st.run(s, inp, dt); };
test('a régi beolvasás 165 Hz-en elveszít ugrásokat (a hiba igazolása)', () => { const m = missed(165, old); console.log('régi: elmaradt', m, '/ 200'); assert.ok(m > 0); });
for (const fps of [30, 60, 120, 144, 165, 240]) test(`futás közben minden ugrás megtörténik, ${fps} Hz`, () => assert.equal(missed(fps, now), 0));
