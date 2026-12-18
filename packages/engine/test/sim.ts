import { botAction } from '../src/bot.js';
import type { Action, Event } from '../src/game.js';
import type { SeatView } from '../src/view.js';
import { allAnswered, apply, decide, initialGame, legalActions, type GameState } from '../src/game.js';
import type { RulesConfig } from '../src/config.js';
import { rng } from '../src/shuffle.js';
import { SEATS } from '../src/tiles.js';
import { viewFor } from '../src/view.js';

const hex = (r: () => number) => Array.from({ length: 16 }, () => Math.floor(r() * 256).toString(16).padStart(2, '0')).join('');

/** Every tile is somewhere: in a hand, a meld, a flower row, a discard row, the wall, or (robbed) nowhere twice. */
export function tilesConserved(s: GameState): boolean {
  const h = s.hand!;
  const seen = [
    ...h.hands.flat(), ...h.melds.flat().flatMap((m) => m.tiles), ...h.flowers.flat(), ...h.discards.flat(),
    ...h.wall.slice(h.front, h.back),
  ];
  return seen.length === 144 && new Set(seen).size === 144;
}

export type Bot = (view: SeatView, rand: () => number) => Action | null;

/** Four bots play a whole game (`bots` picks a player per seat; the default player otherwise). `check` runs after every step. */
export function playGame(
  seedBytes: Uint8Array, config: Partial<RulesConfig>, check?: (s: GameState) => void, maxSteps = 200_000, bots?: Bot[],
  /** Collects every event, when given. */
  log?: Event[],
): GameState {
  const act = (st: GameState, a: Action): GameState => {
    const d = decide(st, a);
    if (!d.ok) throw new Error(`${d.error.code}: ${d.error.message}`);
    log?.push(...d.events);
    return d.events.reduce(apply, st);
  };
  const bot = (seat: number): Bot => bots?.[seat] ?? botAction;
  const r = rng(seedBytes);
  let s = initialGame(config);
  let steps = 0;
  while (s.phase !== 'over') {
    if (++steps > maxSteps) throw new Error('Stuck: too many steps');
    if (s.phase === 'waiting' || s.phase === 'handOver') { s = act(s, { type: 'startHand', seed: hex(r) }); check?.(s); continue; }
    const h = s.hand!;
    if (h.phase === 'claims') {
      const seat = SEATS.find((x) => legalActions(s, x).length > 0);
      if (seat === undefined || allAnswered(s)) s = act(s, { type: 'closeClaims' });
      else s = act(s, bot(seat)(viewFor(s, seat), r)!);
    } else {
      const a = bot(h.turn)(viewFor(s, h.turn), r);
      if (!a) throw new Error(`Seat ${h.turn} has nothing to do`);
      s = act(s, a);
    }
    check?.(s);
  }
  return s;
}
