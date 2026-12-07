import { StyleSheet, Text, View } from 'react-native';
import { C, G, outlined, titled } from '@/features/theme/theme';
import { formatDamage, type Foe, type FoeKind } from './raidModel';
import { TrailBar } from './TrailBar';

const STAGE_LABEL: Readonly<Record<FoeKind, string>> = { daily: '오늘의 보스', raid: '시험 레이드', overtime: '추가 전투' };
const TAG: Readonly<Record<FoeKind, string>> = { daily: 'BOSS', raid: 'RAID', overtime: 'EXTRA' };
const BAR: Readonly<Record<FoeKind, string>> = { daily: C.hp, raid: C.purple, overtime: C.orange };
const PIPS = 4;

/** Space the side rails take on each edge; the nameplate sits between them. */
export const RAIL_SPACE = G.edge + G.cell + G.edge;

/** Top of the field: the stage capsule, then the boss nameplate with its big HP bar. */
export function ArenaHud({ front, backdrop }: { front: Foe | null; backdrop: Foe | null }) {
  if (!front) return null;
  const dealt = 1 - front.hp / Math.max(1, front.hpMax);
  return (
    <View style={styles.root} pointerEvents="none">
      <View style={styles.stage}>
        <Text style={styles.stageLabel}>{STAGE_LABEL[front.kind]}</Text>
        <View style={styles.pips}>
          {Array.from({ length: PIPS }, (_, i) => {
            const fill = Math.max(0, Math.min(1, dealt * PIPS - i));
            return (
              <View key={i} style={styles.pip}>
                <View style={[styles.pipFill, { width: `${fill * 100}%` }]} />
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.plate}>
        <View style={styles.nameLine}>
          <Text style={[styles.tag, front.kind === 'raid' ? styles.tagRaid : null]}>{TAG[front.kind]}</Text>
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
            label={`${formatDamage(front.hp)} / ${formatDamage(front.hpMax)}`}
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
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', left: 0, right: 0, top: 0 },
  flex: { flex: 1 },
  stage: {
    position: 'absolute',
    top: G.gap,
    alignSelf: 'center',
    height: 26,
    flexDirection: 'row',
    alignItems: 'center',
    gap: G.gap,
    paddingHorizontal: 12,
    borderRadius: 13,
    backgroundColor: '#000a',
    borderWidth: 1,
    borderColor: C.gold3,
  },
  stageLabel: { ...titled(12), lineHeight: 14 },
  pips: { flexDirection: 'row', gap: 3 },
  pip: {
    width: 22,
    height: 8,
    borderRadius: 3,
    backgroundColor: C.well,
    borderWidth: 1,
    borderColor: C.gold,
    overflow: 'hidden',
  },
  pipFill: { height: '100%', backgroundColor: C.xp },
  plate: { position: 'absolute', top: 44, left: RAIL_SPACE, right: RAIL_SPACE, alignItems: 'stretch' },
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
  raidName: { ...outlined(10, '700'), color: '#d6cbe6', maxWidth: '62%' },
});
