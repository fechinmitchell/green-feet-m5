import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C, R } from './theme';
import { MAX, useLayout } from './layout';

/** A page. On tablets and computers content is centred and padded more; `width` picks how wide it may grow. */
export function Screen({ children, scroll = true, pad = true, width = 'read' }: { children: ReactNode; scroll?: boolean; pad?: boolean; width?: keyof typeof MAX }) {
  const { gutter, wide } = useLayout();
  const body = <View style={[s.column, { maxWidth: MAX[width] }, pad && s.pad, pad && { paddingHorizontal: gutter, paddingTop: wide ? 28 : 16, gap: wide ? 16 : 12 }]}>{children}</View>;
  return (
    <SafeAreaView style={s.safe} edges={['left', 'right', 'bottom']}>
      {scroll ? <ScrollView contentContainerStyle={{ flexGrow: 1 }}>{body}</ScrollView> : body}
    </SafeAreaView>
  );
}

export function H1({ children }: { children: ReactNode }) {
  const { wide } = useLayout();
  return <Text style={[s.h1, wide && { fontSize: 34 }]}>{children}</Text>;
}

/** Two columns side by side on tablets and computers, stacked on phones. */
export function Split({ left, right }: { left: ReactNode; right: ReactNode }) {
  const { wide } = useLayout();
  if (!wide)
    return (
      <>
        {left}
        {right}
      </>
    );
  return (
    <View style={{ flexDirection: 'row', gap: 16, alignItems: 'flex-start' }}>
      <View style={{ flex: 1, gap: 14 }}>{left}</View>
      <View style={{ flex: 1, gap: 14 }}>{right}</View>
    </View>
  );
}

/** Lays children out in `cols` equal columns (one column on phones unless phoneCols is set). */
export function Grid({ children, cols = 2, phoneCols = 1, gap = 14 }: { children: ReactNode; cols?: number; phoneCols?: number; gap?: number }) {
  const { size } = useLayout();
  const n = size === 'phone' ? phoneCols : cols;
  const items = (Array.isArray(children) ? children : [children]).flat().filter(Boolean) as ReactNode[];
  const rows: ReactNode[][] = [];
  for (let i = 0; i < items.length; i += n) rows.push(items.slice(i, i + n));
  return (
    <View style={{ gap }}>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: 'row', gap }}>
          {row.map((child, c) => (
            <View key={c} style={{ flex: 1, minWidth: 0 }}>
              {child}
            </View>
          ))}
          {Array.from({ length: n - row.length }).map((_, k) => (
            <View key={`pad${k}`} style={{ flex: 1 }} />
          ))}
        </View>
      ))}
    </View>
  );
}
export function P({ children, muted, center }: { children: ReactNode; muted?: boolean; center?: boolean }) {
  return <Text style={[s.p, muted && s.muted, center && { textAlign: 'center' }]}>{children}</Text>;
}
export function B({ children }: { children: ReactNode }) {
  return <Text style={{ fontWeight: '700' }}>{children}</Text>;
}

export function Card({ children, tone, style }: { children: ReactNode; tone?: 'good' | 'bad' | 'warn'; style?: ViewStyle }) {
  return (
    <View
      style={[
        s.card,
        tone === 'good' && { backgroundColor: C.greenSoft },
        tone === 'bad' && { backgroundColor: C.flagSoft },
        tone === 'warn' && { borderColor: C.sun, backgroundColor: C.sunSoft },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Button({ title, sub, onPress, kind = 'plain', disabled }: { title: string; sub?: string; onPress: () => void; kind?: 'primary' | 'plain' | 'ghost' | 'danger'; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.btn, kind === 'primary' && s.btnPrimary, kind === 'ghost' && s.btnGhost, kind === 'danger' && s.btnDanger, (pressed || disabled) && { opacity: disabled ? 0.4 : 0.75 }]}
    >
      <Text style={[s.btnText, (kind === 'primary' || kind === 'danger') && { color: '#fff' }]}>{title}</Text>
      {sub ? <Text style={[s.btnSub, kind === 'primary' && { color: '#DDEBE1' }]}>{sub}</Text> : null}
    </Pressable>
  );
}

export function Chips<T extends string>({ value, options, onChange }: { value: T | null; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={s.chips} accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => onChange(o.value)} style={[s.chip, on && s.chipOn]}>
            <Text style={[s.chipText, on && { color: '#fff' }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Meter({ frac }: { frac: number }) {
  return (
    <View style={s.meter}>
      <View style={[s.meterFill, { width: `${Math.round(Math.min(1, Math.max(0, frac)) * 100)}%` }]} />
    </View>
  );
}

export function Stepper({ label, value, onMinus, onPlus }: { label: string; value: string; onMinus: () => void; onPlus: () => void }) {
  return (
    <View style={s.stepper}>
      <Text style={s.p}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable accessibilityLabel={`Less ${label}`} onPress={onMinus} style={s.stepBtn}>
          <Text style={s.stepBtnT}>−</Text>
        </Pressable>
        <Text style={[s.p, { fontWeight: '800', minWidth: 74, textAlign: 'center' }]}>{value}</Text>
        <Pressable accessibilityLabel={`More ${label}`} onPress={onPlus} style={s.stepBtn}>
          <Text style={s.stepBtnT}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

export const shadow = { shadowColor: '#0B2214', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 } as const;

export const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  column: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  pad: { padding: 16, gap: 12, paddingBottom: 40 },
  h1: { fontSize: 28, fontWeight: '800', color: C.ink, letterSpacing: -0.5 },
  p: { fontSize: 16, color: C.ink, lineHeight: 22 },
  muted: { color: C.muted, fontSize: 14, lineHeight: 20 },
  card: { backgroundColor: C.card, borderRadius: R, borderWidth: 1, borderColor: C.line, padding: 14, gap: 10, ...shadow },
  btn: { borderRadius: R, borderWidth: 2, borderColor: C.ink, paddingVertical: 14, paddingHorizontal: 16, alignItems: 'center', backgroundColor: C.card },
  btnPrimary: { backgroundColor: C.green, borderColor: C.green },
  btnDanger: { backgroundColor: C.flag, borderColor: C.flag },
  btnGhost: { borderStyle: 'dashed', borderColor: C.line, backgroundColor: 'transparent' },
  btnText: { fontSize: 17, fontWeight: '700', color: C.ink },
  btnSub: { fontSize: 12, color: C.muted, marginTop: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 999, borderWidth: 1.5, borderColor: C.line, paddingVertical: 9, paddingHorizontal: 14, backgroundColor: C.card },
  chipOn: { backgroundColor: C.green, borderColor: C.green },
  chipText: { fontSize: 15, fontWeight: '600', color: C.ink },
  meter: { height: 10, borderRadius: 5, backgroundColor: C.line, overflow: 'hidden' },
  meterFill: { height: 10, backgroundColor: C.green2 },
  stepper: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stepBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  stepBtnT: { fontSize: 22, fontWeight: '700', color: C.ink },
  huge: { fontSize: 56, fontWeight: '800', color: C.ink, letterSpacing: -1 },
  big: { fontSize: 30, fontWeight: '800', color: C.ink, textAlign: 'center' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
});
