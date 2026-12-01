// How to read a putt: the Fall Line Read in four steps, with sticks or by feel.
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useReady } from '../state/hooks';
import { useStore } from '../state/store';
import { FallLineArt, FeetArt, HillArt, SticksArt } from '../ui/Art';
import { Icon, type IconName } from '../ui/Icon';
import { PutterSpot } from '../ui/PutterSpot';
import { Button, Card, Chips, Grid, H1, P, Screen } from '../ui/kit';
import { useLayout } from '../ui/layout';
import { C } from '../ui/theme';

type Mode = 'sticks' | 'feel';

const STEPS: {
  key: string;
  icon: IconName;
  title: string;
  art: ReactNode;
  text: Record<Mode, string>;
}[] = [
  {
    key: 'find',
    icon: 'compass-outline',
    title: 'Find the fall line',
    art: <FallLineArt size={140} />,
    text: {
      sticks: 'Look at the whole green and picture where water would run off. That is the fall line, and the putt will curve toward it. The sticks will tell you how much.',
      feel: 'Look at the whole green and picture where water would run off. That is the fall line, and the putt will curve toward it. Walk to the low side of your line, halfway, to see it best.',
    },
  },
  {
    key: 'feel',
    icon: 'shoe-print',
    title: 'Feel the tilt',
    art: <FeetArt size={140} />,
    text: {
      sticks: 'Walk to halfway and straddle the line, facing the hole. Stand still and press A on a stick. The sticks measure the tilt across the line and the hill along it, in about two seconds.',
      feel: 'Walk to halfway and straddle the line, facing the hole. Close your eyes for five seconds. The heavier foot is the low side. Rate it: Flat, Gentle, Moderate, Strong or Severe.',
    },
  },
  {
    key: 'factor',
    icon: 'speedometer',
    title: 'Factor pace and hill',
    art: <HillArt size={140} />,
    text: {
      sticks: 'Set the green speed before you read. Faster greens and downhill putts break more; uphill putts break less. The app does this maths for you.',
      feel: 'Notice if the putt is uphill or downhill and how quick the green is. Faster greens and downhill putts break more; uphill putts break less. The app does this maths for you.',
    },
  },
  {
    key: 'fix',
    icon: 'target',
    title: 'Fix the start line',
    art: <PutterSpot cups={1.5} balls={2} highSide="right" />,
    text: {
      sticks: 'The app tells you how many cups to start outside the hole, and a spot by your putter. Lay your putter from the ball toward the hole and roll the ball over that spot at dying pace.',
      feel: 'From your feel, the app gives a start line in cups and a spot by your putter. Lay your putter from the ball toward the hole and roll the ball over that spot at dying pace.',
    },
  },
];

export default function Guide() {
  const { calibration } = useStore();
  const ready = useReady(calibration);
  const [mode, setMode] = useState<Mode>('feel');
  const { wide } = useLayout();
  return (
    <Screen width="wide">
      <H1>The Fall Line Read</H1>
      <P muted>Four steps, about twenty seconds on the green. Pick how you are reading today.</P>
      <Chips
        value={mode}
        onChange={setMode}
        options={[
          { value: 'feel', label: 'By feel' },
          { value: 'sticks', label: 'With sticks' },
        ]}
      />
      {mode === 'sticks' && (
        <Card tone="good" style={wide ? { flexDirection: 'row', alignItems: 'center' } : undefined}>
          <View style={wide ? { width: 200 } : undefined}>
            <SticksArt size={110} />
          </View>
          <View style={wide ? { flex: 1 } : undefined}>
            <P>Clip one stick on each shoe, then connect and calibrate them once per session. Calibrating takes about thirty seconds.</P>
          </View>
        </Card>
      )}
      <Grid cols={2}>
        {STEPS.map((st, i) => (
          <Card key={st.key} style={{ flexGrow: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  backgroundColor: C.green,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ color: '#fff', fontWeight: '800' }}>{i + 1}</Text>
              </View>
              <Text
                style={{
                  fontSize: 20,
                  fontWeight: '800',
                  color: C.ink,
                  flex: 1,
                }}
              >
                {st.title}
              </Text>
              <Icon name={st.icon} size={24} color={C.green2} />
            </View>
            {st.art}
            <P>{st.text[mode]}</P>
          </Card>
        ))}
      </Grid>
      <View style={wide ? { flexDirection: 'row', gap: 14 } : { gap: 12 }}>
        <View style={wide ? { flex: 1 } : undefined}>
          {mode === 'sticks' ? (
            <Button kind="primary" title={ready ? 'Read a putt with sticks' : 'Connect my sticks'} onPress={() => router.push(ready ? '/read' : '/sticks')} />
          ) : (
            <Button kind="primary" title="Read a putt by feel" onPress={() => router.push('/feel')} />
          )}
        </View>
        <View style={wide ? { flex: 1 } : undefined}>
          <Button title="Take the full course" sub="Lessons and drills for each step" onPress={() => router.push('/learn')} />
        </View>
      </View>
    </Screen>
  );
}
