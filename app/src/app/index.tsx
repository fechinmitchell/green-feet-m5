import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MODULES } from '../learn/content';
import { moduleStatus, nextStep, feelScore } from '../learn/progress';
import { useHub, useReady } from '../state/hooks';
import { useStore } from '../state/store';
import { HeroArt } from '../ui/Art';
import { Icon } from '../ui/Icon';
import { Meter, s } from '../ui/kit';
import { MiniCard, NavCard, SectionTitle } from '../ui/Tiles';
import { C, R } from '../ui/theme';

export default function Home() {
  const hub = useHub();
  const state = useStore();
  const { settings, calibration, putts } = state;
  const ready = useReady(calibration);
  const next = nextStep(state);
  const passed = MODULES.filter((m) => moduleStatus(state, m.id).passed).length;
  const lessons = MODULES.reduce((a, m) => a + m.lessons.length, 0);
  const lessonsDone = MODULES.reduce((a, m) => a + moduleStatus(state, m.id).lessons, 0);
  const courseFrac = (lessonsDone + passed) / (lessons + MODULES.length);
  const feel = feelScore(state);
  const sticks = hub.sticks.length;
  const calibrated = (['L', 'R'] as const).filter((x) => calibration[x]).length;
  const learnFirst = settings.path === 'learn';

  const stickStatus = !sticks ? 'Not connected' : ready ? `Ready${hub.demo ? ' (demo)' : ''}` : calibrated ? 'Connected' : 'Needs calibrating';

  const learnCard = (
    <NavCard key="learn" icon="school" title="Learn to read greens" text={courseFrac >= 1 ? 'Course complete. Keep practising with Guess first.' : `Next: ${next.title}`} tone={learnFirst ? 'dark' : 'light'} onPress={() => router.push('/learn')}>
      <View style={{ marginTop: 6 }}>
        <Meter frac={courseFrac} />
      </View>
    </NavCard>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['left', 'right', 'bottom']}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        {/* Hero */}
        <View style={{ backgroundColor: '#163F28' }}>
          <View style={[s.column, { position: 'relative' }]}>
            <HeroArt height={230} />
            <SafeAreaView edges={['top']} style={{ position: 'absolute', left: 0, right: 0, top: 0, padding: 20 }}>
              <View style={s.row}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Icon name="shoe-print" size={22} color="#fff" />
                  <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800' }}>Green Feet</Text>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={() => router.push('/settings')} hitSlop={10}>
                  <Icon name="cog" size={24} color="#fff" />
                </Pressable>
              </View>
              <Text style={{ color: '#fff', fontSize: 30, fontWeight: '800', marginTop: 18, letterSpacing: -0.5, maxWidth: 260 }}>Read the green{'\n'}with your feet</Text>
              <Text style={{ color: '#D5E6DA', fontSize: 15, marginTop: 6 }}>{putts.length ? `${putts.length} ${putts.length === 1 ? 'putt' : 'putts'} read${feel != null ? ` · feel score ${feel}` : ''}` : 'Your practice green coach'}</Text>
            </SafeAreaView>
          </View>
        </View>

        <View style={[s.column, s.pad, { marginTop: -18 }]}>
          {learnFirst && learnCard}

          <SectionTitle>READ A PUTT</SectionTitle>
          <NavCard
            icon="shoe-print"
            title="Read with sticks"
            text={ready ? 'Stand halfway, press a stick, get your start line.' : 'Clip the sticks on your shoes. We’ll get them set up first.'}
            badge={ready ? 'READY' : undefined}
            tone={learnFirst ? 'light' : 'dark'}
            onPress={() => router.push(ready ? '/read' : sticks ? '/calibrate' : '/sticks')}
          />
          <NavCard icon="foot-print" title="Read by feel" text="No sticks? Feel the tilt through your feet and the app works out the start line." onPress={() => router.push('/feel')} />

          {!learnFirst && <SectionTitle>GET BETTER</SectionTitle>}
          {!learnFirst && learnCard}
          <NavCard icon="book-open-variant" title="How to read a putt" text="The four steps, with sticks or without, in two minutes." onPress={() => router.push('/guide')} />

          <SectionTitle>YOUR STICKS</SectionTitle>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Connect sticks"
            onPress={() => router.push('/sticks')}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: R + 4, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, opacity: pressed ? 0.85 : 1 })}
          >
            <Icon name={sticks ? 'bluetooth-connect' : 'bluetooth'} size={26} color={ready ? C.green : C.muted} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: C.ink }}>{stickStatus}</Text>
              <Text style={s.muted}>{sticks ? `${hub.connected.length} of ${sticks} awake · ${calibrated} of 2 calibrated` : 'Connect your sticks, or try the demo'}</Text>
            </View>
            <View style={{ backgroundColor: C.greenSoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}>
              <Text style={{ color: C.green, fontWeight: '800' }}>{sticks ? 'Manage' : 'Connect'}</Text>
            </View>
          </Pressable>

          <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
            <MiniCard icon="chart-line" title="Progress" text={feel != null ? `Feel score ${feel}` : 'Your reads and misses'} onPress={() => router.push('/progress')} />
            <MiniCard icon="cog" title="Settings" text="Putter, units, tuning" onPress={() => router.push('/settings')} />
          </View>

          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 8 }}>
            <Icon name="flag-variant" size={16} color={C.muted} />
            <Text style={[s.muted, { flex: 1 }]}>Practice only. Never use Green Feet in a match or competition.</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
