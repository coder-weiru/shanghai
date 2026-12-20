/** The end of a hand: the winning hand, each source of flowers, the pattern, and who pays whom. */
import { leaders, type Seat, type SeatView } from '@shanghai/engine';
import type { TableView } from '@shanghai/protocol';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PATTERN_ZH, sortForDisplay } from '../lib/moves';
import { usePrefs, useT } from '../lib/prefs';
import { figureOf, type World } from '../lib/worlds';
import { colors, radius } from '../theme';
import { Button } from './Button';
import { Tile } from './Tile';
import { chipBalance, chipText } from '../lib/chips';

type Props = { table: TableView; view: SeatView; me: Seat; world: World; decor: string; nameOf: (s: Seat) => string; onNext: () => void };

const HOW = { self: '自摸 self-drawn', discard: '放炮 off a discard', robbed: '抢杠 robbed a kong' } as const;

export function Result({ table, view, world, decor, nameOf, onNext }: Props) {
  const tr = useT();
  const lang = usePrefs((p) => p.lang);
  const res = view.lastResult!;
  const over = view.phase === 'over';
  return (
    <View style={styles.overlay}>
      <ScrollView style={styles.card} contentContainerStyle={styles.inner}>
        {!!decor && <Text style={styles.decor}>{decor}</Text>}
        {res.exhausted && <Text style={styles.title}>{tr('Drawn hand')} 荒庄</Text>}
        {res.wins.map((w) => (
          <View key={w.seat} style={styles.win}>
            <Text style={styles.title}>
              {figureOf(world, table.seats[w.seat]?.figure ?? null, table.seats[w.seat]?.bot).emoji} {nameOf(w.seat)} 胡!
            </Text>
            <Text style={styles.line}>
              {lang === 'zh' ? HOW[w.how].split(' ')[0] : HOW[w.how]}
              {w.from !== null ? ` · ${nameOf(w.from)}` : ''}
            </Text>
            <View style={styles.tiles}>
              {sortForDisplay(view.revealed?.[w.seat] ?? []).map((t) => (
                <Tile key={t} tile={t} style={world.tiles} size={24} highlight={t === w.tile} />
              ))}
            </View>
            <View style={styles.tiles}>
              {view.hand?.melds[w.seat]?.map((m, i) => (
                <View key={i} style={styles.meld}>
                  {m.tiles.map((t, j) => (
                    <Tile key={j} tile={t} style={world.tiles} size={20} />
                  ))}
                </View>
              ))}
            </View>
            {w.breakdown.items.map((it, i) => (
              <Text key={i} style={styles.item}>
                {it.source}: {it.flowers} 花
              </Text>
            ))}
            <Text style={styles.item}>
              {w.breakdown.patterns.map((p) => PATTERN_ZH[p]).join(' · ') || (lang === 'zh' ? '平胡' : 'Plain hand')}
              {w.breakdown.lezi ? ` · 勒子 x${w.breakdown.lezi}` : ` · ${w.breakdown.flowers} 花 x${w.breakdown.multiplier}`}
            </Text>
            <Text style={styles.total}>
              {lang === 'zh' ? '每家付' : 'Each payer owes'} {w.breakdown.perPayer}
            </Text>
            {w.transfers.some((t) => t.reason === 'liable') && (
              <Text style={styles.item}>
                {lang === 'zh'
                  ? `三口包：${nameOf(w.transfers.find((t) => t.reason === 'liable')!.from)} 喂了 ${nameOf(w.seat)} 三次牌，替其他人付钱。`
                  : `Three mouths (包): ${nameOf(w.transfers.find((t) => t.reason === 'liable')!.from)} fed ${nameOf(w.seat)} three times, so pays for the others.`}
              </Text>
            )}
            {w.transfers.map((t, i) => (
              <Text key={i} style={styles.item}>
                {nameOf(t.from)} {tr('pays')} {nameOf(t.to)} {t.amount}
                {t.reason === 'liable' ? ' (包)' : ''}
              </Text>
            ))}
          </View>
        ))}
        <Text style={styles.heading}>{over ? tr('Game over') : tr('Scores')}</Text>
        {over && <Text style={styles.title}>🏆 {leaders(view.scores).map(nameOf).join(' · ')}</Text>}
        {table.seats.map((s) => {
          const n = chipBalance(view.scores[s.seat]!, view.config.startingChips);
          return (
            <Text key={s.seat} style={[styles.line, n < 0 && styles.neg]}>
              {over && leaders(view.scores).includes(s.seat) ? '🏆 ' : ''}
              {figureOf(world, s.figure, s.bot).emoji} {nameOf(s.seat)}: {chipText(n)}
            </Text>
          );
        })}
        <Text style={styles.item}>{tr('Play chips only: no real value.')}</Text>
        {!over && <Button title={tr('Next hand')} onPress={onNext} />}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  card: { flexGrow: 0, width: '100%', maxWidth: 480, maxHeight: '92%', backgroundColor: '#1d1d1d', borderRadius: radius },
  inner: { padding: 16, gap: 8 },
  win: { gap: 6, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.15)' },
  decor: { textAlign: 'center', fontSize: 26, letterSpacing: 6 },
  title: { color: colors.gold, fontSize: 22, fontWeight: '900' },
  heading: { color: colors.white, fontSize: 17, fontWeight: '800', marginTop: 6 },
  line: { color: colors.white, fontSize: 15 },
  item: { color: colors.muted, fontSize: 14 },
  neg: { color: '#ff8a80' },
  total: { color: colors.white, fontSize: 16, fontWeight: '800' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  meld: { flexDirection: 'row', gap: 1, marginRight: 6 },
});
