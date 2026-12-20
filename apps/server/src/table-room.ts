/** The Durable Object for one table: adapts SQLite storage, hibernating WebSockets and alarms to Room. */
import { DurableObject } from 'cloudflare:workers';
import type { Event, Seat } from '@shanghai/engine';
import { Room, type Conn, type RoomMeta, type RoomStorage, type SeatRecord } from './room.js';
import type { TableLook } from '@shanghai/protocol';

export interface Env {
  TABLES: DurableObjectNamespace<TableRoom>;
  /** Expo Go link to the published app, for the invite page's "Open in the app" button. Empty hides it. */
  APP_URL?: string;
}

type Attachment = { seat: Seat | null };

export class TableRoom extends DurableObject<Env> {
  private room: Room;
  private conns = new WeakMap<WebSocket, Conn>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const sql = ctx.storage.sql;
    sql.exec(`CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS seats (seat INTEGER PRIMARY KEY, body TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS events (seq INTEGER PRIMARY KEY, at INTEGER NOT NULL, type TEXT NOT NULL, body TEXT NOT NULL);`);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));

    const storage: RoomStorage = {
      getMeta: () => {
        const row = sql.exec<{ value: string }>(`SELECT value FROM meta WHERE key = 'room'`).toArray()[0];
        return row ? (JSON.parse(row.value) as RoomMeta) : null;
      },
      setMeta: (meta) => {
        sql.exec(`INSERT OR REPLACE INTO meta (key, value) VALUES ('room', ?)`, JSON.stringify(meta));
      },
      // The token is stored only as its hash, inside the seat record.
      getSeats: () => sql.exec<{ body: string }>(`SELECT body FROM seats`).toArray().map((r) => JSON.parse(r.body) as SeatRecord),
      putSeat: (r) => {
        sql.exec(`INSERT OR REPLACE INTO seats (seat, body) VALUES (?, ?)`, r.seat, JSON.stringify(r));
      },
      deleteSeat: (seat) => {
        sql.exec(`DELETE FROM seats WHERE seat = ?`, seat);
      },
      appendEvents: (events) => {
        const at = Date.now();
        for (const e of events) {
          sql.exec(`INSERT INTO events (seq, at, type, body) VALUES ((SELECT COALESCE(MAX(seq), 0) + 1 FROM events), ?, ?, ?)`, at, e.type, JSON.stringify(e));
        }
      },
      loadEvents: () => sql.exec<{ body: string }>(`SELECT body FROM events ORDER BY seq`).toArray().map((r) => JSON.parse(r.body) as Event),
      transaction: (fn) => ctx.storage.transactionSync(fn),
    };

    this.room = new Room({
      storage,
      conns: () => ctx.getWebSockets().map((ws) => this.conn(ws)),
      setSeat: (conn, seat) => {
        const ws = ctx.getWebSockets().find((w) => this.conns.get(w) === conn);
        ws?.serializeAttachment({ seat } satisfies Attachment);
      },
      deleteAll: () => {
        sql.exec(`DELETE FROM events; DELETE FROM seats; DELETE FROM meta;`);
        void ctx.storage.deleteAlarm();
      },
      setAlarm: (ms) => {
        if (ms === null) void ctx.storage.deleteAlarm();
        else void ctx.storage.setAlarm(Date.now() + ms);
      },
      now: () => Date.now(),
      randomSeed: () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join(''),
      sha256: async (text) => {
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
      },
    });
  }

  init(code: string, creatorName: string, token: string, look?: TableLook): Promise<boolean> {
    return this.room.init(code, creatorName, token, look);
  }

  preview() {
    return this.room.preview();
  }

  remove(token: string) {
    return this.room.remove(token);
  }

  history(token: string) {
    return this.room.history(token);
  }

  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    if (!this.room.exists) return new Response('No such table', { status: 404 });
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ seat: null } satisfies Attachment);
    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== 'string') return ws.close(1003, 'Text only');
    await this.room.onMessage(this.conn(ws), message);
  }

  override async webSocketClose(ws: WebSocket): Promise<void> {
    const conn = this.conn(ws);
    const seat = conn.seat;
    conn.seat = null;
    try {
      ws.serializeAttachment({ seat: null } satisfies Attachment);
    } catch {
      // Already gone.
    }
    this.room.onClose(seat);
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws);
  }

  override async alarm(): Promise<void> {
    this.room.alarm();
  }

  private conn(ws: WebSocket): Conn {
    let conn = this.conns.get(ws);
    if (!conn) {
      const att = (ws.deserializeAttachment() as Attachment | null) ?? { seat: null };
      conn = { seat: att.seat, send: (text) => ws.send(text), close: (code, reason) => ws.close(code, reason) };
      this.conns.set(ws, conn);
    }
    return conn;
  }
}
