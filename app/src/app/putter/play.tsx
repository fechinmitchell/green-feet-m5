// Putter Control live screen: a dark, look-at-a-glance view of every stroke.
// Most of the time the player looks at the stick; this is the detail.
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { hub } from '../../ble/hub';
import { compareVersions } from '../../firmware/types';
import { FaceTrace, LIVE, Stat, TempoBar, TopDown } from '../../putter/Art';
import { syncStick, usePutterStick, useStrokes } from '../../putter/hooks';
import { faceWord, gradeFace, gradePath, gradeTempo, LAG_MAX, LAG_PUTTS, lagPoints, lagTarget, learnRoll, pathWord, putterStore, startOffsetCm, usePutter, verdict, type Drill, type Stroke } from '../../putter/model';
import { useStore } from '../../state/store';
import { fmtDist, fmtPaces, fmtRoll, PACE_M } from '../../state/units';
import { Screen } from '../../ui/kit';
import { useLayout } from '../../ui/layout';
import { C } from '../../ui/theme';

const LADDER = [3, 6, 9];
const TITLES: Record<Drill, string> = { free: 'Free putting', tempo: 'Tempo trainer', face: 'Square face', ladder: 'Distance ladder', lag: 'Lag putting game' };

function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: on ? LIVE.green : LIVE.panel }}>
      <Text style={{ color: on ? '#0E1F15' : '#fff', fontWeight: '800' }}>{label}</Text>
    </Pressable>
  );
}

