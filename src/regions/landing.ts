/** The far shore, where the lake stops and the Whispering Forest starts. */
import * as THREE from 'three';
import { Region } from '../game/region';
import { Terrain } from '../world/terrain';
import { MOODS } from '../world/moods';
import { water } from '../world/water';
import { lakeScape } from '../world/lake';
import { motes, shafts } from '../world/fx';
import { broadleaf, bush, fern, flowers, plant, type Spot } from '../world/foliage';
import { giants, oldLamp, Watchers, type Giant } from '../world/woods';
import { mushroom } from '../world/props';
import { rowboat } from './lake';
import { ROW_PAR } from './crossing';
import { LORE } from '../game/lore';
import { HEROES, type HeroId } from '../game/state';
import { fmt } from '../game/race';
import { clamp, fbm, rng, ss } from '../core/noise';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const edge = (x: number) => 11 + Math.sin(x * 0.07 + 2) * 3 + Math.sin(x * 0.19) * 1.1;
/** The very big ones: where, and how far round. */
const GIANTS: Giant[] = [[-10.5, -15, 3.4], [11.5, -19, 3.8], [-27, -10, 3.1], [29, -9, 3.3], [-20, -33, 4], [21, -38, 4.2], [2, -58, 4.6], [-40, -26, 3.6], [42, -27, 3.6], [-9, -47, 3.2], [36, -50, 4], [-34, -52, 4]];
const FIRST = GIANTS[0], BOAT: [number, number] = [6.5, 10.6], LAMPS: [number, number][] = [[-4.6, -8], [5.4, -11], [-3.4, -28]], FAR = V(3.5, 0, -46);

