# Architecture decision records

Each file records one decision: the context, what was decided, and what follows from it. Status is **Accepted** (decided, reflected in [SPEC.md](../SPEC.md)) or **Proposed** (a recommendation waiting for a decision). All of these start as Proposed for Wei Ru's review.

| ADR | Title | Status |
| --- | --- | --- |
| [0001](0001-same-stack-as-eighty-points.md) | Same stack and approach as 80 Points, in its own repository | Proposed |
| [0002](0002-authoritative-game-server.md) | Authoritative game server holds the wall and all hands | Proposed |
| [0003](0003-durable-objects-room-per-table.md) | Cloudflare Durable Objects, one room per table | Proposed |
| [0004](0004-event-log-source-of-truth.md) | Event log as the source of truth | Proposed |
| [0005](0005-typescript-shared-rules-engine.md) | TypeScript with a pure, shared rules engine | Proposed |
| [0006](0006-no-accounts-device-tokens.md) | No accounts in v1: names, device tokens, invite links | Proposed |
| [0007](0007-app-enforces-rules.md) | The app enforces every rule and does the counting | Proposed |
| [0008](0008-monorepo-layout.md) | Monorepo with pnpm workspaces | Proposed |
| [0009](0009-message-protocol.md) | Typed message protocol with per-seat snapshots | Proposed |
| [0010](0010-shuffle-randomness.md) | Secure shuffle with a stored seed | Proposed |
| [0011](0011-claim-windows.md) | Claim windows and priority after each discard | Proposed |
| [0012](0012-configurable-rule-sets.md) | Rule sets as configs: 清混碰 and 敲麻, with tunable house rules | Proposed |
| [0013](0013-scoring-model.md) | Scoring model: flowers, multipliers and the 勒子 cap, in points only | Proposed |
| [0014](0014-computer-players.md) | Computer players can fill empty seats from v1 | Proposed |
| [0015](0015-timeouts-disconnects.md) | Timeouts and disconnects | Proposed |
| [0016](0016-testing-strategy.md) | Testing strategy for the rules engine | Proposed |
| [0017](0017-deployment-environments.md) | Deployment and environments | Proposed |
| [0018](0018-worlds-and-themes.md) | Worlds and themes: a table look, separate from the rules | Proposed |
| [0019](0019-play-chips-not-money.md) | Play chips, never money | Accepted |

New ADRs copy [template.md](template.md) and take the next number. An accepted ADR is not edited to change its decision; a new ADR supersedes it.
