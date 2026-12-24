import type { Mood } from '../core/atmos';
const base = { fogBase: 0, cloudShadow: 0.4 };
/** Light and air for every place and hour in the story. */
export const MOODS = {
  gold: { ...base, sun: [128, 27], sunCol: '#ffd9a0', sunI: 3.1, zen: '#3e86d6', hor: '#cfe3ee', gnd: '#8a8a58', amb: 0.62, fog: '#c3d7e4', fogSun: '#ffe0a8', fogD: 0.0042, fogH: 0.014, cloudLit: '#fff3dc', cloudShade: '#9db4d6', cover: 0.52, rim: '#ffe6bd', rimI: 0.55, exposure: 0.8, sat: 1.02, tint: '#fffaf0', shade: '#141c3a', bloom: 0.4, rays: 0.5 },
} satisfies Record<string, Mood>;
