import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { BALANCE } from '@rpg/core';
import { errorCode, errorText } from '@rpg/api';
import { api } from '@/lib/api';
import { ensureDeviceId } from '@/lib/device';

const KEEP_AWAKE_TAG = 'study-session';
/** credit_session: the session is not active any more (ended by the server). */
const SESSION_GONE = 'P0002';

/**
 * Drives a study session. The server credits time only while heartbeats keep
 * arriving, so leaving the app or locking the screen (iOS suspends JS in the
 * background) stops the credit. The gap itself costs no HP; distraction apps
 * opened meanwhile are charged on their own. The screen is kept awake so the
 * phone can lie face-down on the desk while studying.
 */
export function useStudySession() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [goalId, setGoalId] = useState<string | null>(null);
  const [creditedSeconds, setCreditedSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopTimer = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };

  const beat = useCallback(async (id: string) => {
    try {
      setCreditedSeconds(await api.sessions.heartbeat(id));
    } catch (e) {
      if (errorCode(e) === SESSION_GONE) {
        // The server already ended it (cut off after a long gap, or a reset): stop the fight here too.
        stopTimer();
        setSessionId(null);
        setGoalId(null);
        setCreditedSeconds(0);
        void deactivateKeepAwake(KEEP_AWAKE_TAG);
        setError('서버에서 끝난 공부 세션입니다. 다시 시작해 주세요.');
        return;
      }
      setError(errorText('공부 시간을 서버에 보내지 못했습니다.', e));
    }
  }, []);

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
        setGoalId(active.goalId);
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
    async (forGoal: string) => {
      setError(null);
      try {
        const id = await api.sessions.start(forGoal, await ensureDeviceId());
        setSessionId(id);
        setGoalId(forGoal);
        setCreditedSeconds(0);
        startTimer(id);
        await activateKeepAwakeAsync(KEEP_AWAKE_TAG);
      } catch (e) {
        setError(errorText('공부를 시작하지 못했습니다.', e));
      }
    },
    [startTimer],
  );

  const end = useCallback(async () => {
    if (!sessionId) return;
    stopTimer();
    deactivateKeepAwake(KEEP_AWAKE_TAG);
    try {
      setCreditedSeconds(await api.sessions.end(sessionId));
      setSessionId(null);
      setGoalId(null);
    } catch (e) {
      // Keep the session so the user can retry; heartbeats resume meanwhile.
      startTimer(sessionId);
      setError(errorText('공부를 종료하지 못했습니다.', e));
    }
  }, [sessionId, startTimer]);

  return { sessionId, goalId, creditedSeconds, error, start, end };
}
