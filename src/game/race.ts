/** Ring courses: on foot, on rails or on a dragon. Always replayable, best time always kept. */
import * as THREE from 'three';
import type { Game } from './game';
import { Kit, propMat } from '../world/kit';
export const fmt = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
export interface CourseOpts { id: string; pts: THREE.Vector3[]; r?: number; col?: string; par: number; rival?: (t: number) => void; onRing?: (i: number) => void; pos: () => THREE.Vector3; tall?: number }
export class Course {
  g = new THREE.Group(); rings: THREE.Mesh[] = []; i = 0; t = 0; on = false; private done: ((t: number | null) => void) | null = null;
  constructor(private G: Game, public o: CourseOpts) {
    const r = o.r ?? 1.7, m = propMat(); o.pts.forEach((p, i) => { const k = new Kit(i + 1); const last = i === o.pts.length - 1; k.torus(r, 0.07, last ? '#ffd45e' : o.col ?? '#fff2c0', { glow: 0.55, seg: 32 }); const n = Math.round(r * 9); for (let q = 0; q < n; q++) { const a = (q / n) * 6.283; k.ball(0.1, q % 3 ? '#ffffff' : last ? '#ffb43a' : o.col ?? '#ffd45e', { x: Math.cos(a) * r, y: Math.sin(a) * r, glow: 0.4, seg: 6, sy: 1.2 }); } const mesh = k.build(m); mesh.castShadow = false; mesh.position.copy(p); const nx = o.pts[Math.min(i + 1, o.pts.length - 1)], pv = o.pts[Math.max(0, i - 1)]; mesh.rotation.y = Math.atan2(nx.x - pv.x, nx.z - pv.z); this.g.add(mesh); this.rings.push(mesh); }); this.g.visible = false;
  }
  get next() { return this.o.pts[Math.min(this.i, this.o.pts.length - 1)]; }
  async run(): Promise<number | null> {
    const G = this.G; this.g.visible = true; this.i = 0; this.t = 0; this.show(); const c = G.hud.count; G.input.enabled = false; if (!G.fast) for (const s of ['3', '2', '1']) { c.textContent = s; c.classList.remove('hide'); G.audio.sfx('count'); await G.wait(0.75); } c.textContent = 'Go!'; G.audio.sfx('go'); setTimeout(() => c.classList.add('hide'), 700); G.input.enabled = true; this.on = true; G.hud.race.classList.remove('hide'); const res = await new Promise<number | null>((r) => (this.done = r)); this.on = false; this.g.visible = false; G.hud.race.classList.add('hide'); return res;
  }
  stop() { this.done?.(null); this.done = null; }
  private show() { this.rings.forEach((m, k) => { m.visible = k >= this.i && k < this.i + 3; m.scale.setScalar(k === this.i ? 1 : 0.72); }); }
  update(dt: number) {
    if (!this.on) return; this.t += dt; const m = this.rings[this.i]; m.rotation.z += dt * 0.9; const p = this.o.pos(), n = this.next, r = (this.o.r ?? 1.7) + 0.5; this.o.rival?.(this.t); if (Math.hypot(p.x - n.x, p.z - n.z) < r && Math.abs(p.y - n.y) < (this.o.tall ?? r + 0.8)) { this.G.sparks.emit(n.x, n.y, n.z, { n: 34, col: this.o.col ?? '#ffe6a0', spd: 4, size: 0.16 }); this.G.audio.sfx('ring'); this.o.onRing?.(this.i); this.i++; if (this.i >= this.o.pts.length) { this.done?.(this.t); this.done = null; return; } this.show(); }
    const best = this.G.save.times[this.o.id]; this.G.hud.race.innerHTML = `<b>${fmt(this.t)}</b><span>Ring ${Math.min(this.i + 1, this.o.pts.length)} of ${this.o.pts.length}${best ? ` &nbsp; Best ${fmt(best)}` : ''}</span>`;
  }
  /** Returns true for a new best. */
  record(t: number) { const b = this.G.save.times[this.o.id]; if (b && b <= t) return false; this.G.save.times[this.o.id] = t; this.G.persist(); return true; }
}
