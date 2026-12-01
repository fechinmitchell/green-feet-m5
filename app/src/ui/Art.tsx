// Illustrations, drawn in code so they stay sharp on any screen.
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { SVG_FONT } from './layout';
import { C } from './theme';

const T = { fontFamily: SVG_FONT, fontWeight: '700' as const };

/** Home and welcome hero: a putting green at dusk, the flag, and a curling putt. */
export function HeroArt({ height = 240, width = '100%' as number | string }: { height?: number; width?: number | string }) {
  // A wide scene, centred on the putt, so phones, tablets and big screens all crop it well.
  return (
    <Svg viewBox="-310 0 1600 360" width={width} height={height} preserveAspectRatio="xMidYMax slice">
      <Defs>
        <LinearGradient id="hSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#0E2E1D" />
          <Stop offset="1" stopColor="#1F5C3A" />
        </LinearGradient>
        <RadialGradient id="hGlow" cx="0.62" cy="0.55" r="0.45">
          <Stop offset="0" stopColor="#9FE0B4" stopOpacity="0.22" />
          <Stop offset="1" stopColor="#9FE0B4" stopOpacity="0" />
        </RadialGradient>
        <LinearGradient id="hTurf" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#52B377" />
          <Stop offset="1" stopColor="#2F8452" />
        </LinearGradient>
        <ClipPath id="hGreen">
          <Ellipse cx="465" cy="352" rx="760" ry="140" />
        </ClipPath>
      </Defs>
      <Rect x="-310" width="1600" height="360" fill="url(#hSky)" />
      <Rect x="-310" width="1600" height="360" fill="url(#hGlow)" />
      {/* distant trees */}
      <Path d={treeLine(-310, 1290, 196, 18)} fill="#11371F" />
      <Path d={treeLine(-310, 1290, 222, 10)} fill="#1A4D31" />
      {/* fringe and green */}
      <Ellipse cx="465" cy="356" rx="790" ry="154" fill="#2A7246" />
      <Ellipse cx="465" cy="352" rx="760" ry="140" fill="url(#hTurf)" />
      <G clipPath="url(#hGreen)">
        {Array.from({ length: 22 }).map((_, i) => (
          <Rect key={i} x={-300 + i * 90} y="190" width="45" height="200" fill="#ffffff" opacity="0.05" transform="skewX(-22)" />
        ))}
        {[420, 300, 190].map((rx, i) => (
          <Ellipse key={rx} cx={580 + i * 8} cy={300 + i * 5} rx={rx} ry={rx * 0.24} fill="none" stroke="#ffffff" strokeOpacity="0.13" strokeWidth="1.5" />
        ))}
      </G>
      {/* putt */}
      <Path d="M330 318 C 360 238, 520 222, 596 262" fill="none" stroke="#ffffff" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" strokeOpacity="0.95" />
      {/* hole, pole shadow, flag */}
      <Path d="M600 262 L690 286" stroke="#0B2214" strokeOpacity="0.25" strokeWidth="4" strokeLinecap="round" />
      <Ellipse cx="600" cy="262" rx="15" ry="6" fill="#0B1A10" />
      <Ellipse cx="600" cy="260.5" rx="15" ry="5" fill="none" stroke="#ffffff" strokeOpacity="0.5" strokeWidth="1.2" />
      <Line x1="600" y1="262" x2="600" y2="140" stroke="#F4F6F2" strokeWidth="3.5" strokeLinecap="round" />
      <Path d="M601 142 C 625 136, 640 152, 668 146 L668 178 C 640 184, 625 168, 601 174 Z" fill={C.flag} />
      {/* ball */}
      <Ellipse cx="334" cy="326" rx="11" ry="4" fill="#0B2214" opacity="0.3" />
      <Circle cx="330" cy="318" r="9" fill="#ffffff" />
      <Circle cx="327" cy="315" r="3" fill="#ffffff" opacity="0.6" />
    </Svg>
  );
}

