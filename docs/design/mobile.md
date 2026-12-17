# Expo app design

- App: `apps/mobile` (Expo, React Native, TypeScript)
- Status: Draft for review
- Related: ADR [0001](../adr/0001-same-stack-as-eighty-points.md), [0009](../adr/0009-message-protocol.md), [protocol](protocol.md), [engine](engine.md); Product design in [SPEC.md](../SPEC.md)

## Purpose

The phone app four friends play on. It renders the seat view and sends actions, and it makes a mahjong table feel good on a small screen. It holds no authority. The shell (expo-router, connection hook, store, device token, share sheet, theme) is copied from 80 Points.

## Libraries (Expo Go compatible)

The same as 80 Points: `expo-router`, `react-native-reanimated`, `react-native-gesture-handler`, `react-native-svg`, `expo-haptics`, `expo-audio`, `expo-secure-store`, React Native `Share`, Zustand.

## Screens

| Route | Screen |
| --- | --- |
| `/` | Home: New table, Join with code, Resume. |
| `/t/[code]` | The table: name prompt, lobby, game, result, by view phase. |
| `/rules` | Rules summary from SPEC.md, for the table's preset. |

## Table layout

Landscape by default: mahjong needs width for a 14-tile hand and three opponents' melds. Portrait is supported with a smaller tile size.

```
+-------------------------------------------------------------+
|  Scores  Prevailing wind  Dealer  Wall left  Mouths   [menu] |
|                 Across: melds, flowers, hidden hand          |
|  Left: melds          [ discard rows of all four ]   Right   |
|                                                              |
|  Your melds and flowers           [胡] [杠] [碰] [吃] [Pass]  |
|  ====== your hand, sorted ======   | drawn tile |   [敲]      |
|  Waiting on: 3条 6条                                          |
+-------------------------------------------------------------+
```

- **Your seat is always at the bottom**; the others are placed in turn order relative to you.
- **Hand:** sorted 万, 条, 筒, winds, dragons; the drawn tile sits apart on the right. Tap selects; tap again or swipe up discards. Tiles you may not discard (after 敲) are locked.
- **Claim bar:** appears only when you have a legal claim, with a ring showing the window. If several chows are possible, tapping 吃 shows them as tile pairs to pick.
- **Discards:** six per row in front of each seat; the latest discard is raised and outlined.
- **Mouths:** a small "2 口" badge between two seats from the second mouth; at 3, it turns red with 包.
- **Result:** the winning hand, then the breakdown from the engine line by line (flowers, patterns, 勒子, cap, liability), then the transfers and new totals.

## Motion, haptics and sound

| Moment | Animation | Haptic | Sound |
| --- | --- | --- | --- |
| First hand | dice roll | light | dice |
| Deal | tiles slide in by blocks | light | clicks |
| Flower | flower flips out, replacement slides in | light | chime |
| Your turn | drawn tile pops up | medium | tick |
| Claim | tile flies from the discards to the claimer's melds | heavy | spoken 碰 / 杠 / 吃 |
| 敲 | marker stands up by the seat | medium | knock |
| Win | hand falls face up, breakdown counts up | success | spoken 胡 and a jingle |

Spoken calls use the device's text-to-speech in Chinese, with 80 Points' voice settings.

## Tile art

Our own SVG tile faces: numbers and suit marks drawn for this game, wind and dragon characters, eight flowers. Not copied from any existing mahjong game's art. A large-number mode helps players who read the tiles by their Arabic number.

## Accessibility

Every tile has a label ("Five of bamboo", "Red dragon 中"). Colour is never the only signal.

## Testing

Pure logic (sorting, layout, claim bar state) tested with Vitest, as in 80 Points; full hands checked in the web build against `wrangler dev` with three bots.

## Open questions

1. Landscape by default, or portrait like 80 Points? Proposed: landscape on phones, both on tablets.
2. Tile faces: traditional characters (一万, 東) or simplified (一万, 东)? Proposed: simplified.
