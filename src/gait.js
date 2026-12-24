// Lépéslogika, megjelenítés nélkül. A letett láb a talajhoz rögzül: a testhez képest pontosan annyit
// mozdul hátra, amennyit a test előre haladt, ezért nem csúszhat meg.
// Minden érték játékegységben, a test alatti ponthoz képest, a talaj álló (vagy a fával forduló) rendszerében.
const mix = (a, b, k) => a + (b - a) * k, frac = v => v - Math.floor(v), smooth = u => u * u * (3 - 2 * u);
const REACH = 0.35;

export class Gait {
  constructor() { this.speed = 0; this.phase = 0; this.dir = { x: 0, z: 1 }; this.moving = false; this.run = 0; this.duty = 0.6; this.width = 0.1; this.landed = 0;
    this.feet = [-1, 1].map(s => ({ s, x: s * 0.1, z: 0, y: 0, yaw: 0, pitch: 0, planted: true, u: 0, u0: 0, timed: false, from: null })); }
  home(f, yaw) { return { x: Math.cos(yaw) * f.s * this.width, z: -Math.sin(yaw) * f.s * this.width }; }
  reset(yaw) { this.moving = false; this.speed = 0; for (const f of this.feet) Object.assign(f, this.home(f, yaw), { y: 0, yaw, pitch: 0, planted: true }); }
  lift(f, u0, timed) { f.planted = false; f.timed = timed; f.u = f.u0 = u0; f.from = { x: f.x, z: f.z, yaw: f.yaw, y: f.y }; }

  /** dx, dz: a test tényleges elmozdulása a talajhoz képest; yaw: merre néz. */
  step(dx, dz, dt, yaw, { high = 0, turn = 0 } = {}) {
    const dist = Math.hypot(dx, dz), ct = Math.cos(turn), sn = Math.sin(turn); // turn: ennyit fordult a rendszer (a fa körüli ív) this.landed = 0;
    this.speed += (dist / Math.max(dt, 1e-4) - this.speed) * Math.min(1, dt * 14);
    const run = this.run = Math.min(1, this.speed / 5), duty = this.duty = mix(0.62, 0.4, run), stance = mix(0.2, 0.52, run), stride = stance / duty;
    this.width = mix(0.1, 0.07, run);
    const was = this.moving; this.moving = this.speed > (was ? 0.3 : 0.45);
    if (dist > 1e-5) {
      const d = { x: dx / dist, z: dz / dist };
      const turn = d.x * this.dir.x + d.z * this.dir.z; this.dir = d;
      if (this.moving && (!was || turn < 0)) { // induláskor és forduláskor a hátrébb lévő láb lép először
        const back = this.feet.map(f => f.x * d.x + f.z * d.z), i = back[0] <= back[1] ? 0 : 1;
        this.phase = duty + 1e-4 - i * 0.5;
      } else this.phase += dist / stride;
    }
    this.feet.forEach((f, i) => {
      if (f.planted) { const x = f.x; f.x = x * ct - f.z * sn - dx; f.z = x * sn + f.z * ct - dz; f.yaw -= turn; }
      const fp = frac(this.phase + i * 0.5), h = this.home(f, yaw), other = this.feet[1 - i], pu = (fp - duty) / (1 - duty);
      if (f.planted) {
        const off = Math.hypot(f.x - h.x, f.z - h.z);
        if (off > REACH) this.lift(f, 0, true);
        else if (this.moving) { if (pu > 0 && pu < 0.85) this.lift(f, pu, false); }
        else if (other.planted && (off > 0.05 || Math.abs(Math.atan2(Math.sin(f.yaw - yaw), Math.cos(f.yaw - yaw))) > 0.5)) this.lift(f, 0, true);
        f.pitch = this.moving ? mix(-0.28, 0.5 * run, smooth(Math.min(1, Math.max(0, fp / duty)))) : f.pitch * Math.exp(-dt * 14); f.y *= Math.exp(-dt * 30);
      }
      if (!f.planted) {
        if (!this.moving && !f.timed) { this.lift(f, 0, true); }
        if (f.timed) f.u = Math.min(1, f.u + dt / (this.moving ? 0.11 : 0.2)); else f.u = pu > 0 && pu >= f.u ? pu : 1;
        const k = f.u0 < 1 ? (f.u - f.u0) / (1 - f.u0) : 1, e = smooth(k), a = this.moving ? stance / 2 : 0;
        f.x = mix(f.from.x, h.x + this.dir.x * a, e); f.z = mix(f.from.z, h.z + this.dir.z * a, e);
        f.yaw = f.from.yaw + Math.atan2(Math.sin(yaw - f.from.yaw), Math.cos(yaw - f.from.yaw)) * e;
        f.y = mix(f.from.y, 0, k) + Math.sin(Math.PI * k) * (this.moving ? mix(0.08, 0.17, run) + high * 0.09 : 0.05);
        f.pitch = this.moving ? mix(0.9 * run + 0.2, -0.28, smooth(Math.min(1, k * 1.15))) : 0.25 * Math.sin(Math.PI * k);
        if (f.u >= 1) { f.planted = true; f.y = 0; this.landed++; }
      }
    });
  }
}

/** Kapaszkodás: fázis → a kéz vagy láb helye a kötélen (fogás közben a kötélhez rögzítve). */
export const GRIP = 0.155;
export function grip(phase) { const f = frac(phase); return f < 0.5 ? { s: GRIP - f * 4 * GRIP, lift: 0 } : { s: -GRIP + smooth((f - 0.5) * 2) * 2 * GRIP, lift: Math.sin((f - 0.5) * 2 * Math.PI) }; }
