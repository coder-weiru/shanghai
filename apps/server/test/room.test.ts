import { describe, expect, it } from 'vitest';
import { botAction, legalActions, viewFor, type Action, type Seat } from '@shanghai/engine';
import { CLOSE } from '@shanghai/protocol';
import { Room } from '../src/room.js';
import { CODE_PATTERN, newCode } from '../src/codes.js';
import { invitePage } from '../src/invite.js';
import { FakeHost, fullTable, runTimers, send, token } from './fakes.js';

function toMessage(a: Action): object {
  const { type, ...rest } = a as Action & { seat?: Seat };
  delete (rest as { seat?: Seat }).seat;
  return { t: type, ...rest };
}

/** Plays the current hand to its end: people move through their sockets (as a bot would), timers run the rest. */
async function playHand(ctx: Awaited<ReturnType<typeof fullTable>>, humans: Seat[]) {
  const { host, room, conns } = ctx;
  for (let guard = 0; guard < 5000; guard++) {
    const s = room.gameState!;
    if (s.phase !== 'playing') return;
    const seat = humans.find((x) => legalActions(s, x).length > 0 && !(s.hand!.phase === 'turn' && s.hand!.ready[x]));
    if (seat !== undefined) {
      host.clock += 300;
      await send(room, conns[seat]!, toMessage(botAction(viewFor(s, seat))!));
      const last = conns[seat]!.inbox.at(-1);
      if (last?.t === 'error') throw new Error(`${last.code} ${last.message}`);
      continue;
    }
    if (host.alarmMs === null) throw new Error(`Stuck in ${s.hand!.phase}`);
    host.clock += host.alarmMs;
    room.alarm();
  }
  throw new Error('Hand did not finish');
}

describe('Joining a table', () => {
  it('seats four players in order, then refuses a fifth', async () => {
    const { host, room, conns } = await fullTable();
    expect(conns.map((c) => c.last('welcome')!.seat)).toEqual([0, 1, 2, 3]);
    expect(conns[0]!.last('welcome')!.isCreator).toBe(true);
    const fifth = host.open();
    await send(room, fifth, { t: 'hello', v: 1, token: token(9), name: 'Eve' });
    expect(fifth.last('error')!.code).toBe('TABLE_FULL');
  });

  it('requires hello first and the current protocol version', async () => {
    const host = new FakeHost();
    const room = new Room(host);
    await room.init('K7QXRM', 'Ann', token(0));
    const a = host.open();
    await send(room, a, { t: 'start' });
    expect(a.closed?.code).toBe(CLOSE.UNAUTHORIZED);
    const b = host.open();
    await send(room, b, { t: 'hello', v: 99, token: token(0) });
    expect(b.closed?.code).toBe(CLOSE.UPGRADE);
  });

  it('gives a returning phone its own seat back and closes the old socket', async () => {
    const { host, room, conns } = await fullTable();
    const again = host.open();
    await send(room, again, { t: 'hello', v: 1, token: token(2) });
    expect(again.last('welcome')!.seat).toBe(2);
    expect(conns[2]!.closed?.code).toBe(CLOSE.REPLACED);
  });
});

