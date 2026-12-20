/**
 * Why the table may be silent, as far as the app can tell (ported from 80 Points). Browsers speak only after
 * the page has been tapped, may refuse speech, and need a voice for the language. The iPhone's silent switch
 * can't be seen from a web page, so the voice menu gives a tip for it instead.
 */
export type SpeechHealth = 'ok' | 'needsTap' | 'noVoice' | 'unsupported';

let refused = false;
let started = false;
/** Speech failed (often "not-allowed" before the first tap). Ignored once any line has played. */
export const markRefused = (): void => {
  if (!started) refused = true;
};
/** A line really started playing, so the browser allows speech. */
export const markStarted = (): void => {
  started = true;
  refused = false;
};
export const clearRefused = (): void => {
  refused = false;
};

type Synth = { getVoices(): { lang: string }[] };
type Nav = { userActivation?: { hasBeenActive: boolean }; userAgent: string; maxTouchPoints?: number };

/** Pure core, for tests. `voices` is null while the browser hasn't loaded its voice list. */
export function healthOf(o: { web: boolean; hasSynth: boolean; activated: boolean | null; refused: boolean; voices: string[] | null; lang: 'en' | 'zh' }): SpeechHealth {
  if (!o.web) return 'ok';
  if (!o.hasSynth) return 'unsupported';
  if (o.activated === false || o.refused) return 'needsTap';
  if (o.voices && o.voices.length > 0 && !o.voices.some((v) => v.toLowerCase().replace('_', '-').startsWith(o.lang))) return 'noVoice';
  return 'ok';
}

export function speechHealth(lang: 'en' | 'zh'): SpeechHealth {
  const web = typeof document !== 'undefined' && typeof window !== 'undefined';
  const s = web ? ((window as unknown as { speechSynthesis?: Synth }).speechSynthesis ?? null) : null;
  const n = typeof navigator !== 'undefined' ? (navigator as unknown as Nav) : null;
  return healthOf({
    web,
    hasSynth: !!s,
    activated: n?.userActivation ? n.userActivation.hasBeenActive : null,
    refused,
    voices: s ? s.getVoices().map((v) => v.lang) : null,
    lang,
  });
}

/** What to tell the player for each problem. */
export const HEALTH_TIPS: Record<Exclude<SpeechHealth, 'ok'>, string> = {
  needsTap: 'Your phone speaks only after a tap. Tap ▶ Test my voice to start the voices.',
  noVoice: 'This phone has no voice for this language. Add one in Settings → Accessibility → Spoken Content → Voices.',
  unsupported: "This browser can't speak. Try Safari or Chrome.",
};
