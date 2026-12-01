import Svg, { Circle, Line, Rect, Text as SvgText } from 'react-native-svg';
import { C } from './theme';
import { SVG_FONT } from './layout';

/**
 * The putter-length spot from above: putter laid from the ball toward the hole
 * centre, the spot to the high side of its far end, and the start line.
 * Sideways distances are exaggerated so they can be seen.
 */
export function PutterSpot({ cups, balls, highSide }: { cups: number; balls: number; highSide: 'left' | 'right' | null }) {
  const dir = highSide === 'left' ? -1 : 1;
  const ballX = 120, ballY = 214, holeY = 34, endY = 150;
  const top = cups > 0 ? dir * Math.min(96, 18 + 16 * cups) : 0;
  const spotX = ballX + (top * (ballY - endY)) / (ballY - holeY);
  const anchorOut = dir > 0 ? 'start' : 'end';
  const anchorIn = dir > 0 ? 'end' : 'start';
  return (
    <Svg viewBox="0 0 240 244" width="100%" height={244} accessibilityLabel={cups > 0 ? `Start ${cups} cups ${highSide}. Spot ${balls} balls ${highSide} of the putter end.` : 'Start at the hole centre'}>
      <Rect x={8} y={2} width={224} height={240} rx={18} fill={C.greenSoft} />
      <Line x1={ballX} y1={holeY} x2={ballX} y2={ballY} stroke={C.muted} strokeWidth={1} strokeDasharray="2 3" />
      <Circle cx={ballX} cy={holeY} r={9} fill={C.ink} />
      <SvgText fontFamily={SVG_FONT} x={ballX} y={holeY - 16} textAnchor="middle" fontSize={10} fontWeight="600" fill={C.muted}>
        hole centre
      </SvgText>
      <Rect x={ballX - 3} y={endY} width={6} height={ballY - endY - 10} rx={3} fill={C.muted} />
      <Rect x={ballX - 9} y={endY - 2} width={18} height={7} rx={3} fill={C.muted} />
      <SvgText fontFamily={SVG_FONT} x={ballX - dir * 14} y={endY + 30} textAnchor={anchorIn} fontSize={10} fontWeight="600" fill={C.muted}>
        your putter
      </SvgText>
      {cups > 0 && (
        <>
          <Line x1={ballX} y1={ballY} x2={ballX + top} y2={holeY} stroke={C.flag} strokeWidth={2} strokeDasharray="4 3" />
          <Circle cx={spotX} cy={endY} r={5} fill={C.flag} />
          <SvgText fontFamily={SVG_FONT} x={spotX + dir * 8} y={endY + 18} textAnchor={anchorOut} fontSize={11} fontWeight="700" fill={C.flag}>
            spot
          </SvgText>
          <SvgText fontFamily={SVG_FONT} x={ballX + top * 0.78 - dir * 6} y={holeY + 40} textAnchor={anchorIn} fontSize={11} fontWeight="700" fill={C.flag}>
            start line
          </SvgText>
        </>
      )}
      <Circle cx={ballX} cy={ballY} r={6} fill="#fff" stroke={C.ink} strokeWidth={2} />
      <SvgText fontFamily={SVG_FONT} x={ballX} y={ballY + 18} textAnchor="middle" fontSize={10} fontWeight="600" fill={C.muted}>
        ball
      </SvgText>
    </Svg>
  );
}
