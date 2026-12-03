// Must match firmware/src/main.cpp
export const SERVICE = '6a4e0001-6f1d-4b8e-9f33-6f72e3f2a7c1';
export const TILT = '6a4e0002-6f1d-4b8e-9f33-6f72e3f2a7c1';
export const EVENT = '6a4e0003-6f1d-4b8e-9f33-6f72e3f2a7c1';
export const CMD = '6a4e0004-6f1d-4b8e-9f33-6f72e3f2a7c1';
export const INFO = '6a4e0005-6f1d-4b8e-9f33-6f72e3f2a7c1';
export const BATT = '6a4e0006-6f1d-4b8e-9f33-6f72e3f2a7c1'; // firmware 1.3.0+
export const NAME_PREFIX = 'GreenFeet';

/** 20-byte tilt packet -> { up: [x,y,z], motion, battery, charging, seq } */
export function parseTilt(dataView) {
  const le = true;
  return {
    up: [dataView.getFloat32(0, le), dataView.getFloat32(4, le), dataView.getFloat32(8, le)],
    motion: dataView.getFloat32(12, le),
    battery: dataView.getUint8(16),
    charging: (dataView.getUint8(17) & 2) !== 0,
    accurate: (dataView.getUint8(17) & 4) !== 0, // firmware 1.6.0+: % from the charge counter
    seq: dataView.getUint16(18, le),
  };
}

/** 16-byte battery packet -> { v, ma (negative = draining), mah (charge counter), pct, charging } */
export function parseBatt(dataView) {
  const le = true;
  return {
    v: dataView.getFloat32(0, le),
    ma: dataView.getFloat32(4, le),
    mah: dataView.getFloat32(8, le),
    pct: dataView.getUint8(12),
    charging: (dataView.getUint8(13) & 2) !== 0,
    screenOn: (dataView.getUint8(13) & 4) !== 0, // firmware 1.4.0+
    fast: (dataView.getUint8(13) & 8) !== 0,
    accurate: (dataView.getUint8(13) & 16) !== 0,
  };
}

/** "fw=1.0.0;side=L;id=AB12" -> { fw, side, id } */
export function parseInfo(text) {
  const out = {};
  for (const part of text.split(';')) {
    const [k, v] = part.split('=');
    if (k) out[k.trim()] = (v || '').trim();
  }
  return out;
}

/** Stick screen is 135 px wide: keep text short and ASCII. */
export function dispCommand(title = '', value = '', sub = '') {
  const clean = (s) => String(s).replace(/[|]/g, '/').replace(/[^\x20-\x7E\n]/g, '').replace(/\n/g, '\\n');
  return `disp:${clean(title).slice(0, 10)}|${clean(value).slice(0, 6)}|${clean(sub).slice(0, 60)}`;
}

// ---- Putter Control (firmware 1.7.0+, info has "pc=1") ----
export const PUTT = '6a4e0007-6f1d-4b8e-9f33-6f72e3f2a7c1';
export const PHASES = ['idle', 'ready', 'back', 'through', 'follow'];

/**
 * One Putter Control packet (see firmware/src/putter.cpp) ->
 *  { type: 'live', phase, theta, face, speed, ms, lean, lie }
 *  { type: 'result', valid, left, n, tempo, backMs, downMs, face, path, speed, backM, thruM, lean }
 *  { type: 'trace', n, first, points: [{ theta, face }] }
 *  { type: 'cal', stage, pct, lie, aim, quality, ok, hand, armed }
 * Angles in degrees (face + = open, path + = in to out, theta + = back), speed in m/s.
 */
export function parsePutt(dv) {
  const le = true;
  const t = String.fromCharCode(dv.getUint8(0));
  if (t === 'L')
    return {
      type: 'live',
      phase: PHASES[dv.getUint8(1)] || 'idle',
      theta: dv.getInt16(2, le) / 100,
      face: dv.getInt16(4, le) / 100,
      speed: dv.getUint16(6, le) / 1000,
      ms: dv.getUint16(8, le),
      lean: dv.getInt16(10, le) / 10,
      lie: dv.getInt16(12, le) / 10,
    };
  if (t === 'R')
    return {
      type: 'result',
      valid: (dv.getUint8(1) & 1) !== 0,
      left: (dv.getUint8(1) & 2) !== 0,
      n: dv.getUint16(2, le),
      tempo: dv.getUint16(4, le) / 100,
      backMs: dv.getUint16(6, le),
      downMs: dv.getUint16(8, le),
      face: dv.getInt16(10, le) / 100,
      path: dv.getInt16(12, le) / 100,
      speed: dv.getUint16(14, le) / 1000,
      backM: dv.getUint16(16, le) / 1000,
      thruM: dv.getUint8(18) / 100,
      lean: dv.getInt8(19) / 10,
    };
  if (t === 'T') {
    const count = dv.getUint8(3);
    const points = [];
    for (let i = 0; i < count; i++) points.push({ theta: dv.getInt16(4 + i * 4, le) / 100, face: dv.getInt16(6 + i * 4, le) / 100 });
    return { type: 'trace', n: dv.getUint8(1), first: dv.getUint8(2), points };
  }
  if (t === 'C')
    return {
      type: 'cal',
      stage: dv.getUint8(1), // 1 twirling, 2 twirl done, 3 holding square, 4 square done, 9 try again
      pct: dv.getUint8(2),
      lie: dv.getInt16(3, le) / 10,
      aim: dv.getInt16(5, le) / 10,
      quality: dv.getInt16(7, le) / 1000,
      ok: dv.getUint8(9) === 1,
      hand: String.fromCharCode(dv.getUint8(10)),
      armed: dv.getUint8(11) === 1,
    };
  return null;
}
