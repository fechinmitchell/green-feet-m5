import { useEffect, useRef, useState } from 'react';
import { hub } from '../ble/hub';
import { standSlope, type Side } from '../core';
import { useHub } from './hooks';
import { useStore } from './store';

export type Slope = { cross: number; along: number; feet: number; spread: number };

/** "Stand still and press A": captures both feet and turns them into one slope. */
export function useReading() {
  const h = useHub();
  const { calibration } = useStore();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  const waking = (['L', 'R'] as Side[]).filter((x) => calibration[x] && h.known(x) && !h.bySide(x));

  async function measure(): Promise<Slope | null> {
    if (progress != null) return null;
    if (waking.length) {
      setError(`Still waking the ${waking.map((x) => (x === 'L' ? 'left' : 'right')).join(' and ')} stick. Press A on it, or try again in a few seconds.`);
      return null;
    }
    setError('');
    const ctrl = new AbortController();
    abort.current = ctrl;
    setProgress(0);
    hub.display('READ', 'HOLD', 'stay still');
    try {
      const got = await hub.capture({ seconds: 2, signal: ctrl.signal, onProgress: setProgress });
      const feet = (['L', 'R'] as Side[]).map((x) => (got[x] && calibration[x] ? { cal: calibration[x], up: got[x] } : null));
      const slope = standSlope(feet as any) as Slope | null;
      if (!slope) throw new Error('No calibrated stick gave a reading. Calibrate first.');
      hub.beep(3400, 150);
      return slope;
    } catch (e: any) {
      if (e?.message !== 'cancelled') {
        setError(e?.message || 'Reading failed.');
        hub.beep(900, 300);
      }
      return null;
    } finally {
      setProgress(null);
    }
  }

  return { measure, progress, error, waking, cancel: () => abort.current?.abort() };
}
