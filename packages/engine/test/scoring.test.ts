import { describe, expect, it } from 'vitest';
import { makeConfig, QIAOMA, QINGHUNPENG } from '../src/config.js';
import { scoreWin, type Meld, type WinInput } from '../src/scoring.js';
import { countsOf, kinds } from './helpers.js';

const k = (s: string) => kinds(s)[0]!;
const pung = (s: string, from: 0 | 1 | 2 | 3 = 1): Meld => ({ type: 'pung', kind: k(s), tiles: [], from });
const chow = (s: string): Meld => ({ type: 'chow', kind: k(s), tiles: [], from: 1 });
const kong = (s: string, how: 'exposed' | 'added' | 'concealed'): Meld => ({ type: 'kong', kind: k(s), tiles: [], from: how === 'concealed' ? null : 1, how });

const input = (concealed: string, melds: Meld[], win: string, more: Partial<WinInput> = {}): WinInput => ({
  concealed: countsOf(concealed), melds, flowerCount: 0, winKind: k(win), selfDrawn: true, afterKong: false, ...more,
});

describe('Counting flowers (Rules question 8)', () => {
  it("scores the coordinator's example: 2 flowers, a 中 pung, a concealed 东 = 8", () => {
    const b = scoreWin(input('111z123m456m99p', [pung('5z')], '9p', { flowerCount: 2 }), QIAOMA)!;
    expect(b.items.map((i) => i.flowers)).toEqual([2, 2, 2]);
    expect(b.sources).toBe(6);
    expect(b.flowers).toBe(8);
    expect(b.perPayer).toBe(8);
  });
  it('values kongs by kind and how', () => {
    const b = scoreWin(input('123m456m99p', [kong('1z', 'exposed'), kong('6z', 'concealed')], '9p'), QIAOMA)!;
    expect(b.items.map((i) => i.flowers)).toEqual([3, 5]);
  });
  it('counts an added kong as exposed and suit kongs low', () => {
    const b = scoreWin(input('123m456m99p', [kong('5s', 'added'), kong('7p', 'concealed')], '9p'), QIAOMA)!;
    expect(b.items.map((i) => i.flowers)).toEqual([1, 2]);
  });
  it('counts an honour pung completed by a discard as shown', () => {
    const b = scoreWin(input('111z123m456m99p', [chow('1s')], '1z', { selfDrawn: false }), QIAOMA)!;
    expect(b.items).toEqual([{ source: '东 pung', flowers: 1 }]);
  });
  it('gives 无花果 its value when nothing counts', () => {
    const b = scoreWin(input('123m456m789s99p', [chow('1p')], '9p'), QIAOMA)!;
    expect(b.sources).toBe(0);
    expect(b.flowers).toBe(10);
    expect(b.perPayer).toBe(10);
  });
});

describe('Patterns, 勒子 and the cap (Rules question 9)', () => {
  it('doubles for 门清 and stacks with 混一色 up to the cap', () => {
    const b = scoreWin(input('123m456m789m111z99m', [], '9m', { flowerCount: 1 }), QIAOMA)!;
    expect(b.patterns).toEqual(expect.arrayContaining(['menqing', 'hunyise']));
    // 1 flower + 东 concealed pung 2 + base 2 = 5, x4 = 20, at the cap.
    expect(b.flowers).toBe(5);
    expect(b.multiplier).toBe(4);
    expect(b.perPayer).toBe(20);
  });
  it('scores 清一色 at 1 勒子', () => {
    const b = scoreWin(input('123m456m789m11m', [chow('1m')], '1m'), QIAOMA)!;
    expect(b.patterns).toContain('qingyise');
    expect(b.lezi).toBe(1);
    expect(b.perPayer).toBe(20);
  });
  it('scores 混碰 as one pattern, not 混一色 + 碰碰胡', () => {
    const b = scoreWin(input('111m999m22z', [pung('5m'), pung('5z')], '2z'), QIAOMA)!;
    expect(b.patterns).toContain('hunpeng');
    expect(b.patterns).not.toContain('hunyise');
    expect(b.perPayer).toBe(20);
  });
  it('caps 清碰 at 1 勒子 by default and 2 when the table allows', () => {
    const hand = input('111m999m22m', [pung('5m'), pung('7m')], '2m');
    expect(scoreWin(hand, QIAOMA)!.perPayer).toBe(20);
    expect(scoreWin(hand, makeConfig({ preset: 'qiaoma', leziCap: 2 }))!.perPayer).toBe(40);
  });
  it('recognises 乱风向 and 全风向', () => {
    const luan = scoreWin(input('1234567z1234567z', [], '7z'), QIAOMA)!;
    expect(luan.patterns).toContain('luanfeng');
    const quan = scoreWin(input('111z222z333z555z66z', [], '6z'), QIAOMA)!;
    expect(quan.patterns).toContain('quanfeng');
  });
  it('adds 大吊车 and 杠开', () => {
    const b = scoreWin(input('99p', [chow('1m'), chow('4m'), chow('1s'), kong('2p', 'exposed')], '9p', { afterKong: true }), QIAOMA)!;
    expect(b.patterns).toEqual(expect.arrayContaining(['dadiaoche', 'gangkai']));
  });
  it('fixed 勒子 patterns ignore multipliers', () => {
    const b = scoreWin(input('123m456m789m111m22m', [], '2m'), QIAOMA);
    expect(b?.lezi).toBe(1);
    expect(b?.multiplier).toBe(1);
  });
});

describe('Rule sets: what may win (Rules question 6)', () => {
  it('清混碰 rejects an ordinary mixed hand; 敲麻 accepts it', () => {
    const plain = input('123m456m789s111p22p', [], '2p');
    expect(scoreWin(plain, QINGHUNPENG)).toBeNull();
    expect(scoreWin(plain, QIAOMA)).not.toBeNull();
  });
  it('清混碰 accepts 混一色, 碰碰胡 and 清一色', () => {
    expect(scoreWin(input('123m456m789m111z22z', [], '2z'), QINGHUNPENG)).not.toBeNull();
    expect(scoreWin(input('111m222s333p444m55z', [], '5z'), QINGHUNPENG)).not.toBeNull();
    expect(scoreWin(input('123m456m789m111m22m', [], '2m'), QINGHUNPENG)).not.toBeNull();
  });
  it('picks the most valuable reading of an ambiguous hand', () => {
    // As chows: plain 混一色; as pungs: 混碰 (1 勒子).
    const b = scoreWin(input('111222333m55z', [pung('7z')], '5z'), QIAOMA)!;
    expect(b.patterns).toContain('hunpeng');
  });
});
