import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, type ViewStyle } from 'react-native';

const WEB = Platform.OS === 'web';

interface Props {
  ratio: number;
  color: string;
  height: number;
  trail?: boolean;
}

/** Bar whose fill follows `ratio`; a pale trail lags behind like action-game HP bars. */
export function TrailBar(props: Props) {
  return WEB ? <CssTrailBar {...props} /> : <AnimatedTrailBar {...props} />;
}

/** Shift a full-width bar left so `r` of it shows; the browser tweens it (no JS per frame, no layout). */
function shifted(r: number, ms: number, delayMs: number): ViewStyle {
  return {
    transform: [{ translateX: `${(r - 1) * 100}%` }],
    transitionProperty: 'transform',
    transitionDuration: `${ms}ms`,
    transitionDelay: `${delayMs}ms`,
    transitionTimingFunction: 'ease-out',
  } as unknown as ViewStyle;
}

function CssTrailBar({ ratio, color, height, trail = true }: Props) {
  const r = Math.max(0, Math.min(1, ratio));
  return (
    <View style={[styles.track, { height, borderRadius: height / 2 }]}>
      {trail ? <View style={[styles.full, styles.lag, shifted(r, 600, 300)]} /> : null}
      <View style={[styles.full, { backgroundColor: color }, shifted(r, 250, 0)]} />
      <View style={[styles.shine, { height: Math.max(2, height / 3) }]} />
    </View>
  );
}

function AnimatedTrailBar({ ratio, color, height, trail = true }: Props) {
  const r = Math.max(0, Math.min(1, ratio));
  const fill = useRef(new Animated.Value(r)).current;
  const lag = useRef(new Animated.Value(r)).current;
  const shown = useRef(r);
  useEffect(() => {
    const up = r > shown.current;
    shown.current = r;
    if (up) {
      lag.setValue(r);
      Animated.timing(fill, { toValue: r, duration: 400, useNativeDriver: false }).start();
      return;
    }
    Animated.timing(fill, { toValue: r, duration: 250, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
    Animated.sequence([
      Animated.delay(300),
      Animated.timing(lag, { toValue: r, duration: 600, easing: Easing.out(Easing.quad), useNativeDriver: false }),
    ]).start();
  }, [r, fill, lag]);
  const pct = (v: Animated.Value) => v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <View style={[styles.track, { height, borderRadius: height / 2 }]}>
      {trail ? <Animated.View style={[styles.bar, styles.lag, { width: pct(lag) }]} /> : null}
      <Animated.View style={[styles.bar, { width: pct(fill), backgroundColor: color }]} />
      <View style={[styles.shine, { height: Math.max(2, height / 3) }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { width: '100%', backgroundColor: '#000a', borderWidth: 1, borderColor: '#0009', overflow: 'hidden' },
  full: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  bar: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  lag: { backgroundColor: '#fde68a' },
  shine: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: '#ffffff38' },
});
