import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { formatMinutes } from '@/lib/format';

/** Small offsets the content hops between once a minute so nothing burns into an OLED panel. */
const DRIFT = [
  { x: 0, y: 0 },
  { x: 12, y: -20 },
  { x: -10, y: 16 },
  { x: 8, y: 26 },
  { x: -14, y: -10 },
] as const;

function elapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${h}:${two(m)}:${two(s % 60)}`;
}

export interface ReadingGoal {
  title: string;
  studiedMinutes: number;
  targetMinutes: number;
}

/**
 * Reading mode: a still, dark timer for reading a paper book during a study
 * session. The session keeps running underneath (heartbeats, credit, HP rules
 * all unchanged), so the time counts as study for its goal. Only the two
 * buttons leave it: a stray touch while turning a page does nothing.
 */
export function ReadingScreen({
  startedAt,
  goal,
  todayMinutes,
  onExit,
  onEnd,
}: {
  /** device time reading mode was opened */
  startedAt: number;
  goal: ReadingGoal | null;
  /** today's credited study over all goals, as the server reported it */
  todayMinutes: number;
  /** back to the raid, the session goes on */
  onExit: () => void;
  /** end the study session */
  onEnd: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const drift = DRIFT[Math.floor(now / 60_000) % DRIFT.length] ?? DRIFT[0];

  return (
    <Modal visible transparent={false} animationType="fade" onRequestClose={onExit}>
      <View style={styles.root}>
        <View style={[styles.body, { transform: [{ translateX: drift.x }, { translateY: drift.y }] }]}>
          <Text style={styles.mode}>📖 독서 모드 · 공부 시간으로 기록됩니다</Text>
          <Text style={styles.timer} accessibilityLabel="이번 독서 시간">
            {elapsed(now - startedAt)}
          </Text>
          {goal ? (
            <Text style={styles.line}>
              {goal.title} · 오늘 {formatMinutes(goal.studiedMinutes)} / {formatMinutes(goal.targetMinutes)}
            </Text>
          ) : null}
          <Text style={styles.line}>오늘 공부 합계 {formatMinutes(todayMinutes)}</Text>
          <Text style={styles.note}>화면을 켠 채로 두세요. 앱을 벗어나거나 화면을 잠그면 그동안은 인정되지 않아요.</Text>
        </View>
        <View style={styles.actions}>
          <Pressable accessibilityRole="button" onPress={onExit} style={styles.button}>
            <Text style={styles.buttonText}>전투 화면</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={onEnd} style={[styles.button, styles.end]}>
            <Text style={[styles.buttonText, styles.endText]}>독서 끝</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const dim = '#8b8b99';

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center', padding: 32 },
  body: { alignItems: 'center', gap: 10, width: '100%', maxWidth: 360 },
  mode: { color: '#5b5b66', fontSize: 12, fontWeight: '700' },
  timer: { color: dim, fontSize: 60, fontWeight: '200', fontVariant: ['tabular-nums'] },
  line: { color: dim, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  note: { color: '#45454f', fontSize: 12, fontWeight: '600', textAlign: 'center', marginTop: 12 },
  actions: { position: 'absolute', bottom: 48, flexDirection: 'row', gap: 12 },
  button: { paddingVertical: 10, paddingHorizontal: 18, borderRadius: 20, borderWidth: 1, borderColor: '#33333c' },
  buttonText: { color: '#6b6b76', fontWeight: '700' },
  end: { borderColor: '#5a2020' },
  endText: { color: '#a05050' },
});
