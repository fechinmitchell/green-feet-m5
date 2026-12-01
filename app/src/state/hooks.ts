import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { hub } from '../ble/hub';
import { footSlope, type Calibration, type Side } from '../core';

export function useHub() {
  useSyncExternalStore(
    (fn) => hub.on('change', fn),
    () => hub.version
  );
  return hub;
}

/** Call fn when button A or B is pressed on any stick. */
export function useStickButton(fn: (b: string) => void) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => hub.on('button', (b: string) => ref.current(b)), []);
}

/** While `active`, keep the sticks awake and streaming fast. */
export function useSticksLive(active: boolean) {
  const count = useHub().connected.length;
  useEffect(() => {
    if (!active) return;
    return hub.want();
  }, [active]);
  useEffect(() => {
    if (!active || !count) return;
    hub.fast(true);
    const id = setInterval(() => hub.fast(true), 10000);
    return () => {
      clearInterval(id);
      hub.fast(false);
    };
  }, [active, count]);
}

export type LiveFoot = { cross?: number; along?: number; motion: number };

/** Live slope per foot (percent), updated ~10x a second. */
export function useLiveSlope(calibration: Partial<Record<Side, Calibration>>) {
  const [live, setLive] = useState<Partial<Record<Side, LiveFoot>>>({});
  useEffect(() => {
    const id = setInterval(() => {
      const out: Partial<Record<Side, LiveFoot>> = {};
      for (const side of ['L', 'R'] as Side[]) {
        const s = hub.bySide(side);
        const cal = calibration?.[side];
        if (s?.latest && cal) out[side] = { ...footSlope(cal, s.latest.up), motion: s.latest.motion };
        else if (s?.latest) out[side] = { motion: s.latest.motion };
      }
      setLive(out);
    }, 100);
    return () => clearInterval(id);
  }, [calibration]);
  return live;
}

/** Ready to read: at least one calibrated stick paired. */
export function useReady(calibration: Partial<Record<Side, Calibration>>) {
  const h = useHub();
  return (['L', 'R'] as Side[]).some((s) => calibration[s] && h.known(s));
}
