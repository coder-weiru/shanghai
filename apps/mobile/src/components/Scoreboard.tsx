/** Running totals, the current dealer and wind, and every finished hand (SPEC "Screens": Scoreboard). */
import type { Seat, SeatView } from '@shanghai/engine';
import type { TableView } from '@shanghai/protocol';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { WIND_ZH } from '../lib/moves';
import { usePrefs, useT } from '../lib/prefs';
import { figureOf, type World } from '../lib/worlds';
import { colors, radius } from '../theme';
import { chipBalance, chipText } from '../lib/chips';

type Props = { table: TableView; view: SeatView; world: World; nameOf: (s: Seat) => string; onClose: () => void };

export function Scoreboard({ table, view, world, nameOf, onClose }: Props) {
  const tr = useT();
  const lang = usePrefs((p) => p.lang);
  const seats = [0, 1, 2, 3] as Seat[];
  const emoji = (s: Seat) => figureOf(world, table.seats[s]?.figure ?? null, table.seats[s]?.bot).emoji;
  const prevailing = view.hand?.prevailing ?? 0;
  return (
    <Pressable style={styles.overlay} onPress={onClose}>
      <Pressable style={styles.card} onPress={() => {}}>
        <View style={styles.header}>
          <Text style={styles.title}>{tr('Scores')}</Text>
          <Pressable onPress={onClose} hitSlop={10}>
            <Text style={styles.close}>✕</Text>
          </Pressable>
        </View>
        <Text style={styles.meta}>
          {lang === 'zh' ? `第${view.handNo}局 · ${WIND_ZH[prevailing]}风圈 · 庄家 ${nameOf(view.dealer)}` : `Hand ${view.handNo} · ${WIND_ZH[prevailing]} wind round · dealer ${nameOf(view.dealer)}`}
        </Text>
        <View style={styles.row}>
          <Text style={[styles.cell, styles.first]} />
          {seats.map((s) => (
            <Text key={s} style={[styles.cell, styles.head]} numberOfLines={1}>
              {emoji(s)} {nameOf(s)}
            </Text>
          ))}
        </View>
        <View style={[styles.row, styles.totals]}>
          <Text style={[styles.cell, styles.first, styles.bold]}>{lang === 'zh' ? '筹码' : 'Chips'}</Text>
          {seats.map((s) => (
            <Text key={s} style={[styles.cell, styles.bold, chipBalance(view.scores[s]!, view.config.startingChips) < 0 && styles.neg]}>
              {chipText(chipBalance(view.scores[s]!, view.config.startingChips))}
            </Text>
          ))}
        </View>
        <ScrollView style={styles.list}>
          {[...view.history].reverse().map((h) => (
            <View key={h.handNo} style={styles.row}>
              <Text style={[styles.cell, styles.first]} numberOfLines={1}>
                #{h.handNo} {h.exhausted ? '荒' : h.winners.map(emoji).join('')}
              </Text>
              {seats.map((s) => (
                <Text key={s} style={[styles.cell, h.deltas[s]! < 0 && styles.neg, h.deltas[s]! > 0 && styles.pos]}>
                  {h.deltas[s]! > 0 ? `+${h.deltas[s]}` : h.deltas[s] || '·'}
                  {h.dealer === s ? ' 庄' : ''}
                </Text>
              ))}
            </View>
          ))}
          {view.history.length === 0 && <Text style={styles.meta}>{lang === 'zh' ? '还没有打完的局。' : 'No hands finished yet.'}</Text>}
        </ScrollView>
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 12 },
  card: { width: '100%', maxWidth: 520, maxHeight: '85%', backgroundColor: '#1d1d1d', borderRadius: radius, padding: 14, gap: 8 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: colors.gold, fontSize: 20, fontWeight: '900' },
  close: { color: colors.white, fontSize: 20 },
  meta: { color: colors.muted, fontSize: 13 },
  row: { flexDirection: 'row', paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.08)' },
  totals: { backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 6 },
  cell: { flex: 1, color: colors.white, fontSize: 13, textAlign: 'center' },
  first: { flex: 0.9, textAlign: 'left' },
  head: { fontWeight: '700', fontSize: 12 },
  bold: { fontWeight: '900', fontSize: 15 },
  neg: { color: '#ff8a80' },
  pos: { color: '#b9f6ca' },
  list: { flexGrow: 0 },
});
