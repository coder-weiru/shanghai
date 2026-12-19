import { describe, expect, it } from 'vitest';
import { viewFor } from '../src/view.js';
import { playGame } from './sim.js';

describe('viewFor history', () => {
  it('lists every finished hand, and the score moves add up to the totals', () => {
    const end = playGame(new Uint8Array([7, 7, 7, 7, 1, 2, 3, 4, 9, 9, 9, 9, 5, 6, 7, 8]), { preset: 'qiaoma' });
    const v = viewFor(end, 0);
    expect(v.history).toHaveLength(end.results.length);
    expect(v.history.length).toBeGreaterThan(0);
    const totals = [0, 1, 2, 3].map((s) => v.history.reduce((a, h) => a + h.deltas[s]!, 0));
    expect(totals).toEqual(v.scores);
    for (const h of v.history) expect(h.deltas.reduce((a, b) => a + b, 0)).toBe(0);
  }, 120_000);
});

describe('viewFor wall', () => {
  it('shows the wall after the deal: 53 dealt from the front, flower replacements from the back, dice 1-6', async () => {
    const { act, initialGame } = await import('../src/game.js');
    for (const seed of ['00112233445566778899aabbccddeeff', 'ffeeddccbbaa99887766554433221100', '0123456789abcdef0123456789abcdef']) {
      const s = act(initialGame({ preset: 'qiaoma' }), { type: 'startHand', seed });
      const w = viewFor(s, 0).hand!.wall;
      expect(w.total).toBe(144);
      expect(w.front).toBe(53);
      expect(w.back).toBe(s.hand!.flowers.reduce((a, f) => a + f.length, 0));
      for (const d of w.dice) expect(d >= 1 && d <= 6).toBe(true);
    }
  });
});
