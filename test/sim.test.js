import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, K } from '../src/sim.js';
import { pathR } from '../src/level.js';

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/** Egyszerű robot: megy előre, a peremen ugrik, a ledsoron mászik; az ellenfeleket figyeli. */
export function playthrough(noEnemies, limit = 400) {
  const s = new Sim({ start: { x: Math.sin(0.5) * 9, z: Math.cos(0.5) * 9 } });
  s.noEnemies = noEnemies;
  let target = 0, held = false; const stat = { hurt: 0, fall: 0, out: 0, at: [] };
  while (!s.won && s.time < limit) {
    const p = s.p, i = { x: 0, y: 0, jump: false, jumpHeld: held };
    if (p.mode !== 'tree') { i.y = 1; }
    else {
      const rope = s.ropes.find(q => q.y0 > p.y && q.y0 < p.y + 0.9 && Math.abs(wrap(q.th0 - p.theta)) * pathR(p.y) < 6);
      const next = p.plat ? s.platforms[p.plat.id + 1] : s.platforms[target];
      if (p.plat) target = p.plat.id + 1;
      if (rope && p.plat) { const d = wrap(rope.th0 - p.theta) * pathR(p.y); i.x = Math.abs(d) < 0.15 ? 0 : Math.sign(d); if (Math.abs(d) < 0.7) i.y = 1; }
      else if (next) {
        const d = wrap(next.theta - p.theta) * pathR(next.y);
        if (p.plat) {
          const e = wrap(p.plat.theta - p.theta) * pathR(p.y) + p.plat.w / 2; // távolság a peremig
          const gap = d - next.w / 2;
          i.x = 1;
          if (e < 0.35) { if (gap < 2.4 && next.active) i.jump = true; else i.x = 0; }
        } else i.x = Math.abs(d) < 0.25 ? 0 : Math.sign(d);
      }
    }
    if (i.jump) held = true; else if (p.grounded) held = false;
    i.jumpHeld = held;
    s.step(i, 1 / 120);
    for (const e of s.events) if (e.type in stat) { stat[e.type]++; stat.at.push(`${e.type}@y${p.y.toFixed(1)} plat${target}`); }
    s.events.length = 0;
  }
  return { s, stat };
}

test('a pálya végigjárható, minden ugrás teljesíthető', () => {
  const { s, stat } = playthrough(true);
  console.log('ellenfelek nélkül:', s.won, s.time.toFixed(1) + 's', 'cukor', s.candy, '/', s.candies.length, stat);
  assert.ok(s.won); assert.equal(stat.fall, 0);
});
test('a spirál körei között elég hely marad', () => {
  const { platforms: P } = new Sim();
  for (const a of P) for (const b of P) if (b.id > a.id + 1) {
    const d = Math.abs(wrap(b.theta - a.theta)) * pathR(a.y);
    if (d < (a.w + b.w) / 2) assert.ok(b.y - a.y > 2, `${a.id}(${a.y.toFixed(1)}) és ${b.id}(${b.y.toFixed(1)}) túl közel`);
  }
});
test('zuhanás életbe kerül és mentőpontra visz', () => {
  const s = new Sim(); s.cp = s.checkpoints[1];
  Object.assign(s.p, { mode: 'tree', theta: s.cp.theta + 0.9, y: s.cp.y + 1, highY: s.cp.y + 6.5 });
  for (let i = 0; i < 300; i++) s.step({ x: 0, y: 0 }, 1 / 120);
  assert.equal(s.hearts, K.maxHearts - 1);
  assert.ok(Math.abs(s.p.y - s.cp.y) < 0.4);
});
