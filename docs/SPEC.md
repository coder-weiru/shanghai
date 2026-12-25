# Shanghai Mahjong (上海麻将): rules spec and design

Last updated Dec 17, 2026 (rules questions answered)

## Overview

Shanghai Mahjong is a four-player game with 144 tiles. Its character comes from counting flowers (算花), capping big hands with 勒子 (also called 辣子), letting chow, pung and kong count toward flowers, and the "three mouths" (三口包) liability rule. The first version is a phone game where four friends join one table by invitation and each plays from their own phone, simulating real play at the table. It follows the same approach and stack as 80 Points.

- **Who plays:** 4 seats, filled by friends invited by link through text message, email or a phone contact. Computer players may fill empty seats (see Rules questions).
- **What it simulates:** the deal, flower replacement from the back of the wall, live claims on every discard (胡, 碰, 杠, 吃) with the table's priority, and flower counting at the end of each hand.
- **Two rule sets:** 清混碰 and 敲麻, chosen per table before the game. Platforms and tables tune details between the two; each tunable detail is a table setting (ADR 0012).
- **Play chips, not money.** Mahjong is often played for stakes; this game is not. Every player starts each table with the same stack of play chips, and hands move chips between players. Chips have no value: they can't be bought, sold, won as prizes or cashed out, and they don't carry over between tables. The app never handles stakes or payments. See Play chips and Rules question 17.
- **Out of scope for v1:** strangers matchmaking, rankings, the opening tile exchange or "burying" some online versions add, and seven pairs (七小对).

Rules below are recorded as Wei Ru described them. Where a rule was missing or ambiguous, the gap is listed under Rules questions with the answer Wei Ru accepted, and the engine reads each one from the table's config so it can change in one place.

## Rules spec

### Terms

| Term | Meaning |
| --- | --- |
| Dealer (庄家) | The seat that starts with 14 tiles and discards first. |
| Next player (下家) | The seat after you in turn order (counter-clockwise, to your right). The seat before you is 上家. |
| Wall (牌墙) | The tiles not yet drawn. Normal draws come from the front; replacement draws come from the back (牌尾). |
| Meld (副露) | A set shown on the table: chow, pung or kong. |
| Chow (吃) | Three consecutive tiles of one suit, made with a discard from the player before you. |
| Pung (碰) | Three identical tiles. 碰 is a pung made with someone's discard; a concealed pung (暗刻) is one drawn entirely from the wall. |
| Kong (杠) | Four identical tiles: exposed kong (明杠) from a discard or by adding to an exposed pung, concealed kong (暗杠) from four tiles in hand. |
| Pair (将/眼) | Two identical tiles, the fifth part of a winning hand. |
| Flower (花) | The unit of a hand's value. Flower tiles count, and so can melds (see Counting flowers). |
| 勒子 / 辣子 | A fixed large value that big hands score at, and the cap on what one hand can cost a player. |
| 三口包 | "Three mouths": liability when one player has fed another three melds. |
| 敲 | In 敲麻, declaring ready (听牌) by standing up a marker. |

### Players and seating

- 4 seats: East, South, West, North (东南西北), in turn order counter-clockwise. The dealer sits East for the hand.
- Turn order is counter-clockwise: after a seat discards, the next player draws, unless a claim on the discard takes the turn.

### Tiles (144)

| Group | Tiles | Count |
| --- | --- | --- |
| Characters (万) | 1 to 9, four of each | 36 |
| Bamboo (条) | 1 to 9, four of each | 36 |
| Dots (筒) | 1 to 9, four of each | 36 |
| Winds (风) | East, South, West, North, four of each | 16 |
| Dragons (箭) | Red 中, Green 发, White 白, four of each | 12 |
| Flowers (花) | Spring, Summer, Autumn, Winter (春夏秋冬) and Plum, Orchid, Bamboo, Chrysanthemum (梅兰竹菊), one of each | 8 |

Winds and dragons together are honours (字牌).

### Starting a hand

