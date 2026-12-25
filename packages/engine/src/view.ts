/** What one seat may see. Hidden tiles never leave the engine except through the seat's own hand. See ADR 0002. */
import type { RulesConfig } from './config.js';
import { blockedWin, legalActions, tilesLeft, winningKinds, type Action, type GameState, type HandResult } from './game.js';
import type { Meld } from './scoring.js';
import type { Kind, Seat, TileId } from './tiles.js';
import { rng, seedFromHex } from './shuffle.js';

/** A meld as others see it: a concealed kong shows its kind only to its owner. */
export type PublicMeld = Omit<Meld, 'kind' | 'tiles'> & { kind: Kind | null; tiles: (TileId | null)[] };

export type SeatView = {
  config: RulesConfig;
  phase: GameState['phase'];
  scores: number[];
  handNo: number;
  dealer: Seat;
  me: { seat: Seat; hand: TileId[]; drawn: TileId | null; legal: Action[]; blockedWin: 'pattern' | 'ready' | null; waitingOn: Kind[] };
  hand: {
    prevailing: number;
    wallLeft: number;
    /**
     * The wall as it stands on the table (SPEC "Table feel"): `total` tiles in stacks of two, `front` taken from the
     * break onwards, `back` taken from behind it (flower and kong replacements). `dice` picks where the wall breaks;
     * they come from their own stream, so they say nothing about the shuffle.
     */
    wall: { total: number; front: number; back: number; dice: [number, number] };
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
      blockedWin: blockedWin(state, seat),
      waitingOn: h && h.phase !== 'ended' && h.hands[seat]!.length % 3 === 1 ? winningKinds(state, seat) : [],
    },
    hand: h && {
      prevailing: h.prevailing,
      wallLeft: tilesLeft(h, state.config),
      wall: { total: h.wall.length, front: h.front, back: h.wall.length - h.back, dice: diceFor(h.seed) },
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

/** Two dice for a hand, from the hand's seed with every byte flipped, so they are independent of the shuffle. */
export function diceFor(seed: string): [number, number] {
  const bytes = seedFromHex(seed).map((b) => b ^ 0xa5);
  const r = rng(bytes);
  return [1 + Math.floor(r() * 6), 1 + Math.floor(r() * 6)];
}
