import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { ErrorBoundaryProps } from 'expo-router';
import { reloadOnce } from '@/platform/webUpdate';

/**
 * Route error boundary. On the web the usual cause is a screen chunk from an
 * older deploy, so it reloads to the current build once by itself; if that
 * already happened it shows a button instead of a blank screen. The raw error
 * is never shown.
 */
export function ScreenLoadError({ retry }: ErrorBoundaryProps) {
  const [reloading, setReloading] = useState(Platform.OS === 'web');

  useEffect(() => {
    if (Platform.OS === 'web' && !reloadOnce()) setReloading(false);
  }, []);

  if (reloading) {
    return (
      <View style={styles.root}>
        <Text style={styles.title}>새 버전으로 바꾸는 중...</Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <Text style={styles.title}>화면을 불러오지 못했습니다</Text>
      <Text style={styles.body}>인터넷 연결을 확인한 뒤 다시 시도해 주세요.</Text>
      <Pressable
        accessibilityRole="button"
        style={styles.button}
        onPress={() => {
          if (Platform.OS === 'web') window.location.reload();
          else void retry();
        }}
      >
        <Text style={styles.buttonText}>다시 시도</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, backgroundColor: '#140f22' },
  title: { color: '#fff', fontSize: 18, fontWeight: '800' },
  body: { color: '#d1d5db', textAlign: 'center' },
  button: { paddingVertical: 10, paddingHorizontal: 20, borderRadius: 10, backgroundColor: '#fcd34d' },
  buttonText: { color: '#1f1a2e', fontWeight: '800' },
});
