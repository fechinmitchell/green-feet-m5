import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { bleSupport, hub, pickerStyle, type Found } from '../ble/hub';
import { useHub } from '../state/hooks';
import { SticksArt } from '../ui/Art';
import { Icon } from '../ui/Icon';
import { B, Button, Card, Chips, P, Screen, s } from '../ui/kit';
import { C } from '../ui/theme';

export default function Sticks() {
  const h = useHub();
  const [found, setFound] = useState<Found[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function pair(f: Found) {
    setError('');
    try {
      await hub.pair(f);
    } catch {
      setError(`Couldn’t connect to ${f.name}. Press A on the stick to wake it and try again.`);
    }
  }

  async function search() {
    setError('');
    setFound([]);
    setBusy(true);
    try {
      // In a browser the picker returns the one stick chosen, so connect it straight away.
      await hub.scan((f) => (pickerStyle ? pair(f) : setFound((list) => [...list, f])));
    } catch (e: any) {
      if (e?.name !== 'NotFoundError') setError(e?.message || 'Bluetooth search failed. Check Bluetooth is on.');
    } finally {
      setBusy(false);
    }
  }

  const paired = (f: Found) => h.sticks.some((st) => st.kind === 'real' && (st as any).found?.id === f.id);

  return (
    <Screen>
      {h.sticks.length === 0 && (
        <Card>
          <SticksArt size={130} />
          <P>Clip a stick on each shoe and turn them on with the side button. Keep them close to {pickerStyle ? 'this device' : 'your phone'}.</P>
        </Card>
      )}

      {bleSupport.ok ? (
        <Button
          kind="primary"
          title={busy ? 'Searching…' : pickerStyle ? (h.sticks.length ? 'Connect another stick' : 'Connect a stick') : 'Search for sticks'}
          sub={pickerStyle ? 'Pick it from the list your browser shows. Do this once for each stick.' : undefined}
          onPress={search}
          disabled={busy}
        />
      ) : (
        <Card tone="warn">
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Icon name="bluetooth" size={22} color={C.ink} />
            <Text style={[s.p, { flex: 1 }]}>{bleSupport.why}</Text>
          </View>
        </Card>
      )}
      {error ? <Text style={{ color: C.flag }}>{error}</Text> : null}

      {found
        .filter((f) => !paired(f))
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
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name={st.connected ? 'bluetooth-connect' : 'bluetooth'} size={22} color={st.connected ? C.green : C.muted} />
              <B>
                Stick {st.id}
                {st.kind === 'demo' ? ' (demo)' : ''}
              </B>
            </View>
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

      {h.sticks.length > 0 && <Button kind="primary" title="Next: calibrate" sub="Once per session, about thirty seconds" onPress={() => router.push('/calibrate')} />}
      {!h.demo && <Button kind="ghost" title="Try demo mode" sub="Pretend sticks, to try the app without the hardware" onPress={() => hub.startDemo()} />}
    </Screen>
  );
}
