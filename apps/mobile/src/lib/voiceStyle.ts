/** Speaking styles for each figure (Wei Ru, Dec 20: more kinds of voices). Pure, so it can be tested. */
import type { VoiceChoice } from '@shanghai/protocol';
import type { Figure } from './worlds';

const PITCH: Record<VoiceChoice['pitch'], number> = { low: 0.8, normal: 1, high: 1.2 };

export type VoiceStyle = Exclude<NonNullable<VoiceChoice['style']>, 'auto'>;
/** How each speaking style sounds: a pitch and a speed on top of the player's own settings. */
export const STYLE: Record<VoiceStyle, { pitch: number; rate: number }> = {
  steady: { pitch: 0.95, rate: 0.95 }, // 稳重
  brisk: { pitch: 1.05, rate: 1.2 }, // 爽快
  elder: { pitch: 0.8, rate: 0.8 }, // 老派, slow and low
  lively: { pitch: 1.4, rate: 1.15 }, // 活泼, a bright kid
  gentle: { pitch: 1.1, rate: 0.88 }, // 温柔
  showy: { pitch: 1.25, rate: 1.3 }, // 夸张
};
const AUTO_STYLES: VoiceStyle[] = ['steady', 'brisk', 'gentle', 'showy'];

/** A small stable number for a figure, so each one keeps its own style and voice. */
export function seedOf(figure: Figure): number {
  let h = 0;
  for (const c of figure.name.en) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

/** The figure's style when the player leaves it on Auto: elders slow and low, children bright, others varied. */
export function styleFor(figure: Figure, choice?: VoiceChoice): VoiceStyle {
  if (choice?.style && choice.style !== 'auto') return choice.style;
  if (/👴|👵|🧓|grand|old |elder|奶奶|爷|婆|老/i.test(figure.emoji + figure.name.en + figure.name.zh)) return 'elder';
  if (/👧|👦|🧒|kid|boy|girl|小胖|大头|娃/i.test(figure.emoji + figure.name.en + figure.name.zh)) return 'lively';
  return AUTO_STYLES[seedOf(figure) % AUTO_STYLES.length]!;
}

/** The speech pitch for a figure with a player's voice choice: a man's voice is lower, a woman's higher. */
export function pitchFor(figure: Figure, choice?: VoiceChoice): number {
  const kind = !choice || choice.kind === 'auto' ? (figure.voice === 'female' ? 'woman' : 'man') : choice.kind;
  return (kind === 'woman' ? 1.25 : 0.9) * PITCH[choice?.pitch ?? 'normal'] * STYLE[styleFor(figure, choice)].pitch;
}

