import { Image, StyleSheet, Text, View } from 'react-native';
import { LoopView, type LoopSpec } from '@/features/scene/LoopView';
import { C, outlined } from '@/features/theme/theme';
import type { Skill } from './skills';

const SLOT = 28;

/** The dark curtain slides up out of the slot over one cooldown. */
function curtainLoop(ms: number): LoopSpec {
  return { frames: [[0, { translateY: 0 }], [1, { translateY: -SLOT }]], ms, iterations: 1, linear: true };
}

/** Small auto-cast skill slots with a cooldown curtain; locked ones show the unlock level. */
export function SkillBar({
  skills,
  level,
  cooldowns,
  running,
}: {
  skills: readonly Skill[];
  level: number;
  /** cooldown cycle per slot; a new number restarts its curtain */
  cooldowns: Partial<Record<number, number>>;
  running: boolean;
}) {
  return (
    <View style={styles.row} pointerEvents="none">
      {skills.map((s) => {
        const locked = level < s.level;
        const cycle = cooldowns[s.slot];
        return (
          <View
            key={s.slot}
            style={[styles.slot, locked ? styles.slotLocked : { borderColor: s.color }]}
            accessibilityLabel={locked ? `${s.name} (Lv.${s.level})` : s.name}
          >
            <Image source={s.icon} style={[styles.icon, { tintColor: locked ? '#6b5e4e' : s.color }]} resizeMode="contain" />
            {cycle && !locked ? (
              <LoopView key={cycle} loop={curtainLoop(s.cooldownMs)} running={running} style={styles.curtain} />
            ) : null}
            {locked ? (
              <View style={styles.lock}>
                <Text style={styles.lockText}>Lv.{s.level}</Text>
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 4 },
  slot: {
    width: SLOT,
    height: SLOT,
    borderRadius: 7,
    borderWidth: 1.5,
    backgroundColor: '#1d1628cc',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  slotLocked: { backgroundColor: '#241d16cc', borderColor: C.line },
  icon: { width: 18, height: 18 },
  curtain: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#000a' },
  lock: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#0008', alignItems: 'center', justifyContent: 'center' },
  lockText: { ...outlined(8), color: C.mute },
});
