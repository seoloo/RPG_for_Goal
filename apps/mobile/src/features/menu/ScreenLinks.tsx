import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';

const LINKS: readonly { label: string; hint: string; href: Href }[] = [
  { label: '목표 관리', hint: '목표 추가 · 하루 시간 · 일시 중단 · 보스 계획', href: '/boss' },
  { label: '단축어 설정', hint: 'iPhone 단축어 자동화 연결', href: '/shortcuts' },
];

/** Screens that are not tabs: the goal list and the iOS Shortcuts setup. */
export function ScreenLinks() {
  const router = useRouter();
  return (
    <View style={styles.card}>
      {LINKS.map((l) => (
        <Pressable
          key={l.label}
          accessibilityRole="button"
          onPress={() => router.push(l.href)}
          style={({ pressed }) => [styles.row, pressed ? styles.pressed : null]}
        >
          <View style={styles.flex}>
            <Text style={styles.title}>{l.label}</Text>
            <Text style={styles.muted}>{l.hint}</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: 16, paddingVertical: 6, borderRadius: 12, borderWidth: 1, borderColor: '#8884' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 8 },
  pressed: { opacity: 0.6 },
  flex: { flex: 1 },
  title: { fontSize: 16, fontWeight: '700' },
  muted: { opacity: 0.7 },
  chevron: { fontSize: 22, opacity: 0.5 },
});
