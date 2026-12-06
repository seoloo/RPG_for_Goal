import { Platform, type TextStyle, type ViewStyle } from 'react-native';

/**
 * Bronze theme (style-mockup-v4, theme 1): muted gold frames on dark wood,
 * low-saturation buttons. Every home block shares the same 12px edge.
 */
export const C = {
  bg: '#17130f',
  text: '#f3ead9',
  stroke: '#1c140d',
  well: '#0f0c09',
  mute: '#bfae94',
  gold: '#a8875a',
  gold2: '#c9a874',
  gold3: '#6e5a3f',
  line: '#4d3f2f',
  plate1: '#3a3026',
  plate2: '#28211a',
  panel: '#1d1813',
  head: '#221c16',
  tab: '#c9a874',
  hp: '#c9575b',
  hpDark: '#8e2f35',
  xp: '#d8b878',
  green: '#9cb87a',
  greenDark: '#5d7d45',
  greenBtn: '#7b955c',
  yellowBtn: '#c4a26b',
  blue: '#7f9bb3',
  blueBtn: '#5f7b93',
  purple: '#8b7aa8',
  purpleDark: '#4e4268',
  orange: '#c08a5c',
  orangeDark: '#7c4a2a',
  accent: '#e2c27e',
  dot: '#c9474b',
} as const;

/** Layout grid: outer gutter, gap between blocks, icon / skill cell. */
export const G = { edge: 12, gap: 8, cell: 48 } as const;

const WEB = Platform.OS === 'web';
// Loaded by public/index.html; native keeps the system font.
export const F = {
  title: WEB ? 'Hahmlet, "Noto Serif KR", serif' : undefined,
  body: WEB ? 'Pretendard, -apple-system, BlinkMacSystemFont, sans-serif' : undefined,
} as const;

/** Light text with a dark rim, readable over the scene art. */
export function outlined(size: number, weight: TextStyle['fontWeight'] = '800'): TextStyle {
  return {
    color: C.text,
    fontFamily: F.body,
    fontSize: size,
    fontWeight: weight,
    textShadowColor: C.stroke,
    textShadowRadius: size >= 16 ? 3 : 2,
    textShadowOffset: { width: 0, height: 1 },
  };
}

/** Same, in the serif title face. */
export function titled(size: number): TextStyle {
  return { ...outlined(size, '800'), fontFamily: F.title };
}

/** Gold-rimmed wooden plate (quest box, rail icons, rows). */
export const frame: ViewStyle = {
  backgroundColor: C.plate2,
  borderWidth: 2,
  borderColor: C.gold,
  borderRadius: 10,
};