- The tiles are shuffled and built into the wall. The dealer takes 14 tiles; the other three take 13 each. The app simulates the deal in blocks so it feels like the table.
- **First dealer:** chosen at random for the first hand (a dice roll at a real table).
- **Later dealers:** the winner usually keeps or takes the deal (连庄/接庄); the exact rule is a table setting (Rules question 1).
- **Flower replacement (补花):** any flower in a starting hand is laid face up and replaced from the back of the wall, starting with the dealer and going in turn order, repeated until nobody holds a flower. A flower drawn later in the hand is laid out and replaced at once, before discarding.
- The dealer then discards first, without drawing.

### Turns and claims

- On a turn, a player draws one tile from the front of the wall, may declare a concealed kong or add to an exposed pung, may win on a self-drawn tile (自摸), and otherwise discards one tile face up.
- After each discard, other players may claim it:
  - **Win (胡)** on the discard: any seat.
  - **Pung (碰)** or **exposed kong (杠)**: any seat.
  - **Chow (吃)**: only the next player.
- **Priority:** 胡 beats 碰 and 杠, which beat 吃. Pung and kong beat chow even when the chow is claimed first. If two players claim a win on the same discard, see Rules question 4.
- A claim takes the turn: the claimer shows the meld and discards (after a kong, they first draw a replacement tile). Play then continues from the claimer's next player, so seats in between are skipped.
- **Kongs:** every kong, exposed or concealed, draws a replacement tile from the back of the wall.
- **Kong robbing** (抢杠): whether another player may win on the tile added to an exposed pung is Rules question 5.
- The app gives each claim a short window, and nobody can see who could have claimed (see ADR 0011).

### Winning hands

- **Standard shape:** four sets plus a pair (3+3+3+3+2). Sets may be chows, pungs or kongs, shown or concealed. A kong counts as a set of three for the shape and draws an extra tile.
- **No seven pairs** (七小对) in the default rules.
- **Exception, 乱风向:** a hand made entirely of honours in any arrangement (Rules question 7).
- **What counts as a win also depends on the rule set:** in 清混碰 only the big patterns below may win; in 敲麻 a player must have declared 敲 (see the variants below).
- The app checks every win. A player cannot declare a hand that doesn't win, so a false win (诈胡) can't happen in the app.

### Patterns (番型)

Named as Wei Ru listed them. Platforms differ in names and grouping; the value of each is a table setting (Rules question 9).

| Pattern | Meaning |
| --- | --- |
| 混一色 (half flush) | One suit plus honours. |
| 清一色 (full flush) | One suit only, no honours. |
| 碰碰胡 (all pungs) | Four pungs or kongs and a pair, no chows. |
| 混碰 | 混一色 and 碰碰胡 together. |
| 清碰 | 清一色 and 碰碰胡 together. |
| 乱风向 | Every tile an honour, in no required shape. |
| 全风向 / 风碰 (字碰) | Every tile an honour, as pungs and a pair. |
| 大吊车 (big single wait) | Four melds shown, winning on the single tile that makes the pair. |
| 杠开 (win on a kong replacement) | Winning on the tile drawn after a kong. |
| 门清 (concealed hand) | No chow, pung or exposed kong taken from others. |

### Counting flowers (算花)

A hand's value is its flowers. Sources of flowers, as described:

- Each flower tile.
- Depending on the rules, honour pungs, concealed pungs, exposed kongs and concealed kongs also convert into flowers. Dragons (中发白) usually count more than winds (东南西北).
- Some rules add base flowers (底花) to every win, and a fixed amount for a win with no flowers at all (无花果).

The exact table is Rules question 8.

### 勒子 / 辣子 and the cap

- High patterns usually score a fixed 勒子 value (or a number of 勒子) instead of counting flowers, and 勒子 also caps what a single hand can cost, so one hand cannot swing the game out of control.
- How many flowers one 勒子 is worth, and which patterns score 1 or 2 勒子, are Rules question 9.

### Settling a hand

- **Self-drawn win (自摸):** each of the other three pays the winner the hand's value.
- **Win on a discard (点炮):** who pays, and how much, is Rules question 10.
- **Exhausted wall (荒庄):** nobody wins and nobody pays (Rules question 11).
- The payment per player never exceeds the 勒子 cap.

