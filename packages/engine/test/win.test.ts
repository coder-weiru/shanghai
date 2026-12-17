import { describe, expect, it } from 'vitest';
import { isStandardShape, splits } from '../src/win.js';
import { countsOf } from './helpers.js';

describe('Winning hands: standard shape', () => {
  it('accepts four sets and a pair', () => {
    expect(isStandardShape(countsOf('123m456m789s111p22z'), 4)).toBe(true);
  });
  it('rejects seven pairs (七小对)', () => {
    expect(isStandardShape(countsOf('1133m5577s99p1122z'), 4)).toBe(false);
  });
  it('rejects a near miss', () => {
    expect(isStandardShape(countsOf('123m456m789s112p22z'), 4)).toBe(false);
  });
  it('counts melds: one shown set leaves three sets and a pair', () => {
    expect(isStandardShape(countsOf('123m456m789s55z'), 3)).toBe(true);
  });
  it('finds every split of an ambiguous hand', () => {
    const all = splits(countsOf('111222333m789s55p'), 4);
    const shapes = all.map((s) => s.sets.map((x) => x.type).sort().join());
    expect(shapes).toContain('chow,chow,chow,chow');
    expect(shapes).toContain('chow,pung,pung,pung');
  });
});
