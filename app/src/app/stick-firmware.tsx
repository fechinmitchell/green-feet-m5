// Update stick firmware: one screen for every stick, whether it lives on a shoe
// or on the putter. In a computer browser it programs the stick over USB right
// here; on a phone it says where to do it.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, Switch, Text, View } from 'react-native';
import type { Stick } from '../ble/hub';
import { flashStick, flashSupport, loadManifest, type FlashPhase, type Manifest } from '../firmware/flash';
import { compareVersions } from '../firmware/types';
import { useHub } from '../state/hooks';
import { Icon, type IconName } from '../ui/Icon';
import { B, Button, Card, Meter, P, Screen, s } from '../ui/kit';
import { C } from '../ui/theme';

type Run =
  | { state: 'idle' }
  | { state: 'busy'; phase: FlashPhase; frac: number }
  | { state: 'done'; stickId: string | null; version: string }
  | { state: 'error'; message: string };

const PHASE_TEXT: Record<FlashPhase, string> = {
  download: 'Getting the new firmware…',
  connect: 'Talking to the stick…',
  write: 'Writing. Leave the cable in.',
  restart: 'Restarting the stick…',
};

function Label({ children }: { children: string }) {
  return <Text style={[s.muted, { fontWeight: '800', letterSpacing: 0.5 }]}>{children}</Text>;
}

function Round({ icon, tone = 'green' }: { icon: IconName; tone?: 'green' | 'sun' | 'muted' }) {
  const bg = tone === 'green' ? C.greenSoft : tone === 'sun' ? C.sunSoft : C.bg;
  const fg = tone === 'green' ? C.green : tone === 'sun' ? '#9A6A0B' : C.muted;
  return (
    <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={24} color={fg} />
    </View>
  );
}

function role(st: Stick, putterId: string | null) {
  if (st.id === putterId) return 'On your putter';
  if (st.side === 'L') return 'Left shoe';
  if (st.side === 'R') return 'Right shoe';
  return 'Not on a shoe yet';
}

function StickRow({ st, putterId, latest, highlight }: { st: Stick; putterId: string | null; latest: string | null; highlight: boolean }) {
  const cmp = latest && st.fw ? compareVersions(st.fw, latest) : null;
  const behind = cmp != null && cmp < 0;
  return (
    <Card tone={highlight && behind ? 'warn' : undefined}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Round icon={st.id === putterId ? 'golf' : 'shoe-print'} tone={behind ? 'sun' : cmp == null ? 'muted' : 'green'} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 16, fontWeight: '800', color: C.ink }}>Stick {st.id}</Text>
          <Text style={s.muted}>
            {role(st, putterId)}
            {st.fw ? ` · v${st.fw}` : ''}
            {!st.connected ? ' · not connected' : ''}
          </Text>
        </View>
        {cmp != null && (
          <View style={{ borderRadius: 999, paddingVertical: 4, paddingHorizontal: 10, backgroundColor: behind ? C.sun : C.greenSoft }}>
            <Text style={{ fontSize: 13, fontWeight: '800', color: behind ? C.ink : C.green }}>{behind ? 'Update' : 'Up to date'}</Text>
          </View>
        )}
      </View>
    </Card>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
      <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center', marginTop: -1 }}>
        <Text style={{ color: '#fff', fontWeight: '800' }}>{n}</Text>
      </View>
      <Text style={[s.p, { flex: 1 }]}>{children}</Text>
    </View>
  );
}

