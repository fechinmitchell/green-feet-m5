// Web Bluetooth (Chrome, Edge, Android browsers, and Bluefy on iPhone).
//
// Bluefy (and some Android phones) fail if two GATT operations overlap, so
// every read, write and notification start goes through one queue, in order.
import { NAME_PREFIX, SERVICE } from '../core';
import type { Found, Link } from './types';

const nav: any = typeof navigator !== 'undefined' ? navigator : {};
export const bleSupport: { ok: boolean; why?: string } = nav.bluetooth
  ? { ok: true }
  : {
      ok: false,
      why: isIOS()
        ? 'Safari on iPhone can’t use Bluetooth. Open this page in the free Bluefy browser from the App Store, or wait for the Green Feet app. Demo mode works here.'
        : 'This browser can’t use Bluetooth. Use Chrome or Edge on a computer or Android phone. Demo mode works everywhere.',
    };

function isIOS() {
  return /iPhone|iPad|iPod/.test(nav.userAgent || '') || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
}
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
  let queue: Promise<unknown> = Promise.resolve();
  const gatt = <T>(op: () => Promise<T>): Promise<T> => {
    const next = queue.then(op, op);
    queue = next.catch(() => {});
    return next;
  };
  const chars = new Map<string, any>();
  const chr = async (uuid: string) => {
    if (!chars.has(uuid)) chars.set(uuid, await svc.getCharacteristic(uuid));
    return chars.get(uuid);
  };
  const offs: (() => void)[] = [];
  return {
    async readText(uuid) {
      return gatt(async () => new TextDecoder().decode(await (await chr(uuid)).readValue()));
    },
    monitor(uuid, cb) {
      const handler = (e: any) => cb(e.target.value as DataView);
      gatt(async () => {
        const c = await chr(uuid);
        c.addEventListener('characteristicvaluechanged', handler);
        await c.startNotifications();
      }).catch(() => {}); // older sticks lack some characteristics (battery monitor)
      const off = () => chars.get(uuid)?.removeEventListener('characteristicvaluechanged', handler);
      offs.push(off);
      return off;
    },
    async write(uuid, text) {
      const data = new TextEncoder().encode(text);
      await gatt(async () => {
        const c = await chr(uuid);
        // Bluefy has only the older writeValue; Chrome prefers the newer names.
        if (c.writeValueWithoutResponse) await c.writeValueWithoutResponse(data).catch(() => c.writeValue(data));
        else await c.writeValue(data);
      });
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
