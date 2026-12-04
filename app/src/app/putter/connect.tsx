// Putter Control: connect ONE stick. Either of the pair will do, and the shoe
// sticks' left/right and calibration don't come into it.
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { bleSupport, hub, pickerStyle, type Found, type Stick } from '../../ble/hub';
import { usePutter } from '../../putter/model';
import { useHub } from '../../state/hooks';
import { Icon } from '../../ui/Icon';
import { B, Button, Card, P, Screen, s } from '../../ui/kit';
import { C } from '../../ui/theme';

function StickRow({ st, chosen, onUse }: { st: Stick; chosen: boolean; onUse: () => void }) {
  return (
    <Card tone={chosen ? 'good' : undefined}>
      <View style={s.row}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon name={st.connected ? 'bluetooth-connect' : 'bluetooth'} size={22} color={st.connected ? C.green : C.muted} />
          <B>
            {st.kind === 'demo' ? 'Demo stick' : `Stick ${st.id}`}
          </B>
        </View>
        <Text style={s.muted}>{st.battery != null ? `${st.battery}%` : ''}</Text>
      </View>
      <Text style={s.muted}>
        {!st.putter
          ? 'Needs the latest stick firmware for Putter Control.'
          : st.putterSetUp
            ? `Set up for a putter${st.putterHand ? ` (${st.putterHand === 'L' ? 'left' : 'right'}-handed)` : ''}.`
            : st.putterSetUp === false
              ? 'Not set up on a putter yet.'
              : 'Ready to use.'}
      </Text>
      {chosen ? (
        <Text style={{ color: C.green, fontWeight: '800' }}>{st.kind === 'demo' ? 'On your pretend putter.' : 'On your putter. It just beeped.'}</Text>
      ) : (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Button title="Use this one" kind="primary" onPress={onUse} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="Which is it?" onPress={() => st.send(st.putter ? 'pfind' : 'beep:2600,300')} />
          </View>
        </View>
      )}
    </Card>
  );
}

export default function PutterConnect() {
  const h = useHub();
  const p = usePutter();
  const [found, setFound] = useState<Found[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const chosen = h.putterStick();
  const live = h.connected;

  async function connect(f: Found) {
    setError('');
    try {
      await hub.pairPutter(f);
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
      await hub.scan((f) => (pickerStyle ? connect(f) : setFound((list) => (list.some((x) => x.id === f.id) ? list : [...list, f]))), 6);
    } catch (e: any) {
      if (e?.name !== 'NotFoundError') setError(e?.message || 'Bluetooth search failed. Check Bluetooth is on.');
    } finally {
      setBusy(false);
    }
  }

  const known = (f: Found) => h.sticks.some((st) => st.kind === 'real' && (st as any).found?.id === f.id && st.connected);
  const next = () => {
    if (!chosen) return;
    const ready = chosen.putterSetUp ?? (!!p.setupAt && chosen.kind === 'real');
    router.replace(ready && p.hand ? '/putter' : '/putter/setup');
  };

  return (
    <Screen>
      <Card>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.greenSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="golf" size={24} color={C.green} />
          </View>
          <Text style={[s.p, { flex: 1 }]}>
            <B>One stick goes on your putter.</B> Either of your two works. Turn it on with the side button and keep it near {pickerStyle ? 'this device' : 'your phone'}.
          </Text>
        </View>
        <P muted>No need to calibrate it for your shoes. It has its own quick putter set-up, and remembers it.</P>
      </Card>

      {live.length > 0 && (
        <>
          <Text style={[s.muted, { fontWeight: '800', letterSpacing: 0.5 }]}>{chosen ? 'YOUR PUTTER STICK' : 'ALREADY CONNECTED'}</Text>
          {(chosen ? [chosen, ...live.filter((x) => x !== chosen)] : live).map((st) => (
            <StickRow key={st.id} st={st} chosen={st === chosen} onUse={() => hub.choosePutter(st)} />
          ))}
        </>
      )}

      {chosen ? (
        chosen.putter ? (
          <Button kind="primary" title={chosen.putterSetUp ? 'Done' : 'Next: set up on your putter'} sub={chosen.putterSetUp ? undefined : 'Pick your hand, clip it on, twirl, hold square'} onPress={next} />
        ) : (
          <Card tone="warn">
            <P>This stick needs the latest firmware before it can go on a putter.</P>
            <Button title="Update stick firmware" onPress={() => router.push({ pathname: '/stick-firmware', params: { from: 'putter', stick: chosen.id } })} />
          </Card>
        )
      ) : null}

      {bleSupport.ok ? (
        <Button
          kind={chosen ? 'ghost' : 'primary'}
          title={busy ? 'Searching…' : chosen ? 'Use a different stick' : pickerStyle ? 'Connect a stick' : 'Search for a stick'}
          sub={pickerStyle && !chosen ? 'Pick it from the list your browser shows.' : undefined}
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
        .filter((f) => !known(f))
        .map((f) => (
          <Card key={f.id}>
            <View style={s.row}>
              <B>{f.name}</B>
              <Button title="Connect" onPress={() => connect(f)} />
            </View>
          </Card>
        ))}

      {!h.demo && <Button kind="ghost" title="Try the demo putter" sub="A pretend stick, to try Putter Control without one" onPress={() => hub.startPutterDemo()} />}
    </Screen>
  );
}
