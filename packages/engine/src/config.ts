/** Rules config and the two presets. See ADR 0012 and SPEC.md "Rules questions (answered)". */
export type PatternName =
  | 'menqing' // 门清
  | 'gangkai' // 杠开
  | 'dadiaoche' // 大吊车
  | 'hunyise' // 混一色
  | 'pengpenghu' // 碰碰胡
  | 'qingyise' // 清一色
  | 'hunpeng' // 混碰
  | 'qingpeng' // 清碰
  | 'quanfeng' // 全风向 / 风碰
  | 'luanfeng'; // 乱风向

export type PatternValue = { times: number } | { lezi: number };

export type FlowerValues = {
  flowerTile: number;
  windPung: number; windConcealedPung: number;
  dragonPung: number; dragonConcealedPung: number;
  suitExposedKong: number; suitConcealedKong: number;
  windExposedKong: number; windConcealedKong: number;
  dragonExposedKong: number; dragonConcealedKong: number;
};

export type RulesConfig = {
  preset: 'qinghunpeng' | 'qiaoma';
  /** Patterns a hand must show to win; 'any' allows any standard hand. 清混碰 limits this to the big patterns. */
  allowedWins: PatternName[] | 'any';
  /** 敲麻: a seat must declare ready (敲) before it can win. */
  requireReady: boolean;
  luanFengXiang: boolean;
  /** Lobby setting: another player may win on a tile added to an exposed pung (抢杠胡). */
  robKong: boolean;
  multipleWins: 'first' | 'all';
  /** Lobby setting: tiles kept back at the end of the wall. */
  reservedTiles: 0 | 16;
  flowerValues: FlowerValues;
  baseFlowers: number;
  /** A win whose sources (before base flowers) count zero is worth this instead (无花果). */
  noFlowerValue: number;
  patterns: Record<PatternName, PatternValue>;
  leziFlowers: number;
  leziCap: 1 | 2;
  discardPays: 'discarder' | 'all-discarder-double';
  liability: 'big' | 'small';
  mouthsForLiability: number;
  dealerRotation: 'winner-deals' | 'next-unless-dealer-wins';
  drawnHand: 'dealer-stays' | 'deal-passes';
  gameLength: { rounds: number } | { hands: number };
  /** Lobby setting: play chips every seat starts with (SPEC "Play chips", ADR 0019). They have no real value. */
  startingChips: number;
  /** Lobby setting: once a seat has no chips left, end the game after that hand, or play on to the normal end. */
  whenBroke: 'end' | 'play-on';
  claimWindowMs: { min: number; max: number };
};

const BIG_PATTERNS: PatternName[] = ['hunyise', 'qingyise', 'pengpenghu', 'hunpeng', 'qingpeng', 'quanfeng', 'luanfeng'];

const BASE: Omit<RulesConfig, 'preset' | 'allowedWins' | 'requireReady'> = {
  luanFengXiang: true,
  robKong: true,
  multipleWins: 'first',
  reservedTiles: 0,
  flowerValues: {
    flowerTile: 1,
    windPung: 1, windConcealedPung: 2,
    dragonPung: 2, dragonConcealedPung: 3,
    suitExposedKong: 1, suitConcealedKong: 2,
    windExposedKong: 3, windConcealedKong: 4,
    dragonExposedKong: 4, dragonConcealedKong: 5,
  },
  baseFlowers: 2,
  noFlowerValue: 10,
  patterns: {
    menqing: { times: 2 },
    gangkai: { times: 2 },
    dadiaoche: { times: 2 },
    hunyise: { times: 2 },
    pengpenghu: { times: 2 },
    qingyise: { lezi: 1 },
    hunpeng: { lezi: 1 },
    qingpeng: { lezi: 2 },
    quanfeng: { lezi: 2 },
    luanfeng: { lezi: 2 },
  },
  leziFlowers: 20,
  leziCap: 1,
  discardPays: 'discarder',
  liability: 'big',
  mouthsForLiability: 3,
  dealerRotation: 'winner-deals',
  drawnHand: 'dealer-stays',
  gameLength: { rounds: 4 },
  startingChips: 1000,
  whenBroke: 'end',
  claimWindowMs: { min: 2500, max: 10000 },
};

export const QINGHUNPENG: RulesConfig = { ...BASE, preset: 'qinghunpeng', allowedWins: BIG_PATTERNS, requireReady: false };
export const QIAOMA: RulesConfig = { ...BASE, preset: 'qiaoma', allowedWins: 'any', requireReady: true };

/** A full config from a preset plus lobby overrides. */
export function makeConfig(overrides: Partial<RulesConfig> = {}): RulesConfig {
  const preset = overrides.preset === 'qiaoma' ? QIAOMA : QINGHUNPENG;
  return { ...preset, ...overrides };
}
