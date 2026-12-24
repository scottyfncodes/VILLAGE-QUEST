/**
 * A carpenter's kit. Everything built is merged into a handful of meshes that share one material,
 * so a whole village of hand-laid shingles costs a few draw calls.
 */
import * as THREE from 'three';
import { mat, setShadow } from '../core/atmos';
import { rng, type Rng } from '../core/noise';

export interface PO { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; s?: number; sx?: number; sy?: number; sz?: number; glow?: number; gloss?: number; jit?: number; ao?: number; vary?: number; wob?: number; grain?: number; flat?: boolean; c2?: string; r?: number; moss?: number }
const col = new THREE.Color(), col2 = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), v = new THREE.Vector3(), n = new THREE.Vector3(), N3 = new THREE.Matrix3();
const boxes = new Map<string, THREE.BufferGeometry>(), plain = new Map<string, THREE.BufferGeometry>();
/** A box with softened edges: six faces, twelve bevels and eight corners, lit as one smooth skin. */
function softBox(w: number, h: number, d: number, r: number) {
  const P: number[] = [], N: number[] = [], I: number[] = [], H = [w / 2, h / 2, d / 2], id = new Map<number, number>();
  // one vertex per corner per face, leaning a little towards its neighbours
  for (let a = 0; a < 3; a++) for (const s of [1, -1]) for (const u of [1, -1]) for (const t of [1, -1]) { const b = (a + 1) % 3, c = (a + 2) % 3, p = [0, 0, 0], n = [0, 0, 0]; p[a] = s * H[a]; p[b] = u * (H[b] - r * 0.62); p[c] = t * (H[c] - r * 0.62); n[a] = s; n[b] = u * 0.10; n[c] = t * 0.10; const l = Math.hypot(...n); id.set(a * 27 + (p[0] > 0 ? 9 : 0) + (p[1] > 0 ? 3 : 0) + (p[2] > 0 ? 1 : 0), P.length / 3); P.push(...p); N.push(...n.map((x) => x / l)); }
  const at = (a: number, x: number, y: number, z: number) => id.get(a * 27 + (x > 0 ? 9 : 0) + (y > 0 ? 3 : 0) + (z > 0 ? 1 : 0))!; const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), out = new THREE.Vector3(), V = (i: number, t: THREE.Vector3) => t.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
  const tri = (i: number, j: number, k: number) => { V(i, out); V(j, e1).sub(out); V(k, e2).sub(out); const c = e1.cross(e2); const nx = N[i * 3] + N[j * 3] + N[k * 3], ny = N[i * 3 + 1] + N[j * 3 + 1] + N[k * 3 + 1], nz = N[i * 3 + 2] + N[j * 3 + 2] + N[k * 3 + 2]; if (c.x * nx + c.y * ny + c.z * nz > 0) I.push(i, j, k); else I.push(i, k, j); }; const quad = (a: number, b: number, c: number, d: number) => { tri(a, b, c); tri(a, c, d); };
  const S = [1, -1]; for (const s of S) { quad(at(0, s, 1, 1), at(0, s, 1, -1), at(0, s, -1, -1), at(0, s, -1, 1)); quad(at(1, 1, s, 1), at(1, 1, s, -1), at(1, -1, s, -1), at(1, -1, s, 1)); quad(at(2, 1, 1, s), at(2, 1, -1, s), at(2, -1, -1, s), at(2, -1, 1, s)); }
  for (const s of S) for (const t of S) { quad(at(0, s, t, 1), at(0, s, t, -1), at(1, s, t, -1), at(1, s, t, 1)); quad(at(0, s, 1, t), at(0, s, -1, t), at(2, s, -1, t), at(2, s, 1, t)); quad(at(1, 1, s, t), at(1, -1, s, t), at(2, -1, s, t), at(2, 1, s, t)); } for (const x of S) for (const y of S) for (const z of S) tri(at(0, x, y, z), at(1, x, y, z), at(2, x, y, z));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}
