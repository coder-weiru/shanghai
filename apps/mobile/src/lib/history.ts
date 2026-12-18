/** Turns a table's history into the lines the history screen shows. */
import type { FinishedHand, Seat } from '@shanghai/engine';
import type { TableHistory } from '@shanghai/protocol';
import { WIND_ZH } from './moves';
import type { Lang } from './worlds';

const HOW = {
  en: { self: 'self-drawn', discard: 'off a discard from', robbed: 'robbed a kong from' },
  zh: { self: '自摸', discard: '放炮', robbed: '抢杠' },
} as const;

export function handTitle(h: FinishedHand, lang: Lang, nameOf: (s: Seat) => string): string {
  return lang === 'zh'
    ? `第${h.handNo}局 · ${WIND_ZH[h.prevailing]}风圈 · 庄家 ${nameOf(h.dealer)}`
    : `Hand ${h.handNo} · ${WIND_ZH[h.prevailing]} wind round · dealer ${nameOf(h.dealer)}`;
}

/** One line per winner ("Ann won, self-drawn"), or the drawn-hand line. */
export function outcomeLines(h: FinishedHand, lang: Lang, nameOf: (s: Seat) => string): string[] {
  if (h.wins.length === 0) return [lang === 'zh' ? '荒庄，没人胡' : 'Drawn hand: nobody won'];
  return h.wins.map((w) => {
    if (lang === 'zh') return `${nameOf(w.seat)} 胡 · ${HOW.zh[w.how]}${w.from !== null ? ` · ${nameOf(w.from)}` : ''}`;
    return `${nameOf(w.seat)} won, ${HOW.en[w.how]}${w.from !== null ? ` ${nameOf(w.from)}` : ''}`;
  });
}

/** Signed score change, such as "+12", "-4" or "0". */
export const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

/** Newest hand first, as the screen lists them. */
export const newestFirst = (h: TableHistory): FinishedHand[] => [...h.hands].reverse();
