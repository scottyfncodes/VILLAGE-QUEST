/** The conductor: heroes, camera, conversation, cutscenes, interaction and progress. */
import * as THREE from 'three';
import { Engine } from '../core/engine';
import { U, type Mood, mixMood } from '../core/atmos';
import { Input, type Act } from '../core/input';
import { Audio } from '../core/audio';
import { Hud } from '../ui/hud';
import { btn, h } from '../ui/dom';
import { creature } from '../actors/model';
import type { Emotion } from '../actors/anim';
import type { Creature } from '../actors/model';
import { speech } from '../core/speech';
import type { Animator } from '../actors/anim';
import { clamp, damp, dampAng, lerp, ss, angDiff } from '../core/noise';
import { Hero, SPECS, SHOAL } from './hero';
import { HEROES, type HeroId, type Save, type Options, writeSave } from './state';
import type { Region, Use } from './region';
import type { Npc } from './npc';
import { Sparks } from '../world/fx';
import { attachWear } from './wear';
import { Lessons } from './lessons';
import { airBubble } from '../world/deep';
import { PEOPLE, LORE, JNAMES, type JCat } from './lore';

type Task = { f: (dt: number) => boolean; r: () => void };
export interface SayOpt { e?: Emotion; act?: string; shot?: 'close' | 'two' | 'wide' | 'keep'; to?: string }
const V = () => new THREE.Vector3(); const tmp = V(), tmp2 = V(), tmp3 = V();

export class Game {
  hud: Hud; heroes = {} as Record<HeroId, Hero>; joined: HeroId[] = []; region: Region | null = null; cam = { yaw: 0, pitch: 0.2, dist: 5, tx: 0, ty: 0, tz: 0, free: 0, boom: 1, fov: 50, zoom: 1 }; trail: THREE.Vector3[] = []; tasks: Task[] = []; sparks = new Sparks(); lampL = { p: V(), r: 11, c: new THREE.Color('#bff0a0'), i: 0, flicker: 0.04 }; cine = false; talking = false; paused = false; mode: 'title' | 'play' | 'flight' | 'race' | 'menu' = 'title'; fast = false; private bub: { el: HTMLElement; who: () => THREE.Vector3 | null; t: number }[] = []; private skipReq = false; private camHold = false; private talkers: string[] = []; private moodT: { a: Mood; b: Mood; t: number; d: number } | null = null; private curMood: Mood | null = null; time = 0; regionFactory: Record<string, (g: Game) => Region> = {}; openJournal: () => void = () => {}; pause: () => void = () => {}; onFlag: ((k: string) => void) | null = null; private banter = 14; banterPool: (() => Promise<void> | void)[] = []; racing: (() => void) | null = null; override: ((dt: number) => void) | null = null; private hidden = new Set<HeroId>(); cutsOn = true;
  constructor(public e: Engine, public input: Input, public audio: Audio, public save: Save, public opt: Options) { this.hud = new Hud(this); e.scene.add(this.sparks.pts); this.lampL.i = 0; }
  get hero() { return this.heroes[this.save.hero]; }
  name(id: string) { return (this.save.names as any)[id] ?? PEOPLE[id]?.name ?? id; }
  flag(k: string) { return this.save.flags[k] ?? 0; }
  /** Write something new in the Adventure Journal. */
  learn(cat: JCat, id: string, quiet = false) { const l = (this.save.pages[cat] ??= []); if (l.includes(id)) return false; l.push(id); const e = LORE[cat][id]; if (!quiet && e && !this.fast) { this.hud.note(e.t, JNAMES[cat]); this.audio.sfx('scribble', 0.6); } this.persist(); return true; }
  knows(cat: JCat, id: string) { return this.save.pages[cat]?.includes(id) ?? false; }
  set(k: string, v = 1) { if (this.save.flags[k] === v) return; this.save.flags[k] = v; this.onFlag?.(k); this.persist(); }
  /** Set by the interface: the end-of-chapter card. */
  ending: () => Promise<void> = async () => {};
  /** While the title screen is up the world is only scenery, and the real save must not be touched. */
  attract = false;
  persist() { if (!this.attract) writeSave(this.save); }
  /** Pick up a journey exactly where it was left. */
  async resume(s: Save) { this.attract = false; this.save = s; this.joined = HEROES.filter((h) => s.flags['join_' + h] || s.region !== 'village'); for (const h of HEROES) { const q = this.heroes[h]; q.visible = false; q.lock = false; q.anim.state = 'idle'; q.sync(0); attachWear(q, s.wear[h]); } this.override = null; this.freeCam(); await this.go(s.region, s.spawn); }
  async init() { for (const id of HEROES) { const c = await creature(id, this.e.q.shells); const hr = new Hero(SPECS[id], c); c.root.visible = false; this.heroes[id] = hr; this.e.scene.add(c.root); attachWear(hr, this.save.wear[id]); } }

  // ---- time -------------------------------------------------------------
  run(f: (dt: number) => boolean) { return new Promise<void>((r) => this.tasks.push({ f, r })); }
  wait(s: number) { if (this.fast) return Promise.resolve(); let t = 0; return this.run((dt) => (t += dt) >= s || (this.skipReq && this.cine)); }
  tween(s: number, f: (k: number) => void, ease = true) { let t = 0; if (this.fast) { f(1); return Promise.resolve(); } return this.run((dt) => { t += dt; const k = this.skipReq && this.cine ? 1 : clamp(t / s); f(ease ? ss(0, 1, k) : k); return k >= 1; }); }
  until(c: () => boolean) { return this.run(() => c()); }

