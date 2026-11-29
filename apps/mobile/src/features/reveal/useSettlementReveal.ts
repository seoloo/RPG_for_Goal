import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { CollectionEntry, StatEvent } from '@rpg/api';
import { api } from '@/lib/api';
import { readKey, writeKey } from '@/platform/kv';

const SEEN_AT_KEY = 'rpg.reveal-seen-at';
const COLLECTION_KEY = 'rpg.collection-snapshot';
const REVEALED_REASONS = new Set(['day_success', 'day_fail', 'boss_defeated']);

export interface Reveal {
  events: StatEvent[];
  newItems: CollectionEntry[];
  /** what to store once the user has seen it */
  seenAt: string;
  snapshot: Record<string, number>;
}

function parseSnapshot(raw: string | null): Record<string, number> | null {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (typeof v !== 'object' || v === null) return null;
    const out: Record<string, number> = {};
    for (const [k, n] of Object.entries(v)) if (typeof n === 'number') out[k] = n;
    return out;
  } catch {
    return null;
  }
}

/**
 * Collects settlement results (and collectibles) that arrived since this device
 * last showed them, for the morning "result" scene. Display only.
 */
export function useSettlementReveal() {
  const [reveal, setReveal] = useState<Reveal | null>(null);

  const check = useCallback(async () => {
    try {
      const [events, collection, seenAt, rawSnap] = await Promise.all([
        api.character.recentEvents(30),
        api.collection.list(),
        readKey(SEEN_AT_KEY),
        readKey(COLLECTION_KEY),
      ]);
      const snapshot = Object.fromEntries(collection.map((c) => [c.id, c.count]));
      const latest = events[0]?.occurredAt ?? new Date(0).toISOString();
      const prevSnap = parseSnapshot(rawSnap);

      if (!seenAt || !prevSnap) {
        // First look on this device: remember the current state, show nothing.
        await writeKey(SEEN_AT_KEY, latest);
        await writeKey(COLLECTION_KEY, JSON.stringify(snapshot));
        return;
      }
      const fresh = events.filter((e) => e.occurredAt > seenAt && REVEALED_REASONS.has(e.reason)).reverse();
      const newItems = collection.filter((c) => c.count > (prevSnap[c.id] ?? 0));
      if (fresh.length > 0 || newItems.length > 0) {
        setReveal({ events: fresh, newItems, seenAt: latest, snapshot });
      }
    } catch {
      // The reveal is decoration; the home screen shows real errors elsewhere.
    }
  }, []);

  useEffect(() => {
    void check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void check();
    });
    return () => sub.remove();
  }, [check]);

  const dismiss = useCallback(() => {
    setReveal((r) => {
      if (r) {
        void writeKey(SEEN_AT_KEY, r.seenAt);
        void writeKey(COLLECTION_KEY, JSON.stringify(r.snapshot));
      }
      return null;
    });
  }, []);

  return { reveal, dismiss };
}
