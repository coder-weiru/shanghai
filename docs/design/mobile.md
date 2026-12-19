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

Our own SVG tile faces: numbers and suit marks drawn for this game, wind and dragon characters, eight flowers. Not copied from any existing mahjong game's art. A large-number mode helps players who read the tiles by their Arabic number. The tile is drawn in layers, so a world can restyle it without redrawing every face:

1. **Body:** the world's `tileStyle` (face colour or texture, body colour, rim, corner radius, shadow).
2. **Marks:** the shared suit, wind and dragon glyphs, the same shapes in every world, coloured from `tileStyle.ink` (red, green and blue inks for the traditional colours, or the world's own trio).
3. **Overlays:** highlights for the selected tile, the latest discard and "waiting on" tiles.

Flower tiles and backs are drawn per world. A unit test checks that every world's ink colours meet a 4.5:1 contrast ratio against its face colour.

## Worlds and themes

Per ADR 0018 and SPEC.md's Worlds and themes. The theme store, `TableLookProvider`, `useWorld`, `useThemeId` and themed seat names are copied from 80 Points (`apps/mobile/src/lib/theme.ts`, `themes.ts`, `components/themedNames.ts`), with mahjong's own world list.

```
apps/mobile/src/worlds/
  index.ts            // WORLDS list: id, English and Chinese name, emoji
  types.ts            // World type below
  classic/            // one folder per world: cast.ts, art.tsx, lines.ts
  foursymbols/
  oldshanghai/
  ...
apps/mobile/src/themes/
  index.ts            // THEMES, autoTheme(date), lunar date table
  christmas.tsx  chinesenewyear.tsx  midautumn.tsx
```

```ts
type World = {
  id: WorldId; name: string; zh: string; emoji: string;
  cast: { slot: FigureSlot; name: string; zh: string; voice: 'man' | 'woman'; draw: FigureParts }[];
  botNames: [string, string, string];
  table: { cloth: string; backdrop: ComponentType };
  tileStyle: { face: string | ComponentType; body: string; rim: string; ink: { red: string; green: string; blue: string; black: string } };
  tileBack: ComponentType;
  flowerArt: Record<FlowerName, ComponentType>;   // e.g. Eight Immortals: one emblem per flower tile
  markers: { dealer: ComponentType; ready: ComponentType };
  lines: Partial<Record<'pung' | 'kong' | 'chow' | 'win' | 'selfWin' | 'ready', { en: string[]; zh: string[] }>>;
  nudges: { en: string[]; zh: string[] };          // {name} the slow player, {speaker} the teasing figure
  quickLines: { en: string[]; zh: string[] };      // exactly 12, same order in both languages
  reactions: Record<'twoMouths' | 'kongWin' | 'dealIn' | 'leziHand' | 'drawnHand', { en: string[]; zh: string[] }>;
};
```

- **Home screen:** ⚙️ opens World, Theme (Auto, Everyday, Christmas, Chinese New Year, Mid-Autumn) and language. Saved on the phone and sent with each new table.
- **Lobby:** the creator changes the table's world and theme; each player picks a figure from the cast. Changing the world keeps each player's slot, so everyone gets the matching figure in the new cast.
- **At the table:** the table's look wins over the phone's own picks, so every phone shows the same names, figures and backdrop.
- **Spoken lines:** each world gives its figures their own calls for 碰, 杠, 吃, 胡, 自摸 and 敲 in English and Chinese, spoken in the figure's voice with 80 Points' voice settings. Tang Poets greet a win with a public-domain line of the poet's own verse.
- **Lines:** every world has its own nudges (at least 6), 12 💬 quick lines and reactions, in English and Chinese; themes add a few nudges of their own. Lines are written in the world's voice; Shikumen Lane and Summer Night use Shanghainese in Chinese. A unit test checks every world has every line in both languages. Sample nudges:

  | World | Sample nudge |
  | --- | --- |
  | Classic | "Wake up, {name}! The tiles won't play themselves!" |
  | Four Symbols | "{speaker} breathes fire. Your move, {name}!" / "{name}, even the Black Tortoise moves faster!" |
  | Old Shanghai | "{name}, the band has played three songs already!" / "{name}，电车都开过三班了！" |
  | Shikumen Lane | "{name}，侬睏着啦？快点出牌！" / "{name}，阿姨饭都烧好了！" |
  | Summer Night | "{name}，西瓜都要晒熟了！" / "{name}, the ice lolly is melting!" |
  | Eight Immortals | "{name}, even Zhang Guolao riding backwards on his donkey is faster!" |
  | Four Beauties | "{name}, Xi Shi has washed all the silk in the river already!" |
  | Tang Poets | "{speaker} has finished a whole poem, {name}!" / "{name}，床前明月光都照到天亮了！" |
  | Strange Tales | "{name}, the fox spirit is getting bored. Careful!" / "{name}，鬼都等得不耐烦了！" |

- **Speech bubbles** follow 80 Points: calls in a starburst, quick lines in chat bubbles, nudges in dashed thought clouds, coloured to the world.
- **Themes** add overlays only: hats on figures, a backdrop layer, effects on a win and on the result screen (snow, firecrackers, the full moon). `autoTheme(date)` checks Christmas (Dec 1 to Jan 6), then the lunar table for Chinese New Year (小年 to 元宵) and Mid-Autumn (the week around 八月十五).
- **Order of work:** Classic ships with the game; the other eight worlds follow one per PR, each with its cast, backdrop, tile style and back, flower art and lines.

## Accessibility

Every tile has a label ("Five of bamboo", "Red dragon 中"). Colour is never the only signal.

## Testing

Pure logic (sorting, layout, claim bar state) tested with Vitest, as in 80 Points; full hands checked in the web build against `wrangler dev` with three bots.

## Questions (answered)

1. Landscape by default, or portrait like 80 Points? Accepted (Dec 17, 2026): landscape on phones, both on tablets.
2. Tile faces: traditional characters (一万, 東) or simplified (一万, 东)? Accepted (Dec 17, 2026): simplified.
3. The order the worlds are built in: see SPEC.md Rules question 16.


## Implementation status (first app PR)

Built in `apps/mobile`: home (new table, join by code, saved tables, EN / 中 and sound), lobby (seats, figures, rules settings, computer players, share link), the play screen (opponents with melds, flowers and 敲 marks, discards, claim window, claim buttons, tap twice to discard, 敲 + discard, waiting-on strip), the hand result (hand, flower items, pattern, 勒子, transfers, scores), spoken calls, speech bubbles, nudges at 30/60/90 s, mahjong-aware reactions and the 💬 panel. All nine worlds are playable, built one per PR in the agreed order, with a world picker on Home and in the lobby (content in `src/lib/worlds.ts`). Themes (Everyday, Christmas, Chinese New Year, Mid-Autumn, and Auto by date with a lunar table for 2025 to 2045) are in `src/lib/themes.ts`: table decorations, a hat on every figure, a win burst, result-screen decorations, coloured bubble edges and two extra nudges each. The polish PR adds the deal animation (tiles drop in by blocks, a 🎲 dealer banner, flowers fly out on 补花), the 📊 scoreboard (totals, dealer, wind round and every finished hand, from the new `history` in the engine's seat view) and the 🔊 voice menu (on or off, speed, language, a sample). Game history: each saved table on Home has a 📜 History link to `app/history/[code].tsx`, which lists the totals and then every finished hand, newest first: the round and dealer, who won and how, the pattern and flowers, the winning hand (or all four with "Show every hand") and each seat's score change. Play chips (SPEC "Play chips", ADR 0019): every balance on the table, scoreboard, result and history shows as 🀄 chips (`src/lib/chips.ts`: starting chips plus score, negative in red). The lobby offers 500, 1,000, 2,000 or 5,000 chips and "End when someone runs out" or "Play on". At the end of the game the most chips get a 🏆, and the result says the chips have no real value. Phone layout (fixed after a report from an iPhone): Home has a ⚙️ button for this phone's World, Theme, language and sound, as the spec says. In the lobby, the rules, World and Theme sit behind ⚙️ Table settings with a one-line summary, and the computer-player and Start buttons are pinned at the bottom, so Start is always on screen. `public/index.html` sizes the page to the visible area (`100dvh`) and sets `viewport-fit=cover`. The play screen draws the table as a square seen from above (`SquareTable.tsx`, an SVG in the world's table and tile-back colours, sized to the space left), with the three other players as bouncing figures (`Bouncy.tsx`: hop, squash and sway, livelier on their turn, as 80 Points' `FigureView`) at the top, left and right. Discards sit in front of each seat: rows at the top and bottom, blocks under the side players. The claim tile or the wall count is in the middle.
