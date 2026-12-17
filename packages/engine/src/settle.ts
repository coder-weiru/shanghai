/** Who pays whom for a win, including three-mouth liability (三口包). See SPEC.md "Settling a hand" and "Three mouths". */
import type { RulesConfig } from './config.js';
import { nextSeat, SEATS, type Seat } from './tiles.js';

export type Transfer = { from: Seat; to: Seat; amount: number; reason: 'self' | 'discard' | 'robbed' | 'liable' };

/** The seat liable for `winner` (fed it enough mouths), or null. Most mouths wins; ties go to the later feeder in turn order. */
export function liableFor(winner: Seat, mouths: readonly (readonly number[])[], cfg: RulesConfig): Seat | null {
  let best: Seat | null = null;
  for (const f of SEATS) {
    if (f === winner) continue;
    const n = mouths[f]![winner]!;
    if (n >= cfg.mouthsForLiability && (best === null || n >= mouths[best]![winner]!)) best = f;
  }
  return best;
}

export function settle(
  winner: Seat,
  how: 'self' | 'discard' | 'robbed',
  from: Seat | null,
  perPayer: number,
  mouths: readonly (readonly number[])[],
  cfg: RulesConfig,
): Transfer[] {
  const others = SEATS.filter((s) => s !== winner);
  let owed: { seat: Seat; amount: number; reason: Transfer['reason'] }[];
  if (how === 'self') {
    owed = others.map((s) => ({ seat: s, amount: perPayer, reason: 'self' }));
  } else if (cfg.discardPays === 'discarder') {
    owed = [{ seat: from!, amount: perPayer, reason: how }];
  } else {
    owed = others.map((s) => ({ seat: s, amount: s === from ? perPayer * 2 : perPayer, reason: how }));
  }
  const liable = liableFor(winner, mouths, cfg);
  if (liable !== null) {
    const total = owed.reduce((a, o) => a + o.amount, 0);
    if (how !== 'self' && cfg.discardPays === 'discarder') {
      // The liable player pays as the discarder in any case.
      owed = [{ seat: liable, amount: total, reason: 'liable' }];
    } else if (cfg.liability === 'big') {
      owed = [{ seat: liable, amount: total, reason: 'liable' }];
    } else {
      // 小包: the liable player pays their own share plus one other player's (the next after them in turn order).
      const own = owed.find((o) => o.seat === liable)!;
      let other = nextSeat(liable);
      if (other === winner) other = nextSeat(other);
      const taken = owed.find((o) => o.seat === other)!;
      owed = [
        { seat: liable, amount: own.amount + taken.amount, reason: 'liable' },
        ...owed.filter((o) => o.seat !== liable && o.seat !== other),
      ];
    }
  }
  return owed.filter((o) => o.amount > 0).map((o) => ({ from: o.seat, to: winner, amount: o.amount, reason: o.reason }));
}
