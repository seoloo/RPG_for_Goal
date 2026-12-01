import { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';
import { NATIVE, hop } from './motion';

/**
 * Little things the character does while resting, every few seconds:
 * a hop, a look over the shoulder, or a slow stretch. Stops in battle.
 */
export function useHeroIdle(active: boolean) {
  const y = useRef(new Animated.Value(0)).current;
  const squash = useRef(new Animated.Value(0)).current;
  const face = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!active) return;
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      timer = setTimeout(
        () => {
          const roll = Math.random();
          if (roll < 0.4) {
            hop(y, squash, 18);
          } else if (roll < 0.75) {
            Animated.sequence([
              Animated.timing(face, { toValue: -1, duration: 160, useNativeDriver: NATIVE }),
              Animated.delay(1100),
              Animated.timing(face, { toValue: 1, duration: 160, useNativeDriver: NATIVE }),
            ]).start();
          } else {
            Animated.sequence([
              Animated.timing(squash, { toValue: -0.5, duration: 500, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }),
              Animated.delay(300),
              Animated.spring(squash, { toValue: 0, friction: 4, useNativeDriver: NATIVE }),
            ]).start();
          }
          next();
        },
        4500 + Math.random() * 4500,
      );
    };
    next();
    return () => {
      clearTimeout(timer);
      face.setValue(1);
    };
  }, [active, y, squash, face]);

  return {
    y,
    scaleX: Animated.multiply(face, Animated.add(1, Animated.multiply(squash, 0.08))),
    scaleY: Animated.subtract(1, Animated.multiply(squash, 0.08)),
  };
}
