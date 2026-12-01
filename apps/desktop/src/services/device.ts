import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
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

/** After a shutdown/sleep notice, regular pings pause this long so they cannot undo it. */
const OFFLINE_HOLD_MS = 120_000;

/**
 * Presence heartbeat. If it stops during a study session (agent killed),
 * the server charges `agent_missing` damage. A Windows shutdown, log-off or
 * sleep (src-tauri/src/power.rs) is reported first as a graceful offline, which
 * the server does not penalize. Pings resume on wake, or after OFFLINE_HOLD_MS
 * at the latest, so a cancelled shutdown cannot leave the PC "offline" forever.
 */
export async function startPresence(deviceId: string): Promise<() => void> {
  let holdUntil = 0;
  const ping = () => {
    if (Date.now() < holdUntil) return;
    void api.devices.ping(deviceId).catch(() => {});
  };

  const unOffline = await listen('app://going-offline', () => {
    holdUntil = Date.now() + OFFLINE_HOLD_MS;
    void api.devices
      .ping(deviceId, true)
      .catch(() => {})
      .finally(() => void invoke('ack_offline').catch(() => {}));
  });
  const unOnline = await listen('app://back-online', () => {
    holdUntil = 0;
    ping();
  });

  ping();
  const timer = setInterval(ping, PING_MS);
  return () => {
    clearInterval(timer);
    unOffline();
    unOnline();
  };
}
