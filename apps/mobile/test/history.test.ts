import { describe, expect, it } from 'vitest';
import type { FinishedHand, Seat } from '@shanghai/engine';
import { handTitle, outcomeLines, signed } from '../src/lib/history';

const names = ['Ann', 'Bob', 'Cat', 'Dan'];
const nameOf = (s: Seat) => names[s]!;
const hand = (wins: Partial<FinishedHand['wins'][number]>[]): FinishedHand =>
  ({ handNo: 3, dealer: 1, prevailing: 0, exhausted: wins.length === 0, wins, deltas: [0, 0, 0, 0], hands: [], melds: [], flowers: [] }) as unknown as FinishedHand;

describe('history lines', () => {
  it('titles a hand with its number, round and dealer', () => {
    expect(handTitle(hand([]), 'en', nameOf)).toBe('Hand 3 · 东 wind round · dealer Bob');
    expect(handTitle(hand([]), 'zh', nameOf)).toBe('第3局 · 东风圈 · 庄家 Bob');
  });

  it('says who won and how, or that nobody did', () => {
    expect(outcomeLines(hand([]), 'en', nameOf)).toEqual(['Drawn hand: nobody won']);
    expect(outcomeLines(hand([{ seat: 2, how: 'self', from: null }]), 'en', nameOf)).toEqual(['Cat won, self-drawn']);
    expect(outcomeLines(hand([{ seat: 0, how: 'discard', from: 3 }]), 'zh', nameOf)).toEqual(['Ann 胡 · 放炮 · Dan']);
  });

  it('signs score changes', () => {
    expect([signed(12), signed(-4), signed(0)]).toEqual(['+12', '-4', '0']);
  });
});

import { chipBalance, chipText } from '../src/lib/chips';

describe('play chips', () => {
  it('shows balances with separators and a sign below zero', () => {
    expect(chipText(chipBalance(250, 1000))).toBe('🀄 1,250');
    expect(chipText(chipBalance(-1040, 1000))).toBe('🀄 -40');
    expect(chipBalance(0, undefined)).toBe(1000);
  });
});
