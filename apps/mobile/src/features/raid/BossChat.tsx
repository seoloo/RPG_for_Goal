import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { C, F } from '@/features/theme/theme';

const MAX_FONT = 13;
const MIN_FONT = 10;
const PAD_X = 10;

/**
 * Rough width of a line in em: Hangul and other wide glyphs take a full em,
 * Latin letters, digits and punctuation about half, spaces a third.
 */
function widthEm(text: string): number {
  let em = 0;
  for (const ch of text) em += ch === ' ' ? 0.33 : ch.charCodeAt(0) < 0x2e80 ? 0.55 : 1;
  return em;
}

/** Largest font size (MIN_FONT..MAX_FONT) at which the line fits on one row. */
function fitFont(text: string, width: number): number {
  if (width <= 0) return MAX_FONT;
  return Math.max(MIN_FONT, Math.min(MAX_FONT, Math.floor(width / widthEm(text))));
}

/**
 * The boss's lines as a small chat log under the nameplate, so nothing covers
 * the boss: the line before is faded, the latest is solid. Each line stays on
 * one row; a long one gets a smaller font instead of a break.
 */
export function BossChat({ lines }: { lines: readonly string[] }) {
  const [width, setWidth] = useState(0);
  if (lines.length === 0) return null;
  const inner = width - PAD_X * 2;
  return (
    <View style={styles.box} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {lines.map((line, i) => {
        const latest = i === lines.length - 1;
        const size = fitFont(line, inner);
        return (
          <Text
            key={`${i}-${line}`}
            style={[styles.line, latest ? styles.latest : styles.older, { fontSize: size, lineHeight: size + 5 }]}
            numberOfLines={1}
          >
            {line}
          </Text>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginTop: 6,
    paddingHorizontal: PAD_X,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: '#0d0906b3',
    borderWidth: 1,
    borderColor: C.gold3,
    gap: 1,
  },
  line: { fontFamily: F.body, fontWeight: '800', textAlign: 'center' },
  older: { color: '#f3ead9', opacity: 0.45 },
  latest: { color: '#fff7e0' },
});
