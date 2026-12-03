// Putter Control set-up: hand + clip on, twirl, hold square, three test putts.
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { hub } from '../../ble/hub';
import { MountArt } from '../../putter/Art';
import { syncStick, useCalPackets, usePutterStick, useStrokes } from '../../putter/hooks';
import { learnRoll, putterStore, rollFor, usePutter, type Hand, type Stroke } from '../../putter/model';
import { B, Button, Card, Chips, H1, Meter, P, Screen, Stepper, s } from '../../ui/kit';
import { useLayout } from '../../ui/layout';
import { C } from '../../ui/theme';

const TEE_M = 0.25; // backswing to a tee this far behind the ball
const STEPS = ['Clip it on', 'Twirl it', 'Hold it square', 'Three test putts'];

export default function PutterSetup() {
  const p = usePutter();
  const stick = usePutterStick();
  const { width } = useLayout();
  const [step, setStep] = useState(0);
  const [hand, setHand] = useState<Hand | null>(p.hand ?? stick?.putterHand ?? null);
  const [pct, setPct] = useState(0);
  const [msg, setMsg] = useState('');
  const [square, setSquare] = useState<{ lie: number; aim: number } | null>(null);
  const [tests, setTests] = useState<{ stroke: Stroke; actual: number }[]>([]);
  const stepRef = useRef(step);
  stepRef.current = step;
  const demo = stick?.kind === 'demo';

  useEffect(() => {
    hub.putterSend('pmode:1');
    if (p.hand) hub.putterSend(`phand:${p.hand}`);
  }, [stick]);

  useEffect(() => {
    setPct(0);
    setMsg('');
    if (step === 1) hub.putterSend('pcal:twirl');
    if (step === 2) hub.putterSend('pcal:square');
    if (step === 3) {
      syncStick();
      hub.putterSend('pstart');
    }
  }, [step]);
  useEffect(() => () => void hub.putterSend('pcal:cancel'), []);

  useCalPackets((c) => {
    const st = stepRef.current;
    if (c.stage === 9) setMsg(st === 1 ? 'That wobbled. Roll the grip back and forth in your fingers, putter upright, and keep going.' : 'Hold the putter as you would at address, shaft leaning toward you, and keep still.');
    if ((st === 1 && c.stage === 1) || (st === 2 && c.stage === 3)) setPct(c.pct / 100);
    if (st === 1 && c.stage === 2) setStep(2);
    if (st === 2 && c.stage === 4) {
      setSquare({ lie: c.lie, aim: c.aim });
      putterStore.set({ setupAt: Date.now(), lie: c.lie });
      setStep(3);
    }
  });

  // step 4: each test putt asks how far it went
  const { last } = useStrokes({ drill: 'free', demo: !!demo, onStroke: (s) => stepRef.current === 3 && setTests((t) => (t.length < 3 ? [...t, { stroke: s, actual: Math.round(rollFor(s.speed) * 10) / 10 }] : t)) });

  function finishTests() {
    if (tests.length) {
      // pivot length: the backswing went to the tee
      const ratios = tests.map((t) => TEE_M / Math.max(0.05, t.stroke.backM));
      const k = ratios.reduce((a, b) => a + b, 0) / ratios.length;
      if (k > 0.6 && k < 1.6) putterStore.set({ rp: Math.min(2, Math.max(0.6, putterStore.get().rp * k)) });
      tests.forEach((t) => {
        learnRoll(t.stroke, t.actual);
        putterStore.updateStroke(t.stroke.at, { actualM: t.actual });
      });
    }
    syncStick();
    router.replace({ pathname: '/putter/play', params: { mode: 'free' } });
  }

  if (!stick)
    return (
      <Screen>
        <Card>
          <P>Connect the stick for your putter first (either of your two), or try the demo putter.</P>
          <Button title="Connect a stick" kind="primary" onPress={() => router.replace('/putter/connect')} />
          <Button title="Try the demo" onPress={() => hub.startPutterDemo()} />
        </Card>
      </Screen>
    );

  return (
    <Screen>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {STEPS.map((_, i) => (
          <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i <= step ? C.green2 : C.line }} />
        ))}
      </View>
      <H1>{`${step + 1} · ${STEPS[step]}`}</H1>

      {step === 0 && (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Text style={[s.p, { fontWeight: '700' }]}>I putt</Text>
            <Chips
              value={hand}
              options={[
                { value: 'R' as Hand, label: 'Right-handed' },
                { value: 'L' as Hand, label: 'Left-handed' },
              ]}
              onChange={(h) => {
                setHand(h);
                putterStore.set({ hand: h });
                hub.putterSend(`phand:${h}`);
              }}
            />
          </View>
          {hand && (
            <>
              <P muted>Clamp the mount on the shaft just under the grip, so the case sits flat on the shaft with its screen facing out toward the ball. The stick shows an arrow: turn it until the arrow (and the USB-C end) points at the hole, then tighten the screw.</P>
              <Card style={{ padding: 8 }}>
                <MountArt hand={hand} width={Math.min(width - 50, 520)} />
              </Card>
              <Card tone="warn">
                <P>
                  <B>One mount suits both hands.</B> {hand === 'L' ? 'For you the screw end sits on your left, away from the hole.' : 'For you the screw end sits on your right, away from the hole.'} Wrap one turn of electrical tape where it clamps, then finger tight is plenty.
                </P>
              </Card>
              <Button title="It’s on" kind="primary" onPress={() => setStep(1)} />
            </>
          )}
        </>
      )}

      {step === 1 && (
        <Card>
          <P>Hold the putter upright by the grip, head just off the ground, and roll the grip back and forth between your fingers for a few seconds. The stick learns exactly where your shaft runs.</P>
          <Meter frac={pct} />
          <Text style={s.muted}>{pct > 0 ? `Finding your shaft… ${Math.round(pct * 100)}%` : 'Start twirling.'}</Text>
          {msg ? <Text style={{ color: C.flag }}>{msg}</Text> : null}
        </Card>
      )}

      {step === 2 && (
        <Card>
          <P>Set the face square to a straight line (a chalk line or the edge of a mat), take your normal address with the shaft upright from face on, and hold still.</P>
          <Meter frac={pct} />
          <Text style={s.muted}>{pct > 0 ? 'Hold still…' : 'Waiting for you to settle.'}</Text>
          {msg ? <Text style={{ color: C.flag }}>{msg}</Text> : null}
        </Card>
      )}

      {step === 3 && (
        <>
          {square && (
            <Card tone="good">
              <P>
                Set. Your putter sits at a <B>{square.lie.toFixed(0)}° lie</B>
                {square.aim > 2 ? `, and the stick is turned ${square.aim.toFixed(0)}° from your face. That’s fine: it measures from your address.` : '.'}
              </P>
            </Card>
          )}
          <P>Push a tee in 25 cm behind a ball. Take the putter back to the tee and roll the putt. After each one, pace off how far it went and set it here. Three putts tune the backswing length and the roll estimate.</P>
          {tests.map((t, i) => (
            <Card key={t.stroke.at}>
              <Stepper
                label={`Putt ${i + 1} went`}
                value={`${t.actual.toFixed(1)} m`}
                onMinus={() => setTests((all) => all.map((x, j) => (j === i ? { ...x, actual: Math.max(0.3, Math.round((x.actual - 0.1) * 10) / 10) } : x)))}
                onPlus={() => setTests((all) => all.map((x, j) => (j === i ? { ...x, actual: Math.round((x.actual + 0.1) * 10) / 10 } : x)))}
              />
              <Text style={s.muted}>
                Back {Math.round(t.stroke.backM * 100)} cm · tempo {t.stroke.tempo.toFixed(1)}:1 · face {Math.abs(t.stroke.face).toFixed(1)}° {t.stroke.face >= 0 ? 'open' : 'shut'}
              </Text>
            </Card>
          ))}
          {tests.length < 3 && <Text style={[s.muted, { textAlign: 'center' }]}>{tests.length ? `${3 - tests.length} to go…` : 'Waiting for your first putt… (press A on the stick if it still shows the arrow)'}</Text>}
          <Button title={tests.length >= 3 ? 'Done' : 'Skip for now'} kind={tests.length >= 3 ? 'primary' : 'ghost'} onPress={finishTests} />
          {last && demo ? <Text style={s.muted}>Demo: putts arrive by themselves.</Text> : null}
        </>
      )}
    </Screen>
  );
}