/** A soft, bumpy line of trees from x0 to x1 around height y. */
function treeLine(x0: number, x1: number, y: number, bump: number) {
  let d = `M${x0} ${y}`;
  for (let x = x0, k = 0; x < x1; x += 60, k++) d += ` Q ${x + 30} ${y - bump * (k % 3 === 0 ? 1.3 : k % 2 ? 0.6 : 1)}, ${x + 60} ${y + (k % 2 ? 4 : -4)}`;
  return `${d} L${x1} 360 L${x0} 360 Z`;
}

/** A shoe seen from above, toe up. */
function Shoe({ x, y, fill, heavy }: { x: number; y: number; fill: string; heavy?: boolean }) {
  return (
    <G transform={`translate(${x} ${y})`}>
      <Path d="M20 0 C 34 0, 40 14, 40 30 C 40 50, 36 62, 36 78 C 36 92, 30 100, 20 100 C 10 100, 4 92, 4 78 C 4 62, 0 50, 0 30 C 0 14, 6 0, 20 0 Z" fill={fill} stroke={C.ink} strokeWidth="2" />
      <Path d="M12 26 L28 26 M12 34 L28 34 M12 42 L28 42" stroke={heavy ? '#ffffff' : C.green2} strokeOpacity="0.7" strokeWidth="2" strokeLinecap="round" />
      {heavy && (
        <>
          <Circle cx="20" cy="76" r="10" fill="#ffffff" opacity="0.18" />
          <Circle cx="20" cy="76" r="16" fill="none" stroke="#ffffff" strokeOpacity="0.25" strokeWidth="2" />
        </>
      )}
    </G>
  );
}

/** Straddling the line: the darker, heavier foot is on the low side. */
export function FeetArt({ low = 'left', size = 150 }: { low?: 'left' | 'right'; size?: number }) {
  return (
    <Svg viewBox="0 0 220 170" width="100%" height={size}>
      <Circle cx="110" cy="14" r="7" fill={C.ink} />
      <Line x1="110" y1="24" x2="110" y2="148" stroke={C.muted} strokeWidth="1.5" strokeDasharray="3 4" />
      <SvgText x="122" y="18" fontSize="10" fill={C.muted} {...T}>
        hole
      </SvgText>
      <Shoe x={52} y={36} fill={low === 'left' ? C.green : C.greenSoft} heavy={low === 'left'} />
      <Shoe x={128} y={36} fill={low === 'right' ? C.green : C.greenSoft} heavy={low === 'right'} />
      <SvgText x="110" y="164" textAnchor="middle" fontSize="11" fill={C.green} {...T}>
        heavier foot = low side
      </SvgText>
    </Svg>
  );
}

/** The fall line: contours of a green, and the way water would run off it. */
export function FallLineArt({ size = 150 }: { size?: number }) {
  const blob = 'M30 40 C 50 10, 150 6, 190 30 C 214 46, 212 110, 186 134 C 150 160, 60 160, 30 132 C 8 112, 12 62, 30 40 Z';
  // Water runs down-left (direction -3, 4); contour lines run across it (direction 4, 3).
  const contours = [-2, -1, 0, 1, 2].map((k) => {
    const px = 110 - 3 * 11 * k,
      py = 80 + 4 * 11 * k;
    return `M${px - 120} ${py - 90} Q ${px + 6} ${py - 2}, ${px + 120} ${py + 90}`;
  });
  const arrows = [-1, 0, 1].map((j) => [110 + 4 * 11 * j, 80 + 3 * 11 * j]);
  return (
    <Svg viewBox="0 0 220 170" width="100%" height={size}>
      <Defs>
        <LinearGradient id="flG" x1="1" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#D7EBDD" />
          <Stop offset="1" stopColor="#97C9AA" />
        </LinearGradient>
        <ClipPath id="flClip">
          <Path d={blob} />
        </ClipPath>
      </Defs>
      <Path d={blob} fill="url(#flG)" />
      <G clipPath="url(#flClip)">
        {contours.map((d, i) => (
          <Path key={i} d={d} fill="none" stroke="#ffffff" strokeOpacity="0.85" strokeWidth="1.5" />
        ))}
      </G>
      <Path d={blob} fill="none" stroke={C.green2} strokeWidth="2" />
      {arrows.map(([x, y]) => (
        <G key={x}>
          <Path d={`M${x + 15} ${y - 20} L${x - 15} ${y + 20}`} stroke={C.green} strokeWidth="3" strokeLinecap="round" />
          <Path d={`M${x - 19} ${y + 9} L${x - 15} ${y + 20} L${x - 4} ${y + 17}`} fill="none" stroke={C.green} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </G>
      ))}
      <SvgText x="110" y="166" textAnchor="middle" fontSize="11" fill={C.green} {...T}>
        water runs downhill: the fall line
      </SvgText>
    </Svg>
  );
}

