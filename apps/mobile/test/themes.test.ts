import { describe, expect, it } from 'vitest';
import { autoTheme, resolveTheme, THEME_LIST } from '../src/lib/themes';

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day, 12);

describe('autoTheme', () => {
  it('shows Christmas from Dec 1 to Jan 6', () => {
    expect(autoTheme(d(2026, 11, 30))).toBe('everyday');
    expect(autoTheme(d(2026, 12, 1))).toBe('christmas');
    expect(autoTheme(d(2026, 12, 25))).toBe('christmas');
    expect(autoTheme(d(2027, 1, 6))).toBe('christmas');
    expect(autoTheme(d(2027, 1, 7))).toBe('everyday');
  });

  it('shows Chinese New Year from 小年 to 元宵 (2026: New Year on Feb 17)', () => {
    expect(autoTheme(d(2026, 2, 9))).toBe('everyday');
    expect(autoTheme(d(2026, 2, 10))).toBe('chinesenewyear');
    expect(autoTheme(d(2026, 2, 17))).toBe('chinesenewyear');
    expect(autoTheme(d(2026, 3, 3))).toBe('chinesenewyear');
    expect(autoTheme(d(2026, 3, 4))).toBe('everyday');
  });

  it('shows Mid-Autumn for the week around 八月十五 (2026: Sep 25)', () => {
    expect(autoTheme(d(2026, 9, 21))).toBe('everyday');
    expect(autoTheme(d(2026, 9, 22))).toBe('midautumn');
    expect(autoTheme(d(2026, 9, 28))).toBe('midautumn');
    expect(autoTheme(d(2026, 9, 29))).toBe('everyday');
  });

  it('crosses month ends correctly (2033: Mid-Autumn on Sep 8)', () => {
    expect(autoTheme(d(2033, 9, 5))).toBe('midautumn');
    expect(autoTheme(d(2033, 9, 4))).toBe('everyday');
  });

  it('honours a chosen theme over Auto', () => {
    expect(resolveTheme('midautumn', d(2026, 12, 25)).id).toBe('midautumn');
    expect(resolveTheme('auto', d(2026, 12, 25)).id).toBe('christmas');
  });

  it('gives every festive theme decorations and nudges in both languages', () => {
    for (const t of THEME_LIST.filter((x) => x.id !== 'everyday')) {
      expect(t.decor, t.id).not.toBe('');
      expect(t.winBurst.length, t.id).toBeGreaterThan(0);
      for (const n of t.nudges) expect(n.en.includes('{name}') && n.zh.includes('{name}'), n.en).toBe(true);
    }
  });
});
