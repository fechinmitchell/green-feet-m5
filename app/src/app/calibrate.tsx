import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Text } from 'react-native';
import { hub } from '../ble/hub';
import { solveCalibration, vec, type Calibration, type Side, type Vec3 } from '../core';
import { useHub, useStickButton, useSticksLive } from '../state/hooks';
import { store, useStore } from '../state/store';
import { B, Button, Card, Meter, P, Screen } from '../ui/kit';
import { C } from '../ui/theme';

type Step = { key: 'flat' | 'heelL' | 'heelR' | 'turned'; side?: Side; title: string; text: string; stick: [string, string, string]; seconds: number; auto?: boolean };

const ALL_STEPS: Step[] = [
  { key: 'flat', title: 'Stand still', text: 'Feet shoulder-width apart, weight even, facing any direction. Then tap Record or press A.', stick: ['CAL', 'STAND', 'stand still,\nthen press A'], seconds: 2 },
  { key: 'heelL', side: 'L', title: 'Lift your left heel', text: 'Same spot. Rise onto the ball of your LEFT foot, heel about 5 cm up, right foot flat. Hold it. It records by itself.', stick: ['CAL', 'L HEEL', 'lift left heel\nand hold'], seconds: 1, auto: true },
  { key: 'heelR', side: 'R', title: 'Lift your right heel', text: 'Left foot down. Now rise onto the ball of your RIGHT foot and hold. It records by itself.', stick: ['CAL', 'R HEEL', 'lift right heel\nand hold'], seconds: 1, auto: true },
  { key: 'turned', title: 'Turn around', text: 'Both feet flat. Turn 180° on exactly the same spot, then tap Record or press A.', stick: ['CAL', 'TURN', 'turn around,\nthen press A'], seconds: 2 },
];
const LIFT = 0.1; // about 6° of tilt counts as "heel up"

