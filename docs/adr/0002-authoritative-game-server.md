# 0002. Authoritative game server holds the wall and all hands

- Status: Proposed
- Date: 2026-12-17

## Context

Mahjong depends on secrets: each player's 13 or 14 tiles and the order of the wall. Knowing the wall or another hand ruins the game. Players are remote from each other.

## Decision

A server is the only referee, as in 80 Points. It shuffles, builds the wall, deals, replaces flowers, holds every hand, validates each action with the rules engine, and sends each seat only what that seat may see: its own hand, everyone's melds, flowers and discards, and the number of tiles left. Concealed kongs are shown face down to the other seats.

## Consequences

- Inspecting network traffic or app memory reveals nothing useful.
- Peer-to-peer play is ruled out; the server must be online for every game.
- Every rule is checked in one place.
- Claim windows must not leak who could claim (ADR 0011).
