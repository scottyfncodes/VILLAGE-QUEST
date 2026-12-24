/** Everything worth remembering between sessions. */
export type HeroId = 'fox' | 'fairy' | 'unicorn' | 'cat';
export const HEROES: HeroId[] = ['fox', 'fairy', 'unicorn', 'cat'];
export interface Save { v: 1; hero: HeroId; names: Record<HeroId, string>; region: string; spawn: string; flags: Record<string, number>; motes: string[]; pages: Record<string, string[]>; wear: Partial<Record<HeroId, string>>; times: Record<string, number>; played: number; when: number }
export const DEFAULT_NAMES: Record<HeroId, string> = { fox: 'Sorrel', fairy: 'Thimble', unicorn: 'Marigold', cat: 'Pocket' };
const KEY = 'village-quest.save.v1', OPT = 'village-quest.options.v1';
export const fresh = (): Save => ({ v: 1, hero: 'fox', names: { ...DEFAULT_NAMES }, region: 'village', spawn: 'start', flags: {}, motes: [], pages: {}, wear: {}, times: {}, played: 0, when: 0 });
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const mem = new Map<string, string>(); const memStore: Store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v), removeItem: (k) => void mem.delete(k) };
function store(): Store { try { const s = globalThis.localStorage; s.setItem('vq.t', '1'); s.removeItem('vq.t'); return s; } catch { return memStore; } }
/** Accepts anything; returns a complete, sane save or null. Old or damaged saves never crash the game. */
export function parseSave(raw: string | null): Save | null {
  if (!raw) return null; try { const o = JSON.parse(raw); if (!o || typeof o !== 'object' || o.v !== 1) return null; const f = fresh(); const s: Save = { ...f, ...o }; if (!HEROES.includes(s.hero)) s.hero = 'fox'; s.names = { ...DEFAULT_NAMES }; for (const h of HEROES) { const n = o.names?.[h]; if (typeof n === 'string' && n.trim()) s.names[h] = cleanName(n, DEFAULT_NAMES[h]); } for (const k of ['flags', 'pages', 'wear', 'times'] as const) if (typeof s[k] !== 'object' || !s[k] || Array.isArray(s[k])) (s as any)[k] = {}; if (!Array.isArray(s.motes)) s.motes = []; if (typeof s.region !== 'string') s.region = 'village'; if (typeof s.spawn !== 'string') s.spawn = 'start'; if (typeof s.played !== 'number') s.played = 0; return s; } catch { return null; }
}
export function cleanName(n: string, fallback: string) { const t = n.replace(/[<>&"]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14); return t || fallback; }
export const loadSave = () => parseSave(store().getItem(KEY));
export function writeSave(s: Save) { s.when = Date.now(); try { store().setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } }
export const clearSave = () => store().removeItem(KEY);
export interface Options { music: number; sfx: number; quality: 'auto' | 'low' | 'medium' | 'high'; sens: number; invert: boolean; motion: boolean; text: number }
export function loadOptions(): Options { const d: Options = { music: 0.7, sfx: 0.8, quality: 'auto', sens: 1, invert: false, motion: !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches, text: 1 }; try { return { ...d, ...JSON.parse(store().getItem(OPT) ?? '{}') }; } catch { return d; } }
export const saveOptions = (o: Options) => { try { store().setItem(OPT, JSON.stringify(o)); } catch { /* private mode */ } };
