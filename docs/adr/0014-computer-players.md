# 0014. Computer players can fill empty seats from v1

- Status: Proposed
- Date: 2026-12-17

## Context

Mahjong needs exactly four players, and gathering four friends at once is the hardest part. 80 Points left bots for later. The one-phone prototype (Milestone 3) also needs opponents.

## Options

1. **A simple rule-based bot in the engine package, which the room plays for empty seats.**
2. No bots in v1.
3. A strong bot (search or learned) from the start.

## Recommendation

Option 1. The first bot keeps the tiles closest to a winning hand under the table's rule set (for example chasing a flush in 清混碰), claims 胡 always and 碰 or 杠 when it helps, and discards the least useful tile. It sees only its own seat view, never the wall or other hands. A stronger bot can replace it later behind the same interface.

## Consequences

- A table can start with one to three humans.
- The bot is a client of `viewFor` and `legalActions`, which also tests that views contain enough to play.
- Bot seats are marked on the table and in the result, so nobody mistakes them for people.

## Update (Dec 2026)

The default player now also defends and counts tiles (see `docs/design/engine.md`, `bot.ts`). The first player is kept as `basicBotAction`, both as an easy level for later and as the yardstick the default player is measured against.
