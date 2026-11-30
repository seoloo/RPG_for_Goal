import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import { NATIVE } from './motion';

export interface FloatingText {
  id: number;
  text: string;
  color: string;
  /** horizontal position in % of the scene width */
  x: number;
}

/** Queue of rising, fading numbers ("+1분", "-12"). */
export function useFloatingTexts() {
  const [items, setItems] = useState<FloatingText[]>([]);
  const nextId = useRef(0);

  const push = useCallback((text: string, color: string, x: number) => {
    nextId.current += 1;
    const id = nextId.current;
    setItems((list) => [...list.slice(-6), { id, text, color, x }]);
  }, []);

  const remove = useCallback((id: number) => setItems((list) => list.filter((t) => t.id !== id)), []);
  return { items, push, remove };
}

function Rising({ item, onDone }: { item: FloatingText; onDone: (id: number) => void }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start(
      () => onDone(item.id),
    );
  }, [t, item.id, onDone]);

  return (
    <Animated.Text
      style={[
        styles.text,
        {
          color: item.color,
          left: `${item.x}%`,
          opacity: t.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
          transform: [
            { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -60] }) },
            { scale: t.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.6, 1.25, 1] }) },
          ],
        },
      ]}
    >
      {item.text}
    </Animated.Text>
  );
}

export function FloatingTexts({ items, onDone }: { items: FloatingText[]; onDone: (id: number) => void }) {
  return (
    <>
      {items.map((item) => (
        <Rising key={item.id} item={item} onDone={onDone} />
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  text: {
    position: 'absolute',
    top: '40%',
    fontSize: 22,
    fontWeight: '900',
    textShadowColor: '#000',
    textShadowRadius: 4,
    textShadowOffset: { width: 0, height: 1 },
  },
});
