/** What one seat may see. Hidden tiles never leave the engine except through the seat's own hand. See ADR 0002. */
import type { RulesConfig } from './config.js';
import { legalActions, tilesLeft, winningKinds, type Action, type GameState, type HandResult } from './game.js';
import type { Meld } from './scoring.js';
import type { Kind, Seat, TileId } from './tiles.js';

/** A meld as others see it: a concealed kong shows its kind only to its owner. */
export type PublicMeld = Omit<Meld, 'kind' | 'tiles'> & { kind: Kind | null; tiles: (TileId | null)[] };

export type SeatView = {
  config: RulesConfig;
  phase: GameState['phase'];
  scores: number[];
  handNo: number;
  dealer: Seat;
  me: { seat: Seat; hand: TileId[]; drawn: TileId | null; legal: Action[]; waitingOn: Kind[] };
  hand: {
    prevailing: number;
    wallLeft: number;
    turn: Seat;
    phase: 'turn' | 'claims' | 'ended';
    handCounts: number[];
    melds: PublicMeld[][];
    flowers: TileId[][];
    discards: TileId[][];
    ready: boolean[];
    mouths: number[][];
    lastDiscard: { seat: Seat; tile: TileId } | null;
    /** Who has answered the open claim window. Everyone sees the same window. */
    claimWindow: { about: 'discard' | 'robKong'; seat: Seat; tile: TileId } | null;
  } | null;
  lastResult: HandResult | null;
  /** Every finished hand, oldest first: who dealt, who won, and how each seat's score moved. */
  history: { handNo: number; dealer: Seat; exhausted: boolean; winners: Seat[]; deltas: number[] }[];
  /** At the end of a hand every hand is shown. */
  revealed: TileId[][] | null;
};

export function viewFor(state: GameState, seat: Seat): SeatView {
  const h = state.hand;
  const ended = !!h && h.phase === 'ended';
  return {
    config: state.config,
    phase: state.phase,
    scores: [...state.scores],
    handNo: state.handNo,
    dealer: state.dealer,
    me: {
      seat,
      hand: h ? [...h.hands[seat]!] : [],
      drawn: h && h.turn === seat ? h.drawn : null,
      legal: legalActions(state, seat),
      waitingOn: h && h.phase !== 'ended' && h.hands[seat]!.length % 3 === 1 ? winningKinds(state, seat) : [],
    },
    hand: h && {
      prevailing: h.prevailing,
      wallLeft: tilesLeft(h, state.config),
      turn: h.turn,
      phase: h.phase,
      handCounts: h.hands.map((x) => x.length),
      melds: h.melds.map((ms, s) =>
        ms.map((m) => (m.how === 'concealed' && s !== seat && !ended ? { ...m, kind: null, tiles: m.tiles.map(() => null) } : { ...m })),
      ),
      flowers: h.flowers.map((x) => [...x]),
      discards: h.discards.map((x) => [...x]),
      ready: [...h.ready],
      mouths: h.mouths.map((x) => [...x]),
      lastDiscard: h.lastDiscard,
      claimWindow: h.window && { about: h.window.kind, seat: h.window.seat, tile: h.window.tile },
    },
    lastResult: state.results[state.results.length - 1] ?? null,
    history: state.results.map((r) => {
      const deltas = [0, 0, 0, 0];
      for (const w of r.wins) for (const t of w.transfers) {
        deltas[t.from]! -= t.amount;
        deltas[t.to]! += t.amount;
      }
      return { handNo: r.handNo, dealer: r.dealer, exhausted: r.exhausted, winners: r.wins.map((w) => w.seat), deltas };
    }),
    revealed: ended ? h!.hands.map((x) => [...x]) : null,
  };
}
