/**
 * The 🔊 menu, like 80 Points (Wei Ru, Dec 20): sound on or mute, my voice (auto, man, woman) and pitch, which
 * everyone at the table hears, how fast lines are spoken, and a sample of my voice.
 */
import { HEALTH_TIPS, type SpeechHealth } from '../lib/soundCheck';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { VOICE_KINDS, VOICE_PITCHES, VOICE_STYLES, type VoiceChoice } from '@shanghai/protocol';
import { setPrefs, usePrefs, useT } from '../lib/prefs';
import { lastVoiceUsed, phoneVoices, say } from '../lib/speech';
import type { Figure, Line } from '../lib/worlds';
import { colors } from '../theme';

const KIND_LABEL: Record<VoiceChoice['kind'], string> = { auto: 'Auto', man: 'Man', woman: 'Woman' };
const STYLE_LABEL: Record<NonNullable<VoiceChoice['style']>, string> = { auto: 'Auto', steady: 'Steady', brisk: 'Brisk', elder: 'Old-timer', lively: 'Lively', gentle: 'Gentle', showy: 'Showy' };
const PITCH_LABEL: Record<VoiceChoice['pitch'], string> = { low: 'Low', normal: 'Mid', high: 'High' };
const RATES: [string, number][] = [['Slow', 0.8], ['Normal', 1], ['Fast', 1.25]];
const SAMPLE: Line = { en: 'This is my voice. Your turn!', zh: '这是我的声音。该你了！' };

export function VoiceMenu({ figure, seat, health = 'ok', onClose }: { figure: Figure; seat?: number; health?: SpeechHealth; onClose: () => void }) {
  const tr = useT();
  const { sound, rate, voice, lang } = usePrefs();
  const [status, setStatus] = useState<string | null>(null);
  const test = (v: VoiceChoice = voice) => {
    setStatus('starting');
    say(SAMPLE, figure, undefined, v, (st) => setStatus((cur) => (cur === 'playing' && st === 'silent' ? cur : st)), seat);
  };
  const pick = (v: VoiceChoice) => {
    setPrefs({ voice: v });
    test(v);
  };
  return (
    <View style={styles.menu}>
      {health !== 'ok' && <Text style={styles.warn}>⚠️ {tr(HEALTH_TIPS[health])}</Text>}
      <View style={styles.row}>
        <Text style={styles.label}>{tr('Sound')}</Text>
        <Chip on={sound} label={tr('On')} onPress={() => setPrefs({ sound: true })} />
        <Chip on={!sound} label={tr('Mute')} onPress={() => setPrefs({ sound: false })} />
      </View>
      <View style={styles.row}>
        <Text style={styles.label}>{tr('My voice')}</Text>
        {VOICE_KINDS.map((k) => (
          <Chip key={k} on={voice.kind === k} label={tr(KIND_LABEL[k])} onPress={() => pick({ ...voice, kind: k })} />
        ))}
      </View>
      <View style={styles.row}>
        <Text style={styles.label}>{tr('Style')}</Text>
        {VOICE_STYLES.map((st) => (
          <Chip key={st} on={(voice.style ?? 'auto') === st} label={tr(STYLE_LABEL[st])} onPress={() => pick({ ...voice, style: st })} />
        ))}
      </View>
      <View style={styles.row}>
        <Text style={styles.label}>{tr('Pitch')}</Text>
        {VOICE_PITCHES.map((p) => (
          <Chip key={p} on={voice.pitch === p} label={tr(PITCH_LABEL[p])} onPress={() => pick({ ...voice, pitch: p })} />
        ))}
      </View>
      <View style={styles.row}>
        <Text style={styles.label}>{tr('Speed')}</Text>
        {RATES.map(([label, r]) => (
          <Chip key={label} on={rate === r} label={tr(label)} onPress={() => setPrefs({ rate: r })} />
        ))}
      </View>
      <View style={styles.row}>
        <Chip on={false} label={`▶ ${tr('Test my voice')}`} onPress={() => test()} />
        <View style={{ flex: 1 }} />
        <Chip on={false} label="✕" onPress={onClose} />
      </View>
      {status && <Text style={[styles.status, status === 'playing' || status === 'done' ? styles.ok : status === 'starting' ? null : styles.bad]}>{tr(statusText(status))}</Text>}
      {(status === 'playing' || status === 'done') && lastVoiceUsed() && <Text style={styles.hint}>{tr('Voice used:')} {lastVoiceUsed()}</Text>}
      <Text style={styles.hint}>
        {tr('Voices this phone gives the game:')} {phoneVoices(lang).join(', ') || tr('none')}
      </Text>
      <Text style={styles.hint}>{tr('Everyone at the table hears you with this voice.')}</Text>
      <Text style={styles.hint}>{tr('No sound on iPhone? Flip the silent switch off and turn the volume up.')}</Text>
    </View>
  );
}

/** What 试听 shows, so a silent phone says why. */
function statusText(st: string): string {
  if (st === 'starting') return 'Starting…';
  if (st === 'playing') return '🔊 Playing. No sound? Check the silent switch and volume.';
  if (st === 'done') return '✓ Played. No sound? Check the silent switch and volume.';
  if (st === 'muted') return 'Sound is off. Tap On first.';
  if (st === 'novoices') return 'This phone has no voices for the app yet. Try opening the game in Safari.';
  if (st === 'silent') return "The phone didn't start speaking. Try opening the game in Safari.";
  if (st === 'unsupported') return "This browser can't speak. Try Safari.";
  return `Speech error (${st.replace('error:', '')}). Try opening the game in Safari.`;
}

function Chip({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.chip, on && styles.chipOn]}>
      <Text style={styles.chipText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  menu: { position: 'absolute', left: 10, right: 10, top: 44, maxWidth: 420, alignSelf: 'center', backgroundColor: '#fffdf5', borderRadius: 16, borderWidth: 2, borderColor: colors.gold, padding: 14, gap: 10, zIndex: 60, elevation: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  label: { width: 72, color: '#333', fontWeight: '800', fontSize: 14 },
  warn: { color: '#b45309', fontWeight: '700', fontSize: 13, marginBottom: 6 },
  hint: { color: '#666', fontSize: 12 },
  status: { fontSize: 13, fontWeight: '700', color: '#333' },
  ok: { color: '#1d7a3a' },
  bad: { color: '#b3261e' },
  chip: { borderRadius: 18, borderWidth: 1.5, borderColor: '#bbb', paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#fff' },
  chipOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  chipText: { color: '#1d1a18', fontWeight: '700', fontSize: 14 },
});
