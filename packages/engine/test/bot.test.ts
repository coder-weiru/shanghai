import { describe, expect, it } from 'vitest';
import { basicBotAction, botAction, liveImprovers, unseenCounts } from '../src/bot.js';
import { QIAOMA } from '../src/config.js';
import { countKinds, kindOf, type TileId } from '../src/tiles.js';
import type { SeatView } from '../src/view.js';
import { playGame } from './sim.js';

const tile = (kind: number, copy = 0): TileId => kind * 4 + copy;

/** Seat 0 to discard from a scattered hand while seat 1 has 敲 and has already thrown 5p and 1m. */
function dangerView(): SeatView {
  const hand = [0, 3, 6, 10, 13, 16, 21, 22, 26, 27, 28, 31, 32, 33].map((k) => tile(k));
  return {
    config: QIAOMA,
    phase: 'playing',
    scores: [0, 0, 0, 0],
    handNo: 1,
    dealer: 0,
    me: { seat: 0, hand, drawn: hand[13]!, legal: hand.map((t) => ({ type: 'discard', seat: 0, tile: t })), waitingOn: [] },
    hand: {
      prevailing: 0, wallLeft: 60, wall: { total: 144, front: 60, back: 8, dice: [3, 4] }, turn: 0, phase: 'turn', handCounts: [14, 13, 13, 13],
      melds: [[], [], [], []], flowers: [[], [], [], []],
      discards: [[], [tile(22, 1), tile(0, 1)], [], []],
      ready: [false, true, false, false],
      mouths: [0, 1, 2, 3].map(() => [0, 0, 0, 0]),
      lastDiscard: null, claimWindow: null,
    },
    lastResult: null, history: [], revealed: null,
  } as unknown as SeatView;
}

describe('computer players', () => {
  it('counts the tiles it can see', () => {
    const unseen = unseenCounts(dangerView());
    expect(unseen[22]).toBe(2); // one in hand, one thrown
    expect(unseen[0]).toBe(2);
    expect(unseen[5]).toBe(4);
  });

  it('counts live tiles that improve a hand', () => {
    // 4p5p waits on 3p and 6p: eight tiles when none are seen.
    const c = countKinds([tile(21), tile(22), tile(0), tile(0, 1), tile(0, 2)]);
    expect(liveImprovers(c, 3, new Array(34).fill(4))).toBeGreaterThanOrEqual(8);
  });

  it('plays safe against a seat that has 敲 when its own hand is far from winning', () => {
    const v = dangerView();
    const smart = botAction(v, () => 0);
    const basic = basicBotAction(v, () => 0);
    // The easy player throws a lone honour; the default player throws a tile seat 1 has already thrown.
    expect(basic?.type === 'discard' && kindOf(basic.tile) >= 27).toBe(true);
    expect(smart?.type === 'discard' && [0, 22].includes(kindOf(smart.tile))).toBe(true);
  });

  // A few games are too noisy to tell the players apart, so this runs only on request (about 6 minutes):
  // BENCH=1 pnpm --filter @shanghai/engine exec vitest run test/bot.test.ts
  const bench = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.BENCH;
  it.runIf(bench).each(['qiaoma', 'qinghunpeng'] as const)('beats the easy player over 30 games of %s', (preset) => {
    let smart = 0;
    for (let g = 0; g < 30; g++) {
      const seed = new Uint8Array(16).map((_, i) => (g * 31 + i * 7 + (preset === 'qiaoma' ? 1 : 2)) & 255);
      const bots = g % 2 ? [basicBotAction, botAction, basicBotAction, botAction] : [botAction, basicBotAction, botAction, basicBotAction];
      const s = playGame(seed, { preset }, undefined, 200_000, bots);
      s.scores.forEach((v, i) => { if (bots[i] === botAction) smart += v; });
    }
    expect(smart).toBeGreaterThan(0);
  }, 600_000);
});
