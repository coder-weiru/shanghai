/**
 * The hand and game flow: deal, flower replacement, draw, discard, claims, kongs, 敲, wins and settlement.
 * Command, then event: `decide(state, action)` validates and returns events; `apply(state, event)` folds one in.
 * See docs/design/engine.md.
 */
import { makeConfig, type RulesConfig } from './config.js';
import { scoreWin, type Breakdown, type Meld } from './scoring.js';
import { settle, type Transfer } from './settle.js';
import { rng, seedFromHex, shuffle } from './shuffle.js';
import {
  countKinds, isFlower, isSuitKind, kindOf, KIND_COUNT, nextSeat, rankOf, SEATS, suitIndex,
  type Kind, type Seat, type TileId,
} from './tiles.js';

export type ClaimType = 'win' | 'kong' | 'pung' | 'chow';
export type Claim =
  | { type: 'win' }
  | { type: 'kong' }
  | { type: 'pung' }
  | { type: 'chow'; tiles: [TileId, TileId] };

export type WinRecord = {
  seat: Seat;
  how: 'self' | 'discard' | 'robbed';
  from: Seat | null;
  tile: TileId;
  breakdown: Breakdown;
  transfers: Transfer[];
};

export type HandState = {
  seed: string;
  dealer: Seat;
  /** Prevailing wind for the hand: 0 East .. 3 North. */
  prevailing: number;
  wall: TileId[];
  /** Next normal draw. */
  front: number;
  /** One past the next replacement draw. */
  back: number;
  hands: TileId[][];
  melds: Meld[][];
  flowers: TileId[][];
  discards: TileId[][];
  ready: boolean[];
  /** mouths[feeder][taker]: melds `taker` made from `feeder`'s discards this hand. */
  mouths: number[][];
  phase: 'turn' | 'claims' | 'ended';
  turn: Seat;
  /** The tile the seat to act just drew, if it drew one. */
  drawn: TileId | null;
  /** The seat to act drew a kong replacement. */
  afterKong: boolean;
  lastDiscard: { seat: Seat; tile: TileId } | null;
  /** What the open claim window is about. */
  window: { kind: 'discard'; seat: Seat; tile: TileId } | { kind: 'robKong'; seat: Seat; tile: TileId } | null;
  options: Claim[][];
  answers: (Claim | 'pass' | null)[];
  wins: WinRecord[];
  exhausted: boolean;
};

/** A seat's play chips: what it started with plus its score. May be negative (a hand is always settled in full). */
export const chipsOf = (score: number, cfg: Pick<RulesConfig, 'startingChips'>): number => (cfg.startingChips ?? 1000) + score;

/** Seats with the most chips: the 🏆 at the end of the game. Ties share it. */
export const leaders = (scores: readonly number[]): Seat[] => {
  const top = Math.max(...scores);
  return scores.flatMap((x, i) => (x === top ? [i as Seat] : []));
};

export type HandResult = { handNo: number; dealer: Seat; wins: WinRecord[]; exhausted: boolean; nextDealer: Seat };

export type GameState = {
  config: RulesConfig;
  phase: 'waiting' | 'playing' | 'handOver' | 'over';
  scores: number[];
  handNo: number;
  dealer: Seat;
  /** Times the deal has changed hands; four make a round. */
  dealerChanges: number;
  hand: HandState | null;
  results: HandResult[];
};

export type Action =
  | { type: 'startHand'; seed: string }
  | { type: 'discard'; seat: Seat; tile: TileId; ready?: boolean }
  | { type: 'kong'; seat: Seat; kind: Kind }
  | { type: 'selfWin'; seat: Seat }
  | { type: 'claim'; seat: Seat; claim: Claim }
  | { type: 'pass'; seat: Seat }
  | { type: 'closeClaims' };

export type Event =
  | { type: 'HandStarted'; seed: string; dealer: Seat }
  | { type: 'Drew'; seat: Seat; tile: TileId; replacement: boolean }
  | { type: 'FlowerOut'; seat: Seat; tile: TileId }
  | { type: 'Discarded'; seat: Seat; tile: TileId; ready: boolean }
  | { type: 'ClaimAnswered'; seat: Seat; answer: Claim | 'pass' }
  | { type: 'Melded'; seat: Seat; meld: Meld }
  | { type: 'KongDeclared'; seat: Seat; kind: Kind; how: 'concealed' | 'added' }
  | { type: 'RobWindow'; seat: Seat; tile: TileId }
  | { type: 'Won'; wins: { seat: Seat; how: 'self' | 'discard' | 'robbed'; from: Seat | null; tile: TileId }[] }
  | { type: 'HandExhausted' };

