import { describe, expect, it } from 'vitest';
import { allAnswered, blockedWin, decide, initialGame, legalActions, tilesLeft, type GameState } from '../src/game.js';
import { isFlower, kindOf, type Seat, type TileId } from '../src/tiles.js';
import { act, kinds, SEED, setup } from './helpers.js';

const tileOf = (s: GameState, seat: Seat, notation: string): TileId => {
  const k = kinds(notation)[0]!;
  const t = s.hand!.hands[seat]!.find((x) => kindOf(x) === k);
  if (t === undefined) throw new Error(`Seat ${seat} has no ${notation}`);
  return t;
};
const discard = (s: GameState, seat: Seat, n: string, ready = false) => act(s, { type: 'discard', seat, tile: tileOf(s, seat, n), ready });

describe('Starting a hand', () => {
  it('deals 14 to the dealer and 13 to the others, with flowers replaced', () => {
    const s = act(initialGame(), { type: 'startHand', seed: SEED });
    const h = s.hand!;
    expect(h.hands.map((x, i) => x.length - (i === h.dealer ? 1 : 0))).toEqual([13, 13, 13, 13]);
    expect(h.hands.flat().some(isFlower)).toBe(false);
    const seen = [...h.hands.flat(), ...h.flowers.flat(), ...h.wall.slice(h.front, h.back)];
    expect(new Set(seen).size).toBe(144);
    expect(h.turn).toBe(h.dealer);
  });
  it('picks the first dealer from the seed and replays the same', () => {
    const a = act(initialGame(), { type: 'startHand', seed: SEED });
    const b = act(initialGame(), { type: 'startHand', seed: SEED });
    expect(a.hand!.dealer).toBe(b.hand!.dealer);
    expect(a.hand!.hands).toEqual(b.hand!.hands);
  });
});

describe('Turns and claims', () => {
  const hands: [string, string, string, string] = [
    '19m19s19p1234567z5m', // seat 0 discards 5m
    '46m 11223s 445566p', // seat 1 (next player) can chow 5m
    '55m 789s 789p 12345z', // seat 2 can pung 5m
    '1m 2m 3m 4s 5s 6s 7p 8p 9p 66z 77z', // seat 3 nothing
  ];
  it('lets only the next player chow', () => {
    let s = setup({ config: { preset: 'qiaoma' }, hands });
    s = discard(s, 0, '5m');
    expect(s.hand!.options[1]!.some((o) => o.type === 'chow')).toBe(true);
    expect(s.hand!.options[2]!.some((o) => o.type === 'chow')).toBe(false);
    const d = decide(s, { type: 'claim', seat: 3, claim: { type: 'chow', tiles: [0, 1] } });
    expect(d.ok).toBe(false);
  });
  it('gives pung priority over chow, even when the chow answered first', () => {
    let s = setup({ config: { preset: 'qiaoma' }, hands });
    s = discard(s, 0, '5m');
    const chow = s.hand!.options[1]!.find((o) => o.type === 'chow')!;
    s = act(s, { type: 'claim', seat: 1, claim: chow });
    s = act(s, { type: 'claim', seat: 2, claim: { type: 'pung' } });
    expect(allAnswered(s)).toBe(true);
    s = act(s, { type: 'closeClaims' });
    expect(s.hand!.melds[2]![0]!.type).toBe('pung');
    expect(s.hand!.turn).toBe(2);
    expect(s.hand!.mouths[0]![2]).toBe(1);
  });
  it('moves on to the next player when nobody claims', () => {
    let s = setup({ config: { preset: 'qiaoma' }, hands });
    s = discard(s, 0, '5m');
    s = act(s, { type: 'closeClaims' });
    expect(s.hand!.turn).toBe(1);
    expect(s.hand!.hands[1]!).toHaveLength(14);
  });
  it('gives a win priority over pung', () => {
    let s = setup({
      config: { preset: 'qiaoma', requireReady: false },
      hands: ['19m19s19p1234567z5m', '5m 123s 456s 789s 333p', '55m 789s 678p 12345z', '1m2m3m4s5s6s7p8p9p66z77z'],
    });
    s = discard(s, 0, '5m');
    s = act(s, { type: 'claim', seat: 2, claim: { type: 'pung' } });
    s = act(s, { type: 'claim', seat: 1, claim: { type: 'win' } });
    s = act(s, { type: 'closeClaims' });
    expect(s.hand!.wins.map((w) => w.seat)).toEqual([1]);
    expect(s.phase).toBe('handOver');
    expect(s.scores.reduce((a, b) => a + b, 0)).toBe(0);
  });
  it('with two wins on one discard, only the first in turn order wins (Rules question 4)', () => {
    let s = setup({
      config: { preset: 'qiaoma', requireReady: false },
      hands: ['19m19s19p1234567z5m', '1p2p3p 123s 456s 789s 5m', '55p 6m7m 123s 456s 789s'.replace('55p', '5p5p'), '1m2m3m4s5s6s7p8p9p66z77z'],
    });
    s = discard(s, 0, '5m');
    s = act(s, { type: 'claim', seat: 2, claim: { type: 'win' } });
    s = act(s, { type: 'claim', seat: 1, claim: { type: 'win' } });
    s = act(s, { type: 'closeClaims' });
    expect(s.hand!.wins.map((w) => w.seat)).toEqual([1]);
  });
});

