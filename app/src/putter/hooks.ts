import { useEffect, useRef, useState } from 'react';
import { hub } from '../ble/hub';
import { useHub, useSticksLive } from '../state/hooks';
import type { Stick } from '../ble/hub';
import { putterStore, rollCoef, rollFor, type PutterState, type CalPkt, type Drill, type LivePkt, type PuttPkt, type ResultPkt, type Stroke } from './model';

/** Call fn for every Putter Control packet from the stick. */
export function usePuttPackets(fn: (p: PuttPkt) => void) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => hub.on('putt', (p: PuttPkt) => ref.current(p)), []);
}

/** The stick on the putter (if any), kept awake while the screen is open. */
export function usePutterStick(active = true) {
  const h = useHub();
  useSticksLive(active);
  return h.putterStick();
}

/** Is Putter Control set up on this stick? (Each stick keeps its own set-up.) */
export function isSetUp(stick: Stick | undefined, p: PutterState) {
  if (!stick || !p.hand) return false;
  return stick.putterSetUp ?? !!p.setupAt;
}

/** Tell the stick its hand, pivot length and roll estimate (cheap; safe to repeat). */
export function syncStick() {
  const p = putterStore.get();
  if (p.hand) hub.putterSend(`phand:${p.hand}`);
  hub.putterSend(`prp:${Math.round(p.rp * 1000)}`);
  hub.putterSend(`proll:${Math.round(rollCoef() * 1000)}`);
}

export type Shot = { stroke: Stroke; traceDone: boolean };

/**
 * Live stroke data and finished strokes. Each finished stroke is saved to the
 * putter history (with its estimated roll), and its trace is filled in as the
 * stick sends it.
 */
export function useStrokes({ drill, targetM, demo, onStroke }: { drill: Drill; targetM?: number; demo: boolean; onStroke?: (s: Stroke) => void }) {
  const [live, setLive] = useState<LivePkt | null>(null);
  const [path, setPath] = useState<{ theta: number; face: number }[]>([]);
  const [last, setLast] = useState<Stroke | null>(null);
  const lastRef = useRef<Stroke | null>(null);
  const pathRef = useRef<{ theta: number; face: number }[]>([]);
  const onStrokeRef = useRef(onStroke);
  onStrokeRef.current = onStroke;
  const pending = useRef<{ n: number; points: { theta: number; face: number }[]; at: number } | null>(null);
  const lastPhase = useRef('idle');

  usePuttPackets((p) => {
    if (p.type === 'live') {
      if ((p.phase === 'back' && lastPhase.current !== 'back') || p.phase === 'ready') pathRef.current = [];
      if (p.phase === 'back' || p.phase === 'through' || p.phase === 'follow') pathRef.current = [...pathRef.current, { theta: p.theta, face: p.face }].slice(-400);
      lastPhase.current = p.phase;
      setLive(p);
      setPath(pathRef.current);
    } else if (p.type === 'result') {
      if (!p.valid) return;
      const stroke = toStroke(p, drill, targetM, demo);
      putterStore.addStroke(stroke);
      pending.current = { n: p.n & 0xff, points: [], at: stroke.at };
      lastRef.current = stroke;
      setLast(stroke);
      onStrokeRef.current?.(stroke);
    } else if (p.type === 'trace') {
      const pend = pending.current;
      if (!pend || pend.n !== p.n) return;
      pend.points[p.first] = p.points[0];
      p.points.forEach((pt, i) => (pend.points[p.first + i] = pt));
      // save every so often; the full trace is ~50-150 points
      const pts = pend.points.filter(Boolean);
      putterStore.updateStroke(pend.at, { trace: pts });
      if (lastRef.current?.at === pend.at) {
        lastRef.current = { ...lastRef.current, trace: pts };
        setLast(lastRef.current);
      }
    }
  });
  return { live, path, last, setLast };
}

function toStroke(p: ResultPkt, drill: Drill, targetM: number | undefined, demo: boolean): Stroke {
  return {
    at: Date.now(),
    n: p.n,
    tempo: p.tempo,
    backMs: p.backMs,
    downMs: p.downMs,
    face: p.face,
    path: p.path,
    speed: p.speed,
    backM: p.backM,
    thruM: p.thruM,
    lean: p.lean,
    rollM: rollFor(p.speed),
    targetM,
    drill,
    demo,
  };
}

/** Set-up progress from the stick. */
export function useCalPackets(fn: (c: CalPkt) => void) {
  usePuttPackets((p) => p.type === 'cal' && fn(p));
}
