/** A table's finished hands: totals, then each hand with who won, how, the winning hand and the score changes. */
import { leaders, type FinishedHand, type Seat } from '@shanghai/engine';
import type { TableHistory } from '@shanghai/protocol';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../src/components/Button';
import { Tile } from '../../src/components/Tile';
import { fetchHistory } from '../../src/lib/api';
import { chipBalance, chipText } from '../../src/lib/chips';
import { handTitle, newestFirst, outcomeLines, signed } from '../../src/lib/history';
import { PATTERN_ZH, sortForDisplay } from '../../src/lib/moves';
import { usePrefs, useT } from '../../src/lib/prefs';
import { deviceToken } from '../../src/lib/storage';
import { figureOf, pick, worldOf, type World } from '../../src/lib/worlds';
import { colors, radius } from '../../src/theme';

export default function History() {
  const tr = useT();
  const lang = usePrefs((p) => p.lang);
  const { code } = useLocalSearchParams<{ code: string }>();
  const [data, setData] = useState<TableHistory | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const h = await fetchHistory(String(code).toUpperCase(), await deviceToken());
        if (!live) return;
        if (h) setData(h);
        else setError(tr('No history for this table on this phone.'));
      } catch (e) {
        if (live) setError((e as Error).message);
      }
    })();
    return () => { live = false; };
  }, [code]);

  const world = worldOf(data?.look.world);
  const nameOf = (s: Seat) => {
    const seat = data?.seats[s];
    return seat?.name ?? pick(figureOf(world, seat?.figure ?? null, seat?.bot).name, lang);
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.inner}>
        <View style={styles.top}>
          <Button kind="secondary" title={tr('Back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          <Text style={styles.title}>
            📜 {tr('History')} {String(code).toUpperCase().slice(0, 3)} {String(code).toUpperCase().slice(3)}
          </Text>
        </View>
        {error && <Text style={styles.muted}>{error}</Text>}
        {!data && !error && <Text style={styles.muted}>{tr('Loading…')}</Text>}
        {data && (
          <>
            <View style={styles.panel}>
              {data.seats.map((s) => {
                const n = chipBalance(data.scores[s.seat]!, data.rules.startingChips);
                const top = data.status === 'over' && data.hands.length > 0 && leaders(data.scores).includes(s.seat);
                return (
                  <Text key={s.seat} style={[styles.line, n < 0 && styles.neg]}>
                    {top ? '🏆 ' : ''}
                    {figureOf(world, s.figure, s.bot).emoji} {nameOf(s.seat)}{s.seat === data.you ? ` (${tr('you')})` : ''}: {chipText(n)}
                  </Text>
                );
              })}
            </View>
            {data.hands.length === 0 && <Text style={styles.muted}>{tr('No hands finished yet.')}</Text>}
            {newestFirst(data).map((h) => (
              <HandCard key={h.handNo} hand={h} world={world} nameOf={nameOf} />
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function HandCard({ hand, world, nameOf }: { hand: FinishedHand; world: World; nameOf: (s: Seat) => string }) {
  const tr = useT();
  const lang = usePrefs((p) => p.lang);
  const [all, setAll] = useState(false);
  const winners = hand.wins.map((w) => w.seat);
  const shown = all ? ([0, 1, 2, 3] as Seat[]) : winners;
  return (
    <View style={styles.panel}>
      <Text style={styles.heading}>{handTitle(hand, lang, nameOf)}</Text>
      {outcomeLines(hand, lang, nameOf).map((l, i) => (
        <Text key={i} style={styles.win}>{l}</Text>
      ))}
      {hand.wins.map((w) => (
        <Text key={w.seat} style={styles.muted}>
          {w.breakdown.patterns.map((p) => PATTERN_ZH[p]).join(' · ') || (lang === 'zh' ? '平胡' : 'Plain hand')}
          {w.breakdown.lezi ? ` · 勒子 x${w.breakdown.lezi}` : ` · ${w.breakdown.flowers} 花 x${w.breakdown.multiplier}`}
          {` · ${lang === 'zh' ? '每家付' : 'each payer'} ${w.breakdown.perPayer}`}
        </Text>
      ))}
      {shown.map((s) => (
        <View key={s} style={styles.seatHand}>
          <Text style={styles.line}>{nameOf(s)}</Text>
          <View style={styles.tiles}>
            {sortForDisplay(hand.hands[s] ?? []).map((t) => (
              <Tile key={t} tile={t} style={world.tiles} size={20} highlight={hand.wins.some((w) => w.seat === s && w.tile === t)} />
            ))}
            {hand.melds[s]?.map((m, i) => (
              <View key={i} style={styles.meld}>
                {m.tiles.map((t) => <Tile key={t} tile={t} style={world.tiles} size={16} />)}
              </View>
            ))}
          </View>
          {!!hand.flowers[s]?.length && <Text style={styles.muted}>🌸 {hand.flowers[s]!.length}</Text>}
        </View>
      ))}
      <Pressable onPress={() => setAll(!all)} accessibilityRole="button">
        <Text style={styles.link}>{all ? tr('Show winners only') : tr('Show every hand')}</Text>
      </Pressable>
      <Text style={styles.line}>
        {([0, 1, 2, 3] as Seat[]).map((s) => `${nameOf(s)} ${signed(hand.deltas[s]!)}`).join(' · ')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.feltDark },
  inner: { padding: 16, gap: 12, maxWidth: 560, width: '100%', alignSelf: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { color: colors.gold, fontSize: 22, fontWeight: '900', flexShrink: 1 },
  panel: { backgroundColor: 'rgba(0,0,0,0.25)', borderRadius: radius, padding: 12, gap: 6 },
  heading: { color: colors.white, fontSize: 16, fontWeight: '800' },
  win: { color: colors.gold, fontSize: 15, fontWeight: '700' },
  line: { color: colors.white, fontSize: 14 },
  muted: { color: colors.muted, fontSize: 14 },
  neg: { color: '#ff8a80' },
  link: { color: colors.glow, fontSize: 14, textDecorationLine: 'underline' },
  seatHand: { gap: 2 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 2, alignItems: 'flex-end' },
  meld: { flexDirection: 'row', gap: 1, marginLeft: 6 },
});
