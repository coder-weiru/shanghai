# 0001. Same stack and approach as 80 Points, in its own repository

- Status: Proposed
- Date: 2026-12-17

## Context

Wei Ru asked for Shanghai Mahjong to be built with a stack like 80 Points (`coder-weiru/eighty-points`), with the spec, ADRs and design written before the build. 80 Points is an Expo (React Native) app, a Cloudflare Worker with one Durable Object per table, and a pure TypeScript rules engine, in a pnpm monorepo. Its room, invite, identity and deploy layers already work for four friends on phones.

The two games share the table plumbing (lobby, invites, seats, reconnect, per-seat views) but have nothing in common in their rules.

## Options

1. **A separate repository (`coder-weiru/shanghai`) with the same stack and layout, copying 80 Points' room, invite and app shell code as a starting point.**
2. Add mahjong to the 80 Points repository as a second game, sharing the server and app.
3. Extract a shared "table platform" package first, then build both games on it.

## Recommendation

Option 1. Each game keeps its own release cycle, its own Worker and its own Expo project, and nothing in 80 Points has to change. The copied code is small (the room shell, invites, device tokens, the connection hook), and the decisions behind it are restated in ADRs 0002 to 0009 so this repository stands on its own. If a third game comes, option 3 becomes worth it.

## Consequences

- A fix to the shared plumbing has to be made in both repositories until a platform package exists.
- Mahjong can choose differently where it needs to (claim windows, computer players) without affecting 80 Points.
- Two Cloudflare Workers and two Expo projects, both within free plans for friends' games.
