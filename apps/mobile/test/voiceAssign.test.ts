import { describe, expect, it } from 'vitest';
import { assignVoices, genderOf } from '../src/lib/voiceAssign';

// The Chinese voices an iPhone offers once they are downloaded.
const IPHONE = [
  { id: 'Tingting', name: 'Tingting', lang: 'zh-CN' },
  { id: 'Li-Mu', name: 'Li-Mu', lang: 'zh-CN' },
  { id: 'Yu-shu', name: 'Yu-shu', lang: 'zh-CN' },
  { id: 'Meijia', name: 'Meijia', lang: 'zh-TW' },
  { id: 'Sinji', name: 'Sinji', lang: 'zh-HK' },
  { id: 'Samantha', name: 'Samantha', lang: 'en-US' },
];
describe('a different device voice for each seat', () => {
  it('gives four seats four different Chinese voices', () => {
    const ids = assignVoices(IPHONE, ['m', 'f', 'f', 'f'], 'zh');
    expect(new Set(ids).size).toBe(4);
    expect(ids[0]).toBe('Li-Mu');
    expect(ids).not.toContain('Samantha');
  });
  it('keeps Cantonese for last', () => {
    expect(assignVoices(IPHONE, ['f', 'f', 'f', 'f'], 'zh')).toEqual(['Tingting', 'Yu-shu', 'Meijia', 'Sinji']);
  });
  it('reads gender from voice names', () => {
    expect(genderOf('Li-Mu')).toBe('m');
    expect(genderOf('Tingting')).toBe('f');
  });
  it('gives nothing when the phone has no voice for the language', () => {
    expect(assignVoices(IPHONE.filter((v) => v.lang.startsWith('en')), ['m'], 'zh')).toEqual([undefined]);
  });
});
