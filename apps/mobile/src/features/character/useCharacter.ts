import { useCallback, useEffect, useState } from 'react';
import { levelProgress, type CharacterState, type LevelProgress } from '@rpg/core';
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
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { character, progress, error, refresh };
}
