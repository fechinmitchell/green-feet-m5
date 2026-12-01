import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { store } from '../state/store';
import { FallLineArt, HeroArt, SticksArt } from '../ui/Art';
import { Icon, type IconName } from '../ui/Icon';
import { Button, s } from '../ui/kit';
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
  const last = i === SLIDES.length; // the final page: practice-only + choice

  const go = (path: 'read' | 'learn') => {
    store.setSettings({ practiceOk: true, onboarded: true, path, guessFirst: path === 'learn' });
    router.replace('/');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View style={[s.column, s.pad, { flexGrow: 1, justifyContent: 'space-between' }]}>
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
            <View style={{ gap: 16 }}>
              <View style={{ borderRadius: R + 8, overflow: 'hidden', backgroundColor: SLIDES[i].art === 'hero' ? '#163F28' : C.card, borderWidth: SLIDES[i].art === 'hero' ? 0 : 1, borderColor: C.line, padding: SLIDES[i].art === 'hero' ? 0 : 16 }}>
                {SLIDES[i].art === 'hero' ? <HeroArt height={240} /> : SLIDES[i].art === 'sticks' ? <SticksArt size={200} /> : <FallLineArt size={200} />}
              </View>
              <Text style={[s.h1, { fontSize: 30 }]}>{SLIDES[i].title}</Text>
              <Text style={[s.p, { fontSize: 17, lineHeight: 25, color: C.muted }]}>{SLIDES[i].text}</Text>
            </View>
          ) : (
            <View style={{ gap: 14 }}>
              <Text style={[s.h1, { fontSize: 30 }]}>Where would you like to start?</Text>
              <Choice icon="school" title="Teach me to read greens" text="Short lessons, then drills on the practice green." onPress={() => go('learn')} primary />
              <Choice icon="golf" title="Just read putts" text="Straight to reading, with or without sticks." onPress={() => go('read')} />
              <View style={{ flexDirection: 'row', gap: 10, padding: 14, borderRadius: R, backgroundColor: C.sunSoft, borderWidth: 1, borderColor: C.sun }}>
                <Icon name="flag-variant" size={22} color={C.ink} />
                <Text style={[s.p, { flex: 1, fontSize: 14, lineHeight: 20 }]}>
                  <Text style={{ fontWeight: '800' }}>For practice only. </Text>
                  Green Feet is a teaching and learning aid for the practice green and practice rounds. Using it, or any device that measures slope, in a match or competition is against the Rules of Golf. By continuing you agree to use it for practice only.
                </Text>
              </View>
              <Text style={s.muted}>You can switch between learning and reading any time from the home screen.</Text>
            </View>
          )}

          <View style={{ gap: 14 }}>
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
      style={({ pressed }) => ({ flexDirection: 'row', gap: 14, alignItems: 'center', padding: 18, borderRadius: R + 4, backgroundColor: primary ? C.green : C.card, borderWidth: primary ? 0 : 1.5, borderColor: C.line, opacity: pressed ? 0.85 : 1 })}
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
