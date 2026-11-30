import { Platform } from 'react-native';
import type { PushSubscriptionInput } from '@rpg/api';

/**
 * Browser Web Push plumbing for the PWA. Native builds report 'unsupported'.
 *
 * iOS (16.4+) exposes PushManager only to a site opened from the home screen,
 * and the permission prompt must come straight from a tap.
 */
export type PushSupport = 'supported' | 'needs-home-screen' | 'unsupported';

const WORKER_URL = '/sw.js';

function isIos(): boolean {
  const nav = globalThis.navigator;
  return /iPhone|iPad|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
}

function isStandalone(): boolean {
  const nav = globalThis.navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || globalThis.matchMedia?.('(display-mode: standalone)').matches === true;
}

export function pushSupport(): PushSupport {
  if (Platform.OS !== 'web' || typeof globalThis.navigator === 'undefined') return 'unsupported';
  const hasApis =
    'serviceWorker' in globalThis.navigator && 'PushManager' in globalThis && 'Notification' in globalThis;
  if (isIos() && !isStandalone()) return 'needs-home-screen';
  return hasApis ? 'supported' : 'unsupported';
}

export function notificationPermission(): NotificationPermission {
  return globalThis.Notification?.permission ?? 'denied';
}

/** Call first thing inside a tap handler (iOS requires the user gesture). */
export function requestNotificationPermission(): Promise<NotificationPermission> {
  return globalThis.Notification.requestPermission();
}

export async function registerWorker(): Promise<ServiceWorkerRegistration> {
  await globalThis.navigator.serviceWorker.register(WORKER_URL, { scope: '/' });
  return globalThis.navigator.serviceWorker.ready;
}

function toInput(sub: PushSubscription): PushSubscriptionInput {
  const json = sub.toJSON();
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;
  if (!json.endpoint || !p256dh || !auth) throw new Error('incomplete push subscription');
  return { endpoint: json.endpoint, p256dh, auth };
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const b64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function currentSubscription(): Promise<PushSubscriptionInput | null> {
  const reg = await registerWorker();
  const sub = await reg.pushManager.getSubscription();
  return sub ? toInput(sub) : null;
}

export async function subscribe(vapidPublicKey: string): Promise<PushSubscriptionInput> {
  const reg = await registerWorker();
  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: base64UrlToBytes(vapidPublicKey),
  });
  return toInput(sub);
}

/** Unsubscribes this browser. Returns the endpoint that was dropped, if any. */
export async function unsubscribe(): Promise<string | null> {
  const reg = await registerWorker();
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return null;
  const endpoint = sub.endpoint;
  await sub.unsubscribe();
  return endpoint;
}
