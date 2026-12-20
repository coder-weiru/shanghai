/** Spoken calls and lines, in the caller's language and in the voice they picked (or one to fit their figure). */
import * as Speech from 'expo-speech';
import type { VoiceChoice } from '@shanghai/protocol';
import { usePrefs } from './prefs';
import type { Figure, Lang, Line } from './worlds';

const PITCH: Record<VoiceChoice['pitch'], number> = { low: 0.8, normal: 1, high: 1.2 };

/** The speech pitch for a figure with a player's voice choice: a man's voice is lower, a woman's higher. */
export function pitchFor(figure: Figure, choice?: VoiceChoice): number {
  const kind = !choice || choice.kind === 'auto' ? (figure.voice === 'female' ? 'woman' : 'man') : choice.kind;
  return (kind === 'woman' ? 1.25 : 0.9) * PITCH[choice?.pitch ?? 'normal'];
}

export function say(line: Line, figure: Figure, lang: Lang = usePrefs.getState().lang, choice?: VoiceChoice): void {
  const { sound, rate } = usePrefs.getState();
  if (!sound) return;
  try {
    Speech.stop();
    Speech.speak(line[lang], { language: lang === 'zh' ? 'zh-CN' : 'en-US', pitch: pitchFor(figure, choice), rate });
  } catch {
    // Speech is a nice-to-have.
  }
}
