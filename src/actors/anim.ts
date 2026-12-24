/**
 * Procedural animation. No canned clips: gait, breath, balance, glances and moods are layered every
 * frame, so characters respond to speed, turning, where their friends are and how they feel.
 */
import * as THREE from 'three';
import type { Creature } from './model';
import { clamp, damp, lerp, ss } from '../core/noise';
import { lips, type Phrase, type Speech } from '../core/speech';

export type Emotion = 'neutral' | 'happy' | 'worried' | 'cross' | 'sad' | 'surprised' | 'sly' | 'sleepy' | 'proud';
const FACE: Record<Emotion, [open: number, smile: number, brow: number, ear: number, pupil: number]> = {
  neutral: [1.06, 0.2, 0.06, 0, 1.02], happy: [1.0, 0.75, 0.14, 0.25, 1.12], worried: [1, 0, 0.75, -0.5, 0.9], cross: [0.62, 0.25, -0.9, -0.7, 0.8], sad: [0.8, 0, 0.9, -0.8, 1.15], surprised: [1.15, 0, 0.35, 0.5, 0.72], sly: [0.7, 0.5, -0.3, 0.15, 0.95], sleepy: [0.28, 0.1, 0.25, -0.3, 1], proud: [0.74, 0.6, -0.05, 0.35, 1],
};
/** How much of themselves each mood puts into talking, and which way the corners of the mouth go. */
const VERVE: Record<Emotion, [energy: number, corner: number]> = { neutral: [1, 0.1], happy: [1.25, 0.4], worried: [0.75, -0.6], cross: [1.15, -0.7], sad: [0.45, -0.9], surprised: [1.25, -0.2], sly: [0.8, 0.3], sleepy: [0.3, -0.1], proud: [1, 0.35] };
/** What hands do while the mouth is busy: [arm forward, arm out, elbow], in radians on top of whatever the body is doing. */
type Hand = readonly [number, number, number]; const REST: Hand = [0, 0, 0];
const HANDS = { offer: [-0.6, 0.3, -1.0], heart: [-0.5, -0.3, -1.6], point: [-1.2, 0.1, -0.45], raise: [-1.05, 0.5, -1.25], shrug: [-0.35, 0.42, -1.3], fling: [-0.8, 1.15, -0.6], clasp: [-0.55, -0.36, -1.25] } satisfies Record<string, Hand>;
const Q = new THREE.Quaternion(), E = new THREE.Euler(), V3 = new THREE.Vector3(), V4 = new THREE.Vector3();
const TAU = Math.PI * 2;

