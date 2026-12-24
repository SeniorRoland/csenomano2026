import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { surface, canvasTex, fbm, noise, hash, std, fabric, mesh, lathe, taper, rng, glow, softDot, V, bake } from './util.js';
import { twigGeometry, twigMaterial } from './tree.js';

const W = 34, D = 28, H = 30; // fél szélesség, fél mélység, magasság
const box = (w, h, d, r = 0.12) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));

function materials() {
  const M = {};
  M.floor = new THREE.MeshStandardMaterial({ ...surface(1024, 1024, (u, v) => {
    const rows = 8, r = Math.floor(v * rows), off = hash(r, 7), uu = (u * 2 + off) % 2, plank = Math.floor(uu), t = hash(r * 13 + plank, 3);
    const e = Math.min((v * rows) % 1, 1 - (v * rows) % 1) * 0.5, eu = Math.min(uu % 1, 1 - uu % 1) * 4, gap = Math.min(1, Math.min(e, eu) * 26);
    const g = fbm(u + t, v, 6, 96, 4), k = fbm(u + t * 3, v, 3, 24, 3), ring = Math.sin((k * 9 + v * 40) * 2) * .5 + .5, s = (0.62 + t * .3) * (0.72 + g * .42 + ring * .08) * (0.35 + 0.65 * gap);
    return [150 * s, 88 * s, 48 * s, gap * .5 + g * .12, 0.26 + g * .3 + (1 - gap) * .4];
  }, { repeat: [4, 3.4], bump: 2.2 }) });
  M.wall = new THREE.MeshStandardMaterial({ ...surface(512, 512, (u, v) => {
    const f = (a, b) => { const x = ((a % 1) + 1) % 1 - .5, y = ((b % 1) + 1) % 1 - .5, an = Math.atan2(y, x), d = Math.hypot(x, y * .8); return Math.max(.3 + .09 * Math.cos(an * 6) - d, .07 - Math.abs(d - .4 - .04 * Math.cos(an * 8))); };
    const m = Math.max(f(u, v), f(u + .5, v + .5)) , p = Math.min(1, Math.max(0, m * 22)), inner = Math.sin(m * 90) > .2 ? .82 : 1, w = fbm(u, v, 128, 128, 2);
    const a = 1 - p * .0; return [(84 + p * 17 * inner) * a * (.9 + w * .2), (22 + p * 10 * inner) * (.9 + w * .2), (25 + p * 5 * inner) * (.9 + w * .2), p * .35 + w * .15, .88 - p * .38];
  }, { repeat: [9, 3], bump: 1.4 }) });
  M.brick = new THREE.MeshStandardMaterial({ ...surface(512, 512, (u, v) => {
    const r = Math.floor(v * 10), x = u * 5 + (r % 2) * .5, c = Math.floor(x), fx = x % 1, fy = (v * 10) % 1, e = Math.min(Math.min(fx, 1 - fx) * 2, Math.min(fy, 1 - fy)), n = fbm(u, v, 32, 32, 4);
    const b = Math.min(1, Math.max(0, (e - .05 - n * .05) * 14)), t = .6 + hash(r, c % 5) * .5; const q = t * (.6 + n * .7);
    return b > .5 ? [142 * q, 68 * q, 48 * q, .5 + n * .35, .9] : [118 * (.6 + n * .5), 106 * (.6 + n * .5), 95 * (.6 + n * .5), n * .15, .98];
  }, { repeat: [2, 2], bump: 3.5 }) });
  M.wood = new THREE.MeshStandardMaterial({ ...surface(512, 512, (u, v) => { const g = fbm(u, v, 64, 4, 4), k = Math.sin((fbm(u, v, 4, 2, 2) * 8 + u * 12) * 3) * .5 + .5, s = .55 + g * .5 + k * .15; return [92 * s, 48 * s, 26 * s, g * .15, .32 + g * .22]; }, { bump: 1.5 }) });
  M.marble = new THREE.MeshStandardMaterial({ ...surface(512, 512, (u, v) => { const n = fbm(u, v, 4, 4, 6), l = Math.pow(1 - Math.abs(Math.sin((u * 2 + v * 2 + n * 3) * Math.PI)), 7), s = 1 - l * .38 - n * .1; return [236 * s, 229 * s, 217 * s, 0, .2 + n * .15]; }, { bump: 0 }) });
  M.leather = new THREE.MeshStandardMaterial({ ...surface(512, 512, (u, v) => { const n = fbm(u, v, 48, 48, 3), k = fbm(u, v, 5, 5, 3); const s = .75 + n * .2 + k * .25; return [30 * s, 62 * s, 52 * s, n * .5, .8]; }, { repeat: [2, 2], bump: 1.6 }) });
  M.knit = new THREE.MeshStandardMaterial({ ...surface(256, 256, (u, v) => { const x = u * 16, y = v * 20 + Math.abs((x % 1) - .5) * 1.2, s = Math.abs(Math.sin(y * Math.PI)) * (.4 + .6 * Math.sin((x % 1) * Math.PI)); const q = .65 + s * .4; return [232 * q, 222 * q, 202 * q, s, .95]; }, { repeat: [3, 3], bump: 4 }) });
  M.cream = std(0xe9dfcb, .55); M.gold = std(0xd9a441, .25, 1); M.iron = std(0x17171a, .5, .8); M.dark = std(0x100b08, .95);
  return M;
}

