import { Pressable, Text, View } from 'react-native';
import { SPEEDS } from '../core';
import { store, useStore, type Speed } from '../state/store';
import { commonLengths, fmtDist, M_PER_FT } from '../state/units';
import { Chips, s } from './kit';
import { Slider } from './Slider';
import { C } from './theme';

const PACE_M = 0.9; // one walking pace

/** Putt length: a big readout, a slider, and buttons for common lengths. */
export function DistancePicker({ value, onChange }: { value: number; onChange: (m: number) => void }) {
  const { settings } = useStore();
  const ft = settings.distUnit === 'ft';
  const shown = ft ? value / M_PER_FT : value;
  const lengths = commonLengths(settings.distUnit);
  return (
    <View style={{ gap: 10 }}>
      <View style={[s.row, { alignItems: 'flex-end' }]}>
        <Text style={{ fontSize: 15, fontWeight: '700', color: C.ink }}>Putt length</Text>
        <Text style={{ fontSize: 34, fontWeight: '800', color: C.ink, letterSpacing: -0.5 }}>{fmtDist(value, settings.distUnit)}</Text>
      </View>
      <Slider label="Putt length" value={shown} min={ft ? 2 : 0.5} max={ft ? 66 : 20} step={ft ? 1 : 0.1} onChange={(v) => onChange(ft ? Math.round(v) * M_PER_FT : v)} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {lengths.map((l) => {
          const on = Math.abs(l.m - value) < 0.05;
          return (
            <Pressable key={l.label} accessibilityRole="button" onPress={() => onChange(+l.m.toFixed(3))} style={[s.chip, { paddingVertical: 7, paddingHorizontal: 12 }, on && s.chipOn]}>
              <Text style={[s.chipText, { fontSize: 14 }, on && { color: '#fff' }]}>{l.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={s.muted}>About {Math.max(1, Math.round(value / PACE_M))} paces from ball to hole.</Text>
    </View>
  );
}

/** Green speed: a general setting, or the Stimp number if you know it. */
export function PacePicker() {
  const { settings } = useStore();
  const known = settings.stimp != null;
  return (
    <View style={{ gap: 10 }}>
      <Chips
        value={known ? 'stimp' : settings.speed}
        onChange={(v: string) => (v === 'stimp' ? store.setSettings({ stimp: SPEEDS[settings.speed].stimp }) : store.setSettings({ speed: v as Speed, stimp: null }))}
        options={[...(Object.keys(SPEEDS) as Speed[]).map((k) => ({ value: k, label: SPEEDS[k].label })), { value: 'stimp', label: 'Stimp number' }]}
      />
      {known ? (
        <View style={{ gap: 4 }}>
          <View style={s.row}>
            <Text style={s.muted}>Stimp</Text>
            <Text style={{ fontSize: 22, fontWeight: '800', color: C.ink }}>{settings.stimp!.toFixed(1)}</Text>
          </View>
          <Slider label="Stimp" value={settings.stimp!} min={6} max={15} step={0.5} onChange={(v) => store.setSettings({ stimp: v })} />
          <Text style={s.muted}>Most clubs run 9 to 11. Tournament greens are 12 or more.</Text>
        </View>
      ) : (
        <Text style={s.muted}>About Stimp {SPEEDS[settings.speed].stimp}. If the club posts a Stimp number, pick “Stimp number” to use it.</Text>
      )}
    </View>
  );
}

/** The feet/metres switch in the top bar. */
export function UnitToggle({ dark = true }: { dark?: boolean }) {
  const { settings } = useStore();
  const fg = dark ? '#fff' : C.green;
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Distance units"
      style={{ flexDirection: 'row', borderRadius: 999, borderWidth: 1.5, borderColor: dark ? 'rgba(255,255,255,0.6)' : C.line, overflow: 'hidden', marginRight: 4 }}
    >
      {(['m', 'ft'] as const).map((u) => {
        const on = settings.distUnit === u;
        return (
          <Pressable
            key={u}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={u === 'm' ? 'Metres' : 'Feet'}
            onPress={() => store.setSettings({ distUnit: u })}
            style={{ paddingHorizontal: 11, paddingVertical: 4, backgroundColor: on ? fg : 'transparent' }}
          >
            <Text style={{ fontWeight: '800', fontSize: 13, color: on ? (dark ? C.green : '#fff') : fg }}>{u}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
