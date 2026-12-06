import { Image, StyleSheet, Text, View } from 'react-native';
import { LoopView, pulseLoop, type LoopSpec } from '@/features/scene/LoopView';
import { C, G, outlined } from '@/features/theme/theme';
import { SKILLS, type SkillId } from './skills';

const SLOT = G.cell;
const GLOW = pulseLoop(0.6, 1, 1400);

/** The dark curtain slides up out of the slot over one cooldown. */
function curtainLoop(ms: number): LoopSpec {
  return { frames: [[0, { translateY: 0 }], [1, { translateY: -SLOT }]], ms, iterations: 1, linear: true };
}

/** Auto-cast skill slots with a cooldown curtain; locked ones show the unlock level. */
export function SkillBar({
  level,
  cooldowns,
  auto,
  running,
}: {
  level: number;
  /** cooldown cycle per skill; a new number restarts its curtain */
  cooldowns: Partial<Record<SkillId, number>>;
  /** a fight is on, so skills are cycling */
  auto: boolean;
  running: boolean;
}) {
  return (
    <View style={styles.row}>
      {SKILLS.map((s) => {
        const locked = level < s.level;
        const cycle = cooldowns[s.id];
        return (
          <View key={s.id} style={styles.slot} accessibilityLabel={locked ? `${s.name} (Lv.${s.level})` : s.name}>
            <View style={[styles.button, locked ? styles.buttonLocked : null]}>
              <Image
                source={s.icon}
                style={[styles.icon, { tintColor: locked ? '#6b5e4e' : s.color }]}
                resizeMode="contain"
              />
              {cycle && !locked ? (
                <LoopView key={cycle} loop={curtainLoop(s.cooldownMs)} running={running} style={styles.curtain} />
              ) : null}
              {locked ? (
                <View style={styles.lock}>
                  <Text style={styles.lockText}>Lv.{s.level}</Text>
                </View>
              ) : null}
            </View>
          </View>
        );
      })}
      {auto ? (
        <LoopView loop={GLOW} running={running} style={[styles.auto, styles.autoOn]}>
          <Text style={[styles.autoText, styles.autoTextOn]}>AUTO</Text>
        </LoopView>
      ) : (
        <View style={styles.auto}>
          <Text style={styles.autoText}>AUTO</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  slot: { width: SLOT, height: SLOT },
  button: {
    width: SLOT,
    height: SLOT,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: C.gold2,
    backgroundColor: C.purpleDark,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  buttonLocked: { backgroundColor: '#241d16', borderColor: C.line },
  icon: { width: 30, height: 30 },
  curtain: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#000a' },
  lock: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#0008', alignItems: 'center', justifyContent: 'center' },
  lockText: { ...outlined(11), color: C.mute },
  auto: {
    width: SLOT,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: C.stroke,
    backgroundColor: C.plate2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  autoOn: { backgroundColor: C.greenBtn },
  autoText: { ...outlined(10.5, '900'), color: C.mute },
  autoTextOn: { color: C.text },
});
