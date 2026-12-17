# 0005. TypeScript with a pure, shared rules engine

- Status: Proposed
- Date: 2026-12-17

## Context

The rules (win detection, patterns, flower counting, 勒子, liability, settlement) are the hardest part and must be identical on the server, in tests, in computer players, and in the app's hints.

## Decision

Write the engine in TypeScript as a pure package, `packages/engine`, with no network, storage, timers, UI or randomness source. It exposes `decide(state, action)` returning events or a rule error, `apply(state, event)`, `viewFor(state, seat)`, and helpers such as `legalActions`, `winningTiles` and `scoreHand`. The server, the app and the bots import it.

## Consequences

- One implementation of every rule, fully unit tested.
- The app can show "waiting on" tiles and grey out illegal choices instantly, while the server stays the authority.
- The engine must stay free of platform APIs so it runs in Workers, React Native and Node.
