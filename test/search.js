// Nyalábkeresés: két mentőpont között létezik-e sérülés nélküli út?
import { Sim } from '../src/sim.js';
import { pathR } from '../src/level.js';

function clone(s) {
  const c = Object.assign(Object.create(Sim.prototype), s);
  c.platforms = s.platforms.map(q => ({ ...q })); c.enemies = s.enemies.map(e => ({ ...e }));
  c.p = { ...s.p, plat: s.p.plat && c.platforms[s.p.plat.id] }; c.events = [];
  return c;
}
const score = s => s.p.theta * 6 + (s.p.plat ? s.p.y : s.p.y - 1.5);
const acts = [[1, 0], [0, 0], [1, 1], [0, 1], [-1, 0]];

/** k. mentőponttól a következőig (az utolsótól a csillagig). */
export function searchSegment(k, phase = 0) {
  const s0 = new Sim(), from = s0.checkpoints[k], to = s0.checkpoints[k + 1];
  s0.cp = from; s0.candies = []; s0.cookies = []; s0.checkpoints = [];
  s0.p.dead = 0.01 + phase; s0.p.mode = 'tree';
  while (s0.p.dead > 0 || !s0.p.plat) s0.step({ x: 0, y: 0 }, 1 / 120);
  s0.p.inv = 0;
  const t0 = s0.time;
  let beam = [s0];
  for (let step = 0; step < 220 && beam.length; step++) {
    const next = new Map();
    for (const s of beam) for (const [x, j] of acts) {
      if (j && !s.p.grounded) continue;
      const c = clone(s);
      for (let i = 0; i < 9 && !c.won; i++) c.step({ x, y: x === 1 ? 1 : 0, jump: j && i === 0, jumpHeld: true }, 1 / 60);
      if (c.won || (to && c.p.plat && c.p.theta > to.theta && Math.abs(c.p.y - to.y) < 0.5)) return { ok: true, t: c.time - t0 };
      if (c.hearts < 3 || c.p.mode === 'ground') continue;
      const key = [c.p.mode, Math.round(c.p.theta * pathR(c.p.y) * 2), Math.round(c.p.y * 2)].join();
      if (!next.has(key)) next.set(key, c);
    }
    beam = [...next.values()].sort((a, b) => score(b) - score(a)).slice(0, 120);
  }
  return { ok: false, y: beam[0]?.p.y, plat: beam[0]?.p.plat?.id, mode: beam[0]?.p.mode };
}