  // ---- places -------------------------------------------------------------
  async go(region: string, spawn = 'start', o: { iris?: boolean; quiet?: boolean } = {}) {
    this.input.enabled = false; const old = this.region; if (old && o.iris !== false) { this.audio.sfx('iris'); await this.tween(0.7, (k) => { this.e.iris = 1 - k; }); } this.e.iris = 0; this.e.fade = 1; const L = h('div', 'scr load', `<div><div class="orb"></div><p>${loadLine(region)}</p></div>`); this.hud.root.append(L); this.hud.show(false);
    if (old) { old.exit(); this.e.scene.remove(old.g); disposeTree(old.g); this.region = null; } this.e.lamps = [this.lampL]; this.uses = null; this.hud.setPrompt(0, 0, null); this.banterPool = []; this.override = null;
    this.input.letGo(); await new Promise((r) => setTimeout(r, 30)); const R = this.regionFactory[region](this); await R.build(); this.region = R; this.e.scene.add(R.g); this.e.lamps.push(...R.lamps); this.save.region = region; this.save.spawn = spawn; this.setMood(R.mood()); for (const id of HEROES) { const q = this.heroes[id]; q.swimming = R.w.swim; q.pitch = 0; airBubble(q, R.w.swim); } this.hud.root.classList.toggle('swimming', R.w.swim); this.e.underwater = R.w.swim ? 1 : 0; const s = R.spawns[spawn] ?? R.spawns.start; this.placeParty(s[0], s[1], s[2], s[3]); this.audio.music(R.music); this.audio.ambience(R.amb); this.persist();
    this.e.renderer.compile(this.e.scene, this.e.camera); this.snapCam(); this.mode = this.attract ? 'title' : 'play'; if (!this.attract) R.enter(spawn); this.step(0.016); await new Promise((r) => setTimeout(r, 60)); L.style.transition = 'opacity .5s'; L.style.opacity = '0'; setTimeout(() => L.remove(), 500); this.e.fade = 0; if (!this.cine && !this.attract) { this.input.enabled = !this.talking; this.hud.show(!this.talking); } this.hud.setParty(this.joined, this.save.hero); if (o.iris !== false) { void this.tween(1.0, (k) => { this.e.iris = k; }); } else this.e.iris = 1;
  }
  placeParty(x: number, z: number, yaw: number, y?: number) { const w = this.region!.w; const lead = this.hero; lead.place(x, y ?? w.floor(x, z, w.swim ? 0 : 999, 0).y + (w.swim ? 1 : 0), z, yaw); lead.visible = this.joined.includes(lead.id) || this.joined.length === 0; this.trail = []; let i = 0; for (const id of HEROES) { const q = this.heroes[id]; if (q === lead) continue; q.visible = this.joined.includes(id) && !this.hidden.has(id); if (!q.visible) { q.sync(0); continue; } const a = yaw + Math.PI + (i - 1) * 0.75, r = 2.1, [ox, , oz] = SHOAL[i % 3]; const px = x + (w.swim ? ox * Math.cos(yaw) + oz * Math.sin(yaw) : Math.sin(a) * r), pz = z + (w.swim ? oz * Math.cos(yaw) - ox * Math.sin(yaw) : Math.cos(a) * r); q.place(px, w.swim ? Math.max(lead.b.y + (i % 2 ? 0.5 : 0), w.groundY(px, pz) + 0.3) : w.floor(px, pz, lead.b.y + 1.5, 1).y, pz, yaw); q.goal = null; i++; } this.cam.yaw = yaw + Math.PI; this.cam.pitch = 0.2; this.snapCam(); }
  /** Close the storybook for a blink, move the furniture, and open it again. */
  async blink(f: () => void | Promise<void>) { this.audio.sfx('iris'); await this.tween(0.35, (k) => { this.e.iris = 1 - k; }); await f(); await this.tween(0.45, (k) => { this.e.iris = k; }); }
  snapCam() { const b = this.hero.b; this.cam.tx = b.x; this.cam.ty = b.y; this.cam.tz = b.z; }
  setMood(m: Mood, d = 0) { if (d <= 0 || !this.curMood || this.fast) { this.curMood = m; this.moodT = null; this.e.applyMood(m); return; } this.moodT = { a: this.curMood, b: m, t: 0, d }; }

  // ---- heroes -------------------------------------------------------------
  join(id: HeroId) { if (!this.joined.includes(id)) { this.joined.push(id); this.heroes[id].visible = true; this.set('join_' + id); this.hud.setParty(this.joined, this.save.hero); } }
  switchTo(id: HeroId, quiet = false) { if (id === this.save.hero || !this.joined.includes(id) || this.cine || this.talking || this.mode !== 'play' || this.hidden.has(id)) return false; const old = this.hero; old.sneaking = false; old.climbing = false; old.chargeT = 0; this.save.hero = id; const n = this.hero; n.goal = null; n.lock = false; n.idle = 0; this.trail = [n.pos.clone()]; this.hud.setParty(this.joined, id); this.hud.want(null); if (!quiet) { const p = n.headPos(); this.sparks.emit(p.x, p.y - 0.4, p.z, { n: 22, col: n.spec.col, spd: 1.9, size: 0.12 }); this.audio.sfx('switch'); this.audio.voice(id, 1); n.anim.play('hop'); } return true; }
  hide(id: HeroId, on: boolean) { if (on) this.hidden.add(id); else this.hidden.delete(id); const q = this.heroes[id]; q.c.root.visible = q.visible = !on && this.joined.includes(id); }

  /** Sit a hero on something that moves. */
  seat(id: HeroId, on: THREE.Object3D, x: number, y: number, z: number, ry = 0) { const q = this.heroes[id], r = q.c.root; on.updateWorldMatrix(true, false); tmp.set(x, y, z).applyMatrix4(on.matrixWorld); r.position.copy(tmp); on.getWorldQuaternion(r.quaternion); if (ry) r.rotateY(ry); r.visible = q.visible; Object.assign(q.b, { x: tmp.x, y: tmp.y, z: tmp.z, vx: 0, vy: 0, vz: 0 }); q.lock = true; q.anim.state = 'ride'; q.anim.speed = 0; q.anim.grounded = true; q.anim.vy = 0; }
  unseat() { for (const id of HEROES) { const q = this.heroes[id]; q.lock = false; q.anim.state = 'idle'; q.c.root.rotation.set(0, q.yaw, 0); } }

