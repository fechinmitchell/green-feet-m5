// Shared with the web app (frontend/src). One copy of the maths for both.
export * from '../../frontend/src/lib/slope.js';
export * from '../../frontend/src/lib/roll.js';
export { randomMount, sensorUp, noisy } from '../../frontend/src/lib/sim.js';
export { SERVICE, TILT, EVENT, CMD, INFO, BATT, PUTT, NAME_PREFIX, parseTilt, parseInfo, parseBatt, parsePutt, dispCommand } from '../../frontend/src/ble/protocol.js';

export type Vec3 = [number, number, number];
export type Calibration = { u: Vec3; f: Vec3; r: Vec3; spotSlopePct: number; at: number };
export type Side = 'L' | 'R';

import { aimFromReadings as aimJs } from '../../frontend/src/lib/slope.js';

export type Aim = {
  cross: number;
  along: number;
  pct: number;
  band: string;
  breaks: 'left' | 'right' | 'straight';
  highSide: 'left' | 'right' | null;
  hill: 'flat' | 'uphill' | 'downhill';
  twoWay: boolean;
  distanceM?: number;
  stimp?: number;
  ok?: boolean;
  holeCm?: number;
  cups?: number;
  spotCm?: number;
  balls?: number;
};
export type AimOptions = { speed?: string; stimp?: number | null; holeWeight?: number; breakScale?: number; distanceM?: number | null; putterM?: number };

/** Typed wrapper around the shared aimFromReadings. */
export function aimOf(readings: { cross: number; along: number }[], opts: AimOptions = {}): Aim | null {
  return aimJs(readings, opts as any) as Aim | null;
}
