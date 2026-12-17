# 0011. Claim windows and priority after each discard

- Status: Proposed
- Date: 2026-12-17

## Context

After each discard, up to three seats may want it: any seat for 胡, 碰 or 杠, and only the next player for 吃. 胡 beats 碰 and 杠, which beat 吃, regardless of who taps first. At a real table, a short pause after each discard lets people call. Two risks in an app:

- **Speed wins instead of priority**, if the first message decides.
- **Leaking information**: if the game moves on instantly when nobody can claim, and pauses only when someone can, everyone learns that someone holds a pair of that tile.

## Options

1. **A window after every discard, with a minimum length whether or not anyone can claim**, ended early only when nobody could claim anything and the minimum has passed, or when every seat that can claim has answered and the minimum has passed.
2. First claim wins, no window.
3. A fixed long window after every discard.

## Recommendation

Option 1:

- After each discard the room opens a window. Every seat sees the same short "waiting" pause (proposed minimum 1.2 seconds, maximum 8 seconds).
- Only seats with a legal claim get buttons, sent in their own view. A seat with no claim gets nothing, so its view looks the same either way.
- Answers are collected, not applied. When the window closes, the engine applies the highest priority claim: 胡 first (ties as Rules question 4 in SPEC.md), then 碰 or 杠, then 吃.
- A seat that has not answered when the maximum is reached passes automatically.
- A player may turn on **auto-pass** for 吃 and 碰 to speed up play; 胡 is never auto-passed (and after 敲 it is taken automatically, ADR 0007).
- Computer players answer within the window like everyone else.

## Consequences

- Priority, not network speed, decides claims.
- Every discard costs at least the minimum pause, so a hand of about 80 discards adds about 1.5 minutes. The minimum is a table setting.
- The window's early end leaks only that every eligible seat answered, never which seats were eligible, because the minimum pause is always the same.
