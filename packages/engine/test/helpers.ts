import { act, apply, initialGame, type GameState, type HandState } from '../src/game.js';
import type { RulesConfig } from '../src/config.js';
import { countKinds, type Kind, type Seat, type TileId } from '../src/tiles.js';

/** Kinds from a short notation: "123m456s789p" suits, "1234567z" for E S W N 中 发 白. */
export function kinds(s: string): Kind[] {
  const out: Kind[] = [];
  let digits: number[] = [];
  for (const ch of s.replace(/\s/g, '')) {
    if (/[0-9]/.test(ch)) { digits.push(Number(ch)); continue; }
    const base = ch === 'm' ? 0 : ch === 's' ? 9 : ch === 'p' ? 18 : 27;
    for (const d of digits) out.push(base + d - 1);
    digits = [];
  }
  return out;
}

/** Distinct tile ids for kinds, taking unused copies from `used`. */
export function tilesFor(ks: readonly Kind[], used: Set<TileId> = new Set()): TileId[] {
  return ks.map((k) => {
    for (let c = 0; c < 4; c++) {
      const id = k * 4 + c;
      if (!used.has(id)) { used.add(id); return id; }
    }
    throw new Error(`No copy of kind ${k} left`);
  });
}

export const countsOf = (s: string): number[] => countKinds(tilesFor(kinds(s)));

export const SEED = '00112233445566778899aabbccddeeff';

/**
 * A game in its first hand with chosen hands. `hands` are notations for seats 0..3; the wall is the remaining
 * tiles, with `nextDraws` (notation) placed first so they are drawn next in order. Seat `turn` is to act.
 */
export function setup(opts: {
  config?: Partial<RulesConfig>;
  hands: [string, string, string, string];
  nextDraws?: string;
  turn?: Seat;
  dealer?: Seat;
}): GameState {
  let s = act(initialGame(opts.config ?? {}), { type: 'startHand', seed: SEED });
  const used = new Set<TileId>();
  const hands = opts.hands.map((h) => tilesFor(kinds(h), used));
  const next = tilesFor(kinds(opts.nextDraws ?? ''), used);
  const rest: TileId[] = [];
  for (let t = 0; t < 144; t++) if (!used.has(t)) rest.push(t);
  const wall = [...next, ...rest];
  const h: HandState = {
    ...s.hand!,
    dealer: opts.dealer ?? 0,
    wall,
    front: 0,
    back: wall.length,
    hands,
    melds: [[], [], [], []],
    flowers: [[], [], [], []],
    discards: [[], [], [], []],
    turn: opts.turn ?? 0,
    phase: 'turn',
    drawn: null,
  };
  s = { ...s, dealer: opts.dealer ?? 0, hand: h };
  return s;
}

export { act, apply };
