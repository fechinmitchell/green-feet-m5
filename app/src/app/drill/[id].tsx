import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as Speech from 'expo-speech';
import { useEffect, useRef, useState } from 'react';
import { Text } from 'react-native';
import { hub } from '../../ble/hub';
import { TILT_BANDS, tiltBand } from '../../core';
import { moduleById } from '../../learn/content';
import { useReady, useStickButton, useSticksLive } from '../../state/hooks';
import { useReading } from '../../state/reading';
import { store, useStore } from '../../state/store';
import { B, Button, Card, Chips, Meter, P, Screen } from '../../ui/kit';
import { C } from '../../ui/theme';

type Rep = { ok: boolean; text: string };

export default function DrillScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const m = moduleById(String(id));
  const { settings, calibration } = useStore();
  const ready = useReady(calibration);
  const [started, setStarted] = useState(false);
  const [reps, setReps] = useState<Rep[]>([]);
  const [guess, setGuess] = useState<{ band: string; breaks: string } | null>(null);
  const [saved, setSaved] = useState(false);
  const reading = useReading();
  const demoSpot = useRef({ cross: 0, along: 0 });
  const drill = m?.drill;
  const finished = !!drill && reps.length >= drill.reps;
  const score = reps.filter((r) => r.ok).length;
  useSticksLive(started && !finished && drill?.kind === 'read');

  const say = (text: string) => {
    if (settings.speak) {
      Speech.stop();
      Speech.speak(text, { rate: 0.95 });
    }
  };

  // New rep: say the prompt, and in demo mode move the simulated feet.
  useEffect(() => {
    if (!started || !drill || finished) return;
    say(drill.prompt);
    const r = () => Math.random() * 2 - 1;
    demoSpot.current = { cross: r() * 3.5, along: r() * 2 };
    hub.demoPose(demoSpot.current);
    if (drill.kind === 'read') hub.display('DRILL', `${reps.length + 1}/${drill.reps}`, 'guess, then\npress A');
  }, [started, reps.length]);

  useEffect(() => {
    if (finished && drill && !saved) {
      const passed = score >= drill.passAt;
      store.addDrill(m!.id, { at: Date.now(), score, total: drill.reps, passed });
      setSaved(true);
      say(passed ? `Drill passed, ${score} of ${drill.reps}.` : `${score} of ${drill.reps}. ${drill.passAt} needed to pass. Try again when you are ready.`);
    }
  }, [finished]);

  useEffect(() => () => {
    Speech.stop();
  }, []);

  async function check() {
    if (!guess || !drill) return;
    const slope = await reading.measure();
    if (!slope) return;
    const pct = Math.abs(slope.cross);
    const truthDir = pct < 0.3 ? 'straight' : slope.cross > 0 ? 'left' : 'right';
    const truthBand = tiltBand(pct).key;
    const ok = drill.scoreOn === 'band' ? truthBand === guess.band : truthDir === guess.breaks;
    const label = TILT_BANDS.find((b) => b.key === truthBand)!.label.toLowerCase();
    setReps([...reps, { ok, text: `${pct.toFixed(1)}% (${label}), ${truthDir === 'straight' ? 'straight' : `breaks ${truthDir}`}` }]);
    setGuess(null);
  }

  useStickButton((b) => {
    if (b === 'A' && started && !finished && drill?.kind === 'read' && guess) check();
  });

  if (!m || !drill) return <Screen><P>Drill not found.</P></Screen>;

  return (
    <Screen>
      <Stack.Screen options={{ title: drill.title }} />
      {!started ? (
        <>
          <Text style={{ fontSize: 24, fontWeight: '800', color: C.ink }}>{drill.title}</Text>
          <P muted>{m.title} · {drill.pass}</P>
          <Card>
            {drill.setup.map((x, i) => (
              <P key={i}>
                {i + 1}. {x}
              </P>
            ))}
          </Card>
          <Card tone="warn">
            <P>On the practice green only. {drill.kind === 'read' ? 'You will need your sticks paired and calibrated.' : 'No sticks needed for this one.'}</P>
          </Card>
          {drill.kind === 'read' && !ready ? (
            <Button kind="primary" title="Pair and calibrate first" onPress={() => router.push('/sticks')} />
          ) : (
            <Button kind="primary" title="Start drill" onPress={() => setStarted(true)} />
          )}
        </>
      ) : finished ? (
        <>
          <Text style={{ fontSize: 28, fontWeight: '800', color: score >= drill.passAt ? C.green : C.ink }}>{score >= drill.passAt ? 'Passed ✓' : 'Not yet'}</Text>
          <P>
            {score} of {drill.reps}. {drill.passAt} needed. {score >= drill.passAt ? `Unlocked: ${m.unlocks}.` : 'Have another go when you are ready.'}
          </P>
          {reps.map((r, i) => (
            <P key={i} muted>
              {r.ok ? '✓' : '✗'} {i + 1}. {r.text}
            </P>
          ))}
          <Button kind="primary" title="Back to Learn" onPress={() => router.back()} />
          <Button kind="ghost" title="Try again" onPress={() => { setReps([]); setSaved(false); }} />
        </>
      ) : (
        <>
          <Text style={{ fontSize: 16, color: C.muted, fontWeight: '700' }}>
            {reps.length + 1} of {drill.reps} · {score} right so far
          </Text>
          <Meter frac={reps.length / drill.reps} />
          <Card>
            <Text style={{ fontSize: 20, fontWeight: '700', color: C.ink }}>{drill.prompt}</Text>
          </Card>
          {drill.kind === 'read' ? (
            <>
              <Card>
                {drill.scoreOn === 'band' && (
                  <>
                    <B>Tilt band</B>
                    <Chips value={guess?.band ?? null} onChange={(band) => setGuess({ band, breaks: guess?.breaks ?? 'straight' })} options={TILT_BANDS.map((b) => ({ value: b.key, label: b.label }))} />
                  </>
                )}
                <B>Breaks</B>
                <Chips
                  value={guess?.breaks ?? null}
                  onChange={(breaks) => setGuess({ band: guess?.band ?? 'gentle', breaks })}
                  options={[
                    { value: 'left', label: '← Left' },
                    { value: 'straight', label: 'Straight' },
                    { value: 'right', label: 'Right →' },
                  ]}
                />
              </Card>
              {reading.progress != null ? (
                <Card>
                  <P>Hold still…</P>
                  <Meter frac={reading.progress} />
                </Card>
              ) : (
                <Button kind="primary" title="Check with the sticks" sub="or press A on a stick" disabled={!guess} onPress={check} />
              )}
              {reading.error ? <Text style={{ color: C.flag }}>{reading.error}</Text> : null}
            </>
          ) : (
            <>
              <Button kind="primary" title="Yes" onPress={() => setReps([...reps, { ok: true, text: 'yes' }])} />
              <Button title="No" onPress={() => setReps([...reps, { ok: false, text: 'no' }])} />
            </>
          )}
          {reps.length > 0 && <P muted>Last: {reps[reps.length - 1].ok ? '✓ ' : '✗ '}{reps[reps.length - 1].text}</P>}
        </>
      )}
    </Screen>
  );
}
