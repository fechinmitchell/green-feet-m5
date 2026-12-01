// One picture for every lesson card. Curves come from the same roll model as
// the reads, so what the lessons show is what the app calculates.
import { useMemo, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { frictionForStimp, rollBall, solveStartLine } from '../core';
import { FallLineArt, FeetArt } from './Art';
import { SVG_FONT } from './layout';
import { C } from './theme';

export type Picture =
  | 'forces'
  | 'curve-late'
  | 'steeper'
  | 'percent'
  | 'eye-feet'
  | 'tilt-hill'
  | 'fall-line'
  | 'look-early'
  | 'low-clues'
  | 'straddle'
  | 'heavy-foot'
  | 'three-seconds'
  | 'bands'
  | 'gentle-bias'
  | 'guess-check'
  | 'dying-pace'
  | 'one-speed'
  | 'fast-greens'
  | 'set-pace'
  | 'cups'
  | 'putter-spot'
  | 'tee-gate'
  | 'uphill'
  | 'downhill'
  | 'two-spot'
  | 'hole-weight'
  | 'two-way';

const T = { fontFamily: SVG_FONT, fontWeight: '700' as const };
const VW = 320;
const VH = 190;

function Frame({ children, h = VH }: { children: ReactNode; h?: number }) {
  return (
    <View style={{ width: '100%', maxWidth: 560, aspectRatio: VW / h, alignSelf: 'center' }}>
      <Svg viewBox={`0 0 ${VW} ${h}`} width="100%" height="100%">
        <Defs>
          <LinearGradient id="laG" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#4FAE73" />
            <Stop offset="1" stopColor="#3A9460" />
          </LinearGradient>
        </Defs>
        {children}
      </Svg>
    </View>
  );
}

function Label({ x, y, children, color = C.green, anchor = 'middle', size = 11 }: { x: number; y: number; children: ReactNode; color?: string; anchor?: 'start' | 'middle' | 'end'; size?: number }) {
  return (
    <SvgText x={x} y={y} textAnchor={anchor} fontSize={size} fill={color} {...T}>
      {children}
    </SvgText>
  );
}

function Arrow({ x1, y1, x2, y2, color, w = 2.5 }: { x1: number; y1: number; x2: number; y2: number; color: string; w?: number }) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const h = 8;
  const p1 = `${x2 - h * Math.cos(a - 0.45)},${y2 - h * Math.sin(a - 0.45)}`;
  const p2 = `${x2 - h * Math.cos(a + 0.45)},${y2 - h * Math.sin(a + 0.45)}`;
  return (
    <G>
      <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={w} strokeLinecap="round" />
      <Polygon points={`${x2},${y2} ${p1} ${p2}`} fill={color} />
    </G>
  );
}

function Hole({ x, y, r = 8 }: { x: number; y: number; r?: number }) {
  return (
    <G>
      <Ellipse cx={x} cy={y} rx={r} ry={r * 0.55} fill="#0B1A10" />
      <Ellipse cx={x} cy={y - 0.5} rx={r} ry={r * 0.55} fill="none" stroke="#fff" strokeOpacity="0.6" />
    </G>
  );
}
function Ball({ x, y, r = 5.5 }: { x: number; y: number; r?: number }) {
  return <Circle cx={x} cy={y} r={r} fill="#fff" stroke={C.ink} strokeOpacity="0.25" />;
}

// ---- physics-drawn putts ----
type Putt = { cross: number; along?: number; stimp?: number; speed?: number; color: string; label: string; dots?: boolean };

function simulate(p: Putt, D: number, base?: { angle: number; v0: number }) {
  const stimp = p.stimp ?? 10;
  const line = base ?? solveStartLine({ distance: D, cross: p.cross, along: p.along ?? 0, stimp });
  const pts: { x: number; y: number }[] = [];
  rollBall({
    v0: (line.v0 ?? 0) * (p.speed ?? 1),
    angle: line.angle,
    cross: p.cross,
    along: p.along ?? 0,
    decel: frictionForStimp(stimp),
    holeX: D,
    dt: 0.004,
    path: pts as any,
    every: p.dots ? 60 : 8,
  });
  return pts;
}