export class Landing extends Region {
  id = 'landing'; name = 'The Far Shore'; music = 'shore'; amb: [string, number][] = [['wind', 0.45], ['water', 0.35], ['birds', 0.3]]; private eyes!: Watchers; private farGlow!: THREE.Mesh; private farLamp!: ReturnType<Region['lamp']>; private flick = 0;
  mood() { return MOODS.landing; }
  height = (x: number, z: number) => { const d = edge(x) - z; let y = d < 0 ? Math.max(-6, d * 0.2) : d * 0.055 + 1.0 * ss(6, 18, d); y += (fbm(x * 0.06 + 9, z * 0.06, 3) - 0.5) * 2.0 * ss(5, 18, d); const p = Math.abs(x - this.path(z)); y -= 0.35 * (1 - ss(1.4, 3.4, p)) * ss(6, 14, d); for (const [gx, gz, r] of GIANTS) { const q = Math.hypot(x - gx, z - gz); y += 1.1 * (1 - ss(r * 0.8, r * 2.3, q)); } y += ss(36, 62, Math.abs(x)) * 13 * ss(-8, 6, d); return y; };
  private path(z: number) { return Math.sin(z * 0.09 + 0.4) * 2.2 * ss(4, -10, z); }
  async build() {
    const G = this.G, q = G.e.q, low = q.name === 'low', dn = low ? 0.5 : 1; this.spawns = { start: [1.5, 6.5, Math.PI], again: [2, 6.5, Math.PI] };
    this.w.bound = (x, z) => { const e = edge(x) - 0.4, X = clamp(x, -31, 31), Z = clamp(z, -33, e); return X !== x || Z !== z ? [X, Z] : null; };
    this.ter = new Terrain({ size: 170, res: 220, height: this.height, pal: { grass: '#4d6e2f', grass2: '#8fa446', dry: '#a89a54', path: '#9c7f5e', rock: '#7f8a7a', rock2: '#565f58', sand: '#d9c49c', blade: '#3f7a34', tip: '#a8c05a' }, paint: (x, z, y, s) => { void y; const d = edge(x) - z, sand = 1 - ss(3.5, 7, d + (fbm(x * 0.2, z * 0.2, 2) - 0.5) * 3), path = (1 - ss(1.0, 2.6, Math.abs(x - this.path(z)) + (fbm(x * 0.4, z * 0.4, 2) - 0.5))) * ss(4, 9, d) * 0.95, rock = ss(0.9, 1.4, s); return { sand, path, rock, grass: clamp((1 - sand * 1.5) * (1 - path * 1.4) * (1 - rock)) }; } }); this.g.add(this.ter.group); this.ter.grass(Math.round(q.grass * 0.6), 23, 0.34);
    const far = lakeScape({ low, r: 780, surface: false, clear: (_, z) => z > -300 && z < 560 }); far.position.set(0, 0, 640); this.g.add(far); const pl = new THREE.PlaneGeometry(2600, 1500); pl.rotateX(-Math.PI / 2); pl.translate(0, 0, 740); this.g.add(water(pl, { hTex: this.ter.hTex, ter: this.ter.uniforms.uTer.value, shallow: '#6fc4b4', deep: '#1c5490', wave: 0.02, foam: 0.8, scale: 0.6, flow: [0.01, -0.012] }));
    this.giants(low); const clear = (x: number, z: number, m = 0) => edge(x) - z > 7 + m && Math.abs(x - this.path(z)) > 2.2 + m * 0.5 && GIANTS.every(([a, b, r]) => Math.hypot(x - a, z - b) > r * 1.25 + m) && LAMPS.every(([a, b]) => Math.hypot(x - a, z - b) > 1.4 + m * 0.4); const A: [number, number, number, number] = [-58, -66, 58, 8];
    const wood = [broadleaf(71, { h: 8, r: 2.8, c1: '#35602f', c2: '#a4b84e', lean: 0.5 }), broadleaf(72, { h: 6.5, r: 2.5, c1: '#4a7034', c2: '#cfc85a', lean: 0.4 })]; wood.forEach((t, i) => this.trees(t, this.scatter(41 + i, 34 * dn, A, 5, (x, z) => (clear(x, z, 3) && (Math.abs(x) > 13 || z < -36) ? 1.2 : 0)), 0.32));
    this.g.add(plant(fern('#2f6a34', '#96c45a'), this.scatter(72, 260 * dn, A, 0.9, (x, z) => (clear(x, z) ? 1.3 : 0)), false), plant(bush(3, '#36603a', '#a4bf5c'), this.scatter(70, 54 * dn, A, 2.2, (x, z) => (clear(x, z, 1.4) ? 0.9 : 0)), false)); const mead = (f: number, s: number) => (x: number, z: number) => (edge(x) - z > 7 && fbm(x * 0.08 + s * 5, z * 0.08, 2) > f && this.ter.paintAt(x, z).grass > 0.3 ? 1 : 0); this.g.add(flowers(this.scatter(80, 460 * dn, A, 0, mead(0.52, 1)), ['#9fc4ff', '#c4b4ff', '#e4f0ff'], 'bell'), flowers(this.scatter(81, 300 * dn, A, 0, mead(0.56, 2)), ['#ffffff', '#ffe9b0'], 'daisy'));
    this.g.add(motes(110 * dn, { kind: 'spore', col: '#f4ffc0', col2: '#ffe08a', size: 0.03, box: [50, 9, 50] }), shafts([[-3, -20], [6, -29], [-14, -24], [15, -28], [0, -38], [-24, -20], [25, -18]].map(([x, z]) => ({ x, y: this.y(x, z) + 9, z, w: 4.4, h: 22 })), '#ffeeb0', 0.09)); this.shoreline(); this.watchers(); this.things();
    ([[-27, 2, 1], [27, -20, 1], [FIRST[0] - 0.4, FIRST[1] + 4.0, 8.4], [-3, -31.5, 1]] as const).forEach(([x, z, h], i) => this.mote('w' + i, x, this.y(x, z) + h, z)); this.mapMarks = [{ x: BOAT[0], z: BOAT[1], t: 'The boat' }, { x: FIRST[0], z: FIRST[1], t: 'The First Tree' }];
  }
  private giants(low: boolean) {
    const R = giants(this, GIANTS, { low, climb: (i) => i === 0 }); const back: Spot[] = []; for (let i = 0; i < (low ? 60 : 110); i++) { const x = (R() - 0.5) * 300, z = -74 - R() * 60 + Math.pow(Math.abs(x) / 100, 2) * 26; back.push({ x, y: Math.max(0, this.y(clamp(x, -80, 80), Math.max(-80, z))) - 1, z, s: 4 + R() * 2.4, r: R() * 6 }); } this.g.add(plant(broadleaf(78, { h: 8, r: 3, c1: '#2a5034', c2: '#7f9e4a' }), back, false));
  }
  private shoreline() {
    const b = new THREE.Group(); b.add(rowboat(this.mat)); b.position.set(BOAT[0], this.y(...BOAT) + 0.62, BOAT[1]); b.rotation.set(0.05, 0.5, 0.12); this.g.add(b); this.w.box(BOAT[0], BOAT[1], 2.1, 5, -1, 1.1, 0.5, {}); this.lamp(BOAT[0] + 1.2, 2, BOAT[1] + 2.2, { r: 8, i: 1.2 });
    this.kit(500, (k) => { for (const s of this.scatter(501, 60, [-40, -30, 40, 13], 2.2, (x, z) => (Math.abs(x - this.path(z)) > 2.6 && Math.hypot(x - BOAT[0], z - BOAT[1]) > 5 && GIANTS.every(([a, c, r]) => Math.hypot(x - a, z - c) > r * 1.6) ? 1 : 0))) { const r = 0.22 + k.R() ** 2.6 * 1.3; k.rock(r, '#8c958a', { x: s.x, y: s.y + r * 0.2, z: s.z, c2: '#5f6a5c', det: r > 0.7 ? 3 : 2 }); if (r > 0.55) this.w.cyl(s.x, s.z, r * 0.85, s.y - 1, s.y + r * 0.85); } for (let i = 0; i < 26; i++) { const g = GIANTS[i % 6], a = k.R() * 6.28, d = g[2] * 1.35 + k.R() * 1.6, x = g[0] + Math.cos(a) * d, z = g[1] + Math.sin(a) * d; k.at(x, this.y(x, z), z, 0, () => mushroom(k, 0.7 + k.R() * 0.9, ['#c9583c', '#e8b45c', '#7f9fd0', '#d8a0c4'][i % 4])); }
      for (const [x, z] of LAMPS) k.at(x, this.y(x, z), z, 0.4, () => oldLamp(k)); k.at(FAR.x, this.y(FAR.x, FAR.z), FAR.z, 0, () => oldLamp(k)); });
    for (const [x, z] of LAMPS) this.w.cyl(x, z, 0.4, -2, 6); const y = this.y(FAR.x, FAR.z) + 3.45; this.farGlow = this.prop(511, FAR.x, y, FAR.z, (k) => k.ball(0.26, '#ffe2a0', { sy: 1.4, glow: 1 })); this.farLamp = this.lamp(FAR.x, y, FAR.z, { r: 18, i: 2.6, col: '#ffc46a' }); this.far(this.G.flag('landed_end') ? 0 : 1);
  }
  private far(k: number) { this.farGlow.visible = k > 0.04; this.farGlow.scale.setScalar(0.4 + 0.6 * k); this.farLamp.i = 2.6 * k; this.farLamp.on = k > 0.02; }
  private watchers() { this.eyes = new Watchers(this, [[-15.5, -26, 1.0, 0.13], [16.4, -27, 2.4, 0.17], [-7, -40, 4.6, 0.2], [11, -44, 1.2, 0.13], [-26, -24, 3.0, 0.16], [27.6, -30, 0.8, 0.12], [-1, -50, 9, 0.3]]); }
  private things() {
    const G = this.G; this.use({ id: 'boat', pos: V(BOAT[0], 1.2, BOAT[1]), r: 3.4, label: 'Push off', run: async () => { if (!G.flag('landed_end')) { await G.say('unicorn', 'We\'ve only just got here! Let\'s have a look round first.', { e: 'worried' }); return; } G.set('see_row'); const b = G.save.times.row, c = await G.choose('fox', 'Where to?', ['Back to Lower Boat', b ? `Row it for time (best ${fmt(b)})` : 'Row it again, against the clock', 'Stay here a bit.'], { e: 'happy' }); if (c < 2) setTimeout(() => void G.go(c ? 'crossing' : 'lake', c ? 'race' : 'town'), 0); } });
    this.kit(520, (k) => k.at(-5.4, this.y(-5.4, 0.4), 0.4, 0.5, () => { k.box(0.14, 1.7, 0.14, '#7c5639', { y: 0.85, grain: 1 }); k.box(1.6, 0.46, 0.08, '#a87c50', { y: 1.5, z: 0.1, rz: 0.05, grain: 0 }); k.box(1.3, 0.36, 0.08, '#a87c50', { y: 1.0, z: 0.1, rz: -0.07, grain: 0 }); k.box(1.0, 0.3, 0.08, '#a87c50', { y: 0.6, z: 0.1, rz: 0.1, grain: 0 }); })); this.use({ id: 'sign', pos: this.v(-5.4, 0.4, 1), r: 2.2, label: 'Read the signs', run: async () => { await G.say('sign', 'WHISPERING FOREST. Back entrance.'); await G.say('sign', '(In small cross letters:) No singing. No bells. No breathing through your mouth. Signed, a Skunk.'); await G.say('sign', '(Smaller, and crosser:) I MEAN it.'); await G.say('cat', 'I think I\'m going to get on with this person.', { e: 'happy' }); } });
    const c = V(FIRST[0] + 0.6, this.y(FIRST[0], FIRST[1]) + 6.6, FIRST[1] + FIRST[2] + 0.3); this.kit(521, (k) => k.at(FIRST[0] + 0.3, c.y, FIRST[1] + FIRST[2] * 0.93, 0.08, () => { k.box(1.5, 1.1, 0.12, '#d8b98a', { jit: 0.06 }); for (let i = 0; i < 5; i++) k.box(1.1 - (i % 2) * 0.25, 0.04, 0.04, '#5b3f2c', { y: 0.36 - i * 0.16, z: 0.08, flat: true }); for (const s of [-1, 1]) k.ball(0.14, '#5b3f2c', { x: s * 0.14, y: -0.42, z: 0.06, sy: 0.7, sz: 0.15, rz: s * -0.4 }); })); this.use({ id: 'carving', pos: c, r: 2.2, label: 'Read the carving', who: 'cat', ask: 'Somebody has carved something, a long way up', up: 2.4, run: async () => { for (const l of LORE.legends.whisper.long!) await G.say('book', l); G.learn('legends', 'whisper'); G.learn('mysteries', 'sorry'); await G.say('cat', 'She was HERE. She stood on something and wrote it. She must have been enormous.', { e: 'surprised' }); await G.say('fox', '"She would only come." Well. She sort of has.', { e: 'sad' }); } });
    this.zones.push({ x: 0, z: -25, r: 7, fn: () => { if (!G.flag('landed_end')) void this.whispers(); } });
  }
  objective() { const G = this.G; return G.flag('landed_end') ? null : { t: 'The Far Shore', d: 'Follow the old lamps into the trees', at: V(0, this.y(0, -24), -24) }; }
  enter(spawn: string) {
    const G = this.G; G.learn('places', 'landing', true); if (!G.flag('landed')) { G.set('landed'); void G.wait(1.2).then(() => { G.hud.title('Out the other side', 'The Far Shore'); void G.chat('unicorn', 'We did it. We crossed a LAKE.', 'cat', 'I\'d like it noted that I was dry for almost none of that.'); }); } else if (spawn === 'again') { const t = (G.flag('row_last') ?? 0) / 10; void G.wait(1.1).then(() => G.chat('fairy', t < ROW_PAR ? `${fmt(t)}! There's a heron over there and it looks FURIOUS!` : `${fmt(t)}! The heron does it in ${fmt(ROW_PAR)}. But the heron's got no FRIENDS.`, 'unicorn', 'Pull just as the oars lift. It goes so much further.')); }
    G.banterPool.push(() => G.chat('fairy', 'That mushroom said something.', 'fox', 'What did it say?', 'fairy', 'It said "shh".'), () => G.chat('cat', 'We\'re being watched.', 'unicorn', 'By who?', 'cat', 'I make it seven. One\'s quite high up.'));
  }
  /** One light, a long way in. */
  private async whispers() {
    const G = this.G, K = { shot: 'keep' as const }; await G.until(() => !G.talking && !G.cine); if (G.flag('landed_end')) return; G.set('landed_end'); const at: Record<HeroId, [number, number]> = { fox: [0.6, -25.6], cat: [-0.8, -24.8], fairy: [1.9, -24.6], unicorn: [0.2, -22.4] }; for (const h of HEROES) { const q = G.heroes[h]; q.visible = true; q.place(at[h][0], this.y(...at[h]), at[h][1], Math.PI); q.goal = null; q.lock = true; } const gy = this.y(0, -25); G.audio.music('', 2);
    await G.cinema(async () => {
      const us = () => G.shotCam(V(2.8, gy + 1.5, -30), V(0.3, gy + 0.9, -24.4), 44); await G.dolly([[V(1.4, gy + 2.4, -16), V(0.4, gy + 2, -30), 48], [V(0.4, gy + 1.7, -19), V(1.4, gy + 4, -36), 46]], 4.6); await G.say('fox', 'Listen.', { ...K }); await G.wait(0.8); await G.dolly([[V(0, gy + 1.4, -21), V(-1, gy + 14, -40), 52], [V(0, gy + 1.8, -23), V(0.6, gy + 24, -42), 56]], 4.2); await G.say('trees', '...is that them?', { ...K }); await G.say('trees', '...they\'re smaller than I thought.', { ...K }); await G.say('trees', '...shh. They\'ll hear.', { ...K }); us(); await G.say('cat', 'We CAN hear you.', { ...K, e: 'neutral' }); await G.wait(0.9); await G.say('trees', '...oh.', { ...K });
      await G.say('fairy', 'LOOK! There\'s a lamp! There\'s one LIT!', { ...K, e: 'happy' }); G.audio.chime(784, 0.1, 0, 3); await G.dolly([[V(0.8, gy + 1.8, -22), V(FAR.x, gy + 3, FAR.z), 40], [V(1.4, gy + 2.2, -27), V(FAR.x, gy + 3.4, FAR.z), 24]], 4.4); await G.say('unicorn', 'Then somebody must still be looking after—', { ...K, e: 'happy' }); this.flick = 1; await G.wait(1.3); this.flick = 0; G.audio.sfx('sniff'); await G.tween(0.9, (k) => this.far(1 - k)); this.far(0); await G.wait(1.5); us(); await G.say('unicorn', '...Did the wind do that?', { ...K, e: 'worried' }); await G.say('fox', 'There isn\'t any wind.', { ...K, e: 'worried' }); await G.wait(0.6); await G.say('cat', 'They did it ever so gently.', { ...K, e: 'worried' }); await G.wait(0.7); G.audio.sfx('thud', 0.5); await G.say('skunk', 'Do you MIND? SOME of us are nocturnal!', { ...K }); await G.say('fairy', 'SORRY!', { ...K, e: 'surprised' });
      await G.dolly([[V(4, gy + 6, -12), V(0, gy + 4, -34), 50], [V(9, 22, 26), V(0, 15, -30), 56]], 7);
    }); for (const h of HEROES) { G.heroes[h].lock = false; G.heroes[h].anim.state = 'idle'; } G.learn('mysteries', 'sorry'); G.placeParty(0.4, -20, Math.PI); G.persist(); G.audio.music('shore'); await G.ending();
  }
  update(dt: number) { const t = this.t; if (this.flick) this.far(0.35 + 0.65 * Math.abs(Math.sin(t * 13) * Math.sin(t * 5.3))); this.eyes.update(dt, t, this.G.hero.pos); }
}
