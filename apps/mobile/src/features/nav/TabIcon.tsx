import { Image, type ColorValue } from 'react-native';
import { TAB_ICON } from '@/features/art/images';

const ACTIVE = '#fcd34d';
const INACTIVE = '#9ca3af';
const BAR = '#1f1a2e';

/** Shared look for the tab screens: dark game-style header and tab bar. */
export const TAB_THEME = {
  headerStyle: { backgroundColor: BAR },
  headerTintColor: '#fff',
  headerTitleStyle: { fontWeight: '800' as const },
  tabBarStyle: { backgroundColor: BAR, borderTopColor: '#3b3355' },
  tabBarActiveTintColor: ACTIVE,
  tabBarInactiveTintColor: INACTIVE,
  tabBarLabelStyle: { fontWeight: '700' as const, fontSize: 11 },
};

/** White silhouette icon (docs/ART_SPEC_IDLE.md) tinted by the tab state. */
export function TabIcon({ name, color, size }: { name: keyof typeof TAB_ICON; color: ColorValue; size: number }) {
  return <Image source={TAB_ICON[name]} style={{ width: size, height: size, tintColor: color }} resizeMode="contain" />;
}
