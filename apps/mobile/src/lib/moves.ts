/** Turns the engine's legal actions for this seat into the buttons the play screen shows. */
import { isFlower, kindOf, type Action, type Kind, type PatternName, type SeatView, type TileId } from '@shanghai/engine';
import type { ClientMessage } from '@shanghai/protocol';

export type Outgoing = Exclude<ClientMessage, { t: 'hello' }>;

export type Moves = {
  /** Kinds this seat may discard now (any copy of the kind will do). */
  discards: Set<Kind>;
  /** Kinds this seat may discard without declaring 敲. */
  plain: Set<Kind>;
  /** Kinds whose discard may also declare 敲 (ready). */
  readyDiscards: Set<Kind>;
  selfWin: boolean;
  kongs: Kind[];
  claimWin: boolean;
  claimKong: boolean;
  claimPung: boolean;
  chows: [TileId, TileId][];
  pass: boolean;
};

export function movesFrom(legal: readonly Action[]): Moves {
  const m: Moves = { discards: new Set(), plain: new Set(), readyDiscards: new Set(), selfWin: false, kongs: [], claimWin: false, claimKong: false, claimPung: false, chows: [], pass: false };
  for (const a of legal) {
    switch (a.type) {
      case 'discard': {
        const k = kindOf(a.tile);
        m.discards.add(k);
        if (a.ready) m.readyDiscards.add(k);
        else m.plain.add(k);
        break;
      }
      case 'selfWin':
        m.selfWin = true;
        break;
      case 'kong':
        if (!m.kongs.includes(a.kind)) m.kongs.push(a.kind);
        break;
      case 'claim':
        if (a.claim.type === 'win') m.claimWin = true;
        else if (a.claim.type === 'kong') m.claimKong = true;
        else if (a.claim.type === 'pung') m.claimPung = true;
        else m.chows.push(a.claim.tiles);
        break;
      case 'pass':
        m.pass = true;
        break;
    }
  }
  // Show one chow button per distinct pair of kinds.
  const seen = new Set<string>();
  m.chows = m.chows.filter(([a, b]) => {
    const key = `${kindOf(a)}-${kindOf(b)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return m;
}

/** Whether this tile may be discarded now. */
export const canDiscard = (m: Moves, t: TileId) => !isFlower(t) && m.discards.has(kindOf(t));

export const hasClaim = (m: Moves) => m.claimWin || m.claimKong || m.claimPung || m.chows.length > 0;

export const PATTERN_ZH: Record<PatternName, string> = {
  menqing: '门清', gangkai: '杠开', dadiaoche: '大吊车', hunyise: '混一色', pengpenghu: '碰碰胡', qingyise: '清一色',
  hunpeng: '混碰', qingpeng: '清碰', quanfeng: '全风向', luanfeng: '乱风向',
};

/** Sorts a hand for display: suits in order, then winds and dragons; flowers never stay in a hand. */
export function sortForDisplay(tiles: readonly TileId[]): TileId[] {
  return [...tiles].filter((t) => !isFlower(t)).sort((a, b) => kindOf(a) - kindOf(b) || a - b);
}

/** The seat's position on screen, counted from this phone's seat: 0 me, 1 right (next to play), 2 across, 3 left. */
export const relative = (seat: number, me: number) => (seat - me + 4) % 4;

export const WIND_ZH = ['东', '南', '西', '北'];

/** The wind a seat sits in this hand: the dealer is East. */
export const seatWind = (seat: number, dealer: number) => (seat - dealer + 4) % 4;

/** Which mahjong-aware reaction a change of view calls for, if any (once a hand each, tracked by the caller). */
export function reactionFor(prev: SeatView | undefined, next: SeatView): 'twoMouths' | 'kongBloom' | 'fedWin' | 'lezi' | 'drawn' | null {
  const res = next.lastResult;
  if (res && prev?.lastResult?.handNo !== res.handNo && next.phase !== 'playing') {
    if (res.exhausted) return 'drawn';
    const w = res.wins[0];
    if (w?.breakdown.lezi) return 'lezi';
    if (w?.breakdown.patterns.includes('gangkai')) return 'kongBloom';
    if (w?.how === 'discard') return 'fedWin';
    return null;
  }
  const count = (v: SeatView | undefined) => (v?.hand?.mouths ?? []).flat().filter((n) => n >= 2).length;
  if (next.hand && count(next) > count(prev)) return 'twoMouths';
  return null;
}
