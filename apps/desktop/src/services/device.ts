import { api } from '../lib/api';

const DEVICE_KEY = 'rpg.device-id';
const PING_MS = 60_000;

/** The device id is not a secret (it is useless without the user's session). */
export async function ensureDeviceId(): Promise<string> {
  const existing = localStorage.getItem(DEVICE_KEY);
  if (existing) return existing;
  const id = await api.devices.register('windows', 'Windows PC');
  localStorage.setItem(DEVICE_KEY, id);
  return id;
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
