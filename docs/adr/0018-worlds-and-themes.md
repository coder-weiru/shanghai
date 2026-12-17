# 0018. Worlds and themes: a table look, separate from the rules

- Status: Proposed
- Date: 2026-12-17

## Context

80 Points lets each table pick a **world** (who sits at the table and how it looks) and a **theme** (seasonal touches laid over any world). Players like it, and Wei Ru wants the same in mahjong, with worlds of its own rather than 80 Points' six.

In 80 Points the look is chosen on the home screen, sent with a new table, changed only by the creator in the lobby, and shown to everyone at the table so names match. Worlds and themes started as one picker there and had to be split and migrated later.

## Options

1. **Copy 80 Points' model from the start: world and theme as two separate settings, stored as the table's `look`, set by the creator, seen by everyone, ignored by the engine.** Each world is a data module (cast, palette, tile back, flower art, lines) in the app.
2. Let every player pick their own world on their own phone.
3. Make worlds affect play (for example a world power per figure).

## Recommendation

Option 1:

- `look = { world, theme }` lives in the room's `meta`, not in `RulesConfig`. The engine never reads it, and a game's log replays the same in any world.
- A world is one module in `apps/mobile/src/worlds/<id>`: its cast (id, English and Chinese names, voice gender, drawing parts), bot names, table and backdrop, tile style and back, dealer and 敲 markers, art for the eight flower tiles, and spoken lines. Adding a world means adding a module and one line to the list.
- Each world styles the tiles: the tile body (material, colour, rim, face background), the back and the flower art. The marks on suit, wind and dragon tiles keep the same shapes in every world and only change ink colour, with a contrast check, so the tiles stay readable.
- A theme is a set of overlays (hats, decorations, backdrop touches, result-screen effects) that any world can show. Auto picks by date, with a table of lunar festival dates for Chinese New Year and Mid-Autumn.
- Each player picks a figure from the world's cast in the lobby; if the creator changes the world, everyone's figure maps to the same slot in the new cast, as 80 Points does.

## Consequences

- Same model as 80 Points, so its code (theme store, `TableLookProvider`, themed names) can be copied with the world list changed.
- Worlds cost art, not engine work, so they can ship one at a time after the game works.
- Players at one table cannot each see their own world; that keeps names consistent at the table.
- The lunar date table must be extended every few years.
