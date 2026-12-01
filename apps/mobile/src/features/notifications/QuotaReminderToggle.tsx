import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useQuotaReminder, type ReminderState } from './useQuotaReminder';

const HINTS: Partial<Record<ReminderState, string>> = {
  'needs-home-screen': "iPhone에서는 Safari 공유 버튼 → '홈 화면에 추가'로 설치한 앱에서만 알림을 켤 수 있어요.",
  'not-configured': '알림 서버 설정이 아직 끝나지 않았어요.',
  denied: '알림이 차단되어 있어요. 기기 설정에서 이 앱의 알림을 허용해 주세요.',
  on: '켜짐 · 여유 시간이 1시간 이하로 줄면 하루 한 번 알려 드려요.',
  off: '여유 시간(마감까지 남은 시간 − 남은 할당량)이 1시간 이하로 줄면 알려 드려요.',
};

/** "알림 켜기" for the quota reminder. Hidden on native builds and while loading. */
export function QuotaReminderToggle() {
  const { state, busy, error, enable, disable } = useQuotaReminder();
  if (state === 'loading' || state === 'unsupported') return null;

  const canToggle = state === 'on' || state === 'off';
  return (
    <View style={styles.card}>
      <Text style={styles.title}>할당량 알림</Text>
      {HINTS[state] ? <Text style={styles.muted}>{HINTS[state]}</Text> : null}
      {canToggle ? (
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => void (state === 'on' ? disable() : enable())}
          style={[styles.button, state === 'on' ? styles.off : null, busy ? styles.busy : null]}
        >
          <Text style={[styles.buttonText, state === 'on' ? styles.offText : null]}>
            {state === 'on' ? '알림 끄기' : '알림 켜기'}
          </Text>
        </Pressable>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#8884', gap: 8 },
  title: { fontSize: 16, fontWeight: '700' },
  muted: { opacity: 0.7 },
  button: { alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 8, backgroundColor: '#1f443b' },
  buttonText: { color: '#fff', fontWeight: '700' },
  off: { backgroundColor: 'transparent', borderWidth: 1, borderColor: '#8888' },
  offText: { color: '#888' },
  busy: { opacity: 0.5 },
  error: { color: '#d33' },
});