export abstract class Animator {
  t = Math.random() * 20; state = 'idle'; speed = 0; turn = 0; vy = 0; grounded = true; emotion: Emotion = 'neutral'; look: THREE.Vector3 | null = null; slope = 0;
  phase = Math.random(); private blinkT = 2; private sinceBlink = 0; private blink = 0; protected ly = 0; protected lp = 0; protected f = [0.92, 0.12, 0, 0, 1]; protected w: Record<string, number> = {}; private gz = new THREE.Vector2(); private gt = 0; tq = 0; one = 0; oneName = ''; scale = 1;
  constructor(public c: Creature) { if (c.h.height > 2.5) { this.poise = 0.55; this.hinge = 0.4; } }
  /** Play a one-shot gesture ('hop','nod','shake','pounce','horn','wave','bow'...) */
  play(name: string) { this.one = 1; this.oneName = name; }
  protected r(b: string, x = 0, y = 0, z = 0) { const o = this.c.bones[b]; if (o) o.quaternion.multiply(Q.setFromEuler(E.set(x, y, z, 'YXZ'))); }
  protected p(b: string, x = 0, y = 0, z = 0) { const o = this.c.bones[b]; if (o) { o.position.x += x; o.position.y += y; o.position.z += z; } }
  protected blend(k: string, on: boolean, dt: number, rate = 9) { return (this.w[k] = damp(this.w[k] ?? 0, on ? 1 : 0, rate, dt)); }
  update(dt: number) {
    this.t += dt; this.c.reset(); this.one = Math.max(0, this.one - dt * 1.15); this.tq = damp(this.tq, this.turn, 8, dt);
    const f = FACE[this.emotion]; for (let i = 0; i < 5; i++) this.f[i] = damp(this.f[i], f[i], 9, dt);
    this.blinkT -= dt; this.sinceBlink += dt; if (this.blinkT < 0) { this.blink = 1; this.sinceBlink = 0; this.blinkT = Math.random() < 0.2 ? 0.25 : 1.6 + Math.random() * 3.6; } this.blink = Math.max(0, this.blink - dt * 7);
    this.gt -= dt; if (this.gt < 0) { this.gt = 0.6 + Math.random() * 2.2; this.gz.set((Math.random() - 0.5) * 0.24, (Math.random() - 0.5) * 0.12); }
    // where is the thing I'm looking at, relative to my chest?
    let ty = 0, tp = 0, gx = this.gz.x, gy = this.gz.y;
    if (this.look) { const root = this.c.root; V3.copy(this.look); root.worldToLocal(V3); V4.copy(this.c.rest.head ?? this.c.rest.chest); V3.sub(V4); const y = Math.atan2(V3.x, V3.z); if (Math.abs(y) < 2.3) { ty = clamp(y, -1.15, 1.15); tp = clamp(-Math.atan2(V3.y, Math.hypot(V3.x, V3.z)), -0.7, 0.6); gx = clamp((y - this.ly) * 0.5, -0.28, 0.28); gy = clamp(-(tp - this.lp) * 0.5, -0.2, 0.2); } }
    else { const s = this.t * 0.37 + this.phase * 9; ty = Math.sin(s) * Math.sin(s * 0.43) * 0.45 * (this.speed < 0.3 ? 1 : 0.25); tp = Math.sin(s * 0.7) * 0.07; }
    this.ly = damp(this.ly, ty, 5, dt); this.lp = damp(this.lp, tp, 5, dt); this.gz.x = damp(this.gz.x, gx, 12, dt); this.gz.y = damp(this.gz.y, gy, 12, dt);
    const e = this.c.eye; e.open.value = this.f[0] * (1 - ss(0, 0.5, this.blink) * 0.98) * (this.state === 'sleep' ? 0 : 1); e.smile.value = this.f[1]; e.brow.value = this.f[2]; e.pupil.value = damp(e.pupil.value, this.f[4], 5, dt); e.gaze.value.copy(this.gz);
    this.follow(dt); e.open.value *= 1 + this.beat * 0.12 + this.start * 0.16; e.brow.value = clamp(e.brow.value + this.ask * 0.5 + this.beat * 0.12, -1, 1); this.pose(dt); this.act(dt); const s = this.scale; if (s !== 1) this.c.root.scale.setScalar(s);
  }
  // ---- talking and listening ----
  private sp: Speech | null = null; private ear: Speech | null = null; private st = 0; private si = -1; private pi = -1; private beat = 0; private ask = 0; private start = 0; private nodT = 0; private bow = 0; private tilt = 0; private side = 1; private busy = 0; private open = 0; private wide = 0; private crn = 0; private paw = 0;
  private aim: { L: Hand; R: Hand; tilt: number; lean: number; paw: number } = { L: REST, R: REST, tilt: 0, lean: 0, paw: 0 }; private arm = { L: [0, 0, 0], R: [0, 0, 0] };
  /** Big, old or heavy people do everything by smaller amounts. */ protected poise = 1; /** How far the arms go for a gesture; less for those who already hold them up. */ protected reach = 1; /** How far the jaw swings. */ protected hinge = 0.6;
  /** Say a line. The lips, head, hands and brows all follow the one reading of it. */
  say(s: Speech) { this.sp = s; this.ear = null; this.st = 0; this.si = this.pi = -1; }
  /** Listen to somebody else's: a nod in the right places, a tilt at a question, a start at a shout. */
  hear(s: Speech) { this.ear = s; this.sp = null; this.st = 0; this.pi = -1; }
  hush() { this.sp = this.ear = null; }
  get talking() { return !!this.sp; }
  private follow(dt: number) {
    const s = this.sp ?? this.ear; let o = 0, w = 0, lift = 0; if (s) {
      this.st += dt; const p = s.phr.findIndex((q) => this.st < q.end); if (p !== this.pi) { const was = s.phr[this.pi]; this.pi = p; if (was) { if (this.sinceBlink > 1.4) this.blinkT = Math.min(this.blinkT, 0.05 + Math.random() * 0.4); if (this.ear && was.mark !== ',' && Math.random() < 0.5) this.nodT = 1; } if (p >= 0) this.gesture(s.phr[p]); }
      const now = s.phr[p]; lift = now && this.st >= now.t - 0.1 ? 1 : now ? 0.55 : 0; if (this.sp) { const [a, b, i] = lips(s, this.st, Math.max(0, this.si)); o = a; w = b; if (i !== this.si && this.st >= (s.syl[i]?.t ?? 9e9)) { this.si = i; if (s.syl[i].stress >= 1) this.beat = Math.max(this.beat, s.syl[i].stress * 0.8); } }
      if (this.st > s.len + 0.2) this.sp = this.ear = null; }
    this.beat *= Math.exp(-dt * 6.5); this.start = damp(this.start, 0, 3, dt); this.nodT = Math.max(0, this.nodT - dt * 1.7); this.busy = damp(this.busy, this.sp ? 1 : 0, 6, dt); this.open = damp(this.open, o, 34, dt); this.wide = damp(this.wide, w, 20, dt); const now = s?.phr[this.pi];
    this.ask = damp(this.ask, lift && now?.mark === '?' ? 1 : 0, 6, dt); this.tilt = damp(this.tilt, lift * this.aim.tilt, 5, dt); this.bow = damp(this.bow, lift * this.aim.lean, 5, dt); this.paw = damp(this.paw, lift * this.aim.paw, 7, dt); for (const k of ['L', 'R'] as const) for (let i = 0; i < 3; i++) this.arm[k][i] = damp(this.arm[k][i], this.sp ? this.aim[k][i] * lift : 0, 7, dt); this.crn = damp(this.crn, VERVE[this.emotion][1], 7, dt);
  }
  private gesture(p: Phrase) {
    const e = this.emotion, any = <T>(...q: T[]) => q[Math.floor(Math.random() * q.length)], big = p.mark === '!' || p.loud, a = this.aim; a.tilt = p.mark === '?' ? this.side * 0.2 : (Math.random() - 0.5) * 0.2; a.lean = big ? 0.13 : p.mark === '?' ? 0.07 : (Math.random() - 0.4) * 0.1; a.paw = 0; if (this.ear) { a.L = a.R = REST; a.tilt *= 0.7; a.lean = 0; if (p.loud) this.start = 1; return; }
    const both = (h: Hand) => { a.L = a.R = h; }, one = (h: Hand) => { this.side = -this.side; a.L = this.side > 0 ? h : REST; a.R = this.side > 0 ? REST : h; }; a.paw = big || Math.random() < 0.3 ? 1 : 0;
    if (e === 'sleepy') both(REST); else if (e === 'sad' || e === 'worried') any(() => both(HANDS.clasp), () => one(HANDS.heart))(); else if (e === 'cross') any(() => one(HANDS.point), () => both(HANDS.shrug))(); else if (p.mark === '?') any(() => both(HANDS.shrug), () => one(HANDS.offer))(); else if (big) any(() => both(HANDS.fling), () => one(HANDS.raise))(); else if (e === 'sly') any(() => both(HANDS.clasp), () => one(HANDS.offer))(); else if (e === 'proud') any(() => one(HANDS.heart), () => one(HANDS.raise))(); else any(() => one(HANDS.offer), () => one(HANDS.offer), () => one(HANDS.heart), () => both(HANDS.offer), () => both(REST))();
  }
  /** Laid over whatever the body is already doing. */
  private act(dt: number) {
    const e = VERVE[this.emotion][0], A = this.poise * e, b = this.beat * A, on = this.oneName, env = Math.sin(Math.min(1, 1 - this.one) * Math.PI) * (this.one > 0 ? 1 : 0), H = this.c.h.height; void dt;
    const nod = Math.sin(this.nodT * Math.PI) * 0.17 * this.poise, sw = Math.sin(this.st * 2.3) * this.busy * A; this.r('head', b * 0.13 + nod - this.start * 0.12 * this.poise, sw * 0.09, this.tilt * this.poise); this.r('chest', this.bow * A - b * 0.03, sw * 0.05, sw * 0.02); if (this.speed < 0.3 && this.state !== 'ride') this.p('hips', 0, b * 0.014 * H, 0);
    const free = (this.state === 'ride' || this.state === 'work' || this.state === 'sleep' || (this as unknown as { carry?: boolean }).carry ? 0 : this.speed > 0.5 ? 0.35 : 1) * Math.min(1.1, A); for (const s of ['L', 'R'] as const) { const g = this.arm[s], k = s === 'L' ? 1 : -1, up = Math.min(1, Math.abs(g[2])); this.r('aU' + s, g[0] * free * this.reach - b * 0.10 * up, 0, k * g[1] * free); this.r('aL' + s, g[2] * free * this.reach - b * 0.34 * up, 0, 0); this.r('ear' + s, -b * 0.10 - this.start * 0.3, 0, k * this.ask * 0.16); }
    // the mouth itself: a jaw on a hinge, or a drawn mouth that opens downward from the line of the lips
    const laugh = on === 'laugh' ? env * (0.55 + 0.3 * Math.sin(this.t * 22)) : 0, roar = on === 'roar' ? env * 1.6 : on === 'howl' ? env : 0, gasp = this.emotion === 'surprised' ? 0.32 : 0, m = Math.max(this.open * (0.85 + e * 0.15), laugh, roar, gasp), j = this.c.bones.jaw, drawn = this.c.h.mouth === 'drawn', smile = !this.sp && (this.emotion === 'happy' || this.emotion === 'proud') ? 0.34 : 0;
    if (j && !drawn) { this.r('jaw', m * this.hinge); j.scale.x = 1 + this.wide * 0.12 * this.open; } const q = drawn ? j : this.c.bones.gape; if (q) q.scale.set(1 + this.wide * (this.wide < 0 ? 0.34 : 0.16) * Math.min(1, this.open * 3), Math.max(0.03, smile, Math.pow(m, 0.75) * 1.75), 1);
    const c = this.c.rest.lipL; if (c) { const d = Math.abs(c.x), y = this.crn * 0.26 * d; this.p('lipL', this.wide * 0.09 * d, y + (this.emotion === 'sly' ? d * 0.12 : 0), 0); this.p('lipR', -this.wide * 0.09 * d, y - (this.emotion === 'sly' ? d * 0.12 : 0), 0); }
    this.gesturePaw(this.paw * free * (this.sp ? 1 : 0), b);
  }
  protected gesturePaw(_up: number, _beat: number) { /* only for those who talk with their paws */ }
  protected abstract pose(dt: number): void;
}

