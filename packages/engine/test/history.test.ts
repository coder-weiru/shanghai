import { describe, expect, it } from 'vitest';
import type { Event } from '../src/game.js';
import { finishedHands } from '../src/history.js';
import { playGame } from './sim.js';

describe('finished hands', () => {
  it('lists every hand of a game with score changes that add up', () => {
    const log: Event[] = [];
    const s = playGame(new Uint8Array(16).fill(9), { preset: 'qiaoma', gameLength: { hands: 4 } }, undefined, 200_000, undefined, log);
    const hands = finishedHands(log, { preset: 'qiaoma', gameLength: { hands: 4 } });
    expect(hands.map((h) => h.handNo)).toEqual(s.results.map((r) => r.handNo));
    hands.forEach((h) => expect(h.deltas.reduce((a, b) => a + b, 0)).toBe(0));
    const totals = [0, 1, 2, 3].map((i) => hands.reduce((n, h) => n + h.deltas[i]!, 0));
    expect(totals).toEqual(s.scores);
    for (const h of hands) {
      for (const w of h.wins) expect(h.hands[w.seat]!.length + h.melds[w.seat]!.length * 3).toBeGreaterThanOrEqual(14);
    }
  });

  it('leaves out a hand still being played', () => {
    const log: Event[] = [];
    playGame(new Uint8Array(16).fill(3), { preset: 'qiaoma', gameLength: { hands: 1 } }, undefined, 200_000, undefined, log);
    const end = log.findIndex((e) => e.type === 'Won' || e.type === 'HandExhausted');
    expect(finishedHands(log.slice(0, end), { preset: 'qiaoma', gameLength: { hands: 1 } })).toEqual([]);
    expect(finishedHands(log.slice(0, end + 1), { preset: 'qiaoma', gameLength: { hands: 1 } })).toHaveLength(1);
  });
});
