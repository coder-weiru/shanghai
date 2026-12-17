# 0009. Typed message protocol with per-seat snapshots

- Status: Proposed
- Date: 2026-12-17

## Context

Phones and the room exchange messages over WebSocket. Hidden tiles must never leak, phones reconnect often, and client and server may briefly run different versions after a deploy.

## Decision

As in 80 Points: after every event, the server sends each seat a full snapshot of its view (a few kilobytes), with the latest public event for animation. Messages are TypeScript types with Zod validation in `packages/protocol`, and every message carries a protocol version; an incompatible client is asked to refresh.

Client to server: `hello`, `join`, `setRules`, `addBot`, `start`, `discard`, `claim` (胡, 杠, 碰 or 吃 with the chosen tiles), `pass`, `kong` (concealed or added), `selfWin`, `ready` (敲), `nextHand`. Server to client: `view` and `error`.

## Consequences

- The simplest client: it renders whatever view arrives.
- Claim buttons come from the view's list of legal actions, so the client never decides legality.
- More bandwidth than diffs, irrelevant at this scale.