/** Four legs: fox, cat, unicorn and other quadrupeds. Proportions come from the skeleton itself. */
export class QuadAnim extends Animator {
  private stand = 1; protected gesturePaw(up: number, beat: number) { const u = up * this.stand; this.r('fUR', -0.62 * u - beat * 0.16 * up); this.r('fLR', 1.05 * u); this.r('fPR', 0.5 * u); }
  heavy = 0; /** cats do not swim so much as argue with the water */ frantic = false; private paddle = 0; private tail = [0, 0]; private lean = 0;
  protected pose(dt: number) {
    const B = this.c.rest, H = B.hips.y, sp = this.speed, t = this.t; const heavy = this.heavy;
    const gallop = ss(4.2, 6.5, sp / (H * 2.1)), walk = clamp(sp / (H * 1.6)); const stride = lerp(H * 2.6, H * 6.2, gallop); if (this.grounded) this.phase = (this.phase + (sp / stride) * dt) % 1;
    const ph = this.phase * TAU; const air = this.blend('air', !this.grounded, dt, 12), sit = this.blend('sit', this.state === 'sit', dt, 6), sneak = this.blend('sneak', this.state === 'sneak', dt, 9), climb = this.blend('climb', this.state === 'climb', dt, 12), lie = this.blend('lie', this.state === 'sleep' || this.state === 'lie', dt, 5), ride = this.blend('ride', this.state === 'ride', dt, 8), swim = this.blend('swim', this.state === 'swim', dt, 5);
    const pad = (this.paddle += dt * lerp(1.5, this.frantic ? 9.5 : 5.2, clamp(sp / 5))); const amp = walk * (1 - sit) * (1 - lie) * (1 - air * 0.8) * (1 - swim), br = Math.sin(t * 2.1 + this.phase) * 0.5 + 0.5;
    const gb = Math.sin(ph) * gallop * amp, bob = (Math.abs(Math.sin(ph * 2)) * 0.02 * (1 - gallop) + (Math.sin(ph + 0.6) * 0.5 + 0.5) * 0.13 * gallop) * H * 2 * amp;
    this.lean = damp(this.lean, clamp(this.tq * 0.06, -0.3, 0.3) * walk, 7, dt);
    // body
    this.p('hips', 0, bob + br * 0.006 - H * (0.20 * sneak + 0.42 * sit + 0.58 * lie + 0.48 * ride), -H * 0.18 * sit);
    this.r('hips', gb * 0.16 - sit * 0.62 + air * clamp(-this.vy * 0.045, -0.5, 0.45) - climb * 1.25 + this.slope * (1 - air) + swim * Math.sin(pad * 0.5) * 0.05, 0, -this.lean * 0.6 + swim * (Math.sin(pad * 0.5 + 1) * 0.05 - clamp(this.tq * 0.12, -0.45, 0.45)));
    this.r('spine', -gb * 0.22 + sit * 0.12, this.lean * 0.5, 0); this.r('chest', -gb * 0.12 + sit * 0.22 - br * 0.018, this.lean * 0.5, 0);
    // legs: phase offsets blend from trot/walk to gallop
    const leg = (n: string, front: boolean, off: number, goff: number) => {
      const p = ph + lerp(off, goff, gallop) * TAU; const sw = Math.sin(p), lift = Math.max(0, Math.cos(p)); const A = lerp(0.52, 0.92, gallop) * (1 - heavy * 0.25); const crouch = sneak * 0.45 + lie * 1.2 + ride * 0.7;
      let u = -sw * A * amp, l = front ? -lift * 1.1 * amp : lift * 0.95 * amp, w = front ? lift * 0.7 * amp : -lift * 0.7 * amp;
      if (front) { u += crouch * 0.75 - air * 0.55 - sit * 0.28 - climb * (0.6 + Math.sin(t * 11 + off * TAU) * 0.6); l += -crouch * 1.55 + air * -0.7 + sit * 0.0; w += crouch * 0.8 + lie * 0.35; l = Math.min(l, 0); l = -l * -1; }
      else { u += -crouch * 0.75 + air * 0.45 - sit * 0.55 - climb * Math.sin(t * 11 + off * TAU) * 0.5; l += crouch * 1.45 + sit * 1.55 + air * 0.5; w += -crouch * 0.75 - sit * 0.42; }
      if (swim > 0.001) { const q = pad + off * TAU, k = 0.35 + clamp(sp / 4) * 0.65; if (front) { u += swim * (-0.55 + Math.sin(q) * 0.62 * k); l += swim * (-0.75 - Math.cos(q) * 0.55 * k); w += swim * (0.35 - Math.cos(q) * 0.4 * k); } else { u += swim * (0.42 + Math.sin(q) * 0.55 * k); l += swim * (0.55 + Math.cos(q) * 0.45 * k); w += swim * (-0.45 + Math.cos(q) * 0.3 * k); } }
      this.r(n[0] + 'U' + n[1], -u * -1, 0, 0); this.r(n[0] + 'L' + n[1], front ? -l : l, 0, 0); this.r(n[0] + 'P' + n[1], front ? -w : w, 0, 0);
    };
    leg('fL', true, 0, 0); leg('fR', true, 0.5, 0.12); leg('hL', false, 0.72, 0.52); leg('hR', false, 0.22, 0.62);
    // neck and head
    const nod = Math.sin(ph * 2) * 0.05 * amp * (1 - gallop) + gb * 0.2; const o = this.one, on = this.oneName; const env = Math.sin(Math.min(1, 1 - o) * Math.PI) * (o > 0 ? 1 : 0);
    let hx = this.lp - nod, hy = this.ly, hz = Math.sin(t * 0.6 + this.phase * 5) * 0.05 + (this.emotion === 'surprised' ? 0.12 : 0);
    if (on === 'nod') hx += Math.sin(o * 18) * 0.28 * env; if (on === 'shake') hy += Math.sin(o * 22) * 0.4 * env; if (on === 'bow') hx += env * 0.7; if (on === 'horn') { hx += env * 0.75; this.r('hips', env * 0.1); } if (on === 'howl') hx -= env * 0.7;
    this.r('neck', hx * 0.4 + sneak * 0.35 + sit * 0.2 - climb * 0.3 + (this.emotion === 'sad' ? 0.18 : 0) + lie * 0.5, hy * 0.4, 0);
    this.r('head', hx * 0.6 - swim * 0.12 - sneak * 0.3 + sit * 0.12 + climb * 0.8 + lie * 0.25 - this.slope * 0.6, hy * 0.6, hz + this.lean * 0.5);
    // ears flick, tail follows through
    const tw = Math.pow(Math.max(0, Math.sin(t * 1.7 + this.phase * 20)), 24) * 0.5, ea = this.f[3]; for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1; this.r('ear' + s, -ea * 0.25 + gallop * amp * -0.5 + (s === 'L' ? tw : 0) - air * 0.3, 0, k * (-ea * 0.32 + 0.02) - k * gallop * amp * 0.25); }
    const wag = this.emotion === 'happy' ? 0.42 : this.emotion === 'cross' ? 0.3 : 0.17, ws = this.emotion === 'happy' ? 7.5 : 1.8; this.tail[0] = damp(this.tail[0], clamp(-this.tq * 0.18, -0.6, 0.6), 5, dt); this.tail[1] = damp(this.tail[1], clamp(this.vy * 0.06, -0.6, 0.6) * air + (ea > 0 ? -0.15 : ea * -0.35) + gallop * amp * 0.35 - (sit + lie) * 0.05, 5, dt);
    for (let i = 1; i <= 5; i++) this.r('tail' + i, this.tail[1] * 0.4 + swim * (i === 1 ? 0.5 : 0) + swim * Math.sin(pad * 0.6 - i * 0.7) * 0.13 + Math.sin(t * 1.1 - i * 0.6) * 0.035 + sit * (i === 1 ? 0.55 : 0), this.tail[0] * 0.4 + Math.sin(t * ws - i * 0.75 + ph * 0) * wag * 0.32 + (sit + lie) * 0.28, 0);
    for (const [b, a] of [['mane1', 0.05], ['mane2', 0.04], ['bagL', 0.05], ['bagR', 0.05]] as const) this.r(b, Math.sin(t * 2.3 + ph) * a * (0.4 + amp) + gb * a * 2, 0, Math.sin(t * 1.7 + ph) * a * (0.5 + amp * 2));
    this.stand = (1 - swim) * (1 - lie) * (1 - ride) * (1 - air) * (1 - walk);
    if (on === 'hop' || on === 'pounce') { this.p('hips', 0, env * H * 0.55, 0); this.r('hips', Math.cos((1 - o) * Math.PI) * -0.3 * (o > 0 ? 1 : 0)); }
  }
}

