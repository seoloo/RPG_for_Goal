import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { BALANCE } from '@rpg/core';
import { errorCode, errorText, type ReadingStatus } from '@rpg/api';
import { api } from '@/lib/api';
import { ensureDeviceId } from '@/lib/device';

const KEEP_AWAKE_TAG = 'reading';
/** credit_reading: the reading is not active any more (closed by the server). */
const READING_GONE = 'P0002';

/**
 * Drives reading mode: goal-free reading that the server credits from
 * heartbeats, like a study session (leaving the app or locking the screen is
 * not credited), and pays XP per full block right away. `onPaid` runs when
 * the server paid a new block, so the character's XP can be reloaded.
 */
export function useReading(onPaid?: () => void) {
  const [status, setStatus] = useState<ReadingStatus | null>(null);
  const [fetchedAt, setFetchedAt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const paidRef = useRef(onPaid);
  paidRef.current = onPaid;
  const blocks = useRef<number | null>(null);

  const apply = useCallback((next: ReadingStatus) => {
    const before = blocks.current;
    blocks.current = next.todayBlocks;
    setStatus(next);
    setFetchedAt(Date.now());
    if (before !== null && next.todayBlocks > before) paidRef.current?.();
  }, []);

  const stopTimer = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };

  const closed = useCallback(async () => {
    stopTimer();
    void deactivateKeepAwake(KEEP_AWAKE_TAG);
    try {
      apply(await api.reading.status());
    } catch {
      setStatus((s) => (s ? { ...s, session: null } : s));
    }
  }, [apply]);

  const beat = useCallback(
    async (id: string) => {
      try {
        apply(await api.reading.heartbeat(id));
      } catch (e) {
        if (errorCode(e) === READING_GONE) {
          await closed();
          setError('서버에서 끝난 독서입니다. 다시 시작해 주세요.');
          return;
        }
        setError(errorText('독서 시간을 서버에 보내지 못했습니다.', e));
      }
    },
    [apply, closed],
  );

  const startTimer = useCallback(
    (id: string) => {
      stopTimer();
      timer.current = setInterval(() => void beat(id), BALANCE.heartbeatIntervalSeconds * 1000);
    },
    [beat],
  );

  // Resume a running reading after an app restart.
  useEffect(() => {
    void (async () => {
      try {
        const now = await api.reading.status();
        apply(now);
        if (now.session) {
          startTimer(now.session.id);
          await activateKeepAwakeAsync(KEEP_AWAKE_TAG);
        }
      } catch {
        // Not reading as far as this screen knows; the button can start one.
      }
    })();
    return stopTimer;
  }, [apply, startTimer]);

  const id = status?.session?.id ?? null;

  // Beat at once when coming back to the foreground.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && id) void beat(id);
    });
    return () => sub.remove();
  }, [id, beat]);

  const start = useCallback(async () => {
    setError(null);
    setBusy(true);
    try {
      const next = await api.reading.start(await ensureDeviceId());
      apply(next);
      if (next.session) {
        startTimer(next.session.id);
        await activateKeepAwakeAsync(KEEP_AWAKE_TAG);
      }
    } catch (e) {
      setError(
        errorCode(e) === '55000' ? '공부 중에는 독서를 시작할 수 없어요.' : errorText('독서를 시작하지 못했습니다.', e),
      );
    } finally {
      setBusy(false);
    }
  }, [apply, startTimer]);

  const end = useCallback(async () => {
    if (!id) return;
    stopTimer();
    setBusy(true);
    try {
      apply(await api.reading.end(id));
      void deactivateKeepAwake(KEEP_AWAKE_TAG);
    } catch (e) {
      if (errorCode(e) === READING_GONE) {
        await closed();
      } else {
        // Keep it so the user can retry; heartbeats resume meanwhile.
        startTimer(id);
        setError(errorText('독서를 끝내지 못했습니다.', e));
      }
    } finally {
      setBusy(false);
    }
  }, [id, apply, closed, startTimer]);

  return { status, fetchedAt, reading: id !== null, busy, error, start, end };
}
