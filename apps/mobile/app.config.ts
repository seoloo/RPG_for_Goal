import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Hourforge',
  slug: 'rpg-for-goal',
  scheme: 'rpgforgoal',
  version: '0.1.0',
  icon: './assets/icon.png',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: 'com.seoloo.rpgforgoal',
    supportsTablet: false,
  },
  android: {
    package: 'com.seoloo.rpgforgoal',
  },
  web: {
    bundler: 'metro',
    output: 'single',
  },
  plugins: ['expo-router', 'expo-secure-store'],
  experiments: {
    typedRoutes: true,
  },
};

export default config;
