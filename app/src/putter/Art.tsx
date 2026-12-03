// Drawings for Putter Control.
import { Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Rect, Text as T } from 'react-native-svg';
import { SVG_FONT } from '../ui/layout';
import { C } from '../ui/theme';
import { gradeFace, type Hand, type Stroke } from './model';

const F = { fontFamily: SVG_FONT, fontWeight: '700' as const };
export const LIVE = { bg: '#0E1F15', panel: '#13291C', line: '#2f5a40', text: '#8fb39c', green: '#3ddc84', amber: '#F2B53A' };
const gradeCol = (g: string, dark = false) => (g === 'good' ? (dark ? LIVE.green : C.green2) : g === 'warn' ? (dark ? LIVE.amber : '#B7791F') : C.flag);

/**
 * Looking down at address: the target line, the ball and the putter head,
 * which moves back and through with the stroke and turns with the face.
 * The hole is to the left for a right-hander and to the right for a left-hander.
 */
export function TopDown({ width, height = 280, hand, theta, face, rp, trail, ghost, phase }: { width: number; height?: number; hand: Hand; theta: number; face: number; rp: number; trail: number[]; ghost?: number[]; phase: string }) {
  const dir = hand === 'L' ? -1 : 1; // + on screen = away from the hole
  const cy = height * 0.52;
  const ballX = hand === 'L' ? width * 0.62 : width * 0.38;
  const scale = (width * 0.5) / 40; // px per cm: 40 cm of backswing fills half
  const cm = (th: number) => (rp * th * Math.PI) / 180 * 100;
  const xOf = (th: number) => ballX + dir * (11 + cm(th) * scale);
  const hx = xOf(theta);
  const holeX = hand === 'L' ? width - 14 : 14;
  // Turn the face by its angle, exaggerated 4x so a degree shows. Open points
  // the face up the screen (away from you) for either hand; with the hole on
  // the other side, that is the opposite turn for a left-hander.
  const ang = (hand === 'L' ? -1 : 1) * face * 4;
  const line = (list: number[]) => (list.length > 1 ? 'M' + list.map((th) => `${xOf(th).toFixed(1)} ${cy}`).join(' L') : '');
  const ticks = [0, 10, 20, 30];
  return (
    <Svg width={width} height={height}>
      <Rect width={width} height={height} rx={14} fill={LIVE.panel} />
      <Line x1={10} y1={cy} x2={width - 10} y2={cy} stroke={LIVE.line} strokeDasharray="6 6" />
      <T {...F} x={hand === 'L' ? width - 16 : 16} y={cy - 12} fontSize={10} fill={LIVE.text} textAnchor={hand === 'L' ? 'end' : 'start'}>
        {hand === 'L' ? 'TO THE HOLE →' : '← TO THE HOLE'}
      </T>
      <Circle cx={holeX} cy={cy} r={4} fill="#000" />
      {ticks.map((t) => {
        const x = ballX + dir * (11 + t * scale);
        return (
          <G key={t}>
            <Line x1={x} y1={height - 42} x2={x} y2={height - 32} stroke={LIVE.line} />
            <T {...F} x={x} y={height - 18} fontSize={9.5} fill={LIVE.text} textAnchor="middle">
              {t === 30 ? '30 cm' : String(t)}
            </T>
          </G>
        );
      })}
      <Line x1={ballX + dir * 11} y1={height - 37} x2={ballX + dir * (11 + 30 * scale)} y2={height - 37} stroke={LIVE.line} />
      {ghost && ghost.length > 1 ? <Path d={line(ghost)} stroke="#3d6b50" strokeWidth={3} fill="none" strokeLinecap="round" /> : null}
      <Circle cx={ballX} cy={cy} r={9} fill="#fff" />
      {trail.length > 1 ? <Path d={line(trail)} stroke={LIVE.green} strokeWidth={4} fill="none" strokeLinecap="round" /> : null}
      <G transform={`translate(${hx},${cy}) rotate(${ang})`}>
        <Rect x={dir > 0 ? -2 : -12} y={-30} width={14} height={60} rx={4} fill="#cfd6da" />
        <Line x1={dir > 0 ? -2 : 2} y1={-30} x2={dir > 0 ? -2 : 2} y2={30} stroke={gradeCol(gradeFace(face), true)} strokeWidth={3} />
      </G>
      {phase !== 'idle' && phase !== 'ready' ? (
        <T {...F} x={hx} y={cy - 42} fontSize={11} fill={gradeCol(gradeFace(face), true)} textAnchor="middle">
          {`face ${Math.abs(face).toFixed(1)}° ${face >= 0 ? 'open' : 'shut'}`}
        </T>
      ) : null}
    </Svg>
  );
}

