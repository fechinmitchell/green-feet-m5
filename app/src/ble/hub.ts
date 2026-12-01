// Keeps track of the sticks (real or demo) and gives screens one simple
// interface: who is connected, live tilt, button presses, and a
// "hold still and measure" capture. Same behaviour as the web app's hub,
// using react-native-ble-plx instead of Web Bluetooth.

import { PermissionsAndroid, Platform } from 'react-native';
import { BleManager, type Device, type Subscription } from 'react-native-ble-plx';
import { SERVICE, TILT, EVENT, CMD, INFO, NAME_PREFIX, parseTilt, parseInfo, dispCommand, randomMount, sensorUp, noisy, vec, type Vec3, type Side } from '../core';

const STILL = 0.025; // g. Below this the foot counts as still (walking is well above 0.1).

type Handler = (...args: any[]) => void;
class Emitter {
  private handlers: Record<string, Set<Handler>> = {};
  on(evt: string, fn: Handler) {
    (this.handlers[evt] ||= new Set()).add(fn);
    return () => {
      this.handlers[evt]?.delete(fn);
    };
  }
  emit(evt: string, ...args: any[]) {
    this.handlers[evt]?.forEach((fn) => fn(...args));
  }
}

export type Reading = { up: Vec3; motion: number; at: number };

export interface Stick extends Emitter {
  kind: 'real' | 'demo';
  id: string;
  side: Side | '?';
  fw: string;
  battery: number | null;
  charging: boolean;
  connected: boolean;
  napping?: boolean;
  latest: Reading | null;
  send(text: string): Promise<void>;
  setSide(side: Side): Promise<void> | void;
  nap(): void;
  disconnect(): void;
}

// --- base64 helpers (ble-plx moves bytes as base64 strings)
function b64ToView(b64: string): DataView {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new DataView(bytes.buffer);
}
// The stick protocol is plain ASCII, so no UTF-8 handling is needed.
function b64ToText(b64: string): string {
  return atob(b64);
}
function textToB64(text: string): string {
  return btoa(text.replace(/[^\x20-\x7E\n]/g, ''));
}

let manager: BleManager | null = null;
function ble(): BleManager {
  if (!manager) manager = new BleManager();
  return manager;
}

class RealStick extends Emitter implements Stick {
  kind = 'real' as const;
  id: string;
  side: Side | '?' = '?';
  fw = '';
  battery: number | null = null;
  charging = false;
  connected = false;
  napping = false;
  latest: Reading | null = null;
  hub: Hub | null = null;
  private subs: Subscription[] = [];
  private queue: Promise<void> = Promise.resolve();
  private reconnecting = false;
  private closing = false;

  constructor(public deviceId: string, name: string | null) {
    super();
    this.id = name?.replace(`${NAME_PREFIX}-`, '') || '????';
  }

  async connect() {
    const m = ble();
    const device: Device = await m.connectToDevice(this.deviceId, { timeout: 8000 });
    await device.discoverAllServicesAndCharacteristics();
    const info = await device.readCharacteristicForService(SERVICE, INFO);
    const parsed = parseInfo(b64ToText(info.value || '')) as { fw?: string; side?: string; id?: string };
    this.fw = parsed.fw || '';
    this.side = parsed.side === 'L' || parsed.side === 'R' ? parsed.side : '?';
    if (parsed.id) this.id = parsed.id;

    this.subs.forEach((s) => s.remove());
    this.subs = [
      device.monitorCharacteristicForService(SERVICE, TILT, (err, c) => {
        if (err || !c?.value) return;
        const t = parseTilt(b64ToView(c.value));
        if (t.battery !== this.battery || t.charging !== this.charging) {
          this.battery = t.battery;
          this.charging = t.charging;
          this.emit('change');
        }
        this.latest = { up: t.up as Vec3, motion: t.motion, at: Date.now() };
        this.emit('tilt', this.latest);
      }),
      device.monitorCharacteristicForService(SERVICE, EVENT, (err, c) => {
        if (err || !c?.value) return;
        const text = b64ToText(c.value);
        if (text.charAt(0) === 'S') return; // switched off on purpose
        this.emit('button', text.charAt(0));
      }),
      device.onDisconnected(() => this.onDrop()),
    ];
    this.connected = true;
    this.napping = false;
    this.emit('connected');
    this.emit('change');
  }

  private onDrop() {
    this.connected = false;
    this.emit('change');
    if (this.hub?.wanted) this.reconnect();
  }