### Three mouths (三口包)

- When the melds one player has taken from another player's discards (chows, pungs and kongs together) reach 3, the feeding player becomes liable (包) for that player.
- If the player who was fed wins, the liable player pays according to the table's choice, agreed before the game:
  - **大包 (full liability):** the liable player pays everything the other two would have paid as well.
  - **小包 (partial liability):** the details are Rules question 12.
- The app counts mouths between every pair of players and shows them, so nobody has to remember.

### Rule set: 清混碰

- The default 上海 table game. Only the big patterns may win: 混一色, 清一色, 碰碰胡 and their combinations, plus 乱风向 and 全风向. An ordinary mixed hand (平胡) cannot win (Rules question 6).
- Flower counting and 勒子 apply as above.

### Rule set: 敲麻

- To win, a player must first **敲**: declare ready, which the app shows as a raised marker by their seat.
- After 敲, the hand is locked:
  - The player can no longer change which tiles they keep: every drawn tile that doesn't win is discarded automatically.
  - They cannot pass on a winning tile (no 漏胡) and cannot change their wait.
  - When they draw the fourth tile of one of their pungs, they must kong it.
- A false win carries a heavy penalty at a real table. The app checks every win, so a false win cannot be declared.
- Whether ordinary hands may win once ready, and the bonus for 敲, are Rules question 6.

### Play chips

- Every seat starts the game with the same number of chips. The table's creator sets the number in the lobby; the default is 1,000.
- A hand's payments (Settling a hand, Three mouths) move chips from the payers to the winner. Nobody pays more chips than the hand is worth, as before.
- A player may run out. A hand that is being played is always finished and settled in full, so a balance can go below zero, and it shows in red.
- What happens next is Rules question 17.
- At the end of the game, the player with the most chips gets a 🏆 on the result screen and in game history. Ties share it.
- Chips are per table. They are not counted across tables, and there is no shop, wallet or leaderboard of chips.

### Ending the game

- A game is a run of hands with a running chip balance for each player. When it ends is Rules questions 13 and 17.

## Rules questions (answered)

All answered by Wei Ru on Dec 17, 2026: 8 confirmed, 3 and 5 made table settings, and every other proposal accepted for now. They stay listed here so they can be revisited; the engine reads every one of them from the table's rules config (ADR 0012), so changing a number is a config change, not a rewrite.

1. **Dealer rotation.** **Accepted: the winner deals next (接庄); a dealer who wins keeps the deal (连庄); after a drawn hand the dealer keeps the deal.** Alternatives: the deal always passes to the next seat unless the dealer wins.
2. **Dealing simulation.** **Accepted: the app animates the dice and dealing in blocks of 4, then the dealer's 14th tile, then flower replacement. No real wall-breaking position.**
3. **End of the wall.** **Decided by Wei Ru: a table setting.** Default: play to the last tile. The creator can choose to keep the last 16 tiles back instead.
4. **Two wins on one discard.** **Accepted: only the first seat in turn order after the discarder wins (截胡).** Alternative: both win and the discarder pays both.
5. **Robbing a kong (抢杠胡).** **Decided by Wei Ru: a table setting.** Default: on, when a player adds a tile to an exposed pung, and the kong player pays as if they had discarded it. The creator can turn it off.
6. **What may win in each rule set.** **Accepted: in 清混碰, only 混一色, 清一色, 碰碰胡 (and their combinations), 乱风向 and 全风向. In 敲麻, any standard hand may win after 敲.**
7. **乱风向.** **Accepted: any 14 honour tiles, in any arrangement, win.**
8. **Flower values.** **Confirmed by Wei Ru, Dec 17, 2026:**

   | Source | Flowers |
   | --- | --- |
   | Flower tile | 1 |
   | Wind pung (碰) | 1 |
   | Wind concealed pung (暗刻) | 2 |
   | Dragon pung (碰) | 2 |
   | Dragon concealed pung (暗刻) | 3 |
   | Suit exposed kong (明杠) | 1 |
   | Suit concealed kong (暗杠) | 2 |
   | Wind exposed / concealed kong | 3 / 4 |
   | Dragon exposed / concealed kong | 4 / 5 |
   | Base flowers (底花) on every win | 2 |
   | Win with no flowers (无花果) | counts as 10 |

   The seat's own wind counts no extra.
