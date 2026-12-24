import * as THREE from 'three';
import { TREE, treeR, pathR } from './level.js';
import { rng, mesh, std, fabric, taper, lathe, glow, onTree, surface, fbm, V, bake } from './util.js';

export const led = { value: 1 }; // az összes karácsonyi fény közös ereje

/** Egy kis fenyőág, valódi tűlevelekkel (nem képpel), +x irányban. */
let twigBase;
export function twigGeometry() {
  if (!twigBase) {
    const R = rng(5), pos = [], nor = [], col = [], n = 64;
    const tri = (a, b, c, k0, k1) => { const N = b.clone().sub(a).cross(c.clone().sub(a)).normalize(); for (const [p, k] of [[a, k0], [b, k0], [c, k1]]) { pos.push(p.x, p.y, p.z); nor.push(N.x * .5, N.y * .5 + .5, N.z * .5); col.push(k, k, k); } };
    for (let i = 0; i < n; i++) {
      const u = i / n, a = i * 2.4, L = (.34 - .14 * u) * (.85 + R() * .3), o = V(u, 0, 0), dir = V(.75, Math.cos(a), Math.sin(a)).normalize(), side = dir.clone().cross(V(R() - .5, R() - .5, R() - .5)).normalize().multiplyScalar(.021);
      tri(o.clone().add(side), o.clone().sub(side), o.clone().addScaledVector(dir, L), .5, 1.25);
    }
    for (let i = 0; i < 3; i++) { const a = i * 2.09, b = a + 2.09, r = .022, p = t => V(0, Math.cos(t) * r, Math.sin(t) * r); tri(p(a), p(b), V(1, 0, 0), .35, .5); }
    twigBase = new THREE.BufferGeometry(); for (const [k, v] of [['position', pos], ['normal', nor], ['color', col]]) twigBase.setAttribute(k, new THREE.Float32BufferAttribute(v, 3));
  }
  return twigBase.clone();
}
let twigMat;
export const keyPos = { value: new THREE.Vector3(0, -99, 0) }, fireK = { value: 1 };
/** A lomb saját, csúcspontonként számolt megvilágítása: tűz, hold, lámpa, ledek és önárnyék. Integrált videókártyán is gyors. */
export function twigMaterial() {
  return twigMat ??= new THREE.ShaderMaterial({ vertexColors: true, side: THREE.DoubleSide, uniforms: { uLed: led, uKey: keyPos, uFire: fireK },
    vertexShader: `attribute vec4 aGlow; uniform float uLed,uFire; uniform vec3 uKey; varying vec3 vC;
      void main(){ mat4 m=modelMatrix*instanceMatrix; vec4 w=m*vec4(position,1.); vec3 n=normalize(mat3(m)*normal);
        float rr=length(w.xz); if(rr<9.) n=normalize(n*.6+vec3(w.x,rr*.3,w.z)/max(rr,.1)*.75);
        vec3 L=vec3(.075,.06,.055)+vec3(.05,.04,.03)*n.y;
        vec3 f=vec3(0.,4.,-23.)-w.xyz; float d=length(f); L+=vec3(2.3,.62,.13)*uFire*max(0.,dot(n,f/d)*.75+.25)*22./(d*d*.12+14.);
        L+=vec3(.07,.14,.36)*max(0.,dot(n,normalize(vec3(-1.,.5,.1)))*.8+.2);
        vec3 l=vec3(28.,9.,14.)-w.xyz; L+=vec3(.52,.27,.1)*max(0.,dot(n,normalize(l))*.75+.25)*300./(dot(l,l)+100.);
        vec3 k=uKey-w.xyz; float kd=dot(k,k); L+=vec3(.55,.42,.27)*max(0.,dot(n,normalize(k))*.8+.2)*smoothstep(150.,20.,kd);
        L+=aGlow.rgb*uLed; vC=color*instanceColor*L*aGlow.w; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.); }' });
}

export function starGeometry(r1, r2, d) { const g = new THREE.BufferGeometry(), p = [], pt = i => { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? r2 : r1; return [Math.cos(a) * r, Math.sin(a) * r, 0]; }; for (let i = 0; i < 10; i++) for (const s of [1, -1]) { const a = pt(i), b = pt(i + 1); s > 0 ? p.push(0, 0, d, ...a, ...b) : p.push(0, 0, -d, ...b, ...a); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; }

const ROPE_COLORS = [0xff2a1e, 0x24d14a, 0x2f7bff, 0xffb01e, 0xe23bd0];
export const baubleMat = (color, rough = .12) => new THREE.MeshPhysicalMaterial({ color, metalness: .75, roughness: rough, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 2.2 });
export const goldMat = std(0xe0aa48, .22, 1, { envMapIntensity: 2 });
const BALL_COLORS = [0xc4121b, 0xd8982a, 0x0f6b3c, 0x1a4fa3, 0x8d1f7a, 0xd6d9de];

export function buildTree(scene, level, hq) {
  const R = rng(42), tree = new THREE.Group(); scene.add(tree);
  const lights = []; // {p, c} – ebből számoljuk a tűlevelekre vetülő fényt
  const anim = [];

  // törzs, tartó, fatakaró
  mesh(new THREE.CylinderGeometry(.08, .75, TREE.top - .5, 14), new THREE.MeshStandardMaterial({ ...surface(128, 256, (u, v) => { const n = fbm(u, v, 12, 6, 4); return [95 * n, 62 * n, 40 * n, n, .95]; }, { repeat: [2, 6], bump: 4 }) }), 0, TREE.top / 2, 0, { to: tree });
  { const g = lathe([[1, 1], [2.2, .7], [4, .35], [5.6, .2], [6, .16]], 90), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getX(i), P.getZ(i)), r = Math.hypot(P.getX(i), P.getZ(i)); P.setY(i, P.getY(i) + Math.sin(a * 14) * .07 * r / 6 + .05); } g.computeVertexNormals(); mesh(g, fabric(0x8e151b, { side: THREE.DoubleSide }), 0, 0, 0, { to: tree }); mesh(new THREE.TorusGeometry(5.95, .22, 10, 90), fabric(0xf6f1e8), 0, .25, 0, { to: tree, r: [Math.PI / 2, 0, 0] }); }
  mesh(new THREE.ConeGeometry(treeR(3) * .6, 17.5, 28, 1, true), std(0x06140b, 1), 0, 11.6, 0, { to: tree, receive: false });

  // apró meleg fényű ledek spirálban
  const wirePts = [], deco = [[], [], []]; const turns = 11;
  for (let i = 0, a = 0; ; i++) { const y = 2.6 + (a / (turns * 6.283)) * 18.4; if (y > 21) break; const r = treeR(y) + .02 + (R() - .5) * .25, p = V(Math.sin(-a) * r, y + Math.sin(a * 5) * .16, Math.cos(-a) * r); wirePts.push(p); deco[i % 3].push(p); lights.push({ p, c: [1, .58, .22], k: 1 }); a += .72 / Math.max(r, .8); }
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wirePts), wirePts.length * 3, .022, 5), std(0x0d2a16, .6), 0, 0, 0, { to: tree, cast: false });
  const bulbG = new THREE.SphereGeometry(.085, 7, 5), d = new THREE.Object3D(), bulbMats = deco.map(list => { const m = new THREE.MeshBasicMaterial(), im = new THREE.InstancedMesh(bulbG, m, list.length); list.forEach((p, i) => { d.position.copy(p); d.updateMatrix(); im.setMatrixAt(i, d.matrix); }); tree.add(im); return m; });
  const halo = new THREE.Points(new THREE.BufferGeometry().setFromPoints(wirePts), new THREE.PointsMaterial({ map: glow(0, 1).material.map, color: 0xffa850, size: .95, transparent: true, opacity: .2, depthWrite: false, blending: THREE.AdditiveBlending })); tree.add(halo);
  anim.push(t => { bulbMats.forEach((m, i) => { const k = led.value * (.85 + .35 * Math.sin(t * 1.3 + i * 2.1)); m.color.setRGB(.12 + 4.6 * k, .09 + 2.3 * k, .06 + .62 * k); }); halo.material.opacity = 0.2 * led.value; });

  // mászható, színes ledsorok
  const ropeViews = level.ropes.map(q => {
    const g = new THREE.Group(); tree.add(g); const pts = [], N = Math.max(6, Math.round(q.len / .5));
    const at = (t, w = 0) => { const y = q.y0 + (q.y1 - q.y0) * t, th = q.th0 + (q.th1 - q.th0) * t, r = pathR(Math.max(0, y - .6)) - .32 + w; return V(Math.sin(th) * r, y, Math.cos(th) * r); };
    for (let i = 0; i <= N; i++) pts.push(at(i / N, Math.sin(i * 1.9) * .04));
    if (q.id === 0) pts.unshift(at(0).add(V(.5, -.28, .7)), at(0).add(V(.1, -.25, .3)));
    const cu = new THREE.CatmullRomCurve3(pts), wire = std(0x143d22, .5);
    for (const s of [0, Math.PI]) { const tw = []; for (let i = 0; i <= N * 6; i++) { const u = i / (N * 6), p = cu.getPointAt(u), a = u * N * 2.4 + s; tw.push(p.add(V(Math.cos(a) * .07, 0, Math.sin(a) * .07))); } mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tw), N * 6, .05, 6), wire, 0, 0, 0, { to: g }); }
    const bulbs = []; const bg = lathe([[0, .3], [.07, .24], [.13, .1], [.12, 0], [.06, -.06]], 12);
    for (let i = 0; i <= N; i++) { const c = new THREE.Color(ROPE_COLORS[i % 5]), p = at(i / N), out = V(p.x, 0, p.z).normalize(), side = V(out.z, 0, -out.x), s = i % 2 ? 1 : -1; const m = new THREE.MeshBasicMaterial({ color: c }); const b = mesh(bg, m, p.x + side.x * .2 * s + out.x * .08, p.y, p.z + side.z * .2 * s + out.z * .08, { to: g, cast: false }); b.rotation.z = -s * 1.1; b.rotation.y = q.th0; const h = glow(c, 1.3, .4); h.position.copy(b.position); g.add(h); bulbs.push({ m, c, h, i }); lights.push({ p: b.position.clone(), c: [c.r, c.g, c.b], k: 1.3 }); }
    return { q, bulbs, on: 0 };
  });
  anim.push((t, dt, sim) => ropeViews.forEach(v => { const on = !sim || v.q.after <= sim.reached ? 1 : .05; v.on += (on - v.on) * Math.min(1, dt * 4); v.bulbs.forEach(b => { const k = v.on * led.value * (.75 + .35 * Math.sin(t * 5 - b.i * .9)); b.m.color.copy(b.c).multiplyScalar(.08 + 2.1 * k); b.h.material.opacity = .42 * k; }); }));

  // platformok
  const cotton = new THREE.MeshStandardMaterial({ ...surface(256, 256, (u, v) => { const n = fbm(u, v, 12, 12, 5); return [232 + n * 23, 236 + n * 19, 242 + n * 13, n, .95]; }, { repeat: [4, 1], bump: 2.5 }), color: 0xa9b3c4 });
  const twigs = []; // {p, dir, s, frost}
  const addTwig = (p, dir, s, frost = 0) => twigs.push({ p, dir: dir.normalize(), s, frost });
  const ballG = new THREE.SphereGeometry(1, 36, 24), capG = lathe([[0, .3], [.2, .28], [.24, .2], [.24, 0], [.2, -.03]], 20), ringG = new THREE.TorusGeometry(.1, .03, 8, 18), stringM = std(0xc9a24a, .4, .8);
  const makeBall = (color, r, opt = {}) => { const g = new THREE.Group(); const m = opt.mat || baubleMat(color); const b = mesh(ballG, m, 0, 0, 0, { to: g, s: r }); mesh(capG, goldMat, 0, r * .97, -r * .1, { to: g, s: r }); mesh(ringG, goldMat, 0, r * 1.35, -r * .1, { to: g, s: r });
    if (!opt.plain) { const band = mesh(new THREE.TorusGeometry(r * 1.002, r * .035, 8, 60), goldMat, 0, 0, 0, { to: g, r: [Math.PI / 2, 0, 0], cast: false }); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; mesh(starGeometry(r * .13, r * .055, r * .04), goldMat, Math.sin(a) * r * .985, r * .2, Math.cos(a) * r * .985, { to: g, r: [-.2, a, 0], cast: false }); } } g.userData.ball = b; return g; };
  const views = level.platforms.map((p, k) => {
    const g = new THREE.Group(); tree.add(g); const R0 = pathR(p.y);
    if (p.type === 'branch') {
      const n = 26, pts = []; for (let i = 0; i <= n; i++) { const a = p.theta + (i / n - .5) * (p.w + .3) / R0; pts.push(V(Math.sin(a) * R0, 0, Math.cos(a) * R0)); }
      const geo = taper(pts, u => .72 * Math.pow(1 - Math.pow(Math.abs(2 * u - 1), 5), .5) + .02, 60, 18), P = geo.attributes.position;
      for (let i = 0; i < P.count; i++) { const y = P.getY(i), x = P.getX(i), z = P.getZ(i), q = fbm(Math.atan2(x, z) / 6.283 + .5, y * .2 + .5, 60, 12, 3) - .5; P.setY(i, y > 0 ? y * .22 + q * .08 : y * .42 + q * .3); }
      geo.computeVertexNormals(); mesh(geo, cotton, 0, p.y - .14, 0, { to: g });
      const cnt = Math.round(p.w * 26); for (let i = 0; i < cnt; i++) { const a = p.theta + (R() - .5) * p.w * 1.02 / R0, r = R0 - .5 + R() * .7, o = V(Math.sin(a), 0, Math.cos(a)), s = V(o.z, 0, -o.x); addTwig(o.clone().multiplyScalar(r).setY(p.y - .3 - R() * .25), o.multiplyScalar(.6 + R()).add(s.multiplyScalar((R() - .5) * 1.6)).setY(-.25 - R() * .5), .7 + R() * .35, .25); }
      for (const f of [-.3, .3]) { const a = p.theta + f * p.w / R0, o = V(Math.sin(a), 0, Math.cos(a)); mesh(taper([o.clone().multiplyScalar(.2).setY(p.y - .1), o.clone().multiplyScalar(R0 * .6).setY(p.y - .55), o.clone().multiplyScalar(R0 + .2).setY(p.y - .38)], u => .2 - u * .1, 14, 8), std(0x4a2f1c, .95), 0, 0, 0, { to: tree }); }
    } else {
      const glass = p.kind === 'glass'; const b = makeBall(BALL_COLORS[k % 6], p.r, glass ? { plain: true, mat: new THREE.MeshPhysicalMaterial({ color: 0xbfe8ff, roughness: .04, metalness: 0, transparent: true, opacity: .34, clearcoat: 1, envMapIntensity: 1.6, emissive: 0x3a86b0, emissiveIntensity: .25 }) } : {}); g.add(b);
      if (glass) { const fl = new THREE.Group(); for (let i = 0; i < 6; i++) { const m = mesh(new THREE.BoxGeometry(.05, p.r * 1.3, .05), std(0xffffff, .3, 0, { emissive: 0x9fdcff, emissiveIntensity: .3 }), 0, 0, 0, { cast: false }); m.rotation.z = i * Math.PI / 6; fl.add(m); } b.add(fl); b.userData.flake = fl; const cr = []; const q = rng(k); for (let i = 0; i < 9; i++) { let a = q() * 6.28, e = q() * 2 - .4, o = [0, 0, 0]; const f = (a, e) => V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(p.r * 1.005); for (let j = 0; j < 4; j++) { const s = f(a, e); a += (q() - .5) * .7; e += (q() - .5) * .6; cr.push(s, f(a, e)); } } const c = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(cr), new THREE.LineBasicMaterial({ color: 0xffffff })); c.visible = false; b.add(c); b.userData.cracks = c; }
      mesh(new THREE.CylinderGeometry(.022, .022, 2.2, 6), stringM, 0, p.r * 1.35 + 1.08, -.45, { to: g, cast: false, r: [-.32, 0, 0] });
      b.userData.group = g; g.userData.b = b;
    }
    return { p, g };
  });
  anim.push((t, dt, sim) => views.forEach(({ p, g }) => { if (p.type !== 'ball') return; onTree(g, p.theta, p.y - p.r + p.off, pathR(p.y)); const sw = Math.sin(t * 1.1 + p.id) * .05; g.rotation.z = sw + p.off * .3; g.visible = p.active;
    const b = g.userData.b; if (p.kind === 'glass') { b.userData.flake.rotation.y = t * .6; const c = p.active && p.timer > 0; b.userData.cracks.visible = c; b.position.x = c ? Math.sin(t * 70) * .03 : 0; } else b.rotation.y = t * .15 + p.id; }));

  // díszgömbök a lombon
  { const n = 130, big = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 14), baubleMat(0xffffff, .14), n), caps = new THREE.InstancedMesh(capG, goldMat, n), c = new THREE.Color(); let i = 0, guard = 0; const used = [];
    while (i < n && guard++ < 6000) { const y = 2.8 + Math.pow(R(), 1.35) * 17.6, a = R() * 6.283, s = .2 + R() * .24, r = treeR(y) - .15, p = V(Math.sin(a) * r, y, Math.cos(a) * r); if (used.some(u => u.p.distanceTo(p) < u.s + s + .35)) continue; if (level.platforms.some(q => Math.abs(q.y - .4 - y) < .9 && Math.abs(Math.atan2(Math.sin(q.theta - a), Math.cos(q.theta - a))) * r < q.w / 2 + .5)) continue; used.push({ p, s }); d.position.copy(p); d.rotation.set(0, a, 0); d.scale.setScalar(s); d.updateMatrix(); big.setMatrixAt(i, d.matrix); big.setColorAt(i, c.set(BALL_COLORS[Math.floor(R() * 6)])); d.position.y += s * .97; d.updateMatrix(); caps.setMatrixAt(i, d.matrix); i++; }
    big.count = caps.count = i; big.castShadow = true; big.receiveShadow = true; tree.add(big, caps); }

  // lombozat
  for (let y = 2.5; y < 21.6; y += .46) { const Rm = treeR(y), n = Math.max(5, Math.round(Rm * 3.1)), a0 = R() * 6.283;
    for (let i = 0; i < n; i++) { const a = a0 + (i + R() * .5) / n * 6.283, L = Rm * (.9 + R() * .14), o = V(Math.sin(a), 0, Math.cos(a)), s = V(o.z, 0, -o.x), droop = .22 + .1 * R(), at = u => o.clone().multiplyScalar(u * L).setY(y + .25 - Math.sin(u * 1.5) * droop * L * .32 + u * u * .25);
      const m = Math.max(3, Math.round(L * .62 / .33)); for (let j = 0; j < m; j++) { const u = 1 - (j / m) * Math.min(.62, 2.6 / L) , p = at(Math.max(.05, u - .9 / L)), sd = j === 0 ? 0 : j % 2 ? 1 : -1; addTwig(p, o.clone().add(s.clone().multiplyScalar(sd * (.75 + R() * .3))).setY(-.12 + R() * .3), (j === 0 ? 1 : .8 + R() * .3) * Math.min(1, .55 + Rm * .15)); } } }
  for (let i = 0; i < 26; i++) { const a = i * 2.4; addTwig(V(0, 20.7 + (i % 9) * .14, 0), V(Math.sin(a) * .55, 1, Math.cos(a) * .55), .75); }
  for (let i = twigs.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [twigs[i], twigs[j]] = [twigs[j], twigs[i]]; } // kevert sorrend: az árnyékhoz elég egy részük
  const SEC = 10, buckets = Array.from({ length: SEC }, () => []), c = new THREE.Color(), X = V(1, 0, 0), q = new THREE.Quaternion(), roll = new THREE.Quaternion(), tip = V(0, 0, 0);
  for (const w of twigs) { const a = Math.atan2(w.p.x, w.p.z) + Math.PI; buckets[Math.min(SEC - 1, Math.floor(a / 6.2832 * SEC))].push(w); }
  const sectors = buckets.map((list, si) => { // cikkekre bontva: a fa túloldalát nem kell kirajzolni
    const geo = twigGeometry(), im = new THREE.InstancedMesh(geo, twigMaterial(), list.length), ga = new Float32Array(list.length * 4), full = list.length;
    list.forEach((w, i) => { d.position.copy(w.p); q.setFromUnitVectors(X, w.dir); roll.setFromAxisAngle(X, R() * 6.283); d.quaternion.copy(q).multiply(roll); d.scale.setScalar(w.s * 1.15); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
      c.setHSL(.36 + R() * .05, .62 - w.frost * .8, .13 + R() * .07 + w.frost * .3); im.setColorAt(i, c); tip.copy(w.p).addScaledVector(w.dir, .6 * w.s); let r = 0, g = 0, b = 0; for (const l of lights) { const D = tip.distanceToSquared(l.p); if (D < 3) { const k = l.k * Math.pow(1 - D / 3, 2) * .42 / (D + .2); r += l.c[0] * k; g += l.c[1] * k; b += l.c[2] * k; } }
      const depth = Math.hypot(tip.x, tip.z) / treeR(tip.y), ao = w.frost ? .9 : Math.min(1.15, Math.max(.12, (depth - .45) * 2.1)); ga.set([Math.min(r, 3), Math.min(g, 2.4), Math.min(b, 2.4), ao], i * 4); });
    geo.setAttribute('aGlow', new THREE.InstancedBufferAttribute(ga, 4)); im.castShadow = true; im.renderOrder = -1; im.frustumCulled = false; im.userData.a = (si + .5) / SEC * 6.2832 - Math.PI;
    im.onBeforeShadow = (r, o, cam, sc) => { im.count = sc.userData.key ? 0 : Math.floor(full * .4); }; im.onAfterShadow = () => { im.count = full; }; tree.add(im); return im; });
  const full = twigs.length;

  // a fa valódi (olcsó) fényei
  const pts = [[.5, 6, 0xffa040], [3.6, 8, 0xffb060]].map(([a, y, col]) => { const l = new THREE.PointLight(col, 55, 22, 1.7); onTree(l, a, y, treeR(y) + 2.6); tree.add(l); return l; });
  // csillag
  const star = new THREE.Group(); star.position.set(0, 23, 0); tree.add(star); const starM = new THREE.MeshPhysicalMaterial({ color: 0xffc64a, metalness: .9, roughness: .18, emissive: 0xffa526, emissiveIntensity: 1.6, clearcoat: 1, flatShading: true }); mesh(starGeometry(1.25, .52, .34), starM, 0, 0, 0, { to: star }); mesh(new THREE.CylinderGeometry(.12, .3, 1, 14), goldMat, 0, -.95, 0, { to: star });
  const sg = glow(0xffc060, 7, .5); star.add(sg); const starL = new THREE.PointLight(0xffc875, 70, 24, 1.6); starL.position.y = .4; star.add(starL);
  const starState = { on: 1 }; anim.push(t => { star.rotation.y = Math.sin(t * .5) * .5; const k = starState.on * (1 + .1 * Math.sin(t * 2.2)); starM.emissiveIntensity = .05 + 1.5 * k; sg.material.opacity = .5 * k; starL.intensity = 70 * k; pts.forEach(l => l.intensity = 55 * led.value); });
  for (const { p, g } of views) if (p.type === 'ball') bake(g); bake(star);
  const cull = cam => { const a = Math.atan2(cam.position.x, cam.position.z), r = Math.hypot(cam.position.x, cam.position.z); for (const s of sectors) { const da = Math.abs(Math.atan2(Math.sin(s.userData.a - a), Math.cos(s.userData.a - a))); s.visible = r < 3 || da < (r < 14 ? 1.5 : 1.9); }
    for (const { p, g } of views) { const da = Math.abs(Math.atan2(Math.sin(p.theta - a), Math.cos(p.theta - a))); g.visible = p.active && (r < 3 || da < 2.1); } };
  return { group: tree, star, starL, cull, freezeShadows: () => tree.traverse(o => { if (o.isMesh && !views.some(v => v.g === o || v.g === o.parent || v.g === o.parent?.parent)) o.castShadow = false; }), showAll: () => sectors.forEach(s => s.visible = true), starState, makeBall, twigCount: full, update: (t, dt, sim) => anim.forEach(f => f(t, dt, sim)) };
}
