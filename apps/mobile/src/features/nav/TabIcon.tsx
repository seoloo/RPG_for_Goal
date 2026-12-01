import { useEffect, useRef } from 'react';
import { Animated, Platform, type ColorValue } from 'react-native';
import { TAB_ICON } from '@/features/art/images';
import { NATIVE } from '@/features/scene/motion';

const ACTIVE = '#fcd34d';
const INACTIVE = '#9ca3af';
const BAR = '#1f1a2e';

/**
 * On the iPhone home-screen app the bar must clear the home indicator. CSS env()
 * is the only reliable source there, so the web bar sizes itself with it
 * (at least 8px, so desktop browsers keep a little air too). Native keeps the
 * navigator's own safe-area handling.
 */
const BOTTOM_GAP = 'max(env(safe-area-inset-bottom), 8px)';
const webBarSize =
  Platform.OS === 'web'
    ? // CSS strings pass straight through react-native-web; RN's types only know numbers.
      ({ height: `calc(52px + ${BOTTOM_GAP})`, paddingBottom: BOTTOM_GAP } as unknown as { height: number; paddingBottom: number })
    : {};

/** Shared look for the tab screens: dark game-style header and tab bar, cross-fade between tabs. */
export const TAB_THEME = {
  headerStyle: { backgroundColor: BAR },
  headerTintColor: '#fff',
  headerTitleStyle: { fontWeight: '800' as const },
  tabBarStyle: { backgroundColor: BAR, borderTopColor: '#3b3355', ...webBarSize },
  tabBarActiveTintColor: ACTIVE,
  tabBarInactiveTintColor: INACTIVE,
  tabBarLabelStyle: { fontWeight: '700' as const, fontSize: 11 },
  animation: 'fade' as const,
};

/** White silhouette icon (docs/ART_SPEC_IDLE.md) tinted by the tab state; it hops when its tab is picked. */
export function TabIcon({
  name,
  color,
  size,
  focused,
}: {
  name: keyof typeof TAB_ICON;
  color: ColorValue;
  size: number;
  focused: boolean;
}) {
  const v = useRef(new Animated.Value(focused ? 1 : 0)).current;
  useEffect(() => {
    if (!focused) {
      Animated.timing(v, { toValue: 0, duration: 150, useNativeDriver: NATIVE }).start();
      return;
    }
    v.setValue(0);
    Animated.spring(v, { toValue: 1, friction: 3, tension: 160, useNativeDriver: NATIVE }).start();
  }, [focused, v]);

  return (
    <Animated.Image
      source={TAB_ICON[name]}
      style={{
        width: size,
        height: size,
        tintColor: color,
        transform: [
          { translateY: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -6, -2] }) },
          { scale: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.3, 1.12] }) },
        ],
      }}
      resizeMode="contain"
    />
  );
}
