# 0003. Cloudflare Durable Objects, one room per table

- Status: Proposed
- Date: 2026-12-17

## Context

The server must push updates to four phones live. Mahjong adds needs beyond plain turn taking:

- **Secret hands**, so each phone gets its own view.
- **Claim windows** after every discard: several seats may answer at once, and the highest priority claim must win, not the fastest network.
- **Timers**: the claim window, a turn nudge, and computer players' thinking time.

80 Points compared a room service with Firebase and chose Durable Objects for the same reasons.

## Decision

Use Cloudflare Durable Objects. Each table is one Durable Object that runs the rules engine, stores the event log in its built-in SQLite storage, holds the WebSocket connections with the Hibernation API, runs claim windows with alarms, and plays computer seats.

## Consequences

- One object handles one action at a time, so claim resolution is simple: collect answers until the window closes, then apply the highest priority.
- The free plan covers games among friends: about 100 discards per hand and four players is well under 100,000 requests a day, and idle tables cost nothing with hibernation.
- Tied to Cloudflare's runtime; the engine stays plain TypeScript (ADR 0005), so only the thin room layer would move.
