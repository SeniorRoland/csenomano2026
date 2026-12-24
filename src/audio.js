// Minden hang valós időben készül; a dallamok közkincsek (Csendes éj, Jingle Bells, Deck the Halls).
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, hz = n => 440 * 2 ** ((n - 69) / 12);
const note = s => { const o = +s.at(-1); return 12 * (o + 1) + N[s[0]] + (s[1] === '#' ? 1 : 0); };
const parse = s => s.trim().split(/\s+/).map(q => { const [n, l] = q.split(':'); return [n === '-' ? null : note(n), +l]; });
const chord = { C: [48, 55, 64], G: [43, 55, 59], F: [41, 57, 60], D: [50, 57, 66], A: [45, 57, 64] };
const SONGS = [
  { bpm: 84, bar: 3, mel: parse('G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 F5:1.5 D5:.5 B4:1 C5:3 E5:3 C5:1 G4:1 E4:1 G4:1.5 F4:.5 D4:1 C4:3 -:3'), ch: 'C C C C G G C C F F C C F F C C G G C C C G C C' },
  { bpm: 160, bar: 4, mel: parse('E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:1 E5:1 D5:1 D5:1 E5:1 D5:2 G5:2 E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:1 G5:1 G5:1 F5:1 D5:1 C5:4'), ch: 'C C C C F C D G C C C C F C G C' },
  { bpm: 144, bar: 4, mel: parse('G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5:1 B4:1 C5:2 G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5:1 B4:1 C5:2 D5:1.5 E5:.5 F5:1 D5:1 E5:1.5 F5:.5 G5:1 D5:1 E5:.5 F#5:.5 G5:1 A5:.5 B5:.5 C6:1 B5:1 A5:1 G5:2 G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 A5:.5 A5:.5 A5:.5 A5:.5 G5:1.5 F5:.5 E5:1 D5:1 C5:2'), ch: 'C C G C C C G C G C D G C C F C' }];