/** Several putts from the same ball to the same hole, drawn to one scale. */
function Putts({ putts, D = 3, shared }: { putts: Putt[]; D?: number; shared?: Putt }) {
  const paths = useMemo(() => {
    const base = shared ? solveStartLine({ distance: D, cross: shared.cross, along: shared.along ?? 0, stimp: shared.stimp ?? 10 }) : undefined;
    // Draw each roll up to just past the hole.
    return putts.map((p) => simulate(p, D, base).filter((q) => q.x <= D + 0.12));
  }, [JSON.stringify(putts), D, JSON.stringify(shared)]);
  const yHole = 34,
    yBall = 172,
    cx = VW / 2 + 40;
  const a = (yBall - yHole) / D;
  const maxLat = Math.max(0.05, ...paths.flat().map((p) => Math.abs(p.y)));
  const L = Math.min(900, 80 / maxLat);
  const X = (y: number) => cx - y * L;
  const Y = (x: number) => yBall - x * a;
  const legend = putts.filter((p) => p.label);
  return (
    <Frame>
      <Rect width={VW} height={VH} rx="18" fill="url(#laG)" />
      <Line x1={cx} y1={yBall} x2={cx} y2={yHole} stroke="#fff" strokeOpacity="0.35" strokeDasharray="3 5" />
      <Hole x={cx} y={yHole} />
      {paths.map((pts, i) => {
        const p = putts[i];
        if (p.dots)
          return (
            <G key={i}>
              {pts.map((q, k) => (
                <Circle key={k} cx={X(q.y)} cy={Y(q.x)} r="3.2" fill={p.color} />
              ))}
            </G>
          );
        const d = 'M' + pts.map((q) => `${X(q.y).toFixed(1)} ${Y(q.x).toFixed(1)}`).join(' L');
        return <Path key={i} d={d} fill="none" stroke={p.color} strokeWidth="3" strokeLinecap="round" />;
      })}
      <Ball x={cx} y={yBall} />
      {legend.map((p, i) => (
        <G key={i} transform={`translate(16 ${24 + i * 20})`}>
          <Line x1="0" y1="-4" x2="18" y2="-4" stroke={p.color} strokeWidth="3.5" strokeLinecap="round" />
          <Label x={26} y={0} anchor="start" color="#fff">
            {p.label}
          </Label>
        </G>
      ))}
      <Label x={16} y={VH - 12} anchor="start" color="#fff" size={9}>
        {`${D} m putt · side-to-side drawn ×${Math.round(L / a)}`}
      </Label>
    </Frame>
  );
}