9. **Patterns, 勒子 and the cap.** **Accepted: 1 勒子 = 20 flowers, and one player's payment per hand is capped at 1 勒子 (a table can choose 2).** Pattern values:

   | Pattern | Value |
   | --- | --- |
   | 门清 | flowers x2 |
   | 杠开 | flowers x2 |
   | 大吊车 | flowers x2 |
   | 混一色 | flowers x2 |
   | 碰碰胡 | flowers x2 |
   | 清一色, 混碰 | 1 勒子 |
   | 清碰, 全风向, 乱风向 | 2 勒子 (only when the cap is 2; otherwise 1) |

   Multipliers stack (for example 门清 混一色 is x4) until they reach the cap.
10. **Paying for a discard win.** **Accepted: the discarder alone pays the hand's value; the other two pay nothing.** Alternative: all three pay and the discarder pays double.
11. **Drawn hand (荒庄).** **Accepted: no payments, the dealer keeps the deal.**
12. **小包.** **Accepted: under 小包 the liable player pays their own share plus the share of whichever other player would have paid; under 大包 they pay all three shares.** Also: do mouths reset after each hand? **Accepted: yes.** Does a liable player's discard win also count? **Accepted: yes, they pay as the discarder in any case.**
13. **End of the game.** **Accepted: a game is four rounds (东风圈 to 北风圈), each round ending when the deal has passed all four seats, with the final score shown. The table can also end early by agreement.**
14. **Computer players.** **Accepted: in v1, the table creator can fill an empty seat with a simple computer player, so three friends (or one person learning) can play.** 80 Points left bots for later; mahjong needs four seats more often.
15. **Opening exchange or burying (换牌/埋牌).** **Accepted: out of scope for v1.**
16. **Order of the worlds.** All nine under Worlds and themes are wanted (Zodiac was dropped). **Accepted order: Classic with the game, then Old Shanghai, Shikumen Lane, Summer Night by the Road, Four Symbols, Eight Immortals, Four Beauties, Tang Poets, Strange Tales, one per PR.**
17. **Play chips instead of money.** Wei Ru asked for a way to keep mahjong's play-for-something feel without gambling (Dec 18). **Accepted: equal play chips at the start of every table (default 1,000, set in the lobby), no real value and nothing carried between tables, and a 🏆 for the player with the most chips at the end. A player who runs out is not stopped mid-hand: the hand is finished and their balance can go negative.** **When someone has run out: a lobby setting, "end after that hand" (default) or "play to the normal end" (Wei Ru chose this, Dec 18).**

## Product design

One player creates a table and shares an invite link; when four seats are filled (by friends or computer players), the game deals and everyone plays from their own phone.

### Invitations and the table lobby

1. The creator opens the app, picks a display name, and taps **New table**.
2. The app makes a short table code and an invite link, and opens the phone's share sheet so the link can go by text message, email or any chat app.
3. A friend taps the link. It opens the app if installed (or the web version as a fallback), asks for a name, and seats them.
4. The lobby shows four seats around a table. Each player picks a figure from the table's world. The creator picks the world and theme, the rule set (清混碰 or 敲麻), the 勒子 cap, 大包 or 小包, playing to the last tile or keeping 16 back, 抢杠胡 on or off, the starting chips (default 1,000) and whether the game ends once someone runs out, and can fill empty seats with computer players.
5. When all four seats are full, the creator taps **Start**.

No accounts in v1: a player is a name plus a device token, so a dropped player can rejoin the same seat from the same phone. In a game against computer players (one person, three bots), the table code alone takes the person's seat back from any phone or app (Wei Ru, Dec 20), because iPhone keeps Safari and the Home Screen app apart. With two or more people at the table, a started game still turns away a new phone. On Home, 🗑 then a second tap deletes a saved table: its creator deletes it for everyone, in any state; anyone else only removes it from their own list (Wei Ru, Dec 20).

