/**
 * One table's room, independent of the Cloudflare runtime so it can be tested in Node.
 * The Durable Object in table-room.ts adapts storage, sockets and alarms to these interfaces.
 * See docs/design/server.md and ADR 0011 (claim windows).
 */
import {
  allAnswered, apply, botAction, decide, finishedHands, forcedAction, initialGame, legalActions, replay, viewFor, SEATS,
  type Action, type Event, type GameState, type Seat,
} from '@shanghai/engine';
import {
  CLOSE, DEFAULT_LOBBY_RULES, FIGURE_SLOTS, PROTOCOL_VERSION, REACT_INTERVAL_MS, SAY_INTERVAL_MS, parseClientMessage, publicEvent,
  type ClientMessage, type ErrorCode, type LobbyRules, type PublicEvent, type ServerMessage, type TableHistory, type TableLook, type TableStatus, type TableView, type VoiceChoice,
} from '@shanghai/protocol';

/** A bot "thinks" this long before a move on its turn. Slowed to a real table's pace (Wei Ru, Dec 20). */
export const BOT_DELAY_MS = 1800;
/** Bots answer a claim window this soon after it opens (the window still lasts its minimum). */
export const BOT_CLAIM_DELAY_MS = 1000;
/** After 敲 the drawn tile goes out on its own after this pause, so everyone sees it. */
export const FORCED_DELAY_MS = 1200;
export const RATE_LIMIT_PER_SECOND = 20;
/** A finished, abandoned or never-started table is deleted this long after it ended (or was created). */
export const RETENTION_MS = 365 * 24 * 60 * 60 * 1000;
export const DEFAULT_LOOK: TableLook = { world: 'classic', theme: 'auto' };

export type RoomMeta = {
  code: string;
  createdAt: number;
  status: TableStatus;
  creatorSeat: Seat;
  rules: LobbyRules;
  look: TableLook;
  endedAt?: number;
  lastActiveAt?: number;
  /** Who paused the game, while it is paused. */
  pausedBy?: Seat;
};

export type SeatRecord = { seat: Seat; name: string; tokenHash: string; joinedAt: number; figure: number | null; bot?: boolean; autoPass?: boolean; voice?: VoiceChoice };

export interface RoomStorage {
  getMeta(): RoomMeta | null;
  setMeta(meta: RoomMeta): void;
  getSeats(): SeatRecord[];
  putSeat(record: SeatRecord): void;
  deleteSeat(seat: Seat): void;
  appendEvents(events: readonly Event[]): void;
  loadEvents(): Event[];
  transaction(fn: () => void): void;
}

export interface Conn {
  seat: Seat | null;
  send(text: string): void;
  close(code: number, reason: string): void;
}

export interface RoomHost {
  storage: RoomStorage;
  conns(): Conn[];
  setSeat(conn: Conn, seat: Seat): void;
  deleteAll(): void;
  setAlarm(ms: number | null): void;
  now(): number;
  randomSeed(): string;
  sha256(text: string): Promise<string>;
}

export class Room {
  private meta: RoomMeta | null;
  private seats: Map<Seat, SeatRecord>;
  private game: GameState | null = null;
  private seq = 0;
  /** When the open claim window opened, and when the last move landed (for bot and forced-move pacing). */
  private windowAt = 0;
  private movedAt = 0;
  private lastSaid = new Map<Seat, number>();
  private lastReacted = new Map<Seat, number>();
  private rate = new WeakMap<Conn, { second: number; count: number }>();

  constructor(private host: RoomHost) {
    this.meta = host.storage.getMeta();
    this.seats = new Map(host.storage.getSeats().map((r) => [r.seat, r]));
    if (this.meta && this.meta.status !== 'lobby') {
      const events = host.storage.loadEvents();
      this.game = replay(events, this.meta.rules);
      this.seq = events.length;
    }
    // After a restart, an open claim window starts its timer again.
    this.windowAt = this.movedAt = host.now();
  }

  get gameState(): GameState | null {
    return this.game;
  }

