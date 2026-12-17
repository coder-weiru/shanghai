# 0007. The app enforces every rule and does the counting

- Status: Proposed
- Date: 2026-12-17

## Context

At a real table, players police each other and count flowers by hand, which is slow and the source of most arguments. Several Shanghai rules are easy to get wrong: 吃 only from the player before you, claim priority, 敲麻's locked hand, counting three mouths, and the 勒子 cap.

## Decision

The server enforces every rule:

- Only legal actions are offered; anything else is rejected with a short reason ("吃 only from the player before you").
- A win is declared only when the engine confirms the hand wins under the table's rule set, so a false win (诈胡) cannot happen and needs no penalty.
- After 敲, the engine discards non-winning draws automatically, takes forced kongs, and never offers a pass on a winning tile.
- Flowers, patterns, the 勒子 cap, three-mouth liability and payments are computed and itemised on the result screen, not entered by players.

## Consequences

- No disputes about legality or counting, and new players can learn by playing.
- The engine must be complete and correct for every config, which raises the bar for testing (ADR 0013).
- House rules that rely on catching a mistake (诈胡 penalties) do not exist in the app.
