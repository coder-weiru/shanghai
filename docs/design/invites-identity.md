# Invites and identity design

- Apps: `apps/server`, `apps/mobile`
- Status: Draft for review
- Related: ADR [0006](../adr/0006-no-accounts-device-tokens.md); 80 Points' invites-identity design, which this copies

## Summary

The same as 80 Points:

- Table codes of 4 characters from an alphabet without look-alikes, checked for collisions in a directory Durable Object.
- Invite link `/t/CODE`: opens the app if installed, otherwise a page with "Play in the browser".
- A random device token per table, stored with `expo-secure-store` (web: `localStorage`), hashed on the server. The token, not the name, owns the seat.
- The creator can swap seats, fill a seat with a computer player, and remove a player from the lobby.
- A Resume list on the home screen from the tokens saved on the phone.

## Differences from 80 Points

- **Bots** take seats without a token. When a person joins a bot's seat in the lobby, the bot leaves.
- **Seat hand-over:** during a game, the creator can hand a disconnected seat to a bot and back (ADR 0015). The player's token still owns the seat.
- No teams: seats are East, South, West and North for the first hand, then follow the dealer.
