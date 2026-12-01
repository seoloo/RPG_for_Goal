import { compareRarity, type Rarity } from '@rpg/core';
import type { CollectionEntry } from '@rpg/api';
import type { ImageSourcePropType } from 'react-native';
import { collectibleImage } from '@/features/art/images';

export interface Companion {
  id: string;
  name: string;
  rarity: Rarity;
  image: ImageSourcePropType;
}

/** How many collectibles fight beside the character: one more at Lv.5 and Lv.10. Cosmetic. */
export function companionSlots(level: number): number {
  return 1 + (level >= 5 ? 1 : 0) + (level >= 10 ? 1 : 0);
}

/**
 * Collectibles that follow the character in the home raid: the rarest owned
 * first, then the ones obtained most often. Cosmetic only.
 */
export function pickCompanions(entries: CollectionEntry[] | null, slots: number): Companion[] {
  const owned: Companion[] = [];
  const sorted = (entries ?? [])
    .filter((e) => e.count > 0)
    .sort((a, b) => compareRarity(b.rarity, a.rarity) || b.count - a.count);
  for (const e of sorted) {
    if (owned.length >= slots) break;
    const image = collectibleImage(e.id);
    if (image) owned.push({ id: e.id, name: e.name, rarity: e.rarity, image });
  }
  return owned;
}
