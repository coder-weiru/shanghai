import { describe, expect, it } from 'vitest';
import { makeConfig } from '../src/config.js';
import { liableFor, settle } from '../src/settle.js';

const zero = () => [0, 1, 2, 3].map(() => [0, 0, 0, 0]);

describe('Settling a hand', () => {
  const cfg = makeConfig();
  it('自摸: each of the other three pays', () => {
    const t = settle(0, 'self', null, 8, zero(), cfg);
    expect(t.map((x) => [x.from, x.amount])).toEqual([[1, 8], [2, 8], [3, 8]]);
  });
  it('点炮: only the discarder pays (Rules question 10)', () => {
    expect(settle(0, 'discard', 2, 8, zero(), cfg)).toEqual([{ from: 2, to: 0, amount: 8, reason: 'discard' }]);
  });
  it('can make all three pay with the discarder paying double', () => {
    const t = settle(0, 'discard', 2, 8, zero(), makeConfig({ discardPays: 'all-discarder-double' }));
    expect(t.map((x) => [x.from, x.amount])).toEqual([[1, 8], [2, 16], [3, 8]]);
  });
  it('transfers sum to the winner', () => {
    const t = settle(3, 'self', null, 5, zero(), cfg);
    expect(t.every((x) => x.to === 3)).toBe(true);
  });
});

describe('Three mouths (三口包)', () => {
  const fed = () => { const m = zero(); m[1]![0] = 3; return m; };
  it('makes the feeder liable at 3 mouths, not 2', () => {
    const m = zero(); m[1]![0] = 2;
    expect(liableFor(0, m, makeConfig())).toBeNull();
    expect(liableFor(0, fed(), makeConfig())).toBe(1);
  });
  it('大包: the liable player pays all three shares of a 自摸', () => {
    expect(settle(0, 'self', null, 10, fed(), makeConfig())).toEqual([{ from: 1, to: 0, amount: 30, reason: 'liable' }]);
  });
  it('小包: the liable player pays their own share plus one other', () => {
    const t = settle(0, 'self', null, 10, fed(), makeConfig({ liability: 'small' }));
    expect(t.map((x) => [x.from, x.amount])).toEqual([[1, 20], [3, 10]]);
  });
  it('a discard win is paid by the liable player in place of the discarder', () => {
    expect(settle(0, 'discard', 3, 10, fed(), makeConfig())).toEqual([{ from: 1, to: 0, amount: 10, reason: 'liable' }]);
  });
});
