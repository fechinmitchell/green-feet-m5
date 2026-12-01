// Slope maths for Green Feet.
//
// Each stick reports the direction of "up" (the accelerometer's reaction to
// gravity) in its own sensor frame. A stick is clipped to the shoe at some
// unknown angle, so calibration works out three axes in the sensor frame:
//
//   u  which way is up when the foot sits on level ground
//   f  which way the toe points
//   r  which way is to the right of the foot  (r = f x u)
//
// Calibration (standing on the same spot):
//   1. stand still facing any direction        -> a1   (both feet)
//   2. lift one heel at a time, onto the ball  -> h    (gives the toe direction)
//      (older flow: lift both toes instead, passed as `heels`)
//   3. turn 180 degrees, stand still           -> a2   (both feet)
//
// Turning around flips the ground slope but not the mounting error, so the
// average of a1 and a2 is "up on level ground", whatever the slope you stood on.

import { solveStartLine, CUP_M, BALL_M } from './roll.js';

export const vec = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  scale: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm: (a) => {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  mean: (list) => {
    const s = list.reduce((acc, v) => [acc[0] + v[0], acc[1] + v[1], acc[2] + v[2]], [0, 0, 0]);
    return [s[0] / list.length, s[1] / list.length, s[2] / list.length];
  },
};

/** Work out a stick's axes from the three calibration poses. Throws with a plain-English message if a step looks wrong. */
export function solveCalibration({ flat, heels, heelUp, turned }) {
  const a1 = vec.norm(flat);
  const a2 = vec.norm(turned);
  const h = vec.norm(heelUp || heels);

  const u = vec.norm(vec.add(a1, a2));

  // How far apart the two standing readings are tells us the slope at the
  // calibration spot. More than ~12% means the turn probably wasn't 180°
  // on the same spot, or the stick moved.
  const spotSlopePct = (Math.tan(Math.acos(Math.min(1, vec.dot(a1, a2))) / 2) * 100);
  if (spotSlopePct > 12) {
    throw new Error('The two standing readings are too different. Turn around on exactly the same spot and check the sticks are tight on your shoes.');
  }

  // Lifting the toes tips "up" toward the toe in the foot's frame; lifting the
  // heel tips it toward the heel.
  const d = vec.sub(h, a1);
  const dPerp = vec.sub(d, vec.scale(u, vec.dot(d, u)));
  if (vec.len(dPerp) < 0.05) {
    throw new Error(
      heelUp
        ? 'Not enough heel lift. Rise onto the ball of that foot, heel about 5 cm up, and hold for a second.'
        : 'Not enough heel rock. Lift your toes higher (about a hand-width) and hold still.'
    );
  }
  const f = heelUp ? vec.scale(vec.norm(dPerp), -1) : vec.norm(dPerp);
  const r = vec.norm(vec.cross(f, u));
  return { u, f, r, spotSlopePct: round1(spotSlopePct), at: Date.now() };
}

/**
 * Slope under one foot, in percent grade.
 *   cross > 0  ground is higher on the right of the foot
 *   along > 0  ground is higher toward the toe (facing uphill)
 */
export function footSlope(cal, up) {
  const a = vec.norm(up);
  const z = vec.dot(a, cal.u);
  return {
    cross: (vec.dot(a, cal.r) / z) * 100,
    along: (vec.dot(a, cal.f) / z) * 100,
  };
}

/** Average the feet that have a reading. Each item: { cal, up }. */
export function standSlope(feet) {
  const parts = feet.filter((x) => x && x.cal && x.up).map((x) => footSlope(x.cal, x.up));
  if (!parts.length) return null;
  const cross = parts.reduce((s, p) => s + p.cross, 0) / parts.length;
  const along = parts.reduce((s, p) => s + p.along, 0) / parts.length;
  const spread = parts.length === 2 ? Math.abs(parts[0].cross - parts[1].cross) : 0;
  return { cross, along, feet: parts.length, spread };
}

// Green speed. Stimp numbers are rough club values; the player can nudge the
// result with their personal break scale.
export const SPEEDS = {
  slow: { label: 'Slow', stimp: 8 },
  medium: { label: 'Medium', stimp: 10 },
  fast: { label: 'Fast', stimp: 11.5 },
  glassy: { label: 'Very fast', stimp: 13 },
};

export const PUTTER_M = 0.86; // a 34 inch putter

/**
 * Combine one or two readings into a start line (the Fall Line Read).
 *
 * Readings are taken standing on the line facing the hole, so a positive cross
 * slope means the right side is high and the ball breaks to the LEFT.
 *
 * One reading: used as is.
 * Two readings (ball half, hole half): the hole half counts for 2/3 because the
 * ball is slowest there. This weighting is a starting point, tweak in settings.
 *
 * With `distanceM` the roll model (roll.js) works out the start line:
 *   cups   how far to the high side of the hole centre to start the ball
 *   balls  how far to the high side of the far end of the putter, laid from
 *          the ball toward the hole, to roll the ball over
 * Without it only the slope is returned (cheap enough for live updates).
 */
