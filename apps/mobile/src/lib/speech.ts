/** Spoken calls and lines, in the caller's language and voice where the phone has one. */
import * as Speech from 'expo-speech';
import { usePrefs } from './prefs';
import type { Figure, Lang, Line } from './worlds';

export function say(line: Line, figure: Figure, lang: Lang = usePrefs.getState().lang): void {
  const { sound, rate } = usePrefs.getState();
  if (!sound) return;
  try {
    Speech.stop();
    Speech.speak(line[lang], { language: lang === 'zh' ? 'zh-CN' : 'en-US', pitch: figure.voice === 'female' ? 1.25 : 0.9, rate });
  } catch {
    // Speech is a nice-to-have.
  }
}
