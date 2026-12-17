# 0015. Timeouts and disconnects

- Status: Proposed
- Date: 2026-12-17

## Context

Mahjong has many short decisions (a claim window after every discard), so a missing player stalls the table more often than in 80 Points.

## Options

1. Wait forever on a missing player, with nudges.
2. **Short timers for claims, a longer wait for turns, and a computer player taking over a seat that stays away.**
3. Auto-discard after a short turn timer for everyone.

## Recommendation

Option 2:

- Claim windows always close on their timer (ADR 0011); a silent seat passes.
- On their own turn, a player gets a nudge after 30 seconds, repeated at 60 and 90 seconds (a teasing line in the world's voice, see SPEC.md Table feel). A disconnected player's turn waits.
- The table creator can hand a disconnected seat to a computer player, and give it back when the player returns.
- Seats show connected, away or disconnected.

## Consequences

- The table keeps moving, and nobody loses a turn's decision to a short signal drop.
- A seat taken over by a bot is shown as such on the result screen.