export default function Firmware() {
  const h = useHub();
  const { from, stick: wanted } = useLocalSearchParams<{ from?: string; stick?: string }>();
  const fromPutter = from === 'putter';
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [keepSettings, setKeepSettings] = useState(true);
  const [run, setRun] = useState<Run>({ state: 'idle' });
  const [count, setCount] = useState(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    loadManifest()
      .then((m) => mounted.current && setManifest(m))
      .finally(() => mounted.current && setLoaded(true));
    return () => {
      mounted.current = false;
    };
  }, []);

  const latest = manifest?.version ?? null;
  const real = h.sticks.filter((st) => st.kind === 'real');
  const ordered = [...real].sort((a, b) => (a.id === wanted ? -1 : b.id === wanted ? 1 : 0));
  const behind = latest ? real.filter((st) => st.fw && compareVersions(st.fw, latest) < 0) : [];
  const busy = run.state === 'busy';

  async function update() {
    if (!manifest) return;
    setRun({ state: 'busy', phase: 'connect', frac: 0 });
    try {
      const r = await flashStick({
        manifest,
        keepSettings,
        onPhase: (phase, frac) => mounted.current && setRun({ state: 'busy', phase, frac: frac ?? 0 }),
      });
      if (!mounted.current) return;
      if (r.cancelled) setRun({ state: 'idle' });
      else {
        setRun({ state: 'done', stickId: r.stickId, version: r.version });
        setCount((c) => c + 1);
      }
    } catch (e: any) {
      if (!mounted.current) return;
      const msg = String(e?.message || e || '');
      setRun({
        state: 'error',
        message: /open|busy|access/i.test(msg)
          ? 'The stick’s USB port is in use. Close any other tab or app that’s talking to the stick (Arduino, M5Burner, another Green Feet tab) and try again.'
          : /timed? ?out|sync|connect/i.test(msg)
            ? 'The stick didn’t answer. Unplug it, plug it back in, and try again. If it keeps happening, try another USB-C cable (some only charge).'
            : msg || 'Something went wrong while updating. Unplug the stick, plug it back in, and try again.',
      });
    }
  }

  const doneStick = run.state === 'done' && run.stickId ? h.sticks.find((st) => st.id === run.stickId) : undefined;

  return (
    <Screen>
      <Card>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <Round icon="chip" />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: C.ink }}>
              {latest ? `Latest stick firmware: v${latest}` : loaded || Platform.OS !== 'web' ? 'Stick firmware' : 'Checking for the latest firmware…'}
            </Text>
            <Text style={s.muted}>
              {fromPutter
                ? 'Putter Control needs it. Both sticks take the same firmware, so update whichever one goes on your putter.'
                : 'Both sticks take the same firmware, whether they go on your shoes or your putter. Update each one in turn.'}
            </Text>
          </View>
        </View>
      </Card>

      {real.length > 0 ? (
        <>
          <Label>{behind.length ? `YOUR STICKS · ${behind.length} TO UPDATE` : 'YOUR STICKS'}</Label>
          {ordered.map((st) => (
            <StickRow key={st.id} st={st} putterId={h.putterId} latest={latest} highlight={st.id === wanted || behind.length > 0} />
          ))}
        </>
      ) : (
        <P muted>Connect your sticks first if you’d like to see which ones need updating. You don’t have to: any stick you plug in gets the latest.</P>
      )}

      {!flashSupport.ok ? (
        <Card tone="warn">
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Icon name="laptop" size={22} color={C.ink} />
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={s.p}>{flashSupport.why}</Text>
              <Text style={s.muted}>
                On the computer, open Green Feet in Chrome or Edge and go to Settings, then Update stick firmware.
                {Platform.OS === 'web' && typeof window !== 'undefined' ? ` That’s ${window.location.host}/stick-firmware.` : ''}
              </Text>
            </View>
          </View>
        </Card>
      ) : !manifest ? (
        loaded ? (
          <Card tone="warn">
            <P>The firmware file isn’t available right now. It’s built automatically when new stick code is published. Try again later.</P>
          </Card>
        ) : null
      ) : (
        <>
          <Label>UPDATE A STICK</Label>
          {run.state === 'busy' ? (
            <Card>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <Round icon="usb-port" />
                <View style={{ flex: 1 }}>
                  <B>{PHASE_TEXT[run.phase]}</B>
                  <Text style={s.muted}>{run.phase === 'write' ? `${Math.round(run.frac * 100)}% · about a minute in all` : 'About a minute in all.'}</Text>
                </View>
              </View>
              <Meter frac={run.phase === 'write' ? run.frac : run.phase === 'restart' ? 1 : 0.02} />
            </Card>
          ) : run.state === 'done' ? (
            <Card tone="good">
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <Round icon="check-bold" />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 16, fontWeight: '800', color: C.ink }}>
                    {run.stickId ? `Stick ${run.stickId}` : 'The stick'} now runs v{run.version}
                  </Text>
                  <Text style={s.muted}>
                    {keepSettings
                      ? `It kept its settings${doneStick ? ` (${role(doneStick, h.putterId).toLowerCase()})` : ''}. Unplug it and turn it on.`
                      : 'It starts fresh, so set its shoe or putter again after you unplug it.'}
                  </Text>
                </View>
              </View>
            </Card>
          ) : (
            <Card>
              <Step n={1}>Plug {fromPutter ? 'your putter stick' : 'one stick'} into this computer with its USB-C cable.</Step>
              <Step n={2}>
                Press <B>{count ? 'Update another stick' : 'Update stick'}</B>, pick the port that appears (often <B>usbserial</B> or <B>CP210x/CH9102</B>) and wait about a minute.
              </Step>
              <Step n={3}>{fromPutter ? 'Unplug it, turn it on and go back to Putter Control.' : 'Unplug it and do the other stick the same way.'}</Step>
            </Card>
          )}

          {run.state === 'error' && (
            <Card tone="bad">
              <P>{run.message}</P>
            </Card>
          )}

          <Button
            kind={run.state === 'done' ? 'plain' : 'primary'}
            title={busy ? 'Updating…' : run.state === 'done' ? 'Update another stick' : run.state === 'error' ? 'Try again' : count ? 'Update another stick' : 'Update stick'}
            sub={busy ? undefined : 'Pick the stick’s port from the list your browser shows.'}
            onPress={update}
            disabled={busy}
          />
          {!busy && (
            <Card>
              <View style={s.row}>
                <View style={{ flex: 1 }}>
                  <B>Keep the stick’s settings</B>
                  <P muted>Its shoe (left or right) and putter set-up stay. Turn off to start the stick fresh.</P>
                </View>
                <Switch value={keepSettings} onValueChange={setKeepSettings} />
              </View>
            </Card>
          )}
          <Card>
            <B>Stick not showing in the list?</B>
            <P muted>
              Try another USB-C cable, as some only charge. If the list is still empty, install the USB driver for the stick from M5Stack’s download page (look for the CH9102 driver), then restart the browser.
            </P>
          </Card>
        </>
      )}

      {fromPutter && run.state === 'done' && <Button kind="primary" title="Back to Putter Control" onPress={() => router.dismissTo('/putter')} />}
    </Screen>
  );
}
