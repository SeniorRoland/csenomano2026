// Játékszabályok és fizika, megjelenítés nélkül (tesztelhető).
import { buildLevel, pathR } from './level.js';

export const K = { speed: 5, accel: 34, jump: 9.4, gravity: 24, climb: 3.6, maxHearts: 3 };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const approach = (v, t, d) => v < t ? Math.min(t, v + d) : Math.max(t, v - d);

/** Képkockák → egyenletes 120 Hz-es lépések. Az ugrás gombnyomása megmarad, amíg egy lépés fel nem dolgozza. */
export class Stepper {
  constructor() { this.acc = 0; this.jump = false; }
  run(sim, input, dt) {
    this.acc += dt; this.jump ||= input.jump;
    while (this.acc >= 1 / 120 && !sim.won) { sim.step({ ...input, jump: this.jump }, 1 / 120); this.jump = false; this.acc -= 1 / 120; }
  }
}

export class Sim {
  constructor({ colliders = [], start = { x: 0, z: 15 } } = {}) {
    Object.assign(this, buildLevel());
    this.colliders = colliders;
    this.time = 0; this.playTime = 0; this.alarm = 0;
    this.hearts = K.maxHearts; this.candy = 0; this.falls = 0;
    this.events = []; this.won = false; this.cp = null; this.noEnemies = false; this.reached = -1; // legmagasabb elért platform: az utána jövő ledsor ekkor gyullad ki
    this.p = { mode: 'ground', x: start.x, z: start.z, y: 0, vx: 0, vz: 0, vy: 0, theta: 0, r: 15, face: 1, yaw: Math.PI,
      grounded: true, plat: null, rope: null, t: 0, coyote: 0, buffer: 0, ropeCd: 0, inv: 0, knock: 0, knockDir: 0, pop: 0, highY: 0, dead: 0, moving: 0 };
  }
  emit(type, data) { this.events.push({ type, ...data }); }
  dx(theta, y) { return wrap(theta - this.p.theta) * pathR(y); }

  step(input, dt) {
    if (this.won) return;
    const p = this.p;
    this.time += dt; this.playTime += dt;
    this.alarm = Math.max(0, this.alarm - dt);
    for (const k of ['inv', 'ropeCd', 'knock', 'pop', 'coyote', 'buffer']) p[k] = Math.max(0, p[k] - dt);
    if (input.jump) p.buffer = 0.15;
    this.updatePlatforms(dt);
    if (p.dead > 0) { p.dead -= dt; if (p.dead <= 0) this.respawn(); this.updateEnemies(dt); return; }
    if (p.mode === 'ground') this.stepGround(input, dt);
    else if (p.mode === 'rope') this.stepRope(input, dt);
    else this.stepTree(input, dt);
    if (this.won) return;
    this.updateEnemies(dt);
    this.pickups();
  }

  updatePlatforms(dt) {
    const p = this.p;
    for (const q of this.platforms) {
      const old = q.theta;
      if (q.move) q.theta = q.theta0 + Math.sin(this.time * 1.15 + q.id) * q.move / pathR(q.y);
      const load = p.plat === q ? -0.16 : 0;
      if (q.type === 'ball') { q.vOff += ((load - q.off) * 90 - q.vOff * 7) * dt; q.off += q.vOff * dt; }
      if (p.plat === q) p.theta += q.theta - old;
      if (q.kind === 'glass') {
        if (q.active && q.timer > 0) {
          q.timer -= dt;
          if (q.timer <= 0) { q.active = false; q.timer = 2.6; if (p.plat === q) { p.plat = null; p.grounded = false; } this.emit('shatter', { theta: q.theta, y: q.y - q.r }); }
        } else if (!q.active) { q.timer -= dt; if (q.timer <= 0) { q.active = true; q.timer = 0; } }
      }
    }
  }

