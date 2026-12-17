import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { legalActions } from '../src/game.js';
import { playGame, tilesConserved } from './sim.js';

const games = Number((import.meta as { env?: Record<string, string> }).env?.SIM_GAMES ?? 12);

describe.each(['qinghunpeng', 'qiaoma'] as const)('Simulated games: %s', (preset) => {
  it(`${games} bot games finish with no errors, every tile accounted for and scores summing to zero`, () => {
    let wins = 0;
    fc.assert(
      fc.property(fc.uint8Array({ minLength: 16, maxLength: 16 }), (seed) => {
        const end = playGame(seed, { preset, gameLength: { hands: 8 } }, (s) => {
          if (s.hand && !tilesConserved(s)) throw new Error('Tiles lost or duplicated');
          if (s.phase === 'playing' && s.hand!.phase === 'turn' && legalActions(s, s.hand!.turn).length === 0) throw new Error('No legal action');
        });
        expect(end.scores.reduce((a, b) => a + b, 0)).toBe(0);
        for (const r of end.results) if (r.wins.length) wins++;
      }),
      { numRuns: games },
    );
    // The bots should actually win hands, not only draw them out.
    expect(wins).toBeGreaterThan(0);
  }, 120_000);
});

describe('A full game with default length', () => {
  it('ends after four rounds of the deal', () => {
    const end = playGame(new Uint8Array(16).fill(7), { preset: 'qiaoma' });
    expect(end.phase).toBe('over');
    expect(end.dealerChanges).toBe(16);
  }, 120_000);
});
