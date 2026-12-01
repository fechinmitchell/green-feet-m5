// The start line, drawn from the roll model: the real curve of the putt, the
// cups beside the hole, the aim point and the putter-length spot.
import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { CUP_M, cupsText, puttPath, type Aim } from '../core';
import { SVG_FONT } from './layout';
import { C } from './theme';

const W = 320;
const H = 430;
const CX = W / 2;
const Y_HOLE = 96;
const Y_BALL = 384;
const T = { fontFamily: SVG_FONT, fontWeight: '700' as const };

export function StartLineArt({ aim, putterM }: { aim: Aim; putterM: number }) {
  const D = aim.distanceM ?? 3;
  const path = useMemo(
    () => (aim.ok && aim.highSide ? puttPath({ distance: D, cross: aim.cross, along: aim.along, stimp: aim.stimp ?? 10 }) : null),
    [aim.ok, aim.highSide, D, aim.cross, aim.along, aim.stimp],
  );

  const dir = aim.highSide === 'left' ? -1 : 1; // +1: aim to the right
  const aimM = (aim.holeCm ?? 0) / 100; // aim point beside the hole, metres
  const a = (Y_BALL - Y_HOLE) / D; // px per metre along the putt
  const pts = path?.points ?? [];
  const maxLat = Math.max(aimM + CUP_M, ...pts.map((p) => Math.abs(p.y)), CUP_M * 1.5);
  const L = Math.min(260, 128 / maxLat); // px per metre sideways
  const stretch = L / a;
  const sx = (yLeft: number) => CX - yLeft * L; // path y is to the LEFT
  const sy = (x: number) => Y_BALL - x * a;
  const cupRx = (CUP_M / 2) * L;
  const cupRy = Math.max(cupRx * 0.45, Math.min(cupRx, (CUP_M / 2) * a));
  const aimX = CX + dir * aimM * L;
  const spotAlong = Math.min(putterM, D * 0.9);
  const spotX = CX + dir * ((aim.spotCm ?? 0) / 100) * L;
  const ghostCups = aim.cups ? Math.ceil(aim.cups) : 0;

  const d = pts.length
    ? 'M' +
      pts
        .filter((p) => sy(p.x) > 8)
        .map((p) => `${sx(p.y).toFixed(1)} ${sy(p.x).toFixed(1)}`)
        .join(' L')
    : '';
  const low = dir > 0 ? 'left' : 'right';

  return (
    <View style={{ width: '100%', maxWidth: 400, aspectRatio: W / H, alignSelf: 'center' }}>
      <Svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" accessibilityLabel={aim.cups ? `Aim ${cupsText(aim.cups)} ${aim.highSide} of the hole` : 'Aim at the hole centre'}>
        <Defs>
          <LinearGradient id="slG" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#4FAE73" />
            <Stop offset="1" stopColor="#3A9460" />
          </LinearGradient>
          <ClipPath id="slClip">
            <Rect x="0" y="0" width={W} height={H} rx="22" />
          </ClipPath>
        </Defs>
        <G clipPath="url(#slClip)">
          <Rect width={W} height={H} fill="url(#slG)" />
          {Array.from({ length: 8 }).map((_, i) => (
            <Rect key={i} x={i * 40} y="0" width="20" height={H} fill="#ffffff" opacity="0.05" />
          ))}

          {/* slope: which way it falls */}
          <G transform={`translate(${low === 'left' ? 18 : W - 18} 26)`}>
            <Path
              d={low === 'left' ? 'M40 0 L0 0 M10 -7 L0 0 L10 7' : 'M-40 0 L0 0 M-10 -7 L0 0 L-10 7'}
              stroke="#ffffff"
              strokeOpacity="0.9"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <SvgText x={low === 'left' ? 48 : -48} y="4" textAnchor={low === 'left' ? 'start' : 'end'} fontSize="11" fill="#ffffff" {...T}>
              {aim.highSide ? `slopes down to the ${low}` : 'about straight'}
            </SvgText>
          </G>

          {/* the hole line: ghost cups out to the aim point */}
          {Array.from({ length: ghostCups }).map((_, k) => (
            <G key={k}>
              <Ellipse cx={CX + dir * (k + 1) * CUP_M * L} cy={Y_HOLE} rx={cupRx} ry={cupRy} fill="none" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="1.5" strokeDasharray="3 3" />
              <SvgText x={CX + dir * (k + 1) * CUP_M * L} y={Y_HOLE + cupRy + 14} textAnchor="middle" fontSize="10" fill="#ffffff" opacity="0.85" {...T}>
                {k + 1}
              </SvgText>
            </G>
          ))}
          <Ellipse cx={CX} cy={Y_HOLE} rx={cupRx} ry={cupRy} fill="#0B1A10" />
          <Ellipse cx={CX} cy={Y_HOLE - 0.5} rx={cupRx} ry={cupRy} fill="none" stroke="#ffffff" strokeOpacity="0.6" strokeWidth="1.2" />

          {/* start line: straight from the ball to the aim point */}
          {aim.ok && <Line x1={CX} y1={Y_BALL} x2={aimX} y2={Y_HOLE} stroke="#ffffff" strokeOpacity="0.85" strokeWidth="2" strokeDasharray="6 6" />}

          {/* the putt itself, from the roll model */}
          {d ? (
            <Path d={d} fill="none" stroke={C.sun} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          ) : aim.ok ? (
            <Line x1={CX} y1={Y_BALL} x2={CX} y2={Y_HOLE - 30} stroke={C.sun} strokeWidth="3.5" strokeLinecap="round" />
          ) : null}

          {/* aim point */}
          {aim.ok && aim.cups ? (
            <G>
              <Circle cx={aimX} cy={Y_HOLE} r="7" fill={C.flag} stroke="#ffffff" strokeWidth="2" />
              <Rect x={aimX - 52} y={Y_HOLE - 40} width="104" height="24" rx="12" fill="#ffffff" />
              <SvgText x={aimX} y={Y_HOLE - 24} textAnchor="middle" fontSize="12" fill={C.flag} {...T}>
                {`aim ${cupsText(aim.cups)}`}
              </SvgText>
            </G>
          ) : null}

          {/* putter laid toward the hole, and the spot beside its far end */}
          <Rect x={CX - 2.5} y={sy(spotAlong)} width="5" height={spotAlong * a - 10} rx="2.5" fill="#E9ECE6" opacity="0.95" />
          <Rect x={CX - 9} y={Y_BALL - 14} width="18" height="7" rx="3" fill="#E9ECE6" />
          <SvgText x={CX - dir * 12} y={sy(spotAlong / 2)} textAnchor={dir > 0 ? 'end' : 'start'} fontSize="10" fill="#ffffff" {...T}>
            putter
          </SvgText>
          {aim.ok && !!aim.cups && (
            <G>
              <Circle cx={spotX} cy={sy(spotAlong)} r="6" fill={C.flag} stroke="#ffffff" strokeWidth="2" />
              <SvgText x={spotX + dir * 12} y={sy(spotAlong) + 4} textAnchor={dir > 0 ? 'start' : 'end'} fontSize="11" fill="#ffffff" {...T}>
                spot
              </SvgText>
            </G>
          )}

          {/* ball */}
          <Ellipse cx={CX + 2} cy={Y_BALL + 6} rx="9" ry="3" fill="#0B2214" opacity="0.3" />
          <Circle cx={CX} cy={Y_BALL} r="7.5" fill="#ffffff" />

          {/* key */}
          <G transform={`translate(14 ${H - 16})`}>
            <Line x1="0" y1="-4" x2="18" y2="-4" stroke={C.sun} strokeWidth="3.5" strokeLinecap="round" />
            <SvgText x="24" y="0" fontSize="10" fill="#ffffff" {...T}>
              ball’s roll
            </SvgText>
            <Line x1="86" y1="-4" x2="104" y2="-4" stroke="#ffffff" strokeWidth="2" strokeDasharray="4 4" />
            <SvgText x="110" y="0" fontSize="10" fill="#ffffff" {...T}>
              start line
            </SvgText>
            {stretch > 1.3 && (
              <SvgText x={W - 28} y="0" textAnchor="end" fontSize="10" fill="#ffffff" opacity="0.8" {...T}>
                {`sideways ×${Math.round(stretch)}`}
              </SvgText>
            )}
          </G>
        </G>
      </Svg>
    </View>
  );
}
