# 0016. Testing strategy for the rules engine

- Status: Proposed
- Date: 2026-12-17

## Context

The app enforces every rule and does all counting (ADR 0007). Win detection and scoring have many interacting cases, and both presets must be right.

## Options

1. Example tests only.
2. **Example tests plus property-based and simulated-game tests.**

## Recommendation

Option 2, as in 80 Points:

- **Rule tests:** one or more per rule in SPEC.md, written as event sequences, for both presets.
- **Scoring tables:** a table-driven test per pattern and flower source, with the expected itemised result.
- **Property tests (fast-check):** over random seeds, all 144 tiles are accounted for, every hand holds 13 tiles plus melds (14 on the player's turn), `winningTiles` agrees with brute-force checking of all 34 tile kinds, and settlement transfers sum to zero.
- **Simulated games:** four bots play thousands of full games with no errors or stuck states.
- **Golden hands:** real hands from Wei Ru's table, with the scores the table agreed on, kept in `test/fixtures`.

## Consequences

- Answering an open question means: update the spec and the preset, add a failing test, fix.
- Golden hands are the best check that the scoring matches how people actually play.