describe('The lobby', () => {
  it("shares each player's voice with the whole table", async () => {
    const { room, conns } = await fullTable();
    await send(room, conns[2]!, { t: 'voice', kind: 'woman', pitch: 'high' });
    expect(conns[0]!.last('view')!.table.seats[2]!.voice).toEqual({ kind: 'woman', pitch: 'high' });
    await send(room, conns[2]!, { t: 'voice', kind: 'robot', pitch: 'high' });
    expect(conns[2]!.closed?.code ?? conns[2]!.last('error')!.code).toBeTruthy();
  });

  it('lets only the creator change rules and look', async () => {
    const { room, conns } = await fullTable();
    await send(room, conns[1]!, { t: 'config', preset: 'qiaoma' });
    expect(conns[1]!.last('error')!.code).toBe('NOT_CREATOR');
    await send(room, conns[0]!, { t: 'config', preset: 'qiaoma', reservedTiles: 16, robKong: false, world: 'oldshanghai', theme: 'chinesenewyear' });
    const t = conns[1]!.last('view')!.table;
    expect(t.rules).toMatchObject({ preset: 'qiaoma', reservedTiles: 16, robKong: false });
    expect(t.look).toEqual({ world: 'oldshanghai', theme: 'chinesenewyear' });
  });

  it('counts a creator who gave no name as seated, so the table can start', async () => {
    const host = new FakeHost();
    const room = new Room(host);
    await room.init('K7QXRM', '', token(0));
    const c = host.open();
    await send(room, c, { t: 'hello', v: 1, token: token(0) });
    await send(room, c, { t: 'addBots' });
    const seats = c.last('view')!.table.seats;
    expect(seats[0]!.name).toBe('');
    expect(seats.every((s: { name: string | null }) => s.name !== null)).toBe(true);
    await send(room, c, { t: 'start' });
    expect(room.gameState!.phase).toBe('playing');
  });

  it("seats computer players as the world's own figures, never two alike", async () => {
    const host = new FakeHost();
    const room = new Room(host);
    await room.init('K7QXRM', 'Ann', token(0));
    const c = host.open();
    await send(room, c, { t: 'hello', v: 1, token: token(0) });
    await send(room, c, { t: 'addBots' });
    let seats = c.last('view')!.table.seats;
    expect(seats.map((s: { figure: number | null }) => s.figure)).toEqual([0, 1, 2, 3]);
    await send(room, c, { t: 'figure', slot: 2 });
    seats = c.last('view')!.table.seats;
    const figures = seats.map((s: { figure: number | null }) => s.figure);
    expect(figures[0]).toBe(2);
    expect(new Set(figures).size).toBe(4);
  });

  it('fills empty seats with computer players', async () => {
    const host = new FakeHost();
    const room = new Room(host);
    await room.init('K7QXRM', 'Ann', token(0));
    const c = host.open();
    await send(room, c, { t: 'hello', v: 1, token: token(0) });
    await send(room, c, { t: 'addBots' });
    const seats = c.last('view')!.table.seats;
    expect(seats.filter((s) => s.bot)).toHaveLength(3);
    await send(room, c, { t: 'start' });
    expect(c.last('view')!.table.status).toBe('playing');
  });

  it('lets a new phone or app take the one person\'s seat in a game against computers', async () => {
    const host = new FakeHost();
    const room = new Room(host);
    await room.init('K7QXRM', 'Ann', token(0));
    const c = host.open();
    await send(room, c, { t: 'hello', v: 1, token: token(0) });
    await send(room, c, { t: 'addBots' });
    await send(room, c, { t: 'start' });
    const other = host.open();
    await send(room, other, { t: 'hello', v: 1, token: token(5) });
    expect(other.last('welcome')!).toMatchObject({ seat: 0, isCreator: true });
    expect(other.last('view')!.table.game?.me.seat).toBe(0);
    expect(c.closed?.code).toBe(CLOSE.REPLACED);
    expect(await room.history(token(5))).not.toBeNull();
  });

  it('lets only the creator delete the table, in any state', async () => {
    const host = new FakeHost();
    const room = new Room(host);
    await room.init('K7QXRM', 'Ann', token(0));
    const a = host.open();
    await send(room, a, { t: 'hello', v: 1, token: token(0) });
    const b = host.open();
    await send(room, b, { t: 'hello', v: 1, token: token(1), name: 'Bo' });
    await send(room, a, { t: 'addBots' });
    await send(room, a, { t: 'start' });
    expect(await room.remove(token(1))).toBe('forbidden');
    expect(await room.remove(token(7))).toBe('missing');
    expect(await room.remove(token(0))).toBe('deleted');
    expect(a.closed?.code).toBe(CLOSE.UNAUTHORIZED);
    expect(b.closed?.code).toBe(CLOSE.UNAUTHORIZED);
    expect(room.preview()).toBeNull();
    expect(await room.remove(token(0))).toBe('missing');
  });

  it('keeps seats in a started game with two people', async () => {
    const host = new FakeHost();
    const room = new Room(host);
    await room.init('K7QXRM', 'Ann', token(0));
    const a = host.open();
    await send(room, a, { t: 'hello', v: 1, token: token(0) });
    const b = host.open();
    await send(room, b, { t: 'hello', v: 1, token: token(1), name: 'Bo' });
    await send(room, a, { t: 'addBots' });
    await send(room, a, { t: 'start' });
    const other = host.open();
    await send(room, other, { t: 'hello', v: 1, token: token(5) });
    expect(other.last('error')!.code).toBe('UNAUTHORIZED');
  });
});

