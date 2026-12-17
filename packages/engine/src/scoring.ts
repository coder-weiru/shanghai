/**
 * What a winning hand is worth: patterns, flower counting, multipliers and the 勒子 cap. See ADR 0013 and
 * SPEC.md "Counting flowers", "勒子 / 辣子 and the cap", and Rules questions 8 and 9.
 */
import type { PatternName, RulesConfig } from './config.js';
import { isDragon, isHonor, isWind, kindName, suitIndex, KIND_COUNT, type Kind, type Seat, type TileId } from './tiles.js';
import { splits, type Split } from './win.js';

export type Meld = {
  type: 'chow' | 'pung' | 'kong';
  /** A chow's lowest kind; otherwise the kind of all its tiles. */
  kind: Kind;
  tiles: TileId[];
  /** The seat that fed it, or null for a concealed kong. */
  from: Seat | null;
  /** Kongs only. */
  how?: 'exposed' | 'added' | 'concealed';
};

export type WinInput = {
  /** Concealed counts per kind, including the winning tile. */
  concealed: readonly number[];
  melds: readonly Meld[];
  flowerCount: number;
  winKind: Kind;
  selfDrawn: boolean;
  /** Won on the replacement tile after a kong. */
  afterKong: boolean;
};

export type Breakdown = {
  items: { source: string; flowers: number }[];
  /** Sum of the items (before base flowers). */
  sources: number;
  /** Flowers after base flowers, or the 无花果 value. */
  flowers: number;
  patterns: PatternName[];
  multiplier: number;
  /** Set when a fixed 勒子 pattern decided the value. */
  lezi: number | null;
  /** What each paying player owes, after the cap. */
  perPayer: number;
};

/** The patterns a split (or null for an all-honours hand with no standard shape) shows. */
export function patternsOf(split: Split | null, input: WinInput): PatternName[] {
  const kinds = new Set<Kind>();
  input.concealed.forEach((n, k) => n > 0 && kinds.add(k));
  for (const m of input.melds) {
    kinds.add(m.kind);
    if (m.type === 'chow') { kinds.add(m.kind + 1); kinds.add(m.kind + 2); }
  }
  const suits = new Set<number>();
  let honor = false;
  for (const k of kinds) isHonor(k) ? (honor = true) : suits.add(suitIndex(k));
  const out: PatternName[] = [];
  if (suits.size === 0) {
    out.push(split ? 'quanfeng' : 'luanfeng');
  } else if (split) {
    const pengpeng = split.sets.every((s) => s.type === 'pung') && input.melds.every((m) => m.type !== 'chow');
    const qing = suits.size === 1 && !honor;
    const hun = suits.size === 1 && honor;
    if (qing && pengpeng) out.push('qingpeng');
    else if (hun && pengpeng) out.push('hunpeng');
    else {
      if (qing) out.push('qingyise');
      if (hun) out.push('hunyise');
      if (pengpeng) out.push('pengpenghu');
    }
  }
  if (input.melds.every((m) => m.type === 'kong' && m.how === 'concealed')) out.push('menqing');
  if (split && input.melds.length === 4 && split.pair === input.winKind) out.push('dadiaoche');
  if (input.selfDrawn && input.afterKong) out.push('gangkai');
  return out;
}

function flowerItems(split: Split | null, input: WinInput, cfg: RulesConfig): { source: string; flowers: number }[] {
  const v = cfg.flowerValues;
  const items: { source: string; flowers: number }[] = [];
  if (input.flowerCount > 0) items.push({ source: `Flower tiles x${input.flowerCount}`, flowers: input.flowerCount * v.flowerTile });
  for (const m of input.melds) {
    const name = kindName(m.kind);
    if (m.type === 'pung') {
      if (isWind(m.kind)) items.push({ source: `${name} pung`, flowers: v.windPung });
      if (isDragon(m.kind)) items.push({ source: `${name} pung`, flowers: v.dragonPung });
    } else if (m.type === 'kong') {
      const concealed = m.how === 'concealed';
      const f = isWind(m.kind)
        ? (concealed ? v.windConcealedKong : v.windExposedKong)
        : isDragon(m.kind)
          ? (concealed ? v.dragonConcealedKong : v.dragonExposedKong)
          : (concealed ? v.suitConcealedKong : v.suitExposedKong);
      items.push({ source: `${name} ${concealed ? 'concealed kong' : 'kong'}`, flowers: f });
    }
  }
  if (split) {
    for (const s of split.sets) {
      if (s.type !== 'pung' || !isHonor(s.kind)) continue;
      // A pung completed by someone's discard counts as shown, not concealed.
      const shown = !input.selfDrawn && s.kind === input.winKind;
      const name = kindName(s.kind);
      if (isWind(s.kind)) items.push({ source: `${name} ${shown ? 'pung' : 'concealed pung'}`, flowers: shown ? v.windPung : v.windConcealedPung });
      else items.push({ source: `${name} ${shown ? 'pung' : 'concealed pung'}`, flowers: shown ? v.dragonPung : v.dragonConcealedPung });
    }
  } else {
    // 乱风向: count any honour triples in hand as concealed pungs.
    for (let k = 27; k < KIND_COUNT; k++) {
      if ((input.concealed[k] ?? 0) >= 3) {
        items.push({ source: `${kindName(k)} concealed pung`, flowers: isWind(k) ? v.windConcealedPung : v.dragonConcealedPung });
      }
    }
  }
  return items;
}

function value(split: Split | null, input: WinInput, cfg: RulesConfig): Breakdown {
  const patterns = patternsOf(split, input);
  const items = flowerItems(split, input, cfg);
  const sources = items.reduce((a, i) => a + i.flowers, 0);
  const flowers = sources === 0 ? cfg.noFlowerValue : sources + cfg.baseFlowers;
  const cap = cfg.leziCap * cfg.leziFlowers;
  let fixed = 0;
  let multiplier = 1;
  for (const p of patterns) {
    const pv = cfg.patterns[p];
    if ('lezi' in pv) fixed = Math.max(fixed, pv.lezi);
    else multiplier *= pv.times;
  }
  if (fixed > 0) {
    const lezi = Math.min(fixed, cfg.leziCap);
    return { items, sources, flowers, patterns, multiplier: 1, lezi, perPayer: lezi * cfg.leziFlowers };
  }
  return { items, sources, flowers, patterns, multiplier, lezi: null, perPayer: Math.min(flowers * multiplier, cap) };
}

/** True if the patterns satisfy the rule set (清混碰 allows only the big patterns). */
export function allowedBy(patterns: readonly PatternName[], cfg: RulesConfig): boolean {
  return cfg.allowedWins === 'any' || patterns.some((p) => (cfg.allowedWins as PatternName[]).includes(p));
}

/** The best reading of a winning hand under the rules, or null if it doesn't win. */
export function scoreWin(input: WinInput, cfg: RulesConfig): Breakdown | null {
  const need = 4 - input.melds.length;
  const candidates: (Split | null)[] = splits(input.concealed, need);
  const allHonours = input.concealed.every((n, k) => n === 0 || isHonor(k)) && input.melds.every((m) => isHonor(m.kind));
  const total = input.concealed.reduce((a, b) => a + b, 0);
  if (cfg.luanFengXiang && allHonours && total === need * 3 + 2 && candidates.length === 0) candidates.push(null);
  let best: Breakdown | null = null;
  for (const s of candidates) {
    const b = value(s, input, cfg);
    if (!allowedBy(b.patterns, cfg)) continue;
    if (!best || b.perPayer > best.perPayer) best = b;
  }
  return best;
}
