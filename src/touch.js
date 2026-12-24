/** Érintéses irányítás: a bal oldalon ott jelenik meg a kar, ahová az ujj ér; jobb oldalt az ugrás gombja. */
const DEAD = .22, FULL = .7;
const curve = v => { const a = Math.abs(v); return a < DEAD ? 0 : Math.sign(v) * Math.min(1, (a - DEAD) / (FULL - DEAD)); };
/** Az ujj elmozdulásából (képpont) irány. A fán csak a határozottabb tengely számít, hogy a ferde húzás ne zavarjon be. */
export function stickInput(dx, dy, radius, onTree) {
  let x = dx / radius, y = -dy / radius; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  if (!onTree) { const k = curve(l); return l ? { x: x / Math.min(1, l) * Math.abs(k), y: y / Math.min(1, l) * Math.abs(k) } : { x: 0, y: 0 }; }
  const tilt = Math.abs(y) / (Math.abs(x) + 1e-6);
  return { x: tilt > 2.2 ? 0 : curve(x), y: tilt < .6 ? 0 : curve(y) };
}
const grab = (el, e) => { try { el.setPointerCapture(e.pointerId); } catch { /* az ujj közben már felengedett */ } };
export class Touch {
  constructor({ zone, base, knob, jump, onJump }) {
    this.dx = this.dy = 0; this.id = this.jid = null; this.held = false; this.r = 52; let ox = 0, oy = 0;
    const draw = () => { base.style.transform = `translate(${ox}px,${oy}px)`; knob.style.transform = `translate(${ox + this.dx}px,${oy + this.dy}px)`; };
    const rel = e => { const b = zone.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    this.release = () => { this.id = this.jid = null; this.dx = this.dy = 0; this.held = false; zone.classList.remove('on'); jump.classList.remove('on'); base.style.transform = knob.style.transform = ''; };
    zone.addEventListener('pointerdown', e => { if (this.id !== null) return; this.id = e.pointerId; grab(zone, e); [ox, oy] = rel(e); this.dx = this.dy = 0; zone.classList.add('on'); draw(); });
    zone.addEventListener('pointermove', e => {
      if (e.pointerId !== this.id) return; const [x, y] = rel(e); this.dx = x - ox; this.dy = y - oy; const l = Math.hypot(this.dx, this.dy), over = l - this.r;
      if (over > 0) { const kx = this.dx / l, ky = this.dy / l; ox += kx * over; oy += ky * over; this.dx = kx * this.r; this.dy = ky * this.r; } draw(); // a kar követi a messzebb húzott ujjat
    });
    const up = e => { if (e.pointerId !== this.id) return; this.id = null; this.dx = this.dy = 0; zone.classList.remove('on'); base.style.transform = knob.style.transform = ''; };
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up); zone.addEventListener('lostpointercapture', up);
    jump.addEventListener('pointerdown', e => { e.preventDefault(); this.jid = e.pointerId; grab(jump, e); this.held = true; jump.classList.add('on'); onJump(); });
    const jup = e => { if (e.pointerId !== this.jid) return; this.jid = null; this.held = false; jump.classList.remove('on'); };
    jump.addEventListener('pointerup', jup); jump.addEventListener('pointercancel', jup); jump.addEventListener('lostpointercapture', jup);
  }
  read(onTree) { return stickInput(this.dx, this.dy, this.r, onTree); }
}
