import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { heroUnlocksAllowed, nextHeroUnlockAt } from '@rpg/core';
import { errorText, type HeroRoster } from '@rpg/api';
import { api } from '@/lib/api';

export interface HeroBookState {
  roster: HeroRoster;
  /** sum of the unlocked heroes' levels */
  totalLevel: number;
  /** heroes that can be unlocked right now */
  picksLeft: number;
  /** sum of levels the next unlock waits for, null when nothing is left to wait for */
  nextUnlockAt: number | null;
}

/** The hero roster and the two things a player can do with it (server rules: choose_hero, unlock_hero). */
export function useHeroes() {
  const [state, setState] = useState<HeroBookState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const roster = await api.heroes.roster();
      const totalLevel = roster.heroes.reduce((sum, h) => sum + h.level, 0);
      const unlocked = roster.heroes.length;
      setState({
        roster,
        totalLevel,
        picksLeft: roster.current ? Math.max(0, heroUnlocksAllowed(totalLevel) - unlocked) : 0,
        nextUnlockAt: roster.current ? nextHeroUnlockAt(totalLevel, unlocked) : null,
      });
      setError(null);
    } catch (e) {
      setError(errorText('캐릭터 정보를 불러오지 못했습니다.', e));
    }
  }, []);

  // back on the tab: a day may have passed (a picked hero took over)
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const act = async (run: () => Promise<unknown>, what: string): Promise<boolean> => {
    setBusy(true);
    try {
      await run();
      await refresh();
      return true;
    } catch (e) {
      setError(errorText(what, e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  return {
    state,
    error,
    busy,
    choose: (id: string) => act(() => api.heroes.choose(id), '캐릭터를 고르지 못했습니다.'),
    unlock: (id: string) => act(() => api.heroes.unlock(id), '캐릭터를 열지 못했습니다.'),
  };
}