  // --- padló: szabad mozgás ---
  stepGround(input, dt) {
    const p = this.p;
    const cam = input.camTheta ?? p.theta; // a kamera a fa felé néz
    const rx = Math.cos(cam), rz = -Math.sin(cam), fx = -Math.sin(cam), fz = -Math.cos(cam);
    let mx = rx * input.x + fx * input.y, mz = rz * input.x + fz * input.y;
    const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
    p.vx = approach(p.vx, mx * K.speed, K.accel * dt); p.vz = approach(p.vz, mz * K.speed, K.accel * dt);
    p.moving = Math.hypot(p.vx, p.vz) / K.speed;
    if (l > 0.1) p.yaw = Math.atan2(mx, mz);
    p.x += p.vx * dt; p.z += p.vz * dt;
    if (p.grounded) p.coyote = 0.15;
    this.tryJump();
    this.gravity(input, dt);
    p.y += p.vy * dt;
    let floor = 0;
    for (const c of this.colliders) {
      const s = Math.sin(c.yaw || 0), co = Math.cos(c.yaw || 0), dx = p.x - c.x, dz = p.z - c.z;
      let lx = dx * co - dz * s, lz = dx * s + dz * co;
      const hx = c.w / 2 + 0.3, hz = c.d / 2 + 0.3;
      if (Math.abs(lx) >= hx || Math.abs(lz) >= hz) continue;
      if (p.y >= c.h - 0.25 && p.vy <= 0.01) { floor = Math.max(floor, c.h); continue; }
      if (p.y >= c.h) continue;
      if (hx - Math.abs(lx) < hz - Math.abs(lz)) lx = Math.sign(lx || 1) * hx; else lz = Math.sign(lz || 1) * hz;
      p.x = c.x + lx * co + lz * s; p.z = c.z - lx * s + lz * co;
    }
    const wasAir = !p.grounded;
    if (p.y <= floor && p.vy <= 0) { p.y = floor; p.vy = 0; p.grounded = true; if (wasAir) this.emit('land'); } else p.grounded = false;
    p.x = Math.max(-28, Math.min(28, p.x)); p.z = Math.max(-23, Math.min(25, p.z));
    p.r = Math.hypot(p.x, p.z); p.theta = Math.atan2(p.x, p.z);
    const q = this.ropes[0];
    if (!p.ropeCd && Math.hypot(p.x - Math.sin(q.th0) * pathR(0), p.z - Math.cos(q.th0) * pathR(0)) < 1.15 && (input.y > 0 || !p.grounded) && p.y < 2.2) {
      this.attach(q, 0.1);
    }
  }

  tryJump() {
    const p = this.p;
    if (p.buffer > 0 && p.coyote > 0) { p.vy = K.jump; p.buffer = p.coyote = 0; p.grounded = false; p.plat = null; this.emit('jump'); }
  }
  gravity(input, dt) {
    const p = this.p;
    p.vy -= K.gravity * (p.vy > 0 && !input.jumpHeld && !p.pop && !p.knock ? 1.55 : 1) * dt;
    p.vy = Math.max(p.vy, -20);
  }

  // --- fa: mozgás a henger palástján ---
  stepTree(input, dt) {
    const p = this.p;
    let ix = p.pop > 0 ? p.knockDir : input.x;
    const target = p.knock > 0 ? p.knockDir * 4.5 : ix * K.speed;
    p.vx = approach(p.vx, target, K.accel * (p.grounded ? 1 : 0.75) * dt);
    if (Math.abs(ix) > 0.1 && !p.knock) p.face = Math.sign(ix);
    p.moving = Math.abs(p.vx) / K.speed;
    p.theta += p.vx * dt / pathR(p.y);
    if (p.grounded) p.coyote = 0.15;
    this.tryJump();
    const oldY = p.y;
    if (p.plat) {
      const q = p.plat;
      if (!q.active || Math.abs(this.dx(q.theta, q.y)) > q.w / 2 + 0.15) { p.plat = null; p.grounded = false; }
      else p.y = q.y + q.off;
    }
    if (!p.plat) {
      this.gravity(input, dt);
      p.y += p.vy * dt;
      if (p.vy <= 0) for (const q of this.platforms) {
        const top = q.y + q.off;
        if (q.active && oldY >= top - 0.12 && p.y <= top && Math.abs(this.dx(q.theta, q.y)) < q.w / 2 + 0.15) {
          p.y = top; p.plat = q; p.grounded = true; q.vOff = Math.max(-3, p.vy * 0.3); p.vy = 0; p.highY = top; this.reached = Math.max(this.reached, q.id);
          if (q.kind === 'glass' && !q.timer) { q.timer = 0.95; this.emit('crack'); }
          this.emit('land', { ball: q.type === 'ball' }); break;
        }
      }
    }
    if (!p.ropeCd && (!p.grounded || input.y > 0)) {
      for (const q of this.ropes) {
        if (q.after > this.reached) continue;
        const mid = pathR((q.y0 + q.y1) / 2), ax = wrap(p.theta - q.th0) * mid, ay = p.y + 0.6 - q.y0;
        const bx = (q.th1 - q.th0) * mid, by = q.y1 - q.y0;
        const t = Math.max(0, Math.min(1, (ax * bx + ay * by) / (bx * bx + by * by)));
        if (t < 0.97 && Math.hypot(ax - bx * t, ay - by * t) < (input.y > 0 ? 0.85 : 0.5)) { this.attach(q, t); break; }
      }
    }
    p.r = pathR(p.y);
    if (p.mode === 'tree' && (p.y < p.highY - 5 || p.y <= 0)) this.fall();
  }

