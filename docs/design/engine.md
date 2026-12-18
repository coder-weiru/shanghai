# Rules engine design

- Package: `packages/engine`
- Status: Draft for review
- Related: [SPEC.md](../SPEC.md), ADR [0004](../adr/0004-event-log-source-of-truth.md), [0005](../adr/0005-typescript-shared-rules-engine.md), [0007](../adr/0007-app-enforces-rules.md), [0010](../adr/0010-shuffle-randomness.md), [0011](../adr/0011-claim-windows.md), [0012](../adr/0012-configurable-rule-sets.md), [0013](../adr/0013-scoring-model.md), [0014](../adr/0014-computer-players.md), [0016](../adr/0016-testing-strategy.md)

## Purpose

The engine is the single implementation of the Shanghai Mahjong rules. It turns a player's action into events, turns events into state, and answers questions such as "what can this seat do now?", "which tiles would win?" and "what is this hand worth?". It has no network, storage, timers, randomness source or UI. The server uses it as the authority, the bots play through it, and the app uses it for hints.

## Design principles

- **Pure and deterministic.** Same inputs, same outputs. Randomness enters only as a seed inside an event.
- **Command, then event.** `decide(state, action)` validates and returns events or a rule error. `apply(state, event)` folds an event into state and never fails. State is `events.reduce(apply, initialState(config))`.
- **Hidden information stays in state, out of views.** `viewFor(state, seat)` produces what one seat may see.
- **Every number comes from `RulesConfig`** (ADR 0012). Nothing about flowers, 勒子 or liability is a constant.
- **Every rule is a small named function** mapped to a section of SPEC.md with its own tests.

## Data model

### Tiles

144 physical tiles. 34 kinds appear four times each, and 8 flowers once each.

```ts
type Suit = 'm' | 's' | 'p';                       // 万 characters, 条 bamboo, 筒 dots
type Wind = 'E' | 'S' | 'W' | 'N';
type Dragon = 'R' | 'G' | 'Wh';                     // 中 发 白
type Kind =
  | { t: 'suit'; suit: Suit; n: 1|2|3|4|5|6|7|8|9 }
  | { t: 'wind'; wind: Wind }
  | { t: 'dragon'; dragon: Dragon };
type FlowerName = 'spring'|'summer'|'autumn'|'winter'|'plum'|'orchid'|'bamboo'|'chrysanthemum';
type Tile =
  | { id: TileId; kind: KindIndex; copy: 0|1|2|3 }
  | { id: TileId; flower: FlowerName };
type KindIndex = number; // 0..33: 0-8 万, 9-17 条, 18-26 筒, 27-30 winds, 31-33 dragons
type TileId = number;    // 0..143: ids 0..135 are kind * 4 + copy, 136..143 are the eight flowers
```

(Built as numbers rather than strings: they are small in views and logs, and `kind = id >> 2`.)

Hands are also kept as a count vector `number[34]`, which is what win detection and scoring work on.

### Seats

Seats 0 to 3 in turn order (counter-clockwise). `next(seat) = (seat + 1) % 4` is the next player (下家). Seat winds are assigned from the dealer: the dealer is East, `next(dealer)` is South, and so on.

### Melds

```ts
type Meld =
  | { type: 'chow'; kinds: [KindIndex, KindIndex, KindIndex]; tiles: TileId[]; from: Seat; claimed: TileId }
  | { type: 'pung'; kind: KindIndex; tiles: TileId[]; from: Seat; claimed: TileId }
  | { type: 'kong'; kind: KindIndex; tiles: TileId[]; how: 'exposed' | 'added' | 'concealed'; from: Seat | null };
```

`from` records who fed the meld, which drives three-mouth counting.

### Hand state (sketch)

```ts
type HandState = {
  seed: Uint8Array; dealer: Seat; wall: TileId[]; front: number; back: number;
  hands: TileId[][]; melds: Meld[][]; flowers: TileId[][]; discards: TileId[][];
  ready: boolean[];                 // 敲 markers
  mouths: number[][];               // mouths[feeder][taker]
  phase: Phase; turn: Seat; lastDiscard: { seat: Seat; tile: TileId } | null;
  claims: Partial<Record<Seat, Claim | 'pass'>>;
  lastDrawWasReplacement: boolean;  // for 杠开
};
```