  get exists(): boolean {
    return this.meta !== null;
  }

  async init(code: string, creatorName: string, token: string, look?: TableLook): Promise<boolean> {
    if (this.meta) return false;
    const tokenHash = await this.host.sha256(token);
    this.meta = { code, createdAt: this.host.now(), status: 'lobby', creatorSeat: 0, rules: { ...DEFAULT_LOBBY_RULES }, look: look ?? DEFAULT_LOOK };
    const record: SeatRecord = { seat: 0, name: creatorName, tokenHash, joinedAt: this.host.now(), figure: 0 };
    this.seats.set(0, record);
    this.host.storage.transaction(() => {
      this.host.storage.setMeta(this.meta!);
      this.host.storage.putSeat(record);
    });
    this.schedule();
    return true;
  }

  preview(): { code: string; status: TableStatus; names: (string | null)[]; open: boolean } | null {
    if (!this.meta) return null;
    return { code: this.meta.code, status: this.meta.status, names: SEATS.map((s) => this.nameOf(s)), open: this.meta.status === 'lobby' && this.seats.size < 4 };
  }

  /**
   * The creator deletes the table, in any state (Wei Ru, Dec 20): everyone is disconnected and nothing is kept.
   * 'deleted', 'forbidden' for anyone else seated here, or 'missing' for a stranger or a table that is gone.
   */
  async remove(token: string): Promise<'deleted' | 'forbidden' | 'missing'> {
    if (!this.meta || !token) return 'missing';
    const tokenHash = await this.host.sha256(token);
    const record = [...this.seats.values()].find((r) => !r.bot && r.tokenHash === tokenHash);
    if (!record) return 'missing';
    if (record.seat !== this.meta.creatorSeat) return 'forbidden';
    this.purge('Table deleted');
    return 'deleted';
  }

  /** The finished hands, for a player seated at the table (people only, found by their token), else null. */
  async history(token: string): Promise<TableHistory | null> {
    if (!this.meta || !token) return null;
    const tokenHash = await this.host.sha256(token);
    const record = [...this.seats.values()].find((r) => !r.bot && r.tokenHash === tokenHash);
    if (!record) return null;
    const hands = this.meta.status === 'lobby' ? [] : finishedHands(this.host.storage.loadEvents(), this.meta.rules);
    return {
      code: this.meta.code,
      you: record.seat,
      status: this.meta.status,
      rules: this.meta.rules,
      look: this.meta.look,
      seats: SEATS.map((s) => {
        const r = this.seats.get(s);
        return { seat: s, name: this.nameOf(s), figure: r?.figure ?? null, ...(r?.bot ? { bot: true } : {}) };
      }),
      scores: [0, 1, 2, 3].map((i) => hands.reduce((n, h) => n + h.deltas[i]!, 0)),
      hands,
    };
  }

  async onMessage(conn: Conn, text: string): Promise<void> {
    if (!this.meta) return conn.close(CLOSE.UNAUTHORIZED, 'No such table');
    if (!this.withinRate(conn)) return conn.close(CLOSE.RATE, 'Too many messages');
    const msg = parseClientMessage(text);
    if (!msg) return this.error(conn, 'BAD_MESSAGE', 'That message was not understood.');
    if (conn.seat === null) {
      if (msg.t !== 'hello') return conn.close(CLOSE.UNAUTHORIZED, 'Say hello first');
      return this.hello(conn, msg);
    }
    if (msg.t === 'hello') return this.error(conn, 'BAD_MESSAGE', 'Already joined.', msg.rid);
    this.handle(conn, conn.seat, msg);
  }

  onClose(seat: Seat | null): void {
    if (seat !== null) this.broadcast();
  }

  /** The timer: claim windows close, bots move, and a ready (敲) player's forced move is made. */
  alarm(): void {
    const expires = this.expiresAt();
    if (expires !== null && this.host.now() >= expires) return this.purge();
    this.step();
    this.schedule();
  }

  // ---- connection ----

