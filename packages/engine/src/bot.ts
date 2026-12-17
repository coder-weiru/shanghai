/**
 * A simple computer player (ADR 0014). It sees only its own seat view and picks from the legal actions:
 * always wins, keeps the hand closest to winning (shanten), chases a flush in 清混碰, and claims when that helps.
 */
import type { Action } from './game.js';
import { isHonor, isSuitKind, KIND_COUNT, kindOf, rankOf, suitIndex, type Kind, type TileId } from './tiles.js';
import type { SeatView } from './view.js';

/** Tiles still needed, minus one: 0 means ready (one tile from winning), -1 means a complete hand. */
export function shanten(counts: readonly number[], meldCount: number): number {
  const c = [...counts];
  let best = 8;
  const rec = (i: number, sets: number, part: number, pair: boolean): void => {
    while (i < KIND_COUNT && c[i] === 0) i++;
    if (i >= KIND_COUNT) {
      const s = Math.min(sets, 4);
      const p = Math.min(part, 4 - s);
      best = Math.min(best, 8 - 2 * s - p - (pair ? 1 : 0));
      return;
    }
    const suit = isSuitKind(i);
    const r = suit ? rankOf(i) : 0;
    if (c[i]! >= 3) { c[i]! -= 3; rec(i, sets + 1, part, pair); c[i]! += 3; }
    if (suit && r <= 7 && c[i + 1]! > 0 && c[i + 2]! > 0) {
      c[i]!--; c[i + 1]!--; c[i + 2]!--; rec(i, sets + 1, part, pair); c[i]!++; c[i + 1]!++; c[i + 2]!++;
    }
    if (c[i]! >= 2) {
      c[i]! -= 2;
      if (!pair) rec(i, sets, part, true);
      rec(i, sets, part + 1, pair);
      c[i]! += 2;
    }
    if (suit && r <= 8 && c[i + 1]! > 0) { c[i]!--; c[i + 1]!--; rec(i, sets, part + 1, pair); c[i]!++; c[i + 1]!++; }
    if (suit && r <= 7 && c[i + 2]! > 0) { c[i]!--; c[i + 2]!--; rec(i, sets, part + 1, pair); c[i]!++; c[i + 2]!++; }
    const n = c[i]!;
    c[i] = 0; rec(i + 1, sets, part, pair); c[i] = n;
  };
  rec(0, meldCount, 0, false);
  return best;
}

const counts = (tiles: readonly TileId[]): number[] => {
  const c = new Array<number>(KIND_COUNT).fill(0);
  for (const t of tiles) c[kindOf(t)]!++;
  return c;
};

/** Lower is better: shanten, plus (in 清混碰) a cost for tiles off the main suit and for chows. */
function cost(tiles: readonly TileId[], meldKinds: readonly Kind[], meldCount: number, chows: number, flush: boolean): number {
  const c = counts(tiles);
  let v = shanten(c, meldCount);
  if (flush) {
    const per = [0, 0, 0];
    for (const k of [...meldKinds, ...tiles.map(kindOf)]) if (isSuitKind(k)) per[suitIndex(k)]!++;
    const main = per.indexOf(Math.max(...per));
    let off = 0;
    tiles.forEach((t) => { const k = kindOf(t); if (isSuitKind(k) && suitIndex(k) !== main) off++; });
    v += off * 0.45 + meldKinds.filter((k) => isSuitKind(k) && suitIndex(k) !== main).length * 3 + chows * 0.2;
  }
  // Break ties toward keeping middle tiles and pairs of honours.
  tiles.forEach((t) => { const k = kindOf(t); if (isHonor(k) && c[k] === 1) v += 0.01; });
  return v;
}

/** The action a computer player takes, or null if it has nothing to do. `rand` breaks ties. */
export function botAction(view: SeatView, rand: () => number = Math.random): Action | null {
  const legal = view.me.legal;
  if (legal.length === 0) return null;
  if (legal.length === 1) return legal[0]!;
  const win = legal.find((a) => a.type === 'selfWin' || (a.type === 'claim' && a.claim.type === 'win'));
  if (win) return win;
  const seat = view.me.seat;
  const melds = view.hand!.melds[seat]!;
  const meldKinds = melds.flatMap((m) => (m.kind === null ? [] : m.type === 'chow' ? [m.kind, m.kind + 1, m.kind + 2] : [m.kind]));
  const chows = melds.filter((m) => m.type === 'chow').length;
  const flush = view.config.preset === 'qinghunpeng';
  const hand = view.me.hand;

  const kong = legal.find((a) => a.type === 'kong');
  if (kong) return kong;

  // Best discard from a hand, with its cost.
  const bestDiscard = (tiles: readonly TileId[], mk: readonly Kind[], mc: number, ch: number) => {
    let best: { tile: TileId; v: number } | null = null;
    const seen = new Set<Kind>();
    for (const t of tiles) {
      const k = kindOf(t);
      if (seen.has(k)) continue;
      seen.add(k);
      const rest = tiles.filter((x) => x !== t);
      const v = cost(rest, mk, mc, ch, flush) + rand() * 0.001;
      if (!best || v < best.v) best = { tile: t, v };
    }
    return best!;
  };

  const claims = legal.filter((a) => a.type === 'claim');
  if (claims.length > 0) {
    const tile = view.hand!.claimWindow!.tile;
    const k = kindOf(tile);
    const now = cost(hand, meldKinds, melds.length, chows, flush);
    let pick: { a: Action; v: number } | null = null;
    for (const a of claims) {
      if (a.type !== 'claim') continue;
      let rest: TileId[];
      let mk: Kind[];
      let ch = chows;
      if (a.claim.type === 'chow') {
        const used = a.claim.tiles;
        rest = hand.filter((t) => !used.includes(t));
        const lo = Math.min(k, kindOf(used[0]), kindOf(used[1]));
        mk = [...meldKinds, lo, lo + 1, lo + 2];
        ch++;
      } else {
        const n = a.claim.type === 'kong' ? 3 : 2;
        let left = n;
        rest = hand.filter((t) => (kindOf(t) === k && left > 0 ? (left--, false) : true));
        mk = [...meldKinds, k];
      }
      const v = a.claim.type === 'kong' ? cost(rest, mk, melds.length + 1, ch, flush) - 0.2 : bestDiscard(rest, mk, melds.length + 1, ch).v;
      if (!pick || v < pick.v) pick = { a, v };
    }
    if (pick && pick.v < now - 0.05) return pick.a;
    return legal.find((a) => a.type === 'pass') ?? legal[0]!;
  }

  const discards = legal.filter((a) => a.type === 'discard');
  if (discards.length > 0) {
    const best = bestDiscard(hand, meldKinds, melds.length, chows);
    const k = kindOf(best.tile);
    const ready = discards.find((a) => a.type === 'discard' && a.ready && kindOf(a.tile) === k);
    if (ready) return ready;
    return discards.find((a) => a.type === 'discard' && !a.ready && kindOf(a.tile) === k) ?? discards[0]!;
  }
  return legal[0]!;
}
