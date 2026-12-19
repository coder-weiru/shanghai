import { describe, expect, it } from 'vitest';
import { act, initialGame, legalActions, type GameState, type Seat } from '@shanghai/engine';
import { CLOSE, EMOJI_COUNT, QUICK_LINE_COUNT, FIGURE_SLOTS, WORLD_IDS, type ServerMessage } from '@shanghai/protocol';
import { BACKOFF_MS, TableConnection, type SocketLike } from '../src/lib/connection';
import { kindFace, tileFace } from '../src/lib/faces';
import { canDiscard, hasClaim, movesFrom, relative, seatWind, sortForDisplay } from '../src/lib/moves';
import { EMOJI, fill, WORLDS, worldOf } from '../src/lib/worlds';
import { FEMALE_HEROES, HEROES } from '../src/components/heroCast';

describe('tile faces', () => {
  it('reads suits, winds, dragons and flowers', () => {
    expect(kindFace(0)).toMatchObject({ main: '一', sub: '万', ink: 'characters' });
    expect(kindFace(13)).toMatchObject({ main: '5', sub: '条', ink: 'bamboo' });
    expect(kindFace(26)).toMatchObject({ main: '9', sub: '筒', ink: 'dots' });
    expect(kindFace(27).main).toBe('东');
    expect(kindFace(31)).toMatchObject({ main: '中', ink: 'red' });
    expect(kindFace(33).ink).toBe('white');
    expect(tileFace(136)).toMatchObject({ main: '春', flower: 0 });
    expect(tileFace(143)).toMatchObject({ main: '菊', flower: 7 });
  });
});

describe('worlds', () => {
  it('gives every figure in every world a human avatar, never shared within a world, matching its voice', () => {
    for (const id of WORLD_IDS) {
      const w = worldOf(id);
      const heroes = w.figures.map((f) => f.hero);
      expect(heroes.every((h) => h !== undefined && HEROES[h] !== undefined)).toBe(true);
      expect(new Set(heroes).size).toBe(w.figures.length);
      for (const f of w.figures) expect(FEMALE_HEROES.has(f.hero!)).toBe(f.voice === 'female');
    }
  });


  it('has all nine worlds with a tile style, and Classic is complete', () => {
    expect(WORLDS.map((w) => w.id)).toEqual([...WORLD_IDS]);
    const c = worldOf('classic');
    expect(c.figures).toHaveLength(FIGURE_SLOTS);
    expect(c.quickLines).toHaveLength(QUICK_LINE_COUNT);
    expect(EMOJI).toHaveLength(EMOJI_COUNT);
    for (const w of WORLDS) expect(w.tiles.flowers).toHaveLength(8);
  });

  it('gives every built world a full cast and every line in both languages', () => {
    const built = WORLDS.filter((w) => w.available);
    expect(built.map((w) => w.id)).toEqual([...WORLD_IDS]);
    for (const w of built) {
      expect(w.figures, w.id).toHaveLength(FIGURE_SLOTS);
      expect(w.quickLines, w.id).toHaveLength(QUICK_LINE_COUNT);
      expect(w.nudges.length, w.id).toBeGreaterThanOrEqual(6);
      const lines = [...w.figures.map((f) => f.name), w.bot.name, ...Object.values(w.calls), ...w.nudges, ...w.quickLines, ...Object.values(w.reactions)];
      for (const line of lines) {
        expect(line.en.trim(), w.id).not.toBe('');
        expect(line.zh.trim(), w.id).not.toBe('');
      }
      for (const n of w.nudges) expect(n.en.includes('{name}') && n.zh.includes('{name}'), n.en).toBe(true);
    }
    // Old Shanghai is its own cast, not a copy of Classic.
    expect(worldOf('oldshanghai').figures[0]!.name.en).not.toBe(worldOf('classic').figures[0]!.name.en);
  });

  it('fills names into a nudge', () => {
    expect(fill({ en: 'Hey {name}, {speaker} waits', zh: '{name}快点' }, { name: 'Wei', speaker: 'Bao' })).toEqual({ en: 'Hey Wei, Bao waits', zh: 'Wei快点' });
  });

  it('gives every Tang poet a line of verse for a win', () => {
    for (const f of worldOf('tangpoets').figures) expect(f.winLine?.zh, f.name.en).toBeTruthy();
  });


  it('keeps every ink readable on every tile face (contrast at least 3:1)', () => {
    const lum = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const contrast = (a: string, b: string) => {
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
      return (hi! + 0.05) / (lo! + 0.05);
    };
    for (const w of WORLDS) for (const [name, ink] of Object.entries(w.tiles.ink)) expect(contrast(ink, w.tiles.face), `${w.id} ${name}`).toBeGreaterThanOrEqual(3);
  });
});

