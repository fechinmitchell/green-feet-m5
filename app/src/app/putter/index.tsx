// Putter Control: home of the stroke trainer.
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { hub } from '../../ble/hub';
import { isSetUp } from '../../putter/hooks';
import { allSessions, LAG_MAX, lastSession, putterStore, stats, usePutter } from '../../putter/model';
import { useHub } from '../../state/hooks';
import { Icon, type IconName } from '../../ui/Icon';
import { Button, Card, P, Screen, s, shadow } from '../../ui/kit';
import { SectionTitle } from '../../ui/Tiles';
import { C, R } from '../../ui/theme';

function Drill({ icon, title, text, onPress }: { icon: IconName; title: string; text: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: R, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, opacity: pressed ? 0.85 : 1 }, shadow]}>
      <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: C.greenSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={24} color={C.green} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 16, fontWeight: '800', color: C.ink }}>{title}</Text>
        <Text style={s.muted}>{text}</Text>
      </View>
      <Icon name="chevron-right" size={24} color={C.muted} />
    </Pressable>
  );
}

export default function PutterHome() {
  const h = useHub();
  const p = usePutter();
  const stick = h.putterStick();
  const oldFirmware = !!stick && !stick.putter;
  const setUp = isSetUp(stick, p);
  const last = lastSession(p);
  const st = stats(last);
  const older = allSessions(p).filter((x) => !last.length || x.id !== last[0].at).slice(0, 12);

  const go = (mode: string) => router.push({ pathname: '/putter/play', params: { mode } });
  const start = (mode: string) => (!stick ? router.push('/putter/connect') : setUp ? go(mode) : router.push('/putter/setup'));

  return (
    <Screen>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: stick ? C.greenSoft : C.bg }}>
            <Icon name={stick ? 'bluetooth-connect' : 'bluetooth'} size={24} color={stick ? C.green : C.muted} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: C.ink }}>{stick ? (stick.kind === 'demo' ? 'Demo putter stick' : `Stick ${stick.id} on your putter`) : 'No putter stick connected'}</Text>
            <Text style={s.muted}>
              {oldFirmware
                ? 'This stick needs the latest firmware before it can go on a putter.'
                : stick
                  ? `${stick.battery != null ? `${stick.battery}% · ` : ''}${setUp ? (p.hand === 'L' ? 'set up, left-handed' : 'set up, right-handed') : 'not set up on a putter yet'}`
                  : 'Connect one stick. Either of your two will do.'}
            </Text>
          </View>
        </View>
        {!stick ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Button title="Connect a stick" kind="primary" onPress={() => router.push('/putter/connect')} />
            </View>
            <View style={{ flex: 1 }}>
              <Button title="Try the demo" onPress={() => hub.startPutterDemo()} />
            </View>
          </View>
        ) : oldFirmware ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Button title="Update its firmware" kind="primary" onPress={() => router.push({ pathname: '/stick-firmware', params: { from: 'putter', stick: stick.id } })} />
            </View>
            <View style={{ flex: 1 }}>
              <Button title="Change stick" kind="plain" onPress={() => router.push('/putter/connect')} />
            </View>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Button title={setUp ? 'Set up again' : 'Set up on your putter'} kind={setUp ? 'plain' : 'primary'} onPress={() => router.push('/putter/setup')} />
            </View>
            <View style={{ flex: 1 }}>
              <Button title="Change stick" kind="plain" onPress={() => router.push('/putter/connect')} />
            </View>
          </View>
        )}
      </Card>

      <Pressable accessibilityRole="button" accessibilityLabel="Start putting" onPress={() => start('free')} style={({ pressed }) => [{ backgroundColor: C.green, borderRadius: R + 4, padding: 18, gap: 6, opacity: pressed ? 0.9 : 1 }, shadow]}>
        <Text style={{ color: '#CFE3D6', fontSize: 13, fontWeight: '800', letterSpacing: 0.5 }}>FREE PUTTING</Text>
        <Text style={{ color: '#fff', fontSize: 24, fontWeight: '800' }}>Start putting</Text>
        <Text style={{ color: '#D5E6DA', fontSize: 14, lineHeight: 19 }}>Hit putts at your own pace. Every stroke shows on the stick as you go, with the detail here.</Text>
        <View style={{ backgroundColor: '#fff', borderRadius: 12, padding: 13, alignItems: 'center', marginTop: 8 }}>
          <Text style={{ color: C.green, fontWeight: '800', fontSize: 16 }}>{!stick ? 'Connect a stick  ▶' : setUp ? 'Go  ▶' : 'Set up first  ▶'}</Text>
        </View>
      </Pressable>

      <SectionTitle>WHILE YOU PUTT, SHOW IT ON</SectionTitle>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {(
          [
            ['phone', 'cellphone', 'Phone mode', 'The live picture and every number here.'],
            ['stick', 'watch', 'Stick mode', 'Phone in your pocket. Read it all on the stick.'],
          ] as const
        ).map(([v, icon, title, text]) => {
          const on = (p.view ?? 'phone') === v;
          return (
            <Pressable
              key={v}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => putterStore.set({ view: v })}
              style={{ flex: 1, padding: 12, gap: 4, borderRadius: R, borderWidth: 2, borderColor: on ? C.green : C.line, backgroundColor: on ? C.greenSoft : C.card }}
            >
              <Icon name={icon} size={22} color={on ? C.green : C.muted} />
              <Text style={{ fontWeight: '800', color: C.ink }}>{title}</Text>
              <Text style={s.muted}>{text}</Text>
            </Pressable>
          );
        })}
      </View>

      <SectionTitle>DRILLS</SectionTitle>
      <Drill icon="metronome" title="Tempo trainer" text={`The stick beeps a ${p.tempoGoal} to 1 rhythm. Match it.`} onPress={() => start('tempo')} />
      <Drill icon="target" title="Square face" text="Ten putts. Keep the face within 1° at impact." onPress={() => start('face')} />
      <Drill icon="stairs" title="Distance ladder" text="3, 6 and 9 paces. Roll each one the right length." onPress={() => start('ladder')} />
      <Drill icon="flag-variant" title="Lag putting game" text={`Ten putts to random distances in paces. Score up to ${LAG_MAX} on how close you finish.${p.lagBest ? ` Best ${p.lagBest}.` : ''}`} onPress={() => start('lag')} />

      <SectionTitle>{last.length ? `LAST SESSION · ${last.length} PUTTS` : 'LAST SESSION'}</SectionTitle>
      {last.length ? (
        <Pressable accessibilityRole="button" onPress={() => router.push('/putter/session')} style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1 }]}>
          <Card>
            <View style={{ flexDirection: 'row' }}>
              {[
                [`${st.tempo.toFixed(1)}:1`, 'tempo'],
                [`±${st.faceSd.toFixed(1)}°`, 'face'],
                [`${Math.abs(st.path).toFixed(1)}°`, st.path >= 0 ? 'path in-out' : 'path out-in'],
                [st.distErr != null ? `±${Math.round(st.distErr * 100)}%` : `${st.square}/${st.n}`, st.distErr != null ? 'distance' : 'square'],
              ].map(([v, l]) => (
                <View key={l} style={{ flex: 1, alignItems: 'center' }}>
                  <Text style={{ fontSize: 19, fontWeight: '800', color: C.ink }}>{v}</Text>
                  <Text style={{ fontSize: 11.5, color: C.muted }}>{l}</Text>
                </View>
              ))}
            </View>
            <Text style={[s.muted, { textAlign: 'center' }]}>See the session ›</Text>
          </Card>
        </Pressable>
      ) : (
        <P muted>Your sessions show up here.</P>
      )}

      {older.length ? (
        <>
          <SectionTitle>EARLIER SESSIONS</SectionTitle>
          <Card style={{ paddingVertical: 4 }}>
            {older.map((x, i) => {
              const d = new Date(x.id);
              const sx = stats(x.strokes);
              return (
                <Pressable
                  key={x.id}
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: '/putter/session', params: { id: String(x.id) } })}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderColor: C.line, opacity: pressed ? 0.7 : 1 })}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: '800', color: C.ink }}>
                      {d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}, {d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
                    </Text>
                    <Text style={s.muted}>
                      {x.strokes.length} putts · {sx.tempo.toFixed(1)}:1 · {sx.square}/{sx.n} square{x.strokes.some((y) => y.demo) ? ' · demo' : ''}
                    </Text>
                  </View>
                  <Icon name="chevron-right" size={22} color={C.muted} />
                </Pressable>
              );
            })}
            <Text style={[s.muted, { paddingVertical: 6 }]}>Open a session to see it or delete it.</Text>
          </Card>
        </>
      ) : null}
      <P muted>No compass in the stick, so face and path are measured from where your putter pointed at address. Roll is an estimate from putter speed and green speed, and gets better each time you tell it how far a putt went.</P>
    </Screen>
  );
}
