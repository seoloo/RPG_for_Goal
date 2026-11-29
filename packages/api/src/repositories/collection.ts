import type { SupabaseClient } from '@supabase/supabase-js';
import { compareRarity, type Rarity } from '@rpg/core';
import { unwrap } from '../errors';

export interface CollectionEntry {
  id: string;
  name: string;
  rarity: Rarity;
  /** 0 when not obtained yet. */
  count: number;
  firstObtained: string | null;
}

/** Read-only: collectibles are granted only by the server's daily settlement. */
export function createCollectionRepository(sb: SupabaseClient) {
  return {
    async list(): Promise<CollectionEntry[]> {
      const [defs, owned] = await Promise.all([
        sb.from('collectible_defs').select('id, name, rarity'),
        sb.from('user_collectibles').select('collectible_id, count, first_obtained'),
      ]);
      const defRows = unwrap<Array<{ id: string; name: string; rarity: Rarity }>>(defs);
      const ownedRows = unwrap<Array<{ collectible_id: string; count: number; first_obtained: string }>>(owned);
      const byId = new Map(ownedRows.map((r) => [r.collectible_id, r]));

      return defRows
        .map((d) => {
          const o = byId.get(d.id);
          return {
            id: d.id,
            name: d.name,
            rarity: d.rarity,
            count: o?.count ?? 0,
            firstObtained: o?.first_obtained ?? null,
          };
        })
        .sort((a, b) => compareRarity(a.rarity, b.rarity) || a.name.localeCompare(b.name, 'ko'));
    },
  };
}
