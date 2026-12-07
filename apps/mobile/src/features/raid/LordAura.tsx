import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { FX } from '@/features/art/images';
import { LoopView, pulseLoop, spinLoop, type LoopSpec } from '@/features/scene/LoopView';

const GOLD = '#f5c451';
const RAGE = '#ef4444';

const SPIN = spinLoop(26_000);
const HALO = pulseLoop(0.35, 0.7, 2600);
const RING = pulseLoop(0.55, 1, 2600);
const SILHOUETTE = pulseLoop(0.25, 0.65, 2600);

/** A sparkle rising from the ground and fading, staggered per spot. */
function riseLoop(delayMs: number): LoopSpec {
  return {
    frames: [
      [0, { translateY: 0, opacity: 0, scale: 0.6 }],
      [0.25, { opacity: 1, scale: 1 }],
      [1, { translateY: -70, opacity: 0, scale: 0.7 }],
    ],
    ms: 2800,
    delayMs,
  };
}

const MOTES: readonly { left: `${number}%`; bottom: `${number}%`; loop: LoopSpec }[] = [
  { left: '10%', bottom: '12%', loop: riseLoop(0) },
  { left: '78%', bottom: '18%', loop: riseLoop(900) },
  { left: '44%', bottom: '6%', loop: riseLoop(1700) },
  { left: '64%', bottom: '40%', loop: riseLoop(2300) },
];

/**
 * Regalia of the exam lord, behind the figure: a slowly turning halo of light,
 * a glowing ring on the ground and a golden outline that breathes. Red while
 * the lord rages. All loops are CSS / native-driver, nothing per frame in JS.
 */
export function LordAuraBack({
  image,
  mirror,
  enraged,
  running,
}: {
  image: ImageSourcePropType;
  mirror: boolean;
  enraged: boolean;
  running: boolean;
}) {
  const tint = enraged ? RAGE : GOLD;
  return (
    <View pointerEvents="none" style={styles.layer}>
      <LoopView loop={RING} running={running} style={styles.ringBox}>
        <View style={[styles.ring, { borderColor: tint, shadowColor: tint }]} />
      </LoopView>
      <LoopView loop={HALO} running={running} style={styles.haloBox}>
        <LoopView loop={SPIN} running={running} style={styles.fill}>
          <Image source={FX.lightBurst} style={[styles.fill, { tintColor: tint }]} resizeMode="contain" />
        </LoopView>
      </LoopView>
      <LoopView loop={SILHOUETTE} running={running} style={styles.silhouette}>
        <Image
          source={image}
          style={[styles.fill, { tintColor: tint }, mirror ? styles.mirror : null]}
          resizeMode="contain"
        />
      </LoopView>
    </View>
  );
}

/** Motes of light rising in front of the lord. */
export function LordAuraFront({ enraged, running }: { enraged: boolean; running: boolean }) {
  const tint = enraged ? RAGE : GOLD;
  return (
    <View pointerEvents="none" style={styles.layer}>
      {MOTES.map((m, i) => (
        <LoopView key={i} loop={m.loop} running={running} style={[styles.mote, { left: m.left, bottom: m.bottom }]}>
          <Image source={FX.sparkle} style={[styles.fill, { tintColor: tint }]} resizeMode="contain" />
        </LoopView>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  fill: { width: '100%', height: '100%' },
  mirror: { transform: [{ scaleX: -1 }] },
  haloBox: { position: 'absolute', left: '-30%', top: '-32%', width: '160%', height: '160%' },
  // a circle squashed flat: an ellipse on the floor under the feet
  ringBox: { position: 'absolute', left: '8%', width: '84%', bottom: '-22%', aspectRatio: 1 },
  ring: {
    width: '100%',
    height: '100%',
    borderRadius: 9999,
    transform: [{ scaleY: 0.2 }],
    borderWidth: 2.5,
    backgroundColor: 'rgba(20, 10, 0, 0.45)',
    shadowOpacity: 0.9,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 0 },
  },
  silhouette: {
    position: 'absolute',
    left: '-3%',
    top: '-3%',
    width: '106%',
    height: '106%',
  },
  mote: { position: 'absolute', width: '9%', height: '9%' },
});