/** Scenery wider than this is cut into tiles, so whatever is out of view is never drawn. */
const TILE = 30; /** Beyond this many metres (at a normal lens) soft edges are too small to see. */ const FAR = 26;
const wc = new THREE.Vector3();
/** Growing vertex lists, kept small: a village is a few million of these numbers. */
class Buf {
  n = 0; P = new Float32Array(3 * 512); N = new Int8Array(4 * 512); C = new Uint16Array(4 * 512); A = new Uint8Array(4 * 512);
  put(x: number, y: number, z: number, n: THREE.Vector3, r: number, g: number, b: number, a: number[]) {
    const i = this.n++; if (i * 3 >= this.P.length) { const P = new Float32Array(this.P.length * 2), N = new Int8Array(this.N.length * 2), C = new Uint16Array(this.C.length * 2), A = new Uint8Array(this.A.length * 2); P.set(this.P); N.set(this.N); C.set(this.C); A.set(this.A); this.P = P; this.N = N; this.C = C; this.A = A; }
    this.P[i * 3] = x; this.P[i * 3 + 1] = y; this.P[i * 3 + 2] = z; const j = i * 4, u = (q: number, m: number) => Math.round(Math.max(0, Math.min(1, q)) * m); this.N[j] = Math.round(n.x * 127); this.N[j + 1] = Math.round(n.y * 127); this.N[j + 2] = Math.round(n.z * 127); this.C[j] = u(r, 65535); this.C[j + 1] = u(g, 65535); this.C[j + 2] = u(b, 65535); this.C[j + 3] = 65535; for (let k = 0; k < 4; k++) this.A[j + k] = u(a[k], 255);
  }
}

