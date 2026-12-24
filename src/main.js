import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Sim, Stepper } from './sim.js';
import { pathR } from './level.js';
import { buildRoom } from './room.js';
import { buildTree, led, keyPos, fireK } from './tree.js';
import { buildEnemies, buildPickups } from './characters.js';
import { buildGnome } from './gnome.js';
import { Audio } from './audio.js';
import { Touch } from './touch.js';
import { enterFull, setupApp } from './app.js';
import { softDot, V } from './util.js';

const $ = id => document.getElementById(id), show = (id, on) => $(id).classList.toggle('hide', !on);
/** Betöltés: felgyúl a következő égő, és a böngésző időt kap kirajzolni. */
const bulbs = [...document.querySelectorAll('#loading .b')], stage = (n, text) => { bulbs.forEach((b, i) => b.classList.toggle('on', i < n)); $('loadmsg').textContent = text; return new Promise(r => { const go = () => setTimeout(r, 0); requestAnimationFrame(go); setTimeout(r, 120); }); };
const MOBILE = matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0;
await stage(1, 'Begyújtjuk a kandallót…');

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('c'), powerPreference: 'high-performance' }); }
catch (e) { window.loadFailed = true; $('loadmsg').textContent = 'A játékhoz WebGL2-t támogató böngésző kell. Próbáld friss Chrome-mal, Edge-dzsel vagy Firefoxszal.'; throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; 
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x070404);
const gl = renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info'), gpu = String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER)), HQ = !MOBILE && !/Intel|UHD|Iris|SwiftShader|Basic Render|Mali|Adreno/i.test(gpu) || /Arc/i.test(gpu);
const camera = new THREE.PerspectiveCamera(46, 1, .1, 140);

const audio = new Audio();
const room = buildRoom(scene); await stage(2, 'Felállítjuk a fenyőt…');
let sim = new Sim({ colliders: room.colliders, start: { x: 1.5, z: 20 } });
const tree = buildTree(scene, sim); await stage(4, 'Felébresztjük a manót…'); 
// választható manó: a másik csak akkor készül el, ha valaki rákattint
const FACES = ['gondor', 'szakallas'], gnomes = {}; let gnome, face = 'gondor'; try { const f = localStorage.getItem('csenomano-mano'); if (FACES.includes(f)) face = f; } catch { /* letiltott tárhely: az alapértelmezett manó jön */ }
function setFace(f) {
  face = f; if (gnome) scene.remove(gnome.root); if (!gnomes[f]) { gnomes[f] = buildGnome(f); gnomes[f].onStep = run => audio.sfx('step', { run }); } gnome = gnomes[f]; scene.add(gnome.root);
  document.querySelectorAll('.face').forEach(b => b.setAttribute('aria-pressed', b.dataset.face === f)); try { localStorage.setItem('csenomano-mano', f); } catch { /* nem baj, legközelebb újra választ */ }
}
setFace(face); document.querySelectorAll('.face').forEach(b => { b.onclick = () => setFace(b.dataset.face); });
await stage(5, 'Elrejtjük a szaloncukrokat…'); const enemies = buildEnemies(scene, sim), pickups = buildPickups(scene, sim);

// a manót kísérő lágy fény: árnyékot vet az ágra, így látszik, hová érkezik
const key = new THREE.SpotLight(0xffd9ae, 260, 40, .62, .8, 1.5); key.castShadow = true; key.shadow.camera.userData.key = true; key.shadow.mapSize.setScalar(HQ ? 1024 : 512); key.shadow.bias = -.001; key.shadow.normalBias = .04; key.shadow.camera.near = 2; key.shadow.camera.far = 30; key.shadow.radius = 4; scene.add(key, key.target);
const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: softDot, color: 0, transparent: true, opacity: .7, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.renderOrder = 2; scene.add(blob);

