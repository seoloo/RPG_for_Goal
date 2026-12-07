import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import { NATIVE } from '@/features/scene/motion';

export type NumberKind = 'hit' | 'crit' | 'skill' | 'ally' | 'heal' | 'hurt' | 'banner';

interface Popup {
  id: number;
  text: string;
  kind: NumberKind;
  /** position in % of the arena */
  x: number;
  y: number;
  color?: string;
}

const MAX_ON_SCREEN = 12;

const LOOK: Record<NumberKind, { size: number; color: string; rise: number; ms: number }> = {
  hit: { size: 24, color: '#ffffff', rise: 46, ms: 750 },
  crit: { size: 34, color: '#fde047', rise: 60, ms: 950 },
  skill: { size: 26, color: '#c4b5fd', rise: 56, ms: 900 },
  ally: { size: 21, color: '#93c5fd', rise: 48, ms: 800 },
  heal: { size: 22, color: '#4ade80', rise: 50, ms: 1100 },
  hurt: { size: 24, color: '#f87171', rise: 50, ms: 1100 },
  banner: { size: 22, color: '#fcd34d', rise: 24, ms: 1200 },
};

/** Rising damage numbers. Positions jitter so a stream of hits does not stack. */
export function useDamageNumbers() {
  const [items, setItems] = useState<Popup[]>([]);
  const nextId = useRef(0);

  const pop = useCallback((text: string, kind: NumberKind, x: number, y: number, color?: string) => {
    nextId.current += 1;
    const id = nextId.current;
    const jitter = kind === 'banner' ? 0 : 1;
    const item: Popup = {
      id,
      text,
      kind,
      x: x + (Math.random() - 0.5) * 16 * jitter,
      y: y + (Math.random() - 0.5) * 10 * jitter,
      color,
    };
    setItems((list) => [...list.slice(-(MAX_ON_SCREEN - 1)), item]);
  }, []);

  const remove = useCallback((id: number) => setItems((list) => list.filter((p) => p.id !== id)), []);
  return { items, pop, remove };
}

function Rising({ item, onDone }: { item: Popup; onDone: (id: number) => void }) {
  const look = LOOK[item.kind];
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: look.ms, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start(
      () => onDone(item.id),
    );
  }, [t, item.id, look.ms, onDone]);

  const big = item.kind === 'crit' || item.kind === 'skill' || item.kind === 'banner';
  return (
    <Animated.Text
      pointerEvents="none"
      numberOfLines={1}
      style={[
        styles.text,
        {
          left: `${item.x}%`,
          top: `${item.y}%`,
          fontSize: look.size,
          color: item.color ?? look.color,
          opacity: t.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 1, 0] }),
          transform: [
            { translateX: -60 },
            { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -look.rise] }) },
            {
              scale: t.interpolate({
                inputRange: [0, 0.12, 0.3, 1],
                outputRange: big ? [0.4, 1.5, 1, 0.95] : [0.6, 1.15, 1, 0.9],
              }),
            },
          ],
        },
      ]}
    >
      {item.text}
    </Animated.Text>
  );
}

export function DamageNumbers({ items, onDone }: { items: Popup[]; onDone: (id: number) => void }) {
  return (
    <>
      {items.map((p) => (
        <Rising key={p.id} item={p} onDone={onDone} />
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  text: {
    position: 'absolute',
    width: 120,
    textAlign: 'center',
    fontWeight: '900',
    fontStyle: 'italic',
    textShadowColor: '#000',
    textShadowRadius: 4,
    textShadowOffset: { width: 1, height: 2 },
  },
});
