import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readdirSync, readFileSync } from 'node:fs';
const dir = new URL('../public/models/', import.meta.url), head = (f: string) => { const b = readFileSync(new URL(f, dir)); return JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0)).toString()); };
test('everybody has two eyes and a mouth that can move', () => {
  for (const f of readdirSync(dir)) { if (!f.endsWith('.bin') || f === 'cave.bin') continue; const h = head(f), bones = new Set(h.bones.map((b: [string]) => b[0])); assert.ok(h.eyes.length >= 2, `${f}: eyes`); assert.ok(bones.has('jaw'), `${f} has no jaw`); }
});
test('the talking animals have lips that can smile', () => { for (const n of ['otter', 'hare', 'badger', 'mole', 'goat', 'squirrel', 'hedgehog', 'mouse', 'rabbit', 'skunk', 'conker', 'tuffet', 'fox', 'cat', 'unicorn', 'fairy', 'queen', 'vesper', 'fathom', 'doe', 'alder', 'hush']) assert.ok(head(n + '.bin').bones.some((b: [string]) => b[0] === 'lipL'), `${n} cannot smile`); });