export class Audio {
  constructor() { this.ctx = null; this.muted = false; this.song = -1; }
  start() {
    if (this.ctx) return this.ctx.resume();
    const c = this.ctx = new AudioContext(); this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : .8; const comp = c.createDynamicsCompressor(); this.master.connect(comp).connect(c.destination);
    const len = c.sampleRate * 2.4, ir = c.createBuffer(2, len, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .35; this.rev.connect(rg).connect(this.master);
    this.music = c.createGain(); this.music.gain.value = .34; this.music.connect(this.master); this.music.connect(this.rev); this.fx = c.createGain(); this.fx.gain.value = .55; this.fx.connect(this.master); this.fx.connect(this.rev);
    const nb = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = nb.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .98 + (Math.random() * 2 - 1) * .02; d[i] = Math.random() * 2 - 1; } this.noise = nb;
    const s = c.createBufferSource(); s.buffer = nb; s.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; this.fire = c.createGain(); this.fire.gain.value = .09; s.connect(f).connect(this.fire).connect(this.master); s.start();
    this.next = c.currentTime + .4; this.queue = []; this.timer = setInterval(() => this.tick(), 60);
  }
  mute(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : .8, this.ctx.currentTime, .05); }
  duck(k) { if (this.music) this.music.gain.setTargetAtTime(.34 * k, this.ctx.currentTime, .5); }
  play(i) { this.want = i; this.queue = []; if (this.ctx) this.next = this.ctx.currentTime + .3; }
  tick() {
    const c = this.ctx; if (c.state !== 'running') return;
    if (Math.random() < .3) this.burst(.012 + Math.random() * .03, 900 + Math.random() * 3500, .05 + Math.random() * .22, this.fire, 5); // ropogás
    if (!this.queue.length && this.next < c.currentTime + 1) { const i = this.want ?? (this.song + 1) % 3; if (this.want === undefined) this.song = i; const s = SONGS[i], b = 60 / s.bpm; let t = Math.max(this.next, c.currentTime + .1); const t0 = t; for (const [n, l] of s.mel) { if (n) this.queue.push([t, 0, n, l * b]); t += l * b; }
      s.ch.split(' ').forEach((h, k) => { const q = chord[h], bt = t0 + k * s.bar * b; this.queue.push([bt, 1, q[0], s.bar * b]); for (let j = 1; j < s.bar; j++) this.queue.push([bt + j * b, 2, q[1 + j % 2], b]); }); this.queue.sort((a, b) => a[0] - b[0]); this.next = t + 2.2; }
    while (this.queue.length && this.queue[0][0] < c.currentTime + .25) { const [t, k, n, l] = this.queue.shift(); if (t < c.currentTime - .1) continue; k === 0 ? this.box(n + 12, t, .3) : k === 1 ? this.pad(n, t, l) : this.box(n + 12, t, .09); }
  }
  tone(f, t, d, v, type = 'sine', out = this.fx, f2) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .05); }
  box(n, t, v) { const f = hz(n); this.tone(f, t, 1.9, v, 'sine', this.music); this.tone(f * 3.01, t, .5, v * .22, 'sine', this.music); this.tone(f * 6.2, t, .12, v * .1, 'sine', this.music); }
  pad(n, t, l) { const c = this.ctx; for (const [m, dt] of [[n, 0], [n + 12, 4], [n + 19, -4]]) { const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'triangle'; o.frequency.value = hz(m); o.detune.value = dt; f.type = 'lowpass'; f.frequency.value = 700; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.11, t + .25); g.gain.linearRampToValueAtTime(0, t + l + .35); o.connect(f).connect(g).connect(this.music); o.start(t); o.stop(t + l + .4); } }
  burst(d, fr, v, out = this.fx, q = 1) { const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = fr; f.Q.value = q; g.gain.setValueAtTime(v * 4, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 2, d + .05); }
  sfx(k, e = {}) {
    if (!this.ctx) return; const t = this.ctx.currentTime, T = (...a) => this.tone(...a);
    ({ jump: () => T(330, t, .17, .2, 'triangle', this.fx, 720), land: () => e.ball ? (T(1250, t, .5, .07), T(1890, t, .3, .035)) : this.burst(.1, 260, .16), step: () => this.burst(.045, 320 + Math.random() * 160, .018 + (e.run || 0) * .022), grab: () => this.burst(.07, 1600, .1), candy: () => { T(1319, t, .22, .13); T(1976, t + .07, .35, .13); }, cookie: () => { this.burst(.09, 1400, .25); T(523, t + .1, .2, .15, 'triangle'); T(784, t + .2, .35, .15, 'triangle'); }, checkpoint: () => [659, 784, 988, 1319].forEach((f, i) => T(f, t + i * .09, .8, .12)), hurt: () => { T(420, t, .3, .25, 'square', this.fx, 130); this.burst(.12, 700, .2); }, fall: () => T(900, t, .8, .16, 'sine', this.fx, 140), out: () => [392, 330, 262].forEach((f, i) => T(f, t + .3 + i * .22, .5, .16, 'triangle')), crack: () => { this.burst(.05, 5200, .3); T(3100, t, .12, .06); }, shatter: () => { for (let i = 0; i < 9; i++) T(2000 + Math.random() * 4500, t + Math.random() * .16, .28, .05); this.burst(.22, 5600, .3); }, stomp: () => { this.burst(.14, 480, .4); T(260, t, .2, .22, 'triangle', this.fx, 520); }, chop: () => { this.burst(.12, 2500, .12); this.burst(.06, 380, .2); }, bell: () => { for (let i = 0; i < 9; i++) for (const [m, v] of [[1, .12], [2.76, .06], [5.4, .03]]) T(1175 * m, t + i * .2, .9, v * (1 - i * .08)); }, respawn: () => T(440, t, .3, .1, 'sine', this.fx, 880), star: () => [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => T(f, t + i * .11, 1.8, .13)), dark: () => T(330, t, 2.4, .2, 'triangle', this.fx, 55), wow: () => [784, 988, 1175, 1568].forEach((f, i) => T(f, t + i * .16, 1.5, .1)) }[k] || (() => {}))();
  }
}
