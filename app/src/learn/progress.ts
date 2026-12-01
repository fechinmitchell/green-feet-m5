import { MODULES } from './content';
import { TILT_BANDS, tiltBand } from '../core';
import type { State } from '../state/store';

export function moduleStatus(state: State, id: string) {
  const m = MODULES.find((x) => x.id === id)!;
  const lessons = m.lessons.filter((l) => state.lessonsDone[l.id]).length;
  const passed = (state.drills[id] || []).some((r) => r.passed);
  return { lessons, totalLessons: m.lessons.length, passed };
}

/** The next thing to do in the course. */
export function nextStep(state: State): { kind: 'lesson' | 'drill' | 'round'; moduleId?: string; lessonId?: string; title: string } {
  for (const m of MODULES) {
    const next = m.lessons.find((l) => !state.lessonsDone[l.id]);
    if (next) return { kind: 'lesson', moduleId: m.id, lessonId: next.id, title: `${m.title}: ${next.title}` };
    if (!(state.drills[m.id] || []).some((r) => r.passed)) return { kind: 'drill', moduleId: m.id, title: `${m.title}: ${m.drill.title}` };
  }
  return { kind: 'round', title: 'Practice rounds with Guess first' };
}

/** 0 to 100: how close guesses are to the sticks over the last 20 guesses. */
export function feelScore(state: State) {
  const g = state.putts.filter((p) => p.guess && p.aim).slice(-20);
  if (g.length < 3) return null;
  let pts = 0;
  for (const p of g) {
    const truth = tiltBand(p.aim!.cross).key;
    const gi = TILT_BANDS.findIndex((b) => b.key === p.guess!.band);
    const ti = TILT_BANDS.findIndex((b) => b.key === truth);
    const bandPts = Math.max(0, 1 - Math.abs(gi - ti) * 0.5);
    const dirOk = p.aim!.breaks === p.guess!.breaks || (truth === 'flat' && p.guess!.band === 'flat');
    pts += (dirOk ? 0.5 : 0) + bandPts * 0.5;
  }
  return Math.round((pts / g.length) * 100);
}

export function bandAccuracy(state: State) {
  const g = state.putts.filter((p) => p.guess && p.aim);
  if (!g.length) return null;
  const ok = g.filter((p) => tiltBand(p.aim!.cross).key === p.guess!.band).length;
  return Math.round((ok / g.length) * 100);
}

export function missPattern(state: State) {
  const high = state.putts.filter((p) => p.outcome === 'high').length;
  const low = state.putts.filter((p) => p.outcome === 'low').length;
  if (high + low < 4) return null;
  if (low > high * 1.5) return 'Most misses are on the low side: putts break more than the read. Set the greens one speed faster, or raise your break scale in Settings. The Pace module explains why.';
  if (high > low * 1.5) return 'Most misses are on the high side: putts break less than the read. Set the greens one speed slower, or check you are not hitting firmer than dying pace.';
  return 'Misses are even between high and low, so your pace setting looks right.';
}
