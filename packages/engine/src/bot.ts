/**
 * Computer players (ADR 0014). Each sees only its own seat view and picks from the legal actions.
 *
 * - `basicBotAction`: always wins, keeps the hand closest to winning (shanten), chases a flush in 清混碰,
 *   and claims when that helps. Kept as the easy player and as the yardstick in tests.
 * - `botAction` (the default): the same, plus it counts the tiles it can see, prefers discards that leave the
 *   most live tiles to draw, plays safe against a seat that has 敲 or shows a big open hand, keeps clear of
 *   feeding a third mouth (三口包), kongs only when that keeps the hand as good, and only 敲 on a live wait.
 */
import type { Action } from './game.js';
import { isHonor, isSuitKind, KIND_COUNT, kindOf, rankOf, suitIndex, type Kind, type Seat, type TileId } from './tiles.js';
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

/** The easy computer player: the action it takes, or null if it has nothing to do. `rand` breaks ties. */
export function basicBotAction(view: SeatView, rand: () => number = Math.random): Action | null {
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

// ---------------------------------------------------------------------------------------------------------
// The default player.

/** How many of each kind this seat has not seen: not in its hand, any open meld, flower row or discard row. */
export function unseenCounts(view: SeatView): number[] {
  const left = new Array<number>(KIND_COUNT).fill(4);
  const see = (t: TileId | null) => { if (t !== null && t < 136) left[kindOf(t)]!--; };
  view.me.hand.forEach(see);
  const h = view.hand;
  if (h) {
    h.melds.forEach((ms) => ms.forEach((m) => m.tiles.forEach(see)));
    h.discards.forEach((d) => d.forEach(see));
  }
  return left.map((n) => Math.max(0, n));
}

/** Live tiles that would bring a hand one step closer to winning. `c` is the hand's kind counts. */
export function liveImprovers(c: number[], meldCount: number, unseen: readonly number[], useful?: (k: Kind) => boolean): number {
  const base = shanten(c, meldCount);
  let n = 0;
  for (let k = 0; k < KIND_COUNT; k++) {
    if (unseen[k]! === 0 || c[k]! >= 4 || (useful && !useful(k))) continue;
    c[k]!++;
    if (shanten(c, meldCount) < base) n += unseen[k]!;
    c[k]!--;
  }
  return n;
}

/** How likely a seat is to be close to winning, from what everyone can see. */
function threatOf(view: SeatView, o: Seat): number {
  const h = view.hand!;
  if (h.ready[o]) return 1;
  const open = h.melds[o]!.length;
  const late = h.wallLeft < 24 ? 0.15 : h.wallLeft < 48 ? 0.05 : 0;
  return Math.min(0.8, (open >= 3 ? 0.55 : open === 2 ? 0.25 : open === 1 ? 0.08 : 0.02) + late);
}

/** The one suit a seat's open melds all share, if it looks to be chasing a flush. */
function flushSuitOf(view: SeatView, o: Seat): number | null {
  const suits = new Set<number>();
  let n = 0;
  for (const m of view.hand!.melds[o]!) {
    if (m.kind === null) continue;
    n++;
    if (isSuitKind(m.kind)) suits.add(suitIndex(m.kind));
  }
  return n >= 2 && suits.size === 1 ? [...suits][0]! : null;
}

/** How dangerous discarding a kind is to seat `o`, before weighting by how close `o` is. */
function kindDanger(view: SeatView, o: Seat, k: Kind, unseen: readonly number[]): number {
  if (unseen[k]! === 0) return 0;
  const theirs = view.hand!.discards[o]!.map(kindOf);
  if (theirs.includes(k)) return 0.1;
  let d: number;
  if (isHonor(k)) d = unseen[k]! === 1 ? 0.15 : unseen[k]! === 2 ? 0.45 : 0.8;
  else {
    const r = rankOf(k);
    d = r === 1 || r === 9 ? 0.5 : r === 2 || r === 8 ? 0.75 : 1;
    // A tile three away from one they threw is less likely to finish a two-sided wait.
    if ((r > 3 && theirs.includes(k - 3)) || (r < 7 && theirs.includes(k + 3))) d *= 0.6;
    if (unseen[k]! === 1) d *= 0.7;
  }
  if (view.config.preset === 'qinghunpeng') {
    const fs = flushSuitOf(view, o);
    if (fs !== null) d *= isSuitKind(k) ? (suitIndex(k) === fs ? 1.4 : 0.15) : 0.8;
  }
  return d;
}

/** The danger of discarding each kind, summed over the other seats. */
function dangerMap(view: SeatView, unseen: readonly number[]): number[] {
  const me = view.me.seat;
  const h = view.hand!;
  const out = new Array<number>(KIND_COUNT).fill(0);
  for (let o = 0; o < 4; o++) {
    if (o === me) continue;
    const threat = threatOf(view, o as Seat);
    // One more meld from my discards would make me liable for this seat's win (三口包).
    const liable = h.mouths[me]![o]! >= view.config.mouthsForLiability - 1 ? 0.3 : 0;
    for (let k = 0; k < KIND_COUNT; k++) {
      out[k]! += threat * kindDanger(view, o as Seat, k, unseen) + (liable && unseen[k]! >= 2 ? liable : 0);
    }
  }
  return out;
}

/** How much safety matters for a discard, given how far the hand still is from winning. */
const safetyWeight = (sh: number, maxThreat: number): number =>
  maxThreat < 0.2 ? 0.15 : sh <= 0 ? 0.35 : sh === 1 ? 0.8 : 1.8;

/** The default computer player: the action it takes, or null if it has nothing to do. `rand` breaks ties. */
export function botAction(view: SeatView, rand: () => number = Math.random): Action | null {
  const legal = view.me.legal;
  if (legal.length === 0) return null;
  if (legal.length === 1) return legal[0]!;
  const win = legal.find((a) => a.type === 'selfWin' || (a.type === 'claim' && a.claim.type === 'win'));
  if (win) return win;
  const h = view.hand!;
  const seat = view.me.seat;
  const melds = h.melds[seat]!;
  const meldKinds = melds.flatMap((m) => (m.kind === null ? [] : m.type === 'chow' ? [m.kind, m.kind + 1, m.kind + 2] : [m.kind]));
  const chows = melds.filter((m) => m.type === 'chow').length;
  const flush = view.config.preset === 'qinghunpeng';
  const hand = view.me.hand;
  const unseen = unseenCounts(view);
  const danger = dangerMap(view, unseen);
  let maxThreat = 0;
  for (let o = 0; o < 4; o++) if (o !== seat) maxThreat = Math.max(maxThreat, threatOf(view, o as Seat));

  /** In 清混碰 only honours and the suit the hand leans to help: a win needs a (half) flush or all pungs. */
  const usefulFor = (tiles: readonly TileId[], mk: readonly Kind[]): ((k: Kind) => boolean) | undefined => {
    if (!flush) return undefined;
    const per = [0, 0, 0];
    for (const k of [...mk, ...tiles.map(kindOf)]) if (isSuitKind(k)) per[suitIndex(k)]!++;
    const main = per.indexOf(Math.max(...per));
    return (k) => !isSuitKind(k) || suitIndex(k) === main;
  };

  /** Every distinct discard from `tiles`, scored: lower is better. */
  const rankDiscards = (tiles: readonly TileId[], mk: readonly Kind[], mc: number, ch: number) => {
    const useful = usefulFor(tiles, mk);
    const scored: { tile: TileId; k: Kind; base: number; sh: number }[] = [];
    const seen = new Set<Kind>();
    for (const t of tiles) {
      const k = kindOf(t);
      if (seen.has(k)) continue;
      seen.add(k);
      const rest = tiles.filter((x) => x !== t);
      scored.push({ tile: t, k, base: cost(rest, mk, mc, ch, flush), sh: shanten(counts(rest), mc) });
    }
    const top = Math.min(...scored.map((x) => x.base));
    return scored
      .map((x) => {
        // Among the best shapes, prefer the one with the most live tiles to draw.
        const live = x.base <= top + 0.5 ? liveImprovers(counts(tiles.filter((y) => y !== x.tile)), mc, unseen, useful) : 0;
        const v = x.base - Math.min(live, 40) * 0.006 + safetyWeight(x.sh, maxThreat) * danger[x.k]! + rand() * 0.001;
        return { ...x, live, v };
      })
      .sort((a, b) => a.v - b.v);
  };

  const kongs = legal.filter((a) => a.type === 'kong');
  if (kongs.length > 0 && h.phase === 'turn') {
    const best = rankDiscards(hand, meldKinds, melds.length, chows)[0]!;
    for (const a of kongs) {
      if (a.type !== 'kong') continue;
      const concealed = hand.filter((t) => kindOf(t) === a.kind).length === 4;
      const rest = concealed ? hand.filter((t) => kindOf(t) !== a.kind) : hand.filter((t, i, all) => i !== all.findIndex((x) => kindOf(x) === a.kind));
      const mc = concealed ? melds.length + 1 : melds.length;
      const after = cost(rest, concealed ? [...meldKinds, a.kind] : meldKinds, mc, chows, flush);
      // A kong draws a spare tile and scores flowers, so take it unless it makes the hand worse.
      if (after <= best.base + 0.01) return a;
    }
  }

  const claims = legal.filter((a) => a.type === 'claim');
  if (claims.length > 0) {
    const tile = h.claimWindow!.tile;
    const k = kindOf(tile);
    const now = cost(hand, meldKinds, melds.length, chows, flush);
    const nowLive = liveImprovers(counts(hand), melds.length, unseen, usefulFor(hand, meldKinds));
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
        let left = a.claim.type === 'kong' ? 3 : 2;
        rest = hand.filter((t) => (kindOf(t) === k && left > 0 ? (left--, false) : true));
        mk = [...meldKinds, k];
      }
      const v = a.claim.type === 'kong'
        ? cost(rest, mk, melds.length + 1, ch, flush) - 0.2
        : rankDiscards(rest, mk, melds.length + 1, ch)[0]!.base;
      if (!pick || v < pick.v) pick = { a, v };
    }
    // Claim when it gets the hand closer; at equal distance, only when the hand has few live tiles.
    if (pick && (pick.v < now - 0.05 || (pick.v <= now + 0.01 && nowLive < 6 && maxThreat < 0.5))) return pick.a;
    return legal.find((a) => a.type === 'pass') ?? legal[0]!;
  }

  const discards = legal.filter((a) => a.type === 'discard');
  if (discards.length > 0) {
    const ranked = rankDiscards(hand, meldKinds, melds.length, chows);
    const legalKind = (k: Kind, ready: boolean) =>
      discards.find((a) => a.type === 'discard' && !!a.ready === ready && kindOf(a.tile) === k);
    for (const r of ranked) {
      const plain = legalKind(r.k, false);
      const ready = legalKind(r.k, true);
      // 敲 locks the hand, so only on a wait with at least two live tiles.
      if (ready && r.sh === 0 && r.live >= 2) return ready;
      if (plain) return plain;
      if (ready) return ready;
    }
    return discards[0]!;
  }
  return legal[0]!;
}
