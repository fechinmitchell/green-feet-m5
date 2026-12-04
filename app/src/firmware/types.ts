export type Manifest = { version: string; path: string };
export type FlashPhase = 'download' | 'connect' | 'write' | 'restart';
export type FlashResult = { cancelled: true } | { cancelled?: false; stickId: string | null; version: string };

/** -1, 0 or 1, comparing dotted version numbers like 1.7.0 and 1.8.0. */
export function compareVersions(a: string, b: string) {
  const pa = a.split('.').map((x) => parseInt(x, 10) || 0);
  const pb = b.split('.').map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d < 0 ? -1 : 1;
  }
  return 0;
}