// szikrák
const PN = 500, pp = new Float32Array(PN * 3).fill(-99), pc = new Float32Array(PN * 3), pv = Array.from({ length: PN }, () => ({ l: 0, v: V(0, 0, 0), g: 6 })); let pi = 0;
const parts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pp, 3)).setAttribute('color', new THREE.BufferAttribute(pc, 3)), new THREE.PointsMaterial({ map: softDot, size: .34, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); parts.frustumCulled = false; scene.add(parts);
function sparkle(p, n, col, sp = 4, g = 6) { const c = new THREE.Color(col).multiplyScalar(3); for (let i = 0; i < n; i++) { const k = pi++ % PN, q = pv[k]; q.l = .5 + Math.random() * .9; q.g = g; q.v.set(Math.random() - .5, Math.random() - .25, Math.random() - .5).normalize().multiplyScalar(sp * (.3 + Math.random())); pp.set([p.x, p.y, p.z], k * 3); q.c = [c.r, c.g, c.b]; } }
const at = (theta, y, r = pathR(y)) => V(Math.sin(theta) * r, y, Math.cos(theta) * r);

// a szoba valódi tükröződése a gömbökön
await stage(6, 'Fényesítjük a gömböket…');
room.update(0, .016); led.value = 1; tree.group.visible = gnome.root.visible = parts.visible = false;
const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(scene, 0, .1, 100, { size: 512, position: V(0, 9, 0) }); scene.environment = env.texture; scene.environmentIntensity = .55;
tree.group.visible = gnome.root.visible = parts.visible = true;
await stage(7, 'Felkapcsoljuk a fényeket…');
// a tűz és a hold árnyéka álló: egyszer készül el, utána nem kerül semmibe
for (const l of room.staticLights) { l.shadow.autoUpdate = false; l.shadow.needsUpdate = true; }
tree.update(0, .016, sim); tree.showAll(); renderer.compile(scene, camera); renderer.render(scene, camera);
// innentől csak a mozgó dolgok vetnek (a kísérőfényben) árnyékot, és a szobát a fa után rajzoljuk, hogy a takart rész ne kerüljön időbe
room.group.traverse(o => { if (o.isMesh) { o.castShadow = false; if (!o.material.transparent) o.renderOrder = 1; } }); tree.freezeShadows();

// utómunka
const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: HQ ? 4 : 2 });
const composer = new EffectComposer(renderer, target); composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .13, .4, 1.15); composer.addPass(bloom);
// egyetlen záró menet: tónusleképezés, színtér, sarokárnyék, finom szemcse
const grade = new ShaderPass(new THREE.ShaderMaterial({ toneMapped: false, uniforms: { tDiffuse: { value: null }, t: { value: 0 }, expo: { value: 1.06 } }, vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float t,expo; varying vec2 vUv;
    vec3 aces(vec3 c){ c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*(c*expo/.6); vec3 a=c*(c+.0245786)-.000090537,b=c*(.983729*c+.432951)+.238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.); }
    void main(){ vec3 c=max(texture2D(tDiffuse,vUv).rgb,0.); vec2 q=vUv-.5; c*=1.-dot(q,q)*.75; c=aces(c); c=mix(c*12.92,1.055*pow(c,vec3(.41666))-.055,step(.0031308,c)); c+=(fract(sin(dot(vUv+fract(t),vec2(12.99,78.23)))*43758.5)-.5)*.02; gl_FragColor=vec4(c,1.); }` })); composer.addPass(grade);

const QUAL = [['automatikus', 0], ['alacsony', .6], ['közepes', 1], ['magas', 1.6]]; let quality = 0, autoScale = Math.min(devicePixelRatio, HQ ? 1.5 : MOBILE ? Math.sqrt(8e5 / (innerWidth * innerHeight)) : .85); const minScale = MOBILE ? Math.min(autoScale, .8) : .5; // telefonon kevés CSS-képpont van: képpontszámra tervezünk
function resize() { const w = innerWidth, h = innerHeight, r = quality ? Math.min(devicePixelRatio * 1.0 || 1, 2) * QUAL[quality][1] : autoScale; renderer.setPixelRatio(r); renderer.setSize(w, h, false); composer.setPixelRatio(r); composer.setSize(w, h); bloom.setSize(w * r * (HQ ? .5 : .36), h * r * (HQ ? .5 : .36)); camera.aspect = w / h; camera.fov = Math.min(72, Math.max(46, 2 * Math.atan(.38 / camera.aspect) * 57.296)); /* álló képernyőn tágabb látószög */ camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// --- bemenet ---
const keys = new Set(); let jumpEdge = false, orbit = 0, tilt = 0, zoom = 1, drag = null;
const JUMP = ['Space', 'KeyK'];
let touchOn = false; const setTouch = on => { if (on !== touchOn) { touchOn = on; document.body.classList.toggle('touch', on); if (!on) touch.release(); } };
const pressJump = () => { jumpEdge = true; if (cut?.skip) cut.skip(); };
const touch = new Touch({ zone: $('stick'), base: $('base'), knob: $('knob'), jump: $('jump'), onJump: pressJump }); setTouch(MOBILE);
addEventListener('pointerdown', e => { if (e.pointerType === 'touch') setTouch(true); if (audio.ctx && audio.ctx.state !== 'running') audio.ctx.resume(); }, true);
addEventListener('contextmenu', e => { if (touchOn) e.preventDefault(); });
$('skip').onclick = () => cut?.skip?.(); $('pauseb').onclick = () => togglePause(true);
addEventListener('keydown', e => { setTouch(false); if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && state !== 'menu' && state !== 'end' && !paused) e.preventDefault(); if (!e.repeat && JUMP.includes(e.code)) pressJump(); keys.add(e.code); if (e.code === 'Escape' || e.code === 'KeyP') togglePause(); if (e.code === 'KeyM') toggleMute(); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); if (state === 'ground' || state === 'play') togglePause(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { togglePause(true); audio.ctx?.suspend(); } else audio.ctx?.resume(); });
$('c').addEventListener('webglcontextrestored', () => location.reload()); // a rendszer elvette a grafikát (háttérben hagyott telefon)
$('c').addEventListener('pointerdown', e => { if (drag) return; drag = [e.clientX, e.clientY, e.pointerId]; $('c').setPointerCapture(e.pointerId); }); $('c').addEventListener('pointermove', e => { if (drag?.[2] !== e.pointerId) return; orbit = Math.max(-1.3, Math.min(1.3, orbit - (e.clientX - drag[0]) * .004)); tilt = Math.max(-3, Math.min(5, tilt + (e.clientY - drag[1]) * .02)); drag = [e.clientX, e.clientY, e.pointerId]; }); for (const n of ['pointerup', 'pointercancel']) $('c').addEventListener(n, e => { if (drag?.[2] === e.pointerId) drag = null; });
addEventListener('wheel', e => { zoom = Math.max(.6, Math.min(1.5, zoom + Math.sign(e.deltaY) * .07)); }, { passive: true });
let padJump = false;
function readInput() { const k = (...a) => a.some(c => keys.has(c)) ? 1 : 0; let x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), y = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'), held = !!k(...JUMP), jump = jumpEdge; if (touchOn) { const s = touch.read(sim.p.mode !== 'ground'); x = s.x || x; y = s.y || y; held ||= touch.held; } const g = navigator.getGamepads?.()[0]; if (g) { if (Math.abs(g.axes[0]) > .25) x = g.axes[0]; if (Math.abs(g.axes[1]) > .25) y = -g.axes[1]; const b = g.buttons[0].pressed; if (b && !padJump) jump = true; padJump = b; held ||= b; } jumpEdge = false; return { x, y, jump, jumpHeld: held, camTheta: cam.theta }; }

// --- felület ---
$('hearts').innerHTML = '<svg viewBox="0 0 24 24"><path fill="#e0252e" d="M12 21S2 14.5 2 8a5.4 5.4 0 0 1 10-3 5.4 5.4 0 0 1 10 3c0 6.500-10 13-10 13z"/><path d="M6 6.500c.6-1.300 1.700-1.800 2.800-1.700" stroke="#ffb5a8" stroke-width="1.600" fill="none" stroke-linecap="round"/></svg>'.repeat(3);
let hintT = 0; const hint = (h, s = 6) => { $('hint').innerHTML = h; $('hint').style.opacity = h ? 1 : 0; hintT = s; }; const cap = s => { if (s) $('cap').textContent = s; $('cap').style.opacity = s ? 1 : 0; };
const flashT = {}, flash = (id, ms) => { show(id, true); clearTimeout(flashT[id]); flashT[id] = setTimeout(() => show(id, false), ms); };
function toggleMute() { audio.mute(!audio.muted); $('mute').textContent = $('mute2').textContent = 'Hang: ' + (audio.muted ? 'ki' : 'be'); }
function togglePause(force) { if (!['ground', 'play'].includes(state)) return; paused = force === true || !paused; show('pause', paused); keys.clear(); touch.release(); if (paused) $('resume').focus(); else document.activeElement?.blur(); }
$('mute').onclick = $('mute2').onclick = toggleMute; $('resume').onclick = () => togglePause(); $('restart').onclick = $('again').onclick = () => location.reload();
$('qual').onclick = () => { quality = (quality + 1) % 4; $('qual').textContent = 'Minőség: ' + QUAL[quality][0]; resize(); };
$('play').onclick = () => { audio.start(); audio.play(0); if (touchOn) enterFull(); $('play').blur(); show('menu', false); startIntro(); };

setupApp({ onExitFull: () => { if (touchOn) togglePause(true); } });
const byInput = (keysText, touchText) => touchOn ? touchText : keysText;
let padView = ''; function syncPad() { const v = `${['ground', 'play'].includes(state) && !paused}|${!!cut?.skip}`; if (v === padView) return; padView = v; const [ctl, skip] = v.split('|'); $('ctl').hidden = ctl !== 'true'; $('skip').classList.toggle('show', skip === 'true'); if (ctl !== 'true') touch.release(); }

// --- történet ---
let state = 'menu', paused = false, cut = null, time = 0; const cam = { theta: 0, pos: V(20, 9, 22), look: V(0, 9, 0) }, seen = new Set();
const once = (k, h, s) => { if (!seen.has(k)) { seen.add(k); hint(h, s); } };
const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
/** Jelenet: shots = [{d, from:[pos,look], to:[pos,look], cap, start, tick}] */
function play(shots, done) { let i = -1, t = 0; const c = cut = { i: () => i, step(dt) { if (i < 0 || t >= shots[i].d) { i++; t = 0; if (i >= shots.length) { cut = null; cap(''); show('bars', false); done(); return; } cap(shots[i].cap || ''); shots[i].start?.(); } const s = shots[i], k = ease(t / s.d); cam.pos.lerpVectors(s.from[0], (s.to || s.from)[0], k); cam.look.lerpVectors(s.from[1], (s.to || s.from)[1], k); s.tick?.(t, dt); t += dt; } }; show('bars', true); return c; }
function startIntro() {
  state = 'intro'; const p = sim.p; let done = false; const end = () => { if (done) return; done = true; cut = null; cap(''); show('bars', false); p.x = 1; p.z = 14.5; state = 'ground'; show('hud', true); cam.theta = Math.atan2(p.x, p.z); hint('Lopakodj az ajándékokhoz! ' + byInput('<kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>', 'Húzd az ujjad a képernyő bal oldalán.'), 12); };
  const walk = dt => { const tx = 1, tz = 14.5, d = Math.hypot(tx - p.x, tz - p.z); if (d > .1) { const v = 1.9; p.vx = (tx - p.x) / d * v; p.vz = (tz - p.z) / d * v; p.x += p.vx * dt; p.z += p.vz * dt; p.yaw = Math.atan2(p.vx, p.vz); p.moving = .55; } else p.moving = 0; };
  p.x = 8; p.z = 25; p.moving = 0;
  play([
    { d: 5, from: [V(-7, 4.5, -11), V(0, 4, -26)], to: [V(5, 6.5, -9), V(0, 7, -26)], cap: 'Szenteste. A tűz halkan ropog, a ház csendes.' },
    { d: 5, from: [V(24, 5, 20), V(0, 6, 0)], to: [V(15, 9, 23), V(0, 12, 0)], cap: 'A család már alszik. Legalábbis majdnem mindenki.' },
    { d: 5.5, from: [V(5.4, 1.1, 18), V(8, 1, 25)], to: [V(-2, 1.7, 17.5), V(2.5, .9, 16.5)], cap: 'Egy pici manó beoson az ajándékokért…', tick: (t, dt) => walk(dt) },
  ], end).skip = end; hint(byInput('<kbd>Szóköz</kbd> átugrás', ''), 4);
}
function starScene() {
  state = 'star'; show('hud', false); hint(''); audio.sfx('wow'); const p = sim.p, eye = cam.pos.clone(), l = cam.look.clone(); p.vx = p.vz = p.moving = 0; p.yaw = p.theta + Math.PI; const th = p.theta;
  const end = () => { cut = null; cap(''); show('bars', false); if (state !== 'star') return; state = 'play'; show('hud', true); audio.play(undefined); hint('Keresd meg a ledsor lelógó végét, és mássz fel rajta: ' + byInput('<kbd>W</kbd>', 'húzd felfelé a bal ujjad.'), 14); };
  play([{ d: 2.4, from: [eye, l], to: [at(th + .1, 1.5, p.r + 3.4), at(th, 1.3, p.r)], cap: 'Ajándékok! Mind az enyém lesz…' }, { d: 4.2, from: [at(th + .3, 5, 16), V(0, 9, 0)], to: [at(th + .7, 22, 9), V(0, 22.6, 0)], cap: 'Várjunk csak. Mi ragyog ott fent?' }, { d: 2.6, from: [at(th + .7, 22, 9), V(0, 22.6, 0)], to: [at(th + .8, 22.6, 6.5), V(0, 22.9, 0)], cap: 'A csillag! Az kell nekem!' }], end).skip = end;
}
function finale() {
  state = 'finale'; show('hud', false); show('fade', false); show('red', false); show('alarm', false); hint(''); audio.sfx('star'); audio.duck(.0); const p = sim.p, th = p.theta, eye = cam.pos.clone(), l = cam.look.clone(), tp = room.tiny.position, ta = Math.atan2(tp.x, tp.z); let pose = 'hug'; p.y = 21.75; p.r = 1.0; p.mode = 'finale'; finaleYaw = th + Math.PI;
  const top = at(th + .35, 23.4, 6.5), tl = V(0, 22.6, 0);
  play([
    { d: 3.6, from: [eye, l], to: [top, tl], cap: 'Megvan! A csillag végre az övé!', start: () => sparkle(V(0, 23, 0), 90, 0xffc050, 5, 2) },
    { d: 3.2, from: [top, tl], to: [at(th + .3, 23.2, 7.2), tl], cap: 'De ahogy megfogta…', start: () => audio.sfx('dark'), tick: t => { led.value = tree.starState.on = Math.max(0, 1 - t / 1.3 + (t < 1 ? Math.sin(t * 40) * .15 : 0)); } },
    { d: 5, from: [at(ta + .9, 14, 21), V(0, 11, 0)], to: [at(ta + .5, 8, 20), V(0, 8, 0)], cap: '…kihunyt a fa, és vele a karácsony is.' },
    { d: 6, from: [at(ta + .35, 3.4, 16.5), tp.clone().setY(1)], to: [at(ta + .12, 1.5, 13.6), tp.clone().setY(.55)], cap: 'A fa alatt egy aprócska csomag várt. Neki szólt.', start: () => { tinyLight = 1; audio.play(0); audio.duck(.7); } },
    { d: 6, from: [at(th + .3, 23.2, 7.2), tl], to: [at(th + .5, 21, 17), V(0, 17, 0)], cap: 'A manó visszatette a csillagot a helyére.', start: () => { audio.sfx('star'); finalePose = 'cheer'; }, tick: (t, dt) => { const k = ease((t - .6) / 1.6) * 1.35; led.value = Math.max(led.value, k); tree.starState.on = Math.max(tree.starState.on, ease(t / .8) * 1.4); if (Math.random() < dt * 14) sparkle(at(Math.random() * 6.28, 4 + Math.random() * 18), 7, [0xffc050, 0xff5040, 0x60ff90, 0x70a0ff][Math.floor(Math.random() * 4)], 2.5, 1); } },
  ], () => {
    state = 'end'; p.mode = 'ground'; const g = at(ta + .13, 0, 11.7); p.x = g.x; p.z = g.z; p.y = 0; p.r = 11.7; finaleYaw = ta + .1; endCam = [at(ta - .14, 2.2, 16.8), at(ta - .02, 1.9, 11)]; const s = Math.round(sim.playTime), m = Math.floor(s / 60);
    $('stats').textContent = `A csillag a fán ragyog, a manó pedig megkapta élete első ajándékát. ${m ? m + ' perc ' : ''}${s % 60} másodperc alatt értél fel, és ${sim.candy} szaloncukrot gyűjtöttél az ${sim.candies.length}-ből.`; show('end', true); $('again').focus(); });
}
let finaleYaw = 0, finalePose = 'hug', tinyLight = 0, endCam = null; 

const FX = { candy: e => { gnome.react('happy'); sparkle(at(e.theta, e.y), 9, 0xffc85a, 2.5); }, cookie: e => { gnome.react('happy'); sparkle(at(e.theta, e.y), 16, 0xffb070, 3); }, checkpoint: e => { sparkle(at(e.theta, e.y + .5), 26, 0xffa040, 3, 2); once('cp', 'Égő lámpás: innen folytatod, ha leesel.', 5); }, shatter: e => sparkle(at(e.theta, e.y), 46, 0x9fdcff, 5), stomp: e => sparkle(at(e.theta, e.y), 24, 0xd08840, 3.5), hurt: () => { gnome.react('ouch'); flash('red', 260); }, fall: () => { flash('fade', 1000); }, out: () => { flash('fade', 1100); hint('Elfogytak a szívek. Semmi baj, a lámpásnál új erőre kapsz!', 5); }, bell: () => { hint('Megszólalt a csengő! A díszek egy ideig gyorsabbak.', 5); }, land: () => gnome.land(), win: finale };
function tips() { const p = sim.p; if (p.mode === 'rope') once('rope', byInput('Mászás: <kbd>W</kbd> fel, <kbd>S</kbd> le.', 'Mászás: húzd a bal ujjad fel vagy le.') + ' A végén a manó magától fellép.', 6); if (p.mode !== 'tree') return; if (p.plat?.id === 0) once('j', byInput('Ugrás: <kbd>Szóköz</kbd>.', 'Ugrás: a jobb oldali gomb, hosszan nyomva magasabbra visz.') + ' Haladj jobbra, gömbről gömbre!', 8);
  for (const e of sim.enemies) if (Math.abs(sim.dx(e.theta, e.y)) < 7 && Math.abs((e.type === 'mace' ? e.py - 4.6 : e.type === 'bell' ? e.y - 2.75 : e.y) - p.y) < 1.3) once(e.type, { ginger: 'Mérges mézeskalács! Ugord át, vagy ugorj a fejére.', cane: 'Pörgő cukorbot: ugord át, amikor feléd söpör.', nut: 'Diótörő: várd meg, míg lecsap, aztán szaladj el előtte.', mace: 'Gonosz gömb! Akkor ugorj, amikor épp ellendült.', bell: 'Halkan a csengő alatt! Ha nekiugrasz, felébreszti a díszeket.' }[e.type], 7);
  for (const q of sim.platforms) if (q.kind === 'glass' && Math.abs(sim.dx(q.theta, q.y)) < 5 && Math.abs(q.y - p.y) < 2) once('glass', 'Jéggömb: megreped alattad, ne állj meg rajta!', 6); }

// --- fő ciklus ---
const stepper = new Stepper(); let last = performance.now(), frame = 0, slow = 0, fast = 0;
function updateCamera(dt) {
  const p = sim.p;
  if (state === 'menu') { const a = .62 + Math.sin(time * .06) * .5; cam.pos.set(Math.sin(a) * 23, 9 + Math.sin(time * .1) * 2, Math.cos(a) * 23); const side = camera.aspect < 1 ? 0 : 6; cam.look.set(-Math.cos(a) * side, side ? 10 : 5, Math.sin(a) * side); }
  else if (cut) cut.step(dt);
  else if (state === 'end') { cam.pos.lerp(endCam[0], Math.min(1, dt * 1.2)); cam.look.lerp(endCam[1], Math.min(1, dt * 1.2)); }
  else { if (!drag) { orbit *= Math.exp(-dt * 1.5); tilt *= Math.exp(-dt * 1.2); }
    let d = p.theta - cam.theta; d = Math.atan2(Math.sin(d), Math.cos(d)); const lead = p.mode === 'tree' ? p.face * 1.1 / Math.max(3, p.r) : 0; if (p.mode !== 'ground' || p.r > 4) cam.theta += Math.atan2(Math.sin(d + lead), Math.cos(d + lead)) * Math.min(1, dt * (p.mode === 'ground' ? 3 : 4.5));
    const a = cam.theta + orbit, ground = p.mode === 'ground', r = p.r + (ground ? 6.8 : 8.6) * zoom, want = V(Math.sin(a) * r, p.y + (ground ? 3.3 : 2.5) + tilt, Math.cos(a) * r); want.x = Math.max(-31.5, Math.min(31.5, want.x)); want.z = Math.max(-21, Math.min(26, want.z)); want.y = Math.max(.6, want.y);
    const look = at(cam.theta, p.y + (ground ? 1.7 : 1.35), p.r * (ground ? .8 : .72)); const k = Math.min(1, dt * 6); cam.pos.lerp(want, k); cam.look.lerp(look, Math.min(1, dt * 8)); }
  camera.position.copy(cam.pos); camera.lookAt(cam.look);
}
const track = { mode: '', plat: null, x: 0, z: 0, th: 0, t: 0, drop: 0 };
/** A manó tényleges elmozdulása a talajhoz (mozgó gömbön a gömbhöz) képest az előző képkocka óta. */
function travelled() {
  const p = sim.p, th = p.theta - (p.plat ? p.plat.theta : 0), same = track.mode === p.mode && track.plat === p.plat; let move = [0, 0], climbed = 0, turn = 0;
  if (same) { if (p.mode === 'ground') move = [p.x - track.x, p.z - track.z]; else if (p.mode === 'rope') climbed = (p.t - track.t) * p.rope.len; else if (p.plat) { turn = wrapA(th - track.th); move = [Math.sin(turn) * p.r, (1 - Math.cos(turn)) * p.r]; } if (Math.hypot(...move) > .7) { move = [0, 0]; turn = 0; } }
  Object.assign(track, { mode: p.mode, plat: p.plat, x: p.x, z: p.z, th, t: p.t }); return { move, climbed, turn };
}
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
function updateGnome(dt) {
  const p = sim.p, g = gnome.root, { move, climbed, turn } = travelled(), ball = p.mode === 'tree' && p.plat?.type === 'ball' ? p.plat : null;
  // gömbön a talp a gömb ívét követi
  const off = ball ? wrapA(p.theta - ball.theta) * p.r : 0, sag = (x, z) => { const R = ball.r, d = Math.min(R * .92, Math.hypot(off + x, z)); return Math.sqrt(R * R - d * d) - R; };
  track.drop += ((ball ? Math.max(-.3, sag(0, 0)) : 0) - track.drop) * Math.min(1, dt * 18); const ground = ball ? (x, z) => Math.max(-.42, sag(x, z)) - track.drop : null;
  if (p.mode === 'ground') g.position.set(p.x, p.y + .1 * (Math.hypot(p.x, p.z) < 15.5 ? 1 : 0), p.z); else { const r = p.r - (p.mode === 'rope' ? .02 : 0); g.position.set(Math.sin(p.theta) * r, p.y + track.drop, Math.cos(p.theta) * r); }
  g.visible = !(p.inv > 0 && p.dead <= 0 && ['play', 'ground'].includes(state) && Math.floor(time * 14) % 2) && state !== 'menu';
  const o = { t: time, move, climbed, turn };
  if (p.mode === 'finale') gnome.pose(finalePose, dt, { ...o, yaw: finaleYaw }); else if (state === 'end') gnome.pose('cheer', dt, { ...o, yaw: finaleYaw });
  else if (p.mode === 'rope') { const q = p.rope; gnome.pose('climb', dt, { ...o, yaw: p.theta + Math.PI, rope: [q.ux / q.len, (q.y1 - q.y0) / q.len] }); }
  else { const tree = p.mode === 'tree', yaw = tree ? p.theta + p.face * (p.moving > .1 || !p.grounded ? 1.2 : .6) : p.yaw; gnome.pose(p.grounded ? 'walk' : 'air', dt, { ...o, base: tree ? p.theta : 0, vy: p.grounded ? 0 : p.vy, yaw, ground, sneak: !tree && (state === 'intro' || state === 'ground') ? 1 : 0 }); }
  const base = g.position, out = V(base.x, 0, base.z).normalize(); key.position.copy(base).addScaledVector(out, 7).add(V(out.z * 2.5, 9, -out.x * 2.5)); key.target.position.copy(base).setY(base.y + .4); key.intensity = state === 'finale' && cut?.i() > 0 && cut?.i() < 4 ? 40 : 170;
  let fy = p.mode === 'ground' ? .13 : null; if (p.mode === 'tree') for (const q of sim.platforms) if (q.active && q.y + q.off <= p.y + .1 && Math.abs(sim.dx(q.theta, q.y)) < q.w / 2 && (fy === null || q.y > fy)) fy = q.y + q.off + .07; blob.visible = fy !== null && state !== 'menu' && p.y - fy < 5; if (blob.visible) { blob.position.set(base.x, fy, base.z); blob.scale.setScalar(1.5); blob.material.opacity = .75 * Math.max(.3, 1 - (p.y - fy) * .15); }
}
function handleEvents() { for (const e of sim.events) { audio.sfx(e.type, e); FX[e.type]?.(e); } sim.events.length = 0; }
function hud() { [...$('hearts').children].forEach((h, i) => h.classList.toggle('off', i >= sim.hearts)); $('cn').textContent = sim.candy; $('cl').style.height = Math.min(100, sim.p.y / 22 * 100) + '%'; show('alarm', sim.alarm > 0 && state === 'play'); }
function tick(dt) {
  time += dt;
  if ((state === 'ground' || state === 'play') && !paused) { stepper.run(sim, readInput(), dt); handleEvents(); if (state === 'ground' && sim.p.r < 10.6) starScene(); else if (state === 'play') tips(); hud(); if ((hintT -= dt) < 0) $('hint').style.opacity = 0; }
  else { jumpEdge = false; if (!paused && state !== 'finale' && state !== 'end') sim.updateEnemies(dt); if (state !== 'menu' && (hintT -= dt) < 0) $('hint').style.opacity = 0; }
  syncPad(); if (paused) return;
  room.update(time, dt); tree.update(time, dt, sim); enemies.update(time, dt); pickups.update(time);
  for (let k = 0; k < PN; k++) { const q = pv[k]; if (q.l <= 0) continue; q.l -= dt; q.v.y -= q.g * dt; pp[k * 3] += q.v.x * dt; pp[k * 3 + 1] += q.v.y * dt; pp[k * 3 + 2] += q.v.z * dt; const f = Math.max(0, q.l); pc.set([q.c[0] * f, q.c[1] * f, q.c[2] * f], k * 3); if (q.l <= 0) pp[k * 3 + 1] = -99; } parts.geometry.attributes.position.needsUpdate = parts.geometry.attributes.color.needsUpdate = true;
  updateCamera(dt); updateGnome(dt); keyPos.value.copy(key.position);
  if (tinyLight && cut?.i() === 3) { key.position.copy(room.tiny.position).add(V(-1, 7, 5)); key.target.position.copy(room.tiny.position); key.intensity = 60; } grade.uniforms.t.value = time % 10;
}
function render() { frame++; tree.cull(camera); enemies.cull(camera); composer.render(); }
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; tick(Math.min(raw, .05)); render();
  if (!quality && frame > 60 && raw < .25 && !document.hidden) { slow = raw > 1 / 38 ? slow + 1 : Math.max(0, slow - 1); if (slow > 25 && autoScale > minScale) { autoScale = Math.max(minScale, autoScale * .85); slow = 0; resize(); } }
}
window.game = { sim, get gnome() { return gnome; }, setFace, tick, render, cam, camera, renderer, scene, tree, get state() { return state; }, set state(s) { state = s; }, get scale() { return autoScale; }, show, finale, setQuality(q) { quality = q; resize(); } };
await stage(8, 'Meggyújtjuk a csillagot…'); tick(0); render(); await stage(9, 'Kész!'); show('loading', false); last = performance.now(); requestAnimationFrame(loop);
