/** The first time you are somebody, a small card says what they can do. You learn it by doing it, right there, and it goes away. */
import type { Game } from './game';
import type { Hero } from './hero';
import type { HeroId } from './state';

/** `on` is the thing to press; `doing` is true while they are doing it, and it counts after `for` seconds. Steps to `know` are for later, and nobody waits for them. */
export interface Step { on: 'act' | 'jump' | 'stick'; t: string; doing: (h: Hero) => boolean; for?: number; know?: boolean }
const moving = (h: Hero) => Math.hypot(h.b.vx, h.b.vz) > 0.6;
export const LESSONS: Record<HeroId, { dry: Step[]; wet: Step[] }> = {
  fox: { dry: [{ on: 'act', t: 'Tap to sneak and sniff. Hidden smells start to glow', doing: (h) => h.sneaking }, { on: 'stick', t: 'Creep about. Nobody hears you, and sleepers stay asleep', doing: (h) => h.sneaking && moving(h), for: 1 }],
    wet: [{ on: 'act', t: 'Tap to sniff. Trails glow in the water', doing: (h) => h.sneaking }] },
  fairy: { dry: [{ on: 'jump', t: 'Hold to fly, or tap to flutter. Let go to float down', doing: (h) => h.flying && !h.b.grounded, for: 0.7 }, { on: 'act', t: 'Tap to glow. It wakes lamps and old magic', doing: (h) => h.lightT > 0 }],
    wet: [{ on: 'act', t: 'Tap to glow. It lights the dark and wakes sleeping lanterns', doing: (h) => h.lightT > 0 }] },
  unicorn: { dry: [{ on: 'act', t: 'Tap to charge. Your horn smashes whatever is in the way', doing: (h) => h.chargeT > 0 }, { on: 'act', t: 'Beside somebody hurt, the same tap mends them', doing: (h) => h.busy > 0, know: true }],
    wet: [{ on: 'act', t: 'Tap to charge. It snaps old iron, and mends what hurts', doing: (h) => h.chargeT > 0 || h.busy > 0 }] },
  cat: { dry: [{ on: 'act', t: 'Tap to pounce. It is further than you think', doing: (h) => h.pounceT > 0 }, { on: 'stick', t: 'Run at ivy, or a scratchy wall, to climb it', doing: (h) => h.climbing, know: true }],
    wet: [{ on: 'act', t: 'Tap to dash. Small gaps are no trouble', doing: (h) => h.pounceT > 0 }] },
};

export class Lessons {
  private cur: { key: string; steps: Step[]; got: number[] } | null = null; private wait = 0; private end = 0;
  private G: Game; constructor(G: Game) { this.G = G; }
  /** Put away for good, whether or not they tried it. */
  finish = () => { if (this.cur) this.G.set(this.cur.key); this.close(); };
  private close() { this.cur = null; this.wait = this.end = 0; this.G.hud.setLesson(null); }
  update(dt: number) {
    const G = this.G, h = G.hero, wet = !!G.region?.w.swim, key = 'can_' + h.id + (wet ? '_wet' : ''), free = G.mode === 'play' && !G.talking && !G.cine && !G.racing && !G.fast && G.input.enabled;
    if (this.cur && this.cur.key !== key) this.close(); G.hud.showLesson(free && !!this.cur); if (!free) { this.wait = 0; return; }
    if (!this.cur) { if (G.flag(key)) return; const q = G.hud.quiet; this.wait = q ? this.wait + dt * q : 0; if (this.wait < 0.9) return; const steps = LESSONS[h.id][wet ? 'wet' : 'dry']; this.cur = { key, steps, got: steps.map(() => 0) }; G.hud.setLesson({ who: h.id, steps, got: steps.map(() => false) }, this.finish); G.hud.showLesson(true); G.audio.sfx('page', 0.5); return; }
    const c = this.cur, need = (s: Step) => s.for ?? 0.01, ok = () => c.steps.map((s, i) => c.got[i] >= need(s)), was = ok(); c.steps.forEach((s, i) => { if (!was[i] && s.doing(h)) c.got[i] += dt; }); const now = ok();
    if (now.some((v, i) => v && !was[i])) { G.audio.chime(now.filter(Boolean).length > 1 ? 1175 : 880, 0.07); G.hud.setLesson({ who: h.id, steps: c.steps, got: now }, this.finish); }
    if (c.steps.every((s, i) => s.know || now[i])) { this.end += dt; if (this.end > 3.2) this.finish(); }
  }
}
