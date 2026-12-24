// A pálya leírása. 1 egység ≈ 10 cm. A fa tengelye az y tengely; a pálya a fa köré csavarodik.
export const TREE = { base: 2.2, top: 22, r: 7.6 };
export const treeR = y => 0.3 + TREE.r * (1 - (Math.max(TREE.base, Math.min(TREE.top, y)) - TREE.base) / (TREE.top - TREE.base));
/** Milyen messze jár a manó a fa tengelyétől adott magasságban. */
export const pathR = y => Math.max(1.35, treeR(y) + 0.55);

const BALL = 0.75;

export function buildLevel(startTheta = 0.5) {
  const platforms = [], ropes = [], enemies = [], candies = [], cookies = [], checkpoints = [];
  let theta = startTheta, y = 0, edge = startTheta, onto = null;
  const adv = (th, dx, h) => th + dx / pathR(h);

  function place(gap, dy, w, p) {
    y += dy;
    const c = adv(edge, gap + w / 2, y);
    const plat = { id: platforms.length, theta: c, theta0: c, y, w, off: 0, vOff: 0, active: true, timer: 0, gap, ...p };
    platforms.push(plat);
    edge = adv(c, w / 2, y); theta = c;
    return plat;
  }
  function branch(gap, dy, w, o = {}) {
    if (onto) { gap = 0.15; onto = null; }
    const p = place(gap, dy, w, { type: 'branch' });
    const at = f => adv(p.theta, f * w / 2, p.y);
    if (o.cp) checkpoints.push({ theta: at(-0.55), y: p.y, on: false });
    if (o.cookie) cookies.push({ theta: at(0.6), y: p.y + 0.7 });
    if (o.ginger) enemies.push({ type: 'ginger', theta: p.theta, c: p.theta, y: p.y, range: w / 2 - 0.9, phase: 0, dir: 1, stun: 0 });
    if (o.cane) enemies.push({ type: 'cane', theta: p.theta, y: p.y + 0.42, len: 1.55, angle: 1.5 });
    if (o.nut) enemies.push({ type: 'nut', theta: at(0.3), y: p.y, t: 0, state: 'idle', dir: -1 });
    if (o.bell) enemies.push({ type: 'bell', theta: at(-0.1), y: p.y + 2.75, ring: 0 });
    for (let f = -0.5; f <= 0.51; f += 0.5) if (!o.cp || f > -0.4) candies.push({ theta: at(f), y: p.y + 0.75 });
    return p;
  }
  function ball(gap, dy, o = {}) {
    const p = place(gap + (o.move || 0), dy, BALL * 2, { type: 'ball', kind: o.kind || 'ball', r: BALL, move: o.move || 0 });
    if (o.move) edge = adv(p.theta, BALL + o.move * 0.4, p.y);
    candies.push({ theta: p.theta, y: p.y + 1.5 });
    if (o.mace) enemies.push({ type: 'mace', theta: p.theta, py: p.y + 4.6, len: 3.75, amp: 0.85, w: 1.5, t: 0, x: 0, y: 0 });
    return p;
  }
  function rope(dx, dy, final) {
    const y0 = platforms.length ? y + 0.5 : 0.35;
    const th0 = platforms.length ? adv(edge, 0.35, y) : startTheta;
    const y1 = y + dy + 0.35;
    const th1 = adv(th0, dx, (y0 + y1) / 2);
    const R = pathR((y0 + y1) / 2);
    ropes.push({ id: ropes.length, after: platforms.length - 1, th0, th1, y0, y1, len: Math.hypot((th1 - th0) * R, y1 - y0), ux: dx, final: !!final });
    y += dy; edge = th1; onto = true;
    for (let t = 0.35; t < 0.95; t += 0.3) candies.push({ theta: th0 + (th1 - th0) * t, y: y0 + (y1 - y0) * t });
  }

  // 1. kör – ismerkedés
  rope(0.8, 3.4);
  branch(0, 0, 5, { cp: true });
  ball(1.3, 0.5); ball(1.4, 0.5); ball(1.5, 0.3);
  branch(1.2, 0.3, 6.5, { ginger: true });
  ball(1.3, 0.3, { move: 0.9 });
  branch(1.3, 0.2, 4.5, { cp: true });
  rope(1.5, 2.2);
  branch(0, 0, 6.5, { cane: true });
  for (let i = 0; i < 3; i++) ball(1.3, 0.25, { kind: 'glass' });
  branch(1.3, 0.3, 4, { cp: true, cookie: true });
  // 2. kör – a díszek magukhoz térnek
  ball(1.5, 0.3, { mace: true }); ball(1.6, 0.3);
  branch(1.3, 0.3, 6, { nut: true });
  rope(4, 2);
  branch(0, 0, 6.5, { cp: true, ginger: true, bell: true });
  ball(1.3, 0.4, { move: 0.9 });
  ball(1.2, 0.4);
  ball(1.5, 0.3, { mace: true });
  ball(1.4, 0.2, { kind: 'glass' });
  branch(1.3, 0.3, 6, { cp: true, cookie: true, nut: true });
  // 3. kör – a csúcs felé
  rope(1, 2);
  branch(0, 0, 5, { cane: true });
  ball(1.2, 0.6, { kind: 'glass' }); ball(1.2, 0.6, { kind: 'glass' });
  branch(1.2, 0.5, 3.6, { cp: true, cookie: true });
  ball(1.2, 0.5, { move: 0.7 });
  branch(1.2, 0.5, 5, { nut: true });
  rope(0.5, 1.8);
  branch(0, 0, 3, { cp: true });
  ball(1, 0.5); ball(1, 0.5);
  rope(0.6, 1.4, true);

  return { platforms, ropes, enemies, candies: candies.map(c => ({ ...c, got: false })), cookies: cookies.map(c => ({ ...c, got: false })), checkpoints };
}
