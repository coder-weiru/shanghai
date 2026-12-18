/** Finished hands for the history screen: who won and how, the score changes, and every hand as it was shown at the end. */
import { apply, initialGame, type Event, type WinRecord } from './game.js';
import type { RulesConfig } from './config.js';
import type { Meld } from './scoring.js';
import type { Seat, TileId } from './tiles.js';

export type FinishedHand = {
  handNo: number;
  dealer: Seat;
  /** Prevailing wind: 0 East .. 3 North. */
  prevailing: number;
  exhausted: boolean;
  wins: WinRecord[];
  /** How each seat's score moved in this hand. */
  deltas: number[];
  /** Every seat's concealed tiles, melds and flowers when the hand ended (all are shown at the end of a hand). */
  hands: TileId[][];
  melds: Meld[][];
  flowers: TileId[][];
};

/** Replays a table's events and returns each hand that has ended, oldest first. A hand still being played is left out. */
export function finishedHands(events: readonly Event[], config: Partial<RulesConfig> = {}): FinishedHand[] {
  let s = initialGame(config);
  const out: FinishedHand[] = [];
  for (const e of events) {
    const before = s.results.length;
    s = apply(s, e);
    if (s.results.length === before) continue;
    const r = s.results[s.results.length - 1]!;
    const h = s.hand!;
    const deltas = [0, 0, 0, 0];
    for (const w of r.wins) for (const t of w.transfers) { deltas[t.from]! -= t.amount; deltas[t.to]! += t.amount; }
    out.push({
      handNo: r.handNo, dealer: r.dealer, prevailing: h.prevailing, exhausted: r.exhausted, wins: r.wins, deltas,
      hands: h.hands.map((x) => [...x]), melds: h.melds.map((ms) => ms.map((m) => ({ ...m, tiles: [...m.tiles] }))),
      flowers: h.flowers.map((x) => [...x]),
    });
  }
  return out;
}