export type RuleError = { code: string; message: string };
export type Decision = { ok: true; events: Event[] } | { ok: false; error: RuleError };

const fail = (code: string, message: string): Decision => ({ ok: false, error: { code, message } });

export function initialGame(config: Partial<RulesConfig> = {}): GameState {
  return { config: makeConfig(config), phase: 'waiting', scores: [0, 0, 0, 0], handNo: 0, dealer: 0, dealerChanges: 0, hand: null, results: [] };
}

// ---------- queries ----------

export const tilesLeft = (h: HandState, cfg: RulesConfig): number => Math.max(0, h.back - h.front - cfg.reservedTiles);

const meldTileKinds = (melds: readonly Meld[]): number[] => {
  const c = new Array<number>(KIND_COUNT).fill(0);
  for (const m of melds) {
    if (m.type === 'chow') { c[m.kind]!++; c[m.kind + 1]!++; c[m.kind + 2]!++; } else c[m.kind]! += m.type === 'kong' ? 4 : 3;
  }
  return c;
};

/** Scores the seat's concealed tiles plus `extra` (a claimed or robbed tile), or null if that doesn't win. */
export function evaluateWin(
  state: GameState, seat: Seat, extra: TileId | null, selfDrawn: boolean,
): Breakdown | null {
  const h = state.hand!;
  const cfg = state.config;
  if (cfg.requireReady && !h.ready[seat]) return null;
  const tiles = extra === null ? h.hands[seat]! : [...h.hands[seat]!, extra];
  const winTile = extra ?? h.drawn ?? tiles[tiles.length - 1]!;
  return scoreWin(
    {
      concealed: countKinds(tiles),
      melds: h.melds[seat]!,
      flowerCount: h.flowers[seat]!.length,
      winKind: kindOf(winTile),
      selfDrawn,
      afterKong: selfDrawn && h.afterKong,
    },
    cfg,
  );
}

/**
 * Why the seat can't win on the tile in front of it (another player's discard, or its own draw) although the tiles
 * make a complete hand: 'pattern' when the rule set only allows big patterns (清混碰 平胡), 'ready' when 敲麻 needs 敲
 * first. Null when it can win, or the tiles don't make a hand at all (Wei Ru, Dec 25).
 */
export function blockedWin(state: GameState, seat: Seat): 'pattern' | 'ready' | null {
  const h = state.hand;
  if (!h || h.phase === 'ended') return null;
  let extra: TileId | null;
  if (h.window && h.window.seat !== seat) extra = h.window.tile;
  else if (h.phase === 'turn' && h.turn === seat && h.drawn !== null) extra = null;
  else return null;
  const selfDrawn = extra === null;
  if (evaluateWin(state, seat, extra, selfDrawn)) return null;
  const loose = { ...state, config: { ...state.config, requireReady: false, allowedWins: 'any' as const } };
  if (!evaluateWin(loose, seat, extra, selfDrawn)) return null;
  if (state.config.requireReady && !h.ready[seat]) return 'ready';
  return 'pattern';
}

/**
 * Kinds that would complete the seat's 13-tile hand under the rules (ignoring 敲, which this is used to check).
 * Kinds the seat already holds all four of are left out.
 */
export function winningKinds(state: GameState, seat: Seat, hand: readonly TileId[] = state.hand!.hands[seat]!): Kind[] {
  const h = state.hand!;
  const cfg = { ...state.config, requireReady: false };
  const counts = countKinds(hand);
  const shown = meldTileKinds(h.melds[seat]!);
  const out: Kind[] = [];
  for (let k = 0; k < KIND_COUNT; k++) {
    if (counts[k]! + shown[k]! >= 4) continue;
    const c = [...counts];
    c[k]!++;
    const b = scoreWin(
      { concealed: c, melds: h.melds[seat]!, flowerCount: h.flowers[seat]!.length, winKind: k, selfDrawn: false, afterKong: false },
      cfg,
    );
    if (b) out.push(k);
  }
  return out;
}

