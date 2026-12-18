/** The 🔊 menu: sound on or off, how fast lines are spoken, the language, and a sample. */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { setPrefs, usePrefs, useT } from '../lib/prefs';
import { say } from '../lib/speech';
import type { Figure, Line } from '../lib/worlds';
import { colors, radius } from '../theme';

const RATES: [string, number][] = [['Slow', 0.8], ['Normal', 1], ['Fast', 1.25]];

export function VoiceMenu({ sample, figure, onClose }: { sample: Line; figure: Figure; onClose: () => void }) {
  const tr = useT();
  const { sound, rate, lang } = usePrefs();
  return (
    <View style={styles.menu}>
      <Text style={styles.heading}>{tr('Voice')}</Text>
      <Row options={[[`🔊 ${lang === 'zh' ? '开' : 'On'}`, sound, () => setPrefs({ sound: true })], [`🔇 ${lang === 'zh' ? '关' : 'Off'}`, !sound, () => setPrefs({ sound: false })]]} />
      <Row options={RATES.map(([label, r]) => [tr(label), rate === r, () => setPrefs({ rate: r })] as [string, boolean, () => void])} />
      <Row options={[['EN', lang === 'en', () => setPrefs({ lang: 'en' })], ['中文', lang === 'zh', () => setPrefs({ lang: 'zh' })]]} />
      <Pressable style={styles.sample} disabled={!sound} onPress={() => say(sample, figure)}>
        <Text style={styles.sampleText}>▶ {tr('Hear a sample')}</Text>
      </Pressable>
      <Pressable onPress={onClose} style={styles.done}>
        <Text style={styles.sampleText}>✓</Text>
      </Pressable>
    </View>
  );
}

function Row({ options }: { options: [string, boolean, () => void][] }) {
  return (
    <View style={styles.row}>
      {options.map(([label, on, press]) => (
        <Pressable key={label} onPress={press} style={[styles.opt, on && styles.optOn]}>
          <Text style={[styles.optText, on && styles.optTextOn]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  menu: { position: 'absolute', right: 8, top: 44, width: 260, backgroundColor: '#1d1d1d', borderRadius: radius, padding: 10, gap: 8 },
  heading: { color: colors.white, fontWeight: '800' },
  row: { flexDirection: 'row', gap: 6 },
  opt: { flex: 1, paddingVertical: 7, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center' },
  optOn: { backgroundColor: colors.paper },
  optText: { color: colors.white, fontWeight: '700', fontSize: 13 },
  optTextOn: { color: colors.ink },
  sample: { paddingVertical: 8, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center' },
  sampleText: { color: colors.white, fontWeight: '700' },
  done: { alignSelf: 'flex-end', paddingHorizontal: 10 },
});
