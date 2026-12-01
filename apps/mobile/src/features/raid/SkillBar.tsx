import { Animated, Image, StyleSheet, Text, View } from 'react-native';
import { usePulse } from '@/features/scene/motion';
import { SKILLS, type SkillId } from './skills';

/** Auto-cast skill slots with a cooldown curtain; locked ones show the unlock level. */
export function SkillBar({
  level,
  cooldowns,
  auto,
  running,
}: {
  level: number;
  cooldowns: Map<SkillId, Animated.Value>;
  /** a fight is on, so skills are cycling */
  auto: boolean;
  running: boolean;
}) {
  const glow = usePulse(1400, running && auto);
  return (
    <View style={styles.row}>
      {SKILLS.map((s) => {
        const locked = level < s.level;
        const cd = cooldowns.get(s.id);
        return (
          <View key={s.id} style={styles.slot}>
            <View style={[styles.button, { borderColor: locked ? '#4b5563' : s.color }]}>
              <Image
                source={s.icon}
                style={[styles.icon, { tintColor: locked ? '#6b7280' : s.color }]}
                resizeMode="contain"
              />
              {cd && !locked ? (
                <Animated.View
                  style={[styles.curtain, { height: cd.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}
                />
              ) : null}
              {locked ? (
                <View style={styles.lock}>
                  <Text style={styles.lockText}>Lv.{s.level}</Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.name, locked ? styles.nameLocked : null]} numberOfLines={1}>
              {s.name}
            </Text>
          </View>
        );
      })}
      <Animated.View style={[styles.auto, auto ? styles.autoOn : null, auto ? { opacity: Animated.add(0.6, Animated.multiply(glow, 0.4)) } : null]}>
        <Text style={[styles.autoText, auto ? styles.autoTextOn : null]}>AUTO</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: 8 },
  slot: { alignItems: 'center', width: 62, gap: 3 },
  button: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
    backgroundColor: '#1b1530e6',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  icon: { width: 32, height: 32 },
  curtain: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: '#000a' },
  lock: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#000b', alignItems: 'center', justifyContent: 'center' },
  lockText: { color: '#d1d5db', fontSize: 11, fontWeight: '800' },
  name: { color: '#fff', fontSize: 10, fontWeight: '800', textShadowColor: '#000', textShadowRadius: 3 },
  nameLocked: { color: '#9ca3af' },
  auto: {
    marginTop: 12,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#4b5563',
    backgroundColor: '#1b1530e6',
  },
  autoOn: { borderColor: '#4ade80' },
  autoText: { color: '#9ca3af', fontSize: 11, fontWeight: '900' },
  autoTextOn: { color: '#4ade80' },
});