export function flameMaterial(scale = 1) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, k: { value: scale } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vUv; uniform float t,k;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.; a*=.5; } return s; }
      void main(){ vec2 u=vUv; float x=(u.x-.5)*2.; float T=t*1.5+k*13.;
        x+=(fb(vec2(u.x*3.+k,u.y*2.5-T))-.5)*.9*u.y;
        float tongues=.55+.5*fb(vec2(x*3.2+k*5.,T*.55));
        float f=fb(vec2(x*3.5+k*3.,u.y*3.2-T*1.9));
        float shape=(1.-pow(abs(x),2.2))*tongues*1.25-u.y; float v=smoothstep(0.,.55,shape+(f-.5)*.75)*smoothstep(0.,.08,u.y);
        v*=smoothstep(1.,.85,abs(vUv.x-.5)*2.)*smoothstep(1.,.8,u.y);
        vec3 c=mix(vec3(1.1,.13,.01),vec3(2.6,.95,.12),v); c=mix(c,vec3(3.4,2.3,.9),smoothstep(.65,1.,v)*(1.-u.y));
        gl_FragColor=vec4(c*v*.62,v); }` });
}

function gift(w, h, d, paper, ribbon, M) {
  const g = new THREE.Group(); mesh(box(w, h, d, .05), paper, 0, h / 2, 0, { to: g });
  const t = .035, b = Math.min(w, d) * .13;
  mesh(new THREE.BoxGeometry(b, h + t, d + t), ribbon, 0, h / 2, 0, { to: g }); mesh(new THREE.BoxGeometry(w + t, h + t, b), ribbon, 0, h / 2, 0, { to: g });
  const s = Math.min(w, d) * .24;
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + .3; const l = mesh(new THREE.TorusGeometry(s * .62, s * .13, 8, 20), ribbon, Math.cos(a) * s * .55, h + s * .5, Math.sin(a) * s * .55, { to: g, s: [1, .75, 2] }); l.rotation.set(0, -a, 0); }
  mesh(new THREE.SphereGeometry(s * .3, 12, 10), ribbon, 0, h + s * .55, 0, { to: g });
  return g;
}

export function buildRoom(scene) {
  const M = materials(), R = rng(11), room = new THREE.Group(), colliders = [], anim = []; let moonLight; scene.add(room);
  const add = (geo, mat, x, y, z, o) => mesh(geo, mat, x, y, z, { ...o, to: room });
  const blob = (x, z, w, d, op = .6, yaw = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: softDot, color: 0, transparent: true, opacity: op, depthWrite: false })); m.rotation.set(-Math.PI / 2, 0, yaw); m.position.set(x, .06 + colliders.length * .0006, z); m.renderOrder = 1; room.add(m); };
  const solid = (x, z, w, d, h, yaw = 0) => { colliders.push({ x, z, w, d, h, yaw }); blob(x, z, w * 1.7, d * 1.7, .7, yaw); };

  // --- héj ---
  add(new THREE.PlaneGeometry(W * 2, D * 2), M.floor, 0, 0, 0, { r: [-Math.PI / 2, 0, 0], cast: false });
  const ceil = std(0xd8cdb9, .95); add(new THREE.PlaneGeometry(W * 2, D * 2), ceil, 0, H, 0, { r: [Math.PI / 2, 0, 0], cast: false });
  for (let x = -24; x <= 24; x += 12) add(box(1.4, 1.5, D * 2), M.wood, x, H - .7, 0, { cast: false });
  const walls = [[0, -D, W * 2, 0], [0, D, W * 2, Math.PI], [-W, 0, D * 2, Math.PI / 2], [W, 0, D * 2, -Math.PI / 2]];
  for (const [x, z, len, ry] of walls) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; room.add(g);
    const o = { to: g, cast: false };
    mesh(new THREE.PlaneGeometry(len, H), M.wall, 0, H / 2, 0, o);
    mesh(new THREE.BoxGeometry(len, 7.6, .16), M.cream, 0, 3.8, .08, o); mesh(box(len, 1.3, .5), M.cream, 0, .65, .2, o);
    mesh(box(len, .5, .7), M.cream, 0, 7.7, .25, o); mesh(box(len, 1.1, 1.1, .4), M.cream, 0, H - .5, .4, o); mesh(box(len, .35, .5), M.gold, 0, H - 1.4, .2, o);
    const n = Math.round(len / 5.6); for (let i = 0; i < n; i++) { const px = (i + .5) / n * len - len / 2; const f = (w, h, x, y) => mesh(box(w, h, .16, .06), M.cream, px + x, 4.2 + y, .2, o); f(4.2, .2, 0, 2.5); f(4.2, .2, 0, -2.5); f(.2, 5, 2, 0); f(.2, 5, -2, 0); }
  }

  // --- kandalló ---
  const fp = new THREE.Group(); fp.position.set(0, 0, -D); room.add(fp); const F = (geo, mat, x, y, z, o) => mesh(geo, mat, x, y, z, { ...o, to: fp });
  F(new THREE.BoxGeometry(5, 9, 3.4), M.brick, -6, 4.5, 1.7); F(new THREE.BoxGeometry(5, 9, 3.4), M.brick, 6, 4.5, 1.7); F(new THREE.BoxGeometry(17, 3.4, 3.4), M.brick, 0, 9.2, 1.7);
  F(new THREE.BoxGeometry(13, H - 11, 2.4), M.wall, 0, 11 + (H - 11) / 2, 1.2);
  F(new THREE.BoxGeometry(7.2, 8, .1), M.dark, 0, 4, .1); // tűztér
  const soot = std(0x2a1c15, 1); F(new THREE.BoxGeometry(7, .3, 3.2), soot, 0, .15, 1.6);
  for (const s of [-1, 1]) {
    F(box(1.7, 9.6, 1, .1), M.marble, s * 7.4, 5.2, 3.7); F(box(2.2, .9, 1.4), M.marble, s * 7.4, .45, 3.8); F(box(2.2, .7, 1.4), M.marble, s * 7.4, 10, 3.8);
    for (let i = -1; i <= 1; i++) F(new THREE.CylinderGeometry(.14, .14, 7.6, 10), M.cream, s * 7.4 + i * .42, 5.2, 4.2);
    F(box(.7, 7.6, .8), M.marble, s * 3.85, 3.8, 3.5);
  }
  F(box(16.6, 1.3, .9), M.marble, 0, 9.9, 3.6); F(box(8.4, .7, .8), M.marble, 0, 7.8, 3.5); F(box(19, .6, 5), M.wood, 0, 11.1, 2.5); F(box(18, .4, 4.4), M.marble, 0, 10.7, 2.4);
  F(box(18, .5, 7, .15), M.marble, 0, .25, 3.6);
  colliders.push({ x: 0, z: -D + 3.6, w: 18, d: 7, h: 30 });
  for (const s of [-1, 1]) { F(new THREE.CylinderGeometry(.13, .13, 2.4, 10), M.iron, s * 2.4, 1.6, 3); F(new THREE.SphereGeometry(.26, 16, 12), M.gold, s * 2.4, 2.9, 3); }
  const bark = new THREE.MeshStandardMaterial({ ...surface(256, 256, (u, v) => { const n = fbm(u, v, 24, 4, 4); return [70 * n + 12, 46 * n + 8, 30 * n + 5, n, .95]; }, { bump: 4 }), emissive: 0xff3a05, emissiveIntensity: .25 });
  for (const [x, y, z, r, a] of [[0, .85, 1.3, .55, .05], [.3, .8, 2.3, .5, -.08], [-.2, 1.65, 1.8, .48, .22], [.5, 2.1, 1.7, .32, -.45]]) F(new THREE.CylinderGeometry(r, r, 5, 14), bark, x, y, z, { r: [.1, a, Math.PI / 2 + a * .3] });
  const ember = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, .45, .06) }); for (let i = 0; i < 40; i++) F(new THREE.DodecahedronGeometry(.08 + R() * .14), i % 3 ? ember : M.dark, (R() - .5) * 5, .38, .9 + R() * 2, { cast: false });
  const flames = [[0, 3.3, 1.9, 5.4, 5.4, .1], [-.9, 2.8, 1.3, 4.2, 4.4, .55], [1.1, 2.7, 2.3, 3.6, 3.9, .83]].map(([x, y, z, w, h, k]) => F(new THREE.PlaneGeometry(w, h), flameMaterial(k), x, y, z, { cast: false })); flames.forEach(m => m.userData.dyn = true);
  const sparkN = 40, sp = new Float32Array(sparkN * 3), sv = Array.from({ length: sparkN }, () => ({ t: R() * 2, x: 0, y: 1, s: 1 }));
  const sparks = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(sp, 3)), new THREE.PointsMaterial({ map: softDot, color: new THREE.Color(4, 1.4, .25), size: .22, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sparks.frustumCulled = false; fp.add(sparks);
  const fireSpot = new THREE.SpotLight(0xff7a2a, 1, 75, 1.15, .7, 1.6); fireSpot.position.set(0, 3.6, -D + 5.2); fireSpot.target.position.set(0, 6.5, 0); fireSpot.castShadow = true; fireSpot.shadow.mapSize.set(1024, 1024); fireSpot.shadow.bias = -.002; fireSpot.shadow.normalBias = .06; fireSpot.shadow.radius = 6; fireSpot.shadow.camera.near = 2; fireSpot.shadow.camera.far = 60; scene.add(fireSpot, fireSpot.target);
  const firePt = new THREE.PointLight(0xff6a1c, 1, 26, 1.7); firePt.position.set(0, 3, -D + 3.4); scene.add(firePt);
  anim.push((t, dt) => {
    const f = .82 + .13 * Math.sin(t * 9.1) * Math.sin(t * 5.3 + 1) + .16 * (noise(t * 6, 3, 999, 9) - .5) * 2;
    fireSpot.intensity = 1150 * f; firePt.intensity = 85 * f; fireSpot.position.x = Math.sin(t * 7) * .12; bark.emissiveIntensity = .2 + f * .25;
    flames.forEach(m => m.material.uniforms.t.value = t);
    sv.forEach((s, i) => { s.t -= dt; if (s.t < 0) { s.t = 1 + Math.random() * 1.6; s.x = (Math.random() - .5) * 4; s.y = 1; s.s = 2 + Math.random() * 2; } s.y += s.s * dt; sp[i * 3] = s.x + Math.sin(t * 3 + i) * .3; sp[i * 3 + 1] = s.y; sp[i * 3 + 2] = 1.8; }); sparks.geometry.attributes.position.needsUpdate = true;
  });

  // zoknik, gyertyák, girland, óra a párkányon
  const sockCols = [0xa51d22, 0x1f5b3a, 0xb98a35, 0xa51d22], white = fabric(0xf4efe6);
  sockCols.forEach((c, i) => { const g = new THREE.Group(); g.position.set(-5.4 + i * 3.6, 10.3, 5.15); g.rotation.z = (R() - .5) * .12; fp.add(g);
    mesh(taper([[0, 0, 0], [0, -1.2, 0], [0, -2, .02], [.35, -2.55, .05], [1, -2.65, .05]], t => .42 + (t > .55 ? .05 : 0) - Math.max(0, t - .9) * 3, 24, 14), fabric(c), 0, 0, 0, { to: g, s: [1, 1, .6] }); mesh(new THREE.SphereGeometry(.24, 12, 10), fabric(c), .95, -2.65, .03, { to: g, s: [1, .9, .6] });
    mesh(new THREE.CylinderGeometry(.52, .5, .6, 18), white, 0, -.05, 0, { to: g, s: [1, 1, .65] }); });
  const flameM = []; const candle = (p, x, y, z, h, light) => { mesh(new THREE.CylinderGeometry(.3, .32, h, 18), std(0xf6ead0, .5, 0, { emissive: 0xff8a30, emissiveIntensity: .12 }), x, y + h / 2, z, { to: p }); mesh(new THREE.CylinderGeometry(.55, .4, .16, 20), M.gold, x, y + .08, z, { to: p });
    const f = mesh(new THREE.SphereGeometry(.1, 10, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, .8) }), x, y + h + .25, z, { to: p, s: [1, 2.3, 1], cast: false }); const s = glow(0xff9a40, 2.4, .5); s.position.copy(f.position); p.add(s); f.userData.dyn = true; flameM.push([f, s, R() * 9]); };
  [[-8, 1.9], [-7.1, 1.2], [8, 1.6], [7.1, 2.3]].forEach(([x, h]) => candle(fp, x, 11.4, 2.6, h));
  anim.push(t => flameM.forEach(([f, s, p]) => { const k = 1 + .12 * Math.sin(t * 11 + p) + .08 * Math.sin(t * 17 + p * 2); f.scale.y = 2.3 * k; s.material.opacity = .45 * k; }));
  { // girland
    const n = 230, im = new THREE.InstancedMesh(twigGeometry(), twigMaterial(), n), d = new THREE.Object3D(), glowA = new Float32Array(n * 4), bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.1, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3, 1.1) }), 46), berry = new THREE.InstancedMesh(new THREE.SphereGeometry(.24, 14, 12), std(0xc0141c, .2, .4), 24);
    const at = u => V(-9.3 + u * 18.6, 11.35 - Math.abs(Math.sin(u * Math.PI * 3)) * 1.0 + .5, 4.9);
    for (let i = 0; i < n; i++) { const u = i / n; d.position.copy(at(u)); d.rotation.set(R() * 6.3, (R() - .5) * 1.5, (R() < .5 ? 0 : Math.PI) + (R() - .5) * 1.6); d.scale.setScalar(.75 + R() * .3); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, new THREE.Color().setHSL(.36, .45, .3 + R() * .2)); glowA.set([.9, .5, .18, 1], i * 4); }
    im.geometry.setAttribute('aGlow', new THREE.InstancedBufferAttribute(glowA, 4)); im.castShadow = true; fp.add(im);
    for (let i = 0; i < 46; i++) { d.position.copy(at((i + .5) / 46)); d.position.z += .42; d.position.y += (R() - .5) * .5; d.rotation.set(0, 0, 0); d.scale.setScalar(1); d.updateMatrix(); bulbs.setMatrixAt(i, d.matrix); if (i < 24) { d.position.copy(at((i + .3) / 24)); d.position.z += .35; d.position.y -= .25; d.updateMatrix(); berry.setMatrixAt(i, d.matrix); } } fp.add(bulbs, berry);
  }
  // koszorú és kép a kandalló felett
  const frame = (p, w, h, x, y, z, ry, draw) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g); for (const s of [-1, 1]) { mesh(box(w + 1, .5, .4), M.gold, 0, s * h / 2, .2, { to: g }); mesh(box(.5, h + 1, .4), M.gold, s * w / 2, 0, .2, { to: g }); } mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: canvasTex(512, Math.round(512 * h / w), draw), roughness: .5 }), 0, 0, .08, { to: g, cast: false }); };
  const winter = seed => (g, w, h) => { const q = rng(seed); const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#26395c'); s.addColorStop(.55, '#c98a6a'); s.addColorStop(1, '#e6d9d2'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    for (let l = 0; l < 4; l++) { g.fillStyle = ['#7d8fae', '#9fb0c8', '#c5d0de', '#eef1f5'][l]; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, h * (.5 + l * .12) + Math.sin(x * .012 * (l + 1) + seed + l) * h * .06); g.lineTo(w, h); g.fill(); for (let i = 0; i < 9; i++) { const x = q() * w, y = h * (.56 + l * .12), k = h * (.05 + l * .025); g.fillStyle = ['#4d6680', '#3a5563', '#2c4a4c', '#1c3a34'][l]; for (let j = 0; j < 3; j++) { g.beginPath(); g.moveTo(x, y - k * (2.4 - j * .6)); g.lineTo(x - k * (.4 + j * .2), y - k * (1.2 - j * .6)); g.lineTo(x + k * (.4 + j * .2), y - k * (1.2 - j * .6)); g.fill(); } } }
    g.fillStyle = '#5a3524'; g.fillRect(w * .42, h * .66, w * .16, h * .12); g.fillStyle = '#f7f4ef'; g.beginPath(); g.moveTo(w * .39, h * .67); g.lineTo(w * .5, h * .55); g.lineTo(w * .61, h * .67); g.fill(); g.fillStyle = '#ffd070'; g.fillRect(w * .47, h * .7, w * .03, h * .04); g.fillRect(w * .52, h * .7, w * .03, h * .04); };
  frame(fp, 8.5, 6, 0, 18.5, 2.42, 0, winter(3));

  // --- ablak ---
  { const g = new THREE.Group(); g.position.set(-W, 14.5, 2); g.rotation.y = Math.PI / 2; room.add(g); const o = { to: g };
    const night = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 vUv; uniform float t; float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);} float hill(float x,float a,float s){return a+.05*sin(x*7.+s)+.025*sin(x*17.+s*3.);}
      void main(){ vec2 u=vUv; vec3 c=mix(vec3(.05,.1,.24),vec3(.008,.02,.07),u.y); vec2 m=(u-vec2(.7,.78))*vec2(1.25,1.); float d=length(m); c+=vec3(.9,.95,1.1)*smoothstep(.062,.055,d)*(1.-.2*h(floor(m*60.)))+vec3(.12,.18,.32)*exp(-d*7.);
        float st=step(.9975,h(floor(u*vec2(150.,180.)))); c+=st*.5*u.y;
        for(int i=0;i<3;i++){ float f=float(i); float y=hill(u.x,.34-f*.1,f*2.3); float tr=0.; float cx=u.x*(16.-f*4.); float id=floor(cx); float hh=(.05+.05*h(vec2(id,f)))*(1.+f*.5); tr=hh*(1.-abs(fract(cx)-.5)*2.3); vec3 sn=mix(vec3(.07,.11,.2),vec3(.16,.22,.36),f*.5); if(u.y<y+tr) c=vec3(.012,.025,.045)*(1.+f*.4); if(u.y<y) c=sn*(.7+.6*u.y); }
        vec2 q=(u-vec2(.3,.2))*vec2(1.25,1.); if(abs(q.x)<.07&&q.y>0.&&q.y<.06) c=vec3(.05,.03,.03); if(q.y>.055&&q.y<.12-abs(q.x)*.7) c=vec3(.2,.26,.4); vec2 w=abs(q-vec2(0.,.028)); w.x=abs(w.x-.03); if(w.x<.012&&w.y<.014) c=vec3(1.6,.9,.3);
        for(int i=0;i<5;i++){ float f=float(i); float s=9.+f*6.; vec2 p=u*s; p.y+=t*(1.5+.3*f); p.x+=sin(t*.5+f)*.4+f*3.; vec2 id=floor(p); vec2 o=vec2(h(id),h(id+7.))*.7+.15; float r=.05+.05*h(id+3.); c+=vec3(.6,.7,.85)*smoothstep(r,0.,length(fract(p)-o))*step(.45,h(id+11.))*(.9-f*.1); }
        gl_FragColor=vec4(c,1.); }` });
    mesh(new THREE.PlaneGeometry(13, 15.4), night, 0, 0, .1, { ...o, cast: false }); anim.push(t => night.uniforms.t.value = t);
    mesh(new THREE.PlaneGeometry(13, 15.4), new THREE.MeshPhysicalMaterial({ color: 0x223344, transparent: true, opacity: .12, roughness: .05 }), 0, 0, .3, { ...o, cast: false });
    for (const s of [-1, 1]) { mesh(box(1, 17.4, 1.1), M.cream, s * 7, 0, .5, o); mesh(box(15, 1, 1.1), M.cream, 0, s * 8.2, .5, o); }
    mesh(box(.45, 15.4, .5), M.cream, 0, 0, .4, o); for (const y of [-3.8, 0, 3.8]) mesh(box(13, .35, .45), M.cream, 0, y, .4, o); mesh(box(16.5, .6, 2.4), M.cream, 0, -8.7, 1.1, o);
    const velvet = std(0x2a6048, .85, 0, { side: THREE.DoubleSide });
    for (const s of [-1, 1]) { const c = new THREE.PlaneGeometry(5.6, 23, 60, 20), P = c.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), tie = 1 - .5 * Math.exp(-Math.pow((y + 4) / 4, 2)); P.setX(i, (x + s * 2.8) * tie - s * 2.8 + (1 - tie) * s * .6); P.setZ(i, Math.sin(x * 6.2) * .38 * tie + Math.sin(x * 2.1 + y * .1) * .15); } c.computeVertexNormals(); mesh(c, velvet, s * 8.4, -2.2, 1.7, o); mesh(new THREE.TorusGeometry(1.35, .14, 8, 24), M.gold, s * 9.7, -6.2, 1.7, { ...o, r: [Math.PI / 2, 0, 0], s: [1, .5, 1] }); }
    mesh(new THREE.CylinderGeometry(.22, .22, 25, 14), M.gold, 0, 9.7, 1.7, { ...o, r: [0, 0, Math.PI / 2] });
    candle(g, -3, -8.4, 1.3, 1.5); candle(g, 3, -8.4, 1.3, 1.1);
    const moon = new THREE.SpotLight(0x7fa6ff, 5200, 90, .52, .35, 1.7); moon.position.set(-W - 9, 25, 6); moon.target.position.set(-2, 3, 1); moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024); moon.shadow.bias = -.002; moon.shadow.normalBias = .06; moon.shadow.camera.near = 6; moon.shadow.camera.far = 70; scene.add(moon, moon.target); moonLight = moon;
  }

  // --- kanapé, fotel, asztalok ---
  const cushion = (g, w, h, d, x, y, z, mat, r = .5, rot) => { const q = new RoundedBoxGeometry(w, h, d, 6, Math.min(r, h / 2.05, d / 2.05)), P = q.attributes.position; for (let i = 0; i < P.count; i++) { const a = P.getX(i) / w * 2, b = P.getZ(i) / d * 2, c = P.getY(i) / h * 2; P.setY(i, P.getY(i) + Math.sign(c) * .16 * (1 - a * a) * (1 - b * b)); } q.computeVertexNormals(); return mesh(q, mat, x, y, z, { to: g, r: rot }); };
  const sofa = (seats, mat) => { const g = new THREE.Group(), w = seats * 4.6; cushion(g, w + 2.6, 1.8, 6.6, 0, 1.7, 0, mat, .4); cushion(g, w + 2.4, 6, 1.7, 0, 4.4, -2.8, mat, .7);
    for (const s of [-1, 1]) { cushion(g, 1.7, 3.2, 6.6, s * (w / 2 + .9), 3.2, 0, mat, .7); mesh(new THREE.CylinderGeometry(.85, .85, 6.5, 24), mat, s * (w / 2 + .95), 4.7, .05, { to: g, r: [Math.PI / 2, 0, 0] }); for (const z of [-2.6, 2.6]) mesh(new THREE.CylinderGeometry(.28, .16, .9, 12), M.wood, s * (w / 2 + .6), .45, z, { to: g }); }
    for (let i = 0; i < seats; i++) { const x = (i - (seats - 1) / 2) * 4.6; cushion(g, 4.5, 1.3, 5, x, 3.1, .7, mat, .5); cushion(g, 4.4, 3.6, 1.4, x, 5.2, -1.6, mat, .65, [-.16, 0, 0]); } return g; };
  const red = fabric(0x8e1c22), plaid = new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (g, w) => { g.fillStyle = '#8f1d22'; g.fillRect(0, 0, w, w); for (const [c, a, b] of [['rgba(20,50,35,.65)', 30, 50], ['rgba(20,50,35,.65)', 150, 50], ['rgba(240,225,190,.75)', 110, 6], ['rgba(230,190,90,.7)', 226, 5]]) { g.fillStyle = c; g.fillRect(a, 0, b, w); g.fillRect(0, a, w, b); } }), roughness: .95 });
  const so = sofa(3, M.leather); so.position.set(28.6, 0, 3); so.rotation.y = -Math.PI / 2; room.add(so); solid(28.6, 3, 6.8, 16.6, 5.4);
  cushion(so, 3, 3, 1.1, -5.4, 5.1, -.2, red, .5, [-.3, .2, .12]); cushion(so, 3, 3, 1.1, 5.2, 5.1, -.2, M.knit, .5, [-.3, -.25, -.1]); cushion(so, 2.7, 2.7, 1, 3.2, 4.9, .3, plaid, .45, [-.35, -.1, .15]);
  { const g = new THREE.PlaneGeometry(4.2, 11, 24, 50), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), s = 5.5 - P.getY(i); let y, z; if (s < 3) { y = 3.9 + s * 1.13; z = 1.4 - 2.9 * Math.pow(s / 3, .7) - .9; } else if (s < 4.6) { y = 7.55; z = -2.4 - (s - 3); } else { y = 7.4 - (s - 4.6); z = -4; } P.setXYZ(i, x + Math.sin(s * 1.3) * .1, y + Math.sin(x * 5 + s) * .05, z); } g.computeVertexNormals(); const pm = plaid.clone(); pm.side = THREE.DoubleSide; mesh(g, pm, -1, .05, 0, { to: so }); }
  const ar = sofa(1, red); ar.position.set(-21, 0, -19); ar.rotation.y = .72; room.add(ar); solid(-21, -19, 7.4, 6.8, 5.4, .72); cushion(ar, 2.7, 2.7, 1, .2, 4.9, .1, M.knit, .45, [-.35, .1, .1]);
  const table = (x, z, w, d, h, round) => { const g = new THREE.Group(); g.position.set(x, 0, z); room.add(g); if (round) { mesh(new THREE.CylinderGeometry(w / 2, w / 2, .35, 40), M.wood, 0, h, 0, { to: g }); mesh(lathe([[.2, 0], [1.5, .1], [1.4, .35], [.5, .8], [.3, 1.6], [.55, h * .5], [.3, h * .7], [.7, h]]), M.wood, 0, 0, 0, { to: g }); } else { mesh(box(w, .45, d), M.wood, 0, h, 0, { to: g }); mesh(box(w - .8, .3, d - .8), M.wood, 0, h * .3, 0, { to: g }); for (const a of [-1, 1]) for (const b of [-1, 1]) mesh(lathe([[.22, 0], [.3, .5], [.18, 1], [.34, h * .6], [.34, h]], 14), M.wood, a * (w / 2 - .5), 0, b * (d / 2 - .5), { to: g }); } solid(x, z, w, d, h + .2); return g; };
  const ct = table(20.8, 3, 4.6, 8.5, 3); const porcelain = new THREE.MeshPhysicalMaterial({ color: 0xf5f1ea, roughness: .18, clearcoat: 1 }), cookieM = std(0xb87434, .9), choc = std(0x2c1408, .5);
  const mug = (x, z, c) => { mesh(lathe([[0, 0], [.42, 0], [.5, .1], [.52, 1.05], [.46, 1.05], [.44, .8], [0, .8]]), c, x, 3.22, z, { to: ct }); mesh(new THREE.TorusGeometry(.28, .08, 10, 20), c, x + .6, 3.75, z, { to: ct }); mesh(new THREE.CylinderGeometry(.44, .44, .05, 20), choc, x, 4.12, z, { to: ct }); for (let i = 0; i < 4; i++) mesh(box(.2, .16, .2, .05), porcelain, x + Math.cos(i * 1.7) * .2, 4.2, z + Math.sin(i * 1.7) * .2, { to: ct }); };
  mug(-.6, 2, std(0xa51d22, .25)); mug(.9, 2.7, std(0x1f5b3a, .25)); mesh(lathe([[0, 0], [.8, 0], [1.6, .22], [1.6, .28], [.8, .1], [0, .1]], 36), porcelain, 0, 3.22, -.6, { to: ct });
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = i < 6 ? .85 : .3; mesh(new THREE.CylinderGeometry(.42, .44, .15, 18), cookieM, Math.cos(a) * r, 3.42 + (i > 5 ? .2 : 0), -.6 + Math.sin(a) * r, { to: ct, r: [R() * .2, 0, R() * .2] }); }
  mesh(box(1.9, .3, 2.5, .05), std(0x173a5e, .6), .3, 3.38, -3, { to: ct, r: [0, .3, 0] }); mesh(box(1.7, .26, 2.3, .05), std(0x7b2a1d, .6), .2, 3.66, -3, { to: ct, r: [0, -.1, 0] });
  const lampAt = (x, y, z, I) => { const g = new THREE.Group(); g.position.set(x, y, z); room.add(g); mesh(lathe([[0, 0], [1, 0], [1, .15], [.4, .4], [.8, 1.3], [.65, 2.2], [.18, 2.7], [.12, 3.4], [0, 3.4]]), new THREE.MeshPhysicalMaterial({ color: 0x23483c, roughness: .15, clearcoat: 1 }), 0, 0, 0, { to: g }); mesh(new THREE.CylinderGeometry(1.15, 1.9, 2.4, 36, 1, true), std(0xf2d9a8, .9, 0, { emissive: 0xffb060, emissiveIntensity: .95, side: THREE.DoubleSide }), 0, 4.5, 0, { to: g, cast: false }); if (I) { const l = new THREE.PointLight(0xffb36b, I, 46, 1.7); l.position.set(0, 4.6, 0); g.add(l); } const s = glow(0xffb060, 9, .22); s.position.y = 4.5; g.add(s); };
  table(28.5, 14.5, 4.2, 4.2, 4.4, true); lampAt(28.5, 4.6, 14.5, 420);
  table(-28.5, -21.5, 4, 4, 4.4, true); lampAt(-28.5, 4.6, -21.5, 0);

  // --- könyvespolc és ajtó a hátsó falon ---
  { const g = new THREE.Group(); g.position.set(-14, 0, D - 1.6); g.rotation.y = Math.PI; room.add(g); const o = { to: g }; for (const x of [-7, 0, 7]) mesh(box(.5, 21, 3), M.wood, x, 10.5, 0, o); mesh(box(15.4, .8, 3.6), M.wood, 0, 21.2, 0, o); mesh(new THREE.BoxGeometry(14, 21, .2), M.wood, 0, 10.5, -1.3, o);
    const cols = [0x6b1f1f, 0x1f3f55, 0x2c4a2e, 0x8a6a2f, 0x3b2a4a, 0x7a4a2a, 0x222a33, 0x8d8067].map(c => std(c, .65)); const bg = new THREE.BoxGeometry(1, 1, 1);
    for (let k = 0; k < 6; k++) { const y = .6 + k * 3.4; mesh(box(14, .35, 3), M.wood, 0, y, 0, o); for (const s of [-1, 1]) { let x = .5; while (x < 6.3) { const w = .28 + R() * .4, h = 1.9 + R() * .9; if (R() < .1) { x += .9; continue; } const m = mesh(bg, cols[Math.floor(R() * 8)], s * 3.5 - 3.25 + x + w / 2 - .1, y + .18 + h / 2, .1, { ...o, s: [w, h, 1.9], cast: false }); if (R() < .12) m.rotation.z = -.12; if (R() < .5) mesh(bg, M.gold, m.position.x, y + h * .8, 1.06, { ...o, s: [w * .8, .07, .02], cast: false }); x += w + .02; } } } solid(-14, D - 1.6, 14.6, 3.2, 22); }
  { const g = new THREE.Group(); g.position.set(12, 0, D); g.rotation.y = Math.PI; room.add(g); const o = { to: g }; mesh(new THREE.PlaneGeometry(8, 18), std(0x05070c, 1), 0, 9, .2, { ...o, cast: false }); for (const s of [-1, 1]) mesh(box(1.2, 19, 1), M.cream, s * 4.6, 9.5, .4, o); mesh(box(11.4, 1.4, 1.2), M.cream, 0, 19, .5, o);
    const d = new THREE.Group(); d.position.set(4, 0, .5); d.rotation.y = .42; g.add(d); mesh(box(8, 18, .5), M.wood, -4, 9, 0, { to: d }); for (const [y, h] of [[4.5, 6], [13, 7]]) for (const s of [-1, 1]) mesh(box(2.8, h, .3, .1), M.wood, -4 + s * 1.75, y, .25, { to: d }); mesh(new THREE.SphereGeometry(.4, 18, 14), M.gold, -7.3, 8.5, .7, { to: d });
    const n = 90, im = new THREE.InstancedMesh(twigGeometry(), twigMaterial(), n), q = new THREE.Object3D(), ga = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const a = i / n * 6.283; q.position.set(Math.cos(a) * 1.7, Math.sin(a) * 1.7, R() * .3); q.rotation.set(0, (R() - .5) * 1.2, a + 1.57 + (R() - .5) * 1.4); q.scale.setScalar(.7); q.updateMatrix(); im.setMatrixAt(i, q.matrix); im.setColorAt(i, new THREE.Color().setHSL(.36, .45, .35)); ga.set([.12, .07, .03, 1], i * 4); } im.geometry.setAttribute('aGlow', new THREE.InstancedBufferAttribute(ga, 4)); im.position.set(-4, 13, .5); d.add(im); mesh(new THREE.SphereGeometry(.42, 12, 10), red, -4, 11.3, .9, { to: d }); for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(.5, .16, 8, 18), red, -4 + s * .6, 11.4, .8, { to: d, s: [1.2, .8, 1] }); }

  // --- képek, állóóra ---
  for (const [z, w, h, s] of [[3, 9, 6.5, 8], [-6.5, 4.5, 5.6, 14], [12.5, 4.5, 5.6, 21]]) frame(room, w, h, W - .1, 16.5, z, -Math.PI / 2, winter(s));
  { const g = new THREE.Group(); g.position.set(21, 0, -D + 1.8); room.add(g); const o = { to: g }; mesh(box(4, 3.4, 3), M.wood, 0, 1.7, 0, o); mesh(box(3, 9, 2.4), M.wood, 0, 7.6, 0, o); mesh(box(4, 4.4, 3), M.wood, 0, 14, 0, o); mesh(new THREE.CylinderGeometry(2, 2, .6, 30, 1, false, 0, Math.PI), M.wood, 0, 16.2, .9, { ...o, r: [Math.PI / 2, Math.PI / 2, 0] });
    mesh(new THREE.CircleGeometry(1.55, 40), new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c, w) => { c.fillStyle = '#efe4c8'; c.fillRect(0, 0, w, w); c.translate(128, 128); c.fillStyle = '#2a1a10'; c.font = 'bold 26px Georgia'; c.textAlign = 'center'; c.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => c.fillText(n, Math.sin(i * Math.PI / 6) * 100, -Math.cos(i * Math.PI / 6) * 100)); c.lineCap = 'round'; for (const [a, l, w2] of [[5.98, 52, 8], [5.76, 80, 5]]) { c.lineWidth = w2; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.sin(a) * l, -Math.cos(a) * l); c.stroke(); } }), roughness: .4 }), 0, 14, 1.53, { ...o, cast: false }); mesh(new THREE.TorusGeometry(1.6, .12, 10, 40), M.gold, 0, 14, 1.55, o);
    mesh(new THREE.PlaneGeometry(2, 6.5), M.dark, 0, 7.8, 1.22, { ...o, cast: false }); const p = new THREE.Group(); p.position.set(0, 10.8, 1.35); p.userData.dyn = true; g.add(p); mesh(new THREE.BoxGeometry(.1, 4.6, .05), M.gold, 0, -2.3, 0, { to: p }); mesh(new THREE.CylinderGeometry(.55, .55, .1, 24), M.gold, 0, -4.7, 0, { to: p, r: [Math.PI / 2, 0, 0] }); anim.push(t => p.rotation.z = Math.sin(t * Math.PI) * .1); solid(21, -D + 1.8, 4, 3, 17); }

  // --- szőnyeg ---
  const rug = new THREE.MeshStandardMaterial({ map: canvasTex(1024, 1024, (g, w) => { g.translate(512, 512); const ring = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }; ring(512, '#c9a765'); ring(500, '#6d1a1e'); ring(420, '#d9c79c'); ring(410, '#173c33'); ring(300, '#d9c79c'); ring(290, '#7d2023');
    const orn = (n, r, s, c) => { for (let i = 0; i < n; i++) { g.save(); g.rotate(i / n * 6.283); g.translate(0, -r); g.fillStyle = c; for (let k = 0; k < 6; k++) { g.save(); g.rotate(k * 1.047); g.beginPath(); g.ellipse(0, -s * .55, s * .2, s * .5, 0, 0, 7); g.fill(); g.restore(); } g.restore(); } }; orn(28, 460, 30, '#d9b46c'); orn(20, 355, 42, '#c9973f'); orn(40, 355, 12, '#8d2a2c'); orn(12, 220, 50, '#d9b46c');
    const d = g.getImageData(0, 0, w, w); for (let i = 0; i < d.data.length; i += 4) { const k = .78 + Math.random() * .3; d.data[i] *= k; d.data[i + 1] *= k; d.data[i + 2] *= k; } g.putImageData(d, 0, 0); }), roughness: 1 });
  add(new THREE.CylinderGeometry(15.5, 15.6, .1, 96), rug, 0, .05, 0, { cast: false }); blob(0, 0, 24, 24, .75);

  // --- ajándékok ---
  const paper = (bg, draw) => new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (g, w) => { g.fillStyle = bg; g.fillRect(0, 0, w, w); draw(g, w); }), roughness: .35 });
  const dots = c => g => { g.fillStyle = c; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.beginPath(); g.arc(x * 32 + (y % 2) * 16 + 8, y * 32 + 16, 6, 0, 7); g.fill(); } }, stripes = c => (g, w) => { g.fillStyle = c; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 13, w); }, flakes = c => g => { g.strokeStyle = c; g.lineWidth = 3; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) for (let k = 0; k < 3; k++) { const a = k * 1.047, X = x * 64 + 32 + (y % 2) * 14 - 7, Y = y * 64 + 32; g.beginPath(); g.moveTo(X - Math.cos(a) * 18, Y - Math.sin(a) * 18); g.lineTo(X + Math.cos(a) * 18, Y + Math.sin(a) * 18); g.stroke(); } };
  const papers = [paper('#a3161d', dots('#f0d9a0')), paper('#14502f', flakes('#e8dcb8')), paper('#e9dfc8', stripes('#a3161d')), paper('#1d3c66', flakes('#dfe7f2')), paper('#b8862f', dots('#7a1118')), paper('#e7e1d6', dots('#1f5b3a'))];
  const ribbons = [std(0xe0b04a, .25, .8), std(0xb3151d, .35, .2), std(0xf2ead8, .4), std(0x1f6b42, .35, .2)];
  const spots = [[-.05, 6.4, 3, 2, 2.4], [-.62, 6.6, 2.4, 3, 2.2], [-1.15, 7.2, 3.4, 1.6, 2.6], [-1.75, 6.4, 2.6, 2.6, 2.6], [-2.35, 7.2, 3.2, 2.2, 2.2], [-2.95, 6.3, 2.2, 3.2, 2.2], [2.75, 7.1, 3.4, 1.8, 2.4], [2.2, 6.5, 2.4, 2.4, 2.8], [1.65, 7.1, 3, 2.8, 2.2], [1.15, 6.2, 2.4, 1.9, 2.4], [-.38, 9.1, 1.7, 1.2, 1.5], [-1.48, 9.4, 1.6, 1.5, 1.6], [2.5, 9.5, 1.8, 1.1, 1.8], [1.4, 9.3, 1.5, 1.3, 1.9]];
  spots.forEach(([a, r, w, h, d], i) => { const g = gift(w, h, d, papers[i % 6], ribbons[(i * 3 + 1) % 4]), yaw = a + (R() - .5) * .7; g.position.set(Math.sin(a) * r, .1, Math.cos(a) * r); g.rotation.y = yaw; room.add(g); solid(g.position.x, g.position.z, w, d, h + .1, yaw);
    if (i % 3 === 0) { const g2 = gift(w * .6, h * .55, d * .6, papers[(i + 2) % 6], ribbons[(i + 1) % 4]); g2.position.set(g.position.x, h + .1, g.position.z); g2.rotation.y = yaw + .5; room.add(g2); } });
  // a manó saját kis ajándéka
  const tiny = gift(1.1, .9, 1.1, paper('#f3ead6', flakes('#b3151d')), ribbons[1]); tiny.position.set(Math.sin(-.75) * 10.8, .1, Math.cos(-.75) * 10.8); tiny.rotation.y = -.5; room.add(tiny);
  mesh(new THREE.PlaneGeometry(1.25, .62), new THREE.MeshStandardMaterial({ map: canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#fbf3df'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b3151d'; g.lineWidth = 10; g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = '#5a1a12'; g.textAlign = 'center'; g.font = 'italic bold 54px Georgia'; g.fillText('A kis manónak', w / 2, 118); g.font = 'italic 46px Georgia'; g.fillText('szeretettel', w / 2, 190); }), side: THREE.DoubleSide, roughness: .8 }), .35, .42, .68, { to: tiny, r: [-.12, .08, -.08] });
  solid(tiny.position.x, tiny.position.z, 1.1, 1.1, 1, -.5);

  // lebegő porszemek
  const n = 220, dp = new Float32Array(n * 3); for (let i = 0; i < n; i++) dp.set([(R() - .5) * 50, R() * 24, (R() - .5) * 44], i * 3); const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dp, 3)), new THREE.PointsMaterial({ map: softDot, color: 0xffc890, size: .16, transparent: true, opacity: .3, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(dust); anim.push(t => { dust.rotation.y = t * .008; dust.position.y = Math.sin(t * .15) * .7; });
  bake(room, true);
  return { group: room, staticLights: [fireSpot, moonLight],  colliders, tiny, update: (t, dt) => anim.forEach(f => f(t, dt)) };
}