/** Thimble: always a little airborne, legs trailing, wings a blur. */
export class FairyAnim extends Animator {
  private lean = 0; private fw = 0; fly = 1;
  protected pose(dt: number) {
    const t = this.t, sp = this.speed; const fl = (this.fly = damp(this.fly, this.grounded && sp < 0.4 && this.state !== 'hover' ? 0.35 : 1, 4, dt)); this.fw = damp(this.fw, clamp(sp * 0.14, 0, 0.95), 5, dt); this.lean = damp(this.lean, clamp(this.tq * 0.1, -0.5, 0.5), 6, dt); const sit = this.blend('sit', this.state === 'sit' || this.state === 'ride', dt, 6), swim = this.blend('swim', this.state === 'swim', dt, 5), up = this.blend('up', this.vy > 0.5, dt, 7) * (1 - swim);
    const o = this.one, on = this.oneName, env = Math.sin(Math.min(1, 1 - o) * Math.PI) * (o > 0 ? 1 : 0); const spin = on === 'cast' ? (1 - o) * (o > 0 ? TAU : 0) * 1 : 0;
    this.p('hips', 0, 0.16 + Math.sin(t * 2.4) * 0.05 * fl + env * (on === 'hop' ? 0.3 : 0.12), 0); this.r('hips', this.fw * (0.95 + swim * 0.42) - up * 0.2, spin * ss(0, 1, 1), -this.lean); this.r('spine', -0.06 * fl - this.fw * 0.25, 0, Math.sin(t * 2.4) * 0.03); this.r('chest', -this.fw * 0.25, 0, 0);
    const beat = lerp(Math.sin(t * lerp(26, 62, clamp(up + this.fw + 0.25 * fl))) * lerp(0.35, 0.62, fl), Math.sin(t * 6.5) * 0.55, swim), sk = swim * clamp(sp / 3); for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1; this.r('wingU' + s, 0, k * (-0.15 + beat), k * 0.15); this.r('wingD' + s, 0, k * (-0.1 - beat * 0.8), k * -0.05); 
      const sw = Math.sin(t * 2.1 + (k > 0 ? 0 : 1.3)); this.r('aU' + s, -0.12 + this.fw * 0.7 + sw * 0.1, 0, k * (-0.52 + up * -0.2 + sw * 0.06 - env * (on === 'cast' ? -1.9 : 0))); this.r('aL' + s, -0.5 + sw * 0.12, 0, k * 0.1); this.r('aH' + s, 0, 0, k * -0.15);
      const kick = Math.sin(t * 3.1 + (k > 0 ? 0 : 1.8)); this.r('lU' + s, sk * (0.1 + Math.sin(t * 11 + (k > 0 ? 0 : Math.PI)) * 0.42) - 0.22 + this.fw * 0.5 + kick * 0.12 * fl - sit * 1.2 + (k > 0 ? -0.28 : 0) * fl, 0, k * 0.03); this.r('lL' + s, 0.42 + this.fw * 0.35 + kick * 0.1 + sit * 0.9 + (k > 0 ? 0.35 : 0) * fl); this.r('lF' + s, 0.45 * fl); }
    if (on === 'wave') { this.r('aUR', 0, 0, -env * 2.1); this.r('aLR', 0, 0, Math.sin(t * 14) * 0.5 * env); }
    let hx = this.lp - this.fw * 0.55; let hy = this.ly; if (on === 'nod') hx += Math.sin(o * 18) * 0.25 * env; if (on === 'shake') hy += Math.sin(o * 22) * 0.45 * env; if (on === 'bow') { this.r('spine', env * 0.7); }
    this.r('neck', hx * 0.35, hy * 0.35); this.r('head', hx * 0.65, hy * 0.65, Math.sin(t * 0.9) * 0.07 + this.lean * 0.6); this.r('hair', Math.sin(t * 3) * 0.02, 0, Math.sin(t * 2.2) * 0.03); this.r('hat', 0, 0, Math.sin(t * 2.4 + 0.6) * 0.05);
  }
}