describe('moves', () => {
  const started = (): GameState => act(initialGame({ preset: 'qinghunpeng' }), { type: 'startHand', seed: '0123456789abcdef0123456789abcdef' });

  it('lets the dealer discard any tile in hand, and nobody else', () => {
    const g = started();
    const dealer = g.hand!.turn;
    const m = movesFrom(legalActions(g, dealer));
    expect(m.discards.size).toBeGreaterThan(0);
    for (const t of g.hand!.hands[dealer]!) expect(canDiscard(m, t)).toBe(true);
    const other = ((dealer + 1) % 4) as Seat;
    expect(movesFrom(legalActions(g, other)).discards.size).toBe(0);
  });

  it('collects claim buttons and drops repeated chows', () => {
    const m = movesFrom([
      { type: 'claim', seat: 1, claim: { type: 'pung' } },
      { type: 'claim', seat: 1, claim: { type: 'chow', tiles: [4, 8] } },
      { type: 'claim', seat: 1, claim: { type: 'chow', tiles: [5, 9] } },
      { type: 'pass', seat: 1 },
    ]);
    expect(m.claimPung).toBe(true);
    expect(m.chows).toEqual([[4, 8]]);
    expect(hasClaim(m)).toBe(true);
  });

  it('marks a discard that needs 敲', () => {
    const m = movesFrom([{ type: 'discard', seat: 0, tile: 4, ready: true }, { type: 'discard', seat: 0, tile: 8 }]);
    expect(canDiscard(m, 5)).toBe(true); // another copy of the same kind
    expect(m.plain.has(1)).toBe(false);
    expect(m.readyDiscards.has(1)).toBe(true);
  });

  it('sorts a hand by kind and places seats around me', () => {
    expect(sortForDisplay([120, 4, 40, 0])).toEqual([0, 4, 40, 120]);
    expect(relative(1, 0)).toBe(1);
    expect(relative(0, 1)).toBe(3);
    expect(seatWind(2, 1)).toBe(1);
  });
});

describe('TableConnection', () => {
  class FakeSocket implements SocketLike {
    sent: string[] = [];
    onopen: (() => void) | null = null;
    onmessage: ((e: { data: unknown }) => void) | null = null;
    onclose: ((e: { code: number; reason: string }) => void) | null = null;
    send(d: string) { this.sent.push(d); }
    close() {}
    receive(m: ServerMessage) { this.onmessage?.({ data: JSON.stringify(m) }); }
  }

  function setup() {
    const sockets: FakeSocket[] = [];
    const timers: { fn: () => void; ms: number }[] = [];
    const statuses: string[] = [];
    const messages: ServerMessage[] = [];
    const c = new TableConnection({
      url: 'ws://x', token: 'tok-0123456789abcdef', name: 'Ann',
      open: () => { const s = new FakeSocket(); sockets.push(s); return s; },
      onMessage: (m) => messages.push(m),
      onStatus: (s) => statuses.push(s),
      setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
      clearTimeout: () => {},
    });
    return { c, sockets, timers, statuses, messages };
  }

  it('says hello on open and sends moves with request ids once seated', () => {
    const { c, sockets, statuses } = setup();
    c.start();
    sockets[0]!.onopen!();
    expect(JSON.parse(sockets[0]!.sent[0]!)).toEqual({ t: 'hello', v: 1, token: 'tok-0123456789abcdef', name: 'Ann' });
    expect(c.send({ t: 'pass' })).toBeNull();
    sockets[0]!.receive({ t: 'welcome', seat: 0, isCreator: true, v: 1 });
    expect(statuses.at(-1)).toBe('open');
    expect(c.send({ t: 'pass' })).toBe('1');
    expect(JSON.parse(sockets[0]!.sent[1]!)).toEqual({ t: 'pass', rid: '1' });
  });

  it('reconnects with growing delays and stops on fatal codes', () => {
    const { c, sockets, timers, statuses } = setup();
    c.start();
    sockets[0]!.onclose!({ code: 1006, reason: '' });
    expect(timers[0]!.ms).toBe(BACKOFF_MS[0]);
    timers[0]!.fn();
    sockets[1]!.onclose!({ code: 1006, reason: '' });
    expect(timers[1]!.ms).toBe(BACKOFF_MS[1]);
    timers[1]!.fn();
    sockets[2]!.onclose!({ code: CLOSE.REPLACED, reason: 'Opened somewhere else' });
    expect(timers).toHaveLength(2);
    expect(statuses.at(-1)).toBe('stopped');
  });
});

