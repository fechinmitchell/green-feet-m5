// Putter Control: the last session in detail.
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { hub } from '../../ble/hub';
import { FaceDots, Stat } from '../../putter/Art';
import { faceWord, gradeFace, gradeTempo, lastSession, pathWord, putterStore, sessionInsight, stats, usePutter } from '../../putter/model';
import { useStore } from '../../state/store';
import { fmtDist, fmtSmall } from '../../state/units';
import { Button, Card, P, Screen, s } from '../../ui/kit';
import { useLayout } from '../../ui/layout';
import { SectionTitle } from '../../ui/Tiles';
import { C } from '../../ui/theme';

export default function PutterSession() {
  const p = usePutter();
  const unit = useStore().settings.distUnit;
  const { width } = useLayout();
  const w = Math.min(width - 32, 640);
  const list = lastSession(p);
  const st = stats(list);
  const ins = sessionInsight(list, p.tempoGoal);

  if (!list.length)
    return (
      <Screen>
        <P muted>No putts yet. Your sessions show up here.</P>
        <Button title="Start putting" kind="primary" onPress={() => router.replace({ pathname: '/putter/play', params: { mode: 'free' } })} />
      </Screen>
    );

  // stroke length for each distance it rolled (0.5 m buckets), so the player learns their backswing scale
  const buckets = new Map<number, number[]>();
  list.forEach((x) => {
    const d = Math.round((x.actualM ?? x.rollM) * 2) / 2;
    if (d > 0) buckets.set(d, [...(buckets.get(d) ?? []), x.backM]);
  });
  const scale = [...buckets.entries()].sort((a, b) => a[0] - b[0]).map(([d, b]) => ({ d, back: (b.reduce((x, y) => x + y, 0) / b.length) * 100, n: b.length }));
  const maxBack = Math.max(10, ...scale.map((x) => x.back));
  const when = new Date(list[0].at);

  return (
    <Screen>
      <Text style={s.muted}>
        {when.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })} · {list.length} putts{list.some((x) => x.demo) ? ' · demo' : ''}
      </Text>
      <Card tone="good">
        <Text style={{ fontSize: 19, fontWeight: '800', color: C.ink }}>{ins.title}</Text>
        <P>{ins.text}</P>
      </Card>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Stat label="TEMPO" value={`${st.tempo.toFixed(1)}:1`} sub={`± ${st.tempoSd.toFixed(2)} putt to putt`} grade={gradeTempo(st.tempo, p.tempoGoal)} />
        <Stat label="FACE" value={`±${st.faceSd.toFixed(1)}°`} sub={`${st.square} of ${st.n} within 1°`} grade={gradeFace(st.faceSd)} />
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Stat label="AVERAGE FACE" value={`${Math.abs(st.face).toFixed(1)}°`} sub={faceWord(st.face)} />
        <Stat label="PATH" value={`${Math.abs(st.path).toFixed(1)}°`} sub={pathWord(st.path)} />
      </View>

      <SectionTitle>FACE AT IMPACT, EVERY PUTT</SectionTitle>
      <Card style={{ padding: 8 }}>
        <FaceDots strokes={list} width={w - 34} />
      </Card>

      {scale.length > 1 && (
        <>
          <SectionTitle>YOUR BACKSWING FOR EACH DISTANCE</SectionTitle>
          <Card>
            {scale.map((x) => (
              <View key={x.d} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Text style={{ width: 54, fontWeight: '800', color: C.ink }}>{fmtDist(x.d, unit)}</Text>
                <View style={{ flex: 1, height: 12, backgroundColor: C.bg, borderRadius: 6 }}>
                  <View style={{ width: `${(x.back / maxBack) * 100}%`, height: 12, borderRadius: 6, backgroundColor: C.green2 }} />
                </View>
                <Text style={{ width: 56, textAlign: 'right', color: C.muted }}>{fmtSmall(x.back, unit)}</Text>
              </View>
            ))}
            <Text style={s.muted}>Average backswing for putts that rolled each distance. A steady ladder means a repeatable pace stroke.</Text>
          </Card>
        </>
      )}

      <SectionTitle>EVERY PUTT</SectionTitle>
      <Card>
        {[...list].reverse().slice(0, 40).map((x, i) => (
          <View key={x.at} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 }}>
            <Text style={{ width: 28, color: C.muted }}>{list.length - i}</Text>
            <Text style={{ width: 52, color: C.ink }}>{x.tempo.toFixed(1)}:1</Text>
            <Text style={{ width: 80, color: gradeFace(x.face) === 'good' ? C.green2 : '#B7791F' }}>
              {Math.abs(x.face).toFixed(1)}° {faceWord(x.face)}
            </Text>
            <Text style={{ width: 48, color: C.ink }}>{x.path >= 0 ? '+' : '−'}{Math.abs(x.path).toFixed(1)}°</Text>
            <Text style={{ width: 58, textAlign: 'right', color: C.ink }}>{fmtDist(x.actualM ?? x.rollM, unit)}</Text>
          </View>
        ))}
      </Card>

      <Button
        title="Start a new session"
        onPress={() => {
          putterStore.set({ sessionStart: Date.now() });
          hub.putterSend('psession:0');
          router.replace({ pathname: '/putter/play', params: { mode: 'free' } });
        }}
      />
      <P muted>Face and path are measured from where your putter pointed at address. Roll is an estimate unless you told it how far the putt went.</P>
    </Screen>
  );
}