  private async hello(conn: Conn, msg: Extract<ClientMessage, { t: 'hello' }>): Promise<void> {
    if (msg.v !== PROTOCOL_VERSION) {
      this.error(conn, 'UPGRADE_REQUIRED', 'Please update the app.', msg.rid);
      return conn.close(CLOSE.UPGRADE, 'Upgrade required');
    }
    const tokenHash = await this.host.sha256(msg.token);
    let record = [...this.seats.values()].find((r) => r.tokenHash === tokenHash);
    if (!record) {
      if (this.meta!.status !== 'lobby') {
        // A game against computer players (one person, three bots) can be picked up from any phone or app with the
        // table code alone (Wei Ru, Dec 20): iPhone keeps Safari and the Home Screen app apart, so the same person
        // comes back with a new token. The seat moves to the new token. With two or more people the seat stays theirs.
        const people = [...this.seats.values()].filter((r) => !r.bot);
        if (people.length !== 1) {
          this.error(conn, 'UNAUTHORIZED', 'This game has already started.', msg.rid);
          return conn.close(CLOSE.UNAUTHORIZED, 'Game started');
        }
        record = { ...people[0]!, tokenHash, ...(msg.name ? { name: msg.name } : {}) };
        this.seats.set(record.seat, record);
        this.host.storage.putSeat(record);
      }
    }
    if (!record) {
      const free = SEATS.find((s) => !this.seats.has(s));
      if (free === undefined) {
        this.error(conn, 'TABLE_FULL', 'This table is full.', msg.rid);
        return conn.close(CLOSE.UNAUTHORIZED, 'Table full');
      }
      record = { seat: free, name: msg.name ?? '', tokenHash, joinedAt: this.host.now(), figure: this.freeFigure() };
      this.seats.set(free, record);
      this.host.storage.putSeat(record);
    }
    for (const other of this.host.conns()) {
      if (other !== conn && other.seat === record.seat) {
        other.seat = null;
        other.close(CLOSE.REPLACED, 'Opened somewhere else');
      }
    }
    this.host.setSeat(conn, record.seat);
    conn.seat = record.seat;
    this.send(conn, { t: 'welcome', seat: record.seat, isCreator: record.seat === this.meta!.creatorSeat, v: PROTOCOL_VERSION });
    this.broadcast();
    this.schedule();
  }

  // ---- messages ----