## Hand lifecycle

```
DEALING -> FLOWERS -> TURN <-> CLAIM_WINDOW
                       |            |
                       +--> WON <---+        (自摸, discard win, kong robbed)
                       +--> DRAWN            (wall empty)
                     WON / DRAWN -> SETTLED -> next hand or GAME_OVER
```

### DEALING and FLOWERS

- `HandStarted { seed, dealer, config }`: `shuffle(seed)` orders the 144 tiles into the wall. For the first hand the dealer comes from the same seed.
- `Dealt { seat, tiles }` in blocks: three rounds of 4 to each seat, then 1 each, then the dealer's 14th tile.
- Flower replacement: starting with the dealer, in turn order, each seat's flowers are moved out and replaced from the back (`FlowerReplaced { seat, flower, drawn }`), repeating until no starting hand holds a flower.

### TURN

The seat to act has 14 tiles (counting melds as 3). It has just drawn (`Drawn`), claimed (no draw), or is the dealer at the start. Legal actions:

- `SelfWin` if `isWin(hand, melds, config)`.
- `ConcealedKong { kind }` with four in hand; `AddedKong { kind }` onto its own exposed pung. Both draw from the back (`Drawn { replacement: true }`). An added kong first opens a robbing window if `config.robKong` (SPEC Rules question 5).
- `Ready` (敲) in the 敲麻 preset when the hand is one tile from winning and not yet ready.
- `Discard { tile }`. After 敲, the only legal discard is the tile just drawn, and the engine emits it automatically (ADR 0007); a forced kong of a 4th tile is emitted the same way.

A drawn flower is always replaced at once, before any other action.

### CLAIM_WINDOW

After `Discarded { seat, tile }`, the engine computes each other seat's legal claims:

- `win` if the discard completes a winning hand. In 敲麻, only for a ready seat.
- `kong` with three in hand, `pung` with two in hand (any seat, not after 敲).
- `chow` options for `next(seat)` only, each listing its two tiles from hand (not after 敲).

The room collects one answer per seat (`ClaimMade` or `ClaimPassed`, ADR 0011), then calls `resolveClaims`, which picks: any `win` (ties by `config.multipleWins`), else `pung`/`kong`, else `chow`, else nobody, and emits `ClaimResolved`. A winning claim leads to WON; a meld moves the turn to the claimer; otherwise `next(seat)` draws. A ready seat with a winning claim cannot pass it: the engine claims for it.

Each resolved meld from a discard adds `mouths[discarder][claimer] += 1`.

### WON, DRAWN and SETTLED

- `Won { seat, how: 'self' | 'discard' | 'robbed', from: Seat | null, tile }` then `HandSettled { breakdown, transfers }`.
- If the wall's front meets its back (with `config.reservedTiles` kept back), `HandDrawn` then `HandSettled` with no transfers (by default).
- `NextDealer` follows `config.dealerRotation`. After the last hand (`config.gameLength`), `GameOver`.

## Win detection

`isWin(counts, meldCount, config)`:

1. **Standard shape.** The concealed counts must form `4 - meldCount` sets plus one pair. For each kind with count at least 2, remove a pair and test whether the rest splits into sets: take the lowest kind with tiles left; if it has 3 or more, try a pung; if it is a suit tile 1 to 7 with the next two present, try a chow. Depth is at most 4, so brute force is fast.
2. **乱风向.** If `config.luanFengXiang`, any 14 tiles that are all honours (with melds all honours too).
3. **Rule-set filter.** In 清混碰, the hand must also match an allowed pattern (`config.allowedWins`). In 敲麻, the seat must be ready.

`winningTiles(seat)` tries all 34 kinds and returns those that make `isWin` true (and that are not all four already visible to that seat). The app shows these as the "waiting on" strip, and `Ready` is legal only when the list is non-empty.

