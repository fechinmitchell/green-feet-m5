import { SPEEDS } from '../core';
import type { State } from './store';

export const M_PER_FT = 0.3048;

/** "3.5 m" or "11 ft". */
export function fmtDist(m: number, unit: 'm' | 'ft') {
  return unit === 'ft' ? `${Math.round(m / M_PER_FT)} ft` : `${m < 10 ? m.toFixed(1) : Math.round(m)} m`;
}

/** One walking pace, in metres. */
export const PACE_M = 0.9;

/** Paces to the nearest half: "1 pace", "4½ paces". */
export function fmtPaces(m: number) {
  const n = Math.max(0.5, Math.round((m / PACE_M) * 2) / 2);
  const whole = Math.floor(n);
  const txt = `${whole || ''}${n % 1 ? '½' : ''}`;
  return `${txt} ${n <= 1 ? 'pace' : 'paces'}`;
}

/** "4½ paces · 4.1 m": paces first, the player's unit after. */
export function fmtRoll(m: number, unit: 'm' | 'ft') {
  return `${fmtPaces(m)} · ${fmtDist(m, unit)}`;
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
