# 0004. Event log as the source of truth

- Status: Proposed
- Date: 2026-12-17

## Context

Players drop and rejoin. Disputes ("I called 碰 first!") need an answer. Flower counting and liability have many cases and need easy debugging.

## Decision

Each table keeps an append-only log of events: hand started (with the seed), tiles dealt, flower replaced, tile drawn, tile discarded, claim made or passed, claim resolved, meld shown, kong declared, 敲 declared, win, hand settled. The current state is a pure function of the log, computed by the rules engine. Snapshots may be cached; the log wins.

## Consequences

- Reconnecting is "send me the view at the latest event".
- Any hand can be replayed step by step, including the claim answers that were overruled.
- Engine tests are written as event sequences with an expected state.
- Events carry a version, and the rules config is stored with the game (ADR 0012), so old games replay correctly.