  private handle(conn: Conn, seat: Seat, msg: ClientMessage): void {
    const meta = this.meta!;
    const creator = seat === meta.creatorSeat;
    const lobbyOnly = () => meta.status !== 'lobby' && (this.error(conn, 'NOT_NOW', 'That is fixed once the game starts.', msg.rid), true);
    switch (msg.t) {
      case 'sit': {
        if (lobbyOnly()) return;
        if (this.seats.has(msg.seat)) return this.error(conn, 'SEAT_TAKEN', 'That seat is taken.', msg.rid);
        this.moveSeat(seat, msg.seat, conn);
        return this.broadcast();
      }
      case 'rename':
        this.putSeat({ ...this.seats.get(seat)!, name: msg.name });
        return this.broadcast();
      case 'figure': {
        if ([...this.seats.values()].some((r) => r.seat !== seat && !r.bot && r.figure === msg.slot)) {
          return this.error(conn, 'NOT_NOW', 'Someone else picked that figure.', msg.rid);
        }
        this.putSeat({ ...this.seats.get(seat)!, figure: msg.slot });
        // A computer player holding that figure moves to a free one, so no two seats look alike.
        const bot = [...this.seats.values()].find((r) => r.bot && r.figure === msg.slot);
        if (bot) this.putSeat({ ...bot, figure: this.freeFigure() });
        return this.broadcast();
      }
      case 'voice':
        // Everyone at the table hears this player in the voice they picked.
        this.putSeat({ ...this.seats.get(seat)!, voice: { kind: msg.kind, pitch: msg.pitch, ...(msg.style ? { style: msg.style } : {}) } });
        return this.broadcast();
      case 'autoPass':
        this.putSeat({ ...this.seats.get(seat)!, autoPass: msg.on });
        this.autoAnswer();
        this.schedule();
        return this.broadcast();
      case 'addBots':
      case 'removeBots': {
        if (!creator) return this.error(conn, 'NOT_CREATOR', 'Only the table creator can add or remove computer players.', msg.rid);
        if (lobbyOnly()) return;
        if (msg.t === 'addBots') this.addBots();
        else this.removeBots();
        return this.broadcast();
      }
      case 'swap': {
        if (!creator) return this.error(conn, 'NOT_CREATOR', 'Only the table creator can swap seats.', msg.rid);
        if (lobbyOnly()) return;
        this.swapSeats(msg.a, msg.b);
        return this.broadcast();
      }
      case 'config': {
        if (!creator) return this.error(conn, 'NOT_CREATOR', 'Only the table creator can change settings.', msg.rid);
        if (lobbyOnly()) return;
        const { t: _t, rid: _r, world, theme, ...rules } = msg;
        const clean = Object.fromEntries(Object.entries(rules).filter(([, v]) => v !== undefined)) as Partial<LobbyRules>;
        this.setMeta({
          ...meta,
          rules: { ...meta.rules, ...clean },
          look: { world: world ?? meta.look.world, theme: theme ?? meta.look.theme },
        });
        return this.broadcast();
      }
      case 'start': {
        if (!creator) return this.error(conn, 'NOT_CREATOR', 'Only the table creator can start.', msg.rid);
        if (meta.status !== 'lobby') return this.error(conn, 'NOT_NOW', 'The game has already started.', msg.rid);
        if (this.seats.size < 4) return this.error(conn, 'NOT_NOW', 'Waiting for four players.', msg.rid);
        this.game = initialGame(meta.rules);
        this.setMeta({ ...meta, status: 'playing' });
        return this.startHand(conn, msg.rid);
      }
      case 'nextHand': {
        if (meta.status !== 'playing' || this.game?.phase !== 'handOver') return this.error(conn, 'NOT_NOW', 'The hand is not over.', msg.rid);
        return this.startHand(conn, msg.rid);
      }
      case 'say':
      case 'react': {
        const now = this.host.now();
        const map = msg.t === 'say' ? this.lastSaid : this.lastReacted;
        if (now - (map.get(seat) ?? -Infinity) < (msg.t === 'say' ? SAY_INTERVAL_MS : REACT_INTERVAL_MS)) return;
        map.set(seat, now);
        const out: ServerMessage = msg.t === 'say' ? { t: 'said', seat, line: msg.line } : { t: 'reacted', seat, emoji: msg.emoji };
        for (const c of this.host.conns()) if (c.seat !== null) this.send(c, out);
        return;
      }
      case 'pause':
      case 'resume':
      case 'abandon': {
        // Anyone at the table may pause or resume (Wei Ru, Dec 20); only the creator may abandon.
        if (msg.t === 'abandon' && !creator) return this.error(conn, 'NOT_CREATOR', 'Only the table creator can do that.', msg.rid);
        const next: TableStatus = msg.t === 'pause' ? 'paused' : msg.t === 'resume' ? 'playing' : 'abandoned';
        const allowed = msg.t === 'pause' ? meta.status === 'playing' : msg.t === 'resume' ? meta.status === 'paused' : meta.status !== 'over';
        if (!allowed) return this.error(conn, 'NOT_NOW', 'Not now.', msg.rid);
        const { pausedBy: _, ...rest } = meta;
        this.setMeta({ ...rest, status: next, ...(next === 'paused' ? { pausedBy: seat } : {}), ...(next === 'abandoned' ? { endedAt: this.host.now() } : {}) });
        if (next === 'playing') this.windowAt = this.movedAt = this.host.now();
        this.broadcast();
        this.schedule();
        return;
      }
      case 'hello':
        return;
      default: {
        if (meta.status === 'paused') return this.error(conn, 'PAUSED', 'The game is paused.', msg.rid);
        if (meta.status !== 'playing' || !this.game) return this.error(conn, 'NOT_NOW', 'The game is not in progress.', msg.rid);
        const d = decide(this.game, toAction(seat, msg));
        if (!d.ok) return this.error(conn, 'RULE', d.error.message, msg.rid, d.error.code);
        this.commit(d.events);
        this.schedule();
      }
    }
  }

