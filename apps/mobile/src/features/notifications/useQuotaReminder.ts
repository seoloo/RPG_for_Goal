import { useCallback, useEffect, useState } from 'react';
import { errorText } from '@rpg/api';
import { api } from '@/lib/api';
import {
  currentSubscription,
  notificationPermission,
  pushSupport,
  registerWorker,
  requestNotificationPermission,
  subscribe,
  unsubscribe,
} from '@/platform/webPush';

export type ReminderState =
  | 'loading'
  | 'unsupported'
  | 'needs-home-screen'
  | 'not-configured'
  | 'denied'
  | 'off'
  | 'on';

const VAPID_PUBLIC_KEY = process.env.EXPO_PUBLIC_VAPID_PUBLIC_KEY ?? '';

/** Browser errors carry a safe name (NotAllowedError, AbortError, ...); show only that. */
function failText(what: string, e: unknown): string {
  if (typeof DOMException !== 'undefined' && e instanceof DOMException) {
    return `${what} (오류 코드: ${e.name})`;
  }
  return errorText(what, e);
}

/**
 * The "1 hour left" quota reminder for this browser. The server decides when to
 * send; this only manages the subscription. Permission is asked only from
 * enable(), which must be called directly from a tap.
 */
export function useQuotaReminder() {
  const [state, setState] = useState<ReminderState>('loading');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const support = pushSupport();
    if (support !== 'supported') {
      setState(support);
      return;
    }
    if (!VAPID_PUBLIC_KEY) {
      setState('not-configured');
      return;
    }
    if (notificationPermission() === 'denied') {
      setState('denied');
      return;
    }
    void (async () => {
      try {
        const sub = notificationPermission() === 'granted' ? await currentSubscription() : null;
        // Re-register silently: the server drops subscriptions the push service
        // rejected, and an endpoint can move between accounts on one device.
        if (sub) await api.push.save(sub);
        if (alive) setState(sub ? 'on' : 'off');
      } catch (e) {
        if (!alive) return;
        setState('off');
        setError(failText('알림 상태를 확인하지 못했습니다.', e));
      }
    })();
    // Have the worker ready before the tap, so the tap only has to ask.
    void registerWorker().catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const enable = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      // Must be the first await of the tap handler (iOS user-gesture rule).
      const permission = await requestNotificationPermission();
      if (permission !== 'granted') {
        setState(permission === 'denied' ? 'denied' : 'off');
        return;
      }
      await api.push.save(await subscribe(VAPID_PUBLIC_KEY));
      setState('on');
    } catch (e) {
      setError(failText('알림을 켜지 못했습니다.', e));
    } finally {
      setBusy(false);
    }
  }, []);

  const disable = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const endpoint = await unsubscribe();
      if (endpoint) await api.push.remove(endpoint);
      setState('off');
    } catch (e) {
      setError(failText('알림을 끄지 못했습니다.', e));
    } finally {
      setBusy(false);
    }
  }, []);

  return { state, busy, error, enable, disable };
}