  /** A napping stick listens for ~1.5 s every 15 s, so keep trying while needed. */
  async reconnect() {
    if (this.reconnecting || this.connected || this.closing) return;
    this.reconnecting = true;
    const until = Date.now() + 30 * 60000;
    for (let i = 0; Date.now() < until && !this.closing && !this.connected && this.hub?.wanted; i++) {
      try {
        await this.connect();
        break;
      } catch {
        await new Promise((r) => setTimeout(r, Math.min(1500, 300 + i * 300)));
      }
    }
    this.reconnecting = false;
  }

  send(text: string) {
    // One GATT operation at a time, so queue writes.
    this.queue = this.queue
      .then(async () => {
        if (!this.connected) return;
        await ble().writeCharacteristicWithoutResponseForDevice(this.deviceId, SERVICE, CMD, textToB64(text));
      })
      .catch(() => {});
    return this.queue;
  }

  setSide(side: Side) {
    this.side = side;
    this.emit('change');
    return this.send(`side:${side}`);
  }

  nap() {
    this.napping = true;
    this.emit('change');
    this.send('nap');
  }

  disconnect() {
    this.closing = true;
    this.subs.forEach((s) => s.remove());
    ble()
      .cancelDeviceConnection(this.deviceId)
      .catch(() => {});
    this.connected = false;
  }
}

class DemoStick extends Emitter implements Stick {
  kind = 'demo' as const;
  id: string;
  fw = 'demo';
  battery: number;
  charging = false;
  connected = true;
  latest: Reading | null = null;
  private mount = randomMount(Math.random, 9);
  private pose = { cross: 0, along: 0 };
  private motion = 0.2;
  private timer: ReturnType<typeof setInterval>;

  constructor(public side: Side) {
    super();
    this.id = side === 'L' ? 'D001' : 'D002';
    this.battery = side === 'L' ? 86 : 74;
    this.timer = setInterval(() => this.tick(), 50);
  }
  setPose(pose: { cross: number; along: number }) {
    this.pose = pose;
    this.motion = 0.15;
  }
  private tick() {
    this.motion = Math.max(0.003, this.motion * 0.9);
    const up = noisy(sensorUp(this.mount, this.pose.cross, this.pose.along), 0.0015 + this.motion * 0.2) as Vec3;
    this.latest = { up, motion: this.motion, at: Date.now() };
    this.emit('tilt', this.latest);
  }
  send() {
    return Promise.resolve();
  }
  setSide(side: Side) {
    this.side = side;
    this.emit('change');
  }
  pressA() {
    this.emit('button', 'A');
  }
  nap() {}
  disconnect() {
    clearInterval(this.timer);
    this.connected = false;
    this.emit('change');
  }
}

export type Found = { id: string; name: string };

export class Hub extends Emitter {
  sticks: Stick[] = [];
  version = 0;
  wanted = 0;
  private lastDisp: string | null = null;
  private napTimer: ReturnType<typeof setTimeout> | undefined;

  get demo() {
    return this.sticks.some((s) => s.kind === 'demo');
  }
  get connected() {
    return this.sticks.filter((s) => s.connected);
  }
  bySide(side: Side) {
    return this.sticks.find((s) => s.side === side && s.connected);
  }
  known(side: Side) {
    return this.sticks.find((s) => s.side === side);
  }

  private changed() {
    this.version++;
    this.emit('change');
  }

