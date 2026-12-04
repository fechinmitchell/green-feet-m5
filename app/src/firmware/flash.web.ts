// Puts new firmware on a stick plugged in by USB, straight from the browser
// (Web Serial, so Chrome or Edge on a computer). The file and its manifest are
// built by GitHub Actions (.github/workflows/firmware.yml) into /firmware/.
//
// The built file is one merged image from address 0. Written whole, it would
// also blank the stick's saved settings (left/right foot, putter set-up), which
// live in the "nvs" partition. So unless asked to start fresh, the update skips
// that partition and the stick keeps what it knew.

import type { FlashPhase, FlashResult, Manifest } from './types';

export type { FlashPhase, FlashResult, Manifest };

const serial = typeof navigator !== 'undefined' ? (navigator as any).serial : undefined;

export const flashSupport: { ok: boolean; why?: string } = serial
  ? { ok: true }
  : {
      ok: false,
      why: 'Updating a stick needs Chrome or Edge on a computer, with the stick plugged in by its USB-C cable. It can’t be done on an iPhone, an iPad or in Safari.',
    };

export async function loadManifest(): Promise<Manifest | null> {
  try {
    const r = await fetch('/firmware/manifest.json', { cache: 'no-cache' });
    if (!r.ok) return null;
    const m = await r.json();
    const path = m?.builds?.[0]?.parts?.[0]?.path;
    return m?.version && path ? { version: String(m.version), path: `/firmware/${path}` } : null;
  } catch {
    return null;
  }
}

/** Stick id as the stick shows it: the last two bytes of its Bluetooth address (base MAC + 2). */
function stickIdFromMac(mac: string) {
  const b = mac.split(':').map((x) => parseInt(x, 16));
  if (b.length !== 6 || b.some((x) => Number.isNaN(x))) return null;
  let n = ((b[4] << 8) | b[5]) + 2;
  n &= 0xffff;
  return n.toString(16).toUpperCase().padStart(4, '0');
}

/** Read the partition table inside the merged image and find the settings (nvs) area. */
function findNvs(img: Uint8Array): { start: number; end: number } | null {
  for (let at = 0x8000; at + 32 <= Math.min(img.length, 0x8c00); at += 32) {
    if (img[at] !== 0xaa || img[at + 1] !== 0x50) break;
    const dv = new DataView(img.buffer, img.byteOffset + at, 32);
    const type = img[at + 2];
    const sub = img[at + 3];
    const offset = dv.getUint32(4, true);
    const size = dv.getUint32(8, true);
    if (type === 0x01 && sub === 0x02) return { start: offset, end: offset + size };
  }
  return null;
}

function trimFF(data: Uint8Array) {
  let end = data.length;
  while (end > 0 && data[end - 1] === 0xff) end--;
  return data.subarray(0, end);
}

/** Split the merged image into the pieces to write, leaving the settings area alone. */
function pieces(img: Uint8Array, keepSettings: boolean) {
  const nvs = keepSettings ? findNvs(img) : null;
  if (!nvs) return [{ data: img, address: 0 }];
  // ESP32: nothing below the bootloader at 0x1000; the image is blank padding there.
  const out = [
    { data: trimFF(img.subarray(0x1000, nvs.start)), address: 0x1000 },
    { data: img.subarray(nvs.end), address: nvs.end },
  ];
  return out.filter((p) => p.data.length > 0);
}

export async function flashStick(opts: {
  manifest: Manifest;
  keepSettings: boolean;
  onPhase: (p: FlashPhase, frac?: number) => void;
}): Promise<FlashResult> {
  if (!serial) throw new Error(flashSupport.why);
  // Ask for the port first, while the click still counts as the person's own action.
  let port: any;
  try {
    port = await serial.requestPort();
  } catch (e: any) {
    if (e?.name === 'NotFoundError') return { cancelled: true };
    throw e;
  }
  opts.onPhase('download');
  const res = await fetch(opts.manifest.path, { cache: 'no-cache' });
  if (!res.ok) throw new Error('Couldn’t download the firmware file. Check the internet connection and try again.');
  const img = new Uint8Array(await res.arrayBuffer());

  const { ESPLoader, Transport } = await import('esptool-js/bundle.js');
  const transport = new Transport(port, false);
  const quiet = { clean() {}, writeLine() {}, write() {} };
  const loader = new ESPLoader({ transport, baudrate: 460800, romBaudrate: 115200, terminal: quiet });
  let stickId: string | null = null;
  try {
    opts.onPhase('connect');
    const chip = await loader.main();
    if (!/ESP32(?!-)/.test(chip)) throw new Error(`That’s not a Green Feet stick (found ${chip}).`);
    try {
      stickId = stickIdFromMac(await (loader as any).chip.readMac(loader));
    } catch {
      stickId = null;
    }
    const files = pieces(img, opts.keepSettings);
    const total = files.reduce((n, f) => n + f.data.length, 0);
    const before = files.map((_, i) => files.slice(0, i).reduce((n, f) => n + f.data.length, 0));
    opts.onPhase('write', 0);
    await loader.writeFlash({
      fileArray: files,
      flashMode: 'keep',
      flashFreq: 'keep',
      flashSize: 'keep',
      eraseAll: !opts.keepSettings,
      compress: true,
      reportProgress: (i, written, size) => opts.onPhase('write', (before[i] + (written / Math.max(1, size)) * files[i].data.length) / total),
    });
    opts.onPhase('restart');
    await loader.after('hard_reset');
  } finally {
    try {
      await transport.disconnect();
    } catch {
      /* already closed */
    }
  }
  return { stickId, version: opts.manifest.version };
}
