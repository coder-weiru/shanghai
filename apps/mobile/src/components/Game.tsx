/** The play screen: the square table with the other players bouncing at its sides and everyone's discards on it, then your melds, hand and claim buttons. */
import { kindOf, type Seat, type SeatView, type TileId } from '@shanghai/engine';
import type { PublicEvent, TableView } from '@shanghai/protocol';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { kindFace } from '../lib/faces';
import { canDiscard, hasClaim, movesFrom, reactionFor, relative, seatWind, sortForDisplay, WIND_ZH, type Outgoing } from '../lib/moves';
import { setPrefs, usePrefs, useT } from '../lib/prefs';
import { say, setSeatGenders } from '../lib/speech';
import { speechHealth, type SpeechHealth } from '../lib/soundCheck';
import { resolveTheme, type ThemeId } from '../lib/themes';
import { EMOJI, figureOf, fill, pick, worldOf, type CallName, type Line, type World } from '../lib/worlds';
import { colors, radius } from '../theme';
import { Button } from './Button';
import { Result } from './Result';
import { Scoreboard } from './Scoreboard';
import { VoiceMenu } from './VoiceMenu';
import { Tile } from './Tile';
import { Bouncy } from './Bouncy';
import { SquareTable } from './SquareTable';
import { HandRow } from './HandRow';
import { SpeechBubble, type BubbleKind } from './SpeechBubble';
import { EmojiFlight, EMOJI_FLIGHT_MS } from './EmojiFlight';
import type { HeroId } from './heroCast';
import { chipBalance, chipText } from '../lib/chips';

type Props = {
  table: TableView;
  me: Seat;
  isCreator: boolean;
  last: PublicEvent | null;
  send: (m: Outgoing) => unknown;
  rejected: number;
  said: { seat: Seat; line: number; n: number } | null;
  reacted: { seat: Seat; emoji: number; n: number } | null;
};

const NUDGE_MS = 30_000;
type Bubble = { text: string; at: number; kind: BubbleKind };

