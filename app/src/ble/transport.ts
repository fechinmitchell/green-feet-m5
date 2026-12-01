// Native Bluetooth (iOS / Android) through react-native-ble-plx.
import { PermissionsAndroid, Platform } from 'react-native';
import { BleManager, type Subscription } from 'react-native-ble-plx';
import { NAME_PREFIX, SERVICE } from '../core';
import type { Found, Link } from './types';

export const bleSupport: { ok: boolean; why?: string } = { ok: true };
export const pickerStyle = false; // native: we scan and list the sticks ourselves

let manager: BleManager | null = null;
function ble() {
  if (!manager) manager = new BleManager();
  return manager;
}

function b64ToView(b64: string): DataView {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new DataView(bytes.buffer);
}

async function permission() {
  if (Platform.OS !== 'android') return true;
  const want = [PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN, PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT].filter(Boolean);
  const got = await PermissionsAndroid.requestMultiple(want as any);
  return Object.values(got).every((v) => v === PermissionsAndroid.RESULTS.GRANTED);
}

/** Look for sticks for `seconds`, calling onFound for each new one. */
export async function findSticks(onFound: (f: Found) => void, seconds = 8) {
  if (!(await permission())) throw new Error('Bluetooth permission is needed to find the sticks.');
  const m = ble();
  const seen = new Set<string>();
  await m.startDeviceScan(null, null, (err, d) => {
    if (err || !d) return;
    const name = d.name || d.localName || '';
    if (!name.startsWith(NAME_PREFIX) || seen.has(d.id)) return;
    seen.add(d.id);
    onFound({ id: d.id, name });
  });
  await new Promise((r) => setTimeout(r, seconds * 1000));
  m.stopDeviceScan();
}

export async function openLink(found: Found): Promise<Link> {
  const m = ble();
  const device = await m.connectToDevice(found.id, { timeout: 8000 });
  await device.discoverAllServicesAndCharacteristics();
  const subs: Subscription[] = [];
  return {
    async readText(uuid) {
      const c = await device.readCharacteristicForService(SERVICE, uuid);
      return atob(c.value || '');
    },
    monitor(uuid, cb) {
      const sub = device.monitorCharacteristicForService(SERVICE, uuid, (err, c) => {
        if (!err && c?.value) cb(b64ToView(c.value));
      });
      subs.push(sub);
      return () => sub.remove();
    },
    async write(uuid, text) {
      await m.writeCharacteristicWithoutResponseForDevice(found.id, SERVICE, uuid, btoa(text));
    },
    onDisconnect(cb) {
      const sub = device.onDisconnected(() => cb());
      subs.push(sub);
      return () => sub.remove();
    },
    close() {
      subs.forEach((s) => s.remove());
      m.cancelDeviceConnection(found.id).catch(() => {});
    },
  };
}
