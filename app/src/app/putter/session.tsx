// Putter Control: one session in detail (the last one, or any from the list on the home screen).
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { hub } from '../../ble/hub';
import { FaceDots, Stat } from '../../putter/Art';
import { allSessions, faceWord, gradeFace, gradeTempo, lastSession, pathWord, putterStore, sessionInsight, stats, usePutter } from '../../putter/model';
import { useStore } from '../../state/store';
import { fmtDist, fmtPaces, fmtSmall } from '../../state/units';
import { Button, Card, P, Screen, s } from '../../ui/kit';
import { useLayout } from '../../ui/layout';
import { SectionTitle } from '../../ui/Tiles';
import { C } from '../../ui/theme';

/** Back to the Putter Control home, wherever this screen was opened from. */
function toPutterHome() {
  if (router.canDismiss()) router.dismissTo('/putter');
  else router.replace('/putter');
}

export default function PutterSession() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const p = usePutter();
  const [confirm, setConfirm] = useState(false);
  const unit = useStore().settings.distUnit;
  const { width } = useLayout();
  const w = Math.min(width - 32, 640);
  const picked = id ? allSessions(p).find((x) => x.id === Number(id)) : undefined;
  const list = id ? (picked?.strokes ?? []) : lastSession(p);
  const isLatest = !id || allSessions(p)[0]?.id === Number(id);
  const st = stats(list);
  const ins = sessionInsight(list, p.tempoGoal);

  if (!list.length)
    return (
      <Screen>
        <P muted>{id ? 'This session has been deleted.' : 'No putts yet. Your sessions show up here.'}</P>
        <Button title="Start putting" kind="primary" onPress={() => router.replace({ pathname: '/putter/play', params: { mode: 'free' } })} />
        <Button title="Back to Putter Control" onPress={toPutterHome} />
      </Screen>
    );

  // stroke length for each distance it rolled (0.5 m buckets), so the player learns their backswing scale
  const buckets = new Map<number, number[]>();
  list.forEach((x) => {
    const d = Math.round((x.actualM ?? x.rollM) / 0.45) * 0.45; // half-pace buckets
    if (d > 0) buckets.set(d, [...(buckets.get(d) ?? []), x.backM]);
  });
  const scale = [...buckets.entries()].sort((a, b) => a[0] - b[0]).map(([d, b]) => ({ d, back: (b.reduce((x, y) => x + y, 0) / b.length) * 100, n: b.length }));
  const maxBack = Math.max(10, ...scale.map((x) => x.back));
  const when = new Date(list[0].at);

  return (
    <Screen>
      <Text style={s.muted}>
        {when.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}, {when.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })} · {list.length} putts{list.some((x) => x.demo) ? ' · demo' : ''}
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
                <Text style={{ width: 74, fontWeight: '800', color: C.ink }}>{fmtPaces(x.d)}</Text>
                <View style={{ flex: 1, height: 12, backgroundColor: C.bg, borderRadius: 6 }}>
                  <View style={{ width: `${(x.back / maxBack) * 100}%`, height: 12, borderRadius: 6, backgroundColor: C.green2 }} />
                </View>
                <Text style={{ width: 56, textAlign: 'right', color: C.muted }}>{fmtSmall(x.back, unit)}</Text>
              </View>
            ))}
            <Text style={s.muted}>Average backswing for putts that rolled each distance (1 pace = 0.9 m). A steady ladder means a repeatable pace stroke.</Text>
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
            <Text style={{ width: 70, textAlign: 'right', color: C.ink }}>{fmtPaces(x.actualM ?? x.rollM)}</Text>
          </View>
        ))}
      </Card>

      <Button title="Done · back to Putter Control" kind="primary" onPress={toPutterHome} />
      {isLatest ? (
        <Button
          title="Start a new session"
          onPress={() => {
            putterStore.newSession();
            hub.putterSend('psession:0');
            router.replace({ pathname: '/putter/play', params: { mode: 'free' } });
          }}
        />
      ) : null}
      {confirm ? (
        <Card tone="bad">
          <Text style={{ fontSize: 16, fontWeight: '800', color: C.ink }}>Delete these {list.length} putts?</Text>
          <P>They come out of your history and your averages. This can’t be undone.</P>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Button title="Keep it" onPress={() => setConfirm(false)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                title="Delete"
                kind="danger"
                onPress={() => {
                  putterStore.deleteSession(id ? Number(id) : list[0].at);
                  toPutterHome();
                }}
              />
            </View>
          </View>
        </Card>
      ) : (
        <Button title="Delete this session" sub="For test putts you don’t want to keep" kind="ghost" onPress={() => setConfirm(true)} />
      )}
      <P muted>Face and path are measured from where your putter pointed at address. Roll is an estimate unless you told it how far the putt went.</P>
    </Screen>
  );
}
