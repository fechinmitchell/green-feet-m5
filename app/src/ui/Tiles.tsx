import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SPEEDS } from '../core';
import { store, useStore, type Speed } from '../state/store';
import { Icon, type IconName } from './Icon';
import { Chips, shadow } from './kit';
import { C, R } from './theme';

/** A big destination card on the home screen. */
export function NavCard({ icon, title, text, onPress, tone = 'light', badge, children }: { icon: IconName; title: string; text: string; onPress: () => void; tone?: 'dark' | 'light'; badge?: string; children?: ReactNode }) {
  const dark = tone === 'dark';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => [
        { flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18, borderRadius: R + 4, backgroundColor: dark ? C.green : C.card, borderWidth: dark ? 0 : 1, borderColor: C.line, opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.99 : 1 }] },
        shadow,
      ]}
    >
      <View style={{ width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: dark ? 'rgba(255,255,255,0.14)' : C.greenSoft }}>
        <Icon name={icon} size={28} color={dark ? '#fff' : C.green} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ fontSize: 19, fontWeight: '800', color: dark ? '#fff' : C.ink }}>{title}</Text>
          {badge ? (
            <View style={{ backgroundColor: dark ? C.sun : C.sunSoft, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
              <Text style={{ fontSize: 11, fontWeight: '800', color: C.ink }}>{badge}</Text>
            </View>
          ) : null}
        </View>
        <Text style={{ fontSize: 14, lineHeight: 19, color: dark ? '#D5E6DA' : C.muted }}>{text}</Text>
        {children}
      </View>
      <Icon name="chevron-right" size={26} color={dark ? '#fff' : C.muted} />
    </Pressable>
  );
}

/** A small square shortcut (Progress, Settings). */
export function MiniCard({ icon, title, text, onPress }: { icon: IconName; title: string; text: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => [{ flexGrow: 1, padding: 16, gap: 6, borderRadius: R + 4, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, opacity: pressed ? 0.85 : 1 }, shadow]}
    >
      <Icon name={icon} size={24} color={C.green} />
      <Text style={{ fontSize: 16, fontWeight: '800', color: C.ink }}>{title}</Text>
      <Text style={{ fontSize: 13, color: C.muted }}>{text}</Text>
    </Pressable>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text style={{ fontSize: 13, fontWeight: '800', letterSpacing: 1, color: C.muted, marginTop: 8 }}>{children}</Text>;
}

/** Green speed picker, shared by both ways of reading. */
export function PacePicker() {
  const { settings } = useStore();
  return (
    <Chips value={settings.speed} onChange={(speed: Speed) => store.setSettings({ speed })} options={(Object.keys(SPEEDS) as Speed[]).map((k) => ({ value: k, label: SPEEDS[k].label }))} />
  );
}