describe('Kongs', () => {
  it('a concealed kong draws a replacement from the back and can win 杠开', () => {
    let s = setup({
      config: { preset: 'qiaoma', requireReady: false },
      hands: ['1111m 234m 567m 789s 9p', '28m28s28p1234567z', '28m28s28p1234567z', '28m28s28p1234567z'],
      turn: 0,
    });
    // The replacement comes from the back of the wall: put a 9p there.
    const h = s.hand!;
    const nine = h.wall.findIndex((t) => !isFlower(t) && kindOf(t) === kinds('9p')[0]);
    const wall = [...h.wall];
    [wall[nine], wall[wall.length - 1]] = [wall[wall.length - 1]!, wall[nine]!];
    s = { ...s, hand: { ...h, wall } };
    s = act(s, { type: 'kong', seat: 0, kind: kinds('1m')[0]! });
    expect(s.hand!.melds[0]![0]).toMatchObject({ type: 'kong', how: 'concealed' });
    expect(s.hand!.afterKong).toBe(true);
    s = act(s, { type: 'selfWin', seat: 0 });
    expect(s.hand!.wins[0]!.breakdown.patterns).toContain('gangkai');
  });
  it('lets another player rob an added kong (抢杠胡) when the setting is on', () => {
    let s = setup({
      config: { preset: 'qiaoma', requireReady: false },
      hands: ['5p 234m 567m 789s 1z', '19m19s19p1234567z', '3p4p 123m 456s 789s 55s', '28m28s28p1234567z'],
      turn: 0,
    });
    const h = s.hand!;
    const fives = h.wall.filter((t) => !isFlower(t) && kindOf(t) === kinds('5p')[0]).slice(0, 3);
    const wall = h.wall.filter((t) => !fives.includes(t));
    s = { ...s, hand: { ...h, wall, back: wall.length, melds: [[{ type: 'pung', kind: kinds('5p')[0]!, tiles: fives, from: 1 }], [], [], []] } };
    s = act(s, { type: 'kong', seat: 0, kind: kinds('5p')[0]! });
    expect(s.hand!.phase).toBe('claims');
    expect(s.hand!.options[2]).toEqual([{ type: 'win' }]);
    s = act(s, { type: 'claim', seat: 2, claim: { type: 'win' } });
    s = act(s, { type: 'closeClaims' });
    expect(s.hand!.wins[0]).toMatchObject({ seat: 2, how: 'robbed', from: 0 });
  });
});

