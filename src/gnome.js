import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { mesh, std, fabric, taper, lathe, surface, canvasTex, fbm, noise, V, bake } from './util.js';
import { goldMat } from './tree.js';
import { Gait, grip } from './gait.js';

const SCALE = 1.12, HIP = 0.37, LEG = 0.2, ARM = 0.19, ANKLE = 0.075;
const S = (r, a = 28, b = 20) => new THREE.SphereGeometry(r, a, b);
const mix = (a, b, k) => a + (b - a) * k, damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const DOWN = V(0, -1, 0);

/** Bolyhos szőr: zajjal megmozgatott felület. */
function fluff(geo, amp, f = 26) { geo.deleteAttribute('uv'); geo = mergeVertices(geo, 1e-4); const P = geo.attributes.position, N = geo.attributes.normal; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = (noise(x * f + 50, y * f + z * f * .7 + 50, 512, 512) - .4) * amp; P.setXYZ(i, x + N.getX(i) * k, y + N.getY(i) * k, z + N.getZ(i) * k); } geo.computeVertexNormals(); return geo; }

/** Kétcsontos végtag: csípő/váll → térd/könyök → boka/kéz. */
function limb(root, matA, matB, len, rA, rB, jointMat = matA) {
  const seg = (m, a, b) => { const o = mesh(new THREE.CylinderGeometry(a, b, 1, 16, 1).translate(0, -.5, 0), m, 0, 0, 0, { to: root }); o.userData.dyn = true; o.frustumCulled = false; return o; };
  const up = seg(matA, rA, (rA + rB) / 2), low = seg(matB, (rA + rB) / 2, rB), joint = mesh(S((rA + rB) / 2 * 1.02, 16, 12), jointMat, 0, 0, 0, { to: root }); joint.userData.dyn = true;
  const d = V(0, 0, 0), k = V(0, 0, 0), p = V(0, 0, 0);
  const place = (o, a, b) => { p.subVectors(b, a); const l = p.length() || 1e-4; o.position.copy(a); o.quaternion.setFromUnitVectors(DOWN, p.divideScalar(l)); o.scale.set(1, l, 1); };
  return (a, b, pole) => { // b-t a helyére húzza, ha túl messze lenne
    d.subVectors(b, a); let l = d.length(); const max = len * 1.985; if (l > max) { d.multiplyScalar(max / l); b.copy(a).add(d); l = max; }
    d.divideScalar(l || 1); k.copy(pole).addScaledVector(d, -pole.dot(d)).normalize(); const h = Math.sqrt(Math.max(0, len * len - l * l / 4));
    k.multiplyScalar(h).addScaledVector(d, l / 2).add(a); place(up, a, k); place(low, k, b); joint.position.copy(k);
  };
}

