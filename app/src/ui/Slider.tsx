import { useRef, useState } from 'react';
import { View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { C } from './theme';

/** A simple slider that works the same on phones and in the browser. */
export function Slider({ value, min, max, step, onChange, label }: { value: number; min: number; max: number; step: number; onChange: (v: number) => void; label: string }) {
  const [w, setW] = useState(0);
  const last = useRef(value);
  const frac = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const set = (e: GestureResponderEvent) => {
    if (!w) return;
    const f = Math.max(0, Math.min(1, e.nativeEvent.locationX / w));
    const v = Math.round((min + f * (max - min)) / step) * step;
    const r = +v.toFixed(3);
    if (r !== last.current) {
      last.current = r;
      onChange(r);
    }
  };
  const nudge = (d: number) => onChange(+Math.max(min, Math.min(max, value + d * step)).toFixed(3));
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={set}
      onResponderMove={set}
      style={{ height: 44, justifyContent: 'center', cursor: 'pointer' } as any}
    >
      <View pointerEvents="none" style={{ height: 8, borderRadius: 4, backgroundColor: C.line }}>
        <View style={{ width: `${frac * 100}%`, height: 8, borderRadius: 4, backgroundColor: C.green2 }} />
      </View>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: `${frac * 100}%`,
          marginLeft: -14,
          width: 28,
          height: 28,
          borderRadius: 14,
          backgroundColor: '#fff',
          borderWidth: 3,
          borderColor: C.green,
          shadowColor: '#000',
          shadowOpacity: 0.15,
          shadowRadius: 4,
          shadowOffset: { width: 0, height: 2 },
          elevation: 3,
        }}
      />
    </View>
  );
}
