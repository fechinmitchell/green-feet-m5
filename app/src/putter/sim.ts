// A pretend putter for the demo: answers the same commands as the stick's
// firmware and sends the same packets, so every Putter Control screen can be
// tried without a stick.
import type { PuttPkt, Phase } from './model';

const rnd = (m: number, sd: number) => {
  // roughly normal
  const u = Math.random() + Math.random() + Math.random() - 1.5;
  return m + u * sd * 2;
};

export class PutterSim {
  private timer: ReturnType<typeof setInterval> | null = null;
  private armed = false;
  private ok = false;
  private hand = 'R';
  private n = 0;
  private rp = 1.15;
  // calibration in progress
  private cal: { stage: number; t0: number; ms: number } | null = null;
  // the stroke being played back
  private plan: { t0: number; idle: number; ready: number; back: number; down: number; follow: number; theta: number; face: number; path: number; speed: number; tempo: number; thru: number } | null = null;
  private trace: { theta: number; face: number }[] = [];

  constructor(private out: (p: PuttPkt) => void) {}

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private run() {
    if (!this.timer) this.timer = setInterval(() => this.tick(), 40);
  }

  command(cmd: string) {
    if (cmd === 'pmode:1') this.run();
    if (cmd === 'pmode:0') { this.stop(); this.armed = false; }
    if (cmd.startsWith('phand:')) this.hand = cmd.charAt(6);
    if (cmd.startsWith('prp:')) this.rp = Number(cmd.slice(4)) / 1000 || this.rp;
    if (cmd === 'pcal:twirl') { this.run(); this.cal = { stage: 1, t0: Date.now(), ms: 2600 }; }
    if (cmd === 'pcal:square') { this.run(); this.cal = { stage: 3, t0: Date.now(), ms: 1800 }; }
    if (cmd === 'pcal:cancel') this.cal = null;
    if (cmd === 'pstart') { this.run(); this.armed = true; this.ok = true; }
    if (cmd === 'psession:0') this.n = 0;
  }

  private newPlan(now: number) {
    const back = Math.max(0.1, rnd(0.25, 0.07)); // m
    const tempo = rnd(2.05, 0.18);
    const down = rnd(0.3, 0.025);
    const longer = back > 0.27 ? 0.9 : 0;
    const face = rnd(0.2 + longer, 0.7);
    const path = rnd(0.4, 0.9);
    const speed = (back / down) * 1.45;
    this.plan = {
      t0: now,
      idle: 1600,
      ready: 1800 + Math.random() * 1200,
      back: tempo * down * 1000,
      down: down * 1000,
      follow: 350,
      theta: (back / this.rp) * 57.3,
      face, path, speed, tempo,
      thru: back * rnd(1.15, 0.1),
    };
    this.trace = [];
  }

  private live(phase: Phase, theta: number, face: number, speed: number, ms: number) {
    this.out({ type: 'live', phase, theta, face, speed, ms, lean: 1.5 + Math.sin(Date.now() / 900) * 0.4, lie: 71 });
  }

  private tick() {
    const now = Date.now();
    if (this.cal) {
      const f = Math.min(1, (now - this.cal.t0) / this.cal.ms);
      const base = { type: 'cal' as const, lie: 71, aim: 0.6, quality: 0.97, ok: this.ok, hand: this.hand, armed: this.armed };
      if (f < 1) this.out({ ...base, stage: this.cal.stage, pct: Math.round(f * 100) });
      else {
        const done = this.cal.stage === 1 ? 2 : 4;
        if (done === 4) this.ok = true;
        this.out({ ...base, ok: this.ok, stage: done, pct: 100 });
        this.cal = null;
      }
      return;
    }
    if (!this.armed) return;
    if (!this.plan) this.newPlan(now);
    const p = this.plan!;
    let t = now - p.t0;
    if (t < p.idle) return this.live('idle', 0, 0, 0, 0);
    t -= p.idle;
    if (t < p.ready) return this.live('ready', 0, 0, 0, 0);
    t -= p.ready;
    const ms = t;
    const faceAt = (th: number) => (th / p.theta) * 1.4 + (1 - th / p.theta) * p.face; // opens going back, closes coming through
    if (t < p.back) {
      const k = 0.5 - 0.5 * Math.cos((Math.PI * t) / p.back);
      const th = p.theta * k;
      const fc = (th / p.theta) * 1.4;
      this.trace.push({ theta: th, face: fc });
      return this.live('back', th, fc, (p.speed * 0.35) * Math.sin((Math.PI * t) / p.back), ms);
    }
    t -= p.back;
    if (t < p.down) {
      const k = Math.cos(((Math.PI / 2) * t) / p.down);
      const th = p.theta * k;
      const fc = faceAt(th);
      this.trace.push({ theta: th, face: fc });
      return this.live('through', th, fc, p.speed * Math.sin(((Math.PI / 2) * t) / p.down), ms);
    }
    t -= p.down;
    const thruTheta = (p.thru / this.rp) * 57.3;
    if (t < p.follow) {
      const th = -thruTheta * Math.sin(((Math.PI / 2) * t) / p.follow);
      const fc = p.face - (t / p.follow) * 0.8;
      this.trace.push({ theta: th, face: fc });
      return this.live('follow', th, fc, p.speed * Math.cos(((Math.PI / 2) * t) / p.follow), ms);
    }
    // finished: the result, then the trace in chunks like the stick does
    this.n++;
    this.out({ type: 'result', valid: true, left: this.hand === 'L', n: this.n, tempo: p.tempo, backMs: Math.round(p.back), downMs: Math.round(p.down), face: p.face, path: p.path, speed: p.speed, backM: (p.theta / 57.3) * this.rp, thruM: p.thru, lean: 1.5 });
    const step = Math.max(1, Math.round(this.trace.length / 60));
    const pts = this.trace.filter((_, i) => i % step === 0);
    for (let i = 0; i < pts.length; i += 4) this.out({ type: 'trace', n: this.n & 0xff, first: i, points: pts.slice(i, i + 4) });
    this.plan = null;
    this.live('idle', 0, 0, 0, 0);
  }
}