  attach(q, t) {
    const p = this.p;
    Object.assign(p, { mode: 'rope', rope: q, t, vx: 0, vy: 0, plat: null, grounded: false, pop: 0, knock: 0 });
    p.theta = q.th0 + (q.th1 - q.th0) * t; this.emit('grab');
  }

  stepRope(input, dt) {
    const p = this.p, q = p.rope;
    const lean = q.ux / q.len;
    const mv = Math.max(-1, Math.min(1, input.y + input.x * (lean > 0.4 ? 1 : 0)));
    p.t += mv * K.climb * dt / q.len; p.moving = Math.abs(mv);
    if (p.t <= 0) {
      p.t = 0;
      if (q.id === 0 && mv < 0) {
        const r = pathR(0) + 1.3;
        Object.assign(p, { mode: 'ground', y: 0, x: Math.sin(q.th0) * r, z: Math.cos(q.th0) * r, grounded: true, ropeCd: 0.5 }); return;
      }
    }
    if (p.t >= 1) {
      if (q.final) { this.won = true; this.emit('win'); return; }
      p.y = q.y1 - 0.6; Object.assign(p, { mode: 'tree', vy: 7.2, vx: 1, pop: 0.26, knockDir: 1, face: 1, ropeCd: 0.6, highY: q.y1 }); this.emit('jump'); return;
    }
    p.theta = q.th0 + (q.th1 - q.th0) * p.t;
    p.y = Math.max(0, q.y0 + (q.y1 - q.y0) * p.t - 0.6); p.r = pathR(p.y);
    p.highY = p.y;
    if (p.buffer > 0) {
      p.buffer = 0;
      Object.assign(p, { mode: 'tree', vy: K.jump * 0.85, vx: input.x * K.speed, ropeCd: 0.45 }); this.emit('jump');
    }
  }

