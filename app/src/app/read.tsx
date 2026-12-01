import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { hub } from '../ble/hub';
import { aimOf, ballsText, coach, cupsText, missAdvice, TILT_BANDS } from '../core';
import { useHub, useLiveSlope, useReady, useStickButton, useSticksLive } from '../state/hooks';
import { useReading, type Slope } from '../state/reading';
import { store, useStore, type Outcome } from '../state/store';
import { PutterSpot } from '../ui/PutterSpot';
import { B, Button, Card, Chips, Meter, P, Screen, Stepper, s } from '../ui/kit';
import { C } from '../ui/theme';

const PACE_M = 0.9; // one walking pace

type Stage = 'setup' | 'guess' | 'measure' | 'result' | 'log';

function newDemoGreen() {
  const r = () => Math.random() * 2 - 1;
  const ball = { cross: r() * 3.5, along: r() * 2.5 };
  const hole = Math.random() < 0.25 ? { cross: -Math.sign(ball.cross) * (1 + Math.random() * 2), along: ball.along } : { cross: ball.cross + r() * 0.6, along: ball.along };
  return { ball, hole };
}

export default function Read() {
  const h = useHub();
  const { settings, calibration, putts } = useStore();
  const ready = useReady(calibration);
  const last = putts[putts.length - 1];
  const [stage, setStage] = useState<Stage>('setup');
  const [distanceM, setDistanceM] = useState(last?.distanceM ?? 3);
  const [twoReads, setTwoReads] = useState(false);
  const [guess, setGuess] = useState<{ band: string; breaks: string } | null>(null);
  const [readings, setReadings] = useState<Slope[]>([]);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const demo = useRef(newDemoGreen());
  const reading = useReading();
  const live = useLiveSlope(calibration);
  useSticksLive(stage === 'guess' || stage === 'measure');

  const aim = useMemo(() => aimOf(readings, { ...settings, distanceM }), [readings, settings, distanceM]);
  const wantReads = twoReads ? 2 : 1;
  const tip = guess && aim ? coach({ pct: TILT_BANDS.find((b) => b.key === guess.band)!.mid, breaks: guess.breaks }, aim) : null;

  // Demo feet follow where you would be standing.
  useEffect(() => {
    const g = demo.current;
    hub.demoPose(twoReads && readings.length === 0 ? g.ball : twoReads ? g.hole : { cross: (g.ball.cross + g.hole.cross) / 2, along: g.ball.along });
  }, [readings.length, twoReads, stage]);

  // Keep the stick screens in step with the phone.
  useEffect(() => {
    if (stage === 'guess') hub.display('GUESS', 'FEEL', 'which foot\nis heavier?');
    if (stage === 'measure') hub.display(twoReads ? `READ ${readings.length + 1}/2` : 'READ', 'GO', `${twoReads ? (readings.length ? 'hole half' : 'ball half') : 'halfway'},\nface hole,\npress A`);
    if (stage === 'result' && aim) {
      if (!aim.cups) hub.display('START', '|0', 'hole centre\nB = read again');
      else hub.display('START', aim.highSide === 'left' ? `<${aim.cups}` : `${aim.cups}>`, `cups ${aim.highSide}\n${aim.balls} ball @putter\nB = read again`);
    }
  }, [stage, readings.length, twoReads, aim]);

  async function take() {
    const slope = await reading.measure();
    if (!slope) return;
    const next = [...readings, slope];
    setReadings(next);
    if (next.length >= wantReads) setStage('result');
  }

  function log(o: Outcome) {
    setOutcome(o);
    store.addPutt({
      at: Date.now(),
      distanceM,
      speed: settings.speed,
      guess,
      readings: readings.map((r) => ({ cross: round2(r.cross), along: round2(r.along) })),
      aim: aim && { cross: round2(aim.cross), along: round2(aim.along), cups: aim.cups, balls: aim.balls, breaks: aim.breaks },
      outcome: o,
      demo: h.demo,
    });
  }

  function nextPutt() {
    demo.current = newDemoGreen();
    setReadings([]);
    setGuess(null);
    setOutcome(null);
    setStage('setup');
  }

  useStickButton((b) => {
    if (b === 'A' && stage === 'measure') take();
    if (b === 'B' && (stage === 'result' || stage === 'measure')) {
      reading.cancel();
      setReadings([]);
      setStage('measure');
    }
  });

  if (!ready) {
    return (
      <Screen>
        <P>Pair and calibrate your sticks first.</P>
        <Button kind="primary" title="Sticks" onPress={() => router.replace('/sticks')} />
      </Screen>
    );
  }

  return (
    <Screen>
      {stage === 'setup' && (
        <>
          <Card>
            <Stepper label="Putt length" value={`${distanceM.toFixed(1)} m`} onMinus={() => setDistanceM(Math.max(0.5, +(distanceM - 0.5).toFixed(1)))} onPlus={() => setDistanceM(Math.min(20, +(distanceM + 0.5).toFixed(1)))} />
            <P muted>About {Math.max(1, Math.round(distanceM / PACE_M))} paces from ball to hole.</P>
          </Card>
          <Card>
            <B>Readings</B>
            <Chips
              value={twoReads || distanceM > 6 ? 'two' : 'one'}
              onChange={(v) => setTwoReads(v === 'two')}
              options={[
                { value: 'one', label: 'One, halfway' },
                { value: 'two', label: 'Two-spot read' },
              ]}
            />
            <P muted>Two-spot reads are for putts over about 6 m or ones that break both ways. The hole half counts for more.</P>
          </Card>
          <Button
            kind="primary"
            title={settings.guessFirst ? 'Next: guess first' : 'Next: read it'}
            onPress={() => {
              setTwoReads(twoReads || distanceM > 6);
              setStage(settings.guessFirst ? 'guess' : 'measure');
            }}
          />
        </>
      )}

      {stage === 'guess' && (
        <>
          <P>Straddle the line near halfway, facing the hole. Which foot feels heavier? That is the low side.</P>
          <Card>
            <B>The tilt feels…</B>
            <Chips value={guess?.band ?? null} onChange={(band) => setGuess({ band, breaks: guess?.breaks ?? 'straight' })} options={TILT_BANDS.map((b) => ({ value: b.key, label: b.label }))} />
            <B>It breaks…</B>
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
          <Button kind="primary" title="Lock in my guess" disabled={!guess} onPress={() => setStage('measure')} />
          <Button kind="ghost" title="Skip guess" onPress={() => { setGuess(null); setStage('measure'); }} />
        </>
      )}

      {stage === 'measure' && (
        <>
          <Card>
            <B>
              {twoReads ? (readings.length === 0 ? `Reading 1 of 2: walk ${Math.round(distanceM / 4 / PACE_M) || 1} paces, a quarter of the way` : `Reading 2 of 2: walk on to three quarters, near the hole`) : `Walk ${Math.round(distanceM / 2 / PACE_M) || 1} paces, to halfway`}
            </B>
            <P>Straddle the line, one foot each side, facing the hole. Stand still and press A on a stick.</P>
          </Card>
          <LiveCard live={live} />
          {reading.progress != null ? (
            <Card>
              <P>Hold still…</P>
              <Meter frac={reading.progress} />
            </Card>
          ) : (
            <Button kind="primary" title={`Take reading${twoReads ? ` ${readings.length + 1} of 2` : ''}`} sub="or press A on a stick" onPress={take} />
          )}
          {reading.waking.length > 0 && <P muted>Waking the sticks… press A on one to wake it now.</P>}
          {reading.error ? <Text style={{ color: C.flag }}>{reading.error}</Text> : null}
          {h.demo && <Button kind="ghost" title="Demo: press A on a stick" onPress={() => hub.demoPress()} />}
        </>
      )}

      {(stage === 'result' || stage === 'log') && aim && (
        <>
          <View style={s.row}>
            <View>
              <Text style={s.huge}>{aim.pct.toFixed(1)}%</Text>
              <Text style={s.muted}>
                {TILT_BANDS.find((b) => b.key === aim.band)?.label} tilt · {aim.hill}
                {Math.abs(aim.along) >= 0.75 ? ` ${Math.abs(aim.along).toFixed(1)}%` : ''}
              </Text>
            </View>
            <Text style={[s.p, { fontSize: 20 }]}>{aim.breaks === 'straight' ? 'Straight' : `breaks ${aim.breaks === 'left' ? '← left' : 'right →'}`}</Text>
          </View>
          <Card>
            <Text style={s.big}>
              {!aim.ok ? 'Too steep to hold' : !aim.cups ? 'Start at the hole centre' : settings.units === 'cm' ? `Start ${aim.holeCm} cm ${aim.highSide}` : `Start ${cupsText(aim.cups)} ${aim.highSide}`}
            </Text>
            {aim.ok && <PutterSpot cups={aim.cups ?? 0} balls={aim.balls ?? 0} highSide={aim.highSide} />}
            {aim.ok && !!aim.cups && (
              <P center>
                <B>Putter spot: {aim.balls ? `${ballsText(aim.balls)} ${aim.highSide}` : 'on the line'}</B>. Lay your putter from the ball toward the hole centre and pick a spot {aim.balls ? `about ${aim.spotCm?.toFixed(1)} cm to the ${aim.highSide} of its far end` : 'at its far end'}.
              </P>
            )}
            <P muted center>
              {aim.ok ? 'Roll it over the spot at dying pace, so it would finish 30 to 45 cm past the hole.' : 'This downhill slope is steeper than the green can hold. Any putt will roll on past the hole.'}
            </P>
          </Card>
          {readings.length === 2 && (
            <Card tone={aim.twoWay ? 'warn' : undefined}>
              <P>
                <B>{aim.twoWay ? 'Double breaker. ' : 'Two readings. '}</B>
                Ball half {Math.abs(readings[0].cross).toFixed(1)}%, hole half {Math.abs(readings[1].cross).toFixed(1)}%. The hole half counts for {Math.round(settings.holeWeight * 100)}%.
              </P>
            </Card>
          )}
          {readings[0]?.feet === 2 && readings[0].spread > 1.5 && <Card><P>Your feet read {readings[0].spread.toFixed(1)}% apart. Check one foot is not on a ridge or in a dip.</P></Card>}
          {tip && guess && (
            <Card tone={tip.dirOk ? 'good' : 'bad'}>
              <P>
                You guessed <B>{guess.band}{guess.breaks === 'straight' ? ', straight' : `, breaking ${guess.breaks}`}</B>. {tip.text}
              </P>
            </Card>
          )}
          {stage === 'result' && (
            <>
              <Button kind="primary" title="I’ve hit it: log the result" onPress={() => setStage('log')} />
              <Button title="Read again" sub="same putt · or B on a stick" onPress={() => { setReadings([]); setStage('measure'); }} />
              <Button kind="ghost" title="New putt" onPress={nextPutt} />
            </>
          )}
        </>
      )}

      {stage === 'log' && (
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
          {outcome ? <Button kind="primary" title="Next putt" onPress={nextPutt} /> : <Button kind="ghost" title="Skip" onPress={() => { log('skipped'); nextPutt(); }} />}
        </Card>
      )}
    </Screen>
  );
}

