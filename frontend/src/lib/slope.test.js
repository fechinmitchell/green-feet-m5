import { test } from 'node:test';
import assert from 'node:assert/strict';
import { solveCalibration, footSlope, standSlope, aimFromReadings, coach, tiltBand, cupsText, ballsText } from './slope.js';
import { randomMount, calibrationPoses, sensorUp } from './sim.js';

function seeded(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

test('calibration recovers the true slope for crooked mounts on a sloped calibration spot', () => {
  const rand = seeded(42);
  for (let i = 0; i < 200; i++) {
    const mount = randomMount(rand, 10);
    const spot = { cross: (rand() * 2 - 1) * 5, along: (rand() * 2 - 1) * 5 };
    const { flat, heelUp, turned } = calibrationPoses(mount, spot);
    const cal = solveCalibration({ flat, heelUp, turned });
    const truth = { cross: (rand() * 2 - 1) * 5, along: (rand() * 2 - 1) * 5 };
    const got = footSlope(cal, sensorUp(mount, truth.cross, truth.along));
    assert.ok(Math.abs(got.cross - truth.cross) < 0.05, `cross ${got.cross} vs ${truth.cross}`);
    assert.ok(Math.abs(got.along - truth.along) < 0.05, `along ${got.along} vs ${truth.along}`);
  }
});

test('older toe-lift calibration still works', () => {
  const rand = seeded(9);
  const mount = randomMount(rand, 10);
  const { flat, heels, turned } = calibrationPoses(mount, { cross: 1, along: -2 });
  const cal = solveCalibration({ flat, heels, turned });
  const got = footSlope(cal, sensorUp(mount, 2, 3));
  assert.ok(Math.abs(got.cross - 2) < 0.05 && Math.abs(got.along - 3) < 0.05);
});

test('two feet average', () => {
  const rand = seeded(7);
  const feet = [0, 1].map(() => {
    const mount = randomMount(rand);
    const cal = solveCalibration(calibrationPoses(mount, { cross: 2, along: -1 }));
    return { cal, up: sensorUp(mount, 3, 1) };
  });
  const s = standSlope(feet);
  assert.ok(Math.abs(s.cross - 3) < 0.05);
  assert.equal(s.feet, 2);
});

test('calibration rejects a lazy heel rock or heel lift', () => {
  const mount = randomMount(seeded(1));
  const { flat, turned } = calibrationPoses(mount);
  assert.throws(() => solveCalibration({ flat, turned, heels: sensorUp(mount, 0, 1) }), /heel rock/);
  assert.throws(() => solveCalibration({ flat, turned, heelUp: sensorUp(mount, 0, -1) }), /heel lift/);
});

test('aim: right side high breaks left, start line on the right, faster greens break more', () => {
  const a = aimFromReadings([{ cross: 2, along: 0 }], { speed: 'medium', distanceM: 3 });
  assert.equal(a.breaks, 'left');
  assert.equal(a.highSide, 'right');
  assert.ok(a.cups >= 2 && a.cups <= 3, `cups ${a.cups}`);
  assert.ok(a.balls >= 1.5 && a.balls <= 2.5, `balls ${a.balls}`);
  const fast = aimFromReadings([{ cross: 2, along: 0 }], { speed: 'glassy', distanceM: 3 });
  assert.ok(fast.holeCm > a.holeCm);
  assert.equal(aimFromReadings([{ cross: -0.1, along: 0 }], { distanceM: 3 }).breaks, 'straight');
  assert.equal(aimFromReadings([{ cross: -0.1, along: 0 }], { distanceM: 3 }).cups, 0);
});

test('aim: without a distance only the slope is worked out', () => {
  const a = aimFromReadings([{ cross: 2, along: 0 }]);
  assert.equal(a.cups, undefined);
  assert.equal(a.band, 'moderate');
});

test('aim: break scale and putter length', () => {
  const base = aimFromReadings([{ cross: 1.5, along: 0 }], { distanceM: 4 });
  const more = aimFromReadings([{ cross: 1.5, along: 0 }], { distanceM: 4, breakScale: 1.3 });
  assert.ok(more.holeCm > base.holeCm);
  const longPutter = aimFromReadings([{ cross: 1.5, along: 0 }], { distanceM: 4, putterM: 0.9 });
  assert.ok(longPutter.spotCm > base.spotCm);
});

test('tilt bands and text', () => {
  assert.equal(tiltBand(0.2).key, 'flat');
  assert.equal(tiltBand(-1.2).key, 'gentle');
  assert.equal(tiltBand(4.2).key, 'severe');
  assert.equal(cupsText(1.5), '1½ cups');
  assert.equal(cupsText(0.5), '½ cup');
  assert.equal(ballsText(1), '1 ball');
});

test('aim: two readings weight the hole end and spot a double breaker', () => {
  const a = aimFromReadings([{ cross: -1.5, along: 0 }, { cross: 2.5, along: 0 }]);
  assert.ok(Math.abs(a.cross - (-1.5 / 3 + 2.5 * 2 / 3)) < 1e-9);
  assert.equal(a.twoWay, true);
});

test('coach compares guess with reading', () => {
  const aim = aimFromReadings([{ cross: -2.5, along: 0 }]);
  assert.equal(coach({ pct: 2, breaks: 'right' }, aim).dirOk, true);
  assert.equal(coach({ pct: 2, breaks: 'left' }, aim).dirOk, false);
  const flat = aimFromReadings([{ cross: 0.2, along: -2 }]);
  const c = coach({ pct: 2, breaks: 'right' }, flat);
  assert.match(c.text, /nearly straight/);
  assert.doesNotMatch(c.text, /other way/);
});