const countOf = (tiles: readonly TileId[], k: Kind): number => tiles.reduce((n, t) => n + (kindOf(t) === k ? 1 : 0), 0);
const tilesOfKind = (tiles: readonly TileId[], k: Kind, n: number): TileId[] => tiles.filter((t) => kindOf(t) === k).slice(0, n);

/** Kongs the seat to act may declare now: concealed (four in hand) or added (onto its own shown pung). */
export function kongOptions(state: GameState, seat: Seat): { kind: Kind; how: 'concealed' | 'added' }[] {
  const h = state.hand!;
  const hand = h.hands[seat]!;
  const out: { kind: Kind; how: 'concealed' | 'added' }[] = [];
  const counts = countKinds(hand);
  counts.forEach((n, k) => n === 4 && out.push({ kind: k, how: 'concealed' }));
  for (const m of h.melds[seat]!) if (m.type === 'pung' && counts[m.kind]! >= 1) out.push({ kind: m.kind, how: 'added' });
  if (h.ready[seat]) {
    // After 敲 only the tile just drawn may make a kong, and then it must.
    const k = h.drawn === null ? -1 : kindOf(h.drawn);
    return out.filter((o) => o.kind === k);
  }
  return out;
}

function chowOptions(hand: readonly TileId[], k: Kind): [TileId, TileId][] {
  if (!isSuitKind(k)) return [];
  const out: [TileId, TileId][] = [];
  const r = rankOf(k);
  const pick = (kind: Kind) => hand.find((t) => kindOf(t) === kind);
  for (const [a, b] of [[-2, -1], [-1, 1], [1, 2]] as const) {
    if (r + a < 1 || r + b > 9) continue;
    const ka = k + a, kb = k + b;
    if (suitIndex(ka) !== suitIndex(k) || suitIndex(kb) !== suitIndex(k)) continue;
    const ta = pick(ka), tb = pick(kb);
    if (ta !== undefined && tb !== undefined) out.push([ta, tb]);
  }
  return out;
}

/** Claims each seat may make on a discard. */
function discardOptions(state: GameState, discarder: Seat, tile: TileId): Claim[][] {
  const h = state.hand!;
  const k = kindOf(tile);
  return SEATS.map((s) => {
    if (s === discarder) return [];
    const opts: Claim[] = [];
    if (evaluateWin(state, s, tile, false)) opts.push({ type: 'win' });
    if (h.ready[s]) return opts;
    const n = countOf(h.hands[s]!, k);
    if (n >= 3) opts.push({ type: 'kong' });
    if (n >= 2) opts.push({ type: 'pung' });
    if (s === nextSeat(discarder)) for (const tiles of chowOptions(h.hands[s]!, k)) opts.push({ type: 'chow', tiles });
    return opts;
  });
}

const sameClaim = (a: Claim, b: Claim): boolean =>
  a.type === b.type && (a.type !== 'chow' || (b.type === 'chow' && a.tiles[0] === b.tiles[0] && a.tiles[1] === b.tiles[1]));

const mustWin = (h: HandState, s: Seat): boolean => h.ready[s]! && h.options[s]!.some((o) => o.type === 'win');

/** Every seat that can claim has answered (or must win, which needs no answer). */
export function allAnswered(state: GameState): boolean {
  const h = state.hand;
  if (!h || h.phase !== 'claims') return false;
  return SEATS.every((s) => h.options[s]!.length === 0 || h.answers[s] !== null || mustWin(h, s));
}

/** The action a ready (敲) seat is forced to take on its turn, if any. */
export function forcedAction(state: GameState): Action | null {
  const h = state.hand;
  if (!h || h.phase !== 'turn' || !h.ready[h.turn] || h.drawn === null) return null;
  const seat = h.turn;
  if (evaluateWin(state, seat, null, true)) return { type: 'selfWin', seat };
  const kong = kongOptions(state, seat)[0];
  if (kong) return { type: 'kong', seat, kind: kong.kind };
  return { type: 'discard', seat, tile: h.drawn };
}