export default function Calibrate() {
  const h = useHub();
  const { calibration } = useStore();
  const [step, setStep] = useState(0);
  const [poses, setPoses] = useState<Record<string, Partial<Record<Side, Vec3>>>>({});
  const [progress, setProgress] = useState<number | null>(null);
  const [lifted, setLifted] = useState(0);
  const [error, setError] = useState('');
  const [done, setDone] = useState<Partial<Record<Side, Calibration>> | null>(null);
  const busy = useRef(false);
  const abort = useRef<AbortController | null>(null);
  const spot = useRef({ cross: Math.random() * 4 - 2, along: Math.random() * 4 - 2 }); // demo only

  useSticksLive(!done);
  const sides = h.connected.map((x) => x.side).filter((x): x is Side => x === 'L' || x === 'R');
  const steps = ALL_STEPS.filter((x) => !x.side || sides.includes(x.side));
  const current = steps[step];

  useEffect(() => {
    if (done) hub.display('CAL', 'OK', 'all set');
    else if (current) hub.display(...current.stick);
    const sp = spot.current;
    if (current?.key === 'flat') hub.demoPose(sp);
    if (current?.key === 'heelL' || current?.key === 'heelR') {
      const other: Side = current.side === 'L' ? 'R' : 'L';
      hub.demoPose(sp, other);
      const t = setTimeout(() => hub.demoPose({ cross: sp.cross, along: sp.along - 25 }, current.side), 1200);
      return () => clearTimeout(t);
    }
    if (current?.key === 'turned') hub.demoPose({ cross: -sp.cross, along: -sp.along });
  }, [step, done, current]);

  useEffect(() => () => abort.current?.abort(), []);

  // Heel steps record by themselves once the heel is clearly up.
  useEffect(() => {
    if (!current?.auto || done || !current.side) return;
    const flat = poses.flat?.[current.side];
    if (!flat) return;
    const id = setInterval(() => {
      const st = hub.bySide(current.side!);
      if (!st?.latest) return;
      const diff = vec.len(vec.sub(vec.norm(st.latest.up), vec.norm(flat)));
      setLifted(Math.min(1, diff / LIFT));
      if (diff >= LIFT && !busy.current) capture();
    }, 150);
    return () => clearInterval(id);
  });

  async function capture() {
    if (busy.current || !current) return;
    busy.current = true;
    setError('');
    const ctrl = new AbortController();
    abort.current = ctrl;
    setProgress(0);
    hub.display(current.stick[0], 'HOLD', 'stay still');
    try {
      const got = await hub.capture({ seconds: current.seconds, signal: ctrl.signal, onProgress: setProgress, only: current.side ? [current.side] : undefined, still: current.auto ? 0.06 : undefined, timeout: current.auto ? 8 : 15 });
      hub.beep(3400, 120);
      const next = { ...poses, [current.key]: got };
      setPoses(next);
      setLifted(0);
      if (step < steps.length - 1) setStep(step + 1);
      else finish(next);
    } catch (e: any) {
      if (e?.message !== 'cancelled') {
        setError(current.auto ? 'Hold the heel up a little steadier. It records by itself.' : e?.message);
        hub.beep(900, 300);
      }
    } finally {
      setProgress(null);
      busy.current = false;
    }
  }

  function finish(all: Record<string, Partial<Record<Side, Vec3>>>) {
    const cal = { ...calibration };
    const errors: string[] = [];
    const out: Partial<Record<Side, Calibration>> = {};
    for (const side of sides) {
      try {
        const heelUp = (side === 'L' ? all.heelL : all.heelR)?.[side];
        cal[side] = solveCalibration({ flat: all.flat[side], heelUp, turned: all.turned[side] } as any) as Calibration;
        out[side] = cal[side];
      } catch (e: any) {
        errors.push(`${side === 'L' ? 'Left' : 'Right'}: ${e.message}`);
      }
    }
    if (errors.length) {
      setError(errors.join(' '));
      setStep(0);
      setPoses({});
      return;
    }
    store.setCalibration(cal);
    setDone(out);
  }

  function restart() {
    abort.current?.abort();
    setStep(0);
    setPoses({});
    setDone(null);
    setError('');
    setLifted(0);
  }

  useStickButton((b) => {
    if (b === 'A' && !current?.auto) capture();
    if (b === 'B') restart();
  });

  if (!h.connected.length) {
    return (
      <Screen>
        <P>{h.sticks.length ? 'Waking your sticks… usually under 15 s. Press A on a stick to wake it now.' : 'Pair your sticks first.'}</P>
        <Button kind="primary" title="Connect sticks" onPress={() => router.push('/sticks')} />
      </Screen>
    );
  }

  if (done) {
    return (
      <Screen>
        <Text style={{ fontSize: 28, fontWeight: '800', color: C.green }}>Calibrated ✓</Text>
        {Object.entries(done).map(([side, c]) => (
          <Card key={side}>
            <B>{side === 'L' ? 'Left' : 'Right'} stick</B>
            <P muted>Slope where you stood: {c!.spotSlopePct.toFixed(1)}%. Turning around cancels it, so calibrating on a slope is fine.</P>
          </Card>
        ))}
        <Button kind="primary" title="Read a putt" onPress={() => router.replace('/read')} />
        <Button kind="ghost" title="Calibrate again" onPress={restart} />
      </Screen>
    );
  }

  return (
    <Screen>
      <P muted>About 20 seconds, once per session or if a stick moves on your shoe. Stay on the same spot throughout.</P>
      {steps.map((x, i) => (
        <Card key={x.key} style={i === step ? { borderColor: C.green, borderWidth: 2 } : { opacity: i < step ? 0.6 : 0.45 }}>
          <B>
            {i < step ? '✓ ' : `${i + 1}. `}
            {x.title}
          </B>
          {i === step && <P>{x.text}</P>}
        </Card>
      ))}
      {current?.auto ? (
        <Card>
          <P>{lifted >= 1 ? 'That’s it, hold…' : 'Heel up…'}</P>
          <Meter frac={progress ?? lifted} />
        </Card>
      ) : progress != null ? (
        <Card>
          <P>Hold still…</P>
          <Meter frac={progress} />
        </Card>
      ) : (
        <Button kind="primary" title={`Record step ${step + 1}`} sub="or press A on a stick" onPress={capture} />
      )}
      {error ? <Text style={{ color: C.flag }}>{error}</Text> : null}
      {step > 0 && <Button kind="ghost" title="Start over" onPress={restart} />}
    </Screen>
  );
}