/** Two-legged folk: villagers, goblins, trolls, the Queen. Weight and size change the timing. */
export class BipedAnim extends Animator {
  weight = 1; private lean = 0; carry = false; long = false;
  protected pose(dt: number) {
    const t = this.t, sp = this.speed, B = this.c.rest, L = Math.max(0.12, B.lUL?.y ?? B.hips.y); const slow = 1 / Math.sqrt(this.weight); const walk = clamp(sp / (L * 2.2)); this.phase = (this.phase + (sp / (L * 4.6)) * dt) % 1; const ph = this.phase * TAU; const run = ss(L * 5, L * 9, sp);
    const sit = this.blend('sit', this.state === 'sit' || this.state === 'ride', dt, 5), sleep = this.blend('sleep', this.state === 'sleep', dt, 3), work = this.blend('work', this.state === 'work', dt, 6), dance = this.blend('dance', this.state === 'dance', dt, 6), cheer = this.blend('cheer', this.state === 'cheer', dt, 7);
    const br = Math.sin(t * 1.9 * slow + this.phase * 3), sway = Math.sin(t * 0.8 * slow); const o = this.one, on = this.oneName, env = Math.sin(Math.min(1, 1 - o) * Math.PI) * (o > 0 ? 1 : 0); this.lean = damp(this.lean, this.tq * 0.04, 6, dt); const db = Math.sin(t * 5.2) * dance;
    this.p('hips', db * 0.05 * L, Math.abs(Math.sin(ph)) * L * 0.12 * walk + Math.abs(Math.cos(t * 5.2)) * 0.18 * L * dance + Math.abs(Math.sin(t * 7)) * 0.3 * L * cheer - L * 0.78 * sit + env * (on === 'hop' ? L * 0.8 : 0), 0);
    this.r('hips', run * 0.25 + 0.04 * walk, Math.sin(ph) * 0.12 * walk + db * 0.25, Math.sin(ph) * 0.07 * walk * this.weight ** 0.3 + sway * 0.02 - this.lean); this.r('spine', br * 0.015 + sleep * 0.28 + work * (0.35 + Math.sin(t * 4) * 0.12) + env * (on === 'bow' ? 0.8 : 0) + env * (on === 'laugh' ? -0.25 + Math.sin(t * 24) * 0.06 : 0), -Math.sin(ph) * 0.18 * walk, -Math.sin(ph) * 0.05 * walk + db * 0.1); this.r('chest', br * 0.02 + sleep * 0.12, 0, 0);
    for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1; const p = ph + (k > 0 ? 0 : Math.PI); const sw = Math.sin(p), lf = Math.max(0, Math.cos(p));
      this.r('lU' + s, -sw * 0.6 * walk - sit * 1.45, 0, k * sit * 0.18); this.r('lL' + s, lf * 0.9 * walk + sit * 1.35); this.r('lF' + s, -lf * 0.2 * walk + sit * 0.05);
      const g = Math.sin(t * 1.3 * slow + k) * 0.04; this.r('aU' + s, sw * 0.55 * walk + g - (this.carry ? 1.0 : 0) - work * (0.9 + Math.sin(t * 4 + k) * 0.4) - sit * 0.35 + env * (on === 'point' && k < 0 ? -1.5 : 0) - env * (on === 'shrug' ? 0.4 : 0), 0, k * (-this.armDrop + dance * (1.0 + db * 0.6 * k) + cheer * (1.9 + Math.sin(t * 9 + k) * 0.2) + env * (on === 'shrug' ? 0.5 : 0))); this.r('aL' + s, -0.32 - walk * 0.3 - (this.carry ? 0.5 : 0) - work * 0.4 - env * (on === 'shrug' ? 0.8 : 0), 0, 0); }
    if (on === 'wave') { this.r('aUR', 0, 0, -env * 2.3); this.r('aLR', 0, 0, Math.sin(t * 13) * 0.45 * env); }
    let hx = this.lp + sleep * 0.35 + br * -0.01, hy = this.ly * (1 - sleep); if (on === 'nod') hx += Math.sin(o * 16) * 0.22 * env; if (on === 'shake') hy += Math.sin(o * 20) * 0.4 * env; if (on === 'laugh') hx -= env * 0.35;
    this.r('neck', hx * 0.4, hy * 0.4); this.r('head', hx * 0.6, hy * 0.6, sway * 0.04 + db * -0.12);
    const ea = this.f[3], tw = Math.pow(Math.max(0, Math.sin(t * 1.5 + this.phase * 9)), 26) * 0.5; for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1; this.r('ear' + s, -ea * 0.2 + tw * (k > 0 ? 1 : 0) + Math.sin(ph * 2) * 0.1 * walk, 0, k * -ea * 0.35); this.r('ant' + s, Math.sin(t * 1.6 + k) * 0.08, 0, k * Math.sin(t * 1.1) * 0.06); this.r('wing' + s, 0, k * (Math.sin(t * 0.9) * 0.05 + (this.w.spread = damp(this.w.spread ?? 0, this.state === 'spread' ? 1 : 0, 2.2, dt)) * 0.9), 0); }
    for (let i = 1; i <= 4; i++) { this.r('tail' + i, 0, Math.sin(t * 2 - i * 0.7) * (this.emotion === 'happy' ? 0.22 : 0.1), 0); this.r('cape' + i, -walk * 0.12 - Math.sin(t * 1.4 - i * 0.7) * 0.035, 0, 0); }
  }
  armDrop = 0.55;
}
/** Grandmother Cinder. Everything about her is slow, except her eyes. States: loaf, sleep, stand, fly, low (chin on the floor). */
export class DragonAnim extends Animator {
  /** 0 glide .. 1 hard flapping */ flap = 0.5; bank = 0; pitch = 0; /** one wing held awkwardly */ sore = 0; spread = 0; private wp = 0; private fb = 0; private fp = 0; private fl = 0.5;
  protected pose(dt: number) {
    const t = this.t, st = this.state, B = (k: string, on: boolean, r = 2.4) => this.blend(k, on, dt, r); const fly = B('fly', st === 'fly', 3), sleep = B('sleep', st === 'sleep', 1.4), loaf = B('loaf', st === 'loaf' || st === 'low' || st === 'sleep' || st === 'idle'), low = B('low', st === 'low'), open = B('open', st === 'spread' || this.spread > 0.01, 2); const o = this.one, on = this.oneName, env = Math.sin(Math.min(1, 1 - o) * Math.PI) * (o > 0 ? 1 : 0);
    const br = Math.sin(t * lerp(1.0, 0.7, sleep)), g = 1 - fly; this.fl = damp(this.fl, this.flap, 3, dt); this.fb = damp(this.fb, this.bank, 5, dt); this.fp = damp(this.fp, this.pitch, 5, dt); this.wp += dt * lerp(2.6, 6.4, this.fl); const w = Math.sin(this.wp), w2 = Math.sin(this.wp - 0.9), w3 = Math.sin(this.wp - 1.7), A = 0.10 + this.fl * 0.52;
    const walk = clamp(this.speed / 2.4) * g; this.phase = (this.phase + (this.speed / 6.5) * dt) % 1; const ph = this.phase * TAU;
    // body
    this.p('hips', 0, -1.35 * loaf * g + br * 0.05 * g + Math.abs(Math.sin(ph)) * 0.12 * walk - w * 0.35 * A * fly * 2, 0); this.r('hips', this.fp * fly - 0.06 * loaf * g + env * (on === 'laugh' ? 0.05 : 0), 0, -this.fb * 0.9 * fly); this.r('spine', (w2 * 0.05 * this.fl) * fly + br * 0.012, 0, 0); this.r('chest', br * -0.016 * g - w2 * 0.05 * A * fly + 0.05 * loaf * g, 0, 0);
    // legs: tucked when flying, folded under her like a cat when resting
    for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1; const f = Math.sin(ph + (k > 0 ? 0 : Math.PI)), h = Math.sin(ph + (k > 0 ? Math.PI * 0.9 : -0.1)); this.r('fU' + s, -1.15 * loaf * g + fly * 0.95 + f * 0.38 * walk, 0, k * 0.12 * loaf * g); this.r('fL' + s, -0.2 * loaf * g + fly * 0.45 - Math.max(0, Math.cos(ph + (k > 0 ? 0 : Math.PI))) * 0.5 * walk); this.r('fP' + s, 1.15 * loaf * g + fly * 0.5); this.r('hU' + s, -0.85 * loaf * g + fly * 0.9 + h * 0.36 * walk, 0, k * 0.22 * loaf * g); this.r('hL' + s, 1.35 * loaf * g + fly * 0.55 + Math.max(0, Math.cos(ph + (k > 0 ? Math.PI : 0))) * 0.4 * walk); this.r('hP' + s, -0.62 * loaf * g + fly * 0.7);
      // wings: folded like umbrellas, or doing the thing they were made for
      const so = this.sore * (k > 0 ? 1 : 0), fold = g * (1 - Math.max(open, this.spread) * (1 - so * 0.5)); this.r('wing1' + s, fold * -0.15, k * (fold * 1.15 + fly * (-0.1 - w * 0.06)), k * (fold * 0.42 + (1 - fold) * g * 0.12 + br * 0.015 + fly * (-0.22 + w * A * 1.25) - so * 0.2)); this.r('wing2' + s, fold * 0.2, k * (fold * -1.9 + fly * (0.12 * (1 - w2))), k * (fold * -0.55 + fly * (-0.05 + w2 * A * 0.85) - so * 0.25)); this.r('wing3' + s, 0, k * (fold * 2.55 + fly * 0.18), k * (fold * 0.3 + fly * (-0.08 + w3 * A * 0.8))); }
    // a long neck to look down a long nose with
    let hx = this.lp + (on === 'nod' ? Math.sin(o * 12) * 0.2 * env : 0), hy = this.ly + (on === 'shake' ? Math.sin(o * 14) * 0.3 * env : 0); const lau = on === 'laugh' ? env : 0; const cu = [0.3, 0.4, 0.42, 0.36];
    for (let i = 1; i <= 4; i++) this.r('neck' + i, [1.0, 0.62, -0.3, -0.55][i - 1] * low * g * (1 - sleep) + sleep * [0.95, 0.66, -0.2, -0.5][i - 1] + fly * [0.52, 0.36, -0.12, -0.3][i - 1] + Math.sin(t * 0.55 - i * 0.7) * 0.035 * (1 - sleep) + hx * 0.16 * (1 - low) - lau * 0.12 + br * 0.008, (hy * 0.19 + Math.sin(t * 0.38 - i * 0.6) * 0.03) * (1 - sleep) + sleep * cu[i - 1] * 1.05 - this.fb * 0.10 * fly, 0);
    this.r('head', -0.5 * low * g * (1 - sleep) + hx * 0.5 - sleep * 0.62 + fly * -0.42 - fly * this.fp * 0.5 + lau * -0.2 + 0.1 * g * (1 - low) * (1 - sleep), hy * 0.3 * (1 - sleep) + sleep * 0.3, Math.sin(t * 0.5 + 1) * 0.04 + fly * this.fb * 0.5 + (this.emotion === 'surprised' ? 0.14 : 0));
    for (const s of ['L', 'R']) this.r('ear' + s, -this.f[3] * 0.2 + fly * -0.5, 0, (s === 'L' ? -1 : 1) * this.f[3] * 0.3);
    for (let i = 1; i <= 5; i++) this.r('tail' + i, g * loaf * (i < 3 ? 0.05 : 0.02) + fly * (Math.sin(this.wp - i * 0.7) * 0.07 * (0.4 + this.fl) + this.fp * -0.1), g * (0.46 * loaf + Math.sin(t * 0.7 - i * 0.8) * 0.07 * (1 + (this.emotion === 'happy' ? 1.2 : 0))) + fly * (this.fb * 0.13 + Math.sin(t * 1.1 - i * 0.6) * 0.06), 0);
  }
}
/** Lake-folk: upright and swaying when they stop to talk, flat out and rippling when they don't. */
export class MerAnim extends Animator {
  protected reach = 0.5;
  private ph = Math.random() * 6; private prone = 0; private lean = 0; /** how far the nose is up or down when travelling */ dive = 0;
  protected pose(dt: number) {
    const t = this.t, sp = this.speed; this.prone = damp(this.prone, ss(0.7, 3.2, sp), 3.6, dt); const pr = this.prone, up = 1 - pr; this.ph += dt * (1.5 + Math.min(sp, 9) * 0.95); this.lean = damp(this.lean, clamp(this.tq * 0.14, -0.7, 0.7), 5, dt); const sit = this.blend('sit', this.state === 'sit' || this.state === 'ride', dt, 4), work = this.blend('work', this.state === 'work', dt, 6), cheer = this.blend('cheer', this.state === 'cheer' || this.state === 'dance', dt, 6), stuck = this.blend('stuck', this.state === 'stuck', dt, 6);
    const o = this.one, on = this.oneName, env = Math.sin(Math.min(1, 1 - o) * Math.PI) * (o > 0 ? 1 : 0), w = (i: number) => Math.sin(this.ph - i * 0.62), br = Math.sin(t * 1.6 + this.phase * 6), twirl = on === 'hop' || on === 'twirl' ? (1 - o) * TAU * (o > 0 ? 1 : 0) : 0;
    this.p('hips', 0, br * 0.035 * up * (1 - sit) + env * (on === 'hop' ? 0.3 : 0) + cheer * Math.sin(t * 5) * 0.12 - pr * 0.25, pr * 0.1); this.r('hips', pr * (1.38 - this.dive) + 0.06 * up + w(0) * 0.10 * pr + stuck * 0.9, twirl, -this.lean * (0.4 + pr * 0.8)); this.r('spine', -w(-0.6) * 0.10 * pr - 0.05 * up + br * 0.015 + work * 0.22 + (on === 'bow' ? env * 0.75 : 0) - pr * 0.12, 0, Math.sin(t * 0.7) * 0.03 * up); this.r('chest', -w(-1) * 0.07 * pr + br * 0.02 - pr * 0.10 + (on === 'laugh' ? Math.sin(t * 22) * 0.05 * env - env * 0.2 : 0), this.lean * 0.3, 0);
    // the tail: a lazy S at rest, a travelling wave at speed
    const A = lerp(0.10, 0.30, pr) + cheer * 0.14, rest = [-0.16, 0.05, 0.16, 0.22, 0.24, 0.22], sat = [-1.25, -0.22, 0.35, 0.75, 0.55, 0.2]; for (let i = 1; i <= 6; i++) this.r('tail' + i, w(i) * A * (0.55 + i * 0.10) + rest[i - 1] * up * (1 - sit) + sat[i - 1] * sit + stuck * Math.sin(t * 9 - i) * 0.12, Math.sin(t * 0.55 - i * 0.45 + this.phase * 7) * 0.07 * up + this.lean * 0.10, Math.sin(t * 0.8 - i * 0.5) * 0.05 * up);
    for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1, q = Math.sin(t * 1.25 + (k > 0 ? 0 : 1.7)), flap = Math.sin(this.ph * 0.5 + (k > 0 ? 0 : 0.5)); this.r('fin' + s, w(7) * (A * 1.3 + 0.08), 0, k * (0.10 * br - pr * 0.22)); this.r('fin2' + s, w(8.2) * (A * 1.7 + 0.12), 0, k * -pr * 0.12); this.r('hip' + s, w(1.5) * 0.18, 0, k * (Math.sin(t * 1.7 + k) * 0.12 + 0.05 - pr * 0.25)); this.r('ear' + s, 0, 0, k * (this.f[3] * 0.35 + Math.sin(t * 2.2 + k) * 0.06) - k * pr * 0.25);
      // arms scull at rest and lie back along the body at speed
      this.r('aU' + s, up * (-0.10 + q * 0.14) + pr * (0.35 + flap * 0.28) - work * (0.8 + Math.sin(t * 3 + k) * 0.25) - sit * 0.2 + (on === 'point' && k < 0 ? -1.5 * env : 0) - stuck * 1.2, 0, k * (up * (0.10 + q * 0.12) - pr * 0.28 - (on === 'shrug' ? -0.5 * env : 0) + cheer * (1.7 + Math.sin(t * 8 + k) * 0.2) + (on === 'cast' ? env * 1.4 : 0))); this.r('aL' + s, -0.32 * up + pr * 0.15 - q * 0.10 * up - work * 0.5 - (on === 'shrug' ? env * 0.8 : 0)); this.r('aH' + s, q * 0.2 * up - 0.1, 0, k * q * 0.1); }
    if (on === 'wave') { this.r('aUR', 0, 0, -env * 2.2); this.r('aLR', 0, 0, Math.sin(t * 12) * 0.5 * env); }
    let hx = this.lp, hy = this.ly; if (on === 'nod') hx += Math.sin(o * 15) * 0.24 * env; if (on === 'shake') hy += Math.sin(o * 18) * 0.42 * env; const tuck = pr * (0.95 - this.dive * 0.5); this.r('neck', hx * 0.4 - tuck * 0.45, hy * 0.4, 0); this.r('head', hx * 0.6 - tuck * 0.55, hy * 0.6, Math.sin(t * 0.8 + this.phase * 5) * 0.05 + this.lean * 0.4 + (this.emotion === 'surprised' ? 0.1 : 0));
    for (let i = 1; i <= 3; i++) this.r('hair' + i, 0.22 * up + Math.sin(t * 1.15 - i * 0.8) * 0.13 - pr * 0.30 + w(i) * 0.07 * pr, Math.sin(t * 0.8 - i * 0.7) * 0.10 + this.lean * -0.2, Math.sin(t * 0.95 - i * 0.6 + 1) * 0.09); for (let i = 1; i <= 3; i++) this.r('cape' + i, 0.14 * up + Math.sin(t * 1.0 - i * 0.8) * 0.10 - pr * 0.05 + w(i + 1) * 0.08 * pr, 0, Math.sin(t * 0.7 - i * 0.7) * 0.05);
  }
}
/** Old Moss. Four slow oars and a great deal of patience. */
export class TurtleAnim extends Animator {
  /** 0 resting on the lakebed .. 1 swimming */ stroke = 0; private s = 0; private ph = 0; bank = 0;
  protected pose(dt: number) {
    const t = this.t; this.s = damp(this.s, Math.max(this.stroke, clamp(this.speed / 3)), 1.6, dt); const s = this.s, r = 1 - s; this.ph += dt * lerp(0.5, 1.7, s); const w = Math.sin(this.ph), c = Math.cos(this.ph), sleep = this.blend('sleep', this.state === 'sleep', dt, 1.5), pull = this.blend('stuck', this.state === 'stuck', dt, 3), o = this.one, on = this.oneName, env = Math.sin(Math.min(1, 1 - o) * Math.PI) * (o > 0 ? 1 : 0);
    this.p('hips', 0, Math.sin(t * 0.8) * 0.05 * r + w * -0.22 * s, 0); this.r('hips', c * 0.05 * s + pull * Math.sin(t * 2.1) * 0.03, 0, -this.bank);
    for (const q of ['L', 'R']) { const k = q === 'L' ? 1 : -1; this.r('fU' + q, w * 0.22 * s + pull * Math.sin(t * 2.1 + k) * 0.12, k * (0.15 * r - c * 0.45 * s), k * (-0.20 * r + w * 0.62 * s)); this.r('fL' + q, 0, k * -0.25 * r, k * (-0.12 * r + Math.sin(this.ph - 0.8) * 0.50 * s)); this.r('hU' + q, 0, k * Math.sin(this.ph + 1) * 0.25 * s, k * (-0.18 * r + Math.sin(this.ph + 2) * 0.22 * s)); this.r('hL' + q, Math.sin(this.ph + 1.4) * 0.2 * s, 0, k * -0.1); }
    const hx = this.lp + (on === 'nod' ? Math.sin(o * 9) * 0.22 * env : 0) - (on === 'laugh' ? env * 0.25 : 0), hy = this.ly + (on === 'shake' ? Math.sin(o * 9) * 0.3 * env : 0); this.r('neck1', hx * 0.3 + Math.sin(t * 0.7) * 0.03 + sleep * 0.22 - 0.10 * r * (1 - sleep), hy * 0.3, 0); this.r('neck2', hx * 0.35 - 0.12 * r * (1 - sleep), hy * 0.35, 0); this.r('head', hx * 0.35 + sleep * 0.1 + 0.16 * r * (1 - sleep), hy * 0.35, Math.sin(t * 0.5) * 0.04); this.r('tail1', 0, Math.sin(t * 0.9) * 0.15, 0); this.r('tail2', 0, Math.sin(t * 0.9 - 0.8) * 0.2, 0);
  }
}
export function animatorFor(c: Creature): Animator { return c.h.kind === 'quad' ? new QuadAnim(c) : c.h.kind === 'fairy' ? new FairyAnim(c) : c.h.kind === 'dragon' ? new DragonAnim(c) : c.h.kind === 'mer' ? new MerAnim(c) : c.h.kind === 'turtle' ? new TurtleAnim(c) : new BipedAnim(c); }