export function aimFromReadings(readings, { speed = 'medium', stimp = null, holeWeight = 2 / 3, breakScale = 1, distanceM = null, putterM = PUTTER_M } = {}) {
  const valid = readings.filter(Boolean);
  if (!valid.length) return null;
  let cross, along;
  if (valid.length === 1) {
    ({ cross, along } = valid[0]);
  } else {
    const [ball, hole] = valid;
    cross = ball.cross * (1 - holeWeight) + hole.cross * holeWeight;
    along = (ball.along + hole.along) / 2;
  }
  const pct = Math.abs(cross);
  const straight = pct < 0.3;
  const out = {
    cross,
    along,
    pct: round1(pct),
    band: tiltBand(pct).key,
    breaks: straight ? 'straight' : cross > 0 ? 'left' : 'right',
    highSide: straight ? null : cross > 0 ? 'right' : 'left',
    hill: Math.abs(along) < 0.75 ? 'flat' : along > 0 ? 'uphill' : 'downhill',
    twoWay: valid.length === 2 && Math.sign(valid[0].cross) !== Math.sign(valid[1].cross) && Math.abs(valid[0].cross) > 0.3 && Math.abs(valid[1].cross) > 0.3,
  };
  if (distanceM == null) return out;

  const greenStimp = stimp ?? (SPEEDS[speed] || SPEEDS.medium).stimp;
  const line = straight ? { angle: 0, ok: true } : solveStartLine({ distance: distanceM, cross, along, stimp: greenStimp });
  const angle = Math.abs(line.angle) * breakScale;
  const holeM = Math.tan(angle) * distanceM;
  const spotM = Math.tan(angle) * Math.min(putterM, distanceM);
  return {
    ...out,
    distanceM,
    stimp: greenStimp,
    ok: line.ok,
    holeCm: Math.round(holeM * 100),
    cups: roundHalf(holeM / CUP_M),
    spotCm: Math.round(spotM * 1000) / 10,
    balls: roundHalf(spotM / BALL_M),
  };
}

/** Named tilt bands, used for guesses so players learn words before numbers. */
export const TILT_BANDS = [
  { key: 'flat', label: 'Flat', lo: 0, hi: 0.5, mid: 0.25 },
  { key: 'gentle', label: 'Gentle', lo: 0.5, hi: 1.5, mid: 1 },
  { key: 'moderate', label: 'Moderate', lo: 1.5, hi: 2.5, mid: 2 },
  { key: 'strong', label: 'Strong', lo: 2.5, hi: 3.5, mid: 3 },
  { key: 'severe', label: 'Severe', lo: 3.5, hi: Infinity, mid: 4 },
];
export function tiltBand(pct) {
  const p = Math.abs(pct);
  return TILT_BANDS.find((b) => p < b.hi) || TILT_BANDS[TILT_BANDS.length - 1];
}

/** "1½ cups left" style text. */
export function cupsText(n) {
  const whole = Math.floor(n);
  const half = n - whole >= 0.5;
  const num = whole === 0 && half ? '½' : `${whole}${half ? '½' : ''}`;
  return `${num} ${n > 1 ? 'cups' : 'cup'}`;
}
export function ballsText(n) {
  const whole = Math.floor(n);
  const half = n - whole >= 0.5;
  const num = whole === 0 && half ? '½' : `${whole}${half ? '½' : ''}`;
  return `${num} ${n > 1 ? 'balls' : 'ball'}`;
}

/** A short coaching line comparing the player's guess with the measurement. */
export function coach(guess, aim) {
  if (!guess || !aim) return null;
  const measured = aim.pct;
  const diff = guess.pct - measured;
  const lines = [];
  // A nearly straight putt has no wrong direction, only an over-read.
  if (aim.breaks === 'straight') {
    const ok = guess.pct <= 1;
    lines.push(ok ? 'Spot on. It’s nearly straight. Remember what level feels like.' : `It’s nearly straight (${round1(measured)}%). You over-read it by ${round1(diff)}%. Weight even on both feet means flat.`);
    return { dirOk: ok, diff: round1(diff), text: lines.join(' ') };
  }
  const dirOk = guess.breaks === aim.breaks;
  if (!dirOk && guess.breaks === 'straight') {
    lines.push(`It breaks ${round1(measured)}% to the ${aim.breaks}. Feel for the extra pressure on your ${aim.breaks} foot.`);
  } else if (!dirOk) {
    lines.push(`Direction was the other way: it breaks to the ${aim.breaks}. Feel for which foot carries more weight. That's the low side.`);
  } else if (Math.abs(diff) <= 0.5) {
    lines.push('Spot on. Remember how that felt in your feet.');
  } else if (diff > 0) {
    lines.push(`You over-read it by ${round1(diff)}%. Gentle slopes feel bigger than they are. Try a smaller number next time.`);
  } else {
    lines.push(`You under-read it by ${round1(-diff)}%. Feel for the extra pressure on your ${aim.breaks} foot.`);
  }
  return { dirOk, diff: round1(diff), text: lines.join(' ') };
}

/** Advice after the putt, based on how it missed. */
export function missAdvice(outcome, aim, speed) {
  if (!aim) return null;
  switch (outcome) {
    case 'holed':
      return 'Holed. The read and the pace matched.';
    case 'high':
      return 'Missed on the high side: it broke less than the read. If this keeps happening, the greens are slower than set, or you hit it firmer than dying pace.';
    case 'low':
      return `Missed low: it broke more than ${aim.cups != null ? cupsText(aim.cups) : 'the read'}. If this keeps happening, try ${speed === 'glassy' ? 'raising your break scale in Settings' : 'setting the greens one speed faster'}.`;
    case 'short':
      return 'Short putts break more. Aim for the ball to finish 30 to 45 cm past the hole.';
    case 'long':
      return 'Firm putts break less, so the start line only holds at dying pace. Ease off a touch.';
    default:
      return null;
  }
}

function roundHalf(x) {
  return Math.round(x * 2) / 2;
}

export function clamp(x, lo, hi) {
  return Math.min(hi, Math.max(lo, x));
}
export function round1(x) {
  return Math.round(x * 10) / 10;
}
