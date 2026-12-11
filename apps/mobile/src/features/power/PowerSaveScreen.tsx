import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { formatMinutes } from '@/lib/format';
import { formatDamage, type RaidView } from '@/features/raid/raidModel';

/** Small offsets the content hops between once a minute so nothing burns into an OLED panel. */
const DRIFT = [
  { x: 0, y: 0 },
  { x: 14, y: -22 },
  { x: -12, y: 18 },
  { x: 10, y: 30 },
  { x: -16, y: -12 },
] as const;

function clock(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/**
 * Still, near-black stand-in for the raid during a long study session. No
 * animation at all: it only re-renders with the raid clock (once a second).
 */
export function PowerSaveScreen({ visible, view, onWake }: { visible: boolean; view: RaidView; onWake: () => void }) {
  if (!visible) return null;
  const now = new Date();
  const drift = DRIFT[Math.floor(now.getTime() / 60_000) % DRIFT.length] ?? DRIFT[0];
  const foe = view.front;
  const ratio = foe ? Math.max(0, Math.min(1, foe.hp / foe.hpMax)) : 0;

  return (
    <Modal visible transparent={false} animationType="none" onRequestClose={onWake}>
      <Pressable style={styles.root} onPress={onWake} accessibilityRole="button" accessibilityLabel="절전 모드 해제">
        <View style={[styles.body, { transform: [{ translateX: drift.x }, { translateY: drift.y }] }]}>
          <Text style={styles.mode}>🌙 절전 모드 · {view.readingMinutes !== null ? '독서' : '공부'} 시간은 계속 기록됩니다</Text>
          <Text style={styles.clock}>{clock(now)}</Text>
          <Text style={styles.studied}>
            {view.readingMinutes !== null
              ? `오늘 독서 ${formatMinutes(view.readingMinutes)}`
              : `오늘 공부 ${formatMinutes(view.today.studiedMinutes)}`}
          </Text>
          {foe ? (
            <View style={styles.foe}>
              <Text style={styles.foeName} numberOfLines={1}>
                ⚔ {foe.name}
              </Text>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${ratio * 100}%` }]} />
              </View>
              <Text style={styles.foeLine} numberOfLines={1}>
                {foe.caption} · {foe.endless != null ? `누적 ${formatDamage(foe.endless)}` : formatDamage(foe.hp)}
              </Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.hint}>화면을 터치하면 전투로 돌아갑니다</Text>
      </Pressable>
    </Modal>
  );
}

const dim = '#8b8b99';

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center', padding: 32 },
  body: { alignItems: 'center', gap: 10, width: '100%', maxWidth: 360 },
  mode: { color: '#5b5b66', fontSize: 12, fontWeight: '700' },
  clock: { color: dim, fontSize: 64, fontWeight: '200', fontVariant: ['tabular-nums'] },
  studied: { color: dim, fontSize: 15, fontWeight: '700' },
  foe: { width: '100%', gap: 6, marginTop: 18 },
  foeName: { color: dim, fontSize: 14, fontWeight: '800', textAlign: 'center' },
  track: { height: 6, borderRadius: 3, backgroundColor: '#1c1c22', overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: '#7f1d1d' },
  foeLine: { color: '#5b5b66', fontSize: 11, fontWeight: '700', textAlign: 'center' },
  hint: { position: 'absolute', bottom: 48, color: '#45454f', fontSize: 12, fontWeight: '700' },
});