/** Everything `seat` may do now. Discards list one tile per kind. */
export function legalActions(state: GameState, seat: Seat): Action[] {
  const h = state.hand;
  if (state.phase !== 'playing' || !h) return [];
  if (h.phase === 'claims') {
    const opts = h.options[seat]!;
    if (opts.length === 0 || h.answers[seat] !== null) return [];
    const claims: Action[] = opts.map((claim) => ({ type: 'claim', seat, claim }));
    return mustWin(h, seat) ? claims.filter((a) => a.type === 'claim' && a.claim.type === 'win') : [...claims, { type: 'pass', seat }];
  }
  if (h.phase !== 'turn' || h.turn !== seat) return [];
  const forced = forcedAction(state);
  if (forced) return [forced];
  const out: Action[] = [];
  if (evaluateWin(state, seat, null, true)) out.push({ type: 'selfWin', seat });
  for (const k of kongOptions(state, seat)) out.push({ type: 'kong', seat, kind: k.kind });
  const seen = new Set<Kind>();
  for (const t of h.hands[seat]!) {
    const k = kindOf(t);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ type: 'discard', seat, tile: t });
    if (canDeclareReady(state, seat, t)) out.push({ type: 'discard', seat, tile: t, ready: true });
  }
  return out;
}

function canDeclareReady(state: GameState, seat: Seat, tile: TileId): boolean {
  const h = state.hand!;
  if (!state.config.requireReady || h.ready[seat]) return false;
  const rest = h.hands[seat]!.filter((t) => t !== tile);
  return winningKinds(state, seat, rest).length > 0;
}

// ---------- apply ----------

const clone = (h: HandState): HandState => ({
  ...h,
  hands: h.hands.map((x) => [...x]),
  melds: h.melds.map((x) => [...x]),
  flowers: h.flowers.map((x) => [...x]),
  discards: h.discards.map((x) => [...x]),
  ready: [...h.ready],
  mouths: h.mouths.map((x) => [...x]),
  options: h.options.map((x) => [...x]),
  answers: [...h.answers],
  wins: [...h.wins],
});

const removeTiles = (hand: TileId[], tiles: readonly TileId[]): void => {
  for (const t of tiles) {
    const i = hand.indexOf(t);
    if (i < 0) throw new Error(`Tile ${t} not in hand`);
    hand.splice(i, 1);
  }
};

function dealHand(seed: string, dealer: Seat, prevailing: number): HandState {
  const wall = shuffle(seedFromHex(seed));
  const hands: TileId[][] = [[], [], [], []];
  let front = 0;
  const order = [0, 1, 2, 3].map((i) => ((dealer + i) % 4) as Seat);
  for (let r = 0; r < 3; r++) for (const s of order) for (let i = 0; i < 4; i++) hands[s]!.push(wall[front++]!);
  for (const s of order) hands[s]!.push(wall[front++]!);
  hands[dealer]!.push(wall[front++]!);
  // Flower replacement from the back, dealer first, until no starting hand holds a flower.
  const flowers: TileId[][] = [[], [], [], []];
  let back = wall.length;
  let again = true;
  while (again) {
    again = false;
    for (const s of order) {
      const fl = hands[s]!.filter(isFlower);
      if (fl.length === 0) continue;
      again = true;
      hands[s] = hands[s]!.filter((t) => !isFlower(t));
      for (const f of fl) { flowers[s]!.push(f); hands[s]!.push(wall[--back]!); }
    }
  }
  const empty = () => [[], [], [], []] as never[][];
  return {
    seed, dealer, prevailing, wall, front, back, hands, melds: empty(), flowers, discards: empty(),
    ready: [false, false, false, false], mouths: [0, 1, 2, 3].map(() => [0, 0, 0, 0]),
    phase: 'turn', turn: dealer, drawn: null, afterKong: false, lastDiscard: null,
    window: null, options: empty(), answers: [null, null, null, null], wins: [], exhausted: false,
  };
}

function finishHand(state: GameState, h: HandState): GameState {
  const cfg = state.config;
  const scores = [...state.scores];
  for (const w of h.wins) for (const t of w.transfers) { scores[t.from]! -= t.amount; scores[t.to]! += t.amount; }
  let next: Seat = h.dealer;
  const first = h.wins[0];
  if (first) {
    if (cfg.dealerRotation === 'winner-deals') next = first.seat;
    else next = h.wins.some((w) => w.seat === h.dealer) ? h.dealer : nextSeat(h.dealer);
  } else if (cfg.drawnHand === 'deal-passes') next = nextSeat(h.dealer);
  const dealerChanges = state.dealerChanges + (next === h.dealer ? 0 : 1);
  const handNo = state.handNo;
  const broke = cfg.whenBroke === 'end' && scores.some((x) => chipsOf(x, cfg) <= 0);
  const over = broke || ('rounds' in cfg.gameLength ? dealerChanges >= cfg.gameLength.rounds * 4 : handNo >= cfg.gameLength.hands);
  return {
    ...state,
    hand: h,
    scores,
    dealerChanges,
    dealer: next,
    phase: over ? 'over' : 'handOver',
    results: [...state.results, { handNo, dealer: h.dealer, wins: h.wins, exhausted: h.exhausted, nextDealer: next }],
  };
}