// ---- the pictures ----
export function LessonArt({ picture }: { picture: Picture }) {
  switch (picture) {
    case 'forces':
      return (
        <Frame>
          <Rect width={VW} height={VH} rx="18" fill={C.greenSoft} />
          <Path d="M80 160 C 110 90, 200 50, 250 40" fill="none" stroke={C.sun} strokeWidth="3" strokeDasharray="2 6" strokeLinecap="round" />
          <Ball x={80} y={160} r={8} />
          <Arrow x1={88} y1={150} x2={150} y2={70} color={C.green} w={3.5} />
          <Label x={140} y={98} anchor="start">
            speed you give it
          </Label>
          <Arrow x1={80} y1={170} x2={30} y2={170} color={C.flag} w={3.5} />
          <Label x={30} y={186} anchor="start" color={C.flag}>
            gravity, downhill
          </Label>
          <Label x={250} y={30} color={C.ink}>
            the curve is the mix
          </Label>
        </Frame>
      );
    case 'curve-late':
      return (
        <Putts
          putts={[
            { cross: 2, color: '#fff', label: '', dots: true },
            { cross: 2, color: 'transparent', label: '' },
          ]}
        />
      );
    case 'steeper':
      return (
        <Putts
          putts={[
            { cross: 1, color: '#fff', label: '1% tilt' },
            { cross: 2, color: C.sun, label: '2% tilt' },
          ]}
        />
      );
    case 'percent':
      return (
        <Frame>
          <Rect width={VW} height={VH} rx="18" fill={C.greenSoft} />
          <Path d="M30 150 L290 150 L290 110 Z" fill="#9FCDB0" stroke={C.green} strokeWidth="2" />
          <Line x1="30" y1="166" x2="290" y2="166" stroke={C.ink} strokeWidth="1.5" />
          <Label x={160} y={182} color={C.ink}>
            1 metre across
          </Label>
          <Arrow x1={300} y1={150} x2={300} y2={112} color={C.flag} />
          <Label x={296} y={100} anchor="end" color={C.flag}>
            1 cm up
          </Label>
          <Label x={30} y={40} anchor="start" size={20} color={C.green}>
            1% slope
          </Label>
          <Label x={30} y={62} anchor="start" color={C.muted}>
            (drawn much steeper so you can see it)
          </Label>
        </Frame>
      );
    case 'eye-feet':
      return (
        <Frame>
          <Rect width={VW} height={VH} rx="18" fill={C.greenSoft} />
          <G transform="translate(80 80)">
            <Path d="M-46 0 C -24 -30, 24 -30, 46 0 C 24 30, -24 30, -46 0 Z" fill="#fff" stroke={C.ink} strokeWidth="2.5" />
            <Circle r="13" fill={C.ink} />
            <Label x={0} y={58} color={C.muted} size={13}>
              eyes: hard to see 2%
            </Label>
          </G>
          <G transform="translate(240 80)">
            <Rect x="-34" y="-36" width="26" height="66" rx="13" fill={C.green} stroke={C.ink} strokeWidth="2" />
            <Rect x="8" y="-36" width="26" height="66" rx="13" fill="#fff" stroke={C.ink} strokeWidth="2" />
            <Label x={0} y={58} color={C.green} size={13}>
              feet: feel it
            </Label>
          </G>
        </Frame>
      );
    case 'tilt-hill':
      return (
        <Frame>
          <Rect width={VW} height={VH} rx="18" fill="url(#laG)" />
          <Hole x={160} y={34} />
          <Line x1={160} y1={44} x2={160} y2={160} stroke="#fff" strokeDasharray="4 5" />
          <Ball x={160} y={166} />
          <Arrow x1={110} y1={100} x2={210} y2={100} color={C.sun} w={4} />
          <Label x={218} y={104} anchor="start" color="#fff">
            tilt: curves it
          </Label>
          <Arrow x1={120} y1={150} x2={120} y2={70} color="#fff" w={3} />
          <Label x={112} y={62} anchor="end" color="#fff">
            hill: up or down
          </Label>
        </Frame>
      );
    case 'fall-line':
      return <FallLineArt size={VH} />;
    case 'look-early':
      return (
        <Frame>
          <Rect width={VW} height={VH} rx="18" fill="#E7F0FA" />
          <Path d="M0 150 L320 120 L320 190 L0 190 Z" fill="#9FCDB0" />
          <Path d="M170 132 C 210 116, 280 112, 310 118 L310 128 C 280 126, 210 132, 176 142 Z" fill={C.green2} />
          <Line x1={260} y1={124} x2={260} y2={84} stroke="#fff" strokeWidth="2" />
          <Polygon points="260,84 280,90 260,96" fill={C.flag} />
          <G transform="translate(40 96)">
            <Circle cx="0" cy="0" r="8" fill={C.ink} />
            <Rect x="-6" y="10" width="12" height="34" rx="5" fill={C.ink} />
          </G>
          <Path d="M54 98 L250 120" stroke={C.green} strokeDasharray="4 5" strokeWidth="1.5" />
          <Label x={140} y={96} color={C.green}>
            20 to 30 m away
          </Label>
          <Label x={160} y={176} color={C.ink}>
            see the whole tilt before you walk on
          </Label>
        </Frame>
      );
    case 'low-clues':
      return (
        <Frame>
          <Rect width={VW} height={VH} rx="18" fill={C.greenSoft} />
          <Ellipse cx={160} cy={92} rx={130} ry={66} fill="#6BBE8A" />
          <Path d="M48 120 C 80 150, 200 162, 262 136" stroke="#2E6B4A" strokeWidth="12" fill="none" strokeLinecap="round" opacity="0.6" />
          <Rect x={270} y={140} width="26" height="14" rx="3" fill="#59646B" />
          <Line x1="274" y1="144" x2="292" y2="144" stroke="#2D3439" />
          <Line x1="274" y1="149" x2="292" y2="149" stroke="#2D3439" />
          <Arrow x1={160} y1={60} x2={170} y2={130} color="#fff" w={3} />
          <Label x={160} y={24} color={C.ink}>
            high side
          </Label>
          <Label x={130} y={180} color={C.ink}>
            wet, darker fringe · drain = low side
          </Label>
        </Frame>
      );
    case 'straddle':
      return <FeetArt size={VH} />;
    case 'heavy-foot':
      return <FeetArt low="left" size={VH} />;
    case 'three-seconds':
      return (
        <Frame>
          <Rect width={VW} height={VH} rx="18" fill={C.greenSoft} />
          <Circle cx={160} cy={96} r={58} fill="#fff" stroke={C.ink} strokeWidth="4" />
          <Rect x={150} y={26} width="20" height="12" rx="3" fill={C.ink} />
          <Path d="M160 96 L160 46 A 50 50 0 0 1 203 71 Z" fill={C.green2} />
          <Label x={160} y={120} size={28} color={C.ink}>
            3 s
          </Label>
          <Label x={160} y={180} color={C.green}>
            first feel is the honest one
          </Label>
        </Frame>
      );
    case 'bands': {
      const bands = [
        ['Flat', '<½%', '#DDEFE3'],
        ['Gentle', '½–1½', '#B5DCC2'],
        ['Moderate', '1½–2½', '#7FC29A'],
        ['Strong', '2½–3½', '#3E9A62'],
        ['Severe', '>3½%', '#1F5C3A'],
      ];
      return (
        <Frame h={130}>
          {bands.map(([name, pct, col], i) => (
            <G key={name}>
              <Rect x={8 + i * 61} y={30} width={57} height={50} rx="10" fill={col} />
              <Label x={36 + i * 61} y={60} color={i > 2 ? '#fff' : C.ink} size={11}>
                {name}
              </Label>
              <Label x={36 + i * 61} y={102} color={C.muted} size={10}>
                {pct}
              </Label>
            </G>
          ))}
          <Label x={160} y={20} color={C.ink}>
            five tilt bands, flat to severe
          </Label>
        </Frame>
      );
    }
    case 'gentle-bias':
      return (
        <Frame>
          <Rect width={VW} height={VH} rx="18" fill={C.greenSoft} />
          {[
            ['Gentle', 60, 90],
            ['Strong', 160, 120],
          ].map(([name, real, felt], i) => (
            <G key={String(name)} transform={`translate(0 ${50 + i * 64})`}>
              <Label x={20} y={4} anchor="start" color={C.ink}>
                {name}
              </Label>
              <Rect x={90} y={-10} width={Number(real)} height="10" rx="5" fill={C.green} />
              <Rect x={90} y={4} width={Number(felt)} height="10" rx="5" fill={C.sun} />
            </G>
          ))}
          <Rect x={90} y={160} width="12" height="10" rx="5" fill={C.green} />
          <Label x={108} y={169} anchor="start" color={C.ink} size={10}>
            real
          </Label>
          <Rect x={160} y={160} width="12" height="10" rx="5" fill={C.sun} />
          <Label x={178} y={169} anchor="start" color={C.ink} size={10}>
            what people feel
          </Label>
        </Frame>
      );
    case 'guess-check':
      return (
        <Frame>
          <Rect width={VW} height={VH} rx="18" fill={C.greenSoft} />
          <Rect x={24} y={46} width="120" height="70" rx="16" fill="#fff" stroke={C.line} strokeWidth="2" />
          <Label x={84} y={74} color={C.muted}>
            you guess
          </Label>
          <Label x={84} y={100} color={C.ink} size={16}>
            Moderate
          </Label>
          <Rect x={176} y={46} width="120" height="70" rx="16" fill={C.green} />
          <Label x={236} y={74} color="#D5E6DA">
            sticks say
          </Label>
          <Label x={236} y={100} color="#fff" size={16}>
            1.9%
          </Label>
          <Circle cx={160} cy={150} r="16" fill={C.green2} />
          <Path d="M152 150 L158 156 L169 144" stroke="#fff" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Frame>
      );
    case 'dying-pace':
      return (
        <Frame>
          <Rect width={VW} height={VH} rx="18" fill="url(#laG)" />
          <Rect x={110} y={28} width="100" height="40" rx="14" fill="#fff" opacity="0.25" />
          <Label x={160} y={22} color="#fff" size={10}>
            stops 30–45 cm past
          </Label>
          <Hole x={160} y={96} />
          <Line x1={160} y1={170} x2={160} y2={52} stroke="#fff" strokeDasharray="3 6" strokeWidth="2" />
          <Ball x={160} y={46} />
          <Ball x={160} y={170} />
          <Label x={176} y={174} anchor="start" color="#fff">
            start
          </Label>
        </Frame>
      );
    case 'one-speed':
      return (
        <Putts
          shared={{ cross: 2, color: '', label: '' }}
          putts={[
            { cross: 2, speed: 1.25, color: '#fff', label: 'too firm' },
            { cross: 2, speed: 1, color: C.sun, label: 'dying pace' },
            { cross: 2, speed: 0.9, color: '#16261C', label: 'too soft' },
          ]}
        />
      );
    case 'fast-greens':
      return (
        <Putts
          putts={[
            { cross: 1.5, stimp: 8, color: '#fff', label: 'Stimp 8' },
            { cross: 1.5, stimp: 13, color: C.sun, label: 'Stimp 13' },
          ]}
        />
      );
    case 'set-pace':
      return (
        <Frame h={130}>
          {['Slow', 'Medium', 'Fast', 'Very fast'].map((t, i) => (
            <G key={t}>
              <Rect x={12 + i * 76} y={30} width="70" height="36" rx="18" fill={i === 1 ? C.green : '#fff'} stroke={C.line} strokeWidth="1.5" />
              <Label x={47 + i * 76} y={53} color={i === 1 ? '#fff' : C.ink} size={12}>
                {t}
              </Label>
            </G>
          ))}
          <Label x={160} y={100} color={C.muted}>
            or enter the Stimp number if the club posts it
          </Label>
        </Frame>
      );
    case 'cups':
      return (
        <Frame h={150}>
          <Rect width={VW} height={150} rx="18" fill="url(#laG)" />
          {[0, 1, 2, 3].map((k) => (
            <G key={k}>
              <Ellipse
                cx={80 + k * 56}
                cy={70}
                rx="26"
                ry="14"
                fill={k === 0 ? '#0B1A10' : 'none'}
                stroke="#fff"
                strokeOpacity={k === 0 ? 0.6 : 0.7}
                strokeDasharray={k === 0 ? undefined : '4 4'}
                strokeWidth="1.5"
              />
              {k > 0 && <Label x={80 + k * 56} y={104} color="#fff">{`${k}`}</Label>}
            </G>
          ))}
          <Circle cx={80 + 2.5 * 56} cy={70} r="7" fill={C.flag} stroke="#fff" strokeWidth="2" />
          <Label x={80 + 2.5 * 56} y={40} color="#fff">
            aim 2½ cups
          </Label>
          <Label x={80} y={104} color="#fff">
            hole
          </Label>
          <Label x={160} y={136} color="#fff" size={10}>
            one cup = 10.8 cm, about 4¼ in
          </Label>
        </Frame>
      );
    case 'putter-spot':
      return (
        <Frame>
          <Rect width={VW} height={VH} rx="18" fill="url(#laG)" />
          <Hole x={160} y={30} />
          <Line x1={160} y1={170} x2={230} y2={30} stroke="#fff" strokeDasharray="5 5" strokeWidth="2" />
          <Rect x={157} y={100} width="6" height="62" rx="3" fill="#E9ECE6" />
          <Rect x={150} y={158} width="20" height="7" rx="3" fill="#E9ECE6" />
          <Circle cx={195} cy={100} r="6" fill={C.flag} stroke="#fff" strokeWidth="2" />
          <Label x={206} y={104} anchor="start" color="#fff">
            spot: 2 balls right
          </Label>
          <Label x={150} y={132} anchor="end" color="#fff">
            putter laid down
          </Label>
          <Ball x={160} y={170} />
        </Frame>
      );
    case 'tee-gate':
      return (
        <Frame>
          <Rect width={VW} height={VH} rx="18" fill="url(#laG)" />
          <Hole x={160} y={30} />
          <Line x1={160} y1={170} x2={205} y2={30} stroke="#fff" strokeDasharray="5 5" strokeWidth="2" />
          {[176, 200].map((x) => (
            <G key={x}>
              <Circle cx={x} cy={110} r="5" fill="#fff" />
              <Circle cx={x} cy={110} r="2" fill={C.flag} />
            </G>
          ))}
          <Label x={166} y={130} anchor="end" color="#fff">
            tees 1½ balls apart
          </Label>
          <Ball x={160} y={170} />
        </Frame>
      );
    case 'uphill':
    case 'downhill':
      return (
        <Putts
          putts={[
            { cross: 1.5, along: 2, color: picture === 'uphill' ? C.sun : '#fff', label: 'uphill 2%' },
            { cross: 1.5, along: -2, color: picture === 'downhill' ? C.sun : '#fff', label: 'downhill 2%' },
          ]}
        />
      );
    case 'two-spot':
      return (
        <Frame>
          <Rect width={VW} height={VH} rx="18" fill="url(#laG)" />
          <Hole x={160} y={24} />
          <Line x1={160} y1={176} x2={160} y2={34} stroke="#fff" strokeDasharray="4 6" />
          <Ball x={160} y={176} />
          {[
            [140, 'read 1: ball half'],
            [62, 'read 2: hole half'],
          ].map(([y, t]) => (
            <G key={String(y)}>
              <Rect x={140} y={Number(y) - 12} width="14" height="26" rx="7" fill={C.green} stroke="#fff" />
              <Rect x={166} y={Number(y) - 12} width="14" height="26" rx="7" fill={C.green} stroke="#fff" />
              <Label x={190} y={Number(y) + 5} anchor="start" color="#fff">
                {String(t)}
              </Label>
            </G>
          ))}
        </Frame>
      );
    case 'hole-weight':
      return (
        <Frame h={130}>
          <Rect x={20} y={46} width="94" height="34" rx="10" fill="#B5DCC2" />
          <Rect x={118} y={46} width="182" height="34" rx="10" fill={C.green} />
          <Label x={67} y={68} color={C.ink}>
            ball half ⅓
          </Label>
          <Label x={209} y={68} color="#fff">
            hole half ⅔
          </Label>
          <Label x={160} y={110} color={C.muted}>
            the ball is slowest near the hole
          </Label>
        </Frame>
      );
    case 'two-way':
      return (
        <Frame>
          <Rect width={VW} height={VH} rx="18" fill="url(#laG)" />
          <Hole x={160} y={26} />
          <Path d="M160 176 C 120 140, 120 110, 160 96 C 200 82, 200 52, 162 30" fill="none" stroke={C.sun} strokeWidth="3" strokeLinecap="round" />
          <Ball x={160} y={176} />
          <Arrow x1={90} y1={140} x2={50} y2={140} color="#fff" />
          <Label x={16} y={160} anchor="start" color="#fff">
            ball half falls left
          </Label>
          <Arrow x1={230} y1={60} x2={270} y2={60} color="#fff" />
          <Label x={304} y={84} anchor="end" color="#fff">
            hole half falls right
          </Label>
        </Frame>
      );
  }
}
