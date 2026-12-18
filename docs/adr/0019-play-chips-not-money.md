# 0019. Play chips, never money

- Status: Accepted (2026-12-18)
- Date: 2026-12-18

## Context

Mahjong is often played for stakes, and part of its fun is having something to win or lose. Wei Ru wants that feel without gambling. App stores also treat anything that looks like real-money gambling strictly.

## Decision

- Every seat starts each table with the same stack of play chips (default 1,000; the creator can change it in the lobby).
- A hand's settlement (ADR 0013, `settle.ts`) moves chips between players exactly as it moves points today. The engine's scores become chip balances: `startingChips + score`.
- Chips have no value. Nothing buys, sells, cashes out or carries chips between tables, and there is no chip wallet, shop or cross-table leaderboard.
- Running out never stops a hand: the hand is settled in full, and a balance may go negative. Whether the game then ends after that hand or plays to its normal end is a lobby setting, ending after that hand by default (SPEC Rules question 17, chosen by Wei Ru).
- The player with the most chips at the end gets a 🏆 on the result screen and in game history; ties share it.

## Consequences

- One number per seat added to the table's rules (`startingChips`), and possibly one end-of-game rule; scoring itself does not change.
- Screens show chips instead of points, with negative balances in red.
- Nothing here can be mistaken for a payment feature, which keeps store review simple.