  // ---- speech -------------------------------------------------------------
  who(id: string): Hero | Npc | null { return (this.heroes as any)[id] ?? this.region?.npcs.find((n) => n.id === id) ?? null; }
  private headOf(id: string) { const w = this.who(id); return w ? w.headPos(V()) : null; }
  /** Where the face really is: on four legs, that's a good way in front of the middle. */
  private faceOf(id: string) { const w = this.who(id), p = this.headOf(id); if (!w || !p || w.c.h.kind === 'dragon') return p; const h = w.c.rest.head, k = w.c.root.scale.x, s = Math.sin(w.yaw), c = Math.cos(w.yaw); if (h) { p.x += (h.x * c + h.z * s) * k; p.z += (h.z * c - h.x * s) * k; } return p; }
  private col(id: string) { return (SPECS as any)[id]?.col ? shade((SPECS as any)[id].col) : PEOPLE[id]?.col ?? '#6d4fa0'; }
  private adv: (() => void) | null = null;
  advance() { this.adv?.(); }
  /** One line of dialogue. Resolves when the player moves on. */
  async say(id: string, text: string, o: SayOpt = {}) { if (!this.begin(id, text, o)) return; await this.type(false); this.quiet(); this.audio.sfx('page', 0.35); }
  async choose(id: string, text: string, opts: string[], o: SayOpt = {}): Promise<number> {
    if (!this.begin(id, text, { shot: 'two', ...o })) return this.pick(opts); await this.type(true); const T = this.hud.talk; T.classList.remove('done');
    const box = T.querySelector('.opts') as HTMLElement; let sel = -1; box.innerHTML = ''; opts.forEach((t, i) => box.append(btn('', this.fill(t), () => { sel = i; }))); const kids = [...box.children] as HTMLElement[]; if (!this.input.touch) kids[0]?.focus({ preventScroll: true }); this.choosing = true;
    const K = (e: KeyboardEvent) => { const n = Number(e.key), f = kids.indexOf(document.activeElement as HTMLElement); if (n >= 1 && n <= opts.length) sel = n - 1; if (e.key === 'ArrowDown' || e.key === 's') kids[Math.min(opts.length - 1, f + 1)].focus(); if (e.key === 'ArrowUp' || e.key === 'w') kids[Math.max(0, f - 1)].focus(); if (e.key === 'e' && f >= 0) sel = f; };
    addEventListener('keydown', K); this.adv = null; await this.run(() => sel >= 0); removeEventListener('keydown', K); this.choosing = false; this.quiet(); box.innerHTML = ''; this.audio.sfx('tick'); return sel;
  }
  /** One reading of a line, at the speaker's own pace, shared by their mouth and their voice. */
  private read(id: string, text: string) { return speech(text, clamp((PEOPLE[id] ?? PEOPLE.voice).voice.rate ?? 1, 0.6, 1.4)); }
  /** Everybody near enough to be listening. */
  private around(id: string) { const s = this.headOf(id), out: Animator[] = []; if (!s) return out; for (const h of this.joined) if (h !== id && this.heroes[h].visible) out.push(this.heroes[h].anim); for (const n of this.region?.npcs ?? []) if (n.on && n.id !== id && (n.busy || this.talkers.includes(n.id)) && Math.hypot(n.x - s.x, n.z - s.z) < 12 && !n.anim.talking) out.push(n.anim); return out; }
  private quiet() { this.audio.hush(); for (const h of HEROES) this.heroes[h].anim.hush(); for (const n of this.region?.npcs ?? []) n.anim.hush(); }
  private line = '';
  private begin(id: string, raw: string, o: SayOpt) {
    const text = (this.line = this.fill(raw)), w = this.who(id); this.quiet(); for (const b of this.bub) b.t = 0; if (w) { const a = w.anim; if (o.e) { if ('emote' in w) (w as Hero).emote(o.e); else (w as Npc).emotion = o.e; } if (o.act) a.play(o.act); a.say(this.read(id, text)); } if (this.fast) { this.log.push(`${id}: ${text}`); return false; } if (this.skipReq && this.cine) return false;
    this.talking = true; this.input.enabled = false; if (o.shot !== 'keep' && !this.camHold && w) this.frame(id, o.shot ?? (text.length < 60 ? 'close' : 'two')); const T = this.hud.talk; T.querySelector('.who')!.textContent = this.name(id); T.style.setProperty('--c', this.col(id)); (T.querySelector('.opts') as HTMLElement).innerHTML = ''; T.classList.remove('done', 'hide'); this.hud.root.classList.add('cine'); this.hud.show(false); T.querySelector('p')!.textContent = ''; const sp = this.read(id, text); this.audio.voice(id, sp); for (const o of this.around(id)) o.hear(sp); return true;
  }
  /** Types the current line out. With `hold` it resolves as soon as the words are all there, for a question's answers. */
  private async type(hold: boolean) {
    const T = this.hud.talk, p = T.querySelector('p')!, text = this.line; let typed = 0, last = -1, full = false, out = false; this.adv = () => { if (!full) typed = text.length; else out = true; };
    await this.run((dt) => { typed = Math.min(text.length, typed + dt * 52); const n = Math.floor(typed); if (n !== last) { last = n; p.textContent = text.slice(0, n); } if (n >= text.length && !full) { full = true; T.classList.add('done'); if (hold) return true; } if (this.input.raw('interact') || this.input.raw('jump')) { this.input.consume('interact'); this.input.consume('jump'); this.adv?.(); } return out || (this.skipReq && this.cine && !hold); }); this.adv = null;
  }
  pick: (o: string[]) => number = () => 0; log: string[] = []; choosing = false;
  endTalk() { this.quiet(); this.hud.talk.classList.add('hide'); this.talking = false; this.adv = null; this.talkers = []; if (!this.cine) { this.hud.root.classList.remove('cine'); this.input.enabled = true; this.hud.show(true); this.letCamGo(); for (const id of HEROES) { this.heroes[id].emote('neutral'); this.heroes[id].anim.look = null; } } }
  fill(t: string) { return t.replace(/\{(\w+)\}/g, (_, k) => (k === 'hero' ? this.name(this.save.hero) : this.name(k))); }
  /** Lines spoken outside a scene (reading a sign, say) have nobody to end them, so the last one hands control back by itself. */
  private depth = 0; private hush = 0;
  private lapse(dt: number) { if (this.cine && this.talking && !this.adv && !this.choosing) { this.hush += dt; if (this.hush > 0.5) this.hud.talk.classList.add('hide'); return; } if (!this.talking || this.cine || this.depth || this.adv || this.choosing) { this.hush = 0; return; } this.hush += dt; if (this.hush > 0.12) { this.endTalk(); this.persist(); } }
  /** A conversation: faces everyone inward, frames shots, cleans up after itself. */
  async scene(f: () => Promise<void>, o: { npc?: Npc; face?: boolean } = {}) {
    if (this.talking) return; this.depth++; const hr = this.hero; hr.sneaking = false; hr.b.vx = hr.b.vz = 0; if (hr.swimming) hr.b.vy = 0; this.talking = true; this.input.enabled = false; const n = o.npc; if (n && o.face !== false) { n.busy = true; const d = Math.atan2(n.x - hr.b.x, n.z - hr.b.z); hr.yaw = d; if (!n.still) n.yaw = d + Math.PI; n.anim.look = hr.headPos(V()); let i = 0; for (const id of this.joined) { const q = this.heroes[id]; if (q === hr) continue; const s = i++ - 0.5; const px = hr.b.x + Math.cos(d) * s * 2.3 - Math.sin(d) * 1.1, pz = hr.b.z - Math.sin(d) * s * 2.3 - Math.cos(d) * 1.1; q.goal = { x: px, z: pz, then: () => q.faceTo(n.x, n.z) }; } }
    try { await f(); } finally { if (n) { n.busy = false; n.emotion = 'neutral'; n.anim.look = null; } this.depth--; this.endTalk(); this.persist(); }
  }
  private frame(id: string, shot: 'close' | 'two' | 'wide') {
    let s = this.faceOf(id); if (!s) return; if (this.talkers[0] !== id) this.talkers = [id, ...this.talkers.filter((x) => x !== id)].slice(0, 3); let lis = this.talkers[1]; if (!lis) lis = id === this.save.hero ? this.region?.npcs.filter((n) => n.busy).map((n) => n.id)[0] ?? this.joined.find((x) => x !== id) ?? id : this.save.hero; let l = this.faceOf(lis) ?? s.clone().add(new THREE.Vector3(0, 0, 2)); if (l.distanceTo(s) < 0.5 || lis === id) { const w = this.who(id)!; l = s.clone().add(new THREE.Vector3(Math.sin(w.yaw) * 2.4, -0.1, Math.cos(w.yaw) * 2.4)); }
    for (const x of [id, lis]) { const w = this.who(x); if (w) { const o = x === id ? l : s; w.anim.look = o.clone(); if ('goal' in w && !(w as Hero).goal && 'spec' in w) (w as Hero).faceTo(o.x, o.z); } } for (const x of this.joined) if (x !== id) this.heroes[x].anim.look = s.clone(); s = this.faceOf(id)!; /* they may just have turned round */
    const w = this.who(id)!, sz = this.sizeOf(id), D = Math.hypot(l.x - s.x, l.z - s.z), k = this.shotSide, R = this.region!.w; /* an upright phone has room for one: keep them near, and above the words */ const tall = innerWidth < innerHeight && shot !== 'wide';
    const back = 1.085 * (tall ? sz * ((shot === 'close' ? 1.85 : 2.2) + (w.c.h.kind === 'quad' ? 0.6 : 0)) : shot === 'close' ? sz * 2.15 : shot === 'two' ? Math.max(D * 0.55 + sz * 1.6, 2.6) : D + sz * 3.6);
    /* stand where they are looking, or as near to it as leaves a face to see */ const to = Math.atan2(l.x - s.x, l.z - s.z), mid = w.yaw + clamp(angDiff(w.yaw, to), -0.7, 0.7); let best = 1e9, p = s, clear = 1, at = 0; const h = Math.max(s.y + sz * 0.16, lerp(s.y, l.y, 0.35)) + (shot === 'wide' ? 0.6 : 0);
    /* and if there is a wall or a stall in the way there, somewhere else will do better than squeezing in */ [-k, k, -k * 0.3, -k * 2, k * 2, -k * 2.8, k * 2.8].forEach((n, i) => { const a = mid + n * (shot === 'wide' ? 0.55 : 0.4), q = new THREE.Vector3(s.x + Math.sin(a) * back, h, s.z + Math.cos(a) * back); const gy = R.floor(q.x, q.z, q.y, 0.5).y + 0.35, up = Math.max(0, gy - q.y); q.y += up; const t = R.ray(s.x, s.y, s.z, q.x, q.y, q.z, 0.2), cost = (1 - t) * 3 + Math.max(0, up - 0.3) * 1.5 + i * 0.07; if (cost < best) { best = cost; p = q; clear = t; at = n; } });
    if (clear < 1) p.lerpVectors(s, p, (clear = Math.max(0.5, clear - 0.05))); const look = s.clone(), off = Math.sign(at) * (tall ? 0.04 : 0.1) * back, a = Math.atan2(p.x - s.x, p.z - s.z); look.x -= Math.cos(a) * off; look.z += Math.sin(a) * off; look.y -= sz * (tall ? 0.36 : shot === 'close' ? 0.1 : 0.2) * clear; this.shotCam(p, look, (shot === 'close' ? 32 : 38) * Math.min(1.3, 1 / Math.sqrt(clear)), s.distanceTo(p));
    /* a big listener would fill the frame: let them step out of it */ this.sc.solo = tall || (shot !== 'wide' && l.distanceTo(p) < this.sizeOf(lis) * 1.7); const sun = U.uSunDir.value, v = look.sub(p).setY(0).normalize(); this.sc.who = id; this.sc.at.copy(s); this.sc.shot = shot; this.sc.went = 0; this.sc.yaw = this.sc.was = w.yaw; this.e.stop = 1 - 0.34 * clamp(-(v.x * sun.x + v.z * sun.z));
  }
  private shotSide = 1; private sc = { p: V(), l: V(), fov: 38, drift: V(), on: false, d: 4, solo: false, who: '', at: V(), shot: 'two' as 'close' | 'two' | 'wide', went: 0, yaw: 0, was: 0 };
  private sizeOf(id: string) { const w = this.who(id); return clamp((w as any)?.c?.h.height * ((w as any)?.anim?.scale ?? 1) * 0.72, 0.75, 7); }
  shotCam(p: THREE.Vector3, l: THREE.Vector3, fov = 40, focus = 0) { this.sc.p.copy(p); this.sc.l.copy(l); this.sc.fov = innerWidth < innerHeight ? fov * 1.35 : fov; this.sc.on = true; this.sc.solo = false; this.sc.who = ''; this.e.stop = 1; this.sc.drift.subVectors(l, p).normalize().multiplyScalar(0.05); this.sc.d = focus; this.e.dof = focus ? 0.9 : 0; this.e.dofDist = focus || 10; }
  freeCam() { this.sc.on = false; this.e.dof = 0; this.e.stop = 1; }
  /** The talking is over: hand the view back, gliding rather than cutting if it is only a few steps away. */
  private letCamGo() { const c = this.e.camera; if (this.sc.on && c.position.distanceTo(this.hero.pos) < 16) { this.back.k = 1; this.back.p.copy(c.position); this.back.q.copy(c.quaternion); this.cam.boom = 1; } this.freeCam(); }
  private back = { k: 0, p: V(), q: new THREE.Quaternion() };
  /** Little speech bubble that never interrupts play. */
  bark(id: string, text: string, t = 0) { const w = this.who(id); if (!w || this.fast) return; text = this.fill(text); const el = h('div', 'bub'); el.textContent = text; if (this.mode === 'flight') { const b = h('b', '', ''); b.textContent = this.name(id); b.style.color = shade(('spec' in w ? w.spec.col : (w as Npc).col)); el.prepend(b); el.classList.add('air'); for (const o of this.bub) o.t = Math.min(o.t, 0.01); } this.hud.bubs.append(el); for (const b of this.bub) if ((b as any).id === id) b.t = 0; const top = V(); this.bub.push({ el, t: t || 1.7 + text.length * 0.05, who: () => { if ('spec' in w ? !w.visible : !(w as Npc).on) return null; w.headPos(top); top.y += this.sizeOf(id) * 0.42; return top; }, id } as any); const sp = this.read(id, text); w.anim.say(sp); this.audio.voice(id, sp, 0.42); }
  /** Overlapping chatter between friends: [who, line, who, line...] */
  async chat(...l: string[]) { for (let i = 0; i < l.length; i += 2) { if (!this.joined.includes(l[i] as HeroId) && !this.region?.npcs.find((n) => n.id === l[i])) continue; if (this.talking || this.cine) return; this.bark(l[i], l[i + 1]); const o = this.heroes[l[i] as HeroId]; if (o) for (const x of this.joined) if (x !== l[i] && x !== this.save.hero) this.heroes[x].anim.look = o.headPos(V()); await this.wait(1.0 + l[i + 1].length * 0.045); } for (const x of this.joined) this.heroes[x].anim.look = null; }

