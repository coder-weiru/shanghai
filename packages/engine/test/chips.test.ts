import { describe, expect, it } from 'vitest';
import { chipsOf, leaders } from '../src/game.js';
import { makeConfig } from '../src/config.js';
import { playGame } from './sim.js';

describe('play chips', () => {
  it('starts every seat with 1,000 chips by default', () => {
    expect(chipsOf(0, makeConfig())).toBe(1000);
    expect(chipsOf(-1200, makeConfig({ startingChips: 1000 }))).toBe(-200);
  });

  it('ends the game after the hand in which a seat runs out', () => {
    const s = playGame(new Uint8Array(16).fill(5), { preset: 'qiaoma', startingChips: 1, gameLength: { hands: 40 } });
    expect(s.phase).toBe('over');
    const firstLoss = s.results.findIndex((r) => r.wins.length > 0);
    expect(s.results).toHaveLength(firstLoss + 1);
    expect(s.scores.some((x) => chipsOf(x, s.config) <= 0)).toBe(true);
  }, 60_000);

  it('plays on to the normal end when the table says so, with balances below zero', () => {
    const s = playGame(new Uint8Array(16).fill(5), { preset: 'qiaoma', startingChips: 1, whenBroke: 'play-on', gameLength: { hands: 6 } });
    expect(s.results).toHaveLength(6);
  }, 60_000); // Six simulated bot hands: about 5 s on a CI runner, over vitest's 5 s default.

  it('gives the 🏆 to the most chips, shared on a tie', () => {
    expect(leaders([10, -5, 10, -15])).toEqual([0, 2]);
    expect(leaders([0, 3, -1, -2])).toEqual([1]);
  });
});
