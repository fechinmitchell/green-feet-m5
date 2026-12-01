import { Platform, useWindowDimensions } from 'react-native';

export type Size = 'phone' | 'tablet' | 'desktop';

/** Screen size class: phones, tablets (iPad, either way up) and computer screens. */
export function useLayout() {
  const { width, height } = useWindowDimensions();
  const size: Size = width >= 1100 ? 'desktop' : width >= 700 ? 'tablet' : 'phone';
  return { width, height, size, wide: size !== 'phone', gutter: size === 'phone' ? 16 : size === 'tablet' ? 28 : 40 };
}

/** Max content width for a page. 'read' pages stay narrow enough to read; 'wide' pages hold grids. */
export const MAX = { read: 720, wide: 1120 } as const;

/** Font for text inside drawings (SVG text otherwise falls back to a serif on the web). */
export const SVG_FONT = Platform.select({ web: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', default: undefined });
