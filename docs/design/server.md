# Game server design

- App: `apps/server` (Cloudflare Worker + Durable Objects)
- Status: Draft for review
- Related: ADR [0002](../adr/0002-authoritative-game-server.md), [0003](../adr/0003-durable-objects-room-per-table.md), [0004](../adr/0004-event-log-source-of-truth.md), [0011](../adr/0011-claim-windows.md), [0014](../adr/0014-computer-players.md), [0015](../adr/0015-timeouts-disconnects.md), [protocol](protocol.md)

## Purpose

One Worker and one `TableRoom` Durable Object per table. The room owns the event log, runs the engine, runs claim windows and bots on timers, and sends each seat its view. The Worker shell, invite page, table directory and author key are copied from 80 Points (ADR 0001).

## HTTP routes

| Route | Job |
| --- | --- |
| `POST /api/tables` | Create a table with the creator's look (world and theme); returns the code and the creator's token. |
| `GET /api/tables/:code/history` | Header `Authorization: Bearer <token>`. For a person seated at the table: seats, totals and every finished hand (`finishedHands` in the engine: winners, breakdowns, score changes and all four hands as shown at the end). A hand still being played is never included. 404 otherwise. |
| `GET /api/tables/:code/ws` | WebSocket upgrade into the room. |
| `GET /t/:code` | Invite page: open in the app, or play in the browser. |
| other paths | The web build of the app. |

## Room storage (SQLite)

- `events(id INTEGER PRIMARY KEY, v, type, body)`: the log.
- `seats(seat, token_hash, name, bot)`.
- `meta(key, value)`: rules config, look (world and theme, ADR 0018), created time, creator token hash.
- `seats` also stores each player's figure slot.
- The current `GameState` is cached in memory and rebuilt from the log after the room wakes.

## Handling an action

1. Validate the message with Zod and match the token to a seat.
2. Reject a stale `at`.
3. `decide(state, action)`; on error, send `error` to that socket only.
4. Append the events in one transaction, `apply` them, then send every seat its `viewFor`.
5. Schedule whatever timer the new phase needs.

## Timers (alarms)

A Durable Object has one alarm, so the room keeps a small queue of due times and sets the alarm to the earliest:

| Timer | Length | On fire |
| --- | --- | --- |
| Deal pace | 250 ms per block | next `Dealt` or `FlowerReplaced` |
| Claim window minimum | `rules.claimWindowMs.min` (1.2 s) | close early if every eligible seat answered |
| Claim window maximum | `rules.claimWindowMs.max` (8 s) | pass for silent seats, `resolveClaims` |
| Auto-discard after 敲 | 600 ms | emit the forced discard or kong |
| Bot thinking | 0.8 to 1.5 s | `botAction` for the bot's seat |
| Turn nudge | 30 s, then 60 s and 90 s | add a `Nudged { seat, n }` public event; the app picks the line |

## Claim windows

After `Discarded`, the room asks the engine for each seat's legal claims, records the window's `endsAt`, and sends views. Answers are stored as `ClaimMade` or `ClaimPassed` events as they arrive (so a replay shows who answered what). Bots and auto-pass seats answer immediately in the log, but the window still lasts at least the minimum. When the window closes, `resolveClaims` runs and play continues.

## Bots

Bots are seats with `bot: true`. The room calls `botAction(viewFor(state, seat), rng)` with an rng seeded from the hand seed and the event id, so bot games replay exactly. A bot never sees more than its own view.

## Limits and cost

At most 10 actions a second per socket. A hand is roughly 150 to 250 events; with hibernation, a game among friends is far inside the free plan.

## Local development and tests

`wrangler dev` runs the Worker locally. Room tests use the fakes from 80 Points (an in-memory storage and socket) with the real engine, and drive whole hands with four bots.


## Implementation status (first server PR)

Built in `apps/server`: `src/room.ts` holds the table logic with no Cloudflare imports (tested with a fake host in `test/`), `src/table-room.ts` adapts it to a Durable Object with SQLite storage, WebSocket hibernation and alarms, and `src/index.ts` routes `POST /api/tables`, `GET /api/tables/:code`, the WebSocket at `/api/tables/:code/ws` `GET /api/tables/:code/history`, and the invite page at `/t/:code`. Claim windows last at least 1.2 s and at most 8 s whoever can claim, computer players answer after 0.4 s and move after 0.9 s, and a 敲 seat's forced move goes out after 0.7 s. Not built yet: pause and resume beyond the basic messages, deploy settings.
