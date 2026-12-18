/** The play screen: opponents, discards, your melds and hand, and the claim buttons. */
import { kindOf, type Seat, type SeatView, type TileId } from '@shanghai/engine';
import type { PublicEvent, TableView } from '@shanghai/protocol';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { kindFace } from '../lib/faces';
import { canDiscard, hasClaim, movesFrom, reactionFor, relative, seatWind, sortForDisplay, WIND_ZH, type Outgoing } from '../lib/moves';
import { usePrefs, useT } from '../lib/prefs';
import { say } from '../lib/speech';
import { resolveTheme } from '../lib/themes';
import { EMOJI, figureOf, fill, pick, worldOf, type CallName, type Line, type World } from '../lib/worlds';
import { colors, radius } from '../theme';
import { Button } from './Button';
import { Result } from './Result';
import { Scoreboard } from './Scoreboard';
import { VoiceMenu } from './VoiceMenu';
import { Tile } from './Tile';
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
type Bubble = { text: string; at: number };

export function Game({ table, me, last, send, rejected, said, reacted }: Props) {
  const tr = useT();
  const lang = usePrefs((p) => p.lang);
  const sound = usePrefs((p) => p.sound);
  const { width } = useWindowDimensions();
  const world = worldOf(table.look.world);
  const theme = resolveTheme(table.look.theme);
  const [burst, setBurst] = useState<number>(0);
  const view = table.game;
  const [selected, setSelected] = useState<TileId | null>(null);
  const [busy, setBusy] = useState(false);
  const [bubbles, setBubbles] = useState<Record<number, Bubble>>({});
  const [flying, setFlying] = useState<{ seat: Seat; emoji: string; n: number } | null>(null);
  const [chat, setChat] = useState(false);
  const [panel, setPanel] = useState<'scores' | 'voice' | null>(null);
  const [dealt, setDealt] = useState<number>(0);
  const [banner, setBanner] = useState(false);
  const [flowerOut, setFlowerOut] = useState<{ tile: TileId; n: number } | null>(null);
  const [claimLeft, setClaimLeft] = useState(0);
  const prevView = useRef<SeatView | undefined>(undefined);
  const reacted_ = useRef(new Set<string>());

  const figure = (s: Seat) => {
    const info = table.seats[s];
    return figureOf(world, info?.figure ?? null, info?.bot);
  };
  const nameOf = (s: Seat) => table.seats[s]?.name || pick(figure(s).name, lang);
  const bubble = (s: Seat, line: Line, speak = true) => {
    setBubbles((b) => ({ ...b, [s]: { text: pick(line, lang), at: Date.now() } }));
    if (speak) say(line, figure(s), lang);
  };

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
      bubble(s, own ?? world.calls[call]);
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
  useEffect(() => {
    if (reacted) setFlying({ seat: reacted.seat, emoji: EMOJI[reacted.emoji] ?? '👍', n: reacted.n });
  }, [reacted?.n]);
  useEffect(() => {
    if (!flying) return;
    const id = setTimeout(() => setFlying(null), 1600);
    return () => clearTimeout(id);
  }, [flying?.n]);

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

  const moves = useMemo(() => movesFrom(view?.me.legal ?? []), [view]);
  const myTurn = !!view?.hand && view.hand.phase === 'turn' && view.hand.turn === me && moves.discards.size > 0;
  const turnKey = `${view?.handNo}:${view?.hand?.turn}:${view?.hand?.discards.flat().length}:${view?.hand?.melds.flat().length}`;

  // Nudges: 30, 60 and 90 seconds into your turn, another figure teases you (SPEC "Table feel").
  useEffect(() => {
    if (!myTurn) return;
    // Three different nudges, each from a different seat.
    const lines = [...world.nudges, ...theme.nudges].sort(() => Math.random() - 0.5).slice(0, 3);
    const ids = lines.map((line, i) =>
      setTimeout(() => {
        const s = ((me + 1 + (i % 3)) % 4) as Seat;
        bubble(s, fill(line, { name: nameOf(me), speaker: nameOf(s) }));
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      }, NUDGE_MS * (i + 1)),
    );
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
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
  const shown = sortForDisplay(drawn !== null ? hand.filter((t) => t !== drawn) : hand);
  const waiting = new Set(view.me.waitingOn);
  const seatAt = (rel: number) => ((me + rel) % 4) as Seat;
  const showResult = view.phase === 'handOver' || view.phase === 'over';
  const tileSize = Math.max(20, Math.min(40, Math.floor((width - 16) / 15) - 2));

  return (
    <View style={[styles.screen, { backgroundColor: world.table }]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.replace('/')} hitSlop={8}>
          <Text style={styles.topText}>⌂</Text>
        </Pressable>
        <Text style={styles.topText}>
          {tr('Hand')} {view.handNo} · {WIND_ZH[h.prevailing]}风 · {tr('Wall')} {h.wallLeft}
        </Text>
        <View style={styles.topButtons}>
          <Pressable onPress={() => setPanel((p) => (p === 'scores' ? null : 'scores'))} hitSlop={8} accessibilityLabel="Scores">
            <Text style={styles.topText}>📊</Text>
          </Pressable>
          <Pressable onPress={() => setPanel((p) => (p === 'voice' ? null : 'voice'))} hitSlop={8} accessibilityLabel="Voice">
            <Text style={styles.topText}>{sound ? '🔊' : '🔇'}</Text>
          </Pressable>
          <Pressable onPress={() => setChat((c) => !c)} hitSlop={8} accessibilityLabel="Chat">
            <Text style={styles.topText}>💬</Text>
          </Pressable>
        </View>
      </View>
      {!!theme.decor && <Text style={styles.decor}>{theme.decor}</Text>}

      <View style={styles.opponents}>
        {[3, 2, 1].map((rel) => {
          const s = seatAt(rel);
          return (
            <Opponent
              key={s}
              seat={s}
              name={nameOf(s)}
              emoji={figure(s).emoji + theme.hat}
              world={world}
              view={view}
              active={h.turn === s && h.phase === 'turn'}
              bubble={bubbles[s]?.text}
              edge={theme.bubbleEdge}
              flying={flying?.seat === s ? flying.emoji : undefined}
              connected={table.seats[s]?.connected || !!table.seats[s]?.bot}
            />
          );
        })}
      </View>

      <ScrollView style={styles.center} contentContainerStyle={styles.centerInner}>
        {[2, 3, 1, 0].map((rel) => {
          const s = seatAt(rel);
          return (
            <View key={s} style={styles.discardRow}>
              <Text style={styles.discardLabel}>{rel === 0 ? (lang === 'zh' ? '我' : 'Me') : figure(s).emoji}</Text>
              <View style={styles.discards}>
                {h.discards[s]!.map((t) => (
                  <Tile key={t} tile={t} style={style} size={20} highlight={h.lastDiscard?.tile === t && h.lastDiscard.seat === s} />
                ))}
              </View>
            </View>
          );
        })}
        {h.claimWindow && (
          <View style={styles.window}>
            <Tile tile={h.claimWindow.tile} style={style} size={38} highlight />
            <Text style={styles.windowText}>
              {nameOf(h.claimWindow.seat)}
              {hasClaim(moves) ? ` · ${(claimLeft / 1000).toFixed(1)}s` : ''}
            </Text>
          </View>
        )}
      </ScrollView>

      <View style={styles.mine}>
        {(bubbles[me] || flying?.seat === me) && (
          <Text style={[styles.myBubble, !!theme.bubbleEdge && { borderWidth: 2, borderColor: theme.bubbleEdge }]}>
            {flying?.seat === me ? flying.emoji + ' ' : ''}
            {bubbles[me]?.text ?? ''}
          </Text>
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
          <Text style={styles.myName}>
            {figure(me).emoji}
            {theme.hat} {nameOf(me)} · {WIND_ZH[seatWind(me, view.dealer)]} · {chipText(chipBalance(view.scores[me]!, view.config.startingChips))}
            {h.ready[me] ? ' · 敲' : ''}
          </Text>
          <Melds melds={h.melds[me]!} flowers={h.flowers[me]!} world={world} size={22} />
        </View>
        {waiting.size > 0 && (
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
          {moves.claimPung && <Button small kind="secondary" title="碰" onPress={() => act({ t: 'claim', claim: { type: 'pung' } })} />}
          {moves.chows.map(([a, b]) => (
            <Button
              key={`${a}-${b}`}
              small
              kind="secondary"
              title={`吃 ${[kindOf(a), kindOf(b), ...(h.claimWindow ? [kindOf(h.claimWindow.tile)] : [])].sort((x, y) => x - y).map((k) => kindFace(k).main).join('')}${kindFace(kindOf(a)).sub}`}
              onPress={() => act({ t: 'claim', claim: { type: 'chow', tiles: [a, b] } })}
            />
          ))}
          {moves.pass && hasClaim(moves) && <Button small kind="ghost" title={tr('Pass')} onPress={() => act({ t: 'pass' })} />}
          {myTurn && selected !== null && moves.readyDiscards.has(kindOf(selected)) && (
            <Button small title={lang === 'zh' ? '敲 + 打出' : 'Knock 敲 + discard'} onPress={() => act({ t: 'discard', tile: selected, ready: true })} />
          )}
          {myTurn && !hasClaim(moves) && !moves.selfWin && moves.kongs.length === 0 && (
            <Text style={styles.hint}>{selected === null ? tr('Tap a tile, then tap it again to discard.') : ''}</Text>
          )}
        </View>

        <View style={styles.hand}>
          {shown.map((t, i) => (
            <Dealt key={t} on={dealt} index={i}>
              <Tile tile={t} style={style} size={tileSize} selected={selected === t} dim={myTurn && !canDiscard(moves, t)} onPress={() => tapTile(t)} />
            </Dealt>
          ))}
          {drawn !== null && (
            <View style={styles.drawnGap}>
              <Tile tile={drawn} style={style} size={tileSize} selected={selected === drawn} dim={myTurn && !canDiscard(moves, drawn)} onPress={() => tapTile(drawn)} />
            </View>
          )}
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

      {panel === 'voice' && <VoiceMenu sample={figure(me).winLine ?? world.calls.win} figure={figure(me)} onClose={() => setPanel(null)} />}
      {panel === 'scores' && <Scoreboard table={table} view={view} world={world} nameOf={nameOf} onClose={() => setPanel(null)} />}
      {burst > 0 && <WinBurst key={burst} emoji={theme.winBurst} onDone={() => setBurst(0)} />}
      {showResult && view.lastResult && <Result table={table} view={view} me={me} world={world} decor={theme.resultDecor} nameOf={nameOf} onNext={() => act({ t: 'nextHand' })} />}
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

function Opponent(p: { edge: string | null; seat: Seat; name: string; emoji: string; world: World; view: SeatView; active: boolean; bubble?: string; flying?: string; connected: boolean }) {
  const h = p.view.hand!;
  return (
    <View style={[styles.opp, p.active && styles.oppActive]}>
      <Text style={styles.oppName} numberOfLines={1}>
        {p.emoji} {p.name}
        {p.connected ? '' : ' 💤'}
      </Text>
      <Text style={styles.oppMeta}>
        {WIND_ZH[seatWind(p.seat, p.view.dealer)]}
        {p.view.dealer === p.seat ? ' 庄' : ''} · {chipText(chipBalance(p.view.scores[p.seat]!, p.view.config.startingChips))} · 🀫{h.handCounts[p.seat]}
        {h.ready[p.seat] ? ' · 敲' : ''}
      </Text>
      <Melds melds={h.melds[p.seat]!} flowers={h.flowers[p.seat]!} world={p.world} size={14} />
      {(p.bubble || p.flying) && (
        <Text style={[styles.bubble, !!p.edge && { borderWidth: 2, borderColor: p.edge }]} numberOfLines={3}>
          {p.flying ? `${p.flying} ` : ''}
          {p.bubble ?? ''}
        </Text>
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
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, backgroundColor: 'rgba(0,0,0,0.2)' },
  decor: { textAlign: 'center', fontSize: 16, letterSpacing: 2, paddingVertical: 2 },
  burst: { position: 'absolute', top: 0, fontSize: 30 },
  topButtons: { flexDirection: 'row', gap: 14 },
  dealBanner: { alignSelf: 'center', color: colors.glow, fontWeight: '800', fontSize: 15 },
  flowerOut: { position: 'absolute', right: 16, top: -40, alignItems: 'center' },
  flowerText: { color: colors.glow, fontWeight: '800' },
  topText: { color: colors.white, fontWeight: '700', fontSize: 16 },
  opponents: { flexDirection: 'row', gap: 6, padding: 6 },
  opp: { flex: 1, backgroundColor: 'rgba(0,0,0,0.22)', borderRadius: radius, padding: 6, gap: 3, minHeight: 74 },
  oppActive: { borderWidth: 2, borderColor: colors.glow },
  oppName: { color: colors.white, fontWeight: '800', fontSize: 13 },
  oppMeta: { color: colors.muted, fontSize: 12 },
  bubble: { backgroundColor: colors.paper, color: colors.ink, borderRadius: 8, padding: 4, fontSize: 12, fontWeight: '600' },
  center: { flex: 1 },
  centerInner: { padding: 6, gap: 4 },
  discardRow: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  discardLabel: { width: 26, color: colors.white, fontSize: 16, textAlign: 'center' },
  discards: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  window: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'center', backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: radius, padding: 8, marginTop: 6 },
  windowText: { color: colors.glow, fontWeight: '800', fontSize: 15 },
  mine: { padding: 6, gap: 6, backgroundColor: 'rgba(0,0,0,0.18)' },
  myBubble: { alignSelf: 'center', backgroundColor: colors.paper, color: colors.ink, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, fontWeight: '700' },
  myInfo: { gap: 4 },
  myName: { color: colors.white, fontWeight: '800' },
  waiting: { color: colors.glow, fontWeight: '700' },
  melds: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  meld: { flexDirection: 'row', gap: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  hint: { color: colors.muted, fontSize: 13 },
  hand: { flexDirection: 'row', flexWrap: 'nowrap', justifyContent: 'center', alignItems: 'flex-end', gap: 1, paddingTop: 12 },
  drawnGap: { marginLeft: 6 },
  chat: { position: 'absolute', right: 8, top: 44, width: 280, maxHeight: '70%', backgroundColor: '#1d1d1d', borderRadius: radius, padding: 8, gap: 8 },
  chatLines: { gap: 4 },
  chatLine: { backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 8, padding: 8 },
  chatText: { color: colors.white, fontWeight: '600' },
  emojiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  emoji: { fontSize: 24 },
});
