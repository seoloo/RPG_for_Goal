import { useCallback, useState } from 'react';
import { errorText } from '@rpg/api';
import { api } from '@/lib/api';
import { ensureDeviceId } from '@/lib/device';

/**
 * Issues the per-device webhook token. The token lives in component state only:
 * it is never stored, logged or sent anywhere else, and is gone when the screen closes.
 */
export function useShortcutSetup() {
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const issue = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const deviceId = await ensureDeviceId();
      setToken(await api.devices.issueIngestToken(deviceId));
    } catch (e) {
      setError(errorText('토큰을 발급하지 못했습니다.', e));
    } finally {
      setBusy(false);
    }
  }, []);

  return { token, busy, error, issue };
}