  private startHand(conn: Conn | null, rid?: string): void {
    const d = decide(this.game!, { type: 'startHand', seed: this.host.randomSeed() });
    if (!d.ok) {
      if (conn) this.error(conn, 'RULE', d.error.message, rid, d.error.code);
      return;
    }
    this.commit(d.events);
    this.schedule();
  }

  private act(action: Action): void {
    const d = decide(this.game!, action);
    if (d.ok) this.commit(d.events);
  }

  private commit(events: readonly Event[]): void {
    if (events.length === 0) return;
    const before = this.game!;
    const after = events.reduce(apply, before);
    const now = this.host.now();
    const over = after.phase === 'over';
    const meta = over ? { ...this.meta!, status: 'over' as const, endedAt: now, lastActiveAt: now } : { ...this.meta!, lastActiveAt: now };
    this.host.storage.transaction(() => {
      this.host.storage.appendEvents(events);
      this.host.storage.setMeta(meta);
    });
    const opened = after.hand?.phase === 'claims' && (before.hand?.phase !== 'claims' || events.some((e) => e.type === 'Discarded' || e.type === 'RobWindow'));
    this.game = after;
    this.meta = meta;
    this.seq += events.length;
    this.movedAt = now;
    if (opened) this.windowAt = now;
    this.autoAnswer();
    this.broadcast(events[events.length - 1]);
  }

  /** Players with auto-pass on answer a window at once unless they could win. */
  private autoAnswer(): void {
    const h = this.game?.hand;
    if (!h || h.phase !== 'claims') return;
    for (const r of this.seats.values()) {
      if (r.bot || !r.autoPass) continue;
      const legal = legalActions(this.game!, r.seat);
      if (legal.length > 0 && !legal.some((a) => a.type === 'claim' && a.claim.type === 'win') && legal.some((a) => a.type === 'pass')) {
        const d = decide(this.game!, { type: 'pass', seat: r.seat });
        if (d.ok) {
          this.host.storage.appendEvents(d.events);
          this.game = d.events.reduce(apply, this.game!);
          this.seq += d.events.length;
        }
      }
    }
  }

  // ---- timers ----

  private playing(): boolean {
    return !!this.meta && this.meta.status === 'playing' && this.game?.phase === 'playing' && !!this.game.hand;
  }

  private botSeats(): Seat[] {
    return [...this.seats.values()].filter((r) => r.bot).map((r) => r.seat);
  }

  /** When the next timed step is due, or null. */
  private nextDue(): number | null {
    if (!this.playing()) return null;
    const g = this.game!;
    const h = g.hand!;
    const win = g.config.claimWindowMs;
    if (h.phase === 'claims') {
      if (this.botSeats().some((s) => legalActions(g, s).length > 0)) return this.windowAt + BOT_CLAIM_DELAY_MS;
      if (allAnswered(g)) return this.windowAt + win.min;
      const max = this.claimMaxMs();
      return max === null ? null : this.windowAt + max;
    }
    if (h.phase === 'turn') {
      if (this.seats.get(h.turn)?.bot) return this.movedAt + BOT_DELAY_MS;
      if (forcedAction(g)) return this.movedAt + FORCED_DELAY_MS;
    }
    return null;
  }

  /**
   * How long a person has to answer a claim. Alone with computer players nobody is kept waiting, so the window
   * stays open until they tap (Wei Ru, Dec 20: "太快，我没有反应过来"); with friends it is the rules' maximum.
   */
  private claimMaxMs(): number | null {
    const people = [...this.seats.values()].filter((r) => !r.bot).length;
    return people <= 1 ? null : this.game!.config.claimWindowMs.max;
  }