### Screens

| Screen | What the player sees and does |
| --- | --- |
| Home | New table, join by code, resume a game in progress. A ⚙️ picker sets this phone's World, Theme and language; new tables start with this phone's World and Theme. |
| Lobby | Four seats with wind labels and each player's figure, share link, Start. Behind ⚙️: the rule settings and the table's World and Theme, which only the creator can change. Every player at the table sees that look, so names and figures match. Language stays each player's own. |
| Deal | Dice roll for the first dealer, tiles arriving in blocks, flowers flying out and being replaced. |
| Play | Your hand along the bottom, sorted by suit; tap a tile to select, tap again (or swipe up) to discard. Each seat's melds and flowers in front of it, discards in rows in the middle. Claim buttons (胡, 杠, 碰, 吃) appear only when you can make them, with a countdown ring. |
| 敲 | In 敲麻, an **敲** button appears when your hand is ready; your marker stands up and your hand locks. |
| Hand result | The winning hand laid out, each source of flowers itemised, the pattern, 勒子 and cap applied, liability shown, and who pays whom in chips. At the end of the game, each player's chips and a 🏆 for the most. |
| Scoreboard | Each player's chips (negative in red), rounds played, current dealer and prevailing wind. Reachable from the top bar. |

### Table feel

- **A square mahjong table seen from above** (Wei Ru, Dec 19), like 80 Points' table: a wooden frame and cloth in the world's colours, the prevailing wind in the middle, each player's discards laid out in front of their side, and the claim tile in the centre.
- **Human avatars** (Wei Ru, Dec 19): every figure in every world is a bouncing cartoon person drawn in SVG (head and body, blinking, the head bobbing, the body hopping), in the style of 80 Points' heroes, which this game reuses. Each world's people wear their own hats and hold their own things (a fedora and cane on the Bund, a 中 tile in the parlour, a palm-leaf fan on a summer night).
- **Themes dress the people and the table** (Wei Ru, Dec 19): at Christmas every avatar wears a drawn Santa hat and a knitted scarf, and the table gets a red and green tartan Christmas cloth with a candy-cane border, holly and poinsettias. 春节 gives a red 福 cap, a red scarf with a coin, and 福, firecrackers and red envelopes on the table; Mid-Autumn gives rabbit ears, a moon scarf, and mooncakes and osmanthus.
- **The wall on the table** (Wei Ru, Dec 19): all 144 tiles sit face down in 72 stacks of two, as four walls of 18 in front of the four players. Like walls pushed out by hand, each sits a little askew and pushed in toward the middle so their ends cross over, and every stack is slightly out of line (repeatable for the hand, so nothing jumps). Two dice (from their own random stream, so they reveal nothing about the shuffle) pick the wall and the break: counted round the table from the dealer, then that many stacks from that wall's right end. Draws take tiles from the break onwards, clockwise, one tile at a time, so a stack can show one tile; flower and kong replacements come from the other side of the break. The next tile to draw is outlined in gold. Discards sit inside the wall. The wall sits well in from the edge, and each player's concealed tiles stand upright in a row between them and the wall, faces toward their owner, so you see only their backs and top edges.
- **Traditional tile faces** (Wei Ru, Dec 19): 筒 tiles show real circles in the standard layouts (a medallion for 1筒), and 条 tiles show bamboo sticks (the 8条 in its M and W shape, a bird for 1条). 万, winds and dragons stay as characters. `/tiles` shows every face for checking.
- **Table details** (Wei Ru, Dec 19): the table sits a little inside the seats, its cloth carries a pattern that matches the world (coin rings, constellations, Art Deco sunbursts, lane-wall stones, a bamboo mat, auspicious clouds, plum blossoms, ink mountains with verse, lanterns), computer players sit as the world's own figures (never two alike, marked 🤖 in the lobby), and tiles look like real 3D blocks: an ivory face on a coloured body, a bevel, a gloss and a shadow.
- **Bouncing figures at the table.** The other three players sit at their sides of the table as their world's characters (the world's figures, or its computer-player figure), and hop, squash and sway like game characters; the one whose turn it is hops higher and glows. Your own figure bounces beside your name. Away players stand still and faded. Each figure shows its name, wind, 庄 or 敲, tiles in hand, chips and melds.
- The seat to act glows; a claim window shows a shrinking ring. The pace is a real table's (Wei Ru, Dec 20): computer players take about 1.8 s a turn, and a claim window stays open at least 2.5 s (up to 20 s while a person can still claim; alone with computer players it waits until you answer). A Hints setting on Home (on by default) shows which of 吃/碰 you can make and keeps your hand sorted; off, 吃, 碰 and Pass are all live and you find the plays yourself. Drag a tile sideways to move it anywhere in your hand.
- A "three mouths" counter appears between two seats from the second mouth, so the table sees liability coming.
- Your hand highlights the tiles that win when you are ready (a "waiting on" strip).
- Sounds and haptics for your turn, claims (spoken "碰!", "杠!", "吃!", "胡!"), and a win.
- **Spoken lines and speech bubbles**, as in 80 Points: every call is spoken in the voice of the caller's figure and shown in a bubble by the seat until the next line. The 🔊 voice menu and the EN / 中 switch work the same way.
- **Nudges:** after 30 seconds with no move on a player's turn, another seat's figure teases them in the world's voice, up to 3 times (at 30, 60 and 90 seconds), with a phone buzz. The theme adds a few lines of its own (Christmas, Chinese New Year, Mid-Autumn). Claim windows have their own short timer and are never nudged.
- **💬 panel:** 12 ready-made lines for each world, in its own voice (no free typing), plus the same 16 flying emoji as 80 Points (😂 👍 😡 🔥 😭 🎉 🤔 😎 🐢 💤 🤡 🙈 🐒 💩 ❤️ 👏), at most one throw per player every 0.7 seconds. The server only carries the line or emoji number.
- **Mahjong-aware lines:** the table reacts to the game in the world's voice, at most once a hand each: a jab when two players reach 2 mouths ("Who's feeding whom? That's two mouths already!"), a cheer on a 杠开, a groan when someone discards the winning tile, a gasp at a 勒子 hand, and a sigh on a drawn hand.