export function Game({ table, me, last, send, rejected, said, reacted }: Props) {
  const tr = useT();
  const lang = usePrefs((p) => p.lang);
  const sound = usePrefs((p) => p.sound);
  const hints = usePrefs((p) => p.hints);
  // Your own arrangement of the hand (drag to move tiles). With hints on, the hand stays sorted until you drag.
  const order = useRef<{ handNo: number; tiles: TileId[]; arranged: boolean }>({ handNo: -1, tiles: [], arranged: false });
  const [, setArrangeTick] = useState(0);
  const [flash, setFlash] = useState<string | null>(null);
  const [chowPick, setChowPick] = useState(false);
  const { width, height } = useWindowDimensions();
  const world = worldOf(table.look.world);
  const theme = resolveTheme(table.look.theme);
  const [burst, setBurst] = useState<number>(0);
  const view = table.game;
  const [selected, setSelected] = useState<TileId | null>(null);
  const [busy, setBusy] = useState(false);
  const [bubbles, setBubbles] = useState<Record<number, Bubble>>({});
    const [chat, setChat] = useState(false);
  const [panel, setPanel] = useState<'scores' | 'voice' | null>(null);
  // Like 80 Points: 🔊 shows ⚠️ when the phone can't speak yet (Wei Ru, Dec 20).
  const [health, setHealth] = useState<SpeechHealth>('ok');
  useEffect(() => {
    const check = () => setHealth(speechHealth(lang));
    check();
    const timer = setInterval(check, 1500);
    return () => clearInterval(timer);
  }, [lang]);
  const soundWarn = sound && health !== 'ok';
  const [dealt, setDealt] = useState<number>(0);
  const [banner, setBanner] = useState(false);
  const [flowerOut, setFlowerOut] = useState<{ tile: TileId; n: number } | null>(null);
  const [claimLeft, setClaimLeft] = useState(0);
  const [area, setArea] = useState({ w: 0, h: 0 });
  const prevView = useRef<SeatView | undefined>(undefined);
  const reacted_ = useRef(new Set<string>());

  const figure = (s: Seat) => {
    const info = table.seats[s];
    return figureOf(world, info?.figure ?? null, info?.bot);
  };
  const nameOf = (s: Seat) => table.seats[s]?.name || pick(figure(s).name, lang);
  const bubble = (s: Seat, line: Line, kind: BubbleKind = 'chat') => {
    setBubbles((b) => ({ ...b, [s]: { text: pick(line, lang), at: Date.now(), kind } }));
    say(line, figure(s), lang, table.seats[s]?.voice, undefined, s);
  };
  // Each seat gets its own device voice, a man's or a woman's to fit the figure or the player's pick.
  const genderKey = table.seats.map((info, s) => `${info?.figure}${info?.bot ? 'b' : ''}${info?.voice?.kind ?? ''}${s}`).join();
  useEffect(() => {
    setSeatGenders(
      ([0, 1, 2, 3] as Seat[]).map((s) => {
        const k = table.seats[s]?.voice?.kind;
        return k === 'man' ? 'm' : k === 'woman' ? 'f' : figure(s).voice === 'female' ? 'f' : 'm';
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [genderKey, world]);

  // The big tiles under the table show one round of discards. When a player who already has a tile there
  // discards again, the round is over: the row empties and starts again from them (Wei Ru, Dec 20).
  const [roundTiles, setRoundTiles] = useState<{ handNo: number; tiles: Partial<Record<Seat, TileId>> }>({ handNo: -1, tiles: {} });
  const lastSeat = view?.hand?.lastDiscard?.seat;
  const lastTile = view?.hand?.lastDiscard?.tile;
  useEffect(() => {
    const no = view?.handNo ?? -1;
    setRoundTiles((cur) => {
      const tiles = cur.handNo === no ? cur.tiles : {};
      if (lastSeat === undefined || lastTile === undefined) return { handNo: no, tiles };
      if (tiles[lastSeat] === lastTile) return cur.handNo === no ? cur : { handNo: no, tiles };
      return { handNo: no, tiles: lastSeat in tiles ? { [lastSeat]: lastTile } : { ...tiles, [lastSeat]: lastTile } };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view?.handNo, lastSeat, lastTile]);

  // Each new view unlocks the buttons and clears a selection that is no longer in the hand.
  useEffect(() => {
    setBusy(false);
    if (selected !== null && !view?.me.hand.includes(selected)) setSelected(null);
  }, [view]);
  useEffect(() => setBusy(false), [rejected]);

  // A new hand deals the tiles in, one block at a time (SPEC "Screens": Deal).
  const handNo = view?.handNo;
  useEffect(() => {
    if (!handNo) return;
    setDealt(Date.now());
    setBanner(true);
    const id = setTimeout(() => setBanner(false), 1800);
    return () => clearTimeout(id);
  }, [handNo]);

  // A flower drawn by this phone flies out to the flower row before its replacement arrives.
  useEffect(() => {
    if (last?.type === 'FlowerOut' && last.seat === me && last.tile !== undefined) setFlowerOut({ tile: last.tile, n: Date.now() });
  }, [last]);
  useEffect(() => {
    if (!flowerOut) return;
    const id = setTimeout(() => setFlowerOut(null), 900);
    return () => clearTimeout(id);
  }, [flowerOut?.n]);

  // Spoken calls for the last move.
  useEffect(() => {
    if (!last || last.seat === undefined || !view) return;
    const s = last.seat;
    let call: CallName | null = null;
    if (last.type === 'Melded') call = last.meld === 'chow' ? 'chow' : last.meld === 'pung' ? 'pung' : 'kong';
    else if (last.type === 'KongDeclared') call = 'kong';
    else if (last.type === 'Discarded' && last.ready) call = 'ready';
    else if (last.type === 'Won') call = view.lastResult?.wins[0]?.how === 'self' ? 'selfWin' : 'win';
    if (call) {
      const own = call === 'win' || call === 'selfWin' ? figure(s).winLine : undefined;
      bubble(s, own ?? world.calls[call], 'call');
      if ((call === 'win' || call === 'selfWin') && theme.winBurst.length > 0) setBurst(Date.now());
      if (call === 'win' || call === 'selfWin') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  }, [last]);

  // Mahjong-aware reactions: at most once a hand each, voiced by a seat that isn't involved.
  useEffect(() => {
    if (!view) return;
    const r = reactionFor(prevView.current, view);
    prevView.current = view;
    if (!r) return;
    const key = `${view.handNo}:${r}`;
    if (reacted_.current.has(key)) return;
    reacted_.current.add(key);
    const winner = view.lastResult?.wins[0]?.seat;
    const speaker = ([1, 2, 3, 0] as Seat[]).map((d) => ((me + d) % 4) as Seat).find((s) => s !== winner) ?? me;
    setTimeout(() => bubble(speaker, world.reactions[r]), 900);
  }, [view]);

  // Quick lines and emoji from other players.
  useEffect(() => {
    if (said) bubble(said.seat, world.quickLines[said.line] ?? world.quickLines[0]!);
  }, [said?.n]);
  // Thrown emoji fly up from the thrower; each stays until its flight ends, so quick throws overlap.
  const [flights, setFlights] = useState<{ seat: Seat; emoji: number; n: number }[]>([]);
  useEffect(() => {
    if (!reacted) return;
    const f = reacted;
    setFlights((fs) => [...fs.slice(-5), f]);
    const id = setTimeout(() => setFlights((fs) => fs.filter((x) => x.n !== f.n)), EMOJI_FLIGHT_MS);
    return () => clearTimeout(id);
  }, [reacted?.n]);
  const [screen, setScreen] = useState({ w: 0, h: 0 });
  /** Where a seat's emoji start: by their figure. */
  const flightFrom = (s: Seat) => {
    const rel = (s - me + 4) % 4;
    const { w, h } = screen;
    return rel === 0 ? { x: 70, y: h - 200 } : rel === 1 ? { x: w - 50, y: h * 0.32 } : rel === 2 ? { x: w / 2, y: 110 } : { x: 50, y: h * 0.32 };
  };

  // Bubbles fade after a few seconds.
  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now();
      setBubbles((b) => {
        const kept = Object.fromEntries(Object.entries(b).filter(([, v]) => now - v.at < 4000));
        return Object.keys(kept).length === Object.keys(b).length ? b : kept;
      });
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // The claim window's ring counts down from what the server said.
  useEffect(() => {
    if (!table.claimMsLeft) return setClaimLeft(0);
    const end = Date.now() + table.claimMsLeft;
    setClaimLeft(table.claimMsLeft);
    const id = setInterval(() => setClaimLeft(Math.max(0, end - Date.now())), 200);
    return () => clearInterval(id);
  }, [table.claimMsLeft, view?.hand?.claimWindow?.tile]);
  useEffect(() => setChowPick(false), [view?.hand?.claimWindow?.tile]);

  const moves = useMemo(() => movesFrom(view?.me.legal ?? []), [view]);
  const myTurn = !!view?.hand && view.hand.phase === 'turn' && view.hand.turn === me && moves.discards.size > 0;
  const otherDiscard = !!view?.hand?.claimWindow && view.hand.claimWindow.about === 'discard' && view.hand.claimWindow.seat !== me;
  const turnKey = `${view?.handNo}:${view?.hand?.turn}:${view?.hand?.discards.flat().length}:${view?.hand?.melds.flat().length}`;

  // Nudges: 30, 60 and 90 seconds into your turn, another figure teases you (SPEC "Table feel").
  useEffect(() => {
    if (!myTurn) return;
    // Three different nudges, each from a different seat.
    const lines = [...world.nudges, ...theme.nudges].sort(() => Math.random() - 0.5).slice(0, 3);
    const ids = lines.map((line, i) =>
      setTimeout(() => {
        const s = ((me + 1 + (i % 3)) % 4) as Seat;
        bubble(s, fill(line, { name: nameOf(me), speaker: nameOf(s) }), 'nudge');
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      }, NUDGE_MS * (i + 1)),
    );
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    // A spoken reminder that it's your turn, after any call has been said (Wei Ru, Dec 25).
    ids.push(setTimeout(() => say({ en: 'Your turn', zh: '轮到你出牌了' }, figure(me), lang, table.seats[me]?.voice, undefined, me), 1200));
    return () => ids.forEach(clearTimeout);
  }, [turnKey, myTurn]);

  if (!view || !view.hand) return null;
  const h = view.hand;
  const style = world.tiles;
  const act = (m: Outgoing) => {
    if (busy) return;
    setBusy(true);
    setSelected(null);
    send(m);
  };
  const tapTile = (t: TileId) => {
    if (!myTurn || busy) return;
    if (!canDiscard(moves, t)) return;
    if (selected === t) act({ t: 'discard', tile: t, ...(moves.plain.has(kindOf(t)) ? {} : { ready: true }) });
    else setSelected(t);
  };

  const hand = view.me.hand;
  const drawn = view.me.drawn;
  const base = sortForDisplay(drawn !== null ? hand.filter((t) => t !== drawn) : hand);
  if (order.current.handNo !== view.handNo) order.current = { handNo: view.handNo, tiles: [], arranged: false };
  let shown: TileId[];
  if (hints && !order.current.arranged) shown = base;
  else {
    const inHand = new Set(base);
    shown = order.current.tiles.filter((t) => inHand.has(t));
    for (const t of base) {
      if (shown.includes(t)) continue;
      // Hints on: a new tile slots in by suit and number; off: it joins at the right end.
      const at = hints ? shown.findIndex((x) => kindOf(x) > kindOf(t)) : -1;
      if (at < 0) shown.push(t);
      else shown.splice(at, 0, t);
    }
  }
  order.current.tiles = shown;
  const moveTile = (from: number, to: number) => {
    const next = [...shown];
    const [t] = next.splice(from, 1);
    next.splice(to, 0, t!);
    order.current = { ...order.current, tiles: next, arranged: true };
    setArrangeTick((n) => n + 1);
  };
  const flashNote = (text: string) => {
    setFlash(text);
    setTimeout(() => setFlash((f) => (f === text ? null : f)), 2000);
  };
  const waiting = new Set(view.me.waitingOn);
  const seatAt = (rel: number) => ((me + rel) % 4) as Seat;
  const showResult = view.phase === 'handOver' || view.phase === 'over';
  // Wide screens (a phone held sideways, an iPad): the table alone on the left, your side on the right, like 80 Points (Wei Ru, Dec 21).
  const wide = width > height * 1.15;
  const sideW = wide ? Math.max(330, Math.floor(width * 0.46)) : width;
  const tileSize = Math.max(20, Math.min(wide ? 56 : 40, Math.floor((sideW - 16) / 15) - 2));

  // One round of discards, big enough to read: under the table, or beside your tiles on a wide screen.
  const roundSeats = (big: number) => (
    <>
    {[3, 2, 1, 0].map((rel) => {
      const s = seatAt(rel);
      const t = roundTiles.tiles[s];
      return (
        <View key={s} style={styles.latestSeat}>
          {t !== undefined ? (
            <Tile tile={t} style={style} size={big} highlight={h.lastDiscard?.tile === t && h.lastDiscard.seat === s} />
          ) : (
            <View style={{ width: big, height: big * 1.35 }} />
          )}
          <Text style={[styles.latestName, h.turn === s && styles.latestNameTurn]} numberOfLines={1}>
            {rel === 0 ? (lang === 'zh' ? '我' : 'Me') : nameOf(s)}
          </Text>
        </View>
      );
    })}
    </>
  );

  return (
    <View style={[styles.screen, { backgroundColor: world.table }]} onLayout={(e) => setScreen({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.replace('/')} hitSlop={8}>
          <Text style={styles.topText}>⌂</Text>
        </Pressable>
        <Text style={styles.topText}>
          {tr('Table')} {table.code} · {tr('Hand')} {view.handNo} · {WIND_ZH[h.prevailing]}风 · {tr('Wall')} {h.wallLeft}
        </Text>
        <View style={{ width: 24 }} />
      </View>
      {h.phase !== 'ended' && (
        <Text style={[styles.turnLine, h.turn === me && h.phase === 'turn' && styles.turnLineMine]}>
          {h.phase === 'claims' && h.claimWindow && h.claimWindow.seat !== me && hasClaim(moves)
            ? tr('Claim or pass?')
            : h.turn === me
              ? tr('Your turn to play a tile')
              : fill({ en: "{name}'s turn", zh: '轮到 {name} 出牌' }, { name: nameOf(h.turn) })[lang]}
        </Text>
      )}

      <View style={wide ? styles.wideBody : styles.body}>
      <View style={styles.tableArea} onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {area.w > 0 && (() => {
          // Spare height under the table holds each player's latest discard, big enough to read (Wei Ru, Dec 19).
          // On a phone turned sideways the row stands as a column beside the table (Wei Ru, Dec 20).
          const spare = area.h - area.w;
          const side = !wide && spare < 0;
          const strip = wide || side ? 0 : 72;
          const col = side ? 230 : 0;
          const S = Math.floor(Math.min(area.w - 8 - col, area.h - 4 - strip) * 0.96);
          const d = Math.max(9, Math.min(17, Math.floor(S / 26)));
          const big = side ? Math.max(16, Math.min(30, Math.floor(((area.h - 8) / 2 - 20) / 1.45))) : Math.max(18, Math.min(34, Math.floor((strip - 22) / 1.45)));
          const fig = Math.max(24, Math.floor(S * 0.085));
          // Discards sit inside the wall, which runs round the cloth at about 0.27S to 0.73S.
          const ring = { l: S * 0.29, t: S * 0.285, r: S * 0.71, b: S * 0.715 };
          const band = d * 1.5 * 2 + 6;
          const zone = (s: Seat, z: object, column = false) => (
            <View key={`z${s}`} style={[styles.zone, column && styles.zoneColumn, z]} pointerEvents="none">
              {h.discards[s]!.map((t) => (
                <Tile key={t} tile={t} style={style} size={d} highlight={h.lastDiscard?.tile === t && h.lastDiscard.seat === s} />
              ))}
            </View>
          );
          return (
            <View style={{ width: S + col, height: S + strip }}>
              <View style={{ position: 'absolute', left: S * 0.08, top: S * 0.08 }} pointerEvents="none">
                <SquareTable
                  size={S * 0.84}
                  world={world}
                  wind={WIND_ZH[h.prevailing]!}
                  theme={theme.id}
                  hands={[0, 1, 2, 3].map((rel) => h.handCounts[seatAt(rel)]!)}
                  wall={{
                    total: h.wall.total,
                    front: h.wall.front,
                    back: h.wall.back,
                    // The dealer counts the dice round the table (themselves first) to pick the wall, then breaks it that many stacks from its right end.
                    breakRel: relative((view.dealer + h.wall.dice[0] + h.wall.dice[1] - 1) % 4, me),
                    breakAt: h.wall.dice[0] + h.wall.dice[1],
                    seed: view.handNo * 36 + h.wall.dice[0] * 6 + h.wall.dice[1],
                  }}
                />
              </View>
              {zone(seatAt(2), { left: ring.l, top: ring.t, width: ring.r - ring.l, height: band, justifyContent: 'center' })}
              {zone(seatAt(0), { left: ring.l, top: ring.b - band, width: ring.r - ring.l, height: band, justifyContent: 'center', flexDirection: 'row', flexWrap: 'wrap-reverse' })}
              {zone(seatAt(3), { left: ring.l, top: ring.t + band + 2, width: S * 0.1, height: ring.b - ring.t - 2 * band - 4 })}
              {zone(seatAt(1), { left: ring.r - S * 0.1, top: ring.t + band + 2, width: S * 0.1, height: ring.b - ring.t - 2 * band - 4, flexDirection: 'row-reverse' })}
              {([[2, { top: S * 0.0, left: S * 0.2, width: S * 0.6 }], [3, { top: S * 0.2, left: 0, width: S * 0.16 }], [1, { top: S * 0.2, right: 0, width: S * 0.16, alignItems: 'flex-end' }]] as const).map(([rel, pos]) => {
                const s = seatAt(rel);
                return (
                  <Opponent
                    key={s}
                    pos={pos}
                    side={rel === 2 ? 'top' : rel === 3 ? 'left' : 'right'}
                    seat={s}
                    name={nameOf(s)}
                    emoji={figure(s).emoji}
                    hero={figure(s).hero}
                    hat={theme.hat}
                    theme={theme.id}
                    fig={fig}
                    world={world}
                    view={view}
                    active={h.turn === s && h.phase === 'turn'}
                    bubble={bubbles[s]}
                    edge={theme.bubbleEdge ?? world.tiles.edge}
                    connected={table.seats[s]?.connected || !!table.seats[s]?.bot}
                  />
                );
              })}
              <View style={[styles.middle, { left: ring.l + S * 0.1, top: ring.t + band, width: ring.r - ring.l - S * 0.2, height: ring.b - ring.t - 2 * band }]} pointerEvents="none">
                {h.claimWindow ? (
                  <View style={styles.window}>
                    <Tile tile={h.claimWindow.tile} style={style} size={Math.round(d * 2)} highlight />
                    <Text style={styles.windowText} numberOfLines={1}>
                      {nameOf(h.claimWindow.seat)}
                      {hasClaim(moves) ? ` · ${(claimLeft / 1000).toFixed(1)}s` : ''}
                    </Text>
                  </View>
                ) : h.lastDiscard ? (
                  <View style={styles.window}>
                    <Tile tile={h.lastDiscard.tile} style={style} size={Math.round(d * 2)} />
                    <Text style={styles.windowText} numberOfLines={1}>
                      {nameOf(h.lastDiscard.seat)}
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.wall}>🀫 {h.wallLeft}</Text>
                )}
              </View>
              {(strip > 0 || side) && (
                <View style={[styles.latest, side ? { left: S + 80, top: Math.max(0, (S - 2 * (big * 1.45 + 20)) / 2), width: col - 80, flexWrap: 'wrap', justifyContent: 'center', rowGap: 4 } : { top: S + 4, width: S }]} pointerEvents="none">
                  {roundSeats(big)}
                </View>
              )}
            </View>
          );
        })()}
      </View>

      <View style={[styles.mine, wide && { width: sideW, justifyContent: 'flex-end' }]}>
        {wide && (
          <View style={styles.wideRound} pointerEvents="none">
            {roundSeats(Math.max(22, Math.min(64, Math.floor(sideW / 4 / 1.8), Math.floor((height - 330) / 1.45))))}
          </View>
        )}
        {bubbles[me] && (
          <View style={styles.myBubble}>
            <SpeechBubble
              key={bubbles[me]!.at}
              text={bubbles[me]!.text}
              kind={bubbles[me]?.kind ?? 'chat'}
              side="me"
              edge={theme.bubbleEdge ?? world.tiles.edge}
            />
          </View>
        )}
        {banner && (
          <Text style={styles.dealBanner}>
            🎲 {lang === 'zh' ? `${nameOf(view.dealer)} 坐庄` : `${nameOf(view.dealer)} deals`}
          </Text>
        )}
        {flowerOut && (
          <View style={styles.flowerOut}>
            <Rise key={flowerOut.n}>
              <Tile tile={flowerOut.tile} style={style} size={30} highlight />
            </Rise>
            <Text style={styles.flowerText}>{lang === 'zh' ? '补花' : 'Flower!'}</Text>
          </View>
        )}
        <View style={styles.myInfo}>
          <View style={styles.meRow}>
          <Bouncy emoji={figure(me).emoji} hero={figure(me).hero} theme={theme.id} seat={me} hat={theme.hat} size={26} active={myTurn} />
          <Text style={styles.myName}>
            {nameOf(me)} · {WIND_ZH[seatWind(me, view.dealer)]} · {chipText(chipBalance(view.scores[me]!, view.config.startingChips))}
            {h.ready[me] ? ' · 敲' : ''}
          </Text>
            {/* The table's buttons sit down here, clear of the phone's status bar (Wei Ru, Dec 20). */}
            <View style={styles.topButtons}>
              {table.status === 'playing' && (
                <Pressable onPress={() => send({ t: 'pause' })} hitSlop={6} style={styles.ctrl} accessibilityLabel="Pause">
                  <Text style={styles.ctrlText}>⏸</Text>
                </Pressable>
              )}
              <Pressable onPress={() => setPanel((p) => (p === 'scores' ? null : 'scores'))} hitSlop={6} style={styles.ctrl} accessibilityLabel="Scores">
                <Text style={styles.ctrlText}>📊</Text>
              </Pressable>
              <Pressable onPress={() => setPanel((p) => (p === 'voice' ? null : 'voice'))} hitSlop={6} style={styles.ctrl} accessibilityLabel="Voice">
                <Text style={styles.ctrlText}>{sound ? '🔊' : '🔇'}</Text>
                {soundWarn && <Text style={styles.warnBadge}>⚠️</Text>}
              </Pressable>
              <Pressable onPress={() => setPrefs({ lang: lang === 'zh' ? 'en' : 'zh' })} hitSlop={6} style={styles.ctrl} accessibilityLabel="Language">
                <Text style={styles.langChip}>{lang === 'zh' ? 'EN' : '中'}</Text>
              </Pressable>
              <Pressable onPress={() => setChat((c) => !c)} hitSlop={6} style={styles.ctrl} accessibilityLabel="Chat">
                <Text style={styles.ctrlText}>💬</Text>
              </Pressable>
            </View>
          </View>
          <Melds melds={h.melds[me]!} flowers={h.flowers[me]!} world={world} size={22} />
        </View>
        {hints && waiting.size > 0 && (
          <Text style={styles.waiting}>
            {tr('Waiting on')}: {[...waiting].map((k) => kindFace(k).main + kindFace(k).sub).join(' ')}
          </Text>
        )}

        <View style={styles.actions}>
          {moves.selfWin && <Button small title={lang === 'zh' ? '自摸' : 'Self-drawn 自摸'} onPress={() => act({ t: 'selfWin' })} />}
          {moves.claimWin && <Button small title={lang === 'zh' ? '胡' : 'Win 胡'} onPress={() => act({ t: 'claim', claim: { type: 'win' } })} />}
          {moves.kongs.map((k) => (
            <Button key={k} small kind="secondary" title={`杠 ${kindFace(k).main}${kindFace(k).sub}`} onPress={() => act({ t: 'kong', kind: k })} />
          ))}
          {moves.claimKong && <Button small kind="secondary" title="杠" onPress={() => act({ t: 'claim', claim: { type: 'kong' } })} />}
          {/* After every other player's discard, 吃, 碰 and Pass always show, greyed when you can't use them (Wei Ru, Dec 19). */}
          {(moves.claimPung || otherDiscard) && (
            <Button
              small
              kind="secondary"
              title="碰"
              disabled={hints && !moves.claimPung}
              onPress={() => (moves.claimPung ? act({ t: 'claim', claim: { type: 'pung' } }) : flashNote(tr("You can't 碰 that tile.")))}
            />
          )}
          {otherDiscard && hints && moves.chows.length === 0 && <Button small kind="secondary" title="吃" disabled onPress={() => {}} />}
          {/* Hints off: one plain 吃 button; you find the run yourself (several runs: pick one after tapping). */}
          {otherDiscard && !hints && !chowPick && (
            <Button
              small
              kind="secondary"
              title="吃"
              onPress={() => {
                if (moves.chows.length === 0) return flashNote(tr("You can't 吃 that tile."));
                if (moves.chows.length === 1) return act({ t: 'claim', claim: { type: 'chow', tiles: moves.chows[0]! } });
                setChowPick(true);
              }}
            />
          )}
          {(hints || chowPick) && moves.chows.map(([a, b]) => (
            <Button
              key={`${a}-${b}`}
              small
              kind="secondary"
              title={`吃 ${[kindOf(a), kindOf(b), ...(h.claimWindow ? [kindOf(h.claimWindow.tile)] : [])].sort((x, y) => x - y).map((k) => kindFace(k).main).join('')}${kindFace(kindOf(a)).sub}`}
              onPress={() => act({ t: 'claim', claim: { type: 'chow', tiles: [a, b] } })}
            />
          ))}
          {((moves.pass && hasClaim(moves)) || otherDiscard) && (
            <Button small kind="ghost" title={lang === 'zh' ? '过' : 'Pass 过'} disabled={hints && !moves.pass} onPress={() => (moves.pass ? act({ t: 'pass' }) : setFlash(null))} />
          )}
          {/* An explicit 出牌 button beside the double tap (Wei Ru, Dec 21). */}
          {myTurn && view.me.hand.concat(view.me.drawn ?? []).some((t) => canDiscard(moves, t)) && (
            <Button
              small
              title={lang === 'zh' ? '出牌' : 'Play 出牌'}
              disabled={busy || selected === null || !canDiscard(moves, selected)}
              onPress={() => selected !== null && act({ t: 'discard', tile: selected, ...(moves.plain.has(kindOf(selected)) ? {} : { ready: true }) })}
            />
          )}
          {myTurn && selected !== null && moves.readyDiscards.has(kindOf(selected)) && (
            <Button small title={lang === 'zh' ? '敲 + 打出' : 'Knock 敲 + discard'} onPress={() => act({ t: 'discard', tile: selected, ready: true })} />
          )}
          {myTurn && !hasClaim(moves) && !moves.selfWin && moves.kongs.length === 0 && (
            <Text style={styles.hint}>{selected === null ? tr('Pick a tile, then tap 出牌 (or tap the tile again).') : ''}</Text>
          )}
        </View>

        {!!flash && <Text style={styles.hint}>{flash}</Text>}
        {!!view.me.blockedWin && (
          <Text style={styles.blocked}>
            {view.me.blockedWin === 'ready' ? tr('Your tiles make a hand, but under 敲麻 you must 敲 first.') : tr("平胡 can't win under 清混碰: only 混一色, 清一色, 碰碰胡 or 风向 hands win. To count hands like 平胡, choose 敲麻 in the lobby under ⚙️ before you start.")}
          </Text>
        )}
        <View style={styles.hand}>
          <HandRow
            tiles={shown}
            size={tileSize}
            style={style}
            selected={selected}
            dim={(t) => myTurn && !canDiscard(moves, t)}
            onTap={tapTile}
            onMove={moveTile}
            wrap={(t, i, child) => (
              <Dealt key={t} on={dealt} index={i}>
                {child}
              </Dealt>
            )}
          />
          {drawn !== null && (
            <View style={styles.drawnGap}>
              <Tile tile={drawn} style={style} size={tileSize} selected={selected === drawn} dim={myTurn && !canDiscard(moves, drawn)} onPress={() => tapTile(drawn)} />
            </View>
          )}
        </View>
      </View>

      </View>
      {chat && (
        <View style={styles.chat}>
          <ScrollView contentContainerStyle={styles.chatLines}>
            {world.quickLines.map((line, i) => (
              <Pressable
                key={i}
                style={styles.chatLine}
                onPress={() => {
                  send({ t: 'say', line: i });
                  setChat(false);
                }}
              >
                <Text style={styles.chatText}>{pick(line, lang)}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <View style={styles.emojiRow}>
            {EMOJI.map((e, i) => (
              <Pressable
                key={e}
                onPress={() => {
                  send({ t: 'react', emoji: i });
                  setChat(false);
                }}
              >
                <Text style={styles.emoji}>{e}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {panel === 'voice' && <VoiceMenu figure={figure(me)} seat={me} health={sound ? health : 'ok'} onClose={() => setPanel(null)} />}
      {panel === 'scores' && <Scoreboard table={table} view={view} world={world} nameOf={nameOf} onClose={() => setPanel(null)} />}
      {screen.w > 0 &&
        flights.map((f) => <EmojiFlight key={f.n} char={EMOJI[f.emoji] ?? '👍'} index={f.emoji} {...flightFrom(f.seat)} />)}
      {burst > 0 && <WinBurst key={burst} emoji={theme.winBurst} onDone={() => setBurst(0)} />}
      {table.status === 'paused' && (
        <View style={styles.pausedCover}>
          <View style={styles.pausedCard}>
            <Text style={styles.pausedTitle}>⏸ {tr('Paused')}</Text>
            <Text style={styles.pausedText}>
              {table.pausedBy !== undefined
                ? lang === 'zh'
                  ? `${table.pausedBy === me ? '你' : nameOf(table.pausedBy)}暂停了游戏。`
                  : `${table.pausedBy === me ? 'You' : nameOf(table.pausedBy)} paused the game. `
                : ''}
              {tr('You can leave and come back to this table any time.')}
            </Text>
            <Button title={tr('Resume')} onPress={() => send({ t: 'resume' })} />
            <Button kind="ghost" title={tr('Home')} onPress={() => router.replace('/')} />
          </View>
        </View>
      )}
      {showResult && table.status !== 'paused' && view.lastResult && <Result table={table} view={view} me={me} world={world} decor={theme.resultDecor} nameOf={nameOf} onNext={() => act({ t: 'nextHand' })} />}
    </View>
  );
}

/** Drops a hand tile into place, staggered by its position, when a new hand is dealt. */
function Dealt({ on, index, children }: { on: number; index: number; children: React.ReactNode }) {
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!on || Date.now() - on > 1500) return;
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration: 260, delay: Math.floor(index / 4) * 180 + (index % 4) * 30, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [on]);
  return <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-60, 0] }) }] }}>{children}</Animated.View>;
}

/** Lifts a flower tile up and away. */
function Rise({ children }: { children: React.ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 800, useNativeDriver: Platform.OS !== 'web' }).start();
  }, []);
  return <Animated.View style={{ opacity: v.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }), transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -50] }) }, { scale: v.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 1.3, 1] }) }] }}>{children}</Animated.View>;
}

