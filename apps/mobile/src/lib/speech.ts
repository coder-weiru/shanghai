/** Spoken calls and lines, in the caller's language and in the voice they picked (or one to fit their figure). */
import { markRefused, markStarted } from './soundCheck';
import { pitchFor, STYLE, styleFor } from './voiceStyle';
import { assignVoices, genderOf, type DeviceVoice, type Gender } from './voiceAssign';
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
  addEventListener?(t: string, f: () => void): void;
};

const webSynth = (): WebSynth | null =>
  Platform.OS === 'web' && typeof window !== 'undefined' ? ((window as unknown as { speechSynthesis?: WebSynth }).speechSynthesis ?? null) : null;

/**
 * iPhone hands a web page its voice list late: getVoices() is often empty at first and fills in after a
 * 'voiceschanged' event. Every line then fell back to the default woman's voice (Wei Ru, Dec 20: four players,
 * one woman's voice). Keep the last full list, and keep asking until it arrives.
 */
let cachedVoices: WebVoice[] = [];
function voicesNow(synth: WebSynth): WebVoice[] {
  const v = synth.getVoices();
  if (v.length > 0) cachedVoices = v;
  return cachedVoices;
}
let watching = false;
function watchVoices(): void {
  const synth = webSynth();
  if (watching || !synth) return;
  watching = true;
  voicesNow(synth);
  synth.addEventListener?.('voiceschanged', () => voicesNow(synth));
  let tries = 0;
  const poll = setInterval(() => {
    tries += 1;
    if (voicesNow(synth).length > 0 || tries > 40) clearInterval(poll);
  }, 250);
}

/** The voice the last line used, and the phone's voices for a language, for the voice menu. */
let lastVoice: string | null = null;
export const lastVoiceUsed = (): string | null => lastVoice;
export function phoneVoices(lang: Lang): string[] {
  const synth = webSynth();
  if (!synth) return [];
  const want = lang === 'zh' ? /^(zh|cmn|yue)/i : /^en/i;
  return voicesNow(synth).filter((v) => want.test(v.lang)).map((v) => `${v.name} (${v.lang})`);
}

/** The table's seat genders, set by the game screen, so each seat gets its own device voice. */
let seatGenders: (Gender | null)[] = [null, null, null, null];
export function setSeatGenders(g: (Gender | null)[]): void {
  seatGenders = g;
}

/**
 * The device voice for a seat: every seat at the table gets a different voice where the phone has enough,
 * matched to a man's or woman's voice (as 80 Points does). Without a seat, the first voice for the language.
 */
function voiceFor(synth: WebSynth, lang: Lang, seat?: number, woman?: boolean): WebVoice | undefined {
  const voices = voicesNow(synth);
  const list: DeviceVoice[] = voices.map((v) => ({ id: v.name, name: v.name, lang: v.lang }));
  const genders = [...seatGenders];
  const at = seat ?? 0;
  if (woman !== undefined) genders[at] = woman ? 'f' : 'm';
  const id = assignVoices(list, genders, lang)[at];
  return voices.find((v) => v.name === id);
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
  if (v) {
    u.voice = v;
    // Safari can fall back to its default voice when the line's language doesn't match the voice's own.
    u.lang = v.lang;
  }
  lastVoice = v ? `${v.name} (${v.lang})` : null;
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
  if (report) setTimeout(() => !started && report(voicesNow(synth).length === 0 ? 'novoices' : 'silent'), 2500);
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
  watchVoices();
  if (unlocked || !synth || typeof document === 'undefined') return;
  const go = () => {
    if (unlocked) return;
    unlocked = true;
    watchVoices();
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

export function say(line: Line, figure: Figure, lang: Lang = usePrefs.getState().lang, choice?: VoiceChoice, report?: Report, seat?: number): void {
  const { sound, rate } = usePrefs.getState();
  if (!sound) return report?.('muted');
  try {
    const synth = webSynth();
    const r = rate * STYLE[styleFor(figure, choice)].rate;
    const woman = !choice || choice.kind === 'auto' ? figure.voice === 'female' : choice.kind === 'woman';
    if (synth) {
      watchVoices();
      const v = voiceFor(synth, lang, seat, woman);
      // A man with no man's voice on the phone: speak lower, so he still sounds like a man.
      const deeper = !woman && (!v || genderOf(v.name) !== 'm') ? 0.78 : 1;
      return speakWeb(synth, line[lang], lang, pitchFor(figure, choice) * deeper, r, v, report);
    }
    if (Platform.OS === 'web') return report?.('unsupported');
    Speech.stop();
    Speech.speak(line[lang], { language: lang === 'zh' ? 'zh-CN' : 'en-US', pitch: pitchFor(figure, choice), rate: r });
  } catch {
    // Speech is a nice-to-have.
  }
}
