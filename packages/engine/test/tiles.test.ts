import { describe, expect, it } from 'vitest';
import { allTiles, countKinds, isFlower, kindName, kindOf } from '../src/tiles.js';
import { shuffle, seedFromHex } from '../src/shuffle.js';
import { SEED } from './helpers.js';

describe('Tiles (144)', () => {
  it('has 34 kinds four times each and 8 flowers', () => {
    const all = allTiles();
    expect(all).toHaveLength(144);
    expect(all.filter(isFlower)).toHaveLength(8);
    expect(countKinds(all.filter((t) => !isFlower(t))).every((n) => n === 4)).toBe(true);
  });
  it('names kinds', () => {
    expect(kindName(kindOf(4 * 4))).toBe('5万');
    expect(kindName(27)).toBe('东');
    expect(kindName(31)).toBe('中');
    expect(kindName(9 + 2)).toBe('3条');
  });
});

describe('Shuffle', () => {
  it('is a permutation and deterministic for a seed', () => {
    const a = shuffle(seedFromHex(SEED));
    expect([...a].sort((x, y) => x - y)).toEqual(allTiles());
    expect(shuffle(seedFromHex(SEED))).toEqual(a);
    expect(shuffle(seedFromHex('ff' + SEED.slice(2)))).not.toEqual(a);
  });
});