/** Backswing vs through-swing time, with the goal marked. */
export function TempoBar({ back, through, goal = 2, dark }: { back: number; through: number; goal?: number; dark?: boolean }) {
  const total = back + through || 1;
  const goalAt = goal / (goal + 1);
  return (
    <View>
      <View style={{ height: 16, borderRadius: 8, backgroundColor: dark ? '#1f3a29' : C.line, flexDirection: 'row', overflow: 'hidden' }}>
        <View style={{ width: `${(back / total) * 100}%`, backgroundColor: dark ? LIVE.green : C.green2 }} />
        <View style={{ width: `${(through / total) * 100}%`, backgroundColor: dark ? LIVE.amber : C.sun }} />
      </View>
      <View style={{ position: 'absolute', left: `${goalAt * 100}%`, top: -5, width: 2, height: 26, backgroundColor: dark ? '#fff' : C.ink }} />
    </View>
  );
}

/** Face angle through the stroke (back half shaded), impact marked. */
export function FaceTrace({ trace, width, height = 96 }: { trace: { theta: number; face: number }[]; width: number; height?: number }) {
  if (trace.length < 4) return <View style={{ height }} />;
  let top = 0;
  trace.forEach((p, i) => p.theta > trace[top].theta && (top = i));
  let imp = trace.findIndex((p, i) => i > top && p.theta <= 0);
  if (imp < 0) imp = trace.length - 1;
  const lim = Math.max(2, ...trace.map((p) => Math.abs(p.face))) * 1.15;
  const x = (i: number) => (i / (trace.length - 1)) * width;
  const y = (f: number) => height / 2 - (f / lim) * (height / 2 - 8);
  const d = 'M' + trace.map((p, i) => `${x(i).toFixed(1)} ${y(p.face).toFixed(1)}`).join(' L');
  return (
    <Svg width={width} height={height}>
      <Rect x={0} y={0} width={x(top)} height={height} fill="#F4F8F5" />
      <Line x1={0} y1={height / 2} x2={width} y2={height / 2} stroke={C.line} />
      <T {...F} x={4} y={12} fontSize={9.5} fill={C.muted}>BACK</T>
      <T {...F} x={x(top) + 4} y={12} fontSize={9.5} fill={C.muted}>THROUGH</T>
      <T {...F} x={width - 4} y={12} fontSize={9} fill={C.muted} textAnchor="end">open ↑</T>
      <Path d={d} fill="none" stroke={C.green2} strokeWidth={2.5} />
      <Line x1={x(imp)} y1={0} x2={x(imp)} y2={height} stroke={C.flag} strokeDasharray="3 3" />
      <T {...F} x={x(imp) + 4} y={height - 6} fontSize={9.5} fill={C.flag}>impact</T>
    </Svg>
  );
}

/** Face at impact for every putt in a session: one dot each, the within-1° band shaded. */
export function FaceDots({ strokes, width, height = 120 }: { strokes: Stroke[]; width: number; height?: number }) {
  const lim = 3;
  const y = (f: number) => height / 2 - (Math.max(-lim, Math.min(lim, f)) / lim) * (height / 2 - 10);
  const step = strokes.length > 1 ? (width - 24) / (strokes.length - 1) : 0;
  return (
    <Svg width={width} height={height}>
      <Rect x={0} y={y(1)} width={width} height={y(-1) - y(1)} fill={C.greenSoft} />
      <Line x1={0} y1={y(0)} x2={width} y2={y(0)} stroke={C.green2} strokeDasharray="4 4" />
      <T {...F} x={4} y={12} fontSize={9.5} fill={C.muted}>3° open</T>
      <T {...F} x={4} y={height - 4} fontSize={9.5} fill={C.muted}>3° shut</T>
      <T {...F} x={width - 4} y={y(1) + 12} fontSize={9.5} fill={C.green2} textAnchor="end">within 1°</T>
      {strokes.map((s, i) => (
        <Circle key={s.at} cx={12 + i * step} cy={y(s.face)} r={4.5} fill={gradeCol(gradeFace(s.face))} />
      ))}
    </Svg>
  );
}