/** The theme's emoji falling over the table for a moment after a win. */
function WinBurst({ emoji, onDone }: { emoji: string[]; onDone: () => void }) {
  const fall = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.timing(fall, { toValue: 1, duration: 2200, useNativeDriver: Platform.OS !== 'web' });
    a.start(() => onDone());
    return () => a.stop();
  }, []);
  const pieces = Array.from({ length: 18 }, (_, i) => ({ e: emoji[i % emoji.length]!, left: `${(i * 37) % 100}%` as const, delay: (i % 6) * 40 }));
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p, i) => (
        <Animated.Text
          key={i}
          style={[styles.burst, { left: p.left, opacity: fall.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }), transform: [{ translateY: fall.interpolate({ inputRange: [0, 1], outputRange: [-40 - p.delay, 700] }) }] }]}
        >
          {p.e}
        </Animated.Text>
      ))}
    </View>
  );
}

function Opponent(p: {
  pos: object; side: 'top' | 'left' | 'right'; edge: string; seat: Seat; name: string; emoji: string; hero?: HeroId | undefined; theme: ThemeId; hat: string; fig: number;
  world: World; view: SeatView; active: boolean; bubble?: Bubble | undefined; connected: boolean;
}) {
  const h = p.view.hand!;
  return (
    <View style={[styles.opp, p.side === 'top' && styles.oppTop, p.pos]} pointerEvents="box-none">
      <Bouncy emoji={p.emoji} hero={p.hero} theme={p.theme} seat={p.seat} hat={p.hat} size={p.fig} active={p.active} still={!p.connected} />
      <View style={[styles.oppInfo, p.side === 'right' && styles.oppInfoRight]}>
      <Text style={[styles.oppName, p.active && styles.oppNameActive]} numberOfLines={1}>
        {p.name}
        {p.connected ? '' : ' 💤'}
      </Text>
      <Text style={styles.oppMeta} numberOfLines={1}>
        {WIND_ZH[seatWind(p.seat, p.view.dealer)]}
        {p.view.dealer === p.seat ? '庄' : ''}
        {h.ready[p.seat] ? ' 敲' : ''} · 🀫{h.handCounts[p.seat]}
      </Text>
      <Text style={styles.oppMeta} numberOfLines={1}>
        {chipText(chipBalance(p.view.scores[p.seat]!, p.view.config.startingChips))}
      </Text>
      <Melds melds={h.melds[p.seat]!} flowers={h.flowers[p.seat]!} world={p.world} size={9} />
      </View>
      {p.bubble && (
        <View style={[styles.bubble, p.side === 'right' && styles.bubbleRight]}>
          <SpeechBubble
            key={p.bubble.at}
            text={p.bubble.text}
            kind={p.bubble?.kind ?? 'chat'}
            side={p.side}
            edge={p.edge}
          />
        </View>
      )}
    </View>
  );
}