  // --- ellenfelek ---
  updateEnemies(dt) {
    const p = this.p, rate = this.alarm > 0 ? 1.6 : 1, live = p.mode !== 'ground' && p.dead <= 0 && !this.noEnemies;
    for (const e of this.enemies) {
      const d = this.dx(e.theta, e.y), dy = p.y - e.y; // d: az ellenfél a manóhoz képest
      if (e.type === 'ginger') {
        if (e.stun > 0) { e.stun -= dt; continue; }
        const off = wrap(e.theta - e.c) * pathR(e.y);
        if (off > e.range) e.dir = -1; else if (off < -e.range) e.dir = 1;
        e.theta += e.dir * 1.7 * rate * dt / pathR(e.y);
        if (live && Math.abs(d) < 0.72 && dy > -0.9 && dy < 1.15) {
          if (p.vy < -0.5 && dy > 0.45) { e.stun = 5; p.vy = 8.5; p.plat = null; p.grounded = false; this.emit('stomp', { theta: e.theta, y: e.y + 0.6 }); }
          else this.hurt(-Math.sign(d || 1));
        }
      } else if (e.type === 'cane') {
        e.angle += 1.75 * rate * dt;
        // a rúd a manó pályáját csak akkor keresztezi, amikor érintő irányba fordul
        const s = Math.sin(e.angle), c = Math.cos(e.angle), rel = -d;
        const along = Math.max(0, Math.min(e.len, rel * c));
        const dist = Math.hypot(rel - along * c, along * s);
        if (live && dist < 0.42 && dy < 0.2 && dy > -1.3) this.hurt(Math.sign(rel || 1));
      } else if (e.type === 'nut') {
        e.t += rate * dt;
        const T = { idle: 1.7, raise: 0.65, chop: 0.22, rest: 0.7 }, next = { idle: 'raise', raise: 'chop', chop: 'rest', rest: 'idle' };
        if (e.state === 'idle') e.dir = d > 0 ? -1 : 1;
        if (e.t > T[e.state]) { e.t = 0; e.state = next[e.state]; if (e.state === 'chop' && Math.abs(d) < 9 && Math.abs(dy) < 5) this.emit('chop'); }
        if (live && e.state === 'chop' && Math.abs(d) < 1.35 && dy > -1 && dy < 1.5) this.hurt(-Math.sign(d || 1));
      } else if (e.type === 'mace') {
        e.t += rate * dt;
        const a = Math.sin(e.t * e.w) * e.amp; e.a = a;
        e.x = Math.sin(a) * e.len; e.y = e.py - Math.cos(a) * e.len;
        const ddx = d + e.x, ddy = e.y - (p.y + 0.6);
        if (live && Math.hypot(ddx, ddy) < 0.95) this.hurt(-Math.sign(ddx || 1));
      } else if (e.type === 'bell') {
        e.ring = Math.max(0, e.ring - dt);
        if (live && !e.ring && Math.abs(d) < 0.6 && Math.abs(p.y + 0.9 - e.y) < 0.75) { e.ring = 6; this.alarm = 6; this.emit('bell'); }
      }
    }
  }

  hurt(dir) {
    const p = this.p;
    if (p.inv > 0 || p.dead > 0) return;
    this.hearts--; this.emit('hurt');
    Object.assign(p, { mode: 'tree', inv: 1.8, vy: 5, knock: 0.24, knockDir: dir, plat: null, grounded: false, rope: null, ropeCd: 0.4, coyote: 0 });
    if (this.hearts <= 0) this.die();
  }
  fall() { this.falls++; this.hearts--; this.emit('fall'); this.die(); }
  die() { this.p.dead = 0.9; if (this.hearts <= 0) this.emit('out'); }
  respawn() {
    const p = this.p, c = this.cp;
    if (this.hearts <= 0) this.hearts = K.maxHearts;
    Object.assign(p, { vx: 0, vy: 0, inv: 1.6, plat: null, rope: null, knock: 0, pop: 0, dead: 0, grounded: false, ropeCd: 0.3 });
    if (c) Object.assign(p, { mode: 'tree', theta: c.theta, y: c.y + 0.3, highY: c.y, r: pathR(c.y), face: 1 });
    else { const t = this.ropes[0].th0, r = 11; Object.assign(p, { mode: 'ground', y: 0, x: Math.sin(t) * r, z: Math.cos(t) * r }); }
    this.emit('respawn');
  }

  pickups() {
    const p = this.p;
    if (p.mode === 'ground') return;
    const near = (o, r) => Math.abs(this.dx(o.theta, o.y)) < r && Math.abs(p.y + 0.6 - o.y) < r + 0.25;
    for (const c of this.candies) if (!c.got && near(c, 0.6)) { c.got = true; this.candy++; this.emit('candy', c); }
    for (const c of this.cookies) if (!c.got && this.hearts < K.maxHearts && near(c, 0.7)) { c.got = true; this.hearts++; this.emit('cookie', c); }
    for (const c of this.checkpoints) if (!c.on && Math.abs(this.dx(c.theta, c.y)) < 1.8 && Math.abs(p.y - c.y) < 1) {
      c.on = true; if (!this.cp || c.y > this.cp.y) this.cp = c; this.emit('checkpoint', c);
    }
  }
}
