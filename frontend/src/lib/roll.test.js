import { test } from 'node:test';
import assert from 'node:assert/strict';
import { solveStartLine, rollBall, frictionForStimp, FT, puttPath } from './roll.js';

const inches = (m) => m / 0.0254;

test('matches published break for a 10 ft putt at stimp 12', () => {
  // Golf Digest (2025): about 7 in on a 1% slope, about 10 in on 1.5%.
  const one = solveStartLine({ distance: 10 * FT, cross: 1, stimp: 12 });
  const oneHalf = solveStartLine({ distance: 10 * FT, cross: 1.5, stimp: 12 });
  assert.ok(Math.abs(inches(Math.abs(one.holeOffset)) - 7) < 1.5, `${inches(one.holeOffset)}`);
  assert.ok(Math.abs(inches(Math.abs(oneHalf.holeOffset)) - 10) < 2, `${inches(oneHalf.holeOffset)}`);
});

test('the solved start line really holes the putt at dying pace', () => {
  for (const [d, cross, along, stimp] of [[3, 2, 0, 10], [6, -1.5, 1, 11.5], [2, 3, -1.5, 9]]) {
    const r = solveStartLine({ distance: d, cross, along, stimp });
    assert.ok(r.ok);
    const ball = rollBall({ v0: r.v0, angle: r.angle, cross, along, decel: frictionForStimp(stimp), holeX: d });
    assert.ok(ball.atHole, 'reaches the hole');
    assert.ok(Math.abs(ball.atHole.y) < 0.01, `misses by ${ball.atHole.y}`);
    // starts on the high side
    assert.equal(Math.sign(r.angle), cross > 0 ? -1 : 1);
  }
});

test('uphill breaks less, downhill more, longer putts more', () => {
  const flat = Math.abs(solveStartLine({ distance: 3, cross: 2, stimp: 10 }).holeOffset);
  const up = Math.abs(solveStartLine({ distance: 3, cross: 2, along: 2, stimp: 10 }).holeOffset);
  const down = Math.abs(solveStartLine({ distance: 3, cross: 2, along: -2, stimp: 10 }).holeOffset);
  const long = Math.abs(solveStartLine({ distance: 6, cross: 2, stimp: 10 }).holeOffset);
  assert.ok(up < flat && flat < down);
  assert.ok(long > flat);
});

test('a downhill slope steeper than the green can hold is flagged', () => {
  assert.equal(solveStartLine({ distance: 3, cross: 1, along: -9, stimp: 13 }).ok, false);
});

test('puttPath ends near the hole and curves to the low side', () => {
  const r = puttPath({ distance: 3, cross: 2, along: 0, stimp: 10 });
  assert.ok(r.ok);
  const last = r.points[r.points.length - 1];
  assert.ok(last.x > 3 && last.x < 3.8, `stops just past the hole, got ${last.x}`);
  // right side high: starts right (negative y) and finishes near the centre line
  assert.ok(Math.min(...r.points.map((p) => p.y)) < -0.05);
  const atHole = r.points.find((p) => p.x >= 3);
  assert.ok(Math.abs(atHole.y) < 0.03, `passes the hole centre, off by ${atHole.y}`);
});
