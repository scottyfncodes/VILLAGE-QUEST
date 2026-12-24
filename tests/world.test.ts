import test, { after } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { createServer } from 'vite';
const v = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } }); after(() => v.close());
const { Line, within } = await v.ssrLoadModule('/src/world/paths.ts'); const { blink } = await v.ssrLoadModule('/src/world/lake.ts'); const { makeRail } = await v.ssrLoadModule('/src/game/cart.ts');

test('leaving the road slides you along its edge, never through it or away from it', () => {
  const road = new Line([[0, 0], [0, 50], [0, 100]]), out = within(road, 5, [[20, 50, 8]]);
  assert.equal(out(3, 40), null); assert.equal(out(20, 55), null); const a = out(7, 40)!; assert.ok(Math.abs(a[0] - 5) < 0.05 && Math.abs(a[1] - 40) < 0.2, String(a)); const b = out(29, 50)!; assert.ok(Math.abs(b[0] - 28) < 0.05, String(b));
});
test('the light across the lake blinks long, long, short', () => {
  const on: number[] = []; let t0 = -1; for (let t = 0; t < 5.2; t += 0.01) { const lit = blink(t) > 0.5; if (lit && t0 < 0) t0 = t; if (!lit && t0 >= 0) { on.push(t - t0); t0 = -1; } }
  assert.equal(on.length, 3); assert.ok(on[0] > 0.9 && on[1] > 0.9 && on[2] < 0.6, on.map((x) => x.toFixed(2)).join());
});
test('the cart line closes on itself and knows which way it bends', () => {
  const r = makeRail([[20, 0, 0], [0, 0, 20], [-20, 0, 0], [0, 0, -20]], [0.5]); assert.ok(r.pos(0).distanceTo(r.pos(r.len)) < 0.01); assert.ok(Math.abs(r.gaps[0] - r.len / 2) < 0.01); const s = Math.sign(r.bend(5)); for (let q = 0; q < r.len; q += 7) assert.equal(Math.sign(r.bend(q)), s);
});
test('every piece of music the game asks for exists, in both layers', () => {
  const src = fs.readdirSync('src', { recursive: true }).filter((f) => String(f).endsWith('.ts')).map((f) => fs.readFileSync(`src/${f}`, 'utf8')).join('\n'); const loops = JSON.parse(fs.readFileSync('public/music/loops.json', 'utf8'));
  const ids = new Set([...src.matchAll(/music(?: = |\()'([a-z_]+)'/g)].map((m) => m[1])); ids.add('troll'); assert.ok(ids.size >= 8); for (const id of ids) { assert.ok(loops[id], id + ' has no loop'); for (const f of [id, id + '-full']) assert.ok(fs.existsSync(`public/music/${f}.mp3`), f); }
});
test('every picture in the journal has been painted, and every quest can be started and finished', async () => {
  const { LORE, QUESTS } = await import('../src/game/lore.ts'); const has = (n: string) => assert.ok(fs.existsSync(`public/art/${n}.webp`), n);
  for (const k in LORE.places) has('p-' + k); for (const k in LORE.folk) has('f-' + LORE.folk[k].model); for (const k in LORE.treasures) has('t-' + k);
  const src = fs.readdirSync('src/regions').map((f) => fs.readFileSync(`src/regions/${f}`, 'utf8')).join('\n') + fs.readFileSync('src/game/game.ts', 'utf8'); const sets = (f: string) => src.includes(`set('${f}'`) || /^(tr|see)_/.test(f) /* set by whoever it is about, by name */;
  for (const q of QUESTS) for (const f of [q.from, q.done]) assert.ok(sets(f), `${q.id}: nothing sets ${f}`); for (const k in LORE.mysteries) { const w = LORE.mysteries[k].was; if (w) assert.ok(sets(w[0]), k + ' ' + w[0]); assert.ok(src.includes(`'mysteries', '${k}'`), k); }
});