export default function PutterPlay() {
  const { mode: m } = useLocalSearchParams<{ mode?: string }>();
  const mode: Drill = m === 'tempo' || m === 'face' || m === 'ladder' || m === 'lag' ? m : 'free';
  const nav = useNavigation();
  const p = usePutter();
  const stick = usePutterStick();
  const unit = useStore().settings.distUnit;
  const { width } = useLayout();
  const w = Math.min(width - 32, 640);
  const hand = p.hand ?? 'R';
  const demo = stick?.kind === 'demo';
  const view = p.view ?? 'phone';
  const [rung, setRung] = useState(0);
  const [lagT, setLagT] = useState(() => lagTarget());
  const [gameStart, setGameStart] = useState(() => Date.now());
  const target = mode === 'ladder' ? LADDER[rung] : mode === 'lag' ? lagT : undefined;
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
      if (s.drill === 'lag') setLagT((x) => lagTarget(x));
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
      hub.putterSend('pgame:0');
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

  // lag game: newest first, this game only
  const game = shots.filter((s) => s.drill === 'lag' && s.at >= gameStart).slice(-LAG_PUTTS);
  const gamePts = game.map((s) => lagPoints(s.actualM ?? s.rollM, s.targetM ?? 0));
  const score = gamePts.reduce((a, b) => a + b, 0);
  const gameOver = game.length >= LAG_PUTTS;
  useEffect(() => {
    if (gameOver && score > (putterStore.get().lagBest ?? 0)) putterStore.set({ lagBest: score });
  }, [gameOver, score]);
  // the stick shows the next distance and the score: "pgame:<target x10>,<putts>,<score>,<of>"
  useEffect(() => {
    if (!stick) return;
    hub.putterSend(mode === 'lag' ? `pgame:${gameOver ? 0 : Math.round(lagT * 10)},${game.length},${score},${LAG_PUTTS}` : 'pgame:0');
  }, [stick, mode, lagT, game.length, score, gameOver]);
  function newGame() {
    setGameStart(Date.now());
    setLagT((x) => lagTarget(x));
  }

  function tellDistance(m: number) {
    if (!last) return;
    learnRoll(last, m);
    putterStore.updateStroke(last.at, { actualM: m });
    setShots((list) => list.map((s) => (s.at === last.at ? { ...s, actualM: m } : s)));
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
              <Chip key={d} label={fmtRoll(d, unit)} on={i === rung} onPress={() => setRung(i)} />
            ))}
          </View>
        )}

        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
          <Text style={{ color: LIVE.text, fontWeight: '700', marginRight: 4 }}>Show it on</Text>
          <Chip label="Phone" on={view === 'phone'} onPress={() => putterStore.set({ view: 'phone' })} />
          <Chip label="Stick" on={view === 'stick'} onPress={() => putterStore.set({ view: 'stick' })} />
        </View>

        {mode === 'lag' && (
          <View style={{ backgroundColor: LIVE.panel, borderRadius: 14, padding: 14, gap: 8 }}>
            {gameOver ? (
              <>
                <Text style={{ color: LIVE.text, fontSize: 12, fontWeight: '800', letterSpacing: 1 }}>GAME OVER</Text>
                <Text style={{ color: '#fff', fontSize: 30, fontWeight: '800' }}>
                  {score} <Text style={{ color: LIVE.text, fontSize: 18 }}>of {LAG_MAX}</Text>
                </Text>
                <Text style={{ color: LIVE.text }}>{score >= (p.lagBest ?? 0) ? 'Your best yet.' : `Your best is ${p.lagBest}.`} {score >= 24 ? 'Superb pace.' : score >= 16 ? 'Solid lagging.' : 'Work on the backswing length for each distance.'}</Text>
                <Chip label="Play again" on onPress={newGame} />
              </>
            ) : (
              <>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ color: LIVE.text, fontSize: 12, fontWeight: '800', letterSpacing: 1 }}>PUTT {game.length + 1} OF {LAG_PUTTS}</Text>
                  <Text style={{ color: LIVE.text, fontSize: 12, fontWeight: '800', letterSpacing: 1 }}>SCORE {score}{p.lagBest ? ` · BEST ${p.lagBest}` : ''}</Text>
                </View>
                <Text style={{ color: '#fff', fontSize: 34, fontWeight: '800' }}>{fmtRoll(lagT, unit)}</Text>
                <Text style={{ color: LIVE.text }}>Pace out {fmtPaces(lagT)} from a hole and putt to it. 3 points inside half a pace, 2 inside a pace, 1 inside two.</Text>
              </>
            )}
            {game.length ? (
              <View style={{ flexDirection: 'row', gap: 4 }}>
                {Array.from({ length: LAG_PUTTS }, (_, i) => gamePts[game.length - 1 - i]).map((pt, i) => (
                  <View key={i} style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: pt == null ? LIVE.line : pt >= 2 ? LIVE.green : pt === 1 ? LIVE.amber : '#C8402F' }} />
                ))}
              </View>
            ) : null}
            {last && last.drill === 'lag' && last.targetM ? (
              <Text style={{ color: '#fff' }}>
                Last: {fmtPaces(last.targetM)} asked, {fmtPaces(actual ?? last.rollM)} {actual ? '(you said)' : '(estimate)'} · {Math.abs((actual ?? last.rollM) - last.targetM) < 0.25 ? 'spot on' : (actual ?? last.rollM) < last.targetM ? 'short' : 'long'} · +{lagPoints(actual ?? last.rollM, last.targetM)}
              </Text>
            ) : null}
          </View>
        )}

        {view === 'stick' ? (
          <View style={{ backgroundColor: LIVE.panel, borderRadius: 14, padding: 16, gap: 8 }}>
            <Text style={{ color: '#fff', fontSize: 18, fontWeight: '800' }}>Stick mode: watch the stick</Text>
            <Text style={{ color: LIVE.text }}>Put the phone in your pocket. Every putt shows on the stick{mode === 'lag' ? ', with the next distance and your score' : ''}, and still saves here.</Text>
            {!demo && stick.fw && /^\d/.test(stick.fw) && compareVersions(stick.fw, '1.9.0') < 0 ? (
              <Pressable onPress={() => router.push({ pathname: '/stick-firmware', params: { from: 'putter', stick: stick.id } })}>
                <Text style={{ color: LIVE.amber, fontWeight: '700' }}>This stick is on v{stick.fw}. Update its firmware to see paces{mode === 'lag' ? ' and the game' : ''} on the stick ›</Text>
              </Pressable>
            ) : null}
            <Text style={{ color: '#fff', fontSize: 15 }}>
              {shots.length ? `${shots.length} putts so far · last ${shots[0].tempo.toFixed(1)}:1, face ${Math.abs(shots[0].face).toFixed(1)}° ${faceWord(shots[0].face)}, ${fmtPaces(shots[0].actualM ?? shots[0].rollM)}` : 'No putts yet.'}
            </Text>
          </View>
        ) : (
          <>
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
                  <Stat dark label="ROLL" value={fmtPaces(actual ?? last.rollM)} sub={`${unit === 'ft' ? `${fmtDist(actual ?? last.rollM, unit)} · ` : ''}${actual ? 'you said' : 'estimate'}`} />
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
          </>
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
