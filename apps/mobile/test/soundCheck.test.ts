import { describe, expect, it } from 'vitest';
import { healthOf } from '../src/lib/soundCheck';

const base = { web: true, hasSynth: true, activated: true, refused: false, voices: ['zh-CN', 'en-US'], lang: 'zh' as const };
describe('speech health (⚠️ on 🔊)', () => {
  it('is fine when the browser can speak the language', () => expect(healthOf(base)).toBe('ok'));
  it('needs a tap before the page was touched or after a refusal', () => {
    expect(healthOf({ ...base, activated: false })).toBe('needsTap');
    expect(healthOf({ ...base, refused: true })).toBe('needsTap');
  });
  it('warns with no voice for the language', () => expect(healthOf({ ...base, voices: ['en-US'] })).toBe('noVoice'));
  it('warns when the browser cannot speak at all', () => expect(healthOf({ ...base, hasSynth: false })).toBe('unsupported'));
  it('never warns in the native app', () => expect(healthOf({ ...base, web: false, hasSynth: false })).toBe('ok'));
});
