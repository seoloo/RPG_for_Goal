import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, type ImageSourcePropType } from 'react-native';
import { NATIVE } from './motion';

export interface Burst {
  id: number;
  /** origin in % of the parent box */
  x: number;
  y: number;
  color: string;
  image: ImageSourcePropType;
  size: number;
  durationMs: number;
  /** per-particle flight: end offset in px and spin */
  flights: Array<{ dx: number; dy: number; spin: number; scale: number }>;
}

export interface BurstOptions {
  x: number;
  y: number;
  color: string;
  image: ImageSourcePropType;
  count?: number;
  /** how far particles fly, px */
  spread?: number;
  size?: number;
  durationMs?: number;
  /** extra downward pull at the end (gravity feel), px */
  fall?: number;
}

/** One-shot particle explosions ("sparks fly"). Visual only. */
export function useParticles() {
  const [bursts, setBursts] = useState<Burst[]>([]);
  const nextId = useRef(0);

  const fire = useCallback((o: BurstOptions) => {
    const count = o.count ?? 7;
    const spread = o.spread ?? 60;
    const fall = o.fall ?? 0;
    nextId.current += 1;
    const flights = Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.8;
      const dist = spread * (0.55 + Math.random() * 0.6);
      return {
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist + fall,
        spin: (Math.random() - 0.5) * 360,
        scale: 0.6 + Math.random() * 0.7,
      };
    });
    const burst: Burst = {
      id: nextId.current,
      x: o.x,
      y: o.y,
      color: o.color,
      image: o.image,
      size: o.size ?? 22,
      durationMs: o.durationMs ?? 650,
      flights,
    };
    // Cap simultaneous bursts so a long session never piles up nodes.
    setBursts((list) => [...list.slice(-9), burst]);
  }, []);

  const remove = useCallback((id: number) => setBursts((list) => list.filter((b) => b.id !== id)), []);
  return { bursts, fire, remove };
}

function BurstView({ burst, onDone }: { burst: Burst; onDone: (id: number) => void }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, {
      toValue: 1,
      duration: burst.durationMs,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: NATIVE,
    }).start(() => onDone(burst.id));
  }, [t, burst.id, burst.durationMs, onDone]);

  const opacity = t.interpolate({ inputRange: [0, 0.1, 0.6, 1], outputRange: [0, 1, 1, 0] });
  const half = burst.size / 2;
  return (
    <>
      {burst.flights.map((f, i) => (
        <Animated.Image
          key={i}
          source={burst.image}
          pointerEvents="none"
          resizeMode="contain"
          style={[
            styles.particle,
            {
              left: `${burst.x}%`,
              top: `${burst.y}%`,
              width: burst.size,
              height: burst.size,
              marginLeft: -half,
              marginTop: -half,
              tintColor: burst.color,
              opacity,
              transform: [
                { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, f.dx] }) },
                { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, f.dy] }) },
                { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${f.spin}deg`] }) },
                { scale: t.interpolate({ inputRange: [0, 1], outputRange: [f.scale, f.scale * 0.4] }) },
              ],
            },
          ]}
        />
      ))}
    </>
  );
}

export function Particles({ bursts, onDone }: { bursts: Burst[]; onDone: (id: number) => void }) {
  return (
    <>
      {bursts.map((b) => (
        <BurstView key={b.id} burst={b} onDone={onDone} />
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  particle: { position: 'absolute' },
});
