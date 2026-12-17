/**
 * The 144 tiles. See SPEC.md "Tiles (144)".
 *
 * A tile id is a number 0..143. Ids 0..135 are the 34 kinds four times each (kind = id >> 2); ids 136..143 are
 * the eight flowers, one each. Kinds: 0-8 万 (characters), 9-17 条 (bamboo), 18-26 筒 (dots), 27-30 winds
 * (East, South, West, North), 31-33 dragons (Red 中, Green 发, White 白).
 */
export type TileId = number;
export type Kind = number;
export type Seat = 0 | 1 | 2 | 3;

export const SEATS: readonly Seat[] = [0, 1, 2, 3];
export const nextSeat = (s: Seat): Seat => ((s + 1) % 4) as Seat;
export const prevSeat = (s: Seat): Seat => ((s + 3) % 4) as Seat;

export const TILE_COUNT = 144;
export const KIND_COUNT = 34;
export const FIRST_FLOWER = 136;

export type SuitName = 'm' | 's' | 'p';
export const SUITS: readonly SuitName[] = ['m', 's', 'p'];
export const WINDS = ['E', 'S', 'W', 'N'] as const;
export type Wind = (typeof WINDS)[number];
export const DRAGONS = ['R', 'G', 'Wh'] as const;
export const FLOWERS = ['spring', 'summer', 'autumn', 'winter', 'plum', 'orchid', 'bamboo', 'chrysanthemum'] as const;
export type FlowerName = (typeof FLOWERS)[number];

export const isFlower = (t: TileId): boolean => t >= FIRST_FLOWER;
export const kindOf = (t: TileId): Kind => {
  if (isFlower(t)) throw new Error(`Flower ${t} has no kind`);
  return t >> 2;
};
export const flowerOf = (t: TileId): FlowerName => FLOWERS[t - FIRST_FLOWER]!;

export const isSuitKind = (k: Kind): boolean => k < 27;
export const isHonor = (k: Kind): boolean => k >= 27;
export const isWind = (k: Kind): boolean => k >= 27 && k <= 30;
export const isDragon = (k: Kind): boolean => k >= 31;
/** Suit index 0 (万), 1 (条), 2 (筒) for a suit kind. */
export const suitIndex = (k: Kind): number => Math.floor(k / 9);
/** 1..9 for a suit kind. */
export const rankOf = (k: Kind): number => (k % 9) + 1;
export const windKind = (w: number): Kind => 27 + w;

const SUIT_ZH = ['万', '条', '筒'];
const HONOR_ZH = ['东', '南', '西', '北', '中', '发', '白'];
const HONOR_EN = ['East', 'South', 'West', 'North', 'Red', 'Green', 'White'];
const SUIT_EN = ['characters', 'bamboo', 'dots'];

/** Short name, e.g. "5条", "东", "中". */
export function kindName(k: Kind): string {
  return isHonor(k) ? HONOR_ZH[k - 27]! : `${rankOf(k)}${SUIT_ZH[suitIndex(k)]}`;
}
/** English name, e.g. "5 bamboo", "East wind", "Red dragon". */
export function kindNameEn(k: Kind): string {
  if (isWind(k)) return `${HONOR_EN[k - 27]} wind`;
  if (isDragon(k)) return `${HONOR_EN[k - 27]} dragon`;
  return `${rankOf(k)} ${SUIT_EN[suitIndex(k)]}`;
}
export function tileName(t: TileId): string {
  return isFlower(t) ? `F:${flowerOf(t)}` : kindName(kindOf(t));
}

/** All 144 tile ids in order. */
export function allTiles(): TileId[] {
  return Array.from({ length: TILE_COUNT }, (_, i) => i);
}

/** Counts per kind (length 34) for a list of non-flower tiles. */
export function countKinds(tiles: readonly TileId[]): number[] {
  const c = new Array<number>(KIND_COUNT).fill(0);
  for (const t of tiles) c[kindOf(t)]!++;
  return c;
}

/** Sort for display: by kind, then id. */
export function sortTiles(tiles: readonly TileId[]): TileId[] {
  return [...tiles].sort((a, b) => a - b);
}