  /** Does whatever is due now. */
  private step(): void {
    if (!this.playing()) return;
    const now = this.host.now();
    const due = this.nextDue();
    if (due === null || now < due) return;
    const g = this.game!;
    const h = g.hand!;
    if (h.phase === 'claims') {
      const bots = this.botSeats().filter((s) => legalActions(this.game!, s).length > 0);
      if (bots.length > 0) {
        for (const s of bots) {
          const a = botAction(viewFor(this.game!, s), Math.random);
          if (a) this.act(a);
        }
        return;
      }
      this.act({ type: 'closeClaims' });
      return;
    }
    if (this.seats.get(h.turn)?.bot) {
      const a = botAction(viewFor(g, h.turn), Math.random);
      if (a) this.act(a);
      return;
    }
    const forced = forcedAction(g);
    if (forced) this.act(forced);
  }

  private schedule(): void {
    const due = this.nextDue();
    const expires = this.expiresAt();
    const now = this.host.now();
    if (due !== null) this.host.setAlarm(Math.max(0, due - now));
    else this.host.setAlarm(expires === null ? null : Math.max(0, expires - now));
  }

  private expiresAt(): number | null {
    const m = this.meta;
    if (!m) return null;
    if (m.status === 'over' || m.status === 'abandoned') return (m.endedAt ?? m.createdAt) + RETENTION_MS;
    if (m.status === 'lobby') return m.createdAt + RETENTION_MS;
    return null;
  }

  private purge(reason = 'Table expired'): void {
    for (const c of this.host.conns()) c.close(CLOSE.UNAUTHORIZED, reason);
    this.host.deleteAll();
    this.meta = null;
    this.seats.clear();
    this.game = null;
    this.host.setAlarm(null);
  }

  // ---- seats ----

  /** null only for an empty seat. A player who gave no name is '' (the app shows their figure's name instead). */
  private nameOf(seat: Seat): string | null {
    const r = this.seats.get(seat);
    return r ? r.name : null;
  }

  private putSeat(r: SeatRecord): void {
    this.seats.set(r.seat, r);
    this.host.storage.putSeat(r);
  }

  private addBots(): void {
    const added: SeatRecord[] = [];
    for (const s of SEATS) {
      if (this.seats.has(s)) continue;
      // Computer players are the world's own figures (Wei Ru, Dec 19); the app shows the figure's name.
      const record: SeatRecord = { seat: s, name: '', tokenHash: `bot:${s}`, joinedAt: this.host.now(), figure: this.freeFigure(), bot: true };
      this.seats.set(s, record);
      added.push(record);
    }
    this.host.storage.transaction(() => added.forEach((r) => this.host.storage.putSeat(r)));
  }

  private removeBots(): void {
    const bots = [...this.seats.values()].filter((r) => r.bot);
    bots.forEach((r) => this.seats.delete(r.seat));
    this.host.storage.transaction(() => bots.forEach((r) => this.host.storage.deleteSeat(r.seat)));
  }

  private freeFigure(): number {
    const taken = new Set([...this.seats.values()].map((r) => r.figure));
    for (let f = 0; f < FIGURE_SLOTS; f++) if (!taken.has(f)) return f;
    return 0;
  }

  private moveSeat(from: Seat, to: Seat, conn: Conn): void {
    const record = { ...this.seats.get(from)!, seat: to };
    this.seats.delete(from);
    this.seats.set(to, record);
    let meta = this.meta!;
    if (meta.creatorSeat === from) meta = { ...meta, creatorSeat: to };
    this.host.storage.transaction(() => {
      this.host.storage.deleteSeat(from);
      this.host.storage.putSeat(record);
      this.host.storage.setMeta(meta);
    });
    this.meta = meta;
    this.host.setSeat(conn, to);
    conn.seat = to;
  }

