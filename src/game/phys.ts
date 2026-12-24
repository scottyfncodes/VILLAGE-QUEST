/** Collision for a heightfield world with walkable tops. Small, predictable and cheap enough for phones. */
export interface Col { x: number; z: number; y0: number; y1: number; r?: number; hw?: number; hd?: number; rot?: number; /** cat claws grip this */ climb?: boolean; /** only blocks, never stood on */ wall?: boolean; /** passes under when sneaking/small */ gap?: number; off?: boolean; tag?: string; vx?: number; vz?: number; soft?: boolean; c?: number; s?: number }
export interface Body { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; h: number; step: number; grounded: boolean; wall: Col | null; ground: Col | null; nx: number; nz: number }

export class World {
  cols: Col[] = []; groundY: (x: number, z: number) => number = () => 0; bound: (x: number, z: number) => [number, number] | null = () => null; maxSlope = 1.25; /** Everybody is under water here, and swims. */ swim = false; /** Height of the lake's surface, when there is one overhead. */ top = 0; /** Moving water: adds a push at a point. */ flow: ((x: number, y: number, z: number, out: { x: number; y: number; z: number }) => void) | null = null; private fl = { x: 0, y: 0, z: 0 };
  private grid = new Map<number, Col[]>(); private big: Col[] = []; private dirty = true;
  add(c: Col) { c.c = Math.cos(c.rot ?? 0); c.s = Math.sin(c.rot ?? 0); this.cols.push(c); this.dirty = true; return c; }
  box(x: number, z: number, w: number, d: number, y0: number, y1: number, rot = 0, o: Partial<Col> = {}) { return this.add({ x, z, hw: w / 2, hd: d / 2, y0, y1, rot, ...o }); }
  cyl(x: number, z: number, r: number, y0: number, y1: number, o: Partial<Col> = {}) { return this.add({ x, z, r, y0, y1, ...o }); }
  private key(x: number, z: number) { return (Math.floor(x / 8) + 512) * 4096 + Math.floor(z / 8) + 512; }
  rebuild() { this.grid.clear(); this.big = []; for (const c of this.cols) { const R = c.r ?? Math.hypot(c.hw!, c.hd!); if (R > 24) { this.big.push(c); continue; } for (let i = Math.floor((c.x - R - 2) / 8); i <= Math.floor((c.x + R + 2) / 8); i++) for (let j = Math.floor((c.z - R - 2) / 8); j <= Math.floor((c.z + R + 2) / 8); j++) { const k = (i + 512) * 4096 + j + 512; (this.grid.get(k) ?? this.grid.set(k, []).get(k)!).push(c); } } this.dirty = false; }
  near(x: number, z: number) { if (this.dirty) this.rebuild(); const g = this.grid.get(this.key(x, z)); return g ? (this.big.length ? g.concat(this.big) : g) : this.big; }
  private inside(c: Col, x: number, z: number, pad: number) { if (c.r !== undefined) return Math.hypot(x - c.x, z - c.z) < c.r + pad; const dx = x - c.x, dz = z - c.z, lx = dx * c.c! - dz * c.s!, lz = dx * c.s! + dz * c.c!; return Math.abs(lx) < c.hw! + pad && Math.abs(lz) < c.hd! + pad; }
  /** Highest thing you could be standing on at this spot. */
  floor(x: number, z: number, y: number, step: number): { y: number; c: Col | null } { let best = this.groundY(x, z), bc: Col | null = null; for (const c of this.near(x, z)) if (!c.off && !c.wall && c.y1 <= y + step && c.y1 > best && this.inside(c, x, z, 0.02)) { best = c.y1; bc = c; } return { y: best, c: bc }; }
  move(b: Body, dt: number, fly = false) {
    const px = b.x, pz = b.z; b.wall = null; const n = Math.max(1, Math.ceil((Math.hypot(b.vx, b.vz) * dt) / 0.25)); const h = dt / n;
    for (let i = 0; i < n; i++) {
      const ox = b.x, oz = b.z; b.x += b.vx * h; b.z += b.vz * h; b.nx = 0; b.nz = 0;
      if (!fly || b.y - this.groundY(b.x, b.z) < 0.6) { const g0 = this.groundY(ox, oz), g1 = this.groundY(b.x, b.z), d = Math.hypot(b.x - ox, b.z - oz); if (d > 1e-5 && g1 > b.y + 0.05 && (g1 - g0) / d > this.maxSlope) { // too steep: slide along the slope instead
          const e = 0.3, gx = this.groundY(ox + e, oz) - this.groundY(ox - e, oz), gz = this.groundY(ox, oz + e) - this.groundY(ox, oz - e), l = Math.hypot(gx, gz) || 1; const nx = gx / l, nz = gz / l, dot = (b.x - ox) * nx + (b.z - oz) * nz; if (dot > 0) { b.x -= nx * dot * 1.02; b.z -= nz * dot * 1.02; } } }
      else { const g1 = this.groundY(b.x, b.z); if (g1 > b.y + 0.4) { b.x = ox; b.z = oz; } }
      for (let it = 0; it < 2; it++) for (const c of this.near(b.x, b.z)) { if (c.off || c.y1 <= b.y + b.step * (c.wall ? 0 : 1) || c.y0 >= b.y + (c.gap && b.h > c.gap ? 99 : b.h)) continue; this.push(c, b); }
      const o = this.bound(b.x, b.z); if (o) { b.x = o[0]; b.z = o[1]; }
    }
    b.y += b.vy * dt; const f = this.floor(b.x, b.z, Math.max(b.y, b.y - b.vy * dt), b.step); b.ground = f.c;
    if (b.y <= f.y + 1e-3 && b.vy <= 0) { b.y = f.y; b.vy = 0; b.grounded = true; } else if (b.grounded && !fly && b.vy <= 0 && b.y - f.y < 0.38) { b.y = f.y; b.vy = 0; } else b.grounded = false;
    if (dt > 0) { const k = 1 / dt; const rx = (b.x - px) * k, rz = (b.z - pz) * k; if (Math.hypot(rx, rz) < Math.hypot(b.vx, b.vz) * 0.98) { b.vx = rx; b.vz = rz; } }
  }
  /** Free movement in three dimensions. Slopes lift you over them, walls turn you aside, and floors, roofs and the surface stop you. */
  swimMove(b: Body, dt: number) {
    const px = b.x, py = b.y, pz = b.z; b.wall = null; b.ground = null; b.grounded = false; const F = this.fl; F.x = F.y = F.z = 0; this.flow?.(b.x, b.y + b.h * 0.5, b.z, F); const n = Math.max(1, Math.ceil(((Math.hypot(b.vx, b.vy, b.vz) + Math.hypot(F.x, F.y, F.z)) * dt) / 0.2)), h = dt / n;
    for (let i = 0; i < n; i++) {
      const ox = b.x, oz = b.z; b.x += (b.vx + F.x) * h; b.y += (b.vy + F.y) * h; b.z += (b.vz + F.z) * h; const g = this.groundY(b.x, b.z); if (g > b.y + 0.02) { const d = Math.hypot(b.x - ox, b.z - oz), g0 = this.groundY(ox, oz); if (d > 1e-5 && (g - Math.max(g0, b.y)) / d > 2.2) { const e = 0.4, gx = this.groundY(ox + e, oz) - this.groundY(ox - e, oz), gz = this.groundY(ox, oz + e) - this.groundY(ox, oz - e), l = Math.hypot(gx, gz) || 1, dot = ((b.x - ox) * gx + (b.z - oz) * gz) / l; if (dot > 0) { b.x -= (gx / l) * dot * 1.02; b.z -= (gz / l) * dot * 1.02; } } b.y = Math.max(b.y, this.groundY(b.x, b.z)); }
      for (let it = 0; it < 2; it++) for (const c of this.near(b.x, b.z)) { if (c.off || b.y >= c.y1 || b.y + b.h <= c.y0 || (c.gap && b.h <= c.gap)) continue; const ax = b.x, az = b.z; this.push(c, b); const out = Math.hypot(b.x - ax, b.z - az); if (!out) continue; const up = c.y1 - b.y, dn = b.y + b.h - c.y0; if (Math.min(up, dn) < out) { b.x = ax; b.z = az; b.wall = null; if (up < dn) { b.y = c.y1; b.vy = Math.max(0, b.vy); } else { b.y = c.y0 - b.h; b.vy = Math.min(0, b.vy); } } }
      const o = this.bound(b.x, b.z); if (o) { b.x = o[0]; b.z = o[1]; b.y = Math.max(b.y, this.groundY(b.x, b.z)); }
      if (b.y > this.top - b.h * 0.8) { b.y = this.top - b.h * 0.8; b.vy = Math.min(0, b.vy); }
    }
    if (dt > 0) { const k = 1 / dt, rx = (b.x - px) * k - F.x, ry = (b.y - py) * k - F.y, rz = (b.z - pz) * k - F.z; if (Math.hypot(rx, rz) < Math.hypot(b.vx, b.vz) * 0.98) { b.vx = rx; b.vz = rz; } if (Math.abs(ry) < Math.abs(b.vy) * 0.9) b.vy = ry; }
  }
  private push(c: Col, b: Body) {
    if (c.r !== undefined) { const dx = b.x - c.x, dz = b.z - c.z, d = Math.hypot(dx, dz), m = c.r + b.r; if (d < m) { const k = d > 1e-4 ? 1 / d : 1; b.nx = dx * k; b.nz = dz * k; b.x = c.x + b.nx * m; b.z = c.z + b.nz * m; b.wall = c; } return; }
    const dx = b.x - c.x, dz = b.z - c.z, lx = dx * c.c! - dz * c.s!, lz = dx * c.s! + dz * c.c!; const qx = Math.max(-c.hw!, Math.min(c.hw!, lx)), qz = Math.max(-c.hd!, Math.min(c.hd!, lz)); let ex = lx - qx, ez = lz - qz; const d = Math.hypot(ex, ez); if (d >= b.r) return; let nx = lx, nz = lz;
    if (d > 1e-4) { ex /= d; ez /= d; nx = qx + ex * b.r; nz = qz + ez * b.r; } else { const px = c.hw! + b.r - Math.abs(lx), pz = c.hd! + b.r - Math.abs(lz); if (px < pz) { ex = Math.sign(lx) || 1; ez = 0; nx = ex * (c.hw! + b.r); } else { ez = Math.sign(lz) || 1; ex = 0; nz = ez * (c.hd! + b.r); } }
    b.x = c.x + nx * c.c! + nz * c.s!; b.z = c.z - nx * c.s! + nz * c.c!; b.nx = ex * c.c! + ez * c.s!; b.nz = -ex * c.s! + ez * c.c!; b.wall = c;
  }
  /** Shorten the camera boom so walls never swallow the view. */
  /** How far you can see from a towards b, 0 to 1. Whatever a is already inside of (a stall, a cart shed) is not in the way. */
  ray(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r = 0.25) { const n = 14; for (let i = 1; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t; if (y < this.groundY(x, z) + r) return (i - 1) / n; for (const c of this.near(x, z)) if (!c.off && !c.soft && c.y0 < y && c.y1 + r > y && c.y1 - c.y0 > 1.2 && (c.r ?? 9) > 0.7 && this.inside(c, x, z, r * 0.6) && !(c.y0 < ay && c.y1 > ay && this.inside(c, ax, az, 0))) return (i - 1) / n; } return 1; }
}
