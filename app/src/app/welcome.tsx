import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { store } from '../state/store';
import { AccountCard } from '../ui/AccountCard';
import { FallLineArt, HeroArt, SticksArt } from '../ui/Art';
import { Icon, type IconName } from '../ui/Icon';
import { Button, s } from '../ui/kit';
import { MAX, useLayout } from '../ui/layout';
import { C, R } from '../ui/theme';

const SLIDES = [
  {
    art: 'hero',
    title: 'Read greens with your feet',
    text: 'Your feet can feel a slope your eyes miss. Green Feet teaches you to trust them, and shows you exactly where to start each putt.',
  },
  {
    art: 'sticks',
    title: 'With sticks, or without',
    text: 'Clip two small sticks on your shoes and they measure the slope while you stand on the line. No sticks? Read by feel, and the app still works out the start line.',
  },
  {
    art: 'fall',
    title: 'Learn as you go',
    text: 'Short lessons and drills on the practice green. Guess first, then check with the sticks, and your feel score climbs.',
  },
] as const;

export default function Welcome() {
  const [i, setI] = useState(0);
  const { wide, size, gutter } = useLayout();
  const last = i === SLIDES.length; // the final page: practice-only + choice

  const art = (k: number, h: number) => {
    const a = SLIDES[k].art;
    const dark = a === 'hero';
    return (
      <View
        style={{
          borderRadius: R + 10,
          overflow: 'hidden',
          backgroundColor: dark ? '#0F3220' : C.card,
          borderWidth: dark ? 0 : 1,
          borderColor: C.line,
          padding: dark ? 0 : 20,
          height: h,
          justifyContent: 'center',
        }}
      >
        {a === 'hero' ? <HeroArt height={h} /> : a === 'sticks' ? <SticksArt size={h - 40} /> : <FallLineArt size={h - 40} />}
      </View>
    );
  };

  const go = (path: 'read' | 'learn') => {
    store.setSettings({ practiceOk: true, onboarded: true, path, guessFirst: path === 'learn' });
    router.replace('/');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View style={[s.column, s.pad, { maxWidth: MAX.wide, paddingHorizontal: gutter, paddingVertical: wide ? 32 : 16, flexGrow: 1, justifyContent: 'space-between', gap: 24 }]}>
          <View style={s.row}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon name="shoe-print" size={20} color={C.green} />
              <Text style={{ fontSize: 18, fontWeight: '800', color: C.green }}>Green Feet</Text>
            </View>
            {!last && (
              <Pressable accessibilityRole="button" onPress={() => setI(SLIDES.length)} hitSlop={10}>
                <Text style={{ color: C.muted, fontWeight: '700' }}>Skip</Text>
              </Pressable>
            )}
          </View>

          {!last ? (
            <View style={wide ? { flexDirection: 'row', alignItems: 'center', gap: 48 } : { gap: 18 }}>
              <View style={wide ? { flex: 1.1 } : undefined}>{art(i, size === 'desktop' ? 400 : wide ? 320 : 250)}</View>
              <View style={[{ gap: 14 }, wide && { flex: 1 }]}>
                <Text style={[s.h1, { fontSize: wide ? 42 : 30, lineHeight: wide ? 48 : 36 }]}>{SLIDES[i].title}</Text>
                <Text style={[s.p, { fontSize: wide ? 20 : 17, lineHeight: wide ? 30 : 25, color: C.muted }]}>{SLIDES[i].text}</Text>
              </View>
            </View>
          ) : (
            <View style={{ gap: 14, width: '100%', maxWidth: 620, alignSelf: 'center' }}>
              <Text style={[s.h1, { fontSize: wide ? 40 : 30 }]}>Where would you like to start?</Text>
              <View style={wide ? { flexDirection: 'row', gap: 14 } : { gap: 14 }}>
                <View style={wide ? { flex: 1 } : undefined}>
                  <Choice icon="school" title="Teach me to read greens" text="Short lessons, then drills on the practice green." onPress={() => go('learn')} primary />
                </View>
                <View style={wide ? { flex: 1 } : undefined}>
                  <Choice icon="golf" title="Just read putts" text="Straight to reading, with or without sticks." onPress={() => go('read')} />
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 10, padding: 14, borderRadius: R, backgroundColor: C.sunSoft, borderWidth: 1, borderColor: C.sun }}>
                <Icon name="flag-variant" size={22} color={C.ink} />
                <Text style={[s.p, { flex: 1, fontSize: 14, lineHeight: 20 }]}>
                  <Text style={{ fontWeight: '800' }}>For practice only. </Text>
                  Green Feet is a teaching and learning aid for the practice green and practice rounds. Using it, or any device that measures slope, in a match or competition is against the Rules of
                  Golf. By continuing you agree to use it for practice only.
                </Text>
              </View>
              <AccountCard />
              <Text style={s.muted}>You can switch between learning and reading any time from the home screen. Signing in is optional.</Text>
              <Pressable accessibilityRole="link" onPress={() => router.push('/privacy')}>
                <Text style={{ color: C.green, fontWeight: '700' }}>Privacy policy</Text>
              </Pressable>
            </View>
          )}

          <View style={{ gap: 14, width: '100%', maxWidth: 420, alignSelf: 'center' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
              {[...SLIDES, null].map((_, k) => (
                <View key={k} style={{ width: k === i ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: k === i ? C.green : C.line }} />
              ))}
            </View>
            {!last && <Button kind="primary" title={i === SLIDES.length - 1 ? 'Get started' : 'Next'} onPress={() => setI(i + 1)} />}
            {i > 0 && <Button kind="ghost" title="Back" onPress={() => setI(i - 1)} />}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Choice({ icon, title, text, onPress, primary }: { icon: IconName; title: string; text: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flexGrow: 1,
        flexDirection: 'row',
        gap: 14,
        alignItems: 'center',
        padding: 18,
        borderRadius: R + 4,
        backgroundColor: primary ? C.green : C.card,
        borderWidth: primary ? 0 : 1.5,
        borderColor: C.line,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Icon name={icon} size={30} color={primary ? '#fff' : C.green} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 18, fontWeight: '800', color: primary ? '#fff' : C.ink }}>{title}</Text>
        <Text style={{ fontSize: 14, color: primary ? '#D5E6DA' : C.muted }}>{text}</Text>
      </View>
      <Icon name="arrow-right" size={22} color={primary ? '#fff' : C.green} />
    </Pressable>
  );
}
