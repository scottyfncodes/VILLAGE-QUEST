/** Everything that isn't the world: title, choosing a favourite, the journal, settings and the end of the chapter. */
import * as THREE from 'three';
import type { Game } from '../game/game';
import { btn, esc, h, IC } from './dom';
import { LORE, PEOPLE, QUESTS, type JCat } from '../game/lore';
import { attachWear, WEARS } from '../game/wear';
import { fmt } from '../game/race';
import { SPECS } from '../game/hero';
import { clearSave, cleanName, DEFAULT_NAMES, fresh, HEROES, loadSave, saveOptions, type HeroId, type Save } from '../game/state';
import { MOODS } from '../world/moods';

const REGIONS: Record<string, { t: string; map?: [number, number, number]; pic: string; motes: [string, number]; land: string; places: string[]; /** Only worth flying to once this has happened. */ when?: string }> = {
  village: { t: 'The Village', map: [0, 0, 108], pic: 'village', motes: ['v', 12], land: 'gate', places: ['village', 'lampgarden', 'millstream', 'windmill', 'gate'] },
  mountains: { t: 'The Forgotten Mountains', map: [0, -4, 172], pic: 'pass', motes: ['m', 12], land: 'camp', places: ['pass', 'camp', 'toll', 'minecart', 'murals', 'chimes'] },
  cave: { t: 'The Ember Cave', map: [3, 8, 66], pic: 'cave', motes: ['c', 7], land: 'hall', places: ['cave'] },
  flight: { t: 'Above the Clouds', pic: 'sky', motes: ['-', 0], land: 'race', places: ['sky'] },
  shore: { t: 'The Mermaid\'s Lake', map: [0, 5, 58], pic: 'shore', motes: ['s', 6], land: 'start', places: ['shore'] },
  lake: { t: 'Lower Boat', map: [0, -26, 104], pic: 'lowerboat', motes: ['l', 9], land: 'town', places: ['lowerboat', 'lake', 'wreck', 'coral', 'stair'] },
  crossing: { t: 'The Long Water', pic: 'crossing', motes: ['-', 0], land: 'race', places: ['crossing'] },
  landing: { t: 'The Far Shore', map: [0, 0, 52], pic: 'landing', motes: ['w', 4], land: 'start', places: ['landing'] },
  forest: { t: 'The Whispering Forest', map: [0, 0, 100], pic: 'forest', motes: ['f', 8], land: 'start', places: ['forest', 'upstairs', 'underneath', 'longgrass', 'nobodys'] },
  chase: { t: 'The Quick Way Down', pic: 'run', motes: ['-', 0], land: 'race', places: ['run'], when: 'dw_tuck' },
  deepwood: { t: 'The Deep Wood', pic: 'deepwood', motes: ['d', 8], land: 'start', places: ['deepwood', 'mortimers', 'hollow'], when: 'dw_bath' },
};
const ABOUT: Record<HeroId, string> = {
  fox: 'Quick, sly, and tired of being blamed for things. Follows glowing scents, creeps past anyone, and finds paths nobody else can see.',
  fairy: 'Lives in a thimble, argues with moths. Flies over trouble, lights up the dark, and wakes magic that has been asleep for a century.',
  unicorn: 'Gentle, worried, and extremely strong. Heals what is hurt, charges through walls, and apologises to them afterwards.',
  cat: 'Goes where they please. Climbs anything scratchy, squeezes through anything, and never admits to being stuck.',
};
const TABS = [['map', 'Map'], ['quests', 'Quests'], ['folk', 'Friends'], ['legends', 'Stories'], ['treasures', 'Keepsakes'], ['mysteries', 'Mysteries']] as const;
type Tab = (typeof TABS)[number][0];
const art = (n: string) => `background-image:url(/art/${n}.webp)`;
const LIGHTS = Object.values(REGIONS).reduce((n, r) => n + r.motes[1], 0);
/** The village got its name back. The journal keeps up. */
const title = (id: string, flags: Save['flags']) => (id === 'village' && flags.dw_end ? 'Stillhere' : REGIONS[id]?.t ?? 'The Village'), about = (id: string, flags: Save['flags']) => (id === 'village' && flags.dw_end ? 'It has a name. Everybody keeps finding reasons to say it.' : LORE.places[id].d);
const mins = (s: number) => (s < 90 ? 'just begun' : s < 5400 ? `${Math.round(s / 60)} minutes` : `${(s / 3600).toFixed(1)} hours`);

