/** Spoken calls and lines, in the caller's language and in the voice they picked (or one to fit their figure). */
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';
import type { VoiceChoice } from '@shanghai/protocol';
import { usePrefs } from './prefs';
import type { Figure, Lang, Line } from './worlds';

const PITCH: Record<VoiceChoice['pitch'], number> = { low: 0.8, normal: 1, high: 1.2 };

/** The speech pitch for a figure with a player's voice choice: a man's voice is lower, a woman's higher. */
export function pitchFor(figure: Figure, choice?: VoiceChoice): number {
  const kind = !choice || choice.kind === 'auto' ? (figure.voice === 'female' ? 'woman' : 'man') : choice.kind;
  return (kind === 'woman' ? 1.25 : 0.9) * PITCH[choice?.pitch ?? 'normal'];
}

type WebVoice = { lang: string; name: string; localService?: boolean };
type WebSynth = {
  speaking: boolean;
  pending: boolean;
  paused: boolean;
  cancel(): void;
  resume(): void;
  speak(u: unknown): void;
  getVoices(): WebVoice[];
};

const webSynth = (): WebSynth | null =>
  Platform.OS === 'web' && typeof window !== 'undefined' ? ((window as unknown as { speechSynthesis?: WebSynth }).speechSynthesis ?? null) : null;

/** A device voice for the language, preferring one that is on the phone (iPhone's online voices can stay silent). */
function voiceFor(synth: WebSynth, lang: Lang): WebVoice | undefined {
  const want = lang === 'zh' ? ['zh-cn', 'zh-hans', 'zh'] : ['en-us', 'en'];
  const voices = synth.getVoices();
  for (const w of want) {
    const hits = voices.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(w));
    const local = hits.find((v) => v.localService);
    if (local ?? hits[0]) return local ?? hits[0];
  }
  return undefined;
}

/**
 * On the web this talks to the browser directly. iPhone Safari drops a line spoken right after cancel(),
 * so it only cancels when something is actually playing (Wei Ru, Dec 20: "试听 does not work").
 */
function speakWeb(synth: WebSynth, text: string, lang: Lang, pitch: number, rate: number): void {
  const U = (window as unknown as { SpeechSynthesisUtterance?: new (t: string) => Record<string, unknown> }).SpeechSynthesisUtterance;
  if (!U) return;
  const u = new U(text);
  u.lang = lang === 'zh' ? 'zh-CN' : 'en-US';
  const v = voiceFor(synth, lang);
  if (v) u.voice = v;
  u.pitch = Math.max(0.5, Math.min(2, pitch));
  u.rate = rate;
  u.volume = 1;
  if (synth.speaking || synth.pending) synth.cancel();
  if (synth.paused) synth.resume();
  synth.speak(u);
}

export function say(line: Line, figure: Figure, lang: Lang = usePrefs.getState().lang, choice?: VoiceChoice): void {
  const { sound, rate } = usePrefs.getState();
  if (!sound) return;
  try {
    const synth = webSynth();
    if (synth) return speakWeb(synth, line[lang], lang, pitchFor(figure, choice), rate);
    Speech.stop();
    Speech.speak(line[lang], { language: lang === 'zh' ? 'zh-CN' : 'en-US', pitch: pitchFor(figure, choice), rate });
  } catch {
    // Speech is a nice-to-have.
  }
}
