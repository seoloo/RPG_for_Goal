import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

const GAP = 8;
const MIN_TILE = 100;

/**
 * Square-ish tiles in as many columns as fit (at least 3), sized in pixels from
 * the measured width so a phone shows compact tiles, not long strips.
 */
export function TileGrid<T>({
  items,
  render,
}: {
  items: readonly T[];
  render: (item: T, width: number) => ReactNode;
}) {
  const [width, setWidth] = useState(0);
  const columns = Math.max(3, Math.floor((width + GAP) / (MIN_TILE + GAP)));
  const tile = width > 0 ? Math.floor((width - GAP * (columns - 1)) / columns) : 0;
  return (
    <View style={styles.grid} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {tile > 0 ? items.map((item) => render(item, tile)) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
});