/** Két arc közül lehet választani: 'gondor' (vörös, göndör, zöld szemű) és 'szakallas' (barna szemű, őszülő szakállú). */
export function buildGnome(face = 'gondor') {
  const bearded = face === 'szakallas';
  const root = new THREE.Group(), body = new THREE.Group(); body.userData.dyn = true; root.add(body);
  const felt = surface(256, 256, (u, v) => { const n = fbm(u, v, 40, 40, 3); return [205 + n * 50, 205 + n * 50, 205 + n * 50, n, .95]; }, { repeat: [2, 2], bump: 1.6 });
  const f = c => fabric(c, { map: felt.map, normalMap: felt.normalMap });
  const red = f(0xd01c26), green = f(0x2f8a45), leaf = f(0x7cb342), white = std(0xfff8ee, .95), shoeM = f(0x8a3420);
  const skin = new THREE.MeshPhysicalMaterial({ color: 0xffc7a2, roughness: .5, sheen: .5, sheenColor: new THREE.Color(1, .55, .45), sheenRoughness: .5, emissive: 0x5a2412, emissiveIntensity: .22 }), rosy = new THREE.MeshPhysicalMaterial({ color: 0xff9a86, roughness: .5 });
  const hairM = bearded ? std(0x43362e, .85) : std(0xd9742a, .7), greyM = std(0xb3aaa0, .9), dark = std(0x1a0f0a, .35), eyeW = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .1, clearcoat: 1 });
  const stripes = fabric(0xffffff, { map: canvasTex(8, 96, (g, w, h) => { for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#fbf5ea' : '#d01c26'; g.fillRect(0, i * 16, w, 16); } }) });

  // --- törzs: kicsi, pocakos ---
  mesh(lathe([[0, .3], [.2, .3], [.25, .335], [.262, .4], [.235, .52], [.18, .64], [.115, .72], [0, .74]], 32), green, 0, 0, 0, { to: body });
  mesh(fluff(new THREE.TorusGeometry(.245, .042, 14, 48), .03), white, 0, .325, 0, { to: body, r: [Math.PI / 2, 0, 0] });
  mesh(new THREE.TorusGeometry(.243, .022, 8, 36), dark, 0, .475, 0, { to: body, r: [Math.PI / 2, 0, 0], s: [1, 1, 1.5] }); mesh(new RoundedBoxGeometry(.1, .08, .03, 2, .012), goldMat, 0, .475, .255, { to: body });
  for (const y of [.555, .625]) mesh(S(.018, 12, 10), goldMat, 0, y, .222 - (y - .555) * .55, { to: body });
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, c = mesh(new THREE.ConeGeometry(.055, .15, 10), leaf, Math.sin(a) * .135, .685, Math.cos(a) * .135, { to: body, s: [1, 1, .45] }); c.rotation.set(0, a, 0); c.rotateX(Math.PI - .85); }
  // puttony helyett kis batyu a háton
  const sack = new THREE.Group(); sack.position.set(.02, .53, -.24); sack.userData.dyn = true; body.add(sack); const burlap = f(0xb98f58);
  mesh(lathe([[0, -.16], [.09, -.155], [.145, -.1], [.16, -.01], [.135, .08], [.08, .145], [.045, .17], [.05, .195], [.085, .245], [.065, .25], [0, .225]], 24), burlap, 0, 0, 0, { to: sack, s: [1, 1, .85] }); mesh(new THREE.TorusGeometry(.05, .014, 8, 18), red, 0, .175, 0, { to: sack, r: [Math.PI / 2, 0, 0] });

  // --- fej: nagy, kerek, csillogó szemekkel ---
  const head = new THREE.Group(); head.position.set(0, .95, .01); head.userData.dyn = true; body.add(head);
  mesh(S(.29, 40, 30), skin, 0, 0, 0, { to: head, s: [1.06, .95, .98] });
  if (bearded) {
    for (const s of [-1, 1]) mesh(S(.075, 24, 18), rosy, s * .165, -.062, .197, { to: head, s: [1, .72, .6] });
    mesh(S(.047), rosy, 0, -.046, .294, { to: head, s: [1.12, .95, .95] }); mesh(taper([[0, .05, .27], [0, .0, .296], [0, -.04, .31]], t => .017 + t * .016, 12, 12), skin, 0, 0, 0, { to: head });
    // száj és rövid, őszülő szakáll: a fej alakját követő, bolyhos héj, a száj és az arc szabadon marad
    mesh(taper([[-.082, .024, -.018], [-.04, -.008, .002], [0, -.018, .008], [.04, -.008, .002], [.082, .024, -.018]], t => .017 * Math.sin(Math.PI * (t * .86 + .07)) + .002, 20, 10), std(0x8c3a30, .5), 0, -.134, .283, { to: head });
    mesh(new RoundedBoxGeometry(.066, .013, .012, 2, .005), eyeW, 0, -.136, .3, { to: head });
    const bg = new THREE.SphereGeometry(1, 120, 80), bp = bg.attributes.position, bc = new Float32Array(bp.count * 3), sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, c0 = new THREE.Color(0x4b3d34), c1 = new THREE.Color(0xd2cbc2), cc = new THREE.Color();
    for (let i = 0; i < bp.count; i++) {
      const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i), side = Math.min(1, Math.abs(Math.atan2(x, z)) / 1.45), edge = -.5 + .62 * Math.pow(side, 2.6); // a szakáll felső vonala: elöl a száj alatt, oldalt a fülig
      const k = sm(edge + .05, edge - .07, y) * sm(-.25, .05, z), n = noise(x * 26 + 50, y * 15 + z * 20 + 50, 512, 512) - .4, h = .955 + k * (.115 + .05 * sm(.75, 0, side) * sm(-.4, -.9, y) + n * .075);
      bp.setXYZ(i, x * h * .307, y * h * .2755, z * h * .284); cc.copy(c0).lerp(c1, Math.min(1, sm(1, .3, side) * .95 + n * .5)); bc.set([cc.r, cc.g, cc.b], i * 3);
    }
    bg.setAttribute('color', new THREE.BufferAttribute(bc, 3)); bg.computeVertexNormals(); const beard = mesh(bg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), 0, 0, 0, { to: head }); beard.userData.dyn = true;
    for (const s of [-1, 1]) mesh(fluff(taper([[s * .004, -.092, .3], [s * .045, -.1, .296], [s * .092, -.108, .274], [s * .128, -.112, .256]], t => .024 * Math.pow(Math.sin(Math.PI * (.22 + t * .74)), .7) + .003, 26, 14), .014, 60), greyM, 0, 0, 0, { to: head }); // bajusz
  } else {
    for (const s of [-1, 1]) mesh(S(.085, 24, 18), rosy, s * .165, -.085, .185, { to: head, s: [1, .78, .62] });
    mesh(S(.042), rosy, 0, -.045, .292, { to: head, s: [1.1, .95, .9] });
    mesh(taper([[-.075, .018, -.012], [-.04, -.012, .004], [0, -.02, .008], [.04, -.012, .004], [.08, .024, -.014]], t => .0085 * Math.sin(Math.PI * (t * .8 + .1)) + .002, 20, 8), std(0x9a3324, .5), 0, -.118, .272, { to: head });
    mesh(new RoundedBoxGeometry(.026, .022, .012, 2, .005), eyeW, .012, -.146, .276, { to: head });
    for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1; mesh(S(.0065, 6, 5), std(0xd98a62, .7), s * (.085 + (i >> 1) * .026), -.035 - ((i * 7) % 3) * .012, .268 - (i >> 1) * .012, { to: head, cast: false }); }
  }
  const irisM = new THREE.MeshPhysicalMaterial({ roughness: .15, clearcoat: 1, map: canvasTex(128, 128, (g, w) => { const q = g.createRadialGradient(64, 78, 6, 64, 64, 62); q.addColorStop(0, bearded ? '#b98250' : '#b9f27c'); q.addColorStop(.55, bearded ? '#6e4224' : '#4fae3c'); q.addColorStop(1, bearded ? '#2b160b' : '#17491f'); g.fillStyle = q; g.fillRect(0, 0, w, w); g.strokeStyle = bearded ? 'rgba(255,220,170,.25)' : 'rgba(230,255,190,.35)'; for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; g.beginPath(); g.moveTo(64 + Math.cos(a) * 22, 64 + Math.sin(a) * 22); g.lineTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50); g.stroke(); } }) });
  const shine = new THREE.MeshBasicMaterial({ color: new THREE.Color(.95, .95, .95) }), eyes = [], brows = [], ears = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * .112, .025, .232); e.rotation.y = s * .3; e.scale.set(1, 1.2, .6); head.add(e);
    mesh(S(.082), eyeW, 0, 0, 0, { to: e, cast: false });
    const ball = new THREE.Group(); ball.userData.dyn = true; e.add(ball); const disc = (r, z, m, x = 0, y = 0) => { // gömbsüveg: követi a szemgolyó ívét
      const g = new THREE.SphereGeometry(z, 28, 8, 0, 6.2832, 0, Math.asin(r / z)).rotateX(Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) g.attributes.uv.setXY(i, .5 + P.getX(i) / r / 2, .5 + P.getY(i) / r / 2); return mesh(g, m, 0, 0, 0, { to: ball, cast: false, r: [-Math.asin(y / z), Math.asin(x / z), 0] }); };
    disc(.057, .0832, irisM); disc(.036, .084, dark); disc(.015, .0848, shine, .02, .022); disc(.0075, .0848, shine, -.018, -.018);
    const lid = mesh(new THREE.SphereGeometry(.0855, 28, 14, 0, 6.2832, 0, Math.PI / 2), skin, 0, 0, 0, { to: e, cast: false }); lid.userData.dyn = true;
    const lash = mesh(taper([[-.08, 0, .035], [-.045, 0, .073], [0, 0, .088], [.045, 0, .073], [.08, 0, .035]], () => .0055, 18, 6), dark, 0, 0, 0, { to: e, cast: false }); lash.userData.dyn = true; eyes.push({ ball, lid, lash });
    const b = mesh(taper(bearded ? [[-.062, -.006, -.012], [0, .012, .006], [.062, -.006, -.014]] : [[-.05, -.006, -.008], [0, .014, .006], [.05, -.004, -.01]], t => (bearded ? .02 : .016) * Math.sin(Math.PI * (t * .8 + .1)) + .003, 12, 8), hairM, s * .118, .15, bearded ? .256 : .25, { to: head }); b.userData.dyn = true; brows.push(b);
    const ear = new THREE.Group(); ear.position.set(s * .275, -.02, -.02); ear.userData.dyn = true; head.add(ear); ears.push(ear);
    mesh(taper([[0, 0, 0], [s * .09, .03, -.01], [s * .19, .1, -.03], [s * .25, .17, -.05]], t => .078 * Math.pow(1 - t, .75) + .006, 16, 14), skin, 0, 0, 0, { to: ear, s: [1, 1, .55] }); mesh(taper([[0, 0, 0], [s * .08, .028, 0], [s * .15, .08, -.012]], t => .045 * (1 - t) + .004, 12, 10), rosy, s * .02, .003, .022, { to: ear, s: [1, 1, .45], cast: false });
  }
  if (bearded) {
    // rövid haj a sapka alatt: magas homlok, oldalt a szakállba futó pajesz
    mesh(fluff(new THREE.SphereGeometry(.3, 64, 40, 0, Math.PI, 0, Math.PI * .66), .014, 60), hairM, 0, 0, -.012, { to: head, r: [0, Math.PI, 0], s: [1.05, .96, 1] });
    for (const s of [-1, 1]) mesh(fluff(taper([[s * .25, .15, .08], [s * .285, .07, .085], [s * .29, 0, .09], [s * .278, -.06, .1]], t => .034 * (1 - t * .3), 20, 14), .014, 60), hairM, 0, 0, 0, { to: head, s: [1, 1, 1] });
  } else {
    // göndör haj a sapka alatt
    const lock = (pts, r) => mesh(taper(pts, t => r * Math.pow(Math.sin(Math.PI * (.22 + t * .78)), .8) + .003, 18, 12), hairM, 0, 0, 0, { to: head });
    lock([[-.1, .2, .2], [-.03, .165, .262], [.05, .13, .275], [.115, .125, .262]], .046); lock([[-.05, .21, .2], [-.09, .165, .247], [-.15, .125, .24], [-.19, .115, .205]], .042); lock([[.07, .21, .2], [.13, .17, .235], [.2, .12, .2], [.225, .085, .17]], .044);
    for (const s of [-1, 1]) { lock([[s * .24, .14, .1], [s * .275, .06, .1], [s * .285, -.02, .1], [s * .262, -.06, .125]], .042); lock([[s * .25, .1, -.08], [s * .285, .0, -.1], [s * .28, -.1, -.1], [s * .31, -.135, -.09]], .06); }
    mesh(new THREE.SphereGeometry(.3, 32, 20, 0, Math.PI, 0, Math.PI * .6), hairM, 0, 0, -.012, { to: head, r: [0, Math.PI, 0], s: [1.05, .96, 1] }); // tarkó
    for (let i = 0; i < 6; i++) { const a = Math.PI * (.72 + i / 5 * .56), x = Math.sin(a), z = Math.cos(a); lock([[x * .27, .03, z * .27], [x * .305, -.07, z * .3], [x * .285, -.15, z * .285], [x * .33, -.185, z * .33]], .062); }
  }

  // --- sapka: puha, saját tehetetlensége van ---
  const hat = new THREE.Group(); if (bearded) { hat.position.set(0, .178, -.035); hat.rotation.set(-.24, 0, -.05); } else { hat.position.set(0, .155, -.025); hat.rotation.set(-.17, 0, -.05); } hat.userData.dyn = true; head.add(hat);
  mesh(fluff(new THREE.TorusGeometry(.262, .056, 16, 56), .045), white, 0, 0, 0, { to: hat, r: [Math.PI / 2, 0, 0] });
  const RINGS = 20, RAD = 26, HL = .66, cone = new THREE.CylinderGeometry(1, 1, 1, RAD, RINGS, true), coneM = mesh(cone, red, 0, 0, 0, { to: hat }); coneM.userData.dyn = true; coneM.frustumCulled = false;
  const pom = mesh(fluff(S(.085, 32, 24), .06, 34), white, 0, 0, 0, { to: hat }); pom.userData.dyn = true;
  const bend = { x: -.5, z: -1.25, vx: 0, vz: 0 }, q = new THREE.Quaternion(), ax = V(0, 0, 0), c = V(0, 0, 0), v = V(0, 0, 0), up = V(0, 0, 0);
  const shapeHat = () => { const P = cone.attributes.position, N = cone.attributes.normal, l = Math.hypot(bend.x, bend.z) || 1e-4; ax.set(bend.x / l, 0, bend.z / l); c.set(0, -.01, 0);
    for (let i = 0; i <= RINGS; i++) { const t = i / RINGS; q.setFromAxisAngle(ax, l * Math.pow(t, 1.5)); if (i) c.add(up.set(0, HL / RINGS, 0).applyQuaternion(q)); const r = .262 * Math.pow(1 - t, .78) + .03 + Math.sin(t * 22) * .006 * (1 - t); // felül a csúcs
      for (let j = 0; j <= RAD; j++) { const k = (RINGS - i) * (RAD + 1) + j, a = j / RAD * 6.2832; v.set(Math.sin(a) * r, 0, Math.cos(a) * r).applyQuaternion(q).add(c); P.setXYZ(k, v.x, v.y, v.z); v.set(Math.sin(a), .38, Math.cos(a)).normalize().applyQuaternion(q); N.setXYZ(k, v.x, v.y, v.z); } }
    P.needsUpdate = N.needsUpdate = true; pom.position.copy(c).add(up.set(0, .05, 0).applyQuaternion(q)); };

  // --- végtagok ---
  const legs = [0, 1].map(() => limb(root, stripes, stripes, LEG, .068, .058, stripes)), arms = [0, 1].map(() => limb(body, green, green, ARM, .06, .05));
  const shoes = [0, 1].map(() => { const g = new THREE.Group(); g.userData.dyn = true; root.add(g); mesh(taper([[0, 0, -.085], [0, -.005, .0], [0, -.012, .09], [0, .01, .17], [0, .075, .205], [0, .115, .17]], t => t < .55 ? mix(.066, .076, Math.sin(t / .55 * Math.PI)) : mix(.066, .012, (t - .55) / .45), 26, 16), shoeM, 0, 0, 0, { to: g, s: [1, .86, 1] }); mesh(S(.066, 18, 14), shoeM, 0, 0, -.085, { to: g, s: [1, .86, 1] }); mesh(S(.03, 14, 10), goldMat, 0, .115, .15, { to: g }); mesh(fluff(new THREE.TorusGeometry(.066, .028, 10, 28), .025), white, 0, .07, -.02, { to: g, r: [Math.PI / 2, 0, 0] }); return g; });
  const mitts = [-1, 1].map(s => { const g = new THREE.Group(); g.userData.dyn = true; body.add(g); mesh(S(.062, 20, 16), red, 0, -.03, 0, { to: g, s: [.85, 1.05, .95] }); mesh(S(.027, 14, 10), red, -s * .045, -.012, .025, { to: g, s: [.9, 1.3, .9] }); mesh(fluff(new THREE.TorusGeometry(.05, .024, 10, 24), .02), white, 0, .022, 0, { to: g, r: [Math.PI / 2, 0, 0] }); return g; });
  bake(root); root.scale.setScalar(SCALE);

  // --- mozgás ---
  const gait = new Gait(), hip = [V(0, 0, 0), V(0, 0, 0)], foot = [V(-.1, ANKLE, 0), V(.1, ANKLE, 0)], pitch = [0, 0], fyaw = [0, 0], hand = [V(-.25, .4, .05), V(.25, .4, .05)], shoulder = [V(-.155, .645, 0), V(.155, .645, 0)], want = V(0, 0, 0), pole = V(0, 0, 0), dir = V(0, 0, 0);
  const inv = new THREE.Matrix4(), cur = { y: 0, vy: 0, squash: 0, vs: 0, lean: 0, roll: 0, twist: 0, headX: 0, headY: 0, gx: 0, gy: 0, lid: 0 }; let yaw = Math.PI, mode = '', climb = 0, happy = 0, ouch = 0, blinkAt = 2, blink = 0, idle = 0;
  return { root, head, gait, onStep: null, get planted() { return gait.feet.map(f => f.planted); },
    land(v = 8) { cur.vs -= Math.min(5, 1.5 + v * .3); }, react(k) { if (k === 'ouch') ouch = .7; else happy = 1.1; },
    /**
     * o.yaw: merre nézzen; o.base: a talaj elfordulása; o.move: [dx, dz] a talajhoz képest megtett út ebben a rendszerben;
     * o.climb: a kötélen megtett út; o.rope: [érintő, fel] a kötél iránya; o.ground(x): talajmagasság a láb alatt.
     */
    pose(name, dt, { yaw: wy = yaw, base = 0, move = [0, 0], turn = 0, vy = 0, sneak = 0, t = 0, climbed = 0, rope = [0, 1], ground = null } = {}) {
      const walk = name === 'walk', dy = wrap(wy - yaw); yaw += dy * (1 - Math.exp(-dt * (name === 'climb' ? 22 : 13))); root.rotation.y = yaw; const rel = wrap(yaw - base);
      const toLocal = (o, x, y, z) => o.set((x * Math.cos(rel) - z * Math.sin(rel)) / SCALE, y / SCALE, (x * Math.sin(rel) + z * Math.cos(rel)) / SCALE);
      if (name !== mode) { if (walk) { gait.reset(rel); const keep = mode === 'air' || mode === 'cheer'; if (keep) gait.speed = Math.hypot(...move) / Math.max(dt, .004); } mode = name; }
      happy = Math.max(0, happy - dt); ouch = Math.max(0, ouch - dt);
      let bob = 0, lean = 0, roll = 0, twist = 0, run = 0, headX = 0, headY = 0, handRate = 16;
      const tgt = [V(0, 0, 0), V(0, 0, 0)];
      if (walk) {
        gait.step(move[0], move[1], dt, rel, { high: sneak, turn }); run = gait.run; if (gait.landed && gait.moving) this.onStep?.(run);
        const moving = gait.moving ? 1 : 0, ph = (gait.phase - gait.duty / 2) * Math.PI * 4, sw = Math.sin((gait.phase - gait.duty / 2) * Math.PI * 2 + Math.PI / 2);
        idle = moving ? 0 : idle + dt; bob = moving ? -Math.cos(ph) * mix(.012, .034, run) - .012 - sneak * .035 : Math.sin(t * 2.1) * .006; lean = moving ? mix(.06, .24, run) + sneak * .14 : 0; roll = moving * sw * mix(.05, .035, run); twist = moving * sw * mix(.1, .2, run);
        gait.feet.forEach((g, i) => { let y = g.y; if (ground) y += ground(g.x, g.z); toLocal(foot[i], g.x, y, g.z); foot[i].y += ANKLE + Math.max(0, g.pitch) * .055; pitch[i] = g.pitch; fyaw[i] = wrap(g.yaw - rel);
          const s = i ? 1 : -1, o = toLocal(V(0, 0, 0), gait.feet[1 - i].x, 0, gait.feet[1 - i].z).z; // a kar az ellentétes lábbal leng
          if (sneak && moving) tgt[i].set(s * .15, .6 + Math.sin(ph / 2 + i * Math.PI) * .03, .27); else if (moving) tgt[i].set(s * mix(.25, .2, Math.max(0, o * 3)), mix(.4, .5, run) + Math.max(0, o) * .45, mix(.05, .08, run) + o * mix(.6, .95, run)); else { const w = Math.sin(t * 2.1 + i) * .006; tgt[i].set(s * .245, .37 + w, .07); } });
        if (!moving) { const k = idle % 9; if (k > 3 && k < 5.2) { headX = -.38; headY = .12; } else if (k > 6.4 && k < 7.3) headY = -.55; else if (k > 7.3 && k < 8.4) headY = .55; if (k > 3.2 && k < 5) tgt[1].set(.13, .78, .27); } // felnéz a csillagra, körülles
        else { headY = -twist * .6; headX = -lean * .75; if (sneak) headY += Math.sin(t * 1.7) * .3; }
        if (happy > 0 && !moving) for (const i of [0, 1]) tgt[i].set((i ? 1 : -1) * .3, .92, .1);
      } else if (name === 'climb') {
        climb += climbed / .62; bob = Math.abs(Math.sin(climb * Math.PI * 2)) * .012; lean = .05; const side = -rope[0], sl = Math.atan2(side, rope[1]) * .4; roll = -sl + Math.sin(climb * Math.PI * 2) * .07; twist = Math.sin(climb * Math.PI * 2) * .1; headX = -.32; headY = Math.sin(t * .6) * .15; handRate = 60;
        for (const i of [0, 1]) { const s = i ? 1 : -1, h = grip(climb + i * .5), g = grip(climb + .5 + i * .5); const hs = (.26 + h.s) , fs = (-.4 + g.s); tgt[i].set((side * hs + s * .03) / SCALE, (.6 + rope[1] * hs) / SCALE, .265 - h.lift * .07); const fk = Math.min(1, dt * 40); want.set((side * fs * .55 + s * .07) / SCALE, (.6 + rope[1] * fs) / SCALE, .2 - g.lift * .06); foot[i].lerp(want, fk); pitch[i] = mix(pitch[i], .55, fk); fyaw[i] = mix(fyaw[i], s * .45, fk); }
      } else {
        const air = name === 'air', rise = Math.max(-1, Math.min(1, vy / 7)), hug = name === 'hug', ch = name === 'cheer', hop = ch ? Math.abs(Math.sin(t * 5.2)) : 0; bob = hop * .2; lean = air ? .1 : 0; headX = air ? -.12 * rise : hug ? .12 : -.12; roll = ch ? Math.sin(t * 5.2) * .06 : 0;
        for (const i of [0, 1]) { const s = i ? 1 : -1, k = Math.min(1, dt * 15);
          if (air) want.set(s * .1, rise > 0 ? (i ? .22 : .06) : .05 + (i ? .03 : 0), rise > 0 ? (i ? .13 : -.17) : (i ? .1 : -.04)); else if (hug) want.set(s * .12, .16 + Math.sin(t * 2 + i) * .01, .16); else want.set(s * .1, ANKLE + hop * .17, 0);
          foot[i].lerp(want, ch ? 1 : k); pitch[i] = mix(pitch[i], air ? (rise > 0 ? .75 : -.25) : hug ? -.2 : hop * .5, k); fyaw[i] = mix(fyaw[i], s * .12, k);
          if (air) tgt[i].set(s * (.29 + (rise < 0 ? .05 : 0)), .72 + .22 * rise * (i ? 1 : .5) + (rise < 0 ? Math.sin(t * 26 + i * 2) * .05 : 0), .1); else if (hug) tgt[i].set(s * .2, .66, .27); else tgt[i].set(s * (.24 + Math.sin(t * 10.4) * .04), .98, .06); }
      }
      // rugós test: földet éréskor összenyomódik, ugráskor megnyúlik
      cur.vs += (-cur.squash * 210 - cur.vs * 17) * dt; cur.squash = Math.max(-.24, Math.min(.16, cur.squash + cur.vs * dt)); const st = cur.squash + (name === 'air' ? Math.max(-.02, Math.min(.07, vy * .008)) : 0);
      cur.y = damp(cur.y, bob, name === 'cheer' ? 60 : 26, dt); cur.lean = damp(cur.lean, lean, 11, dt); cur.roll = damp(cur.roll, roll, 16, dt); cur.twist = damp(cur.twist, twist, 18, dt);
      body.position.y = cur.y + Math.min(0, cur.squash) * .35; body.position.z = -Math.sin(cur.lean) * HIP; body.rotation.set(cur.lean, cur.twist, cur.roll, 'YXZ'); body.scale.set(1 - st * .55, 1 + st, 1 - st * .55); body.updateMatrix();
      for (const i of [0, 1]) { const s = i ? 1 : -1; hip[i].set(s * .085, HIP, 0).applyMatrix4(body.matrix); pole.set(Math.sin(fyaw[i]) * .7 + s * .12, .05, 1); legs[i](hip[i], foot[i], pole); shoes[i].position.copy(foot[i]).add(dir.set(0, -.012, 0)); shoes[i].rotation.set(pitch[i], fyaw[i], 0, 'YXZ');
        hand[i].lerp(tgt[i], 1 - Math.exp(-dt * handRate)); if (name === 'climb') { want.copy(tgt[i]).applyMatrix4(inv.copy(body.matrix).invert()); hand[i].copy(want); } pole.set(s * .9, -.55, -.55); arms[i](shoulder[i], hand[i], pole); mitts[i].position.copy(hand[i]); dir.subVectors(shoulder[i], hand[i]).normalize(); mitts[i].quaternion.setFromUnitVectors(want.set(0, 1, 0), dir); }
      // fej, tekintet, pislogás
      cur.headX = damp(cur.headX, headX, 7, dt); cur.headY = damp(cur.headY, headY, 7, dt); head.rotation.set(cur.headX, cur.headY, -cur.roll * .8 + Math.sin(t * 1.1) * .02, 'YXZ'); head.position.y = .95 + cur.squash * .12;
      cur.gx = damp(cur.gx, walk && run > .2 ? wrap(dy) * .3 : headY * .5 + Math.sin(t * .9) * .1, 9, dt); cur.gy = damp(cur.gy, headX * .5 + (name === 'air' && vy < -2 ? .3 : 0), 9, dt);
      if (t > blinkAt) { blink = .16; blinkAt = t + 1.8 + Math.random() * 3.2; } blink = Math.max(0, blink - dt); const shut = ouch > .15 ? 1 : blink > 0 ? Math.sin(blink / .16 * Math.PI) : 0; cur.lid = damp(cur.lid, shut, 40, dt);
      const lidA = mix(bearded ? -.62 : -.8, .98, cur.lid); eyes.forEach((e, i) => { e.ball.rotation.set(cur.gy, cur.gx, 0); e.lid.rotation.x = lidA; e.lash.rotation.x = lidA; const s = i ? 1 : -1, wow = name === 'air' ? .02 : 0; brows[i].position.y = .138 + wow + (happy > 0 ? .02 : 0) - (ouch > 0 ? .02 : 0) + (sneak ? -.012 : 0); brows[i].rotation.z = s * (ouch > 0 ? -.35 : sneak ? .3 : happy > 0 ? -.12 : .06); });
      const tw = Math.max(0, Math.sin(t * .83)) ** 40; ears.forEach((e, i) => { const s = i ? 1 : -1; e.rotation.z = s * (tw * .25 - vy * .025 - run * .12 + Math.sin((gait.phase) * 12.566) * .06 * run); });
      // sapka rugója
      const rx = -.45 - run * .55, rz = -1.25, lag = Math.max(.15, Math.min(1.5, 1 + vy * .07)), ix = rx * lag + cur.vs * .1, iz = rz * lag + wrap(dy) * .8 + cur.vs * .1, n = 2, h = dt / n; for (let i = 0; i < n; i++) { bend.vx += ((ix - bend.x) * 95 - bend.vx * 8) * h; bend.vz += ((iz - bend.z) * 95 - bend.vz * 8) * h; bend.x += bend.vx * h; bend.z += bend.vz * h; } shapeHat();
      sack.rotation.set(cur.vs * .03, 0, .1 - cur.roll * 1.5); } };
}
