import * as THREE from 'three';
import type { Game } from './game';
import { World } from './phys';
import type { Terrain } from '../world/terrain';
import type { Npc } from './npc';
import type { HeroId } from './state';
import type { Lamp } from '../core/engine';
import type { Mood } from '../core/atmos';
import { Kit, propMat } from '../world/kit';
import { plant, type Spot, type TreeKind } from '../world/foliage';
import { rng } from '../core/noise';

/** Somebody hurt. `label` is offered as you walk up, once `when` says it makes sense. */
export interface Heal { p: THREE.Vector3; r: number; done: boolean; label: string; when: () => boolean; fn: () => void }
export interface Use { id: string; pos: THREE.Vector3; r: number; label: string; who?: HeroId; /** shown when another hero is active */ ask?: string; run: () => void | Promise<void>; when?: () => boolean; up?: number; anyone?: boolean }
export interface Mote { id: string; m: THREE.Mesh; p: THREE.Vector3; got: boolean }
/** One explorable place. */
export abstract class Region {
  g: THREE.Group = new THREE.Group(); w = new World(); ter!: Terrain; npcs: Npc[] = []; uses: Use[] = []; lamps: Lamp[] = []; motes: Mote[] = []; ticks: ((dt: number, t: number) => void)[] = []; abstract id: string; abstract name: string; music = 'village'; amb: [string, number][] = []; t = 0; spawns: Record<string, [x: number, z: number, yaw: number, y?: number]> = {}; /** Air, in a hurry to be somewhere else. */ bubbles: { emit(x: number, y: number, z: number, n?: number, spread?: number): void } | null = null; heals: Heal[] = []; breaks: { p: THREE.Vector3; r: number; done: boolean; fn: (dir: THREE.Vector3) => void }[] = []; lights: { p: THREE.Vector3; r: number; done: boolean; /** Only at the moment of the glow, not for being flown past with it: a note, say. */ now?: boolean; fn: () => void }[] = []; zones: { x: number; z: number; r: number; fn: () => void; once?: string; y?: [number, number] }[] = []; mat = propMat(); mapMarks: { x: number; z: number; t: string; when?: () => boolean }[] = [];
  constructor(public G: Game) { this.w.groundY = (x, z) => this.ter.y(x, z); }
  abstract build(): Promise<void>; abstract mood(): Mood; enter(_spawn: string) {} objective(): { t: string; d: string; sub?: string; at?: THREE.Vector3 | null; who?: HeroId } | null { return null; } update(_dt: number) {} exit() {}
  tick(dt: number) { this.t += dt; for (const f of this.ticks) f(dt, this.t); this.update(dt); this.mutter(dt); }
  /** Folk pass the time of day when you wander by. */
  private mutter(dt: number) { const G = this.G, h = G.hero.b; if (G.mode !== 'play' || G.talking || G.cine) return; for (const n of this.npcs) { if (!n.on || !n.lines.length || n.busy) continue; const d = Math.hypot(n.x - h.x, n.z - h.z); if (d > 8) continue; n.barkT -= dt; if (n.barkT < 0) { n.barkT = 16 + Math.random() * 18; const l = n.lines.shift()!; n.lines.push(l); G.bark(n.id, l); } } }
  /** Stand a hero who hasn't joined yet at their post. */
  post(id: HeroId, x: number, z: number, yaw: number) { const q = this.G.heroes[id]; q.place(x, this.w.floor(x, z, 999, 0).y, z, yaw); q.visible = true; q.sync(0); return q; }
  /** Everybody on their marks: heroes placed on the ground, all looking the same way, until `dismiss`. */
  lineup(at: Partial<Record<HeroId, [number, number]>>, lx: number, lz: number) { for (const id of Object.keys(at) as HeroId[]) { const q = this.G.heroes[id], [x, z] = at[id]!; q.visible = true; q.climbing = q.sneaking = false; q.place(x, this.w.floor(x, z, 999, 0).y, z, Math.atan2(lx - x, lz - z)); q.goal = null; q.lock = true; q.anim.state = 'idle'; q.sync(0); } }
  dismiss() { for (const q of Object.values(this.G.heroes)) { q.lock = false; q.anim.state = 'idle'; q.anim.look = null; q.emote('neutral'); } }
  y(x: number, z: number) { return this.ter.y(x, z); } v(x: number, z: number, up = 0) { return new THREE.Vector3(x, this.y(x, z) + up, z); }
  kit(seed: number, f: (k: Kit) => void) { const k = new Kit(seed); f(k); const m = k.build(this.mat); this.g.add(m); return m; }
  /** A separate movable object built with the kit. */
  prop(seed: number, x: number, y: number, z: number, f: (k: Kit) => void, ry = 0) { const k = new Kit(seed); f(k); const m = k.build(this.mat); m.position.set(x, y, z); m.rotation.y = ry; this.g.add(m); return m; }
  lamp(x: number, y: number, z: number, o: Partial<Lamp> & { col?: string } = {}) { const l: Lamp = { p: new THREE.Vector3(x, y, z), r: o.r ?? 9, c: new THREE.Color(o.col ?? '#ffb75e'), i: o.i ?? 1.5, flicker: o.flicker ?? 0.12, on: o.on }; this.lamps.push(l); return l; }
  use(u: Use) { this.uses.push(u); return u; }
  person(n: Npc, talk?: () => Promise<void> | void) { this.npcs.push(n); this.g.add(n.c.root); if (talk) n.talk = talk; return n; }
  /** Random spots that respect roads, water and buildings. */
  scatter(seed: number, n: number, area: [number, number, number, number], gap: number, ok: (x: number, z: number, R: () => number) => number): Spot[] { const R = rng(seed), out: Spot[] = [], [x0, z0, x1, z1] = area; for (let i = 0; i < n * 14 && out.length < n; i++) { const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0), s = ok(x, z, R); if (s <= 0) continue; if (gap > 0 && out.some((o) => Math.hypot(o.x - x, o.z - z) < gap)) continue; out.push({ x, y: this.y(x, z), z, s: s * (0.82 + R() * 0.36), r: R() * 6.283 }); } return out; }
  trees(k: TreeKind, spots: Spot[], r = 0.32) { this.g.add(plant(k, spots)); for (const s of spots) this.w.cyl(s.x, s.z, r * s.s, s.y - 1, s.y + 5 * s.s, { wall: true, soft: true }); }
  /** Lost lights: the collectible. Small lamplighter motes that drift home to the Queen. */
  mote(id: string, x: number, y: number, z: number) { const got = this.G.save.motes.includes(id); const m = new THREE.Mesh(moteGeo(), moteMat()); m.position.set(x, y, z); m.visible = !got; m.renderOrder = 7; this.g.add(m); this.motes.push({ id, m, p: m.position, got }); }
}
let mg: THREE.BufferGeometry, mm: THREE.Material; const moteGeo = () => (mg ??= new THREE.PlaneGeometry(1.5, 1.5));
import { U } from '../core/atmos';
const moteMat = () => (mm ??= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime }, vertexShader: `varying vec2 vU; varying float vT; uniform float uTime; void main(){ vU=position.xy/.75; vec3 c=modelMatrix[3].xyz; vT=c.x*3.+c.z; c.y+=sin(uTime*1.6+vT)*.12; vec4 mv=viewMatrix*vec4(c,1.); mv.xy+=position.xy; gl_Position=projectionMatrix*mv; }`, fragmentShader: `varying vec2 vU; varying float vT; uniform float uTime; void main(){ float r=length(vU); float a=atan(vU.y,vU.x); float w=max(0.,abs(cos(a+.4*sin(uTime*7.+vT)))*.62+.1-r)*step(r,.55); float g=exp(-r*r*60.)*1.5+exp(-r*r*5.)*.16+w*1.25; g*=smoothstep(1.,.6,r); gl_FragColor=vec4(vec3(1.,.78,.38)*g,1.); }` }));
