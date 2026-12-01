// Web Bluetooth (Chrome, Edge, Android browsers, and Bluefy on iPhone).
import { NAME_PREFIX, SERVICE } from '../core';
import type { Found, Link } from './types';

const nav: any = typeof navigator !== 'undefined' ? navigator : {};
export const bleSupport: { ok: boolean; why?: string } = nav.bluetooth
  ? { ok: true }
  : { ok: false, why: 'This browser can’t use Bluetooth. On iPhone, open this page in the free Bluefy browser, or use Chrome on a computer or Android. Demo mode works everywhere.' };
export const pickerStyle = true; // the browser shows its own list of sticks

/** The browser shows a picker; we return the one the user chose. */
export async function findSticks(onFound: (f: Found) => void) {
  if (!nav.bluetooth) throw new Error(bleSupport.why);
  const device = await nav.bluetooth.requestDevice({ filters: [{ namePrefix: NAME_PREFIX }], optionalServices: [SERVICE] });
  onFound({ id: device.id, name: device.name || NAME_PREFIX, handle: device });
}

export async function openLink(found: Found): Promise<Link> {
  const device = found.handle;
  let timer: any;
  const server = await Promise.race([
    device.gatt.connect().finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => {
        try {
          device.gatt.disconnect();
        } catch {
          /* ignore */
        }
        reject(new Error('timeout'));
      }, 8000);
    }),
  ]);
  const svc = await (server as any).getPrimaryService(SERVICE);
  const chars = new Map<string, any>();
  const chr = async (uuid: string) => {
    if (!chars.has(uuid)) chars.set(uuid, await svc.getCharacteristic(uuid));
    return chars.get(uuid);
  };
  const offs: (() => void)[] = [];
  return {
    async readText(uuid) {
      return new TextDecoder().decode(await (await chr(uuid)).readValue());
    },
    monitor(uuid, cb) {
      const handler = (e: any) => cb(e.target.value as DataView);
      chr(uuid)
        .then(async (c) => {
          c.addEventListener('characteristicvaluechanged', handler);
          await c.startNotifications();
        })
        .catch(() => {});
      const off = () => chars.get(uuid)?.removeEventListener('characteristicvaluechanged', handler);
      offs.push(off);
      return off;
    },
    async write(uuid, text) {
      const c = await chr(uuid);
      const data = new TextEncoder().encode(text);
      if (c.writeValueWithoutResponse) await c.writeValueWithoutResponse(data).catch(() => c.writeValue(data));
      else await c.writeValue(data);
    },
    onDisconnect(cb) {
      device.addEventListener('gattserverdisconnected', cb);
      const off = () => device.removeEventListener('gattserverdisconnected', cb);
      offs.push(off);
      return off;
    },
    close() {
      offs.forEach((o) => o());
      try {
        device.gatt.disconnect();
      } catch {
        /* ignore */
      }
    },
  };
}
