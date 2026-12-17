# 0008. Monorepo with pnpm workspaces

- Status: Proposed
- Date: 2026-12-17

## Context

The pieces are the same as in 80 Points: the engine, the message protocol, the game server and the phone app, plus computer players.

## Options

1. **One repo, pnpm workspaces**: `packages/engine` (including bots), `packages/protocol`, `apps/server`, `apps/mobile`.
2. Separate packages for bots.

## Recommendation

Option 1, with bots inside the engine package (`packages/engine/src/bot`) because they only call engine functions. Node 22+, pnpm, one TypeScript config base, Vitest for tests, GitHub Actions CI, as in 80 Points.

## Consequences

- One `pnpm install`, one CI pipeline, one pull request for an engine change and both of its users.
- Bots can be moved out later without changing their callers.