function Melds({ melds, flowers, world, size }: { melds: NonNullable<SeatView['hand']>['melds'][number]; flowers: TileId[]; world: World; size: number }) {
  return (
    <View style={styles.melds}>
      {melds.map((m, i) => (
        <View key={i} style={styles.meld}>
          {m.tiles.map((t, j) => (
            <Tile key={j} tile={t} style={world.tiles} size={size} />
          ))}
        </View>
      ))}
      {flowers.length > 0 && (
        <View style={styles.meld}>
          {flowers.map((t) => (
            <Tile key={t} tile={t} style={world.tiles} size={size} />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { flex: 1 },
  wideBody: { flex: 1, flexDirection: 'row' },
  wideRound: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', flex: 1, paddingTop: 8 },
  pausedCover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: 24, zIndex: 50 },
  pausedCard: { backgroundColor: colors.feltDark, borderRadius: 16, borderWidth: 2, borderColor: colors.gold, padding: 20, gap: 12, alignItems: 'stretch', maxWidth: 340, width: '100%' },
  pausedTitle: { color: colors.white, fontSize: 24, fontWeight: '700', textAlign: 'center' },
  pausedText: { color: colors.muted, fontSize: 15, textAlign: 'center', lineHeight: 21 },
  langChip: { color: colors.ink, backgroundColor: colors.paper, borderRadius: 10, paddingHorizontal: 7, paddingVertical: 1, fontWeight: '800', fontSize: 13, overflow: 'hidden' },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, backgroundColor: 'rgba(0,0,0,0.2)' },
  decor: { textAlign: 'center', fontSize: 16, letterSpacing: 2, paddingVertical: 2 },
  burst: { position: 'absolute', top: 0, fontSize: 30 },
  topButtons: { flexDirection: 'row', gap: 6, marginLeft: 'auto', alignItems: 'center' },
  ctrl: { backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 16, minWidth: 34, height: 32, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  ctrlText: { color: colors.white, fontSize: 17 },
  warnBadge: { position: 'absolute', top: -7, right: -7, fontSize: 13 },
  dealBanner: { alignSelf: 'center', color: colors.glow, fontWeight: '800', fontSize: 15 },
  flowerOut: { position: 'absolute', right: 16, top: -40, alignItems: 'center' },
  flowerText: { color: colors.glow, fontWeight: '800' },
  topText: { color: colors.white, fontWeight: '700', fontSize: 16 },
  tableArea: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 4 },
  zone: { position: 'absolute', flexDirection: 'row', flexWrap: 'wrap', gap: 1, alignContent: 'flex-start', overflow: 'hidden' },
  zoneColumn: { flexDirection: 'column', flexWrap: 'wrap', alignContent: 'center', justifyContent: 'flex-start' },
  middle: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  latest: { position: 'absolute', left: 0, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-end' },
  latestSeat: { alignItems: 'center', gap: 2, minWidth: 60 },
  latestName: { color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: '700', maxWidth: 80 },
  latestNameTurn: { color: colors.glow },
  wall: { color: 'rgba(255,255,255,0.75)', fontWeight: '800', fontSize: 13 },
  opp: { position: 'absolute', gap: 1, zIndex: 5 },
  oppTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, justifyContent: 'center' },
  oppInfo: { gap: 1, flexShrink: 1 },
  oppInfoRight: { alignItems: 'flex-end' },
  oppName: { color: colors.white, fontWeight: '800', fontSize: 12, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 3 },
  oppNameActive: { color: colors.glow },
  bubbleRight: { alignSelf: 'flex-end' },
  meRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  oppMeta: { color: colors.muted, fontSize: 10 },
  bubble: { zIndex: 40, marginTop: 4 },
  window: { alignItems: 'center', gap: 4, maxWidth: '100%', backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: radius, padding: 6 },
  windowText: { color: colors.glow, fontWeight: '800', fontSize: 12 },
  mine: { padding: 6, gap: 6, backgroundColor: 'rgba(0,0,0,0.18)' },
  myBubble: { alignSelf: 'center', marginBottom: 4, zIndex: 40 },
  myInfo: { gap: 4 },
  myName: { color: colors.white, fontWeight: '800', flexShrink: 1 },
  waiting: { color: colors.glow, fontWeight: '700' },
  melds: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  meld: { flexDirection: 'row', gap: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  hint: { color: colors.muted, fontSize: 13 },
  blocked: { color: '#ffd166', fontSize: 13, fontWeight: '700', textAlign: 'center' },
  turnLine: { color: colors.white, textAlign: 'center', fontSize: 14, fontWeight: '700', paddingVertical: 2, backgroundColor: 'rgba(0,0,0,0.12)' },
  turnLineMine: { color: '#ffd166' },
  hand: { flexDirection: 'row', flexWrap: 'nowrap', justifyContent: 'center', alignItems: 'flex-end', gap: 1, paddingTop: 12 },
  drawnGap: { marginLeft: 6 },
  chat: { position: 'absolute', right: 8, top: 44, width: 280, maxHeight: '70%', backgroundColor: '#1d1d1d', borderRadius: radius, padding: 8, gap: 8 },
  chatLines: { gap: 4 },
  chatLine: { backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 8, padding: 8 },
  chatText: { color: colors.white, fontWeight: '600' },
  emojiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  emoji: { fontSize: 24 },
});
