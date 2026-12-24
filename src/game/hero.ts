/** A hero: body, look, abilities, and a mind of their own when you're not steering them. */
import * as THREE from 'three';
import type { Creature } from '../actors/model';
import { animatorFor, type Animator, type Emotion, QuadAnim } from '../actors/anim';
import type { Body, World } from './phys';
import { clamp, damp, dampAng, angDiff } from '../core/noise';
import type { HeroId } from './state';

export interface Spec { id: HeroId; run: number; walk: number; jump: number; r: number; h: number; step: number; cam: number; col: string; ability: string; hint: string; /** what the ability is for under water */ wet: string; acc: number }
export const SPECS: Record<HeroId, Spec> = {
  fox: { id: 'fox', run: 6.3, walk: 2.2, jump: 7.0, r: 0.32, h: 0.9, step: 0.45, cam: 4.7, col: '#e8843a', ability: 'Sneak & sniff', hint: 'Creep unseen and follow glowing scents', wet: 'Follow glowing trails through the water', acc: 11 },
  fairy: { id: 'fairy', run: 5.4, walk: 2.0, jump: 4.5, r: 0.26, h: 1.1, step: 0.5, cam: 4.6, col: '#8fd96a', ability: 'Glow', hint: 'Hold jump to fly. Glow wakes old magic', wet: 'Light up the dark and wake sleeping lanterns', acc: 8 },
  unicorn: { id: 'unicorn', run: 7.2, walk: 2.4, jump: 6.9, r: 0.55, h: 1.8, step: 0.62, cam: 6.4, col: '#a79bff', ability: 'Horn charge', hint: 'Smash barriers and shove heavy things', wet: 'Snap old iron, and mend what hurts', acc: 7 },
  cat: { id: 'cat', run: 6.7, walk: 2.2, jump: 8.9, r: 0.25, h: 0.55, step: 0.5, cam: 4.4, col: '#f2b93f', ability: 'Pounce', hint: 'Climb scratchy walls, squeeze through gaps', wet: 'Dash, and squeeze through small gaps', acc: 14 },
};
export const GRAV = 21;
/** How fast each of them gets about under water. Nobody told the cat it would be good at this. */
/** Where friends swim: out to the sides, so that nobody is ever between the player and the view. [across, up, ahead] */ export const SHOAL = [[-2.2, 0.35, -0.4], [2.2, 0, -0.7], [-3.3, 0.9, 1.1]] as const;
export const SWIM: Record<HeroId, number> = { fox: 6.4, fairy: 6.0, unicorn: 6.9, cat: 6.6 };
export interface Ctl { mx: number; mz: number; jump: boolean; jumpHeld: boolean; /** under water: rise or sink, -1..1 */ my?: number }
export class Hero {
  b: Body; anim: Animator; yaw = 0; sneaking = false; climbing = false; glow = 1; lightT = 0; chargeT = 0; pounceT = 0; coyote = 0; flying = false; busy = 0; lock = false; private jbuf = 0; private stuck = 0; idle = 0; private slotA = Math.random() * 6; private whim = 0; private whimP = new THREE.Vector3(); private lastG = true; landed = 0; stepT = 0; climbTop = 0; visible = true; follow = true; goal: { x: number; z: number; y?: number; speed?: number; then?: () => void } | null = null; hatNode?: THREE.Object3D; lift = 0; ghost = 0;
  constructor(public spec: Spec, public c: Creature) { this.b = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: spec.r, h: spec.h, step: spec.step, grounded: true, wall: null, ground: null, nx: 0, nz: 0 }; this.anim = animatorFor(c); if (spec.id === 'unicorn') (this.anim as QuadAnim).heavy = 0.6; if (spec.id === 'cat') (this.anim as QuadAnim).frantic = true; }
  get id() { return this.spec.id; } get pos() { return this.c.root.position; }
  place(x: number, y: number, z: number, yaw = this.yaw) { Object.assign(this.b, { x, y, z, vx: 0, vy: 0, vz: 0, grounded: true }); this.yaw = yaw; this.sync(0); }
  headPos(out = new THREE.Vector3()) { return out.set(this.b.x, this.b.y + this.c.h.height * 0.78 + (this.id === 'fairy' ? 0.2 : 0), this.b.z); }
  emote(e: Emotion) { this.anim.emotion = e; }
  control(w: World, i: Ctl, dt: number) {
    if (w.swim) return this.paddle(w, i, dt); const s = this.spec, b = this.b; b.h = this.sneaking ? 0.5 : s.h; let l = Math.hypot(i.mx, i.mz); this.coyote = b.grounded ? 0.12 : this.coyote - dt; this.jbuf = i.jump ? 0.14 : this.jbuf - dt; this.busy = Math.max(0, this.busy - dt); if (this.busy > 0) { l = 0; }
    let max = l < 0.62 ? s.walk + (l / 0.62) * 1.2 : s.run; if (this.sneaking) max = 2.7; if (l < 0.05) max = 0;
    if (this.climbing) { b.vy = l > 0.1 || i.jumpHeld ? 3.6 : 0.0; b.vx = -b.nx * 1.5; b.vz = -b.nz * 1.5; const c = this.climbCol; b.x += b.vx * dt * 0; b.y += b.vy * dt; if (!c || c.off) { this.climbing = false; } else { const ty = c.y1; if (b.y >= ty - 0.05) { this.climbing = false; b.vy = 4.2; b.vx = -this.cnx * 4.5; b.vz = -this.cnz * 4.5; b.grounded = false; this.pounceT = 0.25; } else if (l > 0.1 && i.mx * this.cnx + i.mz * this.cnz > 0.4) { this.climbing = false; b.vx = this.cnx * 4; b.vz = this.cnz * 4; b.vy = 3; } if (b.y <= w.groundY(b.x, b.z)) this.climbing = b.vy > 0; } this.sync(dt); return; }
    if (this.chargeT > 0) { this.chargeT -= dt; b.vx = Math.sin(this.yaw) * 12.5; b.vz = Math.cos(this.yaw) * 12.5; }
    else if (this.pounceT > 0) { this.pounceT -= dt; }
    else { const air = b.grounded || this.flying ? 1 : 0.42, k = s.acc * air; const tx = l > 0.05 ? (i.mx / l) * max : 0, tz = l > 0.05 ? (i.mz / l) * max : 0; b.vx = damp(b.vx, tx, k, dt); b.vz = damp(b.vz, tz, k, dt); if (l > 0.05) this.yaw = dampAng(this.yaw, Math.atan2(i.mx, i.mz), this.id === 'unicorn' ? 8 : 12, dt); }
    if (this.id === 'fairy') {
      const g = w.floor(b.x, b.z, b.y, 1).y, alt = b.y - g; if (this.jbuf > 0 && b.grounded) { b.vy = 4.6; b.grounded = false; this.jbuf = 0; this.flying = true; } else if (this.jbuf > 0 && !b.grounded && this.glow > 0.04 && alt < 7.5) { /* a tap in the air is a wingbeat */ b.vy = Math.max(b.vy, 5.4); this.jbuf = 0; this.glow -= 0.04; this.flying = true; }
      if (this.flying) { const ceil = 7.5; if (i.jumpHeld && this.glow > 0) { b.vy = damp(b.vy, alt > ceil ? -0.2 : 4.2, 6, dt); this.glow -= dt / 5.5; } else { b.vy = damp(b.vy, this.glow > 0 ? -1.9 : -2.8, 4, dt); } if (b.grounded && b.vy <= 0) this.flying = false; } else { b.vy = Math.max(b.vy - GRAV * dt, -4); if (!b.grounded && alt > 0.5) this.flying = true; }
      if (b.grounded) this.glow = Math.min(1, this.glow + dt * 0.9);
    } else { if (this.jbuf > 0 && this.coyote > 0) { b.vy = s.jump; b.grounded = false; this.jbuf = 0; this.coyote = 0; } if (!i.jumpHeld && b.vy > 3 && this.pounceT <= 0) b.vy = damp(b.vy, 2.5, 9, dt); b.vy = Math.max(b.vy - GRAV * dt, -26); }
    const was = b.grounded; w.move(b, dt, this.flying);
    if (this.id === 'cat' && b.wall?.climb && !this.climbing && (l > 0.3 || !b.grounded) && (i.mx * -b.nx + i.mz * -b.nz > 0.25 || !b.grounded)) { this.climbing = true; this.climbCol = b.wall; this.cnx = b.nx; this.cnz = b.nz; this.yaw = Math.atan2(-b.nx, -b.nz); b.vx = b.vz = 0; }
    if (this.lift > 0 && b.y <= w.floor(b.x, b.z, b.y, 1).y + 0.01) this.lift = 0; this.landed = !was && b.grounded ? 1 : 0; this.idle = l > 0.05 || !b.grounded ? 0 : this.idle + dt; this.sync(dt);
  }
  /** nose up or down while swimming */ pitch = 0; swimming = false; private bobT = Math.random() * 9;
  /** Swimming: a long glide, a gentle bob, and dashes that go wherever you are pointing. */
  private paddle(w: World, i: Ctl, dt: number) {
    const s = this.spec, b = this.b, my = i.my ?? 0; b.h = s.h; this.swimming = true; this.climbing = this.flying = false; this.glow = 1; this.busy = Math.max(0, this.busy - dt); const go = this.busy > 0 ? 0 : 1, l = Math.min(1, Math.hypot(i.mx, i.mz)) * go, max = SWIM[s.id] * (this.sneaking ? 0.55 : 1); this.bobT += dt;
    if (this.chargeT > 0 || this.pounceT > 0) { const v = this.chargeT > 0 ? 13 : 12, c = Math.cos(this.pitch); this.chargeT = Math.max(0, this.chargeT - dt); this.pounceT = Math.max(0, this.pounceT - dt); b.vx = Math.sin(this.yaw) * v * c; b.vz = Math.cos(this.yaw) * v * c; b.vy = Math.sin(this.pitch) * v; }
    else { const k = l > 0.05 || my ? 3.6 : 1.9; b.vx = damp(b.vx, i.mx * go * max, k, dt); b.vz = damp(b.vz, i.mz * go * max, k, dt); b.vy = damp(b.vy, my * go * max * 0.8 + Math.sin(this.bobT * 1.5) * 0.12, 4.2, dt); if (l > 0.05) this.yaw = dampAng(this.yaw, Math.atan2(i.mx, i.mz), s.id === 'unicorn' ? 5 : 7, dt); }
    w.swimMove(b, dt); this.nose(dt); this.landed = 0; this.idle = l > 0.05 || my ? 0 : this.idle + dt; this.sync(dt);
  }
  private nose(dt: number) { const b = this.b, v = Math.hypot(b.vx, b.vz); this.pitch = damp(this.pitch, clamp(Math.atan2(b.vy, Math.max(v, 2.2)), -1, 1), 5, dt); }
  /** Friends under water: a loose shoal, each at their own depth, never through a wall. */
  private shoal(w: World, lead: Hero, trail: THREE.Vector3[], idx: number, dt: number, tight: boolean, poof: (h: Hero) => void) {
    const b = this.b, L = lead.b, t = (this.bobT += dt); b.h = this.spec.h; this.swimming = true; let gx: number, gy: number, gz: number, sp = SWIM[this.id] * 1.12, stop = 0.45; const dl = Math.hypot(L.x - b.x, L.y - b.y, L.z - b.z);
    if (this.goal) { const q = this.goal; gx = q.x; gz = q.z; gy = q.y ?? L.y; sp = q.speed ?? SWIM[this.id] * 0.8; stop = 0.3; if (Math.hypot(gx - b.x, gz - b.z) < 0.5) { this.goal = null; q.then?.(); } }
    else {
      const [ox, oy, oz] = SHOAL[idx % 3], a = lead.yaw, ca = Math.cos(a), sa = Math.sin(a); const dr = tight ? 0 : 0.5; gx = L.x + ox * ca + oz * sa + Math.sin(t * 0.5 + idx * 2) * dr; gz = L.z - ox * sa + oz * ca + Math.cos(t * 0.43 + idx) * dr; gy = L.y + oy + Math.sin(t * 0.7 + idx * 1.7) * 0.4;
      if (dl > 6 && trail.length) { let k = trail.length - 1, bd = 1e9; for (let i = trail.length - 1; i >= 0; i--) { const q = trail[i], d = Math.hypot(q.x - b.x, q.y - b.y, q.z - b.z); if (d < bd) { bd = d; k = i; } } if (dl > 9 || this.stuck > 0.4) { const q = trail[Math.min(trail.length - 1, k + 3)]; gx = q.x; gy = q.y; gz = q.z; } }
      if (dl > 26 || (this.stuck > 1.5 && dl > 6)) { const q = trail[Math.max(0, trail.length - 5 - idx * 2)] ?? this.pos; poof(this); this.place(q.x + (Math.random() - 0.5), q.y + 0.2, q.z + (Math.random() - 0.5), lead.yaw); this.stuck = 0; poof(this); return; }
    }
    const dx = gx - b.x, dy = gy - b.y, dz = gz - b.z, d = Math.hypot(dx, dy, dz) || 1, go = d > stop && !this.lock, m = go ? Math.min(1, d / 1.6) : 0, px = b.x, py = b.y, pz = b.z; b.vx = damp(b.vx, (dx / d) * sp * m, 3.4, dt); b.vz = damp(b.vz, (dz / d) * sp * m, 3.4, dt); b.vy = damp(b.vy, (dy / d) * sp * m + Math.sin(t * 1.4 + idx) * 0.1, 3.4, dt); w.swimMove(b, dt);
    if (Math.hypot(b.vx, b.vz) > 0.9) this.yaw = dampAng(this.yaw, Math.atan2(b.vx, b.vz), 5, dt); else if (!this.goal && !tight) this.yaw = dampAng(this.yaw, lead.yaw, 1.5, dt); const v = Math.hypot(b.x - px, b.y - py, b.z - pz) / Math.max(dt, 1e-4); this.stuck = go && v < sp * m * 0.25 ? this.stuck + dt : Math.max(0, this.stuck - dt * 2); this.idle = 0; this.nose(dt); this.sync(dt);
  }
  climbCol: any = null; cnx = 0; cnz = 0;
  jumpNow(v = this.spec.jump) { if (this.b.grounded) { this.b.vy = v; this.b.grounded = false; } }
  pounce() { const b = this.b; if (this.pounceT > 0 || (!this.swimming && !b.grounded && this.coyote < -0.35)) return false; if (this.swimming) { this.pounceT = 0.32; this.anim.play('pounce'); return true; } this.climbing = false; this.pounceT = 0.34; b.vy = 6.6; b.vx = Math.sin(this.yaw) * 11; b.vz = Math.cos(this.yaw) * 11; b.grounded = false; this.anim.play('pounce'); return true; }
  charge() { if (this.chargeT > 0) return false; this.chargeT = 0.55; this.anim.play('horn'); return true; }
  /** Friends: keep company, wander off when something is interesting, never get lost. */
  companion(w: World, lead: Hero, trail: THREE.Vector3[], idx: number, dt: number, tight: boolean, poof: (h: Hero) => void) {
    if (w.swim) return this.shoal(w, lead, trail, idx, dt, tight, poof); const b = this.b, L = lead.b; let gx: number, gz: number, sp = this.spec.run, stop = 0.5; const dl = Math.hypot(L.x - b.x, L.z - b.z);
    if (this.goal) { gx = this.goal.x; gz = this.goal.z; sp = this.goal.speed ?? this.spec.run * 0.75; stop = 0.35; if (Math.hypot(gx - b.x, gz - b.z) < 0.5) { const t = this.goal.then; this.goal = null; t?.(); } }
    else {
      const slots = [[-1.7, -1.5], [1.7, -1.7], [-0.2, -2.9]]; const [ox, oz] = slots[idx % 3]; const spd = Math.hypot(L.vx, L.vz); const a = lead.yaw, ca = Math.cos(a), sa = Math.sin(a); gx = L.x + ox * ca + oz * sa; gz = L.z - ox * sa + oz * ca;
      if (lead.idle > 2.5 && !tight) { this.whim -= dt; if (this.whim < 0) { this.whim = 3 + Math.random() * 6; const r = this.id === 'cat' ? 5 : this.id === 'fox' ? 4.2 : this.id === 'fairy' ? 3.4 : 2.2, q = Math.random() * 6.283; this.whimP.set(L.x + Math.cos(q) * (1.4 + Math.random() * r), 0, L.z + Math.sin(q) * (1.4 + Math.random() * r)); } gx = this.whimP.x; gz = this.whimP.z; sp = this.spec.walk; stop = 0.7; } else this.whim = 0;
      if (dl > 5.5 && trail.length) { let best = trail[0], bd = 1e9; for (let i = trail.length - 1; i >= 0; i--) { const t = trail[i], d = Math.hypot(t.x - b.x, t.z - b.z); if (d > 1.2 && d < bd + 0.0 && Math.hypot(t.x - L.x, t.z - L.z) > 2) { bd = d; best = trail[Math.min(trail.length - 1, i + 2)]; } } if (dl > 9) { gx = best.x; gz = best.z; } } else if (spd > 1) sp = clamp(spd * (dl > 3.2 ? 1.15 : 0.94), 1.6, this.spec.run * 1.25);
      if (dl > 26 || (this.stuck > 1.6 && dl > 6) || Math.abs(L.y - b.y) > 9) { const t = trail[Math.max(0, trail.length - 6 - idx * 2)] ?? this.pos; poof(this); this.place(t.x + (Math.random() - 0.5), t.y, t.z + (Math.random() - 0.5), lead.yaw); this.stuck = 0; poof(this); return; }
    }
    const dx = gx - b.x, dz = gz - b.z, d = Math.hypot(dx, dz); const go = d > stop && !this.lock; const m = go ? Math.min(1, d / 1.2) : 0; const v = sp * m; const ctl = { mx: (dx / (d || 1)) * m, mz: (dz / (d || 1)) * m }; const px = b.x, pz = b.z;
    b.vx = damp(b.vx, ctl.mx * sp, 7, dt); b.vz = damp(b.vz, ctl.mz * sp, 7, dt); if (go) this.yaw = dampAng(this.yaw, Math.atan2(dx, dz), 8, dt);
    const need = lead.b.grounded ? L.y - b.y : 0;
    if (this.id === 'fairy') { const up = need > 0.8 || this.stuck > 0.35; const f = w.floor(b.x, b.z, b.y, 1).y; const wantY = Math.max(f, up ? L.y + 0.6 : f) ; b.vy = damp(b.vy, clamp((wantY - b.y) * 3, -3, 4.5), 7, dt); this.flying = b.y - f > 0.4; w.move(b, dt, this.flying); }
    else { if (b.grounded && go && (this.stuck > 0.3 || (need > 0.6 && d < 3.5))) { b.vy = Math.sqrt(2 * GRAV * clamp(Math.max(need, 0.8) + 0.5, 0.8, 3.4)); b.grounded = false; } b.vy = Math.max(b.vy - GRAV * dt, -26); w.move(b, dt); }
    const moved = Math.hypot(b.x - px, b.z - pz) / Math.max(dt, 1e-4); this.stuck = go && moved < v * 0.25 ? this.stuck + dt : Math.max(0, this.stuck - dt * 2); this.idle = go ? 0 : this.idle + dt; this.sync(dt);
  }
  faceTo(x: number, z: number, dt = 0) { const a = Math.atan2(x - this.b.x, z - this.b.z); this.yaw = dt ? dampAng(this.yaw, a, 8, dt) : a; /* nobody moves a hero who hasn't joined yet, so turn the body here as well as the idea */ this.c.root.rotation.y = this.yaw; }
  private py = 0; private prevYaw = 0; private vis = 0;
  sync(dt: number) {
    const b = this.b, r = this.c.root; if (dt === 0) { this.py = b.y; this.vis = b.y; } this.vis = b.grounded && Math.abs(b.y - this.vis) < 0.8 ? damp(this.vis, b.y, 18, dt) : b.y; r.position.set(b.x, this.vis, b.z); const tip = this.swimming ? this.pitch * (this.id === 'fairy' ? 0.35 : 0.8) : 0; r.rotation.set(-tip, this.yaw, 0, 'YXZ'); if (tip) { const c = this.spec.h * 0.55, f = Math.sin(tip) * c; r.position.x += Math.sin(this.yaw) * f; r.position.z += Math.cos(this.yaw) * f; r.position.y += c * (1 - Math.cos(tip)); } r.visible = this.visible; const a = this.anim; a.speed = Math.hypot(b.vx, b.vz, this.swimming ? b.vy : 0); if (dt > 0) a.turn = clamp(angDiff(this.prevYaw, this.yaw) / dt, -8, 8); this.prevYaw = this.yaw; a.vy = this.swimming ? 0 : b.vy; a.grounded = b.grounded || this.swimming || this.climbing || (this.id !== 'fairy' && b.vy <= 0 && b.y - this.vis > -0.1 && this.coyote > 0);
    if (!this.lock && !['ride', 'lie'].includes(a.state)) a.state = this.swimming ? 'swim' : this.climbing ? 'climb' : this.sneaking ? 'sneak' : this.idle > (this.id === 'cat' ? 4 : this.id === 'fox' ? 6 : 14) && this.id !== 'unicorn' ? 'sit' : 'idle';
  }
}
