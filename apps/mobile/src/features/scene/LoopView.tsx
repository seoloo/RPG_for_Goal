import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

/** One keyframe: only compositor-friendly properties (no layout, no paint). */
export interface Frame {
  opacity?: number;
  translateX?: number;
  translateY?: number;
  scale?: number;
  /** degrees, clockwise */
  rotate?: number;
}

export interface LoopSpec {
  /** keyframes by progress 0..1, first at 0 and last at 1 */
  frames: ReadonlyArray<readonly [number, Frame]>;
  ms: number;
  delayMs?: number;
  /** 'infinite' for ambience, 1 for a one-shot (restart it with a new React key) */
  iterations?: 'infinite' | 1;
  /** easing between keyframes (default ease-in-out) */
  linear?: boolean;
}

const WEB = Platform.OS === 'web';
const KEYS = ['opacity', 'translateX', 'translateY', 'scale', 'rotate'] as const;

// Compiled web styles, one per distinct spec (StyleSheet.create only takes keyframes statically).
const webCache = new Map<string, ViewStyle>();

/**
 * One keyframe as CSS. The transform goes in as a CSS string: react-native-web
 * drops a transform array inside animationKeyframes, which left every moving
 * loop standing still (only opacity played).
 */
function frameCss(f: Frame): Record<string, unknown> {
  const transform: string[] = [];
  if (f.translateX !== undefined) transform.push(`translateX(${f.translateX}px)`);
  if (f.translateY !== undefined) transform.push(`translateY(${f.translateY}px)`);
  if (f.scale !== undefined) transform.push(`scale(${f.scale})`);
  if (f.rotate !== undefined) transform.push(`rotate(${f.rotate}deg)`);
  return {
    ...(f.opacity !== undefined ? { opacity: f.opacity } : null),
    ...(transform.length ? { transform: transform.join(' ') } : null),
  };
}

function webStyle(spec: LoopSpec): ViewStyle {
  const id = JSON.stringify(spec);
  const hit = webCache.get(id);
  if (hit) return hit;
  const keyframes: Record<string, Record<string, unknown>> = {};
  for (const [at, f] of spec.frames) keyframes[`${Math.round(at * 1000) / 10}%`] = frameCss(f);
  // react-native-web turns animationKeyframes into a CSS @keyframes rule; the
  // browser then plays the loop on its compositor with no JavaScript per frame.
  const css = {
    animationKeyframes: [keyframes],
    animationDuration: `${spec.ms}ms`,
    animationDelay: `${spec.delayMs ?? 0}ms`,
    animationTimingFunction: spec.linear ? 'linear' : 'ease-in-out',
    animationIterationCount: spec.iterations === 1 ? 1 : 'infinite',
    animationFillMode: 'both',
  };
  const style = StyleSheet.create({ s: css as unknown as ViewStyle }).s;
  webCache.set(id, style);
  return style;
}

/** Native: one Animated value 0..1 on the native driver, interpolated per property. */
function useNativeLoop(spec: LoopSpec, running: boolean): Animated.WithAnimatedValue<StyleProp<ViewStyle>> {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (WEB || !running) return;
    t.setValue(0);
    const once = Animated.sequence([
      Animated.delay(spec.delayMs ?? 0),
      Animated.timing(t, { toValue: 1, duration: spec.ms, easing: spec.linear ? Easing.linear : Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]);
    const anim = spec.iterations === 1 ? once : Animated.loop(once);
    anim.start();
    return () => anim.stop();
  }, [t, spec, running]);

  return useMemo(() => {
    if (WEB) return null;
    const inputRange = spec.frames.map(([at]) => at);
    const track = (key: (typeof KEYS)[number], rest: number) =>
      t.interpolate({ inputRange, outputRange: spec.frames.map(([, f]) => f[key] ?? rest) });
    const used = (key: (typeof KEYS)[number]) => spec.frames.some(([, f]) => f[key] !== undefined);
    const transform = [
      ...(used('translateX') ? [{ translateX: track('translateX', 0) }] : []),
      ...(used('translateY') ? [{ translateY: track('translateY', 0) }] : []),
      ...(used('scale') ? [{ scale: track('scale', 1) }] : []),
      ...(used('rotate')
        ? [{ rotate: t.interpolate({ inputRange, outputRange: spec.frames.map(([, f]) => `${f.rotate ?? 0}deg`) }) }]
        : []),
    ];
    return { ...(used('opacity') ? { opacity: track('opacity', 1) } : null), ...(transform.length ? { transform } : null) };
  }, [t, spec]);
}

/**
 * A view that plays an endless (or one-shot) motion without waking
 * JavaScript every frame: a CSS animation on web, the native driver elsewhere.
 * Ambient loops run for as long as the home screen is open, so they must be
 * cheap; event-driven motion (hits, hops) stays on Animated.
 */
export function LoopView({
  loop,
  running = true,
  style,
  children,
}: {
  loop: LoopSpec;
  running?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  // Specs are often rebuilt per render; only a different motion should restart the loop.
  const id = JSON.stringify(loop);
  const stable = useMemo(() => loop, [id]);
  const native = useNativeLoop(stable, running);
  if (WEB) {
    const paused = { animationPlayState: running ? 'running' : 'paused' } as unknown as ViewStyle;
    return (
      <Animated.View pointerEvents="none" style={[style, webStyle(stable), paused]}>
        {children}
      </Animated.View>
    );
  }
  return (
    <Animated.View pointerEvents="none" style={[style, native]}>
      {children}
    </Animated.View>
  );
}

/** Up-down bob ("breathing"). */
export function bobLoop(amplitude: number, ms: number): LoopSpec {
  return { frames: [[0, { translateY: 0 }], [0.5, { translateY: -amplitude }], [1, { translateY: 0 }]], ms };
}

/** One full clockwise turn at a steady speed (auras, halos). */
export function spinLoop(ms: number): LoopSpec {
  return { frames: [[0, { rotate: 0 }], [1, { rotate: 360 }]], ms, linear: true };
}

/** Opacity going lo → hi → lo (glows, rage). */
export function pulseLoop(lo: number, hi: number, ms: number): LoopSpec {
  return { frames: [[0, { opacity: lo }], [0.5, { opacity: hi }], [1, { opacity: lo }]], ms };
}