  /** Teach by doing: the hint waits until `done` is true. */
  tip(keys: string, touch: string, done: () => boolean) { if (this.fast) return; const set = () => { const b = this.talking || this.cine || this.mode === 'race'; this.hud.setTip(b ? '' : this.input.touch ? touch : keys); }; const id = ++this.tipId; let hold = 0, was = ''; void this.run((dt) => { const k = String(this.talking || this.cine || this.mode) + this.input.touch; if (id !== this.tipId) return true; if (k !== was) { was = k; set(); } if (done()) hold += dt; if (hold > 0.6) { this.hud.setTip(''); return true; } return false; }); }
  private tipId = 0;
  // ---- cinema -------------------------------------------------------------
  async cinema(f: () => Promise<void>, o: { skip?: boolean } = {}) { if (this.cine) return; this.cine = true; this.skipReq = false; this.input.enabled = false; this.hud.show(false); this.hud.setPrompt(0, 0, null); this.hud.root.classList.add('cine'); if (o.skip !== false) this.hud.skip.classList.remove('hide'); try { await f(); } finally { this.cine = false; this.skipReq = false; this.hud.skip.classList.add('hide'); this.narrate(''); this.camHold = false; this.freeCam(); this.endTalk(); this.persist(); } }
  skipCine() { this.skipReq = true; this.adv?.(); }
  get skipping() { return this.skipReq; }
  private nT = 0;
  narrate(t: string) { const n = this.hud.narr; clearTimeout(this.nT); n.classList.add('hide'); if (t && !this.fast) this.nT = window.setTimeout(() => { if (!this.cine) return; n.textContent = this.fill(t); n.classList.remove('hide'); }, 260); }
  /** Glide the camera through keyframes: [position, target, fov] */
  async dolly(keys: [THREE.Vector3, THREE.Vector3, number?][], dur: number, ease = true) { this.camHold = true; this.sc.who = ''; const P = keys.length > 1 ? new THREE.CatmullRomCurve3(keys.map((k) => k[0])) : null, L = keys.length > 1 ? new THREE.CatmullRomCurve3(keys.map((k) => k[1])) : null; const pf = innerWidth < innerHeight ? 1.3 : 1; this.sc.on = true; this.sc.drift.set(0, 0, 0); this.e.dof = 0; const f0 = keys[0][2] ?? 45, f1 = keys[keys.length - 1][2] ?? f0; await this.tween(dur, (k) => { if (P && L) { P.getPoint(k, this.sc.p); L.getPoint(k, this.sc.l); } else { this.sc.p.copy(keys[0][0]); this.sc.l.copy(keys[0][1]); } this.sc.fov = lerp(f0, f1, k) * pf; }, ease); this.camHold = false; }