describe('Playing', () => {
  it('never shows a player another hand', async () => {
    const ctx = await fullTable();
    await send(ctx.room, ctx.conns[0]!, { t: 'start' });
    const v = ctx.conns[1]!.last('view')!.table.game!;
    expect(v.me.seat).toBe(1);
    expect(JSON.stringify(v)).not.toContain('"hands"');
    expect(v.revealed).toBeNull();
  });

  it('keeps every claim window open for its minimum, even when nobody can claim', async () => {
    const ctx = await fullTable();
    await send(ctx.room, ctx.conns[0]!, { t: 'start' });
    const s = ctx.room.gameState!;
    const dealer = s.hand!.dealer;
    await send(ctx.room, ctx.conns[dealer]!, { t: 'discard', tile: s.hand!.hands[dealer]![0] });
    expect(ctx.room.gameState!.hand!.phase).toBe('claims');
    expect(ctx.host.alarmMs).toBeGreaterThanOrEqual(1200);
    ctx.host.clock += 500;
    ctx.room.alarm();
    expect(ctx.room.gameState!.hand!.phase).toBe('claims');
  });

  it('plays whole hands with one person and three computer players', async () => {
    const host = new FakeHost();
    const room = new Room(host);
    await room.init('K7QXRM', 'Ann', token(0));
    const c = host.open();
    await send(room, c, { t: 'hello', v: 1, token: token(0) });
    await send(room, c, { t: 'addBots' });
    await send(room, c, { t: 'start' });
    for (let hand = 0; hand < 3; hand++) {
      await playHand({ host, room, conns: [c] }, [0]);
      const g = room.gameState!;
      expect(g.phase === 'handOver' || g.phase === 'over').toBe(true);
      expect(g.scores.reduce((a, b) => a + b, 0)).toBe(0);
      await send(room, c, { t: 'nextHand' });
    }
  });

  it('lets any player pause and resume, and stops the computer players while paused', async () => {
    const host = new FakeHost();
    const room = new Room(host);
    await room.init('K7QXRM', 'Ann', token(0));
    const ann = host.open();
    await send(room, ann, { t: 'hello', v: 1, token: token(0) });
    const bo = host.open();
    await send(room, bo, { t: 'hello', v: 1, token: token(1), name: 'Bo' });
    await send(room, ann, { t: 'addBots' });
    await send(room, ann, { t: 'start' });
    await send(room, bo, { t: 'pause' });
    expect(ann.last('view')!.table).toMatchObject({ status: 'paused', pausedBy: 1 });
    const before = JSON.stringify(room.gameState);
    runTimers(host, room, 60_000);
    expect(JSON.stringify(room.gameState)).toBe(before);
    await send(room, ann, { t: 'discard', tile: room.gameState!.hand!.hands[0]![0]! });
    expect(ann.last('error')!.code).toBe('PAUSED');
    await send(room, ann, { t: 'resume' });
    const t = bo.last('view')!.table;
    expect(t.status).toBe('playing');
    expect(t.pausedBy).toBeUndefined();
    // Resumed: the computer players move again until a person has to act.
    runTimers(host, room, 60_000);
    expect(JSON.stringify(room.gameState)).not.toBe(before);
    await send(room, bo, { t: 'abandon' });
    expect(bo.last('error')!.code).toBe('NOT_CREATOR');
  });

  it('waits for the one person at a table of computer players to answer a claim', async () => {
    const host = new FakeHost();
    const room = new Room(host);
    await room.init('K7QXRM', 'Ann', token(0));
    const c = host.open();
    await send(room, c, { t: 'hello', v: 1, token: token(0) });
    await send(room, c, { t: 'addBots' });
    let seen = false;
    for (let game = 0; game < 30 && !seen; game++) {
      if (game > 0) await send(room, c, { t: 'nextHand' });
      else await send(room, c, { t: 'start' });
      for (let i = 0; i < 400 && !seen; i++) {
        const g = room.gameState!;
        const h = g.hand;
        if (!h || g.phase !== 'playing') break;
        if (h.phase === 'claims' && h.options[0]!.length > 0 && h.answers[0] === null && [1, 2, 3].every((s) => h.options[s]!.length === 0 || h.answers[s] !== null)) {
          // Nothing is scheduled: the window stays open until Ann answers.
          expect(host.alarmMs).toBeNull();
          expect(c.last('view')!.table.claimMsLeft).toBeUndefined();
          seen = true;
          break;
        }
        const legal = legalActions(g, 0);
        if (legal.length > 0) {
          const pass = legal.find((a) => a.type === 'pass');
          await send(room, c, toMessage(pass ?? legal.find((a) => a.type === 'discard') ?? legal[0]!));
          continue;
        }
        if (host.alarmMs === null) break;
        host.clock += host.alarmMs;
        room.alarm();
      }
    }
    expect(seen).toBe(true);
  });

  it('plays a 敲麻 hand with four people, forced moves made by the timer', async () => {
    const ctx = await fullTable();
    await send(ctx.room, ctx.conns[0]!, { t: 'config', preset: 'qiaoma' });
    await send(ctx.room, ctx.conns[0]!, { t: 'start' });
    await playHand(ctx, [0, 1, 2, 3]);
    expect(ctx.room.gameState!.phase).toBe('handOver');
  });

  it('gives a seated person the finished hands only', async () => {
    const ctx = await fullTable();
    const { room, conns } = ctx;
    await send(room, conns[0]!, { t: 'start' });
    expect((await room.history(token(0)))!.hands).toEqual([]);
    await playHand(ctx, [0, 1, 2, 3]);
    const h = (await room.history(token(2)))!;
    expect(h.you).toBe(2);
    expect(h.hands).toHaveLength(1);
    expect(h.scores).toEqual(room.gameState!.scores);
    expect(h.seats.every((s) => s.name)).toBe(true);
    expect(await room.history(token(9))).toBeNull();
    expect(await room.history('')).toBeNull();
  });

  it('rebuilds the game from storage after a restart', async () => {
    const ctx = await fullTable();
    await send(ctx.room, ctx.conns[0]!, { t: 'start' });
    const s = ctx.room.gameState!;
    await send(ctx.room, ctx.conns[s.hand!.dealer]!, { t: 'discard', tile: s.hand!.hands[s.hand!.dealer]![0] });
    runTimers(ctx.host, ctx.room, 2000, 1);
    const again = new Room(ctx.host);
    expect(again.gameState!.hand!.hands).toEqual(ctx.room.gameState!.hand!.hands);
  });
});

describe('Codes and the invite page', () => {
  it('makes codes without look-alike characters', () => {
    for (let i = 0; i < 50; i++) expect(newCode()).toMatch(CODE_PATTERN);
  });
  it('shows the table and who is seated', () => {
    const html = invitePage('K7QXRM', { code: 'K7QXRM', status: 'lobby', names: ['Ann', null, null, null], open: true });
    expect(html).toContain('上海麻将');
    expect(html).toContain('Ann is at the table');
    expect(html).toContain('/play/K7QXRM');
  });
});
