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
  const [error, setError] = useState<string | null>(null);
  const activeId = useRef<string | null>(null);
  const endingId = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopTimer = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  }, []);

  const clearSession = useCallback(() => {
    stopTimer();
    activeId.current = null;
    setSessionId(null);
    setGoalId(null);
    void deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => undefined);
  }, [stopTimer]);

  const beat = useCallback(async (id: string) => {
    if (activeId.current !== id || endingId.current === id) return;
    try {
      await api.sessions.heartbeat(id);
    } catch (e) {
      if (activeId.current !== id || endingId.current === id) return;
      if (errorCode(e) === SESSION_GONE) {
        // The server already ended it (cut off after a long gap, or a reset): stop the fight here too.
        clearSession();
        setError('서버에서 끝난 공부 세션입니다. 다시 시작해 주세요.');
        return;
      }
      setError(errorText('공부 시간을 서버에 보내지 못했습니다.', e));
    }
  }, [clearSession]);

  const startTimer = useCallback(
    (id: string) => {
      stopTimer();
      timer.current = setInterval(() => void beat(id), BALANCE.heartbeatIntervalSeconds * 1000);
    },
    [beat, stopTimer],
  );

  // Resume an active session after an app restart.
  useEffect(() => {
    let cancelled = false;
    void api.sessions.active().then((active) => {
      if (cancelled || activeId.current || !active) return;
      activeId.current = active.id;
      setSessionId(active.id);
      setGoalId(active.goalId);
      startTimer(active.id);
      void activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => undefined);
    }).catch((e: unknown) => {
      if (!cancelled) setError(errorText('공부 세션을 불러오지 못했습니다.', e));
    });
    return () => {
      cancelled = true;
      stopTimer();
    };
  }, [startTimer, stopTimer]);

  // Beat immediately when returning to the foreground.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && sessionId) void beat(sessionId);
    });
    return () => sub.remove();
  }, [sessionId, beat]);

  const start = useCallback(
    async (forGoal: string) => {
      if (activeId.current) return null;
      setError(null);
      try {
        const id = await api.sessions.start(forGoal, await ensureDeviceId());
        activeId.current = id;
        setSessionId(id);
        setGoalId(forGoal);
        startTimer(id);
        void activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => undefined);
        return id;
      } catch (e) {
        setError(errorText('공부를 시작하지 못했습니다.', e));
        return null;
      }
    },
    [startTimer],
  );

  const end = useCallback(async () => {
    if (!sessionId || !goalId || activeId.current !== sessionId || endingId.current) return null;
    endingId.current = sessionId;
    setError(null);
    stopTimer();
    try {
      const seconds = await api.sessions.end(sessionId).catch(async (e: unknown) => {
        // A lost response can leave a completed row even though the end request threw.
        const completed = await api.sessions.completedSeconds(sessionId).catch(() => null);
        if (completed !== null || errorCode(e) === SESSION_GONE) return completed;
        throw e;
      });
      clearSession();
      if (seconds === null) {
        setError('서버에서 끝난 공부 세션입니다. 다시 시작해 주세요.');
        return null;
      }
      return { id: sessionId, goalId, creditedSeconds: seconds };
    } catch (e) {
      startTimer(sessionId);
      setError(errorText('공부를 종료하지 못했습니다.', e));
      return null;
    } finally {
      endingId.current = null;
    }
  }, [sessionId, goalId, clearSession, startTimer, stopTimer]);

  return { sessionId, goalId, error, start, end };
}