export function apply(state: GameState, e: Event): GameState {
  if (e.type === 'HandStarted') {
    const prevailing = Math.floor(state.dealerChanges / 4) % 4;
    return { ...state, phase: 'playing', handNo: state.handNo + 1, dealer: e.dealer, hand: dealHand(e.seed, e.dealer, prevailing) };
  }
  const h = clone(state.hand!);
  switch (e.type) {
    case 'Drew': {
      h.hands[e.seat]!.push(e.tile);
      if (e.replacement) h.back--; else h.front++;
      h.phase = 'turn'; h.turn = e.seat; h.drawn = e.tile;
      if (!e.replacement) h.afterKong = false;
      h.window = null; h.options = [[], [], [], []]; h.answers = [null, null, null, null];
      break;
    }
    case 'FlowerOut': {
      removeTiles(h.hands[e.seat]!, [e.tile]);
      h.flowers[e.seat]!.push(e.tile);
      h.drawn = null;
      break;
    }
    case 'Discarded': {
      removeTiles(h.hands[e.seat]!, [e.tile]);
      h.discards[e.seat]!.push(e.tile);
      if (e.ready) h.ready[e.seat] = true;
      h.lastDiscard = { seat: e.seat, tile: e.tile };
      h.drawn = null; h.afterKong = false;
      h.phase = 'claims';
      h.window = { kind: 'discard', seat: e.seat, tile: e.tile };
      h.options = discardOptions({ ...state, hand: h }, e.seat, e.tile);
      h.answers = [null, null, null, null];
      break;
    }
    case 'ClaimAnswered': {
      h.answers[e.seat] = e.answer;
      break;
    }
    case 'Melded': {
      const m = e.meld;
      const fromHand = m.tiles.filter((t) => t !== h.lastDiscard?.tile);
      removeTiles(h.hands[e.seat]!, fromHand);
      if (m.from !== null) {
        h.discards[m.from]!.pop();
        h.mouths[m.from]![e.seat]!++;
      }
      h.melds[e.seat]!.push(m);
      h.phase = 'turn'; h.turn = e.seat; h.drawn = null; h.afterKong = m.type === 'kong';
      h.window = null; h.options = [[], [], [], []]; h.answers = [null, null, null, null];
      break;
    }
    case 'KongDeclared': {
      const hand = h.hands[e.seat]!;
      if (e.how === 'concealed') {
        const tiles = tilesOfKind(hand, e.kind, 4);
        removeTiles(hand, tiles);
        h.melds[e.seat]!.push({ type: 'kong', kind: e.kind, tiles, from: null, how: 'concealed' });
      } else {
        const tile = tilesOfKind(hand, e.kind, 1)[0]!;
        removeTiles(hand, [tile]);
        const i = h.melds[e.seat]!.findIndex((m) => m.type === 'pung' && m.kind === e.kind);
        const old = h.melds[e.seat]![i]!;
        h.melds[e.seat]![i] = { type: 'kong', kind: e.kind, tiles: [...old.tiles, tile], from: old.from, how: 'added' };
      }
      h.phase = 'turn'; h.turn = e.seat; h.drawn = null; h.afterKong = true;
      h.window = null; h.options = [[], [], [], []]; h.answers = [null, null, null, null];
      break;
    }
    case 'RobWindow': {
      h.phase = 'claims';
      h.window = { kind: 'robKong', seat: e.seat, tile: e.tile };
      h.options = SEATS.map((s) => (s !== e.seat && evaluateWin({ ...state, hand: h }, s, e.tile, false) ? [{ type: 'win' } as Claim] : []));
      h.answers = [null, null, null, null];
      break;
    }
    case 'Won': {
      for (const w of e.wins) {
        const selfDrawn = w.how === 'self';
        const breakdown = evaluateWin({ ...state, hand: h }, w.seat, selfDrawn ? null : w.tile, selfDrawn)!;
        const transfers = settle(w.seat, w.how, w.from, breakdown.perPayer, h.mouths, state.config);
        h.wins.push({ ...w, breakdown, transfers });
      }
      // Show the winning tile in the first winner's hand.
      const first = e.wins[0]!;
      if (first.how !== 'self') {
        h.hands[first.seat]!.push(first.tile);
        if (first.how === 'discard') h.discards[first.from!]!.pop();
        else {
          // Robbed kong: the tile leaves the kong player's hand.
          removeTiles(h.hands[first.from!]!, [first.tile]);
        }
      }
      h.phase = 'ended'; h.window = null; h.options = [[], [], [], []];
      return finishHand(state, h);
    }
    case 'HandExhausted': {
      h.exhausted = true; h.phase = 'ended'; h.window = null; h.options = [[], [], [], []];
      return finishHand(state, h);
    }
  }
  return { ...state, hand: h };
}

