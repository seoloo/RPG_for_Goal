import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { levelProgress, type CharacterState, type LevelProgress } from '@rpg/core';
import { errorText } from '@rpg/api';
import { api } from '@/lib/api';

export function useCharacter() {
  const [character, setCharacter] = useState<CharacterState | null>(null);
  const [progress, setProgress] = useState<LevelProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const c = await api.character.get();
      setCharacter(c);
      setProgress(levelProgress(c.xpTotal));
      setError(null);
    } catch (e) {
      setError(errorText('캐릭터 정보를 불러오지 못했습니다.', e));
    }
  }, []);

  useEffect(() => {
    void refresh();
    // Settlement happens on the server overnight: reload when the app comes back.
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  return { character, progress, error, refresh };
}
