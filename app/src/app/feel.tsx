// Read by feel: no sticks. The player feels the tilt, and the roll model turns it into a start line.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { aimOf, missAdvice, TILT_BANDS } from '../core';
import { useReady } from '../state/hooks';
import { store, useStore, type Outcome } from '../state/store';
import { FallLineArt, FeetArt } from '../ui/Art';
import { Icon } from '../ui/Icon';
import { B, Button, Card, Chips, H1, P, Screen, Split, Stepper, s } from '../ui/kit';
import { StartLineCard } from '../ui/StartLine';
import { PacePicker } from '../ui/Tiles';
import { C } from '../ui/theme';

const PACE_M = 0.9;
type Stage = 'setup' | 'find' | 'feel' | 'result';
type Breaks = 'left' | 'straight' | 'right';
type Hill = 'uphill' | 'flat' | 'downhill';

const STEPS: Stage[] = ['setup', 'find', 'feel', 'result'];

export default function Feel() {
  const { settings, calibration, putts } = useStore();
  const ready = useReady(calibration);
  const [stage, setStage] = useState<Stage>('setup');
  const [distanceM, setDistanceM] = useState(putts[putts.length - 1]?.distanceM ?? 3);
  const [band, setBand] = useState<string | null>(null);
  const [breaks, setBreaks] = useState<Breaks | null>(null);
  const [hill, setHill] = useState<Hill>('flat');
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  // A positive cross means the right side is high, so the putt breaks left.
  const reading = useMemo(() => {
    if (!band || !breaks) return null;
    const mid = TILT_BANDS.find((b) => b.key === band)!.mid;
    const cross = breaks === 'straight' || band === 'flat' ? 0 : breaks === 'left' ? mid : -mid;
    const along = hill === 'uphill' ? 1.5 : hill === 'downhill' ? -1.5 : 0;
    return { cross, along };
  }, [band, breaks, hill]);
  const aim = useMemo(() => (reading ? aimOf([reading], { ...settings, distanceM }) : null), [reading, settings, distanceM]);

  function log(o: Outcome) {
    setOutcome(o);
    if (!aim) return;
    store.addPutt({
      at: Date.now(),
      distanceM,
      speed: settings.speed,
      guess: null, // a feel read has nothing to check against, so it stays out of the feel score
      readings: [],
      aim: {
        cross: aim.cross,
        along: aim.along,
        cups: aim.cups,
        balls: aim.balls,
        breaks: aim.breaks,
      },
      outcome: o,
      demo: false,
      source: 'feel',
    });
  }

  function nextPutt() {
    setBand(null);
    setBreaks(null);
    setHill('flat');
    setOutcome(null);
    setStage('setup');
  }

  const step = STEPS.indexOf(stage);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {STEPS.map((k, i) => (
          <View
            key={k}
            style={{
              flex: 1,
              height: 5,
              borderRadius: 3,
              backgroundColor: i <= step ? C.green2 : C.line,
            }}
          />
        ))}
      </View>

      {stage === 'setup' && (
        <>
          <H1>Set up the putt</H1>
          <Card>
            <Stepper
              label="Putt length"
              value={`${distanceM.toFixed(1)} m`}
              onMinus={() => setDistanceM(Math.max(0.5, +(distanceM - 0.5).toFixed(1)))}
              onPlus={() => setDistanceM(Math.min(20, +(distanceM + 0.5).toFixed(1)))}
            />
            <P muted>About {Math.max(1, Math.round(distanceM / PACE_M))} paces from ball to hole.</P>
          </Card>
          <Card>
            <B>Green speed</B>
            <PacePicker />
          </Card>
          <Button kind="primary" title="Next: find the fall line" onPress={() => setStage('find')} />
        </>
      )}

      {stage === 'find' && (
        <>
          <H1>1 · Find the fall line</H1>
          <Split
            left={
              <Card>
                <FallLineArt size={190} />
              </Card>
            }
            right={
              <Card>
                <Tip n="1" text="Stand back and look at the whole green. Where would a bucket of water run off?" />
                <Tip n="2" text="That direction is the fall line. Every putt curves toward it." />
                <Tip n="3" text="Walk to the low side of your line, about halfway. Looking up the slope makes it easier to see." />
              </Card>
            }
          />
          <Button kind="primary" title="Next: feel the tilt" onPress={() => setStage('feel')} />
          <Button kind="ghost" title="Back" onPress={() => setStage('setup')} />
        </>
      )}

      {stage === 'feel' && (
        <>
          <H1>2 · Feel the tilt</H1>
          <Split
            left={
              <Card>
                <FeetArt low={breaks === 'right' ? 'right' : 'left'} size={170} />
                <P>Straddle the line halfway, facing the hole, feet shoulder-width apart. Close your eyes for five seconds. Which foot carries more weight? That is the low side.</P>
              </Card>
            }
            right={
              <Card>
                <B>The heavier foot is…</B>
                <Chips
                  value={breaks}
                  onChange={setBreaks}
                  options={[
                    { value: 'left', label: '← Left foot' },
                    { value: 'straight', label: 'Even' },
                    { value: 'right', label: 'Right foot →' },
                  ]}
                />
                <B>How strong is the tilt?</B>
                <Chips
                  value={band}
                  onChange={setBand}
                  options={TILT_BANDS.map((b) => ({
                    value: b.key,
                    label: b.label,
                  }))}
                />
                <P muted>Flat: you can’t tell. Gentle: a slight lean. Moderate: clear. Strong: you want to step to keep balance. Severe: hard to stand still.</P>
                <B>Uphill or downhill to the hole?</B>
                <Chips
                  value={hill}
                  onChange={setHill}
                  options={[
                    { value: 'uphill', label: 'Uphill' },
                    { value: 'flat', label: 'Level' },
                    { value: 'downhill', label: 'Downhill' },
                  ]}
                />
              </Card>
            }
          />
          <Button kind="primary" title="Show my start line" disabled={!band || !breaks} onPress={() => setStage('result')} />
          <Button kind="ghost" title="Back" onPress={() => setStage('find')} />
        </>
      )}

      {stage === 'result' && aim && (
        <>
          <H1>3 · Fix your start line</H1>
          <P muted>
            You felt a {TILT_BANDS.find((b) => b.key === band)?.label.toLowerCase()} tilt
            {aim.breaks === 'straight' ? '' : `, breaking ${aim.breaks}`}
            {hill !== 'flat' ? `, ${hill}` : ''}, on {settings.speed === 'fast' ? 'quick' : settings.speed} greens.
          </P>
          <Split
            left={<StartLineCard aim={aim} />}
            right={
              <>
                <Card>
                  <B>How did it go?</B>
                  <Chips
                    value={outcome}
                    onChange={(o) => !outcome && log(o)}
                    options={[
                      { value: 'holed', label: 'Holed' },
                      { value: 'high', label: 'High side' },
                      { value: 'low', label: 'Low side' },
                      { value: 'short', label: 'Short' },
                      { value: 'long', label: 'Long' },
                    ]}
                  />
                  {outcome && <P>{missAdvice(outcome, aim, settings.speed)}</P>}
                </Card>
                <Card tone="good">
                  <View
                    style={{
                      flexDirection: 'row',
                      gap: 10,
                      alignItems: 'center',
                    }}
                  >
                    <Icon name="shoe-print" size={24} color={C.green} />
                    <P>{ready ? 'Want to know how close your feel was? Check this putt with the sticks.' : 'With the sticks on, you can check how close your feel was and train it faster.'}</P>
                  </View>
                  <Button title={ready ? 'Check with sticks' : 'Connect sticks'} onPress={() => router.push(ready ? '/read' : '/sticks')} />
                </Card>
                <Button kind="primary" title="Next putt" onPress={nextPutt} />
              </>
            }
          />
        </>
      )}
    </Screen>
  );
}

function Tip({ n, text }: { n: string; text: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <View
        style={{
          width: 26,
          height: 26,
          borderRadius: 13,
          backgroundColor: C.greenSoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ color: C.green, fontWeight: '800' }}>{n}</Text>
      </View>
      <Text style={[s.p, { flex: 1 }]}>{text}</Text>
    </View>
  );
}
