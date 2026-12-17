# 0010. Secure shuffle with a stored seed

- Status: Proposed
- Date: 2026-12-17

## Context

Players must trust the wall is fair, and replays need the same wall (ADR 0004). The engine must stay deterministic (ADR 0005).

## Decision

For each hand the room generates a seed with `crypto.getRandomValues`, the engine shuffles the 144 tiles with Fisher-Yates driven by a seeded generator, and the seed is stored in the `HandStarted` event. The first dealer's dice roll uses the same seed. Seeds are never sent to phones before the hand ends. A commit-reveal hash can be added later, as planned in 80 Points.

## Consequences

- Every hand replays exactly.
- The engine takes a seed and never creates randomness itself; bots get their randomness the same way.
