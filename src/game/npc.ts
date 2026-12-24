/** Everyone who isn't a hero: villagers with errands, goblins with paperwork, trolls with tea. */
import * as THREE from 'three';
import { creature, type Creature } from '../actors/model';
import { animatorFor, type Animator, type Emotion, BipedAnim } from '../actors/anim';
import { dampAng, damp } from '../core/noise';

export interface Stop { x: number; z: number; wait?: number; act?: string; face?: number; run?: number }
export class Npc {
  anim: Animator; x = 0; y = 0; z = 0; yaw = 0; route: Stop[] = []; ri = 0; private rt = 0; speed = 1.1; talk?: () => Promise<void> | void; label = 'Talk'; home = { x: 0, z: 0, yaw: 0 }; busy = false; state = 'idle'; r = 0.4; lookR = 6; ground = true; barkT = 5 + Math.random() * 20; lines: string[] = []; on = true; ghost = 0; goal: { x: number; z: number; sp: number; done?: () => void } | null = null; name: string; col: string; pitch: number; who?: () => boolean; emotion: Emotion = 'neutral'; h: number; still = false; /** Swimming along a path somebody else is steering. */ drive: { speed: number; dive: number } | null = null;
  constructor(public id: string, public c: Creature, o: { name: string; col: string; pitch: number; scale?: number; tint?: [string, number] }) { this.anim = animatorFor(c); this.name = o.name; this.col = o.col; this.pitch = o.pitch; this.anim.scale = o.scale ?? 1; this.h = c.h.height * (o.scale ?? 1); if (o.tint) { const t = new THREE.Color(o.tint[0]); c.u.uTintA.value.set(t.r, t.g, t.b, o.tint[1]); } if (c.h.name === 'troll') (this.anim as BipedAnim).weight = 5; this.r = c.h.name === 'troll' ? 1.0 : 0.4; }
  static async make(id: string, model: string, shells: number, o: { name: string; col: string; pitch: number; scale?: number; tint?: [string, number] }) { return new Npc(id, await creature(model, shells), o); }
  at(x: number, z: number, yaw = 0, y?: number) { this.x = x; this.z = z; this.yaw = yaw; this.home = { x, z, yaw }; if (y !== undefined) { this.y = y; this.ground = false; } this.c.root.position.set(x, this.y, z); return this; }
  headPos(out = new THREE.Vector3()) { if (this.c.h.kind === 'dragon') return this.c.bones.head.getWorldPosition(out).add(new THREE.Vector3(0, 0.3, 0)); return out.set(this.x, this.c.root.position.y + this.h * 0.80, this.z); }
  walkTo(x: number, z: number, sp = this.speed) { return new Promise<void>((done) => { this.goal = { x, z, sp, done }; }); }
  update(dt: number, yf: (x: number, z: number) => number, hero: THREE.Vector3, far: boolean) {
    this.c.root.visible = this.on; if (!this.on) return; let sp = 0, face: number | null = null; const d = Math.hypot(hero.x - this.x, hero.z - this.z); let st = this.state; const tgt = this.goal ?? (this.busy || this.drive ? null : this.route.length ? this.route[this.ri] : null);
    if (tgt) { const dx = tgt.x - this.x, dz = tgt.z - this.z, L = Math.hypot(dx, dz); if (L > 0.25) { sp = this.goal ? this.goal.sp : (tgt as Stop).run ?? this.speed; if (d < 1.5 && !this.goal) sp = 0; else { const m = Math.min(L, sp * dt); this.x += (dx / L) * m; this.z += (dz / L) * m; face = Math.atan2(dx, dz); } } else if (this.goal) { const f = this.goal.done; this.goal = null; f?.(); } else { const s = tgt as Stop; this.rt += dt; if (s.act) st = s.act; if (s.face !== undefined) face = s.face; if (this.rt > (s.wait ?? 0)) { this.rt = 0; this.ri = (this.ri + 1) % this.route.length; } } }
    else if (!this.busy && !this.route.length && !this.drive) face = this.home.yaw;
    if (face !== null) this.yaw = dampAng(this.yaw, face, 6, dt); if (this.ground) this.y = damp(this.y, yf(this.x, this.z), 14, dt); const r = this.c.root; r.position.set(this.x, this.y, this.z); r.rotation.y = this.yaw; this.c.body.castShadow = !far; if (far && !this.goal) { this.skip += dt; if (this.skip < 0.12) return; dt = this.skip; this.skip = 0; } const a = this.anim; if (this.drive) { sp = this.drive.speed; if ('dive' in a) (a as any).dive = this.drive.dive; } a.speed = sp; a.state = sp > 0 ? 'idle' : st; a.emotion = this.emotion; if (!this.busy) a.look = d < this.lookR && st !== 'sleep' && st !== 'work' ? hero : null; a.update(dt);
  }
  private skip = 0;
  face(x: number, z: number) { this.yaw = Math.atan2(x - this.x, z - this.z); }
}