function LiveCard({ live }: { live: ReturnType<typeof useLiveSlope> }) {
  const feet = (['L', 'R'] as const).map((x) => live[x]).filter((f) => f && f.cross != null) as { cross: number; along: number; motion: number }[];
  if (!feet.length) return <Card><P muted>Waiting for the sticks…</P></Card>;
  const cross = feet.reduce((a, f) => a + f.cross, 0) / feet.length;
  const steady = feet.every((f) => f.motion <= 0.025);
  const pos = Math.max(-1, Math.min(1, -cross / 4));
  return (
    <Card>
      <View style={s.row}>
        <Text style={s.muted}>RIGHT NOW</Text>
        <Text style={[s.muted, { color: steady ? C.green : C.sun, fontWeight: '700' }]}>{steady ? 'Steady' : 'Moving…'}</Text>
      </View>
      <View style={s.row}>
        <Text style={{ fontSize: 26, fontWeight: '800', color: C.ink }}>{Math.abs(cross).toFixed(1)}%</Text>
        <Text style={s.p}>{Math.abs(cross) < 0.3 ? 'about straight' : `breaks ${cross > 0 ? '← left' : 'right →'}`}</Text>
      </View>
      <View style={{ height: 14, borderRadius: 7, backgroundColor: C.greenSoft }}>
        <View style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 2, backgroundColor: C.line }} />
        <View style={{ position: 'absolute', left: `${50 + pos * 46}%`, top: -3, width: 20, height: 20, marginLeft: -10, borderRadius: 10, backgroundColor: C.green2 }} />
      </View>
      <View style={s.row}>
        <Text style={s.muted}>low left</Text>
        <Text style={s.muted}>low right</Text>
      </View>
    </Card>
  );
}

function round2(x: number) {
  return Math.round(x * 100) / 100;
}
