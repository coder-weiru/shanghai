# 0006. No accounts in v1: names, device tokens, invite links

- Status: Proposed
- Date: 2026-12-17

## Context

Players are friends invited by link. Sign-up before the first hand adds friction for no gain in v1, as in 80 Points.

## Decision

- Creating a table gives a short table code and an invite link (for example `/t/K7QX`), shared through the phone's share sheet.
- Opening the link asks for a display name and seats the player.
- The server issues a random device token stored on the phone; the token identifies the seat, so a dropped player rejoins the same seat.

## Consequences

- Joining takes a name and nothing else.
- Running scores across many games, or friend lists, need accounts later; that will be a new ADR.
- Invite links are bearer secrets; table codes must be hard to guess.
