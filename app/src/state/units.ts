import { SPEEDS } from '../core';
import type { State } from './store';

export const M_PER_FT = 0.3048;

/** "3.5 m" or "11 ft". */
export function fmtDist(m: number, unit: 'm' | 'ft') {
  return unit === 'ft' ? `${Math.round(m / M_PER_FT)} ft` : `${m < 10 ? m.toFixed(1) : Math.round(m)} m`;
}

/** One pace, in metres. A standard pace of a metre keeps the sums easy. */
export const PACE_M = 1;

/** Paces to the nearest half: "1 pace", "4½ paces". */
export function fmtPaces(m: number) {
  const n = Math.max(0.5, Math.round((m / PACE_M) * 2) / 2);
  const whole = Math.floor(n);
  const txt = `${whole || ''}${n % 1 ? '½' : ''}`;
  return `${txt} ${n <= 1 ? 'pace' : 'paces'}`;
}

/** Paces, with feet after them for players who use feet ("4½ paces · 15 ft"). A pace is a metre, so metres would only repeat it. */
export function fmtRoll(m: number, unit: 'm' | 'ft') {
  return unit === 'ft' ? `${fmtPaces(m)} · ${fmtDist(m, unit)}` : fmtPaces(m);
}

/** "27 cm" or "10½ in". */
export function fmtSmall(cm: number, unit: 'm' | 'ft') {
  if (unit === 'm') return `${Math.round(cm)} cm`;
  const inches = Math.round((cm / 2.54) * 2) / 2;
  return `${Math.floor(inches)}${inches % 1 ? '½' : ''} in`;
}

/** Common putt lengths for the quick buttons, in metres. */
export function commonLengths(unit: 'm' | 'ft') {
  return unit === 'ft' ? [3, 6, 10, 15, 20, 30, 40].map((f) => ({ m: f * M_PER_FT, label: `${f} ft` })) : [1, 2, 3, 4, 6, 9, 12].map((m) => ({ m, label: `${m} m` }));
}

/** The green speed used for reads: the player's Stimp number if set, else the preset. */
export function stimpOf(settings: State['settings']) {
  return settings.stimp ?? SPEEDS[settings.speed].stimp;
}

export function speedLabel(settings: State['settings']) {
  return settings.stimp != null ? `Stimp ${settings.stimp}` : SPEEDS[settings.speed].label.toLowerCase();
}
