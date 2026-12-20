import type { Seat } from '@shanghai/engine';
import { CHIP_CHOICES, FIGURE_SLOTS, type TableView } from '@shanghai/protocol';
import { useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { inviteLink } from '../lib/config';
import type { Outgoing } from '../lib/moves';
import { setPrefs, usePrefs, useT } from '../lib/prefs';
import { autoTheme, resolveTheme, THEME_LIST, THEMES } from '../lib/themes';
import { figureOf, pick, worldOf, WORLDS } from '../lib/worlds';
import { colors, radius } from '../theme';
import { Avatar } from './Avatar';
import { Bouncy } from './Bouncy';
import { Button } from './Button';
import { chipText } from '../lib/chips';

type Props = { table: TableView; me: Seat; isCreator: boolean; send: (m: Outgoing) => unknown };

const WIND = ['东 East', '南 South', '西 West', '北 North'];

export function Lobby({ table, me, isCreator, send }: Props) {
  const tr = useT();
  const lang = usePrefs((p) => p.lang);
  const world = worldOf(table.look.world);
  const taken = new Set(table.seats.filter((s) => s.name !== null && !s.bot && s.seat !== me).map((s) => s.figure));
  const full = table.seats.every((s) => s.name !== null);
  const hasBots = table.seats.some((s) => s.bot);
  const mine = table.seats[me];
  const r = table.rules;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const themeId = resolveTheme(table.look.theme).id;
  const themeLabel = table.look.theme === 'auto' ? `${tr('Auto')} (${THEMES[autoTheme(new Date())].emoji})` : `${THEMES[table.look.theme].emoji} ${pick(THEMES[table.look.theme].name, lang)}`;

  const share = () => {
    const url = inviteLink(table.code);
    void Share.share({ message: `Come play Shanghai mahjong with me! 来打麻将！ ${url}`, url });
  };

  return (
    <View style={styles.screen}>
    <ScrollView style={styles.scroll} contentContainerStyle={styles.wrap}>
      <View style={styles.codeRow}>
        <Text style={styles.code}>
          {tr('Table code')}: {table.code.slice(0, 3)} {table.code.slice(3)}
        </Text>
        <Pressable onPress={() => setPrefs({ lang: lang === 'zh' ? 'en' : 'zh' })} hitSlop={8} accessibilityLabel="Language" style={styles.lang}>
          <Text style={styles.langText}>{lang === 'zh' ? 'EN' : '中'}</Text>
        </Pressable>
      </View>
      <Button title={tr('Share invite link')} onPress={share} />

      {/* Table settings sit near the top, so the pinned Start bar never covers them (Wei Ru, Dec 19). */}
      <View style={styles.panel}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr('Table settings')}
          onPress={() => setSettingsOpen(!settingsOpen)}
          style={styles.settingsHead}
        >
          <Text style={styles.heading}>⚙️ {tr('Table settings')}</Text>
          <Text style={styles.chevron}>{settingsOpen ? '▲' : '▼'}</Text>
        </Pressable>
        <Text style={styles.note}>
          {world.emoji} {pick(world.name, lang)} · {themeLabel} · {r.preset === 'qiaoma' ? '敲麻' : '清混碰'} · {chipText(r.startingChips ?? 1000)}
        </Text>
        {settingsOpen && !isCreator && <Text style={styles.note}>{tr('Only the creator can change these.')}</Text>}
        {settingsOpen && (
        <>
        <View style={styles.worlds}>
          {WORLDS.filter((w) => w.available).map((w) => (
            <Pressable key={w.id} disabled={!isCreator || w.id === world.id} onPress={() => send({ t: 'config', world: w.id })} style={[styles.opt, styles.worldOpt, w.id === world.id && styles.optOn]}>
              <Text style={[styles.optText, w.id === world.id && styles.optTextOn]}>
                {w.emoji} {pick(w.name, lang)}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.worlds}>
          {(['auto', ...THEME_LIST.map((t) => t.id)] as const).map((id) => {
            const on = table.look.theme === id;
            const label = id === 'auto' ? `${tr('Auto')} (${THEMES[autoTheme(new Date())].emoji})` : `${THEMES[id].emoji} ${pick(THEMES[id].name, lang)}`;
            return (
              <Pressable key={id} disabled={!isCreator || on} onPress={() => send({ t: 'config', theme: id })} style={[styles.opt, styles.worldOpt, on && styles.optOn]}>
                <Text style={[styles.optText, on && styles.optTextOn]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Choice disabled={!isCreator} options={[['清混碰', r.preset === 'qinghunpeng', () => send({ t: 'config', preset: 'qinghunpeng' })], ['敲麻', r.preset === 'qiaoma', () => send({ t: 'config', preset: 'qiaoma' })]]} />
        <Choice disabled={!isCreator} options={[['勒子 x1', r.leziCap === 1, () => send({ t: 'config', leziCap: 1 })], ['勒子 x2', r.leziCap === 2, () => send({ t: 'config', leziCap: 2 })]]} />
        <Choice disabled={!isCreator} options={[['大包', r.liability === 'big', () => send({ t: 'config', liability: 'big' })], ['小包', r.liability === 'small', () => send({ t: 'config', liability: 'small' })]]} />
        <Choice disabled={!isCreator} options={[[tr('Play to the last tile'), r.reservedTiles === 0, () => send({ t: 'config', reservedTiles: 0 })], [tr('Keep 16 tiles back'), r.reservedTiles === 16, () => send({ t: 'config', reservedTiles: 16 })]]} />
        <Choice
          disabled={!isCreator}
          options={CHIP_CHOICES.map((n) => [chipText(n), (r.startingChips ?? 1000) === n, () => send({ t: 'config', startingChips: n })] as [string, boolean, () => void])}
        />
        <Choice disabled={!isCreator} options={[[tr('End when someone runs out'), (r.whenBroke ?? 'end') === 'end', () => send({ t: 'config', whenBroke: 'end' })], [tr('Play on when someone runs out'), r.whenBroke === 'play-on', () => send({ t: 'config', whenBroke: 'play-on' })]]} />
        <Choice disabled={!isCreator} options={[[`抢杠胡 ${lang === 'zh' ? '开' : 'on'}`, r.robKong, () => send({ t: 'config', robKong: true })], [`抢杠胡 ${lang === 'zh' ? '关' : 'off'}`, !r.robKong, () => send({ t: 'config', robKong: false })]]} />
        </>
        )}
      </View>

      <View style={styles.seats}>
        {table.seats.map((s) => {
          const fig = figureOf(world, s.figure, s.bot);
          const empty = s.name === null;
          return (
            <Pressable key={s.seat} style={[styles.seat, s.seat === me && styles.mySeat]} disabled={!empty} onPress={() => send({ t: 'sit', seat: s.seat })}>
              <Text style={styles.wind}>{WIND[s.seat]}</Text>
              {empty ? <Text style={styles.figure}>🪑</Text> : <Bouncy emoji={fig.emoji} hero={fig.hero} theme={themeId} seat={s.seat} size={40} still={!s.bot && !s.connected} />}
              <Text style={styles.name} numberOfLines={1}>
                {empty ? (lang === 'zh' ? '空位' : 'Empty') : s.name || pick(fig.name, lang)}
                {s.bot ? ' 🤖' : !empty && !s.connected ? ' 💤' : ''}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {mine && !mine.bot && (
        <View style={styles.panel}>
          <Text style={styles.heading}>{tr('Pick your figure')}</Text>
          <View style={styles.figures}>
            {Array.from({ length: FIGURE_SLOTS }, (_, i) => {
              const f = world.figures[i]!;
              return (
                <Pressable key={i} disabled={taken.has(i)} onPress={() => send({ t: 'figure', slot: i })} style={[styles.fig, mine.figure === i && styles.figOn, taken.has(i) && styles.figTaken]}>
                  {f.hero ? <Avatar hero={f.hero} size={44} /> : <Text style={styles.figEmoji}>{f.emoji}</Text>}
                  <Text style={styles.figName}>{pick(f.name, lang)}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

    </ScrollView>

      {isCreator && (
        <View style={styles.actions}>
          {!full && <Button kind="ghost" title={tr('Fill with computer players')} onPress={() => send({ t: 'addBots' })} />}
          {hasBots && <Button kind="ghost" title={tr('Remove computer players')} onPress={() => send({ t: 'removeBots' })} />}
          <Button title={full ? tr('Start') : tr('Waiting for four players.')} disabled={!full} onPress={() => send({ t: 'start' })} />
        </View>
      )}
      {!isCreator && <Text style={[styles.note, styles.waiting]}>{tr('The creator starts the game when all four seats are filled.')}</Text>}
    </View>
  );
}

function Choice({ options, disabled }: { options: [string, boolean, () => void][]; disabled: boolean }) {
  return (
    <View style={styles.choice}>
      {options.map(([label, on, press]) => (
        <Pressable key={label} disabled={disabled || on} onPress={press} style={[styles.opt, on && styles.optOn]}>
          <Text style={[styles.optText, on && styles.optTextOn]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  codeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  lang: { backgroundColor: colors.paper, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 3 },
  langText: { color: colors.ink, fontWeight: '800', fontSize: 14 },
  wrap: { padding: 16, gap: 14, alignItems: 'stretch', maxWidth: 560, width: '100%', alignSelf: 'center' },
  code: { color: colors.white, fontSize: 22, fontWeight: '800', textAlign: 'center', letterSpacing: 1 },
  seats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  seat: { width: '46%', backgroundColor: 'rgba(0,0,0,0.25)', borderRadius: radius, padding: 12, alignItems: 'center', gap: 4 },
  mySeat: { borderWidth: 2, borderColor: colors.gold },
  wind: { color: colors.muted, fontWeight: '700' },
  figure: { fontSize: 36 },
  name: { color: colors.white, fontWeight: '700', fontSize: 16 },
  panel: { backgroundColor: 'rgba(0,0,0,0.25)', borderRadius: radius, padding: 12, gap: 10 },
  heading: { color: colors.white, fontWeight: '800', fontSize: 16 },
  note: { color: colors.muted, fontSize: 13 },
  figures: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fig: { width: '30%', alignItems: 'center', padding: 6, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.08)' },
  figOn: { backgroundColor: colors.gold },
  figTaken: { opacity: 0.35 },
  figEmoji: { fontSize: 28 },
  figName: { color: colors.white, fontSize: 12, fontWeight: '700' },
  choice: { flexDirection: 'row', gap: 8 },
  worlds: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  worldOpt: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', paddingHorizontal: 14 },
  opt: { flex: 1, paddingVertical: 8, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center' },
  optOn: { backgroundColor: colors.paper },
  optText: { color: colors.white, fontWeight: '700' },
  optTextOn: { color: colors.ink },
  actions: { gap: 8, padding: 12, paddingBottom: 16, maxWidth: 560, width: '100%', alignSelf: 'center' },
  screen: { flex: 1 },
  scroll: { flex: 1 },
  settingsHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chevron: { color: colors.muted, fontSize: 14 },
  waiting: { textAlign: 'center', padding: 12 },
});
