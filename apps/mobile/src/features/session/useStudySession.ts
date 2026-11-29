import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { BALANCE } from '@rpg/core';
import { api } from '@/lib/api';
import { ensureDeviceId } from '@/lib/device';

const KEEP_AWAKE_TAG = 'study-session';

/**
 * Drives a study session. The server credits time only while heartbeats keep
 * arriving, so leaving the app (iOS suspends JS in the background) stops the
 * credit and, after the allowed gap, costs HP. The screen is kept awake so the
 * phone can lie face-down on the desk while studying.
 */
export function useStudySession() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [creditedSeconds, setCreditedSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const beat = useCallback(async (id: string) => {
    try {
      setCreditedSeconds(await api.sessions.heartbeat(id));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  const stopTimer = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };

  const startTimer = useCallback(
    (id: string) => {
      stopTimer();
      timer.current = setInterval(() => void beat(id), BALANCE.heartbeatIntervalSeconds * 1000);
    },
    [beat],
  );

  // Resume an active session after an app restart.
  useEffect(() => {
    void (async () => {
      const active = await api.sessions.active();
      if (active) {
        setSessionId(active.id);
        setCreditedSeconds(active.creditedSeconds);
        startTimer(active.id);
        await activateKeepAwakeAsync(KEEP_AWAKE_TAG);
      }
    })();
    return stopTimer;
  }, [startTimer]);

  // Beat immediately when returning to the foreground.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && sessionId) void beat(sessionId);
    });
    return () => sub.remove();
  }, [sessionId, beat]);

  const start = useCallback(
    async (goalId: string) => {
      setError(null);
      const id = await api.sessions.start(goalId, await ensureDeviceId());
      setSessionId(id);
      setCreditedSeconds(0);
      startTimer(id);
      await activateKeepAwakeAsync(KEEP_AWAKE_TAG);
    },
    [startTimer],
  );

  const end = useCallback(async () => {
    if (!sessionId) return;
    stopTimer();
    deactivateKeepAwake(KEEP_AWAKE_TAG);
    setCreditedSeconds(await api.sessions.end(sessionId));
    setSessionId(null);
  }, [sessionId]);

  return { sessionId, creditedSeconds, error, start, end };
}
