/** Deterministic randomness and noise shared by world building and textures. */
export type Rng = () => number;
export function rng(seed: number): Rng {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ss = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Frame-rate independent approach. */
export const damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - Math.exp(-k * dt));
export const angDiff = (a: number, b: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
export const dampAng = (a: number, b: number, k: number, dt: number) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));

const hash = (x: number, y: number, s: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function vnoise(x: number, y: number, seed = 0, wrap = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi;
  const w = (n: number) => (wrap ? ((n % wrap) + wrap) % wrap : n);
  const a = u * u * u * (u * (u * 6 - 15) + 10), b = v * v * v * (v * (v * 6 - 15) + 10);
  return lerp(lerp(hash(w(xi), w(yi), seed), hash(w(xi + 1), w(yi), seed), a), lerp(hash(w(xi), w(yi + 1), seed), hash(w(xi + 1), w(yi + 1), seed), a), b);
}
export function fbm(x: number, y: number, oct = 4, seed = 0) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x, y, seed + i); n += a; a *= 0.5; x = x * 2.03 + 11.7; y = y * 2.03 + 5.3; }
  return s / n;
}
/** Ridged noise for mountains: sharp crests, broad valleys. */
export function ridge(x: number, y: number, oct = 4, seed = 0) {
  let s = 0, a = 0.5, n = 0, w = 1;
  for (let i = 0; i < oct; i++) { let r = 1 - Math.abs(vnoise(x, y, seed + i) * 2 - 1); r *= r * w; w = clamp(r * 1.6); s += r * a; n += a; a *= 0.5; x = x * 2.07 + 3.1; y = y * 2.07 + 7.9; }
  return s / n;
}
