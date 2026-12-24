/** Roads, rivers and other lines drawn across a landscape. */
import * as THREE from 'three';
import { clamp } from '../core/noise';
export class Line {
  p: THREE.Vector3[]; len: number;
  /** points are [x, z] or [x, z, level] */
  constructor(pts: number[][], public w = 2, div = 7) { const c = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(q[0], q[2] ?? 0, q[1])), false, 'centripetal'); this.p = c.getSpacedPoints(pts.length * div); this.len = c.getLength(); }
  /** distance to the line, position along it (0..1) and its level there */
  near(x: number, z: number) { let bd = 1e9, bt = 0, by = 0; const P = this.p, n = P.length - 1; for (let i = 0; i < n; i++) { const a = P[i], b = P[i + 1], dx = b.x - a.x, dz = b.z - a.z; const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)), ex = a.x + dx * t - x, ez = a.z + dz * t - z, d = ex * ex + ez * ez; if (d < bd) { bd = d; bt = (i + t) / n; by = a.y + (b.y - a.y) * t; } } return { d: Math.sqrt(bd), t: bt, y: by }; }
  at(t: number) { const n = this.p.length - 1, u = clamp(t) * n, i = Math.min(n - 1, Math.floor(u)); return this.p[i].clone().lerp(this.p[i + 1], u - i); }
  /** a flat ribbon following the line, for streams */
  ribbon(w: number, lift = 0) { const P: number[] = [], UV: number[] = [], I: number[] = [], n = this.p.length, k = 6; for (let i = 0; i < n; i++) { const a = this.p[Math.max(0, i - 1)], b = this.p[Math.min(n - 1, i + 1)], c = this.p[i], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l; for (let j = 0; j <= k; j++) { const s = j / k - 0.5; P.push(c.x + nx * s * w, c.y + lift, c.z + nz * s * w); UV.push(j / k, (i / n) * this.len); if (i < n - 1 && j < k) { const q = i * (k + 1) + j; I.push(q, q + 1, q + k + 1, q + 1, q + k + 2, q + k + 1); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals(); return g; }
}
export const disc = (r: number, x: number, y: number, z: number, seg = 40) => { const g = new THREE.CircleGeometry(r, seg); g.rotateX(-Math.PI / 2); g.translate(x, y, z); return g; };

/** Where feet may go: near a road, or inside one of a few clearings. Outside, you slide along the nearest edge. */
export function within(road: Line, lim: number, spots: [number, number, number][]) {
  return (x: number, z: number): [number, number] | null => {
    for (const [cx, cz, r] of spots) if (Math.hypot(x - cx, z - cz) <= r) return null; const n = road.near(x, z); if (n.d <= lim) return null; let best: [number, number] = [x, z], bd = n.d - lim; const p = road.at(n.t); best = [p.x + ((x - p.x) / n.d) * lim, p.z + ((z - p.z) / n.d) * lim];
    for (const [cx, cz, r] of spots) { const d = Math.hypot(x - cx, z - cz); if (d - r < bd) { bd = d - r; best = [cx + ((x - cx) / d) * r, cz + ((z - cz) / d) * r]; } } return best;
  };
}
