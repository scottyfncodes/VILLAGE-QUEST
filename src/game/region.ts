import * as THREE from 'three';
import type { Game } from './game';
import { World } from './phys';
import type { Terrain } from '../world/terrain';
import type { Npc } from './npc';
import type { HeroId } from './state';
import type { Lamp } from '../core/engine';
import type { Mood } from '../core/atmos';
import { Kit, propMat } from '../world/kit';

export interface Use { id: string; pos: THREE.Vector3; r: number; label: string; who?: HeroId; /** shown when another hero is active */ ask?: string; run: () => void | Promise<void>; when?: () => boolean; up?: number; anyone?: boolean }
export interface Mote { id: string; m: THREE.Mesh; p: THREE.Vector3; got: boolean }
/** One explorable place. */
export abstract class Region {
  g: THREE.Group = new THREE.Group(); w = new World(); ter!: Terrain; npcs: Npc[] = []; uses: Use[] = []; lamps: Lamp[] = []; motes: Mote[] = []; ticks: ((dt: number, t: number) => void)[] = []; abstract id: string; abstract name: string; music = 'village'; amb: [string, number][] = []; t = 0; spawns: Record<string, [number, number, number]> = {}; heals: { p: THREE.Vector3; r: number; done: boolean; fn: () => void }[] = []; breaks: { p: THREE.Vector3; r: number; done: boolean; fn: (dir: THREE.Vector3) => void }[] = []; lights: { p: THREE.Vector3; r: number; done: boolean; fn: () => void }[] = []; zones: { x: number; z: number; r: number; fn: () => void; once?: string; y?: [number, number] }[] = []; mat = propMat(); mapMarks: { x: number; z: number; t: string; when?: () => boolean }[] = [];
  constructor(public G: Game) { this.w.groundY = (x, z) => this.ter.y(x, z); }
  abstract build(): Promise<void>; abstract mood(): Mood; enter(_spawn: string) {} objective(): { t: string; d: string; sub?: string; at?: THREE.Vector3 | null; who?: HeroId } | null { return null; } update(_dt: number) {} exit() {}
  tick(dt: number) { this.t += dt; for (const f of this.ticks) f(dt, this.t); this.update(dt); }
  y(x: number, z: number) { return this.ter.y(x, z); } v(x: number, z: number, up = 0) { return new THREE.Vector3(x, this.y(x, z) + up, z); }
  kit(seed: number, f: (k: Kit) => void) { const k = new Kit(seed); f(k); const m = k.build(this.mat); this.g.add(m); return m; }
  /** A separate movable object built with the kit. */
  prop(seed: number, x: number, y: number, z: number, f: (k: Kit) => void, ry = 0) { const k = new Kit(seed); f(k); const m = k.build(this.mat); m.position.set(x, y, z); m.rotation.y = ry; this.g.add(m); return m; }
  lamp(x: number, y: number, z: number, o: Partial<Lamp> & { col?: string } = {}) { const l: Lamp = { p: new THREE.Vector3(x, y, z), r: o.r ?? 9, c: new THREE.Color(o.col ?? '#ffb75e'), i: o.i ?? 1.5, flicker: o.flicker ?? 0.12, on: o.on }; this.lamps.push(l); return l; }
  use(u: Use) { this.uses.push(u); return u; }
  person(n: Npc, talk?: () => Promise<void> | void) { this.npcs.push(n); this.g.add(n.c.root); if (talk) n.talk = talk; return n; }
  /** Lost lights: the collectible. Small lamplighter motes that drift home to the Queen. */
  mote(id: string, x: number, y: number, z: number) { const got = this.G.save.motes.includes(id); const m = new THREE.Mesh(moteGeo(), moteMat()); m.position.set(x, y, z); m.visible = !got; m.renderOrder = 7; this.g.add(m); this.motes.push({ id, m, p: m.position, got }); }
}
let mg: THREE.BufferGeometry, mm: THREE.Material; const moteGeo = () => (mg ??= new THREE.PlaneGeometry(1.5, 1.5));
import { U } from '../core/atmos';
const moteMat = () => (mm ??= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime }, vertexShader: `varying vec2 vU; varying float vT; uniform float uTime; void main(){ vU=position.xy/.75; vec3 c=modelMatrix[3].xyz; vT=c.x*3.+c.z; c.y+=sin(uTime*1.6+vT)*.12; vec4 mv=viewMatrix*vec4(c,1.); mv.xy+=position.xy; gl_Position=projectionMatrix*mv; }`, fragmentShader: `varying vec2 vU; varying float vT; uniform float uTime; void main(){ float r=length(vU); float a=atan(vU.y,vU.x); float w=max(0.,abs(cos(a+.4*sin(uTime*7.+vT)))*.62+.1-r)*step(r,.55); float g=exp(-r*r*26.)*2.6+exp(-r*r*5.)*.34+w*1.1; g*=smoothstep(1.,.6,r); gl_FragColor=vec4(vec3(1.,.78,.38)*g,1.); }` }));
