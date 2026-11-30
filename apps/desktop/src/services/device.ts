import { api } from '../lib/api';

const DEVICE_KEY = 'rpg.device-id';
const PING_MS = 60_000;

let pending: Promise<string> | null = null;

/**
 * The device id is not a secret (it is useless without the user's session).
 * Concurrent callers share one registration, so a double-run effect cannot
 * register the same PC twice.
 */
export function ensureDeviceId(): Promise<string> {
  const existing = localStorage.getItem(DEVICE_KEY);
  if (existing) return Promise.resolve(existing);
  pending ??= api.devices
    .register('windows', 'Windows PC')
    .then((id) => {
      localStorage.setItem(DEVICE_KEY, id);
      return id;
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}

/**
 * Presence heartbeat. If it stops during a study session (agent killed),
 * the server charges `agent_missing` damage.
 */
export function startPresence(deviceId: string): () => void {
  const ping = () => void api.devices.ping(deviceId).catch(() => {});
  ping();
  const timer = setInterval(ping, PING_MS);
  return () => clearInterval(timer);
}