export class Screens {
  private cur: HTMLElement | null = null; private onEsc: (() => void) | null = null; private tab: Tab = 'map'; private sel: Partial<Record<Tab, string>> = {}; private stage: ((dt: number) => void) | null = null;
  constructor(private g: Game, private retier: () => void) {
    for (const id of HEROES) g.hud.portraits[id] = `/art/f-${id}.webp`; g.pause = () => this.pause(); g.openJournal = () => this.journal(); g.ending = () => this.ending(); this.apply();
    addEventListener('keydown', (e) => {
      if (!this.cur) return; if (e.code === 'Escape' && this.onEsc) { e.preventDefault(); this.onEsc(); return; } if (e.code === 'KeyJ' && this.cur.classList.contains('jr')) { this.onEsc?.(); return; }
      if (e.code === 'Tab') { const f = [...this.cur.querySelectorAll<HTMLElement>('button:not(:disabled),input')].filter((x) => x.offsetParent); if (!f.length) return; const i = f.indexOf(document.activeElement as HTMLElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
    });
  }
  /** Called every frame, paused or not. Returns false while the world should hold still. */
  tick(dt: number) {
    const g = this.g, i = g.input; if (this.stage) this.stage(dt); if (g.paused) { i.poll(0); if ((i.raw('pause') || i.raw('journal')) && this.onEsc) this.onEsc(); i.end(); return false; }
    if (!this.cur && g.mode !== 'title') { if (i.raw('pause')) { this.pause(); return false; } if (i.raw('journal') && !g.cine && !g.talking && g.mode === 'play') { this.journal(); return false; } } return true;
  }
  private open(el: HTMLElement, o: { esc?: () => void; pause?: boolean } = {}) { this.cur?.remove(); this.cur = el; this.onEsc = o.esc ?? null; this.g.input.menu = true; this.g.input.end(); this.g.paused = o.pause !== false; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); this.g.hud.root.append(el); this.g.hud.root.classList.add('menu'); const f = el.querySelector<HTMLElement>('[data-first]') ?? el.querySelector<HTMLElement>('button'); f?.focus({ preventScroll: true, focusVisible: false } as FocusOptions); }
  private close() { this.g.hud.root.classList.remove('menu'); this.cur?.remove(); this.cur = null; this.onEsc = null; this.g.input.menu = false; this.g.paused = false; }
  apply() { const o = this.g.opt; this.g.input.sens = o.sens; this.g.input.invert = o.invert; this.g.hud.root.style.setProperty('--t', String(o.text)); this.g.hud.root.classList.toggle('calm', !o.motion); this.g.e.calm = !o.motion; this.g.audio.volumes(); }

  // ---- title --------------------------------------------------------------
  /** The four of them on the green, just before anybody knows there is going to be an adventure. */
  async title() {
    const g = this.g; this.close(); g.mode = 'title'; g.attract = true; const saved = loadSave(); g.save = fresh(); g.joined = []; g.hud.show(false);
    if (g.region?.id !== 'village' || !(g.region as { virgin?: boolean }).virgin) { await g.go('village', 'start', { iris: false }); (g.region as { virgin?: boolean }).virgin = true; } this.arrange(false); g.audio.music('title');
    const el = h('div', 'scr title'); const box = h('div'); box.innerHTML = '<h1>Village<span>Quest</span></h1><p>One village. A thousand miles of silence. A fox, a fairy, a unicorn and a cat are about to find out why.</p>'; const row = h('div', 'row'); const on = saved?.flags.intro ? saved : null;
    if (on) { const b = btn('btn', 'Continue', () => void this.resume(on)); b.dataset.first = ''; row.append(b); } row.append(btn(on ? 'btn ghost' : 'btn', on ? 'New adventure' : 'Begin', () => (on ? this.sure(on) : void this.pick())), btn('btn ghost', 'Settings', () => this.settings(() => void this.title2(el)))); box.append(row);
    if (on) box.append(h('p', 'when', `${esc(title(on.region, on.flags))}, with ${esc(on.names[on.hero])}. ${mins(on.played)}.`)); el.append(box, h('div', 'credit', 'by <a href="https://haveanapp.com" target="_blank" rel="noopener">HaveAnApp</a>')); el.lastElementChild!.setAttribute('data-haveanapp', ''); this.titleEl = el; this.open(el, { pause: false });
  }
  private titleEl: HTMLElement | null = null;
  private title2(el: HTMLElement) { this.open(el, { pause: false }); }
  private sure(s: Save) { const el = h('div', 'scr veil'); const b = h('div', 'sheet', `<h2>Start again?</h2><p>${esc(s.names[s.hero])} and the others have come as far as ${esc((REGIONS[s.region]?.t ?? 'the village').replace(/^The/, 'the'))}. A new adventure will write over theirs.</p>`); const back = () => this.title2(this.titleEl!); const keep = btn('btn', 'Keep going', () => void this.resume(s)); keep.dataset.first = ''; b.append(h('div', 'row', '', [keep, btn('btn ghost', 'Start again', () => void this.pick()), btn('btn ghost', 'Back', back)])); el.append(b); this.open(el, { esc: back, pause: false }); }
  private async resume(s: Save) { this.leave(); await this.g.resume(s); }
  private leave() { this.stage = null; const g = this.g; for (const id of HEROES) { const q = g.heroes[id]; q.lock = false; q.goal = null; q.anim.emotion = 'neutral'; } g.region?.npcs.forEach((n) => (n.c.root.visible = true)); this.close(); }
  /** Pose the four for their portrait. `line` spreads them out so one can be chosen. */
  private arrange(line: boolean) {
    const g = this.g, R = g.region!; g.setMood({ ...MOODS.gold, sun: [312, 17], sunI: MOODS.gold.sunI * 0.66, cover: 0.42, stars: 0 }); const cx = line ? 0 : -0.6, cz = 13; const P: Record<HeroId, [number, number, number]> = line ? { fox: [-3.0, 0, 0], fairy: [-1.0, 0, 0], unicorn: [1.1, -0.7, 0], cat: [3.0, 0, 0] } : { fox: [1.2, 0.3, 0.2], fairy: [2.35, 0.75, -0.1], unicorn: [3.2, -0.95, -0.4], cat: [0.1, 0.9, 0.25] };
    for (const n of R.npcs) if (Math.hypot(n.x - cx, n.z - cz) < 9) n.c.root.visible = false;
    for (const id of HEROES) { const q = g.heroes[id], [x, z, a] = P[id]; q.visible = true; q.lock = true; q.goal = null; q.place(cx + x, R.y(cx + x, cz + z), cz + z, a); q.anim.state = !line && (id === 'cat' || id === 'fox') ? 'sit' : 'idle'; q.anim.emotion = 'happy'; q.sync(0); }
    let t = 0; const y = R.y(cx, cz); const tall = innerWidth < innerHeight; g.e.focus.set(cx, y, cz); this.stage = (dt) => { t += dt; const s = Math.sin(t * 0.12), e = g.e, w = innerWidth / innerHeight; if (line) { const k = this.lineX; k.x += (k.t - k.x) * Math.min(1, dt * 4); g.shotCam(new THREE.Vector3(cx + k.x * 0.55 + s * 0.12, y + 1.5, cz + (tall ? 8.6 : 7.4)), new THREE.Vector3(cx + k.x * (tall ? 0.9 : 0.45), y + (tall ? 0.15 : -0.12), cz), tall ? 34 : 42); } else g.shotCam(new THREE.Vector3(cx + 0.6 + s * 0.5, y + 1.35 + s * 0.08, cz + (tall ? 8.0 : 5.4)), new THREE.Vector3(cx + (tall ? 1.5 : 1.9 - Math.min(2.5, w * 1.2)), y + (tall ? 0.3 : 1.5), cz), tall ? 36 : 46); e.focus.set(cx, y, cz); }; this.stage(0);
  }
  private lineX = { x: 0, t: 0 };

  // ---- choosing -----------------------------------------------------------
  private async pick() {
    const g = this.g; g.audio.sfx('page'); g.audio.music('title'); this.arrange(true); const names = { ...DEFAULT_NAMES }; let who: HeroId = 'fox'; const el = h('div', 'scr pick'), card = h('div', 'card'), hs = h('div', 'hs'), bs = {} as Record<HeroId, HTMLButtonElement>; const inp = h('input'); inp.maxLength = 14; inp.setAttribute('aria-label', 'Name'); inp.autocomplete = 'off'; inp.spellcheck = false; const about = h('p'), go = btn('btn', '', () => { inp.blur(); void start(); }); go.dataset.first = '';
    const X: Record<HeroId, number> = { fox: -3, fairy: -1, unicorn: 1.1, cat: 3 }; const show = (id: HeroId, quiet = false) => { who = id; for (const k of HEROES) { bs[k].classList.toggle('on', k === id); bs[k].setAttribute('aria-pressed', String(k === id)); } inp.value = names[id]; about.textContent = ABOUT[id]; go.textContent = `Set out as ${names[id]}`; this.lineX.t = X[id]; const q = g.heroes[id]; q.anim.play(id === 'cat' ? 'pounce' : id === 'unicorn' ? 'rear' : id === 'fairy' ? 'cast' : 'hop'); if (!quiet) { g.audio.sfx('use'); g.audio.voice(id, 4); g.sparks.emit(q.b.x, q.b.y + 0.6, q.b.z, { n: 22, col: SPECS[id].col, spd: 1.8, size: 0.13 }); } };
    for (const id of HEROES) { const b = btn('hb', '', () => show(id), `Choose the ${id}`); b.style.cssText = art('f-' + id) + `;--c:${SPECS[id].col}`; bs[id] = b; hs.append(b); }
    inp.addEventListener('input', () => { names[who] = cleanName(inp.value, DEFAULT_NAMES[who]); go.textContent = `Set out as ${names[who]}`; }); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') inp.blur(); }); inp.addEventListener('blur', () => (inp.value = names[who]));
    const start = async () => { const s = fresh(); s.hero = who; s.names = names; g.audio.sfx('win'); const R = g.region as { virgin?: boolean }; R.virgin = false; clearSave(); this.leave(); await g.resume(s); };
    card.append(inp, about, h('div', 'row mid', '', [go, btn('btn ghost', 'Back', () => void this.title())])); el.append(h('div', '', '<h2>Who is your favourite?</h2><p class="sub">All four travel together, and you can swap whenever you like. Tap a name to change it.</p>'), hs, card); this.open(el, { esc: () => void this.title(), pause: false }); show('fox', true);
  }

  // ---- pause and settings -------------------------------------------------
  private pause() {
    const g = this.g; if (g.mode === 'title' || this.cur) return; g.audio.sfx('page'); const el = h('div', 'scr veil'), b = h('div', 'sheet', '<h2>A short rest</h2>'); const t = g.input.touch; const go = btn('btn', 'Back to the adventure', () => this.close()); go.dataset.first = '';
    b.append(h('div', 'row', '', [go, !g.cine && !g.talking && g.mode === 'play' ? btn('btn ghost', 'Journal', () => this.journal()) : null, btn('btn ghost', 'Settings', () => this.settings(() => { this.cur?.remove(); this.cur = null; this.pause(); })), btn('btn ghost', 'Save and leave', () => { g.persist(); location.reload(); })]));
    const rows = g.mode === 'flight' ? (t ? [['Left thumb', 'steer'], ['Jump button', 'beat her wings'], ['Ability button', 'breathe fire']] : [['WASD or arrows', 'steer'], ['Space', 'beat her wings'], ['F', 'breathe fire']]) : t ? [['Left thumb', 'walk and run'], ['Right thumb', 'look around'], ['Big button', 'your hero\'s ability'], ['Arrow button', 'jump. Hold it to fly, if you are a fairy'], ['Portraits', 'swap hero']] : [['WASD', 'walk and run'], ['Mouse drag', 'look around'], ['Space', 'jump. Hold it to fly, if you are a fairy'], ['F', 'your hero\'s ability'], ['E', 'talk, take, use'], ['1 2 3 4 or Q', 'swap hero'], ['J', 'journal']];
    b.append(h('div', 'help', rows.map(([a, c]) => `<b>${a}</b><span>${c}</span>`).join(''))); el.append(b); this.open(el, { esc: () => this.close() });
  }
  private settings(back: () => void) {
    const g = this.g, o = g.opt, el = h('div', 'scr veil'), b = h('div', 'sheet', '<h2>Settings</h2>'); const save = () => { saveOptions(o); this.apply(); };
    const range = (t: string, k: 'music' | 'sfx' | 'sens', lo: number, hi: number) => { const i = h('input'); Object.assign(i, { type: 'range', min: String(lo), max: String(hi), step: '0.05' }); i.value = String(o[k]); i.addEventListener('input', () => { o[k] = Number(i.value); save(); }); i.addEventListener('change', () => g.audio.sfx('use')); b.append(h('label', '', t, [i])); };
    const seg = <T>(t: string, opts: [string, T][], get: () => T, set: (v: T) => void) => { const s = h('div', 'seg'); s.setAttribute('role', 'group'); s.setAttribute('aria-label', t); const bs = opts.map(([n, v]) => btn(get() === v ? 'on' : '', n, () => { set(v); save(); bs.forEach((q, i) => { const on = opts[i][1] === v; q.classList.toggle('on', on); q.setAttribute('aria-pressed', String(on)); }); g.audio.sfx('use'); })); s.append(...bs); b.append(h('label', '', t, [s])); };
    range('Music', 'music', 0, 1); range('Sounds', 'sfx', 0, 1); range('Look speed', 'sens', 0.4, 2); seg('Look up and down', [['Normal', false], ['Flipped', true]], () => o.invert, (v) => (o.invert = v)); seg('Text size', [['A', 1], ['<span style="font-size:1.2em">A</span>', 1.15], ['<span style="font-size:1.4em">A</span>', 1.3]], () => o.text, (v) => (o.text = v)); seg('Screen shake', [['On', true], ['Off', false]], () => o.motion, (v) => (o.motion = v)); seg('Picture', [['Auto', 'auto'], ['Fast', 'low'], ['Nice', 'medium'], ['Best', 'high']] as [string, typeof o.quality][], () => o.quality, (v) => { o.quality = v; this.retier(); });
    b.append(h('p', 'dim small', 'Picture changes show fully in the next place you visit.')); const done = btn('btn', 'Done', back); done.dataset.first = ''; b.append(h('div', 'row', '', [done])); el.append(b); this.open(el, { esc: back, pause: this.g.mode !== 'title' });
  }

  // ---- the Adventure Journal ----------------------------------------------
  journal(tab: Tab = this.tab) {
    const g = this.g; if (g.mode === 'title') return; if (!g.flag('opened_journal')) g.set('opened_journal'); g.hud.jr.classList.remove('new'); const el = h('div', 'scr veil jr'), bk = h('div', 'book'), L = h('div', 'pg'), R = h('div', 'pg r'), tabs = h('div', 'tabs'); el.setAttribute('aria-label', 'Adventure Journal'); L.tabIndex = R.tabIndex = -1;
    const draw = (t: Tab, snd = true) => { this.tab = t; if (snd) g.audio.sfx('page'); [...tabs.children].forEach((c, i) => { c.classList.toggle('on', TABS[i][0] === t); c.setAttribute('aria-pressed', String(TABS[i][0] === t)); }); L.innerHTML = R.innerHTML = ''; L.scrollTop = R.scrollTop = 0; this[t](L, R); };
    for (const [k, n] of TABS) tabs.append(btn('', n, () => draw(k))); bk.append(tabs, btn('rbtn x', IC.x, () => { g.audio.sfx('page'); this.close(); }, 'Close the journal'), L, R); el.append(bk); draw(tab); this.open(el, { esc: () => this.close() }); (tabs.querySelector('.on') as HTMLElement | null)?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }
  private map(L: HTMLElement, R: HTMLElement) {
    const g = this.g, id = g.region!.id, r = REGIONS[id]; const seen = r.places.filter((p) => g.knows('places', p)); L.append(h('h3', '', title(id, g.save.flags))); if (r.map) { const [cx, cz, hf] = r.map, m = h('div', 'mapw', `<img class="map" src="/art/m-${id}.webp" alt="Map of ${esc(r.t)}">`); const at = (x: number, z: number) => `left:${Math.min(95, Math.max(5, 50 + ((x - cx) / hf) * 50)).toFixed(1)}%;top:${Math.min(95, Math.max(4, 50 + ((z - cz) / hf) * 50)).toFixed(1)}%`; const ob = g.region!.objective()?.at; const under = (k: { x: number; z: number }, p?: { x: number; z: number } | null) => !!p && Math.hypot(k.x - p.x, k.z - p.z) < hf * 0.12; for (const k of g.region!.mapMarks) { if (k.when && !k.when()) continue; const e = h('span', 'mk' + (under(k, ob) || under(k, g.hero.b) ? ' low' : ''), esc(k.t)); e.style.cssText = at(k.x, k.z); m.append(e); } if (ob) { const e = h('span', 'ob'); e.style.cssText = at(ob.x, ob.z); m.append(e); } const me = h('span', 'me'); me.style.cssText = at(g.hero.b.x, g.hero.b.z) + ';' + art('f-' + g.save.hero) + `;--c:${SPECS[g.save.hero].col}`; m.append(me); L.append(m); } else L.append(h('div', 'big', '')), ((L.lastElementChild as HTMLElement).style.cssText = art('p-' + r.pic));
    const n = (q: string) => g.save.motes.filter((x) => x.startsWith(q)).length; L.append(h('p', 'dim', r.motes[1] ? `${n(r.motes[0])} of ${r.motes[1]} lost lights found here.` : '')); if (id === 'deepwood') L.append(h('p', 'dim', 'There is no map of the Deep Wood. It would not hold still.')); const stuck = id === 'deepwood' && !g.flag('dw_bath') || id === 'chase';
    R.append(h('h3', '', 'The road so far')); if (g.flag('flown')) R.append(h('p', 'dim', stuck ? 'Cinder cannot see you down here. It is all trees.' : 'Cinder knows the way to all of these, and is not doing anything this evening.')); let any = false;
    for (const [k, q] of Object.entries(REGIONS)) { const pl = q.places.filter((p) => g.knows('places', p)); if (!pl.length && k !== id) continue; any = true; const c = h('div', 'stop', `<i style="${art('p-' + q.pic)}"></i><div><b>${esc(title(k, g.save.flags))}</b><span>${esc(about(pl[0] ?? q.places[0], g.save.flags))}</span></div>`); if (g.flag('flown') && !stuck && k !== id && (!q.when || g.flag(q.when)) && g.mode === 'play') c.lastElementChild!.append(btn('pill', k === 'flight' ? 'Fly the sky course' : k === 'lake' ? 'Dive in here' : k === 'crossing' ? 'Row it against the clock' : k === 'chase' ? 'Let Mister Tuck chase you' : 'Fly here', () => { this.close(); void g.go(k, q.land); })); R.append(c); for (const p of pl.slice(1)) { const e = LORE.places[p]; R.append(h('div', 'stop sm', `<i style="${art('p-' + p)}"></i><div><b>${esc(e.t)}</b><span>${esc(e.d)}</span></div>`)); } } void any; void seen;
  }
  private quests(L: HTMLElement, R: HTMLElement) {
    const g = this.g, act = QUESTS.filter((q) => g.flag(q.from) && !g.flag(q.done)), done = QUESTS.filter((q) => g.flag(q.done)); const li = (q: (typeof QUESTS)[number], d = false) => `<li class="${d ? 'dn' : ''}"><b>${esc(q.t)}</b>${esc(q.d)}${q.tip && !d ? ` <em>${esc(q.tip)}</em>` : ''}</li>`; const main = act.filter((q) => !q.opt), opt = act.filter((q) => q.opt);
    L.append(h('h3', '', 'To do'), h('ul', 'ql', main.map((q) => li(q)).join('') || `<li class="dn">${g.flag('dw_end') ? 'Nothing at all. It is nearly bedtime. Somebody has left you some soup.' : 'Nothing urgent. How suspicious.'}</li>`)); if (opt.length) L.append(h('h4', '', 'If you have a moment'), h('ul', 'ql', opt.map((q) => li(q)).join('')));
    R.append(h('h3', '', 'Done')); R.append(done.length ? h('ul', 'ql', done.map((q) => li(q, true)).join('')) : h('p', 'dim', 'Not yet. Give it an hour.')); const T = g.save.times, rec = [['dash', 'The Dandelion Dash'], ['cart', 'The Rattlebone Line'], ['flight', 'Cinder\'s sky course'], ['swim', 'Round Lower Boat'], ['row', 'The Long Water'], ['relay', 'The Woodland Relay'], ['chase', 'Away from Mister Tuck']].filter(([k]) => T[k]); if (rec.length) R.append(h('h4', '', 'Best times'), h('div', 'recs', rec.map(([k, n]) => `<span>${n}</span><b>${fmt(T[k])}</b>`).join('')));
  }
  /** A page of cards on the left, whichever one you tapped on the right. */
  private cards(L: HTMLElement, R: HTMLElement, cat: JCat & Tab, title: string, pic: (id: string) => string, empty: string, detail: (id: string, box: HTMLElement) => void) {
    const g = this.g, all = Object.keys(LORE[cat]), have = all.filter((k) => g.knows(cat, k)); L.append(h('h3', '', title), h('p', 'dim', `${have.length} of ${all.length}`)); const gr = h('div', 'grid'); L.append(gr); const show = (id: string) => { this.sel[cat] = id; gr.querySelectorAll('.cd').forEach((c) => c.classList.toggle('on', (c as HTMLElement).dataset.id === id)); R.innerHTML = ''; R.scrollTop = 0; detail(id, R); };
    for (const k of have) { const b = btn('cd', `<i style="${pic(k)}"></i>${esc(LORE[cat][k].t)}`, () => { g.audio.sfx('page', 0.6); show(k); }); b.dataset.id = k; gr.append(b); } for (let i = have.length; i < all.length; i++) gr.append(h('div', 'cd un', '<i>?</i>')); if (!have.length) { R.append(h('p', 'dim', empty)); return; } show(have.includes(this.sel[cat] ?? '') ? this.sel[cat]! : have[have.length - 1]);
  }
  private folk(L: HTMLElement, R: HTMLElement) {
    const g = this.g; L.append(h('h3', '', 'The expedition')); const gr = h('div', 'grid four'); for (const id of HEROES) if (g.joined.includes(id)) gr.append(btn('cd hero', `<i style="${art('f-' + id)}"></i>${esc(g.name(id))}`, () => { g.audio.sfx('page', 0.6); R.innerHTML = `<div class="face" style="${art('f-' + id)}"></div><h3>${esc(g.name(id))}</h3><p>${esc(ABOUT[id])}</p><p class="dim"><b>${SPECS[id].ability}.</b> ${SPECS[id].hint}.</p>`; })); L.append(gr);
    this.cards(L, R, 'folk', 'Friends', (k) => art('f-' + LORE.folk[k].model), 'Nobody yet. Try saying hello to someone.', (k, b) => { const e = LORE.folk[k]; b.innerHTML = `<div class="face" style="${art('f-' + e.model)}"></div><h3>${esc(e.t)}</h3><p>${esc(e.d)}</p>`; });
  }
  private legends(L: HTMLElement, R: HTMLElement) {
    const g = this.g, all = Object.keys(LORE.legends), have = all.filter((k) => g.knows('legends', k)); L.append(h('h3', '', 'Stories'), h('p', 'dim', `${have.length} of ${all.length}. Books, carvings, and one set of rules.`)); const ul = h('div', 'spines'); L.append(ul); const show = (k: string) => { this.sel.legends = k; const e = LORE.legends[k]; ul.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.id === k)); R.innerHTML = `<h3>${esc(e.t)}</h3><p class="dim">${esc(e.d)}</p><div class="tale">${(e.long ?? []).map((p) => `<p>${esc(p)}</p>`).join('')}</div>`; R.scrollTop = 0; };
    const C = ['#8a3b46', '#3f6a7a', '#5b7a3c', '#8a6428', '#6a4a86', '#a8562c', '#2f6d5e', '#74344f']; have.forEach((k) => { const b = btn('', esc(LORE.legends[k].t), () => { g.audio.sfx('page', 0.6); show(k); }); b.dataset.id = k; b.style.setProperty('--c', C[all.indexOf(k) % C.length]); ul.append(b); }); if (!have.length) { R.append(h('p', 'dim', 'Nothing yet. The library is by the bridge, and Hollis is always open.')); return; } show(have.includes(this.sel.legends ?? '') ? this.sel.legends! : have[have.length - 1]);
  }
  private treasures(L: HTMLElement, R: HTMLElement) {
    const g = this.g; this.cards(L, R, 'treasures', 'Keepsakes', (k) => art('t-' + k), 'Nothing yet. People tend to give you things if you help them, or if they are goblins.', (k, b) => {
      const e = LORE.treasures[k], w = WEARS.find((x) => x.id === k); b.innerHTML = `<div class="face sq" style="${art('t-' + k)}"></div><h3>${esc(e.t)}</h3><p>${esc(e.d)}</p>`; if (!w) return; b.append(h('h4', '', 'Who would like to wear it?')); const row = h('div', 'who4'); const draw = () => { row.innerHTML = ''; for (const id of HEROES) if (g.joined.includes(id)) { const on = g.save.wear[id] === k; const p = btn('pill' + (on ? ' on' : ''), esc(g.name(id)), () => { if (on) delete g.save.wear[id]; else { for (const o of HEROES) if (g.save.wear[o] === k) { delete g.save.wear[o]; attachWear(g.heroes[o]); } g.save.wear[id] = k; } attachWear(g.heroes[id], g.save.wear[id]); g.audio.sfx('mote', 0.7); g.persist(); draw(); }); p.setAttribute('aria-pressed', String(on)); row.append(p); } }; draw(); b.append(row);
    });
  }
  private mysteries(L: HTMLElement, R: HTMLElement) {
    const g = this.g, have = Object.keys(LORE.mysteries).filter((k) => g.knows('mysteries', k)); L.append(h('h3', '', g.flag('dw_end') ? 'Things we didn\'t know' : 'Things we don\'t know yet')); if (!have.length) { L.append(h('p', 'dim', 'A blank page. It won\'t stay that way.')); return; } const li = (k: string) => h('div', 'mys', `<h4>${esc(LORE.mysteries[k].t)}</h4><p>${esc(g.fill(LORE.mysteries[k].d))}</p>${LORE.mysteries[k].was && g.flag(LORE.mysteries[k].was![0]) ? `<p class="was">${esc(LORE.mysteries[k].was![1])}</p>` : ''}`); have.forEach((k, i) => (i < Math.ceil(have.length / 2) ? L : R).append(li(k))); if (have.length > 3) R.append(h('p', 'scrawl', g.flag('dw_end') ? 'There is one bowl left to see about.' : g.flag('dw_lit') ? 'It was only ever tired.' : g.flag('dw_in') ? 'Keep to the tune.' : g.flag('landed') ? 'The trees said, "Is that them?"' : g.flag('lk_lamp') ? 'Somebody may be on their way.' : g.flag('end_slice') ? 'Long, short. "Yes."' : 'It all points north.'));
  }

  // ---- the end of the beginning -------------------------------------------
  private ending() {
    const g = this.g, s = g.save; return new Promise<void>((res) => { const q = QUESTS.filter((x) => g.flag(x.done)).length; const el = h('div', 'scr endc'), b = h('div', '', `<h2>Good night</h2><p>One village, with its name back. Thirty-one lamps, lit till bedtime. And a long way past the edge of the map, one bowl, kept filled, for whoever is late.</p><div class="tally"><span><b>${Math.max(1, Math.round(s.played / 60))}</b>minutes on the road</span><span><b>${q} of ${QUESTS.length}</b>quests done</span><span><b>${s.motes.length} of ${LIGHTS}</b>lost lights found</span><span><b>${(s.pages.folk ?? []).length}</b>friends made</span></div>`); const f = btn('btn', 'Keep exploring', () => { this.close(); g.hud.note('The road is yours', 'Open the map to fly anywhere you\'ve been. Everybody is still up', false); res(); }); f.dataset.first = ''; b.append(h('div', 'row mid', '', [f, btn('btn ghost', 'Save and leave', () => { g.persist(); location.reload(); })])); el.append(b); this.open(el, { pause: false }); void PEOPLE; });
  }
}
