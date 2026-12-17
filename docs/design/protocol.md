# Message protocol design

- Package: `packages/protocol`
- Status: Draft for review
- Related: ADR [0009](../adr/0009-message-protocol.md), [0011](../adr/0011-claim-windows.md), [engine](engine.md), [server](server.md)

## Purpose

The typed messages between phones and a table room, with Zod validation on both ends. Shaped like 80 Points' protocol so the room and connection code can be reused.

## Transport

One WebSocket per phone per table at `/api/tables/:code/ws`. JSON messages. Every message has `pv` (protocol version). The server answers an incompatible version with `error { code: 'upgrade' }`.

## Client to server

| Message | Fields | When |
| --- | --- | --- |
| `hello` | `token` | first message; the server replies with a `view` |
| `join` | `name`, `seat?` | take a seat in the lobby |
| `setRules` | partial `RulesConfig` | creator, lobby only |
| `setLook` | `world?`, `theme?` | creator, lobby only (ADR 0018) |
| `setFigure` | `figure` | own seat, lobby |
| `addBot` / `removeBot` | `seat` | creator, lobby, or for a disconnected seat |
| `start` | | creator, four seats filled |
| `discard` | `tile` | own turn |
| `kong` | `kind`, `how: 'concealed' \| 'added'` | own turn |
| `selfWin` | | own turn |
| `ready` | | own turn, 敲麻 |
| `claim` | `type: 'win' \| 'kong' \| 'pung' \| 'chow'`, `tiles?` | claim window |
| `pass` | | claim window |
| `autoPass` | `on: boolean` | any time; 吃 and 碰 only |
| `nextHand` | | result screen |
| `say` | `line` (0 to 11) | any time; the app shows the world's line with that number |
| `emoji` | `emoji` (0 to 15) | any time; at most one every 0.7 s per seat |

Every action carries `at`, the event id the phone last saw, so a stale tap (for example a claim after the window closed) is rejected cleanly.

## Server to client

- `view { eventId, view: SeatView, lastEvent: PublicEvent | null }` after every event.
- `error { code, message }`.

## SeatView

```ts
type SeatView = {
  table: { code: string; phase: 'lobby' | 'playing' | 'result' | 'over'; rules: RulesConfig;
           look: { world: WorldId; theme: ThemeChoice } };
  seats: { name: string; figure: FigureSlot | null; bot: boolean; connected: 'on' | 'away' | 'off'; wind: Wind; score: number }[];
  me: { seat: Seat; hand: TileId[]; legal: Action[]; waitingOn: KindIndex[]; autoPass: boolean };
  hand: {
    dealer: Seat; prevailingWind: Wind; wallLeft: number; turn: Seat;
    melds: PublicMeld[][];          // concealed kongs shown face down to others
    flowers: TileId[][]; discards: TileId[][]; ready: boolean[];
    mouths: number[][];
    claimWindow: { endsAt: number } | null;   // same for every seat
    handCounts: number[];
  } | null;
  result: Breakdown & { transfers: Transfer[] } | null;
};
```

During the claim window every seat gets the same `claimWindow`; only seats with a legal claim have entries in `me.legal`, so nothing else differs between eligible and ineligible seats (ADR 0011).

## Errors

`not-your-turn`, `illegal`, `stale`, `window-closed`, `not-creator`, `table-full`, `upgrade`. Each has a short human message the app shows as is.
