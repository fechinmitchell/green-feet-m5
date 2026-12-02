import { Platform, useWindowDimensions } from 'react-native';

export type Size = 'phone' | 'tablet' | 'desktop';

/** Width of the phone-shaped frame the web app sits in on computers and tablets. */
export const FRAME_W = 430;
/** Tallest the frame grows; on shorter windows it fills the height. */
export const FRAME_H = 932;

/** True when the web app shows inside a phone-shaped frame instead of filling the window. */
export function isFramed(width: number) {
  return Platform.OS === 'web' && width >= 640;
}

/** The size of the app's own screen: the frame on a computer, the window everywhere else. */
export function useScreenSize() {
  const { width, height } = useWindowDimensions();
  if (!isFramed(width)) return { width, height, framed: false };
  return { width: FRAME_W, height: Math.min(FRAME_H, height - 48), framed: true };
}

/** Screen size class: phones, tablets (iPad, either way up) and computer screens.
 * On the web, computers and tablets show the phone app in a frame, so they get the phone layout. */
export function useLayout() {
  const { width, height } = useScreenSize();
  const size: Size = width >= 1100 ? 'desktop' : width >= 700 ? 'tablet' : 'phone';
  return { width, height, size, wide: size !== 'phone', gutter: size === 'phone' ? 16 : size === 'tablet' ? 28 : 40 };
}

/** Max content width for a page. 'read' pages stay narrow enough to read; 'wide' pages hold grids. */
export const MAX = { read: 720, wide: 1120 } as const;

/** Font for text inside drawings (SVG text otherwise falls back to a serif on the web). */
export const SVG_FONT = Platform.select({ web: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', default: undefined });
