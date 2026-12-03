// Keeps track of the sticks (real or demo) and gives screens one simple
// interface: who is connected, live tilt, button presses, and a
// "hold still and measure" capture. The Bluetooth itself is in transport.ts
// (phones, react-native-ble-plx) and transport.web.ts (browsers, Web Bluetooth).

import { TILT, EVENT, CMD, INFO, PUTT, NAME_PREFIX, parseTilt, parseInfo, parsePutt, dispCommand, randomMount, sensorUp, noisy, vec, type Vec3, type Side } from '../core';
import { bleSupport, findSticks, openLink, pickerStyle } from './transport';
import type { Found, Link } from './types';
import { PutterSim } from '../putter/sim';
import type { PuttPkt } from '../putter/model';

export type { Found };
export { bleSupport, pickerStyle };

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
  /** Firmware with Putter Control (1.7.0+). */
  putter: boolean;
  /** Putter Control set up on this stick (it keeps its own; firmware 1.8.0+ reports it). */
  putterSetUp?: boolean;
  putterHand?: 'L' | 'R' | null;
  send(text: string): Promise<void>;
  setSide(side: Side): Promise<void> | void;
  nap(): void;
  disconnect(): void;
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
  putter = false;
  putterSetUp?: boolean;
  putterHand?: 'L' | 'R' | null;
  hub: Hub | null = null;
  private link: Link | null = null;
  private offs: (() => void)[] = [];
  private queue: Promise<void> = Promise.resolve();
  private reconnecting = false;
  private closing = false;

  constructor(public found: Found) {
    super();
    this.id = found.name?.replace(`${NAME_PREFIX}-`, '') || '????';
  }

  async connect() {
    const link = await openLink(this.found);
    this.link = link;
    const parsed = parseInfo(await link.readText(INFO)) as { fw?: string; side?: string; id?: string; pc?: string; pk?: string; ph?: string };
    this.putter = parsed.pc === '1';
    if (parsed.pk != null) this.putterSetUp = parsed.pk === '1';
    if (parsed.ph === 'L' || parsed.ph === 'R') this.putterHand = parsed.ph;
    this.fw = parsed.fw || '';
    this.side = parsed.side === 'L' || parsed.side === 'R' ? parsed.side : '?';
    if (parsed.id) this.id = parsed.id;

    this.offs.forEach((o) => o());
    this.offs = [
      link.monitor(TILT, (v) => {
        const t = parseTilt(v);
        if (t.battery !== this.battery || t.charging !== this.charging) {
          this.battery = t.battery;
          this.charging = t.charging;
          this.emit('change');
        }
        this.latest = { up: t.up as Vec3, motion: t.motion, at: Date.now() };
        this.emit('tilt', this.latest);
      }),
      link.monitor(EVENT, (v) => {
        const text = String.fromCharCode(...new Uint8Array(v.buffer, v.byteOffset, v.byteLength));
        if (text.charAt(0) === 'S') return; // switched off on purpose
        this.emit('button', text.charAt(0));
      }),
      link.onDisconnect(() => this.onDrop()),
    ];
    if (this.putter)
      this.offs.push(
        link.monitor(PUTT, (v) => {
          const p = parsePutt(v) as PuttPkt | null;
          if (p) this.emit('putt', p);
        })
      );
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
    // One GATT operation at a time, so queue writes. The protocol is ASCII.
    this.queue = this.queue
      .then(async () => {
        if (!this.connected || !this.link) return;
        await this.link.write(CMD, text.replace(/[^\x20-\x7E\n]/g, ''));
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
    this.offs.forEach((o) => o());
    this.link?.close();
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
  putter = true;
  putterSetUp = false;
  putterHand: 'L' | 'R' | null = null;
  private sim: PutterSim | null = null;
  private mount = randomMount(Math.random, 9);
  private pose = { cross: 0, along: 0 };
  private motion = 0.2;
  private timer: ReturnType<typeof setInterval>;

  constructor(public side: Side, id?: string) {
    super();
    this.id = id ?? (side === 'L' ? 'D001' : 'D002');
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
  send(text: string) {
    if (/^(p|metro:)/.test(text)) {
      this.sim ||= new PutterSim((p) => this.emit('putt', p));
      this.sim.command(text);
    }
    return Promise.resolve();
  }
  setSide(side: Side) {
    this.side = side;
    this.emit('change');
  }
  pressA() {
    this.sim?.command('pstart');
    this.emit('button', 'A');
  }
  nap() {}
  disconnect() {
    clearInterval(this.timer);
    this.sim?.stop();
    this.connected = false;
    this.emit('change');
  }
}

export class Hub extends Emitter {
  sticks: Stick[] = [];
  version = 0;
  wanted = 0;
  /** The one stick Putter Control uses (either of the pair will do). */
  putterId: string | null = null;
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
    stick.on('putt', (p: PuttPkt) => {
      // the stick keeps its own putter set-up: note when it finishes
      if (p.type === 'cal' && p.stage === 4 && !stick.putterSetUp) {
        stick.putterSetUp = true;
        this.changed();
      }
      this.emit('putt', p, stick);
    });
    this.sticks.push(stick);
    this.changed();
  }

  /** Find sticks: on phones a scan; in a browser its own picker. */
  async scan(onFound: (f: Found) => void, seconds = 8): Promise<void> {
    if (this.demo) this.clear();
    await findSticks(onFound, seconds);
  }

  async pair(found: Found) {
    const existing = this.sticks.find((s) => s instanceof RealStick && s.found.id === found.id);
    if (existing) {
      // Picking a known stick again (e.g. after it slept) reconnects it.
      if (!existing.connected) await (existing as RealStick).connect();
      return existing;
    }
    const stick = new RealStick(found);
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
    this.putterId = null;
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

  /**
   * The stick used for Putter Control: the one picked on the putter's connect
   * screen. Without a pick, a lone connected stick will do.
   */
  putterStick(): Stick | undefined {
    if (this.putterId) return this.connected.find((s) => s.id === this.putterId);
    const live = this.connected;
    return live.length === 1 ? live[0] : undefined;
  }

  /** Use this stick on the putter: it beeps (and flashes) so you know which one it is. */
  choosePutter(stick: Stick) {
    this.putterId = stick.id;
    if (stick.putter) {
      stick.send('pmode:1');
      stick.send('pfind');
    } else stick.send('beep:2600,200');
    this.changed();
  }

  /** Connect one stick for Putter Control (the shoe sticks' set-up isn't needed). */
  async pairPutter(found: Found) {
    if (this.demo) this.clear();
    const stick = await this.pair(found);
    this.choosePutter(stick);
    return stick;
  }

  /** A single pretend stick on a pretend putter. */
  startPutterDemo() {
    this.clear();
    const d = new DemoStick('L', 'DEMO');
    this.track(d);
    this.putterId = d.id;
    this.changed();
  }
  putterSend(cmd: string) {
    return this.putterStick()?.send(cmd);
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
