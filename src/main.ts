import '@fontsource/fondamento/400.css'; import '@fontsource-variable/alegreya/wght.css'; import '@fontsource/alegreya-sans/400.css'; import '@fontsource/alegreya-sans/700.css';
import './ui/style.css';
import * as THREE from 'three';
import { LoadError } from './core/load';
import { Engine } from './core/engine';
import { Input } from './core/input';
import { Audio } from './core/audio';
import { Game } from './game/game';
import { fresh, loadOptions, loadSave, HEROES, type Options } from './game/state';
import { Screens } from './ui/screens';
import { Village } from './regions/village-story';
import { Shore } from './regions/shore';
import { Lake } from './regions/lake-story';
import { Crossing } from './regions/crossing';
import { Landing } from './regions/landing';
import { Flight } from './regions/flight';
import { Cave } from './regions/cave-story';
import { Mountains } from './regions/mountains-story';

const opt = loadOptions(); const touch = matchMedia('(pointer: coarse)').matches; const tierFor = (o: Options) => (o.quality !== 'auto' ? o.quality : touch ? 'medium' : 'high'); const canvas = document.getElementById('game') as HTMLCanvasElement; const q = new URLSearchParams(location.search);
/** Something the browser could not do. Said plainly, with a way to try again; the save is untouched. */
const sorry = (t: string) => { document.querySelector('.sorry')?.remove(); const d = document.createElement('div'); d.className = 'sorry'; d.setAttribute('role', 'alert'); const p = document.createElement('p'); p.textContent = t; const b = document.createElement('button'); b.textContent = 'Try again'; b.onclick = () => location.reload(); d.append(p, b); document.body.append(d); };
addEventListener('unhandledrejection', (x) => { if (x.reason instanceof LoadError) sorry('Part of the world didn\'t arrive. Check the connection and try again. Your game is saved.'); });
const engine = () => { try { return new Engine(canvas, q.get('q') ?? tierFor(opt)); } catch (x) { sorry('This browser can\'t draw the village. Village Quest needs WebGL 2, which recent versions of Chrome, Safari, Edge and Firefox all have.'); throw x; } };
const e = engine(); e.autoTier = opt.quality === 'auto' && !q.has('q'); canvas.addEventListener('webglcontextlost', () => { g.persist(); const k = 'vq-lost', was = Number(sessionStorage.getItem(k) ?? 0); sessionStorage.setItem(k, String(Date.now())); if (Date.now() - was > 60000) location.reload(); else sorry('The picture got lost for a moment. Your game is saved.'); }); const input = new Input(canvas); const audio = new Audio(opt); const g = new Game(e, input, audio, loadSave() ?? fresh(), opt); addEventListener('pointerdown', () => audio.unlock()); addEventListener('keydown', () => audio.unlock());
g.regionFactory = { village: (x) => new Village(x), mountains: (x) => new Mountains(x), cave: (x) => new Cave(x), flight: (x) => new Flight(x), shore: (x) => new Shore(x), lake: (x) => new Lake(x), crossing: (x) => new Crossing(x), landing: (x) => new Landing(x) }; const ui = new Screens(g, () => { e.autoTier = opt.quality === 'auto'; e.setTier(tierFor(opt)); }); (window as any).vq = g; (window as any).ui = ui; (window as any).THREE = THREE;
let last = performance.now(), manual = q.has('manual'); (window as any).frame = (dt: number, n = 1) => { for (let i = 0; i < n; i++) if (ui.tick(dt)) g.step(dt); e.render(dt); }; const loop = (t: number) => { requestAnimationFrame(loop); if (manual || document.hidden) { last = t; return; } const dt = Math.min(0.05, (t - last) / 1000); last = t; if (dt <= 0) return; if (ui.tick(dt)) g.step(dt); e.render(dt); };
(async () => { await g.init(); if (import.meta.env.DEV && q.has('r')) { g.save = fresh(); e.autoScale = false; g.save.hero = (q.get('h') as any) ?? 'fox'; if (!q.has('solo')) for (const id of HEROES) g.join(id); else g.join((q.get('h') as any) ?? 'fox'); for (const f of (q.get('f') ?? '').split(',').filter(Boolean)) g.save.flags[f] = 1; g.save.hero = (q.get('h') as any) ?? 'fox'; await g.go(q.get('r')!, q.get('s') ?? 'start', { iris: false }); g.hud.show(!q.has('nohud')); if (q.has('cam')) { const c = q.get('cam')!.split(',').map(Number); g.shotCam(new THREE.Vector3(c[0], c[1] + (g.region!.ter?.y(c[0], c[2]) ?? 0), c[2]), new THREE.Vector3(c[3], c[4] + (g.region!.ter?.y(c[3], c[5]) ?? 0), c[5]), Number(q.get('fov') ?? 50)); } if (q.has('at')) { const [x, z, y] = q.get('at')!.split(',').map(Number); g.placeParty(x, z, y ?? 0); } } else await ui.title(); requestAnimationFrame(loop); setTimeout(() => { (window as any).ready = true; }, Number(q.get('wait') ?? 1200)); })();
