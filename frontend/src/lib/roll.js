// Roll model for the Fall Line Read.
//
// A putt is simulated as a ball rolling on a tilted plane. Gravity pulls it
// down the slope; the green's friction slows it down. We search for the start
// direction and speed that send the ball through the middle of the hole at
// "dying pace" (it would stop a little past the hole), then report that start
// line two ways:
//
//   cups  how far left or right of the hole centre the ball must start
//         (one cup = 10.8 cm)
//   balls how far to the side of the far end of your putter, laid on the green
//         from the ball toward the hole, the ball must roll over
//         (one ball = 4.27 cm)
//
// This is plain physics. It does not use any published break charts.
//
// Units: metres, seconds, percent grade. Axes: x runs from ball to hole,
// y points to the LEFT of the line. A positive `cross` means the RIGHT side is
// high, so gravity pushes the ball left (+y). A positive `along` means uphill.

export const CUP_M = 0.108;
export const BALL_M = 0.0427;
export const FT = 0.3048;
const G = 9.81;
const ROLL = 5 / 7; // a rolling ball feels 5/7 of the slope's pull
const STIMP_V0 = 1.83; // ball speed off a stimpmeter ramp, m/s; the stimp number is how many feet it then rolls

/** Friction deceleration (m/s^2) for a stimpmeter reading. */
export function frictionForStimp(stimp) {
  return (STIMP_V0 * STIMP_V0) / (2 * Math.max(4, stimp) * FT);
}

/**
 * Roll one ball. Returns where it is when it first reaches x = holeX (or null
 * if it stops before), and where it finally stops.
 */
export function rollBall({ v0, angle, cross, along, decel, holeX, dt = 0.004, maxT = 30, path = null, every = 10 }) {
  const gx = -ROLL * G * (along / 100);
  const gy = ROLL * G * (cross / 100);
  let x = 0,
    y = 0;
  let vx = v0 * Math.cos(angle),
    vy = v0 * Math.sin(angle);
  let atHole = null;
  let step = 0;
  if (path) path.push({ x: 0, y: 0 });
  for (let t = 0; t < maxT; t += dt) {
    const v = Math.hypot(vx, vy);
    if (v < 0.005) {
      // Stopped, unless the slope is steeper than friction can hold.
      if (Math.hypot(gx, gy) < decel) break;
    }
    const fx = v > 1e-6 ? (-decel * vx) / v : 0;
    const fy = v > 1e-6 ? (-decel * vy) / v : 0;
    const nvx = vx + (gx + fx) * dt;
    const nvy = vy + (gy + fy) * dt;
    // Friction can stop the ball but never push it backwards.
    if (v > 1e-6 && nvx * vx + nvy * vy < 0 && Math.hypot(gx, gy) < decel) {
      vx = 0;
      vy = 0;
      break;
    }
    const px = x;
    const py = y;
    x += ((vx + nvx) / 2) * dt;
    y += ((vy + nvy) / 2) * dt;
    vx = nvx;
    vy = nvy;
    if (path && ++step % every === 0) path.push({ x, y });
    if (!atHole && px < holeX && x >= holeX) {
      const f = (holeX - px) / (x - px);
      atHole = { y: py + f * (y - py), v: Math.hypot(vx, vy) };
    }
  }
  if (path) path.push({ x, y });
  return { atHole, stop: { x, y } };
}

/**
 * Find the start line for a putt.
 *   distance  metres from ball to hole
 *   cross     tilt across the line, percent (positive = right side high)
 *   along     hill along the line, percent (positive = uphill)
 *   stimp     green speed
 *   past      dying pace: how far past the hole the ball would stop, metres
 * Returns { angle (radians, positive = start left of the hole), holeOffset
 * (metres at the hole, positive = left), v0, ok }.
 */
export function solveStartLine({ distance, cross, along = 0, stimp = 10, past = 0.4 }) {
  const decel = frictionForStimp(stimp);
  const holeX = distance;
  const pullAlong = -ROLL * G * (along / 100);
  // Downhill steeper than the green can hold: the ball will never stop.
  if (pullAlong >= decel * 0.95) return { angle: 0, holeOffset: 0, v0: 0, ok: false, reason: 'too-steep' };

  // For a start angle, find the speed that stops the ball `past` beyond the hole.
  const speedFor = (angle) => {
    let lo = 0.05,
      hi = 12;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      const r = rollBall({ v0: mid, angle, cross, along, decel, holeX: holeX + past, dt: 0.01 });
      if (r.atHole) hi = mid;
      else lo = mid;
    }
    return hi;
  };
  const missAt = (angle) => {
    const v0 = speedFor(angle);
    const r = rollBall({ v0, angle, cross, along, decel, holeX });
    return { miss: r.atHole ? r.atHole.y : null, v0 };
  };

  if (Math.abs(cross) < 0.01) {
    return { angle: 0, holeOffset: 0, v0: missAt(0).v0, ok: true };
  }
  // When the right side is high, gravity pushes the ball left (+y), so it must
  // start to the right (-y) and curve back. Search angles on that side only.
  const sign = cross > 0 ? -1 : 1;
  let lo = 0,
    hi = 0.5; // up to about 29 degrees
  let best = { angle: 0, v0: 0 };
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    const { miss, v0 } = missAt(sign * mid);
    best = { angle: sign * mid, v0 };
    // miss measured in +y. With too little angle the ball ends up on the
    // gravity side (sign of miss = -sign); with too much, on the start side.
    if (miss == null || Math.sign(miss) === sign) hi = mid;
    else lo = mid;
  }
  return { angle: best.angle, holeOffset: Math.tan(best.angle) * distance, v0: best.v0, ok: true };
}

/**
 * The ball's path for a putt hit on its solved start line, for drawing.
 * Returns { points: [{x, y}] in metres (x toward the hole, y to the left),
 * angle, holeOffset, ok }. The path runs until the ball stops.
 */
export function puttPath({ distance, cross, along = 0, stimp = 10, past = 0.4 }) {
  const line = solveStartLine({ distance, cross, along, stimp, past });
  if (!line.ok) return { points: [], ...line };
  const points = [];
  rollBall({ v0: line.v0, angle: line.angle, cross, along, decel: frictionForStimp(stimp), holeX: distance, dt: 0.004, path: points, every: 8 });
  return { points, ...line };
}
