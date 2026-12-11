import { StyleSheet, Text, View } from 'react-native';
import { C, G, outlined, titled } from '@/features/theme/theme';
import { formatDamage, type Foe, type FoeKind } from './raidModel';
import { BossChat } from './BossChat';
import { TrailBar } from './TrailBar';

const TAG: Readonly<Record<FoeKind, string>> = { daily: 'BOSS', raid: 'RAID', overtime: 'EXTRA', reading: 'READ' };
const BAR: Readonly<Record<FoeKind, string>> = { daily: C.hp, raid: C.purple, overtime: C.orange, reading: C.blue };

/** Space the side rails take on each edge; the nameplate sits between them. */
export const RAIL_SPACE = G.edge + G.cell + G.edge;

/** Top of the field: the boss nameplate with its big HP bar, then the boss's chat. */
export function ArenaHud({
  front,
  backdrop,
  talk,
}: {
  front: Foe | null;
  backdrop: Foe | null;
  /** the boss's last lines, oldest first */
  talk: readonly string[];
}) {
  if (!front) return null;
  return (
    <View style={styles.root} pointerEvents="none">
      <View style={styles.plate}>
        <View style={styles.nameLine}>
          <Text style={[styles.tag, front.kind === 'raid' || front.kind === 'reading' ? styles.tagRaid : null]}>{TAG[front.kind]}</Text>
          <Text style={[styles.name, front.enraged ? styles.rage : null]} numberOfLines={1}>
            {front.enraged ? '⚠ ' : ''}
            {front.name}
          </Text>
        </View>
        <View style={styles.barRim}>
          <TrailBar
            ratio={front.hp / front.hpMax}
            color={BAR[front.kind]}
            height={16}
            label={
              front.endless != null
                ? `∞ · 누적 ${formatDamage(front.endless)}`
                : `${formatDamage(front.hp)} / ${formatDamage(front.hpMax)}`
            }
          />
        </View>
        <Text style={styles.caption} numberOfLines={1}>
          {front.caption}
        </Text>
        {backdrop ? (
          <View style={styles.raidLine}>
            <Text style={styles.raidName} numberOfLines={1}>
              {backdrop.caption}
            </Text>
            <View style={styles.flex}>
              <TrailBar ratio={backdrop.hp / backdrop.hpMax} color={C.purple} height={6} trail={false} />
            </View>
          </View>
        ) : null}
        <View style={styles.chat}>
          <BossChat lines={talk} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', left: 0, right: 0, top: 0 },
  flex: { flex: 1 },
  plate: { position: 'absolute', top: G.gap + 2, left: RAIL_SPACE, right: RAIL_SPACE, alignItems: 'stretch' },
  nameLine: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  tag: {
    ...outlined(9, '900'),
    lineHeight: 14,
    paddingHorizontal: 5,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: C.hpDark,
    borderWidth: 1.5,
    borderColor: C.stroke,
    flexShrink: 0,
  },
  tagRaid: { backgroundColor: '#8a6420', borderColor: C.gold2 },
  name: { ...titled(17), lineHeight: 22, flexShrink: 1 },
  rage: { color: '#f2b0a8' },
  barRim: { marginTop: 6, borderRadius: 9, borderWidth: 1.5, borderColor: C.gold },
  caption: { ...outlined(11, '700'), marginTop: 4, lineHeight: 14, textAlign: 'center' },
  raidLine: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  // wider than the nameplate: a line has room to stay on one row
  chat: { marginHorizontal: G.edge - RAIL_SPACE + 4 },
  raidName: { ...outlined(10, '700'), color: '#d6cbe6', maxWidth: '62%' },
});