A hand can split more than one way (for example 111222333 as three pungs or three chows). Scoring takes the split with the highest value.

## Patterns

Each pattern is a predicate on the chosen split plus the win context:

| Pattern | Test |
| --- | --- |
| 清一色 | every tile, concealed and melded, in one suit |
| 混一色 | one suit plus at least one honour |
| 碰碰胡 | no chows |
| 混碰 / 清碰 | 混一色 or 清一色, and 碰碰胡 |
| 乱风向 | all honours, any shape |
| 全风向 / 风碰 | all honours, standard shape (pungs and a pair) |
| 大吊车 | four melds shown, winning tile completes the pair |
| 杠开 | won on a replacement draw after a kong |
| 门清 | no chow, pung or exposed kong from others (concealed kongs allowed) |

When patterns overlap, the combined name wins (清碰 instead of 清一色 + 碰碰胡); `config.patterns` says which ones stack.

## Scoring (ADR 0013)

`scoreHand(state, win, config): Breakdown`:

```ts
type Breakdown = {
  items: { source: string; flowers: number }[];   // "Flower 梅", "中 pung", "Base flowers"
  flowers: number;                                  // after 无花果
  patterns: { name: string; effect: { times: number } | { lezi: number } }[];
  perPayer: number;                                 // after patterns and the cap
  payers: { seat: Seat; amount: number; reason: 'self' | 'discard' | 'liable' }[];
};
```

Steps: count flower sources from `config.flowerValues`, add `config.baseFlowers`, replace zero with `config.noFlowerValue`; apply 勒子 patterns (fixed) or multiply; cap at `config.leziCap * config.leziFlowers`; choose payers by `how` and `config.discardPays`; redirect through liability.

**Liability.** If `mouths[f][winner] >= config.mouthsForLiability` (default 3) for some feeder `f`, then under 大包 `f` pays every payer's amount; under 小包 per `config.smallLiability`. If several feeders qualify, the one who fed the most mouths is liable (ties: the most recent).

Transfers always sum to zero; that is a property test.

## Public API (sketch)

```ts
initialGame(config: RulesConfig, seats: SeatInfo[]): GameState
decide(state: GameState, action: Action): Result<Event[], RuleError>
apply(state: GameState, event: Event): GameState
replay(config: RulesConfig, events: Event[]): GameState
viewFor(state: GameState, seat: Seat): SeatView
legalActions(state: GameState, seat: Seat): Action[]
resolveClaims(state: GameState): Event[]
winningTiles(state: GameState, seat: Seat): KindIndex[]
scoreHand(state: GameState, win: Won): Breakdown
shuffle(seed: Uint8Array): TileId[]
botAction(view: SeatView, rng: () => number): Action     // ADR 0014

type RulesConfig = {
  preset: 'qinghunpeng' | 'qiaoma';
  allowedWins: PatternName[] | 'any';          // 清混碰: flush/pung patterns only
  requireReady: boolean;                       // 敲麻: true
  sevenPairs: false;
  luanFengXiang: boolean;
  robKong: boolean;                            // lobby setting, default true
  multipleWins: 'first' | 'all';
  reservedTiles: 0 | 16;                       // lobby setting, default 0
  flowerValues: FlowerValues;                  // SPEC Rules question 8
  baseFlowers: number; noFlowerValue: number;
  patterns: Record<PatternName, { times: number } | { lezi: number }>;
  leziFlowers: number; leziCap: 1 | 2;
  discardPays: 'discarder' | 'all-discarder-double';
  liability: 'big' | 'small'; mouthsForLiability: number; mouthsResetEachHand: boolean;
  dealerRotation: 'winner-deals' | 'next-unless-dealer-wins';
  drawnHand: 'dealer-stays' | 'deal-passes';
  gameLength: { rounds: number } | { hands: number };
  claimWindowMs: { min: number; max: number };  // read by the room, stored here for replay
};
```

`RuleError` carries a code and a short message ("吃 only from the player before you").

## Events (initial list)

