import { router } from 'expo-router';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { useAccount } from '../account/account';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MODULES } from '../learn/content';
import { feelScore, moduleStatus, nextStep } from '../learn/progress';
import { useHub, useReady } from '../state/hooks';
import { store, useStore } from '../state/store';
import { SignInNudge } from '../ui/AccountCard';
import { HeroArt } from '../ui/Art';
import { Icon } from '../ui/Icon';
import { Grid, Meter, s, shadow } from '../ui/kit';
import { MAX, useLayout } from '../ui/layout';
import { MiniCard, NavCard, SectionTitle } from '../ui/Tiles';
import { UnitToggle } from '../ui/Pickers';
import { C, R } from '../ui/theme';

export default function Home() {
  const hub = useHub();
  const acct = useAccount();
  const state = useStore();
  const { settings, calibration, putts } = state;
  const { size, wide, gutter } = useLayout();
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
  const heroH = size === 'desktop' ? 380 : size === 'tablet' ? 330 : 260;
  const stickStatus = !sticks ? 'Sticks not connected' : ready ? `Sticks ready${hub.demo ? ' (demo)' : ''}` : calibrated ? 'Sticks connected' : 'Sticks need calibrating';

  const readCards = [
    <NavCard
      key="sticks"
      icon="shoe-print"
      title="Read with sticks"
      text={ready ? 'Stand halfway, press a stick, get your start line.' : 'Clip the sticks on your shoes. We’ll get them set up first.'}
      badge={ready ? 'READY' : undefined}
      tone={learnFirst ? 'light' : 'dark'}
      onPress={() => router.push(ready ? '/read' : sticks ? '/calibrate' : '/sticks')}
    />,
    <NavCard key="feel" icon="foot-print" title="Read by feel" text="No sticks? Feel the tilt through your feet and get the start line." onPress={() => router.push('/feel')} />,
  ];
  const learnCards = [
    <NavCard
      key="learn"
      icon="school"
      title="Learn to read greens"
      text={courseFrac >= 1 ? 'Course complete. Keep practising with Guess first.' : `Next: ${next.title}`}
      tone={learnFirst ? 'dark' : 'light'}
      onPress={() => router.push('/learn')}
    >
      <View style={{ marginTop: 6 }}>
        <Meter frac={courseFrac} />
      </View>
    </NavCard>,
    <NavCard key="guide" icon="book-open-variant" title="How to read a putt" text="The four steps, with sticks or without, in two minutes." onPress={() => router.push('/guide')} />,
  ];

  const sections = [
    <View key="read" style={{ gap: 10 }}>
      <SectionTitle>READ A PUTT</SectionTitle>
      <Grid cols={2}>{readCards}</Grid>
    </View>,
    <View key="learn" style={{ gap: 10 }}>
      <SectionTitle>GET BETTER</SectionTitle>
      <Grid cols={2}>{learnCards}</Grid>
    </View>,
    <View key="roll" style={{ gap: 10 }}>
      <SectionTitle>ROLL IT BETTER</SectionTitle>
      <NavCard key="putter" icon="golf" title="Putter Control" text="Clip a stick on your putter: tempo, face, path and roll on every stroke." badge="NEW" onPress={() => router.push('/putter')} />
    </View>,
  ];

  const stickCard = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Connect sticks"
      onPress={() => router.push('/sticks')}
      style={({ pressed }) => [
        {
          flexGrow: 1,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          padding: 16,
          borderRadius: R + 4,
          backgroundColor: C.card,
          borderWidth: 1,
          borderColor: C.line,
          opacity: pressed ? 0.85 : 1,
        },
        shadow,
      ]}
    >
      <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: ready ? C.greenSoft : C.bg }}>
        <Icon name={sticks ? 'bluetooth-connect' : 'bluetooth'} size={24} color={ready ? C.green : C.muted} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 16, fontWeight: '800', color: C.ink }}>{stickStatus}</Text>
        <Text style={s.muted}>{sticks ? `${hub.connected.length} of ${sticks} awake · ${calibrated} of 2 calibrated` : 'Connect them, or try the demo'}</Text>
      </View>
      <View style={{ backgroundColor: C.greenSoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}>
        <Text style={{ color: C.green, fontWeight: '800' }}>{sticks ? 'Manage' : 'Connect'}</Text>
      </View>
    </Pressable>
  );
  const progress = <MiniCard icon="chart-line" title="Progress" text={feel != null ? `Feel score ${feel}` : 'Your reads and misses'} onPress={() => router.push('/progress')} />;
  const settingsCard = <MiniCard icon="cog" title="Settings" text="Putter, units, tuning" onPress={() => router.push('/settings')} />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['left', 'right', 'bottom']}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        {/* Hero, full width */}
        <View style={{ backgroundColor: '#0F3220', height: heroH, overflow: 'hidden' }}>
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
            <HeroArt height={heroH} />
          </View>
          <SafeAreaView edges={['top']} style={{ width: '100%', maxWidth: MAX.wide, alignSelf: 'center', paddingHorizontal: gutter, paddingTop: wide ? 28 : 18 }}>
            <View style={s.row}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Icon name="shoe-print" size={wide ? 26 : 22} color="#fff" />
                <Text style={{ color: '#fff', fontSize: wide ? 22 : 20, fontWeight: '800' }}>Green Feet</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <UnitToggle />
                <Pressable accessibilityRole="button" accessibilityLabel={acct.user ? 'Your account' : 'Sign in'} onPress={() => router.push('/settings')} hitSlop={10}>
                  {acct.user?.photo ? <Image source={{ uri: acct.user.photo }} style={{ width: 26, height: 26, borderRadius: 13 }} /> : <Icon name="account-circle" size={26} color="#fff" />}
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={() => router.push('/settings')} hitSlop={10}>
                  <Icon name="cog" size={24} color="#fff" />
                </Pressable>
              </View>
            </View>
            <Text
              style={{
                color: '#fff',
                fontSize: size === 'desktop' ? 52 : wide ? 44 : 31,
                lineHeight: size === 'desktop' ? 58 : wide ? 50 : 36,
                fontWeight: '800',
                marginTop: wide ? 34 : 20,
                letterSpacing: -0.8,
              }}
            >
              Read the green{'\n'}with your feet
            </Text>
            <Text style={{ color: '#D5E6DA', fontSize: wide ? 18 : 15, marginTop: 8 }}>
              {putts.length ? `${putts.length} ${putts.length === 1 ? 'putt' : 'putts'} read${feel != null ? ` · feel score ${feel}` : ''}` : 'Your practice green coach'}
            </Text>
          </SafeAreaView>
        </View>

        <View style={[s.column, { maxWidth: MAX.wide, paddingHorizontal: gutter, paddingTop: wide ? 28 : 18, paddingBottom: 40, gap: wide ? 22 : 14 }]}>
          {!settings.hideSignIn && <SignInNudge onClose={() => store.setSettings({ hideSignIn: true })} />}
          {learnFirst ? [sections[1], sections[0]] : sections}

          <View style={{ gap: 10 }}>
            <SectionTitle>YOUR PRACTICE</SectionTitle>
            {size === 'phone' ? (
              <>
                {stickCard}
                <Grid cols={2} phoneCols={2} gap={12}>
                  {progress}
                  {settingsCard}
                </Grid>
              </>
            ) : (
              <View style={{ flexDirection: 'row', gap: 14 }}>
                <View style={{ flex: 2 }}>{stickCard}</View>
                <View style={{ flex: 1 }}>{progress}</View>
                <View style={{ flex: 1 }}>{settingsCard}</View>
              </View>
            )}
          </View>

          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 4 }}>
            <Icon name="flag-variant" size={16} color={C.muted} />
            <Text style={[s.muted, { flex: 1 }]}>Practice only. Never use Green Feet in a match or competition.</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
