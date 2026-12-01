// Simple illustrations, drawn in code so they stay sharp at any size.
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { C } from './theme';

/** Home hero: a putting green, the hole and flag, and a curving putt. */
export function HeroArt({ height = 220 }: { height?: number }) {
  return (
    <Svg viewBox="0 0 400 220" width="100%" height={height} preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#163F28" />
          <Stop offset="1" stopColor="#1F5C3A" />
        </LinearGradient>
        <LinearGradient id="turf" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#3E9A62" />
          <Stop offset="1" stopColor="#2E7D4F" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="400" height="220" fill="url(#sky)" />
      <Ellipse cx="250" cy="190" rx="230" ry="88" fill="url(#turf)" />
      <Ellipse cx="250" cy="190" rx="180" ry="62" fill="none" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="1.5" />
      <Ellipse cx="250" cy="190" rx="120" ry="40" fill="none" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="1.5" />
      <Path d="M150 200 C 190 150, 300 150, 312 160" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeDasharray="6 6" strokeOpacity="0.9" />
      <Ellipse cx="315" cy="162" rx="9" ry="4" fill="#0E2416" />
      <Line x1="315" y1="161" x2="315" y2="92" stroke="#F4F6F2" strokeWidth="2.5" />
      <Polygon points="315,92 352,103 315,114" fill={C.flag} />
      <Circle cx="148" cy="201" r="6" fill="#ffffff" />
    </Svg>
  );
}

/** Two feet straddling the line; the low side foot is darker. */
export function FeetArt({ low = 'left', size = 150 }: { low?: 'left' | 'right'; size?: number }) {
  const heavy = (side: 'left' | 'right') => (side === low ? C.green : C.greenSoft);
  return (
    <Svg viewBox="0 0 200 150" width="100%" height={size}>
      <Line x1="100" y1="6" x2="100" y2="124" stroke={C.muted} strokeDasharray="3 4" />
      <SvgText x="104" y="16" fontSize="10" fill={C.muted}>
        line to the hole
      </SvgText>
      <G>
        <Rect x="46" y="40" width="34" height="80" rx="17" fill={heavy('left')} stroke={C.ink} strokeWidth="2" />
        <Rect x="120" y="40" width="34" height="80" rx="17" fill={heavy('right')} stroke={C.ink} strokeWidth="2" />
      </G>
      <SvgText x="100" y="144" textAnchor="middle" fontSize="11" fontWeight="700" fill={C.green}>
        dark foot is heavier: the low side
      </SvgText>
    </Svg>
  );
}

/** The fall line: water runs off the green, and the putt curves toward it. */
export function FallLineArt({ size = 150 }: { size?: number }) {
  return (
    <Svg viewBox="0 0 200 160" width="100%" height={size}>
      <Ellipse cx="100" cy="70" rx="92" ry="62" fill={C.greenSoft} stroke={C.green2} strokeWidth="2" />
      {[60, 100, 140].map((x) => (
        <G key={x}>
          <Path d={`M${x + 10} 26 L${x - 10} 106`} stroke={C.green2} strokeWidth="2" strokeDasharray="5 5" />
          <Polygon points={`${x - 16},100 ${x - 4},102 ${x - 12},114`} fill={C.green2} />
        </G>
      ))}
      <SvgText x="100" y="152" textAnchor="middle" fontSize="11" fontWeight="700" fill={C.green}>
        water runs this way: the fall line
      </SvgText>
      <Circle cx="122" cy="56" r="6" fill={C.ink} />
    </Svg>
  );
}

/** Pace and hill: uphill breaks less, downhill breaks more. */
export function HillArt({ size = 150 }: { size?: number }) {
  return (
    <Svg viewBox="0 0 200 150" width="100%" height={size}>
      <Path d="M10 130 L190 50" stroke={C.green2} strokeWidth="4" />
      <Path d="M40 112 C 80 70, 110 80, 150 66" fill="none" stroke={C.flag} strokeWidth="2.5" strokeDasharray="5 4" />
      <Circle cx="40" cy="112" r="6" fill="#fff" stroke={C.ink} strokeWidth="2" />
      <SvgText x="100" y="24" textAnchor="middle" fontSize="11" fontWeight="700" fill={C.green}>
        uphill: less break · downhill: more
      </SvgText>
      <SvgText x="100" y="40" textAnchor="middle" fontSize="11" fontWeight="700" fill={C.green}>
        fast greens: more break
      </SvgText>
    </Svg>
  );
}

/** A stick clipped to a shoe. */
export function SticksArt({ size = 150 }: { size?: number }) {
  return (
    <Svg viewBox="0 0 200 150" width="100%" height={size}>
      <Path d="M30 110 C 30 80, 60 70, 90 72 L150 76 C 175 78, 185 95, 180 110 Z" fill="#fff" stroke={C.ink} strokeWidth="2.5" />
      <Rect x="40" y="114" width="140" height="8" rx="4" fill={C.ink} />
      <Rect x="70" y="40" width="26" height="48" rx="5" fill={C.flag} stroke={C.ink} strokeWidth="2" />
      <Rect x="75" y="46" width="16" height="22" rx="2" fill="#16261C" />
      <SvgText x="83" y="61" textAnchor="middle" fontSize="8" fontWeight="700" fill="#7CE0A0">
        1.5
      </SvgText>
      <SvgText x="135" y="50" fontSize="11" fontWeight="700" fill={C.green}>
        slope stick
      </SvgText>
    </Svg>
  );
}