`GameCreated`, `SeatTaken`, `BotSeated`, `HandStarted`, `Dealt`, `FlowerReplaced`, `Drawn`, `Discarded`, `ClaimMade`, `ClaimPassed`, `ClaimResolved`, `Melded`, `Konged`, `KongRobWindow`, `ReadyDeclared`, `Won`, `HandDrawn`, `HandSettled`, `NextDealer`, `GameOver`.

Each event carries `v` (engine event version).

## Implementation status (first engine PR)

Built in `packages/engine`, pure TypeScript with no dependencies:

| File | What it does |
| --- | --- |
| `tiles.ts` | Tile ids, kinds, names, counting. |
| `config.ts` | `RulesConfig`, the 清混碰 and 敲麻 presets with the accepted defaults, `makeConfig`. |
| `shuffle.ts` | Seeded xoshiro128** and Fisher-Yates (same generator as 80 Points). Seeds are 32 hex characters in events. |
| `win.ts` | Every split of a hand into sets and a pair. |
| `scoring.ts` | Patterns, flower items, multipliers, 勒子 and the cap; `scoreWin` picks the most valuable reading allowed by the rule set. |
| `settle.ts` | Payers for 自摸, 点炮 and robbed kongs, and 三口包 under 大包 or 小包. |
| `game.ts` | State, actions, events, `decide`, `apply`, `replay`, `legalActions`, `forcedAction` (敲), `winningKinds`, `allAnswered`, `act`. |
| `view.ts` | `viewFor`: own hand, others' counts, concealed kongs hidden from others until the hand ends. |
| `bot.ts` | `shanten`, `basicBotAction` (the easy player: wins, kongs, claims that lower its cost, flush chasing in 清混碰, 敲 when ready) and `botAction`, the default player the room seats. On top of the easy player it counts the tiles it can see, keeps the discard that leaves the most live tiles to draw, plays safe against a seat that has 敲 or shows a big open hand (more so the further its own hand is from winning), avoids feeding a third mouth (三口包), kongs only when the hand stays as good, and only 敲 on a wait with two or more live tiles. Over 30 simulated games per rule set against two easy players, it finished well ahead in both (`BENCH=1` runs that check in `test/bot.test.ts`). |

Differences from the sketch above:

- The deal and the starting flower replacement happen inside `HandStarted` (the same seed always gives the same result), so the server animates them from the view rather than from one event per block.
- Actions are `startHand { seed }`, `discard { tile, ready? }` (敲 is declared with a discard), `kong { kind }` (concealed or added, worked out by the engine), `selfWin`, `claim`, `pass`, and the room's `closeClaims`, which passes silent seats, takes forced wins for ready seats, and resolves the window.
- Events are `HandStarted`, `Drew`, `FlowerOut`, `Discarded`, `ClaimAnswered`, `Melded`, `KongDeclared`, `RobWindow`, `Won` (with settlement worked out in `apply`) and `HandExhausted`.
- Game length counts the times the deal changes hands: four rounds is 16 changes.

## Testing

Per ADR 0016 (all in `packages/engine/test`, 47 tests): rule and flow tests for deals, claims and priority, chow only from the player before, two wins on one discard, kongs and 杠开, 抢杠胡, 敲 (ready check, locked discards, forced wins) and the end of the wall; table tests for every flower source, pattern, the cap and both rule sets; settlement and liability tests; and fast-check simulations where four bots play 12 games of 8 hands per preset (`SIM_GAMES` raises it), checking every tile after every step and that scores sum to zero.

The original plan: rule tests per SPEC section for both presets; table-driven scoring tests; property tests (tiles conserved, `winningTiles` matches brute force, transfers sum to zero, `legalActions` never empty for the seat to act); 10,000 simulated bot games per preset with no errors or stuck phases; golden hands from real play.

## Questions (answered)

1. When a hand splits several ways, is "highest value" the right choice, or does the table always use a fixed reading? Accepted (Dec 17, 2026): highest value.
2. Do 门清 and 杠开 count when the hand scores a fixed 勒子 pattern? Accepted (Dec 17, 2026): no, a fixed 勒子 value ignores multipliers.