  private swapSeats(a: Seat, b: Seat): void {
    const ra = this.seats.get(a);
    const rb = this.seats.get(b);
    let meta = this.meta!;
    if (meta.creatorSeat === a) meta = { ...meta, creatorSeat: b };
    else if (meta.creatorSeat === b) meta = { ...meta, creatorSeat: a };
    this.seats.delete(a);
    this.seats.delete(b);
    if (ra) this.seats.set(b, { ...ra, seat: b });
    if (rb) this.seats.set(a, { ...rb, seat: a });
    this.host.storage.transaction(() => {
      this.host.storage.deleteSeat(a);
      this.host.storage.deleteSeat(b);
      if (ra) this.host.storage.putSeat({ ...ra, seat: b });
      if (rb) this.host.storage.putSeat({ ...rb, seat: a });
      this.host.storage.setMeta(meta);
    });
    this.meta = meta;
    for (const c of this.host.conns()) {
      if (c.seat === a) { this.host.setSeat(c, b); c.seat = b; }
      else if (c.seat === b) { this.host.setSeat(c, a); c.seat = a; }
    }
  }

  private setMeta(meta: RoomMeta): void {
    this.meta = meta;
    this.host.storage.setMeta(meta);
  }

  private connected(seat: Seat): boolean {
    if (this.seats.get(seat)?.bot) return true;
    return this.host.conns().some((c) => c.seat === seat);
  }

  // ---- output ----

  private tableView(seat: Seat): TableView {
    const meta = this.meta!;
    const view: TableView = {
      code: meta.code,
      you: seat,
      status: meta.status,
      creatorSeat: meta.creatorSeat,
      rules: meta.rules,
      look: meta.look,
      ...(meta.status === 'paused' && meta.pausedBy !== undefined ? { pausedBy: meta.pausedBy } : {}),
      seats: SEATS.map((s) => {
        const r = this.seats.get(s);
        return { seat: s, name: this.nameOf(s), connected: this.connected(s), figure: r?.figure ?? null, ...(r?.bot ? { bot: true } : {}), ...(r?.autoPass ? { autoPass: true } : {}), ...(r?.voice ? { voice: r.voice } : {}) };
      }),
    };
    if (this.game) {
      view.game = viewFor(this.game, seat);
      const max = this.game.hand?.phase === 'claims' ? this.claimMaxMs() : null;
      if (max !== null) view.claimMsLeft = Math.max(0, this.windowAt + max - this.host.now());
    }
    return view;
  }

  private broadcast(last?: Event): void {
    for (const conn of this.host.conns()) {
      if (conn.seat === null) continue;
      const msg: ServerMessage = { t: 'view', seq: this.seq, table: this.tableView(conn.seat) };
      if (last) msg.last = publicEvent(last, conn.seat) satisfies PublicEvent;
      this.send(conn, msg);
    }
  }

  private send(conn: Conn, msg: ServerMessage): void {
    try {
      conn.send(JSON.stringify(msg));
    } catch {
      // The socket is closing.
    }
  }

  private error(conn: Conn, code: ErrorCode, message: string, rid?: string, rule?: string): void {
    const msg: ServerMessage = { t: 'error', code, message };
    if (rid !== undefined) msg.rid = rid;
    if (rule !== undefined) msg.rule = rule;
    this.send(conn, msg);
  }

  private withinRate(conn: Conn): boolean {
    const second = Math.floor(this.host.now() / 1000);
    const r = this.rate.get(conn);
    if (!r || r.second !== second) {
      this.rate.set(conn, { second, count: 1 });
      return true;
    }
    r.count++;
    return r.count <= RATE_LIMIT_PER_SECOND;
  }
}

type GameMessage = Extract<ClientMessage, { t: 'discard' | 'kong' | 'selfWin' | 'claim' | 'pass' }>;

function toAction(seat: Seat, msg: GameMessage): Action {
  switch (msg.t) {
    case 'discard': return { type: 'discard', seat, tile: msg.tile, ...(msg.ready ? { ready: true } : {}) };
    case 'kong': return { type: 'kong', seat, kind: msg.kind };
    case 'claim': return { type: 'claim', seat, claim: msg.claim };
    case 'selfWin': return { type: 'selfWin', seat };
    case 'pass': return { type: 'pass', seat };
  }
}