/** Pace and hill, from above: the same tilt breaks less uphill and more downhill. */
export function HillArt({ size = 150 }: { size?: number }) {
  const panel = (x: number, label: string, bend: number) => (
    <G transform={`translate(${x} 0)`}>
      <Rect x="4" y="6" width="96" height="132" rx="14" fill={C.greenSoft} />
      <Circle cx="52" cy="28" r="6" fill={C.ink} />
      <Circle cx="52" cy="120" r="5.5" fill="#fff" stroke={C.ink} strokeWidth="2" />
      <Path d={`M52 120 C ${52 + bend} 90, ${52 + bend} 50, 52 34`} fill="none" stroke={C.flag} strokeWidth="2.5" strokeDasharray="5 4" strokeLinecap="round" />
      <SvgText x="52" y="156" textAnchor="middle" fontSize="11" fill={C.green} {...T}>
        {label}
      </SvgText>
    </G>
  );
  return (
    <Svg viewBox="0 0 220 166" width="100%" height={size}>
      {panel(2, 'uphill: less', 14)}
      {panel(114, 'downhill: more', 40)}
    </Svg>
  );
}

/** A sneaker with a slope stick clipped on. */
export function SticksArt({ size = 150 }: { size?: number }) {
  return (
    <Svg viewBox="0 0 220 150" width="100%" height={size}>
      <Ellipse cx="110" cy="132" rx="90" ry="7" fill={C.ink} opacity="0.12" />
      <Path d="M24 118 C 22 96, 40 82, 64 80 L104 78 C 118 66, 132 60, 150 62 C 174 66, 196 90, 198 116 Z" fill="#ffffff" stroke={C.ink} strokeWidth="2.5" strokeLinejoin="round" />
      <Path d="M22 118 L200 118 C 200 124, 196 128, 190 128 L30 128 C 25 128, 22 124, 22 118 Z" fill={C.ink} />
      <Path d="M112 80 L132 72 M118 88 L138 80 M124 96 L144 88" stroke={C.muted} strokeWidth="2.5" strokeLinecap="round" />
      <G transform="translate(52 34)">
        <Rect x="0" y="0" width="38" height="62" rx="8" fill={C.flag} stroke={C.ink} strokeWidth="2" />
        <Rect x="6" y="8" width="26" height="30" rx="3" fill="#10201A" />
        <SvgText x="19" y="28" textAnchor="middle" fontSize="11" fill="#7CE0A0" {...T}>
          1.5%
        </SvgText>
        <Circle cx="19" cy="50" r="5" fill="#ffffff" opacity="0.85" />
        <Rect x="10" y="60" width="18" height="24" rx="3" fill={C.muted} />
      </G>
      <SvgText x="150" y="40" fontSize="12" fill={C.green} {...T}>
        slope stick
      </SvgText>
      <Path d="M146 44 C 130 46, 110 52, 96 58" fill="none" stroke={C.green} strokeWidth="1.5" />
    </Svg>
  );
}
