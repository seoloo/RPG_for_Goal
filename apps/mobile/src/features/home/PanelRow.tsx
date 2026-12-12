import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { TrailBar } from '@/features/raid/TrailBar';
import { C, F, G, outlined } from '@/features/theme/theme';

export type IconTone = 'purple' | 'orange' | 'blue';

const ICON_BG: Readonly<Record<IconTone, string>> = { purple: C.purpleDark, orange: C.orangeDark, blue: '#3e566b' };

/**
 * One row of the home panel on the shared grid: 48px icon | title, bar and
 * note | 84px button. Every row has the same columns so they line up.
 */
export function PanelRow({
  icon,
  tone,
  title,
  side,
  ratio,
  barColor,
  note,
  button,
  selected,
  onPress,
}: {
  icon: ImageSourcePropType | undefined;
  tone: IconTone;
  title: string;
  /** small text right of the title ("37 / 120분") */
  side?: string;
  ratio: number;
  barColor: string;
  note: string;
  button: ReactNode;
  selected?: boolean;
  /** tapping the row (not the button) */
  onPress?: () => void;
}) {
  const content = (
    <>
      <View style={[styles.icon, { backgroundColor: ICON_BG[tone] }]}>
        {icon ? <Image source={icon} style={styles.image} resizeMode="contain" /> : null}
      </View>
      <View style={styles.mid}>
        <View style={styles.titleLine}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {side ? <Text style={styles.side}>{side}</Text> : null}
        </View>
        <TrailBar ratio={ratio} color={barColor} height={8} trail={false} />
        <Text style={styles.note} numberOfLines={1}>
          {note}
        </Text>
      </View>
    </>
  );
  return (
    <View style={[styles.row, selected ? styles.selected : null]}>
      {onPress ? (
        <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: !!selected }} style={styles.main}>
          {content}
        </Pressable>
      ) : <View style={styles.main}>{content}</View>}
      <View style={styles.button}>{button}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    height: 62,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 7,
    borderRadius: 10,
    backgroundColor: C.plate2,
    borderWidth: 1.5,
    borderColor: C.line,
  },
  selected: { borderColor: C.gold2, backgroundColor: C.plate1 },
  main: { flex: 1, minWidth: 0, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: {
    width: G.cell,
    height: G.cell,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: C.stroke,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: { width: 42, height: 42 },
  mid: { flex: 1, minWidth: 0, gap: 4 },
  titleLine: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 },
  title: { ...outlined(12.5), flexShrink: 1, lineHeight: 15 },
  side: { color: C.mute, fontFamily: F.body, fontSize: 10, fontWeight: '700' },
  note: { color: C.mute, fontFamily: F.body, fontSize: 10, fontWeight: '700', lineHeight: 12 },
  button: { width: 84 },
});
