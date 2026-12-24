/** Reads a line the way an actor would: where the syllables fall, what shape the lips make for each one, which words
 *  get leaned on, and where to breathe. The mouth, the hands and the voice all follow the same reading. */
export interface Syllable { /** when it starts, and for how long, in seconds */ t: number; d: number; /** 0 shut .. 1 wide open */ open: number; /** -1 puckered (oo) .. 1 stretched (ee) */ wide: number; /** 0 thrown away .. 1 leaned on .. 1.5 SHOUTED */ stress: number; /** the lips meet first: m, b, p */ lip: boolean }
export interface Phrase { t: number; end: number; /** the mark it finishes on */ mark: '.' | ',' | '?' | '!' | '…'; loud: boolean }
export interface Speech { syl: Syllable[]; phr: Phrase[]; len: number }

const SHAPES: [RegExp, number, number][] = [[/^(ee|ea|ie|ei|ey|i|y)/, 0.42, 0.9], [/^(oo|ou|ue|ui|u|eu|ew)/, 0.46, -0.9], [/^(oa|ow|oi|oy|o)/, 0.8, -0.6], [/^(a|au|aw|ai|ay)/, 1, 0.15], [/^e/, 0.62, 0.5]];
const STOPS = { '.': 0.3, '?': 0.34, '!': 0.3, ',': 0.17, '…': 0.55 }, SMALL = new Set('a an the and or but of to in on at is it as if we i he she you my your his her its was be so for that this with not no'.split(' '));

export function speech(text: string, rate = 1): Speech {
  const syl: Syllable[] = [], phr: Phrase[] = []; let t = 0.05, from = t, loud = false; const step = 0.128 / rate;
  const breathe = (mark: Phrase['mark']) => { if (t > from + 1e-6) { phr.push({ t: from, end: t, mark, loud }); t += STOPS[mark] / rate; } else if (phr.length && mark !== ',') phr[phr.length - 1].mark = mark; from = t; loud = false; };
  for (const [tok] of text.replace(/\.{3,}/g, '…').matchAll(/[\p{L}\p{N}'’]+|[.,!?…;:—]/gu)) {
    if (/^[.,!?…;:—]$/.test(tok)) { breathe(tok === ';' || tok === ':' || tok === '—' ? ',' : (tok as Phrase['mark'])); continue; }
    const shout = tok.length > 1 && /\p{Lu}/u.test(tok) && tok === tok.toUpperCase() && !/^\p{N}+$/u.test(tok), w = tok.toLowerCase(); loud ||= shout;
    const vowels = [...w.matchAll(/[aeiouy]+/g)].filter((m) => !(m[0] === 'y' && m.index === 0) && !(m[0] === 'e' && m.index! > 0 && m.index === w.length - 1 && /[aeiouy]/.test(w.slice(0, -1)) && !/[^aeiouy]l$/.test(w.slice(0, -1))));
    const n = /^\p{N}/u.test(w) ? w.length : Math.max(1, vowels.length);
    for (let i = 0; i < n; i++) { const m = vowels[i], v = m?.[0] ?? '', s = SHAPES.find(([r]) => r.test(v)), held = v.length > 2 && /^(.)\1+$/.test(v), hum = !m && !/^\p{N}/u.test(w); const stress = shout ? 1.5 : i === 0 && !SMALL.has(w) ? 1 : 0.35, d = step * (held ? 1 + v.length * 0.5 : hum ? 1.6 : shout ? 1.35 : 0.85 + stress * 0.25);
      syl.push({ t, d, open: hum ? 0.06 : Math.min(1, (s?.[1] ?? 0.5) * (0.72 + stress * 0.28)), wide: s?.[2] ?? 0, stress: hum ? 0.35 : stress, lip: !!m && /[mbp]/.test(w[m.index! - 1] ?? '') }); t += d; }
    t += step * 0.18;
  }
  if (t > from) breathe('.'); return { syl, phr, len: phr.length ? phr[phr.length - 1].end : 0 };
}
/** How the mouth stands at one moment of a reading: [open, wide]. `at` is the syllable to start looking from. */
export function lips(s: Speech, t: number, at = 0): [number, number, number] {
  let i = at; while (i + 1 < s.syl.length && t >= s.syl[i + 1].t) i++; const y = s.syl[i]; if (!y || t < y.t || t > y.t + y.d) return [0, 0, i];
  const k = (t - y.t) / y.d, up = Math.min(1, (k - (y.lip ? 0.16 : 0)) / 0.3), down = Math.min(1, (1 - k) / 0.38); return [y.open * Math.max(y.lip ? 0 : 0.18, Math.min(up, down)), y.wide, i];
}
