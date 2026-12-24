import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim.js';
import { searchSegment } from './search.js';

for (let k = 5; k < Math.min(99, new Sim().checkpoints.length); k++) for (const phase of [0, 1.1]) {
  test(`sérülés nélkül teljesíthető: ${k}. mentőponttól, ${phase} s eltolással`, () => {
    const r = searchSegment(k, phase);
    console.log(k, phase, JSON.stringify(r));
    assert.ok(r.ok);
  });
}
