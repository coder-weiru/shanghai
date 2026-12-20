import { describe, expect, it } from 'vitest';
import { pitchFor, styleFor, STYLE } from '../src/lib/voiceStyle';
import { WORLDS } from '../src/lib/worlds';

const fig = (en: string, zh: string, emoji = '🙂', voice: 'male' | 'female' = 'male') => ({ name: { en, zh }, emoji, voice });
describe('voice styles (more kinds of voices)', () => {
  it('gives elders a slow low voice and children a bright one', () => {
    expect(styleFor(fig('Grandma', '奶奶', '👵', 'female'))).toBe('elder');
    expect(styleFor(fig('Big Head', '大头', '🍉'))).toBe('lively');
  });
  it('lets the player pick a style that overrides Auto', () => {
    expect(styleFor(fig('Grandma', '奶奶', '👵'), { kind: 'auto', pitch: 'normal', style: 'showy' })).toBe('showy');
  });
  it('gives the figures of a world several different styles', () => {
    for (const w of WORLDS) expect(new Set(w.figures.map((f) => styleFor(f))).size).toBeGreaterThanOrEqual(3);
  });
  it('makes an old-timer lower than a lively kid', () => {
    expect(STYLE.elder.pitch).toBeLessThan(STYLE.lively.pitch);
    expect(pitchFor(fig('Grandpa', '爷爷', '👴'))).toBeLessThan(pitchFor(fig('Kid', '小孩', '🧒')));
  });
});
