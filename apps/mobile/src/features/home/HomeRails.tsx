import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { TAB_ICON, collectibleImage } from '@/features/art/images';
import { C, G, outlined } from '@/features/theme/theme';

interface RailItem {
  label: string;
  image: ImageSourcePropType | undefined;
  /** white silhouette (tinted), not full-color art */
  silhouette?: boolean;
  badge?: string | null;
  on?: boolean;
  onPress: () => void;
}

function RailButton({ item }: { item: RailItem }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.label}
      onPress={item.onPress}
      style={({ pressed }) => [styles.icon, item.on ? styles.iconOn : null, pressed ? styles.pressed : null]}
    >
      {item.image ? (
        <Image
          source={item.image}
          style={[styles.image, item.silhouette ? styles.silhouette : null]}
          resizeMode="contain"
        />
      ) : null}
      {item.badge ? <Text style={styles.badge}>{item.badge}</Text> : null}
      <Text style={styles.label} numberOfLines={1}>
        {item.label}
      </Text>
    </Pressable>
  );
}

/** Symmetric icon rails on both edges of the field: shortcuts left, other screens right. */
export function HomeRails({
  raidBadge,
  detoxOn,
  onDetox,
}: {
  /** "D-6" on the raid icon, null without an exam boss */
  raidBadge: string | null;
  detoxOn: boolean;
  onDetox: () => void;
}) {
  const router = useRouter();
  const go = (href: Href) => () => router.push(href);
  const left: RailItem[] = [
    { label: '목표', image: collectibleImage('owl_scribe'), onPress: go('/goals') },
    { label: '디톡스', image: collectibleImage('lamp_wisp'), badge: detoxOn ? 'ON' : null, on: detoxOn, onPress: onDetox },
    { label: '단축어', image: collectibleImage('coffee_sprite'), onPress: go('/shortcuts') },
  ];
  const right: RailItem[] = [
    { label: '레이드', image: collectibleImage('dragon_deadline'), badge: raidBadge, onPress: go('/boss') },
    { label: '도감', image: TAB_ICON.collection, silhouette: true, onPress: go('/collection') },
    { label: '일지', image: TAB_ICON.report, silhouette: true, onPress: go('/report') },
  ];
  return (
    <>
      <View style={[styles.rail, styles.left]} pointerEvents="box-none">
        {left.map((item) => (
          <RailButton key={item.label} item={item} />
        ))}
      </View>
      <View style={[styles.rail, styles.right]} pointerEvents="box-none">
        {right.map((item) => (
          <RailButton key={item.label} item={item} />
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  rail: { position: 'absolute', top: 44, gap: 20 },
  left: { left: G.edge },
  right: { right: G.edge },
  icon: {
    width: G.cell,
    height: G.cell,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: C.gold,
    backgroundColor: C.plate2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconOn: { borderColor: C.accent, backgroundColor: '#3a4a5c' },
  pressed: { transform: [{ translateY: 1 }] },
  image: { width: 38, height: 38 },
  silhouette: { width: 28, height: 28, tintColor: C.gold2 },
  badge: {
    ...outlined(8.5, '900'),
    position: 'absolute',
    top: -7,
    alignSelf: 'center',
    lineHeight: 12,
    paddingHorizontal: 4,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: C.hpDark,
    borderWidth: 1,
    borderColor: C.stroke,
  },
  label: { ...outlined(10), position: 'absolute', top: G.cell - 1, left: -8, width: 60, lineHeight: 12, textAlign: 'center' },
});
