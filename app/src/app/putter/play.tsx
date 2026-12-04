// Putter Control live screen: a dark, look-at-a-glance view of every stroke.
// Most of the time the player looks at the stick; this is the detail.
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { hub } from '../../ble/hub';
import { FaceTrace, LIVE, Stat, TempoBar, TopDown } from '../../putter/Art';
import { syncStick, usePutterStick, useStrokes } from '../../putter/hooks';
import { faceWord, gradeFace, gradePath, gradeTempo, learnRoll, pathWord, putterStore, startOffsetCm, usePutter, verdict, type Drill, type Stroke } from '../../putter/model';
import { useStore } from '../../state/store';
import { fmtDist, fmtPaces, PACE_M } from '../../state/units';
import { Screen } from '../../ui/kit';
import { useLayout } from '../../ui/layout';
import { C } from '../../ui/theme';

const LADDER = [3, 6, 9];
const TITLES: Record<Drill, string> = { free: 'Free putting', tempo: 'Tempo trainer', face: 'Square face', ladder: 'Distance ladder' };

function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: on ? LIVE.green : LIVE.panel }}>
      <Text style={{ color: on ? '#0E1F15' : '#fff', fontWeight: '800' }}>{label}</Text>
    </Pressable>
  );
}

export default function PutterPlay() {
  const { mode: m } = useLocalSearchParams<{ mode?: string }>();
  const mode: Drill = m === 'tempo' || m === 'face' || m === 'ladder' ? m : 'free';
  const nav = useNavigation();
  const p = usePutter();
  const stick = usePutterStick();
  const unit = useStore().settings.distUnit;
  const { width } = useLayout();
  const w = Math.min(width - 32, 640);
  const hand = p.hand ?? 'R';
  const demo = stick?.kind === 'demo';
  const [rung, setRung] = useState(0);
  const target = mode === 'ladder' ? LADDER[rung] : undefined;
  const [shots, setShots] = useState<Stroke[]>([]);
  const [actual, setActual] = useState<number | null>(null);

  useLayoutEffect(() => nav.setOptions({ title: TITLES[mode] }), [nav, mode]);

  const { live, path, last } = useStrokes({
    drill: mode,
    targetM: target,
    demo: !!demo,
    onStroke: (s) => {
      setShots((list) => [s, ...list].slice(0, 30));
      setActual(null);
    },
  });

  // Put the stick in putter mode for as long as this screen is open.
  useEffect(() => {
    if (!stick) return;
    hub.putterSend('pmode:1');
    syncStick();
    hub.putterSend('pstart');
    if (mode === 'tempo') {
      const down = 300;
      hub.putterSend(`metro:${Math.round(down * p.tempoGoal)},${down},2200`);
    }
    return () => {
      hub.putterSend('metro:0');
      hub.putterSend('pmode:0');
    };
  }, [stick, mode]);

  const phase = live?.phase ?? 'idle';
  const trail = useMemo(() => path.map((x) => x.theta), [path]);
  const ghost = useMemo(() => last?.trace?.map((x) => x.theta), [last]);

  // drills
  const faceRun = shots.filter((s) => s.drill === 'face').slice(0, 10);
  const faceScore = faceRun.filter((s) => Math.abs(s.face) <= 1).length;
  const ladderShots = shots.filter((s) => s.drill === 'ladder' && s.targetM === target);

  function tellDistance(m: number) {
    if (!last) return;
    learnRoll(last, m);
    putterStore.updateStroke(last.at, { actualM: m });
    setActual(m);
    syncStick();
  }

  if (!stick)
    return (
      <Screen>
        <View style={{ backgroundColor: LIVE.bg, borderRadius: 18, padding: 20, gap: 12 }}>
          <Text style={{ color: '#fff', fontSize: 18, fontWeight: '800' }}>No stick on the putter</Text>
          <Text style={{ color: LIVE.text }}>Connect your stick, or try the demo putter to see how it works.</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Chip label="Connect" on onPress={() => router.push('/putter/connect')} />
            <Chip label="Try the demo" onPress={() => hub.startPutterDemo()} />
          </View>
        </View>
      </Screen>
    );

  const status =
    phase === 'ready' ? 'Ready. Putt when you like.' : phase === 'back' ? 'Back…' : phase === 'through' ? 'Through…' : phase === 'follow' ? 'Hold the finish' : 'Set up to the ball and settle.';

  return (
    <Screen width="wide">
      <View style={{ backgroundColor: LIVE.bg, borderRadius: 18, padding: 14, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: phase === 'idle' ? LIVE.text : LIVE.green }} />
            <Text style={{ color: '#fff', fontWeight: '800' }}>{status}</Text>
          </View>
          <Text style={{ color: LIVE.text, fontSize: 12 }}>{demo ? 'DEMO' : `${hand === 'L' ? 'LEFT' : 'RIGHT'}-HANDED`}</Text>
        </View>

        {mode === 'ladder' && (
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <Text style={{ color: LIVE.text, fontWeight: '700' }}>Target</Text>
            {LADDER.map((d, i) => (
              <Chip key={d} label={`${fmtDist(d, unit)} · ${fmtPaces(d)}`} on={i === rung} onPress={() => setRung(i)} />
            ))}
          </View>
        )}

        <TopDown width={w - 28} height={Math.round(Math.min(300, (w - 28) * 0.55))} hand={hand} theta={live?.theta ?? 0} face={live?.face ?? 0} rp={p.rp} trail={trail} ghost={phase === 'idle' || phase === 'ready' ? ghost : undefined} phase={phase} />

        {phase === 'ready' && live ? (
          <Text style={{ color: LIVE.text, textAlign: 'center' }}>
            Shaft lean {Math.abs(live.lean).toFixed(1)}° {live.lean >= 0 ? 'toward the hole' : 'away from the hole'}
          </Text>
        ) : null}

        {last ? (
          <>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Stat dark label="TEMPO" value={`${last.tempo.toFixed(1)}:1`} sub={`${(last.backMs / 1000).toFixed(2)}s back`} grade={gradeTempo(last.tempo, p.tempoGoal)} />
              <Stat dark label="FACE" value={`${Math.abs(last.face).toFixed(1)}°`} sub={faceWord(last.face)} grade={gradeFace(last.face)} />
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Stat dark label="PATH" value={`${Math.abs(last.path).toFixed(1)}°`} sub={pathWord(last.path)} grade={gradePath(last.path)} />
              <Stat dark label="ROLL" value={fmtPaces(actual ?? last.rollM)} sub={`${fmtDist(actual ?? last.rollM, unit)} · ${actual ? 'you said' : 'estimate'}`} />
            </View>
            <TempoBar back={last.backMs} through={last.downMs} goal={p.tempoGoal} dark />
            <View style={{ backgroundColor: LIVE.panel, borderRadius: 14, padding: 12, gap: 8 }}>
              <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>{verdict(last, p.tempoGoal)}</Text>
              {Math.abs(last.face) > 0.3 ? (
                <Text style={{ color: LIVE.text }}>
                  From {fmtDist(target ?? 3, unit)}, that face starts the ball about {Math.abs(startOffsetCm(last.face, target ?? 3)).toFixed(0)} cm {(last.face > 0) === (hand === 'R') ? 'right' : 'left'} of where you aimed.
                </Text>
              ) : null}
              <Text style={{ color: LIVE.text, fontSize: 12, fontWeight: '800', letterSpacing: 1 }}>FACE THROUGH THE STROKE</Text>
              {last.trace?.length ? (
                <View style={{ backgroundColor: '#fff', borderRadius: 10, overflow: 'hidden' }}>
                  <FaceTrace trace={last.trace} width={w - 52} />
                </View>
              ) : <Text style={{ color: LIVE.text }}>Loading the stroke…</Text>}
              <Text style={{ color: LIVE.text, fontSize: 12, fontWeight: '800', letterSpacing: 1 }}>HOW FAR DID IT GO?</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {[...new Set([-1, -0.5, 0, 0.5, 1].map((d) => Math.max(0.5, Math.round((last.rollM / PACE_M) * 2) / 2 + d)))].map((n) => {
                  // half-pace steps around the estimate
                  const v = n * PACE_M;
                  return <Chip key={n} label={fmtPaces(v)} on={actual === v} onPress={() => tellDistance(v)} />;
                })}
              </View>
              <Text style={{ color: LIVE.text, fontSize: 12 }}>Pace it out and tap what it really rolled. Each answer tunes the roll estimate to your greens.</Text>
            </View>
          </>
        ) : (
          <Text style={{ color: LIVE.text, textAlign: 'center' }}>
            {demo ? 'Demo putts start in a moment.' : 'Hit a putt. If the stick still shows its arrow, press A to start.'}
          </Text>
        )}

        {mode === 'face' && (
          <View style={{ backgroundColor: LIVE.panel, borderRadius: 14, padding: 12, gap: 6 }}>
            <Text style={{ color: '#fff', fontWeight: '800' }}>
              Square face: {faceScore} of {faceRun.length} within 1° {faceRun.length >= 10 ? (faceScore >= 8 ? '· Great set!' : '· Go again') : `· ${10 - faceRun.length} to go`}
            </Text>
            <View style={{ flexDirection: 'row', gap: 4 }}>
              {Array.from({ length: 10 }, (_, i) => faceRun[faceRun.length - 1 - i]).map((s, i) => (
                <View key={i} style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: !s ? LIVE.line : Math.abs(s.face) <= 1 ? LIVE.green : LIVE.amber }} />
              ))}
            </View>
            {faceRun.length >= 10 ? <Chip label="Start again" onPress={() => setShots((l) => l.filter((s) => s.drill !== 'face'))} /> : null}
          </View>
        )}
        {mode === 'ladder' && target && (
          <View style={{ backgroundColor: LIVE.panel, borderRadius: 14, padding: 12, gap: 4 }}>
            <Text style={{ color: '#fff', fontWeight: '800' }}>
              {fmtPaces(target)}: {ladderShots.length} putts{ladderShots.length ? `, average ${fmtPaces(ladderShots.reduce((a, s) => a + (s.actualM ?? s.rollM), 0) / ladderShots.length)}` : ''}
            </Text>
            <Text style={{ color: LIVE.text }}>Aim to finish 30 to 45 cm past the hole. Tap how far each one went for a truer number.</Text>
          </View>
        )}
        {mode === 'tempo' && (
          <Text style={{ color: LIVE.text, textAlign: 'center' }}>
            The stick beeps at takeaway, at the top and at impact. Goal {p.tempoGoal} to 1.
          </Text>
        )}

        {shots.length > 1 && (
          <View style={{ gap: 4 }}>
            <Text style={{ color: LIVE.text, fontSize: 12, fontWeight: '800', letterSpacing: 1 }}>THIS SESSION</Text>
            {shots.slice(1, 6).map((s) => (
              <View key={s.at} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: LIVE.text }}>#{s.n}</Text>
                <Text style={{ color: '#fff' }}>{s.tempo.toFixed(1)}:1</Text>
                <Text style={{ color: gradeFace(s.face) === 'good' ? LIVE.green : LIVE.amber }}>
                  {Math.abs(s.face).toFixed(1)}° {faceWord(s.face)}
                </Text>
                <Text style={{ color: '#fff' }}>{fmtPaces(s.actualM ?? s.rollM)}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Finished"
        onPress={() => (shots.length ? router.replace('/putter/session') : router.canGoBack() ? router.back() : router.replace('/putter'))}
        style={({ pressed }) => ({ backgroundColor: C.green, borderRadius: 14, padding: 15, alignItems: 'center', marginTop: 12, opacity: pressed ? 0.85 : 1 })}
      >
        <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>{shots.length ? 'Finished · see the session' : 'Finished · back to Putter Control'}</Text>
      </Pressable>
    </Screen>
  );
}