/** How to fit the stick: looking down at address, for either hand. */
export function MountArt({ hand, width }: { hand: Hand; width: number }) {
  const h = 260;
  const L = hand === 'L';
  // draw for a left-hander (hole on the right), mirror the shapes for a right-hander
  const mx = (x: number) => (L ? x : width - x);
  const k = width / 338;
  const X = (x: number) => mx(x * k);
  return (
    <Svg width={width} height={h}>
      <Rect width={width} height={h} rx={10} fill="#EEF4EF" />
      <T {...F} x={14} y={22} fontSize={11} fill={C.muted}>LOOKING DOWN AT ADDRESS</T>
      <Line x1={X(18)} y1={82} x2={X(320)} y2={82} stroke="#9fb5a6" strokeDasharray="5 5" />
      <Circle cx={X(304)} cy={82} r={9} fill="#0d2416" />
      <Line x1={X(304)} y1={82} x2={X(304)} y2={44} stroke="#555" strokeWidth={2} />
      <Polygon points={`${X(304)},44 ${X(320)},50 ${X(304)},56`} fill={C.flag} />
      <T {...F} x={X(304)} y={106} fontSize={11} fill={C.muted} textAnchor="middle">hole</T>
      <Rect x={Math.min(X(124), X(142))} y={56} width={18 * k} height={56} rx={5} fill="#8d979c" />
      <Circle cx={X(156)} cy={82} r={11} fill="#fff" stroke="#bbb" />
      <Line x1={X(133)} y1={106} x2={X(126)} y2={232} stroke="#a9b0b4" strokeWidth={7} strokeLinecap="round" />
      <Rect x={Math.min(X(112), X(140))} y={200} width={28 * k} height={58} rx={9} fill="#2a2a2a" />
      <T {...F} x={X(150)} y={250} fontSize={11} fill={C.muted} textAnchor={L ? 'start' : 'end'}>grip</T>
      {/* mount + stick, flat on the shaft just under the grip, screen facing out toward the ball */}
      <Rect x={Math.min(X(78), X(92))} y={170} width={14 * k} height={20} rx={4} fill="#2f8f57" />
      <Rect x={Math.min(X(92), X(168))} y={167} width={76 * k} height={26} rx={5} fill="#1b1c1c" />
      <Rect x={Math.min(X(118), X(162))} y={171} width={44 * k} height={18} rx={2} fill="#000" />
      <Line x1={X(124)} y1={180} x2={X(150)} y2={180} stroke={LIVE.green} strokeWidth={4} />
      <Polygon points={`${X(150)},174 ${X(158)},180 ${X(150)},186`} fill={LIVE.green} />
      <Line x1={X(176)} y1={180} x2={X(258)} y2={180} stroke={C.flag} strokeWidth={2.5} />
      <Polygon points={`${X(258)},172 ${X(272)},180 ${X(258)},188`} fill={C.flag} />
      <T {...F} x={X(180)} y={160} fontSize={12} fill={C.flag} textAnchor={L ? 'start' : 'end'}>USB-C end and the</T>
      <T {...F} x={X(180)} y={208} fontSize={12} fill={C.flag} textAnchor={L ? 'start' : 'end'}>arrow point at the hole</T>
      <T {...F} x={X(14)} y={134} fontSize={11.5} fill={C.ink} textAnchor={L ? 'start' : 'end'}>flat on the shaft,</T>
      <T {...F} x={X(14)} y={148} fontSize={11.5} fill={C.ink} textAnchor={L ? 'start' : 'end'}>screen facing the ball</T>
      <T {...F} x={X(14)} y={222} fontSize={11} fill={C.muted} textAnchor={L ? 'start' : 'end'}>screw</T>
    </Svg>
  );
}

/** Small label + big number tile. */
export function Stat({ label, value, sub, grade, dark }: { label: string; value: string; sub?: string; grade?: 'good' | 'warn' | 'bad'; dark?: boolean }) {
  const col = grade ? gradeCol(grade, dark) : dark ? '#fff' : C.ink;
  return (
    <View style={{ flex: 1, backgroundColor: dark ? LIVE.panel : grade === 'warn' ? '#FFFBF0' : C.card, borderRadius: 14, borderWidth: dark ? 0 : 1, borderColor: grade === 'warn' ? '#efd59a' : C.line, padding: 12 }}>
      <Text style={{ fontSize: 11, fontWeight: '800', letterSpacing: 1, color: dark ? LIVE.text : C.muted }}>{label}</Text>
      <Text style={{ fontSize: 26, fontWeight: '800', color: col, marginTop: 2 }}>{value}</Text>
      {sub ? <Text style={{ fontSize: 12.5, color: dark ? LIVE.text : C.muted, marginTop: 2 }}>{sub}</Text> : null}
    </View>
  );
}
