# 0012. Rule sets as configs: 清混碰 and 敲麻, with tunable house rules

- Status: Proposed
- Date: 2026-12-17

## Context

Shanghai Mahjong varies by platform and table: 清混碰 or 敲麻, flower values, the 勒子 value and cap, 大包 or 小包, dealer rotation, what happens on a drawn hand. Many of these are still open questions in SPEC.md.

## Options

1. Hard-code one rule set.
2. **A typed rules config with two presets (清混碰, 敲麻), stored with the game when it starts.**
3. Free-form custom rules.

## Recommendation

Option 2. The engine reads every number and switch from `RulesConfig`, never from constants. The lobby shows the preset plus a few settings (the 勒子 cap, 大包 or 小包, the end of the wall, 抢杠胡, the claim window), and the rest stays at the preset's values until someone needs to change them.

## Consequences

- Answering an open question in SPEC.md changes a preset, not the engine.
- Each game's rules are recorded with it, so old games replay correctly after defaults change.
- Tests cover both presets fully; other combinations get lighter coverage.
