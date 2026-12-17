# 0013. Scoring model: flowers, multipliers and the 勒子 cap, in points only

- Status: Proposed
- Date: 2026-12-17

## Context

A hand's value is built from flowers (flower tiles, honour pungs and kongs, base flowers), changed by patterns (multipliers or fixed 勒子 values), capped, then paid by one or three players, possibly redirected by three-mouth liability. Platforms order these steps differently.

## Decision

The engine scores a hand in a fixed, itemised pipeline:

1. **Count flowers:** each source as a line item, plus base flowers, or the 无花果 value when the count is zero.
2. **Apply patterns:** fixed-勒子 patterns replace the count; multiplier patterns multiply it, stacking.
3. **Cap:** the value per paying player is capped at the configured number of 勒子.
4. **Payers:** 自摸 makes all three pay; a discard win follows the config.
5. **Liability:** if three mouths applies, payments are redirected to the liable player under 大包 or 小包.
6. **Ledger:** the result is a list of transfers between seats, added to the running score.

The score is points only. The app shows no currency, takes no stakes and has no payments.

## Consequences

- The result screen can show every line of the calculation, which is how players will check the rules.
- Each step is a small function with its own tests.
- If a table counts in a different order (for example capping before multiplying), the order becomes a config switch.