export function replay(events: readonly Event[], config: Partial<RulesConfig> = {}): GameState {
  return events.reduce(apply, initialGame(config));
}

// ---------- decide ----------

/** Emits events into a working copy, so later checks see earlier effects. */
class Emitter {
  events: Event[] = [];
  constructor(public state: GameState) {}
  emit(e: Event): void {
    this.events.push(e);
    this.state = apply(this.state, e);
  }
  get hand(): HandState { return this.state.hand!; }
  /** Draws for `seat` (front, or back for a replacement), replacing flowers, or ends the hand on an empty wall. */
  draw(seat: Seat, replacement: boolean): void {
    let fromBack = replacement;
    for (;;) {
      if (tilesLeft(this.hand, this.state.config) <= 0) { this.emit({ type: 'HandExhausted' }); return; }
      const h = this.hand;
      const tile = fromBack ? h.wall[h.back - 1]! : h.wall[h.front]!;
      this.emit({ type: 'Drew', seat, tile, replacement: fromBack });
      if (!isFlower(tile)) return;
      this.emit({ type: 'FlowerOut', seat, tile });
      fromBack = true;
    }
  }
}

export function decide(state: GameState, action: Action): Decision {
  const cfg = state.config;
  if (action.type === 'startHand') {
    if (state.phase !== 'waiting' && state.phase !== 'handOver') return fail('phase', 'A hand is already being played.');
    if (!/^[0-9a-f]{32}$/i.test(action.seed)) return fail('seed', 'The seed must be 32 hex characters.');
    const dealer = state.handNo === 0 ? (Math.floor(rng(seedFromHex(action.seed))() * 4) as Seat) : state.dealer;
    return { ok: true, events: [{ type: 'HandStarted', seed: action.seed, dealer }] };
  }
  const h = state.hand;
  if (state.phase !== 'playing' || !h) return fail('phase', 'No hand is being played.');
  const out = new Emitter(state);

  switch (action.type) {
    case 'discard': {
      const { seat, tile } = action;
      if (h.phase !== 'turn' || h.turn !== seat) return fail('not-your-turn', "It isn't your turn.");
      if (!h.hands[seat]!.includes(tile)) return fail('illegal', "You don't hold that tile.");
      const forced = forcedAction(state);
      if (forced && !(forced.type === 'discard' && forced.tile === tile && !action.ready)) {
        return fail('ready-locked', forced.type === 'discard' ? 'After 敲 you must discard the tile you drew.' : forced.type === 'selfWin' ? 'After 敲 you must take the win.' : 'After 敲 you must kong the fourth tile.');
      }
      if (action.ready && !canDeclareReady(state, seat, tile)) return fail('not-ready', 'Your hand is not one tile from winning after that discard.');
      out.emit({ type: 'Discarded', seat, tile, ready: !!action.ready });
      return { ok: true, events: out.events };
    }
    case 'kong': {
      const { seat, kind } = action;
      if (h.phase !== 'turn' || h.turn !== seat) return fail('not-your-turn', "It isn't your turn.");
      const opt = kongOptions(state, seat).find((o) => o.kind === kind);
      if (!opt) return fail('illegal', "You can't kong that now.");
      if (opt.how === 'added' && cfg.robKong) {
        const tile = tilesOfKind(h.hands[seat]!, kind, 1)[0]!;
        const robbers = SEATS.some((s) => s !== seat && evaluateWin(state, s, tile, false));
        if (robbers) { out.emit({ type: 'RobWindow', seat, tile }); return { ok: true, events: out.events }; }
      }
      out.emit({ type: 'KongDeclared', seat, kind, how: opt.how });
      out.draw(seat, true);
      return { ok: true, events: out.events };
    }
    case 'selfWin': {
      const { seat } = action;
      if (h.phase !== 'turn' || h.turn !== seat) return fail('not-your-turn', "It isn't your turn.");
      if (!evaluateWin(state, seat, null, true)) return fail('not-a-win', cfg.requireReady && !h.ready[seat] ? 'You must 敲 before you can win.' : "That hand doesn't win.");
      const tile = h.drawn ?? h.hands[seat]![h.hands[seat]!.length - 1]!;
      out.emit({ type: 'Won', wins: [{ seat, how: 'self', from: null, tile }] });
      return { ok: true, events: out.events };
    }
    case 'claim':
    case 'pass': {
      const { seat } = action;
      if (h.phase !== 'claims') return fail('window-closed', 'There is nothing to claim now.');
      if (h.answers[seat] !== null) return fail('answered', 'You already answered.');
      const opts = h.options[seat]!;
      if (opts.length === 0) return fail('illegal', 'You have no claim on that tile.');
      if (action.type === 'pass') {
        if (mustWin(h, seat)) return fail('ready-locked', 'After 敲 you cannot pass on a winning tile.');
        out.emit({ type: 'ClaimAnswered', seat, answer: 'pass' });
      } else {
        const c = action.claim;
        if (!opts.some((o) => sameClaim(o, c))) {
          if (c.type === 'chow' && seat !== nextSeat(h.window!.seat)) return fail('illegal', '吃 only from the player before you.');
          return fail('illegal', "You can't make that claim.");
        }
        out.emit({ type: 'ClaimAnswered', seat, answer: c });
      }
      return { ok: true, events: out.events };
    }
    case 'closeClaims': {
      if (h.phase !== 'claims' || !h.window) return fail('window-closed', 'No claim window is open.');
      const w = h.window;
      const answer = (s: Seat): Claim | 'pass' => h.answers[s] ?? (mustWin(h, s) ? { type: 'win' } : 'pass');
      const order = [1, 2, 3].map((i) => ((w.seat + i) % 4) as Seat);
      const winners = order.filter((s) => { const a = answer(s); return a !== 'pass' && a.type === 'win'; });
      if (winners.length > 0) {
        const chosen = cfg.multipleWins === 'first' ? [winners[0]!] : winners;
        out.emit({ type: 'Won', wins: chosen.map((s) => ({ seat: s, how: w.kind === 'robKong' ? 'robbed' : 'discard', from: w.seat, tile: w.tile })) });
        return { ok: true, events: out.events };
      }
      if (w.kind === 'robKong') {
        out.emit({ type: 'KongDeclared', seat: w.seat, kind: kindOf(w.tile), how: 'added' });
        out.draw(w.seat, true);
        return { ok: true, events: out.events };
      }
      const k = kindOf(w.tile);
      for (const s of order) {
        const a = answer(s);
        if (a === 'pass' || (a.type !== 'pung' && a.type !== 'kong')) continue;
        const n = a.type === 'kong' ? 3 : 2;
        const tiles = [...tilesOfKind(h.hands[s]!, k, n), w.tile];
        out.emit({ type: 'Melded', seat: s, meld: a.type === 'kong' ? { type: 'kong', kind: k, tiles, from: w.seat, how: 'exposed' } : { type: 'pung', kind: k, tiles, from: w.seat } });
        if (a.type === 'kong') out.draw(s, true);
        return { ok: true, events: out.events };
      }
      const nxt = nextSeat(w.seat);
      const a = answer(nxt);
      if (a !== 'pass' && a.type === 'chow') {
        const kinds = [k, kindOf(a.tiles[0]), kindOf(a.tiles[1])].sort((x, y) => x - y);
        out.emit({ type: 'Melded', seat: nxt, meld: { type: 'chow', kind: kinds[0]!, tiles: [...a.tiles, w.tile], from: w.seat } });
        return { ok: true, events: out.events };
      }
      out.draw(nxt, false);
      return { ok: true, events: out.events };
    }
  }
}

/** Decides and applies, throwing on a rule error. Handy for tests, bots and simulations. */
export function act(state: GameState, action: Action): GameState {
  const d = decide(state, action);
  if (!d.ok) throw new Error(`${d.error.code}: ${d.error.message}`);
  return d.events.reduce(apply, state);
}
