import type { ReactNode } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Icon } from './Icon';
import { C } from './theme';
import { useScreenSize } from './layout';

/**
 * On a computer or tablet browser the web app shows exactly like the phone app: the same screens,
 * inside a phone-sized frame in the middle of the window. On phones (and in the native apps) it fills the screen.
 */
export function AppFrame({ children }: { children: ReactNode }) {
  const win = useWindowDimensions();
  const { framed, width, height } = useScreenSize();
  if (!framed) return <>{children}</>;
  const side = win.width >= 1040;
  return (
    <View style={s.backdrop}>
      {side && (
        <View style={s.side}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="shoe-print" size={30} color="#fff" />
            <Text style={s.brand}>Green Feet</Text>
          </View>
          <Text style={s.tag}>Read the green with your feet.</Text>
          <Text style={s.note}>This is the Green Feet app. It works best on your phone out on the practice green. Open this page there, or get the app.</Text>
        </View>
      )}
      <View style={[s.frame, { width, height }]}>{children}</View>
      {side && <View style={s.side} />}
    </View>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 56, backgroundColor: '#0F3220', paddingVertical: 24 },
  frame: { borderRadius: 36, overflow: 'hidden', backgroundColor: C.bg, borderWidth: 8, borderColor: '#08170F', boxShadow: '0 30px 80px rgba(0,0,0,0.45)' } as any,
  side: { width: 300, gap: 14 },
  brand: { color: '#fff', fontSize: 30, fontWeight: '800' },
  tag: { color: '#CFE6D6', fontSize: 22, fontWeight: '700', lineHeight: 28 },
  note: { color: '#A9C7B3', fontSize: 15, lineHeight: 22 },
});