  // ---- interaction ---------------------------------------------------------
  private uses: Use | null = null; useNow: Use | null = null;
  private interact(dt: number) {
    const R = this.region!, hr = this.hero, tall = R.w.swim ? 1 : 0; let best: Use | null = null, bd = 1e9; const canUse = !this.talking && !this.cine && this.mode === 'play';
    if (canUse) { for (const u of R.uses) { if (u.when && !u.when()) continue; const d = Math.hypot(u.pos.x - hr.b.x, u.pos.z - hr.b.z), dy = Math.abs(u.pos.y - hr.b.y); if (d < u.r && dy < 2.6 + tall && d < bd) { bd = d; best = u; } } for (const n of R.npcs) { if (!n.on || !n.talk || n.busy || (n.who && !n.who())) continue; const d = Math.hypot(n.x - hr.b.x, n.z - hr.b.z) - n.r; if (d < 1.9 && d < bd - 0.2 && Math.abs(n.y - hr.b.y) < 2.2 + tall + (n.r > 1 ? n.r * 0.6 : 0)) { bd = d; best = { id: 'npc', pos: n.headPos(tmp).clone(), r: 2, label: `${n.label} to ${this.name(n.id)}`, run: () => this.scene(async () => { await n.talk!(); }, { npc: n }), up: n.h * 0.32 }; } } }
    this.useNow = best; if (best) { const need = best.who && best.who !== this.save.hero ? best.who : undefined; const p = tmp2.copy(best.pos); p.y += best.up ?? 0.9; const s = this.project(p); if (s) this.hud.setPrompt(s.x, s.y, need ? (this.joined.includes(need) ? best.ask ?? `Ask ${this.name(need)}` : best.ask ?? 'Someone else could help') : best.label, need && this.joined.includes(need) ? need : undefined); if (this.input.hit('interact')) { this.input.consume('interact'); if (need) { if (this.joined.includes(need)) { const q = this.heroes[need]; if (Math.hypot(q.b.x - hr.b.x, q.b.z - hr.b.z) > 4) q.place(hr.b.x - Math.sin(hr.yaw) * 0.6, hr.b.y, hr.b.z - Math.cos(hr.yaw) * 0.6, hr.yaw); this.switchTo(need); } else this.audio.sfx('no'); } else { this.audio.sfx('use'); void best.run(); } } } else this.hud.setPrompt(0, 0, null);
    void dt;
  }
  project(p: THREE.Vector3) { const v = tmp3.copy(p).project(this.e.camera); if (v.z > 1) return null; return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight }; }
  private tried = new Set<unknown>(); private hintT = -9;
  /** Wake whatever the glow can reach. It lasts a while, so glowing first and flying up afterwards works just as well. */
  private kindle(cast = false) { const p = this.heroes.fairy.headPos(V()); let n = 0; for (const l of [...this.region!.lights]) if (!l.done && (cast || !l.now) && !this.tried.has(l) && l.p.distanceTo(p) < l.r + 4.2) { this.tried.add(l); l.done = true; l.fn(); n++; } return n; }
  /** Glowing away at the foot of something tall: say which way is up. */
  private tooLow(p: THREE.Vector3) { const l = this.region!.lights.find((q) => !q.done && q.p.y > p.y + 2 && Math.hypot(q.p.x - p.x, q.p.z - p.z) < 7); if (!l || this.time - this.hintT < 9) return; const t = this.hintT = this.time; this.tip('Hold [Space] to fly up to it', 'Hold (jump) to fly up to it', () => l.done || this.time - t > 9); }
  private ability(dt: number) {
    const hr = this.hero, R = this.region!, reach = this.region!.w.swim ? 5 : 3 /* a swimmer is never quite level */; const id = hr.id; if (this.input.hit('ability')) { this.input.consume('ability');
      if (id === 'fox') { hr.sneaking = !hr.sneaking; this.audio.sfx(hr.sneaking ? 'sniff' : 'tick'); if (hr.sneaking) this.set('did_fox'); }
      else if (id === 'fairy') { hr.lightT = 9; const p = hr.headPos(); this.sparks.emit(p.x, p.y, p.z, { n: 60, col: '#c8ff9a', spd: 4.2, size: 0.13, life: 1.1 }); this.audio.sfx('glow'); hr.anim.play('cast'); this.flash = 0.16; this.set('did_fairy'); this.tried.clear(); if (!this.kindle(true)) this.tooLow(p); }
      else if (id === 'unicorn') { const b = hr.b; /* something to break, straight ahead, comes before anybody's sore foot */ const ahead = R.breaks.some((q) => { const dx = q.p.x - b.x, dz = q.p.z - b.z, d = Math.hypot(dx, dz); return !q.done && d < q.r + 4 && Math.abs(q.p.y - b.y) < reach && (d < 1 || (dx * Math.sin(hr.yaw) + dz * Math.cos(hr.yaw)) / d > 0.5); }); const ill = ahead ? undefined : R.heals.find((q) => !q.done && q.p.distanceTo(hr.pos) < q.r + 1.4); if (ill) { ill.done = true; void this.heal(ill); } else if (hr.charge()) { this.audio.sfx('charge'); this.set('did_unicorn'); this.sparks.emit(b.x, b.y + 0.3, b.z, { n: 16, col: '#e8dcc0', spd: 1.6, size: 0.14 }); } }
      else if (id === 'cat') { if (hr.pounce()) { this.audio.sfx('pounce'); this.set('did_cat'); this.sparks.emit(hr.b.x, hr.b.y + 0.1, hr.b.z, { n: 9, col: '#f7dfae', spd: 1.4 }); } } }
    if (id === 'unicorn' && hr.chargeT > 0) { const f = tmp.set(Math.sin(hr.yaw), 0, Math.cos(hr.yaw)); this.sparks.emit(hr.b.x + f.x, hr.b.y + 1.2, hr.b.z + f.z, { n: 3, col: '#ffe0a0', spd: 0.8, size: 0.14 }); for (const q of R.breaks) if (!q.done && Math.hypot(q.p.x - hr.b.x - f.x * 0.9, q.p.z - hr.b.z - f.z * 0.9) < q.r && Math.abs(q.p.y - hr.b.y) < reach) { q.done = true; hr.chargeT = 0; hr.b.vx *= -0.2; hr.b.vz *= -0.2; this.e.shake = 0.35; this.audio.sfx('crash'); this.hitstop = 0.07; this.sparks.emit(q.p.x, q.p.y + 0.8, q.p.z, { n: 60, col: '#d8c6a8', spd: 4.5, size: 0.17, grav: 5 }); q.fn(f.clone()); } }
    if (id !== 'fox') hr.sneaking = false; const f = this.heroes.fairy; f.lightT = Math.max(0, f.lightT - dt); if (f.lightT > 0 && id === 'fairy' && !this.talking && !this.cine) this.kindle(); const L = this.lampL; f.headPos(L.p); L.p.y += 0.2; L.i = damp(L.i, f.visible ? (f.lightT > 0 ? 2.8 : R.id === 'cave' || R.w.swim || (this.curMood?.moon ?? 0) > 0.4 ? 0.9 : 0.12) : 0, 5, dt); L.r = damp(L.r, f.lightT > 0 ? 20 : 8, 4, dt); U.uSniff.value = damp(U.uSniff.value, this.hero.id === 'fox' && this.hero.sneaking ? 1 : 0, 7, dt);
  }
  flash = 0; private hitstop = 0;
  async heal(q: { p: THREE.Vector3; fn: () => void }) { const hr = this.hero; hr.busy = 1.3; hr.faceTo(q.p.x, q.p.z); hr.anim.play('horn'); this.audio.sfx('heal'); for (let i = 0; i < 9; i++) { this.sparks.emit(q.p.x, q.p.y + 0.2 + i * 0.09, q.p.z, { n: 9, col: i % 2 ? '#ffb7e0' : '#bfe8ff', spd: 1.1, up: 1.0, size: 0.13, spread: 0.7 }); await this.wait(0.09); } q.fn(); }

  // ---- the loop ------------------------------------------------------------
  step(dt: number) {
    this.time += dt; if (this.hitstop > 0) { this.hitstop -= dt; dt *= 0.08; } this.input.poll(dt); this.e.update(dt); for (let i = this.tasks.length - 1; i >= 0; i--) { const t = this.tasks[i]; if (t && t.f(dt)) { this.tasks.splice(i, 1); t.r(); } }
    if (this.moodT) { const m = this.moodT; m.t += dt; const k = clamp(m.t / m.d); this.curMood = mixMood(m.a, m.b, ss(0, 1, k)); this.e.applyMood(this.curMood); if (k >= 1) { this.curMood = m.b; this.moodT = null; } } this.flash = damp(this.flash, 0, 5, dt); this.e.flash = this.flash;
    const R = this.region; if (R) {
      this.save.played += dt; if (this.mode === 'play') this.play(dt, R); if (this.override) this.override(dt); R.tick(dt); const hp = this.hero.pos; const eye = this.hero.headPos(tmp).clone(); for (const n of R.npcs) n.update(dt, (x, z) => R.w.floor(x, z, n.y + 0.7, 0.6).y, eye, Math.hypot(n.x - hp.x, n.z - hp.z) > 28); for (const id of HEROES) { const q = this.heroes[id]; if (q.visible) q.anim.update(dt); }
      U.uHero.value.set(hp.x, hp.y, hp.z, this.hero.spec.r + 0.25); this.motes(dt, R); this.marker(R);
    }
    this.score(); this.lapse(dt); this.sparks.update(dt); this.camera(dt); this.bubbles(dt); this.hud.update(dt, this.talking || this.cine || !!this.racing); this.lessons.update(dt); this.audio.update(dt, this.e.camera); this.input.end();
  }
  private play(dt: number, R: Region) {
    const i = this.input, hr = this.hero, f = this.cam; (['h1', 'h2', 'h3', 'h4'] as Act[]).forEach((a, k) => { if (i.hit(a)) this.switchTo(HEROES[k]); }); if (i.hit('next')) { const l = HEROES.filter((x) => this.joined.includes(x)); this.switchTo(l[(l.indexOf(this.save.hero) + 1) % l.length]); }
    const c = Math.cos(f.yaw), s = Math.sin(f.yaw); const mx = i.mx * c + i.my * s, mz = -i.mx * s + i.my * c; const wet = R.w.swim, tilt = f.pitch - 0.2; const ctl = { mx, mz, jump: i.hit('jump'), jumpHeld: i.held('jump'), my: wet ? clamp((i.held('jump') ? 1 : 0) - (i.held('dive') ? 1 : 0) + i.my * Math.sign(tilt) * Math.max(0, Math.abs(tilt) - 0.14) * 1.7, -1, 1) : 0 }; if (!wet && i.hit('dive')) i.press('ability'); if (!wet && ctl.jump && (hr.b.grounded || hr.id === 'fairy')) this.audio.sfx(hr.id === 'fairy' ? 'flutter' : 'jump', 0.6); if (hr.visible) { hr.control(R.w, ctl, dt); if (!this.talking && !this.cine) this.ability(dt); } this.foot(hr, dt);
    const lt = this.trail[this.trail.length - 1]; if (wet || hr.b.grounded || hr.id === 'fairy') if (!lt || lt.distanceTo(tmp.set(hr.b.x, hr.b.y, hr.b.z)) > 0.8) { this.trail.push(tmp.set(hr.b.x, wet ? hr.b.y : R.w.floor(hr.b.x, hr.b.z, hr.b.y, 0.5).y, hr.b.z).clone()); if (this.trail.length > 70) this.trail.shift(); }
    let k = 0; for (const id of HEROES) { const q = this.heroes[id]; if (q === hr || !q.visible || !this.joined.includes(id)) continue; q.companion(R.w, hr, this.trail, k++, dt, this.talking || this.cine, (x) => { const p = x.headPos(); this.sparks.emit(p.x, p.y - 0.3, p.z, { n: 14, col: x.spec.col, spd: 1.3 }); }); }
    this.interact(dt); for (const z of R.zones) { if (z.once && this.flag(z.once)) continue; if (Math.hypot(z.x - hr.b.x, z.z - hr.b.z) < z.r && (!z.y || (hr.b.y >= z.y[0] && hr.b.y <= z.y[1])) && !this.talking && !this.cine) { if (z.once) this.set(z.once); z.fn(); } }
    if (!this.talking && !this.cine) { this.banter -= dt * (Math.hypot(hr.b.vx, hr.b.vz) > 1 ? 1 : 0.6); if (this.banter < 0 && this.joined.length > 1) { this.banter = 26 + Math.random() * 16; const b = this.banterPool.shift(); if (b) void b(); } } this.hud.glow(this.heroes.fairy.glow, hr.id === 'fairy');
  }
  private foot(hr: Hero, dt: number) { const v = Math.hypot(hr.b.vx, hr.b.vz, hr.swimming ? hr.b.vy : 0); if (hr.swimming) { hr.stepT -= dt * (0.5 + v); if (hr.stepT < 0) { hr.stepT = hr.id === 'cat' ? 2.6 : 4.4; if (v > 1.5) this.audio.sfx('stroke', 0.12 + v * 0.03); const p = hr.headPos(tmp); this.region!.bubbles?.emit(p.x, p.y + 0.25, p.z, 2 + Math.round(v * 0.4), 0.2); } return; } if (hr.landed) { this.audio.sfx('land', 0.5); this.sparks.emit(hr.b.x, hr.b.y + 0.06, hr.b.z, { n: 6, col: '#c9b78e', spd: 1.1, up: 0.1, size: 0.1, life: 0.5 }); } if (hr.b.grounded && v > 0.8 && hr.id !== 'fairy') { hr.stepT -= dt * v; if (hr.stepT < 0) { hr.stepT = hr.id === 'unicorn' ? 1.6 : 1.05; const wd = hr.b.ground ? 'wood' : (this.region!.ter?.paintAt(hr.b.x, hr.b.z).grass ?? 0) > 0.35 ? 'grass' : 'stone'; this.audio.sfx(hr.id === 'unicorn' ? 'hoof' : 'step_' + wd, 0.22 + v * 0.02); if (v > 5) this.sparks.emit(hr.b.x, hr.b.y + 0.05, hr.b.z, { n: 1, col: '#b9a67c', spd: 0.5, up: 0.4, size: 0.1, life: 0.45 }); } } }
  private motes(dt: number, R: Region) { const p = this.hero.pos; for (const m of R.motes) { if (m.got || !m.m.visible) continue; const d = Math.hypot(m.p.x - p.x, m.p.z - p.z), dy = m.p.y - p.y - 0.6; if (d < 3.2 && Math.abs(dy) < 2.6 && this.mode === 'play' && !this.cine) { m.m.position.lerp(this.hero.headPos(tmp), 1 - Math.exp(-dt * (6 / Math.max(0.5, d)))); if (d < 0.75 && Math.abs(dy) < 1.7) { m.got = true; m.m.visible = false; this.save.motes.push(m.id); this.audio.sfx('mote'); this.sparks.emit(p.x, p.y + 0.8, p.z, { n: 26, col: '#ffd27a', spd: 2.1, size: 0.14 }); const tot = R.motes.length; this.hud.setMotes(R.motes.filter((x) => x.got).length, tot); this.onMote?.(); this.persist(); } } } }
  onMote: (() => void) | null = null; private lessons = new Lessons(this);
  /** Nobody stands in front of the camera. In play, whoever is too close to it fades, and so does whoever is hiding you from yourself; on an upright phone, where there is
   *  only room for one face, so does anyone between it and the person talking. */
  private veil(dt: number) {
    const cam = this.e.camera.position, on = this.sc.on, solo = on && this.sc.solo, who = this.talkers[0], l = this.sc.l, far = l.distanceTo(cam);
    const fade = (q: { c: Creature; ghost: number }, id: string, x: number, y: number, z: number) => {
      const H = q.c.h.height, dx = x - cam.x, dz = z - cam.z, d = Math.hypot(dx, dz, (y + H * 0.5 - cam.y) * 0.8); let v = 0; if (H < 2.6) { if (solo) { const along = (dx * (l.x - cam.x) + dz * (l.z - cam.z)) / Math.max(0.01, Math.hypot(l.x - cam.x, l.z - cam.z)); if (id !== who && along > -0.6 && along < far - 0.35 && Math.sqrt(Math.max(0, dx * dx + dz * dz - along * along)) < 0.75 + along * 0.3) v = 1; } else if (!on && q !== this.hero && (d < 1.9 || this.hides(x, z, y + H * 1.1, H * 0.34))) v = 1.01; /* all the way: a friend made of dots is worse than no friend */ }
      const g = on ? v : damp(q.ghost, v, 9, dt); q.ghost = g < 0.02 ? 0 : v > 1 && g > 0.94 ? v : g; q.c.setGhost(q.ghost); };
    for (const id of this.joined) { const q = this.heroes[id]; fade(q, id, q.b.x, q.b.y, q.b.z); } for (const n of this.region?.npcs ?? []) if (n.on) fade(n, n.id, n.x, n.y, n.z);
  }
  /** Is somebody this wide, with their head this high, between the camera and whoever is being played? */
  private hides(x: number, z: number, top: number, wide: number) { const c = this.e.camera.position, p = this.hero.pos, hx = p.x - c.x, hz = p.z - c.z, far = Math.hypot(hx, hz), a = ((x - c.x) * hx + (z - c.z) * hz) / Math.max(0.01, far); return a > 0 && a < far - 0.5 && Math.abs((x - c.x) * hz - (z - c.z) * hx) / Math.max(0.01, far) < wide && top > lerp(c.y, p.y + this.hero.spec.h * 0.5, a / far); }
  /** People start talking while they are still walking up. Go along with them, and take the shot again once they stand still. */
  private keepUp() {
    const c = this.sc, w = c.who ? this.who(c.who) : null, h = w ? this.faceOf(c.who) : null; if (!w || !h) return; const turning = Math.abs(angDiff(c.was, w.yaw)) > 0.02; c.was = w.yaw; if (Math.abs(angDiff(c.yaw, w.yaw)) > 0.5) c.went = 1; const d = h.sub(c.at); if (Math.abs(d.y) < 0.35) d.y = 0; const m = d.length(); if (m < 1e-3) { if (c.went > 0.8 && !turning) this.frame(c.who, c.shot); return; }
    c.at.add(d); c.p.add(d); c.l.add(d); c.went += m;
  }
  private marker(R: Region) { const free = this.mode === 'play' && !this.cine && !this.talking, o = free && !this.racing && !this.flag('dw_end') ? R.objective() : null; if (o) this.hud.setQuest(o.t, o.d, o.sub); else if (free) this.hud.setQuest('', ''); this.hud.want(o?.who && this.joined.includes(o.who) && o.who !== this.save.hero ? o.who : null); const at = o?.at; if (!at) { this.hud.setMarker(0, 0, false, '', null); return; } const d = Math.hypot(at.x - this.hero.b.x, at.z - this.hero.b.z, R.w.swim ? at.y - this.hero.b.y : 0); if (d < 3.5) { this.hud.setMarker(0, 0, false, '', null); return; } const cam = this.e.camera; const v = tmp.copy(at); v.y += 1.6; const cs = tmp2.copy(v).applyMatrix4(cam.matrixWorldInverse); v.project(cam); let x = v.x, y = v.y; const beh = cs.z > 0; if (beh) { x = -x; y = -1; } const m = innerWidth < 760 ? 0.84 : 0.92; const off = beh || Math.abs(x) > m || Math.abs(y) > 0.8; if (off) { const k = Math.max(Math.abs(x) / m, Math.abs(y) / 0.72); x /= k; y /= k; } this.hud.setMarker((x * 0.5 + 0.5) * innerWidth, (-y * 0.5 + 0.5) * innerHeight, true, `${Math.round(d)}`, off ? 0 : null); }
  private camera(dt: number) {
    const cam = this.e.camera, c = this.cam, hr = this.hero; let fov = 50; { const l = this.sc.l, on = this.sc.on, near = !on || l.distanceTo(this.sc.p) < 12; U.uFocus.value.set(on ? l.x : hr.pos.x, on ? l.y : hr.pos.y + 0.7, on ? l.z : hr.pos.z, near ? 1.9 : 0); } if (this.sc.on) { this.keepUp(); this.veil(dt); this.sc.p.addScaledVector(this.sc.drift, dt * 0.6); cam.position.copy(this.sc.p); cam.lookAt(this.sc.l); fov = this.sc.fov; this.back.k = 0; this.e.focus.copy(this.cine && this.sc.l.distanceTo(hr.pos) > 30 ? this.sc.l : hr.pos); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); } return; }
    if (this.mode !== 'play' && this.mode !== 'race') return; const i = this.input, b = hr.b, v = Math.hypot(b.vx, b.vz); if (!this.talking) { c.yaw += i.camX; c.pitch = clamp(c.pitch + i.camY, hr.swimming ? -0.95 : -0.38, 1.15); c.zoom = clamp(c.zoom + i.zoom * 0.09, 0.62, 1.75); } if (Math.abs(i.camX) + Math.abs(i.camY) > 1e-4) c.free = 1.6; c.free -= dt;
    if (c.free < 0 && v > 1.5) { const want = hr.yaw + Math.PI; const d = angDiff(c.yaw, want); if (Math.abs(d) < 2.5) c.yaw = c.yaw + d * (1 - Math.exp(-dt * 0.75 * Math.min(1, v / 5) * (Math.abs(Math.sin(d)) * 0.9 + 0.1))); c.pitch = damp(c.pitch, 0.2 + (hr.id === 'fairy' && hr.flying ? 0.1 : 0) - (hr.swimming ? clamp(hr.pitch * 0.5, -0.3, 0.3) : 0), hr.swimming && Math.abs(i.my) > 0.1 && !i.held('jump') && !i.held('dive') ? 0.12 : 0.6, dt); }
    this.veil(dt);
    c.tx = damp(c.tx, b.x, 14, dt); c.tz = damp(c.tz, b.z, 14, dt); c.ty = damp(c.ty, hr.pos.y, b.grounded ? 9 : 7, dt); const hh = hr.c.h.height * 0.62 + 0.28; const dist = hr.spec.cam * c.zoom * (innerWidth < innerHeight ? 1.3 : 1) * (hr.sneaking ? 0.86 : 1) * (hr.swimming ? 1.2 : 1); c.dist = damp(c.dist, dist, 4, dt); const cp = Math.cos(c.pitch), px = c.tx + Math.sin(c.yaw) * cp * c.dist, pz = c.tz + Math.cos(c.yaw) * cp * c.dist, py = c.ty + hh + Math.sin(c.pitch) * c.dist; const t = this.region ? this.region.w.ray(c.tx, c.ty + hh, c.tz, px, py, pz) : 1; c.boom = t < c.boom ? damp(c.boom, t, 22, dt) : damp(c.boom, t, 3, dt); const k = Math.max(0.24, c.boom); cam.position.set(lerp(c.tx, px, k), lerp(c.ty + hh, py, k), lerp(c.tz, pz, k)); if (this.region) { const gy = this.region.w.groundY(cam.position.x, cam.position.z) + 0.3; if (cam.position.y < gy) cam.position.y = gy; if (this.region.w.swim) cam.position.y = Math.min(cam.position.y, this.region.w.top - 0.35); } cam.lookAt(c.tx, c.ty + hh + 0.12, c.tz); if (this.back.k > 0) { const k = ss(0, 1, (this.back.k = Math.max(0, this.back.k - dt / 0.55))); cam.position.lerp(this.back.p, k); cam.quaternion.slerp(this.back.q, k); } fov = 50 + clamp((v - 4) * 1.2, 0, 7); c.fov = damp(c.fov, innerWidth < innerHeight ? fov * 1.18 : fov, 4, dt); if (Math.abs(cam.fov - c.fov) > 0.01) { cam.fov = c.fov; cam.updateProjectionMatrix(); } this.e.focus.copy(hr.pos);
  }
  /** The orchestra leans in when things are happening and sits back when somebody is talking. */
  private score() { const b = this.hero.b; this.audio.intensity = this.mode === 'race' || this.mode === 'flight' ? 1 : this.cine ? 0.75 : this.mode === 'title' ? 0.5 : this.talking ? 0.12 : Math.hypot(b.vx, b.vz) > 3 ? 0.7 : 0.25; }
  private bubbles(dt: number) { for (let i = this.bub.length - 1; i >= 0; i--) { const b = this.bub[i]; b.t -= dt; const p = b.t > 0 ? b.who() : null; if (!p || this.cine) { b.el.remove(); this.bub.splice(i, 1); continue; } if (this.mode === 'flight') { b.el.style.opacity = String(clamp(b.t * 4)); b.el.style.transform = `translate(-50%,0) translate(${innerWidth / 2}px,${Math.max(88, innerHeight * 0.155)}px)`; continue; } const d = p.distanceTo(this.e.camera.position); const s = this.project(p); if (!s || d > 34) { b.el.style.opacity = '0'; continue; } const w = b.el.offsetWidth / 2 + 8; b.el.style.opacity = String(clamp(b.t * 4) * clamp((34 - d) / 8)); b.el.style.transform = `translate(-50%,-100%) translate(${clamp(s.x, w, innerWidth - w).toFixed(1)}px,${clamp(s.y, 90, innerHeight - 60).toFixed(1)}px)`; } }
}
function shade(c: string) { return '#' + new THREE.Color(c).multiplyScalar(0.42).getHexString(); }
function disposeTree(g: THREE.Object3D) { g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m as any).isSkinnedMesh) { if (m.geometry && !m.geometry.userData.keep) m.geometry.dispose(); } if ((m as any).isInstancedMesh) (m as unknown as THREE.InstancedMesh).dispose(); }); }
const LINES: Record<string, string> = { village: 'Once, there was a village so alone that nobody had ever bothered to name it.', mountains: 'Beyond the North Gate, the old road climbs.', cave: 'Something very large is breathing in the dark.', flight: 'Hold on tight.', shore: 'And there, at last, was the lake.', lake: 'Nobody drowns if they have been properly invited.', crossing: 'Four seats, four friends, and a very great deal of water.', landing: 'On the far side of everything, there were trees.', forest: 'Somebody in there already knew their names.', chase: 'One. Two. Thr—', deepwood: 'It was darker further in, and it seemed to be on purpose.' };
const loadLine = (r: string) => LINES[r] ?? 'Turning the page';