describe('Rule set: 敲麻', () => {
  const hands: [string, string, string, string] = [
    '123m 456m 789s 11p 23p 7z', // ready on 1p/4p after discarding 7z
    '19m19s19p1234567z',
    '19m19s19p1234567z',
    '28m28s28p1234567z',
  ];
  it('cannot win before 敲, and 敲 needs a ready hand', () => {
    let s = setup({ config: { preset: 'qiaoma' }, hands, nextDraws: '' });
    const bad = decide(s, { type: 'discard', seat: 0, tile: tileOf(s, 0, '1m'), ready: true });
    expect(bad.ok).toBe(false);
    s = discard(s, 0, '7z', true);
    expect(s.hand!.ready[0]).toBe(true);
  });
  it('after 敲 the drawn tile is discarded and a winning discard must be taken', () => {
    let s = setup({ config: { preset: 'qiaoma' }, hands, nextDraws: '5z 6z' });
    s = discard(s, 0, '7z', true);
    s = act(s, { type: 'closeClaims' }); // seat 1 draws 5z
    s = act(s, { type: 'discard', seat: 1, tile: s.hand!.drawn! });
    s = act(s, { type: 'closeClaims' }); // seat 2 draws 6z
    s = act(s, { type: 'discard', seat: 2, tile: tileOf(s, 2, '1p') });
    expect(legalActions(s, 0)).toEqual([{ type: 'claim', seat: 0, claim: { type: 'win' } }]);
    expect(decide(s, { type: 'pass', seat: 0 }).ok).toBe(false);
    s = act(s, { type: 'closeClaims' });
    expect(s.hand!.wins[0]).toMatchObject({ seat: 0, how: 'discard', from: 2 });
  });
  it('a ready player can only discard the tile just drawn', () => {
    let s = setup({ config: { preset: 'qiaoma' }, hands, nextDraws: '5z 6z 3s' });
    s = discard(s, 0, '7z', true);
    for (const seat of [1, 2, 3] as Seat[]) {
      s = act(s, { type: 'closeClaims' });
      s = act(s, { type: 'discard', seat, tile: s.hand!.drawn! });
    }
    s = act(s, { type: 'closeClaims' });
    expect(s.hand!.turn).toBe(0);
    const legal = legalActions(s, 0);
    expect(legal).toEqual([{ type: 'discard', seat: 0, tile: s.hand!.drawn }]);
    expect(decide(s, { type: 'discard', seat: 0, tile: tileOf(s, 0, '1m') }).ok).toBe(false);
  });
});

describe('End of the wall', () => {
  it('ends the hand drawn when the wall runs out, keeping 16 back when set', () => {
    for (const reserved of [0, 16] as const) {
      let s = setup({ config: { preset: 'qiaoma', reservedTiles: reserved }, hands: ['19m19s19p1234567z5m', '19m19s19p1234567z', '19m19s19p1234567z', '28m28s28p1234567z'] });
      s = { ...s, hand: { ...s.hand!, back: s.hand!.front + reserved + 1 } };
      s = discard(s, 0, '5m');
      s = act(s, { type: 'closeClaims' });
      expect(tilesLeft(s.hand!, s.config)).toBe(0);
      s = act(s, { type: 'discard', seat: 1, tile: s.hand!.drawn! });
      s = act(s, { type: 'closeClaims' });
      expect(s.hand!.exhausted).toBe(true);
      expect(s.dealer).toBe(0); // the dealer keeps the deal (Rules question 11)
    }
  });
});

describe('Explaining a complete hand that may not win (Wei Ru, Dec 25)', () => {
  const others: [string, string, string] = ['9m 19s 19p 12345z 5m 2s 3s 4s', '8m 789s 678p 1235z 7m', '6m 7m 3s4s5s6s 7p8p9p 4z 3z 2z 1z'];
  const after5m = (preset: 'qinghunpeng' | 'qiaoma', hand: string) => {
    let s = setup({ config: { preset }, hands: [others[0], hand, others[1], others[2]] });
    s = discard(s, 0, '5m');
    return s;
  };
  it('says 平胡 is blocked under 清混碰', () => {
    const s = after5m('qinghunpeng', '123m 456s 789p 66z 55m');
    expect(blockedWin(s, 1)).toBe('pattern');
    expect(s.hand!.options[1]!.some((o) => o.type === 'win')).toBe(false);
  });
  it('says nothing for a big pattern that may win', () => {
    expect(blockedWin(after5m('qinghunpeng', '111m 222s 333p 44z 55m'), 1)).toBeNull();
  });
  it('says nothing when the tile does not complete the hand', () => {
    expect(blockedWin(after5m('qinghunpeng', '123m 456s 789p 66z 58m'), 1)).toBeNull();
  });
  it('says 敲 is needed first under 敲麻', () => {
    expect(blockedWin(after5m('qiaoma', '123m 456s 789p 66z 55m'), 1)).toBe('ready');
  });
});