### Worlds and themes

As in 80 Points, a table has a **world** and a **theme**, chosen by its creator and seen by everyone at the table.

- **A world** decides who sits at the table and what it looks like: the cast of nine figures players pick from (Wei Ru, Dec 20; Summer Night adds 胖叔, 陶家阿婆 and 大头) (with names in English and Chinese, and a man's or woman's voice), computer players' names, the table cloth and backdrop, the tile backs, the dealer marker, the 敲 marker, the art on the eight flower tiles, and each figure's spoken lines: calls for 碰, 杠, 吃, 胡, 自摸 and 敲, nudge lines, the 12 💬 quick lines, and the mahjong-aware reactions (see Table feel).
- **A theme** is laid over any world: Christmas adds hats, snow and decorations, and so on.
- **The tiles carry the world too.** Each world styles the tile body (material, colour, edge and face background), the tile backs and the art on the eight flower tiles. The marks on suit, wind and dragon tiles (numbers, dots, bamboo, characters) keep the same shapes in every world, so they always read at a glance; only their ink colours may shift to suit the body, and they keep the usual contrast (see the table below).
- **The look never changes the game.** The rules engine never sees the world or theme.
- **Language** (EN / 中) stays each player's own choice.

**Worlds: different from 80 Points.** 80 Points has Classic, Three Kingdoms, Time-Travel Squad, Water Margin, Red Chamber and Journey to the West. Mahjong gets its own set, none of them repeated. Wei Ru chose these nine (Dec 17, 2026):

