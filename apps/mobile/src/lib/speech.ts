/** Spoken calls and lines, in the caller's language and in the voice they picked (or one to fit their figure). */
import { markRefused, markStarted } from './soundCheck';
import { pitchFor, seedOf, STYLE, styleFor } from './voiceStyle';
export { pitchFor, styleFor } from './voiceStyle';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';
import type { VoiceChoice } from '@shanghai/protocol';
import { usePrefs } from './prefs';
import type { Figure, Lang, Line } from './worlds';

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

const FEMALE_NAMES = /ting|mei|sin|yu-?shu|xiaoxiao|samantha|karen|moira|tessa|victoria|allison|ava|susan|zoe|female|woman/i;
const MALE_NAMES = /li-?mu|yun|kang|daniel|alex|fred|tom|aaron|arthur|gordon|rishi|male|man\b/i;

/**
 * A device voice for the figure, spread over every voice the phone has for the language (zh-CN and zh-TW for
 * Chinese), so the table doesn't all sound alike. Voices on the phone come first (iPhone's online ones can stay
 * silent), and a man's or woman's voice is preferred when the phone's voice names say which is which.
 */
function voiceFor(synth: WebSynth, lang: Lang, figure?: Figure, woman?: boolean): WebVoice | undefined {
  const want = lang === 'zh' ? ['zh-cn', 'zh-hans', 'zh-tw', 'zh-hant'] : ['en-'];
  const all = synth.getVoices().filter((v) => want.some((w) => v.lang.toLowerCase().replace('_', '-').startsWith(w)) || (lang === 'zh' && /^zh$/i.test(v.lang)));
  if (all.length === 0) return undefined;
  const local = all.filter((v) => v.localService);
  let pool = local.length > 0 ? local : all;
  if (woman !== undefined) {
    const gendered = pool.filter((v) => (woman ? FEMALE_NAMES : MALE_NAMES).test(v.name));
    if (gendered.length > 0) pool = gendered;
  }
  return pool[figure ? seedOf(figure) % pool.length : 0];
}

/**
 * On the web this talks to the browser directly. iPhone Safari drops a line spoken right after cancel(),
 * so it only cancels when something is actually playing (Wei Ru, Dec 20: "试听 does not work").
 */
function speakWeb(synth: WebSynth, text: string, lang: Lang, pitch: number, rate: number, v: WebVoice | undefined, report?: Report): void {
  const U = (window as unknown as { SpeechSynthesisUtterance?: new (t: string) => Record<string, unknown> }).SpeechSynthesisUtterance;
  if (!U) return report?.('unsupported');
  const u = new U(text);
  u.lang = lang === 'zh' ? 'zh-CN' : 'en-US';
  if (v) u.voice = v;
  u.pitch = Math.max(0.5, Math.min(2, pitch));
  u.rate = rate;
  u.volume = 1;
  let started = false;
  u.onstart = () => {
    started = true;
    markStarted();
    report?.('playing');
  };
  u.onend = () => report?.('done');
  u.onerror = (e: { error?: string }) => {
    markRefused();
    report?.(`error:${e?.error ?? 'unknown'}`);
  };
  if (report) setTimeout(() => !started && report(synth.getVoices().length === 0 ? 'novoices' : 'silent'), 2500);
  if (synth.speaking || synth.pending) synth.cancel();
  if (synth.paused) synth.resume();
  synth.speak(u);
}

/** What happened to a line, for the voice menu's 试听: playing, done, an error, or nothing started. */
export type Report = (status: string) => void;

/**
 * iPhone Safari only lets a page speak once speech has started inside a tap. The first tap anywhere speaks a
 * silent line, so calls made later (on a timer or from the server) are allowed too.
 */
let unlocked = false;
export function unlockSpeech(): void {
  const synth = webSynth();
  if (unlocked || !synth || typeof document === 'undefined') return;
  const go = () => {
    if (unlocked) return;
    unlocked = true;
    try {
      const U = (window as unknown as { SpeechSynthesisUtterance: new (t: string) => Record<string, unknown> }).SpeechSynthesisUtterance;
      const u = new U(' ');
      u.volume = 0;
      synth.speak(u);
    } catch {
      // Nothing to unlock.
    }
    document.removeEventListener('touchend', go, true);
    document.removeEventListener('click', go, true);
  };
  document.addEventListener('touchend', go, true);
  document.addEventListener('click', go, true);
}

export function say(line: Line, figure: Figure, lang: Lang = usePrefs.getState().lang, choice?: VoiceChoice, report?: Report): void {
  const { sound, rate } = usePrefs.getState();
  if (!sound) return report?.('muted');
  try {
    const synth = webSynth();
    const r = rate * STYLE[styleFor(figure, choice)].rate;
    const woman = !choice || choice.kind === 'auto' ? figure.voice === 'female' : choice.kind === 'woman';
    if (synth) return speakWeb(synth, line[lang], lang, pitchFor(figure, choice), r, voiceFor(synth, lang, figure, woman), report);
    if (Platform.OS === 'web') return report?.('unsupported');
    Speech.stop();
    Speech.speak(line[lang], { language: lang === 'zh' ? 'zh-CN' : 'en-US', pitch: pitchFor(figure, choice), rate: r });
  } catch {
    // Speech is a nice-to-have.
  }
}
