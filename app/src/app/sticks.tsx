import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { hub, type Found } from '../ble/hub';
import { useHub } from '../state/hooks';
import { B, Button, Card, Chips, P, Screen, s } from '../ui/kit';
import { C } from '../ui/theme';

export default function Sticks() {
  const h = useHub();
  const [found, setFound] = useState<Found[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function scan() {
    setError('');
    setFound([]);
    setBusy(true);
    try {
      await hub.scan((f) => setFound((list) => [...list, f]));
    } catch (e: any) {
      setError(e?.message || 'Bluetooth scan failed. Check Bluetooth is on.');
    } finally {
      setBusy(false);
    }
  }

  async function pair(f: Found) {
    setError('');
    try {
      await hub.pair(f);
    } catch (e: any) {
      setError(`Couldn’t connect to ${f.name}. Press A on the stick to wake it and try again.`);
    }
  }

  return (
    <Screen>
      <P>Turn both sticks on (side button), keep them close to the phone, then search.</P>
      <Button kind="primary" title={busy ? 'Searching…' : 'Search for sticks'} onPress={scan} disabled={busy} />
      {error ? <Text style={{ color: C.flag }}>{error}</Text> : null}
      {found
        .filter((f) => !h.sticks.some((st) => st.kind === 'real' && (st as any).deviceId === f.id))
        .map((f) => (
          <Card key={f.id}>
            <View style={s.row}>
              <B>{f.name}</B>
              <Button title="Connect" onPress={() => pair(f)} />
            </View>
          </Card>
        ))}
      {h.sticks.map((st) => (
        <Card key={st.id}>
          <View style={s.row}>
            <B>
              Stick {st.id}
              {st.kind === 'demo' ? ' (demo)' : ''}
            </B>
            <Text style={s.muted}>
              {st.connected ? 'connected' : st.napping ? 'napping' : 'reconnecting…'}
              {st.battery != null ? ` · ${st.battery}%` : ''}
            </Text>
          </View>
          <Text style={s.muted}>Which shoe is it on?</Text>
          <Chips
            value={st.side === '?' ? null : st.side}
            onChange={(side) => st.setSide(side)}
            options={[
              { value: 'L', label: 'Left' },
              { value: 'R', label: 'Right' },
            ]}
          />
        </Card>
      ))}
      {h.sticks.length > 0 && <Button kind="primary" title="Next: calibrate" onPress={() => router.push('/calibrate')} />}
      <Button kind="ghost" title="Try demo mode" sub="Simulated sticks, to try the app without hardware" onPress={() => hub.startDemo()} />
    </Screen>
  );
}