| World | Cast (examples) | Look | Why it fits mahjong |
| --- | --- | --- | --- |
| 🀄 Classic (经典) | Mahjong-parlour regulars (Mahjong Master 雀神, Auntie Wang, Old Li, Xiaomei, Da Zhuang, Grandma); animals until Dec 19 | Green felt, ivory tiles | The plain default. |
| 🐉 Four Symbols (四象) | Azure Dragon 青龙, Vermilion Bird 朱雀, White Tiger 白虎, Black Tortoise 玄武, and their attendants | Star map table, constellation tile backs | The four guardians of East, South, West and North, like the four winds and four seats. |
| 🌃 Old Shanghai (老上海) | Bund gentleman, qipao singer, rickshaw puller, newspaper boy, tram conductor, tea house owner | 1930s Bund at night, neon, gramophone; Art Deco tile backs | Shanghai mahjong in the city it comes from. |
| 🏮 Shikumen Lane (石库门弄堂) | Lane aunties and uncles (阿姨, 爷叔), the tofu seller, the barber, the schoolkid | A lane house courtyard, laundry poles, a thermos of tea | Where Shanghai people actually play: neighbours round a folding table, with Shanghainese one-liners. |
| 🍉 Summer Night by the Road (大热天马路边乘凉) | Uncle in a vest with a palm-leaf fan, auntie on a bamboo bed (竹榻), the kid with a watermelon slice, the ice-lolly seller on a bicycle | A hot Shanghai summer night: a folding table on the pavement under a street lamp, plane trees, cicadas, a thermos and a basin of cold water | How Shanghai played before air conditioning: everyone out on the street to cool off, mahjong under the lamp. |
| 🌊 Eight Immortals (八仙过海) | Lü Dongbin 吕洞宾, Iron-Crutch Li 铁拐李, He Xiangu 何仙姑, Zhang Guolao 张果老, Han Xiangzi 韩湘子, Cao Guojiu 曹国舅, Lan Caihe 蓝采和, Zhongli Quan 汉钟离 | Clouds and sea, each immortal's emblem | Eight immortals for eight flower tiles: each flower tile shows one emblem. |
| 🌙 Four Beauties (四大美女) | Xi Shi 西施, Wang Zhaojun 王昭君, Diaochan 貂蝉, Yang Guifei 杨贵妃 | Palace garden, moon gate | Exactly four, one per seat. |
| 📜 Tang Poets (唐诗) | Li Bai 李白, Du Fu 杜甫, Wang Wei 王维, Bai Juyi 白居易, Meng Haoran 孟浩然, Wang Changling 王昌龄 | Ink-wash landscape, wine cups | Each 胡 is greeted with a line of their own poetry (public domain). |
| 🦊 Strange Tales (聊斋) | Fox spirit, scholar, Taoist priest, painted-skin ghost, a lantern spirit | Lantern-lit temple at night | Spooky and playful; ghosts that cheer a 杠开. |

**Tiles in each world** (agreed with Wei Ru, Dec 17, 2026):

| World | Tile body | Back | Flower tiles |
| --- | --- | --- | --- |
| Classic | Ivory face on a jade-green body | Plain jade | Traditional seasons and plants |
| Four Symbols | Pale stone face on a deep night-blue body | Constellations of the four guardians | The four guardians and their four stars |
| Old Shanghai | Cream face with an Art Deco gold rim, black lacquer body | Gold sunburst Art Deco pattern | Calendar-poster style seasons and flowers |
| Shikumen Lane | Warm bone face, wood-brown body | Shikumen stone gate lintel pattern | Lane life: potted plants, birdcage, laundry pole, stove |
| Summer Night by the Road | Bamboo-mat textured face, pale green body | Woven 竹席 pattern | Summer things: watermelon, palm-leaf fan, ice lolly, cicada |
| Eight Immortals | Cloud-white face, sea-blue body | Waves and clouds | One immortal's emblem on each (gourd, fan, lotus, flute and the rest) |
| Four Beauties | Porcelain face, peach-pink body | Moon gate lattice | Each beauty's flower and season |
| Tang Poets | Rice-paper face with ink-wash marks, celadon body | Ink-wash mountains | A plant or season from a famous Tang line |
| Strange Tales | Parchment face, dark crimson lacquer body | Paper lantern pattern | Fox, lantern, willow, moon |

All art is drawn for this game. Figures are historical, legendary or folk characters, not characters from any modern game, film or novel still in copyright.

