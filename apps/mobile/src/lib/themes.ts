/**
 * Themes laid over any world (SPEC "Worlds and themes"): overlays only, never the rules.
 * Auto picks one by date: Christmas Dec 1 to Jan 6, Chinese New Year from 小年 (腊月廿三) to 元宵 (正月十五),
 * Mid-Autumn the week around 八月十五. The two lunar festivals come from a table (computed with a lunar calendar).
 */
import type { ThemeChoice } from '@shanghai/protocol';
import type { Line } from './worlds';

export type ThemeId = Exclude<ThemeChoice, 'auto'>;

export type Theme = {
  id: ThemeId;
  name: Line;
  emoji: string;
  /** Decorations along the top of the table, or '' for none. */
  decor: string;
  /** A small badge worn by every figure (the "hat"). */
  hat: string;
  /** Emoji that rain down on a win. */
  winBurst: string[];
  /** Shown on the result screen. */
  resultDecor: string;
  /** Speech bubble edge colour, or null. */
  bubbleEdge: string | null;
  /** Nudges the theme adds to the world's own. */
  nudges: Line[];
};

const l = (en: string, zh: string): Line => ({ en, zh });

export const THEMES: Record<ThemeId, Theme> = {
  everyday: { id: 'everyday', name: l('Everyday', '日常'), emoji: '🌿', decor: '', hat: '', winBurst: [], resultDecor: '', bubbleEdge: null, nudges: [] },
  christmas: {
    id: 'christmas',
    name: l('Christmas', '圣诞'),
    emoji: '🎄',
    decor: '❄️ 🎄 ⭐ 🎁 ❄️ 🔔 🎄 ❄️',
    hat: '🎅',
    winBurst: ['❄️', '🎁', '⭐', '❄️', '🎄'],
    resultDecor: '🎄 🎁 🎄',
    bubbleEdge: '#c62828',
    nudges: [
      l('{name}, Santa has delivered every present already!', '{name}，圣诞老人礼物都送完了！'),
      l('{name}, the snowman is melting while you think!', '{name}，雪人都等化了！'),
    ],
  },
  chinesenewyear: {
    id: 'chinesenewyear',
    name: l('Chinese New Year', '春节'),
    emoji: '🧧',
    decor: '🏮 🧧 福 🏮 🧨 福 🧧 🏮',
    hat: '🧧',
    winBurst: ['🧨', '🧧', '🎆', '🧨', '🏮'],
    resultDecor: '🧧 🧧 🧧',
    bubbleEdge: '#d4a017',
    nudges: [
      l('{name}, the dumplings are getting cold!', '{name}，饺子都要凉了！'),
      l('{name}, hurry up, red envelopes are waiting!', '{name}，快点，红包等着呢！'),
    ],
  },
  midautumn: {
    id: 'midautumn',
    name: l('Mid-Autumn', '中秋'),
    emoji: '🥮',
    decor: '🌕 🏮 🥮 🐇 🏮 🥮 🌕',
    hat: '🥮',
    winBurst: ['🌕', '🥮', '🏮', '🐇'],
    resultDecor: '🌕 🥮 🌕',
    bubbleEdge: '#e0a030',
    nudges: [
      l('{name}, the moon is full and you still haven’t played!', '{name}，月亮都圆了，你还没出牌！'),
      l('{name}, the Jade Rabbit has made a hundred mooncakes!', '{name}，玉兔都做了一百个月饼了！'),
    ],
  },
};

export const THEME_LIST: Theme[] = [THEMES.everyday, THEMES.christmas, THEMES.chinesenewyear, THEMES.midautumn];

/** [小年, 元宵, 中秋] per year as YYYYMMDD, from a lunar calendar. 小年 is the 腊月廿三 before that year's New Year. */
const LUNAR: Record<number, [number, number, number]> = {
  2025: [20250122, 20250212, 20251006], 2026: [20260210, 20260303, 20260925], 2027: [20270130, 20270220, 20270915],
  2028: [20280119, 20280209, 20281003], 2029: [20290206, 20290227, 20290922], 2030: [20300126, 20300217, 20300912],
  2031: [20310116, 20310206, 20311001], 2032: [20320204, 20320225, 20320919], 2033: [20330123, 20330214, 20330908],
  2034: [20340211, 20340305, 20340927], 2035: [20350131, 20350222, 20350916], 2036: [20360120, 20360211, 20361004],
  2037: [20370207, 20370301, 20370924], 2038: [20380127, 20380218, 20380913], 2039: [20390117, 20390207, 20391002],
  2040: [20400205, 20400226, 20400920], 2041: [20410125, 20410215, 20410910], 2042: [20420114, 20420205, 20420928],
  2043: [20430202, 20430224, 20430917], 2044: [20440122, 20440213, 20441005], 2045: [20450209, 20450303, 20450925],
};

const ymd = (d: Date) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
const shift = (n: number, days: number) => {
  const d = new Date(Math.floor(n / 10000), Math.floor(n / 100) % 100 - 1, n % 100 + days);
  return ymd(d);
};

/** The theme Auto shows on a date (local time). If two seasons overlap, the later one in the year wins. */
export function autoTheme(date: Date): ThemeId {
  const today = ymd(date);
  const md = today % 10000;
  let theme: ThemeId = 'everyday';
  if (md <= 106) theme = 'christmas';
  const row = LUNAR[date.getFullYear()];
  if (row) {
    const [little, lantern, moon] = row;
    if (today >= little && today <= lantern) theme = 'chinesenewyear';
    if (today >= shift(moon, -3) && today <= shift(moon, 3)) theme = 'midautumn';
  }
  if (md >= 1201) theme = 'christmas';
  return theme;
}

export const resolveTheme = (choice: ThemeChoice | undefined, now: Date = new Date()): Theme =>
  THEMES[!choice || choice === 'auto' ? autoTheme(now) : choice];
