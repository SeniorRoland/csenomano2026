import test from 'node:test';
import assert from 'node:assert/strict';
import { stickInput } from '../src/touch.js';
const R = 52;
test('pihenő vagy alig mozduló ujj nem mozgat', () => { for (const t of [true, false]) assert.deepEqual(Object.values(stickInput(6, -5, R, t)).map(v => v + 0), [0, 0]); });
test('teljes húzás teljes sebesség, fel a pozitív irány', () => { assert.equal(stickInput(R, 0, R, true).x, 1); assert.equal(stickInput(-R, 0, R, true).x, -1); assert.equal(stickInput(0, -R, R, true).y, 1); assert.equal(stickInput(0, R, R, true).y, -1); });
test('a fán a kissé ferde oldalhúzás nem kapaszkodik fel véletlenül a kötélre', () => { const s = stickInput(48, -20, R, true); assert.ok(s.x > .9); assert.equal(s.y, 0); });
test('a fán a kissé ferde felhúzás nem sodor oldalra', () => { const s = stickInput(18, -48, R, true); assert.equal(s.x, 0); assert.ok(s.y > .9); });
test('a padlón minden irány egyforma gyors', () => { for (let a = 0; a < 6.28; a += .3) { const s = stickInput(Math.cos(a) * R, Math.sin(a) * R, R, false); assert.ok(Math.abs(Math.hypot(s.x, s.y) - 1) < 1e-9); } });
