import { useCallback, useEffect, useRef, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { BALANCE } from '@rpg/core';
import { errorCode, errorText, goalOpenOn, type Goal } from '@rpg/api';
import { api } from '../lib/api';

interface ActiveSession {
  id: string;
  goalId: string;
  /** false when another device (the phone) owns the session: it beats, not us */
  ours: boolean;
  creditedSeconds: number;
}

/** Leave a little headroom so a tick that lands early still beats once a minute. */
const BEAT_EVERY_MS = (BALANCE.heartbeatIntervalSeconds - 5) * 1000;

/**
 * Study session driven from the PC agent. The server credits time only while
 * heartbeats arrive (same rule as the phone). Heartbeats ride the Rust
 * `app://tick` event, which a hidden window does not throttle.
 */
export function useDesktopSession(deviceId: string | null) {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lastBeat = useRef(0);

  const load = useCallback(async () => {
    if (!deviceId) return;
    try {
      const [all, active, today] = await Promise.all([api.goals.list(), api.sessions.active(), api.reports.today()]);
      // a goal closed today is still settled today, so it can still be studied
      setGoals(all.filter((g) => goalOpenOn(g, today.localDay)));
      setSession(
        active
          ? { id: active.id, goalId: active.goalId, ours: active.deviceId === deviceId, creditedSeconds: active.creditedSeconds }
          : null,
      );
      setError(null);
    } catch (e) {
      setError(errorText('공부 정보를 불러오지 못했습니다.', e));
    }
  }, [deviceId]);

  useEffect(() => {
    void load();
  }, [load]);

  // Heartbeat on the Rust tick; also notices a session started or ended on the phone.
  useEffect(() => {
    const un = listen('app://tick', () => {
      if (!session?.ours) {
        void load();
        return;
      }
      if (Date.now() - lastBeat.current < BEAT_EVERY_MS) return;
      lastBeat.current = Date.now();
      api.sessions
        .heartbeat(session.id)
        .then((s) => setSession((cur) => (cur && cur.id === session.id ? { ...cur, creditedSeconds: s } : cur)))
        .catch((e: unknown) => {
          // P0002: the server already ended it (long gap, or a reset); show the real state.
          if (errorCode(e) === 'P0002') void load();
          else setError(errorText('공부 시간을 서버에 보내지 못했습니다.', e));
        });
    });
    return () => void un.then((f) => f());
  }, [session, load]);

  const start = useCallback(
    async (goalId: string) => {
      if (!deviceId || busy) return;
      setBusy(true);
      setError(null);
      try {
        const id = await api.sessions.start(goalId, deviceId);
        lastBeat.current = Date.now();
        setSession({ id, goalId, ours: true, creditedSeconds: 0 });
      } catch (e) {
        setError(errorText('공부를 시작하지 못했습니다. 다른 기기에서 공부 중인지 확인하세요.', e));
      } finally {
        setBusy(false);
      }
    },
    [deviceId, busy],
  );

  const end = useCallback(async () => {
    if (!session?.ours || busy) return;
    setBusy(true);
    try {
      await api.sessions.end(session.id);
      setSession(null);
      setError(null);
    } catch (e) {
      setError(errorText('공부를 종료하지 못했습니다.', e));
    } finally {
      setBusy(false);
    }
  }, [session, busy]);

  return { goals, session, error, busy, start, end };
}
