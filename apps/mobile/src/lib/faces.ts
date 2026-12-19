/** How a tile's face reads: the marks never change between worlds (SPEC "Tiles in each world"). */
import { flowerOf, FLOWERS, isFlower, kindOf, rankOf, suitIndex, type Kind, type TileId } from '@shanghai/engine';
import type { TileStyle } from './worlds';

/** `suit` 1 (条) or 2 (筒) with `rank` means the face is drawn as bamboo or circles (components/TileArt). */
export type Face = { main: string; sub: string; ink: keyof TileStyle['ink']; flower?: number; suit?: 1 | 2; rank?: number };

const NUMERALS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
const SUITS = ['万', '条', '筒'] as const;
const INKS = ['characters', 'bamboo', 'dots'] as const;
const WINDS = ['东', '南', '西', '北'];
const FLOWER_ZH = ['春', '夏', '秋', '冬', '梅', '兰', '竹', '菊'];

export function kindFace(k: Kind): Face {
  if (k < 27) {
    const s = suitIndex(k);
    const r = rankOf(k);
    return { main: s === 0 ? NUMERALS[r - 1]! : String(r), sub: SUITS[s]!, ink: INKS[s]!, ...(s > 0 ? { suit: s as 1 | 2, rank: r } : {}) };
  }
  if (k < 31) return { main: WINDS[k - 27]!, sub: '', ink: 'honor' };
  if (k === 31) return { main: '中', sub: '', ink: 'red' };
  if (k === 32) return { main: '发', sub: '', ink: 'green' };
  return { main: '白', sub: '', ink: 'white' };
}

export function tileFace(t: TileId): Face {
  if (isFlower(t)) {
    const i = FLOWERS.indexOf(flowerOf(t));
    return { main: FLOWER_ZH[i]!, sub: '', ink: 'flower', flower: i };
  }
  return kindFace(kindOf(t));
}

/** The words a screen reader says for a tile. */
export function tileLabel(t: TileId): string {
  const f = tileFace(t);
  return `${f.main}${f.sub}`;
}
