// Phones and tablets: a stick can't be programmed from here (it needs USB and a
// computer browser), so the firmware screen explains where to do it instead.
// The browser version is flash.web.ts.

import type { FlashPhase, FlashResult, Manifest } from './types';

export type { FlashPhase, FlashResult, Manifest };

export const flashSupport: { ok: boolean; why?: string } = {
  ok: false,
  why: 'Updating a stick needs a computer: Chrome or Edge, with the stick plugged in by its USB-C cable.',
};

export async function loadManifest(): Promise<Manifest | null> {
  return null;
}

export async function flashStick(_: { manifest: Manifest; keepSettings: boolean; onPhase: (p: FlashPhase, frac?: number) => void }): Promise<FlashResult> {
  throw new Error(flashSupport.why);
}