export function propMat() {
  return mat({ key: 'prop', vertexColors: true, wrap: 0.22, rim: 0.4, hooks: { vPars: 'attribute vec4 aP; varying vec4 vP;', vMain: 'vP=aP;', fPars: 'varying vec4 vP;',
    fColor: `vec3 an=abs(normalize(cross(dFdx(vWP),dFdy(vWP)))); vec2 q=an.y>.6?vWP.xz:(an.x>an.z?vWP.zy:vWP.xy); float g1=texture2D(uNoise,q*vec2(.55,.55)).r; float g2=texture2D(uNoise,vP.z>.5?q*vec2(3.2,.35):q*1.9).g; diffuseColor.rgb*=.74+.30*g1+.24*g2; gGlow=vP.x*4.*uGlow; gGloss=vP.y; gAO=vP.w; float ms=texture2D(uNoise,vWP.xz*.21+vWP.y*.13).r; vec3 nf=normalize(cross(dFdx(vWP),dFdy(vWP))); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.93,1.),uSnow*smoothstep(.45,.8,nf.y+(ms-.5)*.5)*(1.-vP.x));` }, depthHooks: false });
}
export class Kit {
  /** as built, and the same with plain boxes for shadows and distance */ private full = new Buf(); private lite = new Buf(); R: Rng; stack: THREE.Matrix4[] = [new THREE.Matrix4()]; ghost = false;
  constructor(seed = 1) { this.R = rng(seed); }
  get top() { return this.stack[this.stack.length - 1]; }
  at(x: number, y: number, z: number, ry = 0, f?: () => void, s = 1, rx = 0, rz = 0) { this.stack.push(this.top.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s)))); f?.(); if (f) this.stack.pop(); return this; }
  pop() { this.stack.pop(); }
  world(x: number, y: number, z: number) { return new THREE.Vector3(x, y, z).applyMatrix4(this.top); }
  geo(g: THREE.BufferGeometry, c: string, o: PO = {}, far = g) {
    const j = o.jit ?? 0, R = this.R; M.compose(v.set(o.x ?? 0, o.y ?? 0, o.z ?? 0), Q.setFromEuler(E.set((o.rx ?? 0) + (R() - 0.5) * j, (o.ry ?? 0) + (R() - 0.5) * j, (o.rz ?? 0) + (R() - 0.5) * j, 'YXZ')), n.set((o.sx ?? 1) * (o.s ?? 1), (o.sy ?? 1) * (o.s ?? 1), (o.sz ?? 1) * (o.s ?? 1))); M.premultiply(this.top); N3.getNormalMatrix(M);
    const vary = o.vary ?? 0.1; const sh = 1 + (R() - 0.5) * vary * 2, warm = (R() - 0.5) * vary * 0.4; col.set(c); if (o.c2) col.lerp(col2.set(o.c2), R()); const cr = col.r * (sh + warm), cg = col.g * sh, cb = col.b * (sh - warm); const wob = o.wob ?? 0; const al = [o.glow ?? 0, o.gloss ?? 0, o.grain ?? 0, 1];
    if (o.ao !== undefined && !g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox;
    for (const [b, gg] of [[this.full, g], [this.lite, far]] as const) { const p = gg.attributes.position, nn = gg.attributes.normal, ix = gg.index, cnt = ix ? ix.count : p.count; for (let i = 0; i < cnt; i++) { const k = ix ? ix.getX(i) : i; v.fromBufferAttribute(p, k); let ao = 1; if (o.ao !== undefined && bb) ao = o.ao + (1 - o.ao) * Math.min(1, (v.y - bb.min.y) / Math.max(0.01, (bb.max.y - bb.min.y) * 0.6)); v.applyMatrix4(M); if (wob) { v.x += Math.sin(v.y * 2.1 + v.z * 1.3) * wob; v.z += Math.sin(v.y * 1.7 + v.x * 1.9) * wob; v.y += Math.sin(v.x * 1.5 + v.z * 1.1) * wob * 0.6; } n.fromBufferAttribute(nn, k).applyMatrix3(N3).normalize(); al[3] = ao; b.put(v.x, v.y, v.z, n, cr, cg, cb, al); } }
    return this;
  }
  /** Soft-edged block. */
box(w: number, h: number, d: number, c: string, o: PO = {}) {
    const lo = Math.min(w, h, d), r = Math.min(o.r ?? lo * 0.18, lo * 0.49), key = [w, h, d].map((x) => x.toFixed(3)).join(), k = o.flat ? key : key + ',' + r.toFixed(3); if (o.flat) { let g = plain.get(k); if (!g) plain.set(k, (g = new THREE.BoxGeometry(w, h, d))); return this.geo(g, c, o); }
    let g = boxes.get(k), f = plain.get(k); if (!g) boxes.set(k, (g = softBox(w, h, d, r))); if (!f) plain.set(k, (f = new THREE.BoxGeometry(w - r * 0.4, h - r * 0.4, d - r * 0.4))); return this.geo(g, c, o, f);
  }
  cyl(r0: number, r1: number, h: number, c: string, o: PO & { seg?: number; open?: boolean } = {}) { return this.geo(new THREE.CylinderGeometry(r1, r0, h, o.seg ?? 12, 1, o.open ?? false), c, o); }
  ball(r: number, c: string, o: PO & { seg?: number } = {}) { return this.geo(new THREE.SphereGeometry(r, o.seg ?? 12, Math.max(6, Math.round((o.seg ?? 12) * 0.7))), c, o); }
  torus(r: number, t: number, c: string, o: PO & { arc?: number; seg?: number } = {}) { return this.geo(new THREE.TorusGeometry(r, t, 7, o.seg ?? 20, o.arc ?? Math.PI * 2), c, o); }
  tube(pts: [number, number, number][], r: number, c: string, o: PO & { seg?: number; r1?: number } = {}) { const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))); const segs = o.seg ?? 12; const g = new THREE.TubeGeometry(cv, segs, r, 7, false); if (o.r1 !== undefined) { const p = g.attributes.position, t = new THREE.Vector3(); for (let i = 0; i <= segs; i++) { cv.getPointAt(i / segs, t); const k = 1 + (o.r1 / r - 1) * (i / segs); for (let j = 0; j <= 7; j++) { const q = i * 8 + j; p.setXYZ(q, t.x + (p.getX(q) - t.x) * k, t.y + (p.getY(q) - t.y) * k, t.z + (p.getZ(q) - t.z) * k); } } } return this.geo(g, c, o); }
  /** Lumpy boulder: an icosphere pushed around by noise, with planed facets. */
  rock(r: number, c: string, o: PO & { det?: number } = {}) { const g = new THREE.IcosahedronGeometry(r, o.det ?? 2); const p = g.attributes.position, s = this.R() * 50; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const l = v.length(); n.copy(v).divideScalar(l); const a = Math.sin(n.x * 3.1 + s) * Math.sin(n.y * 2.7 + s * 1.3) * Math.sin(n.z * 3.3 + s * 0.7); const cut = Math.max(Math.abs(n.x * 0.8 + n.y * 0.6), Math.abs(n.z * 0.9 - n.y * 0.4), Math.abs(n.x * 0.5 - n.z * 0.8)); const k = r * (0.80 + a * 0.32 + (0.95 - cut) * 0.5); p.setXYZ(i, n.x * k, n.y * k * 0.82, n.z * k); } g.computeVertexNormals(); return this.geo(g, c, { ao: 0.55, vary: 0.12, ...o }); }
  /** One mesh, or for wide scenery one mesh per tile, with the others as children of the first. */
  build(m: THREE.Material = propMat(), cast = true): THREE.Mesh {
    const span = [0, 2].map((a) => { let lo = 1e9, hi = -1e9; for (let i = a; i < this.full.n * 3; i += 3) { lo = Math.min(lo, this.full.P[i]); hi = Math.max(hi, this.full.P[i]); } return hi - lo; }), cut = Math.max(...span) > TILE * 1.6; const cells = new Map<string, [number[], number[]]>();
    [this.full, this.lite].forEach((b, w) => { for (let i = 0; i < b.n * 3; i += 9) { const k = cut ? Math.floor((b.P[i] + b.P[i + 3] + b.P[i + 6]) / 3 / TILE) + ',' + Math.floor((b.P[i + 2] + b.P[i + 5] + b.P[i + 8]) / 3 / TILE) : ''; let c = cells.get(k); if (!c) cells.set(k, (c = [[], []])); c[w].push(i / 9); } });
    let root: THREE.Mesh | null = null; for (const [near, far] of cells.size ? cells.values() : [[[], []] as [number[], number[]]]) { const q = this.tile(near, far, m, cast); if (root) root.add(q); else root = q; } this.full = new Buf(); this.lite = new Buf(); return root!;
  }
  private tile(near: number[], far: number[], m: THREE.Material, cast: boolean) {
    const g = new THREE.BufferGeometry(), n0 = near.length * 3, n1 = far.length * 3, pick = <T extends Float32Array | Int8Array | Uint16Array | Uint8Array>(o: T, a: 'P' | 'N' | 'C' | 'A', w: number) => { let j = 0; for (const [b, l] of [[this.full, near], [this.lite, far]] as const) for (const t of l) for (let i = t * 3 * w; i < (t + 1) * 3 * w; i++) o[j++] = b[a][i]; return new THREE.BufferAttribute(o, w, a !== 'P'); }; const N = n0 + n1;
    g.setAttribute('position', pick(new Float32Array(N * 3), 'P', 3)); g.setAttribute('normal', pick(new Int8Array(N * 4), 'N', 4)); g.setAttribute('color', pick(new Uint16Array(N * 4), 'C', 4)); g.setAttribute('aP', pick(new Uint8Array(N * 4), 'A', 4)); g.computeBoundingSphere(); g.setDrawRange(0, n0); const q = setShadow(new THREE.Mesh(g, m), cast, true); if (n1 >= n0) return q;
    const bs = g.boundingSphere!; q.onBeforeShadow = () => g.setDrawRange(n0, n1); q.onAfterShadow = () => g.setDrawRange(0, n0);
    q.onBeforeRender = (_r, _s, cam) => { const lens = Math.tan(((cam as THREE.PerspectiveCamera).fov ?? 50) * 0.00873) / 0.466; const d = (wc.copy(bs.center).applyMatrix4(q.matrixWorld).distanceTo(cam.position) - bs.radius * q.matrixWorld.getMaxScaleOnAxis()) * lens; if (d > FAR) g.setDrawRange(n0, n1); else g.setDrawRange(0, n0); }; return q;
  }

  /** One course of a roof: overlapping wedges following a bell-cast curve from ridge to eave. */
  shingleRoof(len: number, half: number, rise: number, c: string, c2: string, o: { sag?: number; over?: number; size?: number; hip?: number } = {}) {
    const sag = o.sag ?? 0.16, sz = o.size ?? 0.42; const prof = (t: number) => { const x = t * half, y = rise * Math.pow(1 - t, 1.22) + 0.06 * Math.sin(t * 3); return [x, y]; }; const sl = Math.hypot(half, rise); const rows = Math.round(sl / (sz * 0.62)); const cols = Math.round(len / (sz * 0.78));
    for (const s of [-1, 1]) for (let i = 0; i < rows; i++) { const t = (i + 0.9) / rows, [x, y] = prof(t), [x0, y0] = prof(Math.max(0, t - 0.1)); const ang = Math.atan2(y0 - y, x - x0); for (let j = 0; j < cols; j++) { const z = ((j + 0.5 + (i % 2) * 0.5) / cols - 0.5) * len; if (Math.abs(z) > len / 2 + 0.05) continue; const q = z / (len / 2); const yy = y + 0.12 * Math.tan(ang) - sag * (1 - q * q) + 0.03 + this.R() * 0.02; this.box(sz * 1.12, 0.055, sz * (0.72 + this.R() * 0.14), c, { x: s * (x - 0.12), y: yy, z, rz: -s * (ang - 0.10), jit: 0.09, vary: 0.17, c2, flat: true }); } }
    // solid underside so no light leaks between shingles
    const seg = 8; for (const s of [-1, 1]) for (let i = 0; i < seg; i++) { const a = prof(i / seg), b = prof((i + 1) / seg), L = Math.hypot(b[0] - a[0], b[1] - a[1]); this.box(L + 0.05, 0.05, len * 0.985, '#5a3d2b', { x: (s * (a[0] + b[0])) / 2, y: (a[1] + b[1]) / 2 - 0.10 - sag, z: 0, rz: -s * Math.atan2(a[1] - b[1], b[0] - a[0]), flat: true, ao: 0.6 }); }
    for (let j = 0; j < cols; j++) { const z = ((j + 0.5) / cols - 0.5) * len, q = z / (len / 2); this.box(0.30, 0.10, sz * 0.95, c2, { y: rise - sag * (1 - q * q) + 0.03, z, jit: 0.1, vary: 0.15 }); }
  }
  coneRoof(r: number, h: number, c: string, c2: string, o: { bell?: number; size?: number } = {}) { const sz = o.size ?? 0.42, rows = Math.round(Math.hypot(r, h) / (sz * 0.62)); this.geo(new THREE.ConeGeometry(r * 0.93, h, 20), '#4a3326', { y: h / 2 }); for (let i = 0; i < rows; i++) { const t = (i + 0.8) / rows, rr = r * (Math.pow(t, 1.18) + (o.bell ?? 0.06) * Math.pow(t, 6)), y = h * (1 - t), t0 = Math.max(0, t - 0.08), ang = Math.atan2(h * (t - t0), rr - r * Math.pow(t0, 1.18)); const n = Math.max(5, Math.round((rr * 6.283) / (sz * 0.8))); for (let k = 0; k < n; k++) { const a = ((k + (i % 2) * 0.5) / n) * 6.283; this.box(sz * 0.80, 0.055, sz * 1.08, c, { x: Math.sin(a) * rr, y, z: Math.cos(a) * rr, ry: a, rx: ang - 0.1, jit: 0.08, vary: 0.16, c2, flat: true }); } } }
  /** Dry-stone wall: courses of individually shaped stones. */
  stones(w: number, h: number, d: number, c: string, o: { c2?: string; size?: number; x?: number; y?: number; z?: number; ry?: number } = {}) { const s = o.size ?? 0.42; this.at(o.x ?? 0, o.y ?? 0, o.z ?? 0, o.ry ?? 0, () => { const rows = Math.max(1, Math.round(h / (s * 0.62))); for (let i = 0; i < rows; i++) { let x = -w / 2; while (x < w / 2 - 0.05) { const l = Math.min(s * (0.75 + this.R() * 0.7), w / 2 - x); this.box(l * 0.97, (h / rows) * 0.98, d * (0.92 + this.R() * 0.16), c, { x: x + l / 2, y: (i + 0.5) * (h / rows), jit: 0.05, vary: 0.16, c2: o.c2, r: 0.07, ao: i === 0 ? 0.5 : undefined }); x += l; } } }); }
  ringStones(r: number, h: number, c: string, o: { c2?: string; size?: number; d?: number; a0?: number; a1?: number; taper?: number } = {}) { const s = o.size ?? 0.5, rows = Math.max(1, Math.round(h / (s * 0.62))), a0 = o.a0 ?? 0, a1 = o.a1 ?? 6.283; for (let i = 0; i < rows; i++) { const rr = r * (1 - ((o.taper ?? 0) * i) / rows), nn = Math.max(4, Math.round(((a1 - a0) * rr) / s)); for (let k = 0; k < nn; k++) { const a = a0 + ((k + 0.5 + (i % 2) * 0.5) / nn) * (a1 - a0); this.box(((a1 - a0) * rr) / nn * 0.98, (h / rows) * 0.98, (o.d ?? 0.35) * (0.9 + this.R() * 0.2), c, { x: Math.sin(a) * rr, y: (i + 0.5) * (h / rows), z: Math.cos(a) * rr, ry: a, jit: 0.05, vary: 0.16, c2: o.c2, r: 0.06, ao: i === 0 ? 0.5 : undefined }); } } }
  lantern(y = 0, glow = 1, c = '#ffcf7a') { this.box(0.20, 0.03, 0.20, '#3d3440', { y }); this.box(0.15, 0.22, 0.15, c, { y: y + 0.13, glow, r: 0.03 }); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) this.box(0.02, 0.24, 0.02, '#3d3440', { x: a * 0.08, z: b * 0.08, y: y + 0.13, flat: true }); this.geo(new THREE.ConeGeometry(0.17, 0.13, 4, 1), '#3d3440', { y: y + 0.31, ry: Math.PI / 4 }); this.torus(0.04, 0.01, '#3d3440', { y: y + 0.40, seg: 8 }); }
  post(h = 2.4, lamp = true) { this.tube([[0, -0.2, 0], [0.03, h * 0.5, 0], [0, h * 0.86, 0], [0.12, h, 0], [0.38, h * 0.985, 0]], 0.065, '#4e3a35', { r1: 0.035 }); this.box(0.3, 0.16, 0.3, '#8d8a86', { y: 0.03 }); if (lamp) this.at(0.38, h - 0.52, 0, 0, () => this.lantern(0)); }
  fence(ax: number, az: number, bx: number, bz: number, yf: (x: number, z: number) => number, c = '#8a6646') { const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 1.5)), a = Math.atan2(bx - ax, bz - az); let py = 0; for (let i = 0; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = yf(x, z); this.box(0.12, 0.95, 0.12, c, { x, y: y + 0.38, z, ry: a, jit: 0.12, grain: 1 }); if (i) { const m = 1 / n; const mx = ax + (bx - ax) * (t - m / 2), mz = az + (bz - az) * (t - m / 2); for (const hh of [0.35, 0.65]) this.box(0.07, 0.10, L / n + 0.1, c, { x: mx, y: (y + py) / 2 + hh, z: mz, ry: a, rx: -Math.atan2(y - py, L / n), jit: 0.05, grain: 1 }); } py = y; } }
}
