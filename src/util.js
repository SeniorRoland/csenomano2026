import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// --- véletlen és zaj ---
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export { hash };
/** Csempézhető értékzaj: px, py a periódus. */
export function noise(x, y, px, py) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), m = (a, n) => ((a % n) + n) % n;
  const a = hash(m(xi, px), m(yi, py)), b = hash(m(xi + 1, px), m(yi, py)), c = hash(m(xi, px), m(yi + 1, py)), d = hash(m(xi + 1, px), m(yi + 1, py));
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(u, v, px, py, oct = 4) { let s = 0, a = 0.5, n = 0; for (let i = 0; i < oct; i++) { s += a * noise(u * px, v * py, px, py); n += a; a *= 0.5; px *= 2; py *= 2; } return s / n; }

/** Képpontonként számolt anyag: fn(u,v) → [r,g,b, magasság, érdesség]. Szín-, normál- és érdességtérképet ad. */
export function surface(w, h, fn, { repeat = [1, 1], bump = 2 } = {}) {
  const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); return [c, g, g.createImageData(w, h)]; };
  const [cc, cg, ci] = mk(), [nc, ng, ni] = mk(), [rc, rg, ri] = mk(), H = new Float32Array(w * h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const p = fn(x / w, y / h), j = i * 4;
    ci.data[j] = p[0]; ci.data[j + 1] = p[1]; ci.data[j + 2] = p[2]; ci.data[j + 3] = 255; H[i] = p[3];
    ri.data[j] = ri.data[j + 1] = ri.data[j + 2] = p[4] * 255; ri.data[j + 3] = 255;
  }
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const dx = (H[y * w + (x + 1) % w] - H[y * w + (x + w - 1) % w]) * bump * w / 256, dy = (H[((y + 1) % h) * w + x] - H[((y + h - 1) % h) * w + x]) * bump * h / 256;
    const l = 1 / Math.hypot(dx, dy, 1), j = i * 4;
    ni.data[j] = (-dx * l * .5 + .5) * 255; ni.data[j + 1] = (dy * l * .5 + .5) * 255; ni.data[j + 2] = (l * .5 + .5) * 255; ni.data[j + 3] = 255;
  }
  cg.putImageData(ci, 0, 0); ng.putImageData(ni, 0, 0); rg.putImageData(ri, 0, 0);
  const t = (c, srgb) => { const q = new THREE.CanvasTexture(c); q.wrapS = q.wrapT = THREE.RepeatWrapping; q.repeat.set(...repeat); q.anisotropy = 8; if (srgb) q.colorSpace = THREE.SRGBColorSpace; return q; };
  return { map: t(cc, true), normalMap: t(nc), roughnessMap: t(rc) };
}
export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

const matCache = new Map();
export const std = (color, roughness = 0.6, metalness = 0, extra) => { if (extra) return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }); const k = [color, roughness, metalness].join(); if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness, metalness })); return matCache.get(k); };
export const fabric = (color, extra) => std(color, 0.92, 0, extra);

export function mesh(geo, mat, x = 0, y = 0, z = 0, o = {}) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
  if (o.r) m.rotation.set(...o.r); if (o.s) Array.isArray(o.s) ? m.scale.set(...o.s) : m.scale.setScalar(o.s);
  m.castShadow = o.cast ?? true; m.receiveShadow = o.receive ?? true;
  if (o.to) o.to.add(m); return m;
}
/** Változó sugarú cső egy görbe mentén. */
export function taper(points, rfn, seg = 24, rad = 12) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => p.isVector3 ? p : new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, seg, 1, rad, false), P = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) { curve.getPointAt(i / seg, c); const r = rfn(i / seg); for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; v.fromBufferAttribute(P, k).sub(c).multiplyScalar(r).add(c); P.setXYZ(k, v.x, v.y, v.z); } }
  g.computeVertexNormals(); return g;
}
export const lathe = (pts, seg = 24) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg);
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const softDot = canvasTex(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.45)'); r.addColorStop(.6, 'rgba(255,255,255,.09)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
export function glow(color, size, opacity = 1) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity })); s.scale.setScalar(size); return s; }
/** Tárgy elhelyezése a fa körül: +z kifelé, +x a haladás iránya. */
export function onTree(o, theta, y, r) { o.position.set(Math.sin(theta) * r, y, Math.cos(theta) * r); o.rotation.y = theta; }

/** Összevonja az azonos anyagú, egymáshoz képest álló hálókat. deep: a teljes részfát egybegyúrja (dyn jelölésűeket kihagyja). */
export function bake(root, deep = false) {
  root.updateMatrixWorld(true);
  const visit = node => {
    const sets = new Map(), inv = node.matrixWorld.clone().invert(), groups = [];
    const collect = n => { for (const c of [...n.children]) { if (c.userData.dyn) { groups.push(c); continue; }
      if (c.isMesh && !c.isInstancedMesh && !c.children.length && c.visible) { const k = [c.material.uuid, c.castShadow, c.receiveShadow, c.renderOrder].join(); if (!sets.has(k)) sets.set(k, []); sets.get(k).push(c); }
      else if (c.isGroup) deep ? collect(c) : groups.push(c); } };
    collect(node);
    for (const list of sets.values()) { if (list.length < 2) continue;
      const geos = list.map(m => { let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.clearGroups(); return g.applyMatrix4(inv.clone().multiply(m.matrixWorld)); });
      const m = new THREE.Mesh(mergeGeometries(geos), list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; m.renderOrder = list[0].renderOrder; list.forEach(q => q.removeFromParent()); node.add(m); }
    groups.forEach(visit);
  };
  visit(root); return root;
}