**Themes.** Everyday and Christmas, as in 80 Points, plus two that suit mahjong, the game of family gatherings:

| Theme | Auto turns it on | Touches |
| --- | --- | --- |
| 🌿 Everyday | the rest of the year | none |
| 🎄 Christmas | Dec 1 to Jan 6 | hats, scarves, snow, a red and green edge on speech bubbles |
| 🧧 Chinese New Year (春节) | from Little New Year (小年) to the Lantern Festival (元宵) | red lanterns, 福 on the table, firecrackers on a 胡, red envelopes on the result screen |
| 🥮 Mid-Autumn (中秋) | the week around the 15th of the 8th lunar month | full moon backdrop, mooncakes, lanterns |

The two lunar festivals move each year, so the app carries a table of their dates. If two seasons ever overlap, the later one in the year wins.

## Technical design

The same stack as 80 Points: a native phone app built with Expo (React Native, TypeScript), with a small Cloudflare server that is the only place the full wall lives. See the ADRs for each decision and [design](design/README.md) for each component.

```mermaid
flowchart LR
  P0[East phone] <-->|WebSocket| S
  P1[South phone] <--> S
  P2[West phone] <--> S
  P3[North phone or bot] <--> S
  subgraph S[Game server, one room per table]
    E[Rules engine: claims, wins, flowers, liability, settlement]
    L[Event log: every draw, discard, claim and win, in order]
    H[Hidden state: the wall and all four hands]
  end
```

### Pieces

| Piece | Job |
| --- | --- |
| Rules engine | Pure TypeScript: tiles, shuffle, deal, flower replacement, legal actions, claim priority, win detection, pattern and flower counting, 勒子 cap, liability, settlement, dealer rotation. Fully unit tested. |
| Game server | One Durable Object per table. Holds the real state, runs the engine on every action, runs claim windows, and sends each seat only what it may see. |
| Phone client | Expo app with a web export as fallback. Renders the table and sends actions. |
| Computer players | Engine-side bots run by the room for empty seats. |
| Invites | A table code plus a link such as `/t/K7QX`, shared through the phone's share sheet. |

## Milestones

1. **Rules settled.** Rules questions answered and this spec updated.
2. **Rules engine.** Tiles, deal, flowers, claims, win detection, patterns, flowers, 勒子, liability and settlement, with a test for every rule above. No UI.
3. **One-phone prototype.** One person plays against three computer players on one phone, to feel out the rules and the tile layout.
4. **Online table.** Game server, lobby, invite link and share sheet; four phones play a full game.
5. **Polish.** Reconnect, animations, sounds, haptics, and the 敲 flow.
6. **Later, optional.** Smarter computer players, game history, App Store and Google Play builds with push notifications.

- **Pause, voice, bubbles, language (Dec 20, like 80 Points).** Any player at the table can pause (⏸) or resume; while paused, nobody can move, the computer players and timers stop, and players can leave and come back to the table later. Only the creator can abandon. 🔊 opens a voice menu: sound on or mute, my voice (auto, man, woman) and pitch (low, mid, high), which every phone at the table uses for that player, speed, and a sample. Each speaker gets a comic bubble: a starburst for calls (吃 碰 杠 敲 胡), a chat bubble for quick lines and reactions, a thought cloud for nudges. A 中/EN button at the table and in the lobby switches the language at once. When the phone can't speak yet (no tap yet, speech refused, no voice for the language, or no speech at all), 🔊 shows a ⚠️ badge and the voice menu says what to do, like 80 Points. Each figure speaks in its own style (稳重, 爽快, 老派, 活泼, 温柔 or 夸张: a pitch and speed), elders slow and low and children bright, and figures are spread over every voice the phone has for the language; a player can pick their own style in the voice menu.
- **Turn line and blocked-win note (Dec 25, Wei Ru).** The top bar shows the table code. Under it a line says whose turn it is (轮到 X 出牌), and the phone says "轮到你出牌了" when your turn starts. When a discard or your draw completes a hand the rules don't let win, a note says why: 平胡 under 清混碰 (choose 敲麻 in the lobby to count it), or 敲 first under 敲麻.
