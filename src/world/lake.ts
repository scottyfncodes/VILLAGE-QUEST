/** The Mermaid's Lake as seen from a dragon: wide, still, ringed with mountains, and not as empty as it looks. */
import * as THREE from 'three';
import { U } from '../core/atmos';
import { ridge, rng, ss } from '../core/noise';
import { backdrop } from './terrain';
import { water } from './water';
import { waterfall, } from './water';
import { puffs } from './fx';
import { cliffMat, rocks, spire } from './rock';
import { pine, plant, type Spot } from './foliage';
import { Kit, propMat } from './kit';

/** One lamp, a long way off. */
export function farLight(p: THREE.Vector3, size = 7) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([p.x, p.y, p.z], 3)); const on = { value: 0 }; const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { on, sz: { value: size }, uTime: U.uTime }, vertexShader: 'uniform float sz,on; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=clamp(sz*(.4+.6*on)*1400./-mv.z,5.,190.); }', fragmentShader: 'uniform float on,uTime; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=length(p); float s=exp(-abs(p.x)*22.)*exp(-abs(p.y)*3.)+exp(-abs(p.y)*22.)*exp(-abs(p.x)*3.); float c=exp(-r*r*46.)*3.+exp(-r*4.6)*.7*smoothstep(1.,.5,r)+s*.5*smoothstep(1.,.3,r); gl_FragColor=vec4(vec3(1.,.80,.46)*c*on*1.7,1.); }' }); const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 9; return Object.assign(o, { on });
}
/** Long, long, short. Long, long, short. */
export const blink = (t: number) => { const k = t % 5.2; const p = (a: number, l: number) => ss(a, a + 0.18, k) * (1 - ss(a + l, a + l + 0.3, k)); return Math.max(p(0.2, 1.0), p(1.9, 1.0), p(3.6, 0.25)); };

export interface LakeOpts { low?: boolean; /** centre of the lake in local space is the origin; water sits at y 0 */ r?: number; clear?: (x: number, z: number) => boolean; surface?: boolean }
export function lakeScape(o: LakeOpts = {}) {
  const g = new THREE.Group(), R = rng(77), rad = o.r ?? 620, m = cliffMat({ a: '#84769a', b: '#4c4468', band: '#b5958f', grass: '#6f8f56', wet: 0 }); const ok = o.clear ?? (() => true);
  if (o.surface !== false) { const pl = new THREE.PlaneGeometry(3400, 3400, 1, 1); pl.rotateX(-Math.PI / 2); g.add(water(pl, { shallow: '#4fb0b8', deep: '#163a86', wave: 0, scale: 0.34, flow: [0.012, 0.009] })); }
  g.add(backdrop({ r: rad, width: 640, h: 430, seed: 12, col: '#6d8a78', col2: '#7d7aa8', snow: 150, base: -5, segs: o.low ? 220 : 340, ridge: (x, z, t) => { const L = Math.hypot(x, z), n = 0.5 - 0.5 * (z / L), low = 1 - 0.72 * Math.exp(-Math.pow(x / 230, 2)) * (z < 0 ? 1 : 0.4); return (ss(0, 0.14, t) * (0.035 + (0.05 + 0.95 * ss(0.03, 0.55, t)) * Math.pow(ridge(x * 0.0026 + 21, z * 0.0026 + 4, 4), 1.15) * (0.55 + 0.4 * n)) - 0.012 * (1 - ss(0, 0.05, t))) * low; } }));
  // islands, each with its own opinion about how many trees is enough
  const geo = [0, 1, 2].map((i) => spire(40 + i, (t) => (1.05 - 0.35 * t) * Math.sqrt(1 - Math.pow(t, 5) * 0.8), 0.62, { rough: 0.5, rows: 16 })); const at: Parameters<typeof rocks>[2][] = [[], [], []], sp: Spot[] = [];
  const isl = (x: number, z: number, s: number, sy = 1) => { const i = Math.floor(R() * 3); at[i].push({ x, y: -s * 0.12, z, s, ry: R() * 6, sy }); const n = Math.round(3 + s * 0.55); for (let k = 0; k < n; k++) { const a = R() * 6.28, r = Math.sqrt(R()) * s * 0.52; sp.push({ x: x + Math.cos(a) * r, y: s * (0.60 * sy - 0.12) - 0.8 - r * 0.05, z: z + Math.sin(a) * r, s: 0.8 + R() * 0.9, r: R() * 6 }); } };
  for (const [x, z, s, sy] of [[-120, -130, 26, 0.9], [-92, -168, 13, 1.2], [150, -210, 34, 0.8], [188, -160, 14, 1.1], [-230, -300, 40, 1], [250, -20, 24, 0.9], [-260, 60, 30, 0.8], [90, -390, 22, 1.2], [-70, -420, 16, 0.9]]) if (ok(x, z)) isl(x, z, s, sy); geo.forEach((q, i) => at[i].length && g.add(rocks(q, m, at[i], false))); g.add(plant(pine(5, { h: 8, c1: '#1f4238', c2: '#5f8a58' }), sp, false));
  // from far away, these look like rocks
  const k = new Kit(8); for (const [x, z, h, r] of [[34, -262, 46, 7], [52, -276, 31, 5.4], [20, -282, 24, 4.4], [64, -258, 17, 3.6], [44, -300, 36, 5], [8, -262, 12, 3]]) { if (!ok(x, z)) continue; const pts: THREE.Vector2[] = []; for (let i = 0; i <= 26; i++) { const t = i / 26; pts.push(new THREE.Vector2(r * Math.pow(1 - t, 0.8) * (1 + 0.16 * Math.sin(t * 30)) + 0.04, t * h)); } const q = new THREE.LatheGeometry(pts, 18), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), a = Math.atan2(Z, X), w = 1 + 0.10 * Math.sin(a * 3 + Y * 0.5); p.setX(i, X * w); p.setZ(i, Z * w); } q.computeVertexNormals(); k.geo(q, '#dcc3d2', { x, y: -2, z, gloss: 0.7, vary: 0.05 }); for (let i = 0; i < 5; i++) { const t = 0.16 + i * 0.14, a = 1.2 + i * 1.3 + x, rr = r * Math.pow(1 - t, 0.8) * 0.98; k.ball(r * 0.13, '#8fe6e0', { x: x + Math.cos(a) * rr, y: t * h - 2, z: z + Math.sin(a) * rr, sy: 1.6, glow: 0.35 }); } } const tw = k.build(propMat()); tw.castShadow = false; g.add(tw);
  for (const [x, z, h, w] of [[-560, -210, 120, 22], [585, -120, 150, 26], [-520, 190, 90, 18]]) { const L = Math.hypot(x, z), dx = -x / L, dz = -z / L; g.add(waterfall([new THREE.Vector3(x, h, z), new THREE.Vector3(x + dx * 14, h * 0.7, z + dz * 14), new THREE.Vector3(x + dx * 26, 0, z + dz * 26)], w, 0.4)); }
  g.add(puffs(Array.from({ length: o.low ? 14 : 30 }, (_, i) => { const a = i * 2.4, r = 170 + R() * 380; return { x: Math.cos(a) * r, y: 3 + R() * 4, z: Math.sin(a) * r, r: 26 + R() * 34, seed: R() }; }), { col: '#ffe2e4', alpha: 0.16, drift: 5 }));
  return g;
}