  /** Screens that need live sticks call want() and the returned release() when done. */
  want() {
    this.wanted++;
    clearTimeout(this.napTimer);
    this.sticks.forEach((s) => s instanceof RealStick && !s.connected && s.reconnect());
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.wanted--;
      if (!this.wanted) this.scheduleNap(20000);
    };
  }

  private scheduleNap(ms: number) {
    clearTimeout(this.napTimer);
    this.napTimer = setTimeout(() => {
      if (this.wanted) return;
      this.connected.forEach((s) => s.kind === 'real' && s.nap());
    }, ms);
  }

  private track(stick: Stick) {
    if (stick instanceof RealStick) stick.hub = this;
    stick.on('change', () => this.changed());
    stick.on('connected', () => {
      if (this.lastDisp) stick.send(this.lastDisp);
      if (!this.wanted) this.scheduleNap(60000);
    });
    stick.on('button', (b: string) => this.emit('button', b, stick));
    this.sticks.push(stick);
    this.changed();
  }

  /** Ask for Bluetooth permission (Android needs it at run time; iOS asks by itself). */
  async permission(): Promise<boolean> {
    if (Platform.OS !== 'android') return true;
    const want = [PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN, PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT].filter(Boolean);
    const got = await PermissionsAndroid.requestMultiple(want as any);
    return Object.values(got).every((v) => v === PermissionsAndroid.RESULTS.GRANTED);
  }

  /** Look for sticks for `seconds`, calling onFound for each new one. */
  async scan(onFound: (f: Found) => void, seconds = 8): Promise<void> {
    if (!(await this.permission())) throw new Error('Bluetooth permission is needed to find the sticks.');
    if (this.demo) this.clear();
    const m = ble();
    const seen = new Set<string>();
    await m.startDeviceScan(null, null, (err, d) => {
      if (err || !d) return;
      const name = d.name || d.localName || '';
      if (!name.startsWith(NAME_PREFIX) || seen.has(d.id)) return;
      seen.add(d.id);
      onFound({ id: d.id, name });
    });
    await new Promise((r) => setTimeout(r, seconds * 1000));
    m.stopDeviceScan();
  }

  async pair(found: Found) {
    const existing = this.sticks.find((s) => s instanceof RealStick && s.deviceId === found.id);
    if (existing) return existing;
    const stick = new RealStick(found.id, found.name);
    await stick.connect();
    this.track(stick);
    stick.send('beep:2600,120');
    return stick;
  }

  startDemo() {
    this.clear();
    this.track(new DemoStick('L'));
    this.track(new DemoStick('R'));
  }

  clear() {
    this.sticks.forEach((s) => s.disconnect());
    this.sticks = [];
    this.changed();
  }

  /** Demo only: put the simulated feet on a slope (foot frame, percent). */
  demoPose(pose: { cross: number; along: number }, side?: Side) {
    this.sticks.forEach((s) => s instanceof DemoStick && (!side || s.side === side) && s.setPose(pose));
  }
  demoPress() {
    const d = this.sticks.find((s) => s instanceof DemoStick) as DemoStick | undefined;
    d?.pressA();
  }

  display(title: string, value: string, sub: string) {
    const cmd = dispCommand(title, value, sub);
    this.lastDisp = cmd;
    this.connected.forEach((s) => s.send(cmd));
  }
  fast(on: boolean) {
    this.connected.forEach((s) => s.send(on ? 'rate:fast' : 'rate:slow'));
  }
  beep(freq = 3000, ms = 150) {
    this.connected.forEach((s) => s.send(`beep:${freq},${ms}`));
  }

  /**
   * Wait until every connected stick has been still for `seconds`, then return
   * the averaged "up" vector per side. Restarts whenever a foot moves.
   */
  capture({
    seconds = 2,
    timeout = 15,
    onProgress,
    signal,
    only,
    still = STILL,
  }: { seconds?: number; timeout?: number; onProgress?: (f: number) => void; signal?: AbortSignal; only?: Side[]; still?: number } = {}): Promise<Partial<Record<Side, Vec3>>> {
    return new Promise((resolve, reject) => {
      const sticks = this.connected.filter((s) => !only || (s.side !== '?' && only.includes(s.side)));
      if (!sticks.length) return reject(new Error('No sticks connected.'));
      this.fast(true);
      let samples = new Map<Stick, Vec3[]>(sticks.map((s) => [s, []]));
      let start = Date.now();
      const deadline = start + timeout * 1000;
      const offs: (() => void)[] = [];
      const finish = (err: Error | null, val?: Partial<Record<Side, Vec3>>) => {
        offs.forEach((o) => o());
        clearInterval(timer);
        err ? reject(err) : resolve(val!);
      };
      signal?.addEventListener('abort', () => finish(new Error('cancelled')));
      for (const s of sticks) {
        offs.push(
          s.on('tilt', (t: Reading) => {
            if (t.motion > still) {
              samples = new Map(sticks.map((x) => [x, []]));
              start = Date.now();
            } else samples.get(s)?.push(t.up);
          })
        );
      }
      const timer = setInterval(() => {
        const now = Date.now();
        const frac = Math.min(1, (now - start) / (seconds * 1000));
        onProgress?.(frac);
        if (frac >= 1 && [...samples.values()].every((list) => list.length >= 5)) {
          const out: Partial<Record<Side, Vec3>> = {};
          for (const [s, list] of samples) if (s.side !== '?') out[s.side] = vec.mean(list) as Vec3;
          finish(null, out);
        } else if (now > deadline) {
          finish(new Error('Couldn’t get a steady reading. Stand still with your weight even on both feet.'));
        }
      }, 100);
    });
  }
}

export const hub = new Hub();
