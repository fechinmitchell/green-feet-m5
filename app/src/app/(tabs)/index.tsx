import { Link, router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { SPEEDS } from '../../core';
import { nextStep } from '../../learn/progress';
import { useHub, useReady } from '../../state/hooks';
import { store, useStore, type Speed } from '../../state/store';
import { B, Card, Chips, P, Screen, s } from '../../ui/kit';
import { C, R } from '../../ui/theme';

export default function Home() {
  const hub = useHub();
  const state = useStore();
  const { settings, calibration } = state;
  const ready = useReady(calibration);
  const next = nextStep(state);
  const sticks = hub.sticks.length;
  const calibrated = (['L', 'R'] as const).filter((x) => calibration[x]).length;
  const learnFirst = settings.path === 'learn';

  const quick = (
    <Tile key="quick" title="Quick Read" text={ready ? 'Stand halfway, press a stick, get your start line.' : 'Pair and calibrate your sticks first.'} big={!learnFirst} onPress={() => router.push(ready ? '/read' : sticks ? '/calibrate' : '/sticks')} />
  );
  const learn = <Tile key="learn" title="Learn" text={`Next: ${next.title}`} big={learnFirst} onPress={() => router.push('/learn')} />;

  return (
    <Screen>
      {learnFirst ? [learn, quick] : [quick, learn]}

      <Card>
        <B>Today’s practice</B>
        <Chips
          value={settings.session}
          onChange={(session) => store.setSettings({ session })}
          options={[
            { value: 'green', label: 'Practice green' },
            { value: 'round', label: 'Practice round' },
          ]}
        />
        <Text style={s.muted}>Green speed</Text>
        <Chips value={settings.speed} onChange={(speed: Speed) => store.setSettings({ speed })} options={(Object.keys(SPEEDS) as Speed[]).map((k) => ({ value: k, label: SPEEDS[k].label }))} />
      </Card>

      <Card>
        <View style={s.row}>
          <B>Sticks</B>
          <Link href="/sticks" style={{ color: C.green, fontWeight: '700' }}>
            {sticks ? 'Manage' : 'Pair'}
          </Link>
        </View>
        <P muted>
          {sticks ? `${hub.connected.length} of ${sticks} awake${hub.demo ? ' (demo)' : ''} · ` : 'None paired yet · '}
          {calibrated ? `${calibrated} calibrated` : 'not calibrated'}
        </P>
        {sticks > 0 && (
          <Link href="/calibrate" style={{ color: C.green, fontWeight: '700' }}>
            Calibrate (once per session)
          </Link>
        )}
      </Card>
      <P muted>Practice only. Never use Green Feet in a match or competition.</P>
    </Screen>
  );
}

function Tile({ title, text, big, onPress }: { title: string; text: string; big: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [{ backgroundColor: big ? C.green : C.card, borderRadius: R, padding: big ? 22 : 16, borderWidth: big ? 0 : 1, borderColor: C.line, gap: 6, opacity: pressed ? 0.8 : 1 }]}>
      <Text style={{ fontSize: big ? 28 : 20, fontWeight: '800', color: big ? '#fff' : C.ink }}>{title}</Text>
      <Text style={{ fontSize: 15, color: big ? '#DDEBE1' : C.muted }}>{text}</Text>
    </Pressable>
  );
}
