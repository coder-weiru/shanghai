import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../src/components/Button';
import { Game } from '../../src/components/Game';
import { Lobby } from '../../src/components/Lobby';
import { normalizeCode } from '../../src/lib/api';
import { usePrefs, useT } from '../../src/lib/prefs';
import { deviceToken, savedTables, saveTable } from '../../src/lib/storage';
import { useTable } from '../../src/lib/useTable';
import { worldOf } from '../../src/lib/worlds';
import { colors, radius } from '../../src/theme';

export default function TableScreen() {
  const tr = useT();
  const params = useLocalSearchParams<{ code: string }>();
  const code = normalizeCode(String(params.code ?? ''));
  const [token, setToken] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    void (async () => {
      setToken(await deviceToken());
      const saved = (await savedTables()).find((t) => t.code === code);
      if (saved) setName(saved.name);
      setLoaded(true);
    })();
  }, [code]);

  const t = useTable(code, token, name);
  // Tell the table how this phone's player wants to sound, whenever it changes or doesn't match.
  const myVoice = usePrefs((p) => p.voice);
  const seatVoice = t.table && t.seat !== null ? t.table.seats[t.seat]?.voice : undefined;
  useEffect(() => {
    if (!t.table || t.seat === null) return;
    const style = myVoice.style ?? 'auto';
    if (seatVoice?.kind === myVoice.kind && seatVoice?.pitch === myVoice.pitch && (seatVoice?.style ?? 'auto') === style) return;
    void t.send({ t: 'voice', kind: myVoice.kind, pitch: myVoice.pitch, style });
  }, [myVoice.kind, myVoice.pitch, myVoice.style, seatVoice?.kind, seatVoice?.pitch, seatVoice?.style, !!t.table, t.seat]);

  if (!loaded) return <Centered><ActivityIndicator color={colors.white} /></Centered>;

  if (name === null) {
    return (
      <Centered>
        <View style={styles.panel}>
          <Text style={styles.heading}>
            {tr('Join')} {code.slice(0, 3)} {code.slice(3)}
          </Text>
          <TextInput style={styles.input} value={draft} onChangeText={setDraft} placeholder={tr('Your name')} maxLength={24} autoFocus />
          <Button title={tr('Join')} onPress={() => void saveTable(code, draft.trim()).then(() => setName(draft.trim()))} />
        </View>
      </Centered>
    );
  }

  if (t.status === 'stopped' && !t.table) {
    return (
      <Centered>
        <Text style={styles.message}>{t.error ?? t.stopReason ?? 'Could not join this table.'}</Text>
        <Button title={tr('Home')} kind="secondary" onPress={() => router.replace('/')} />
      </Centered>
    );
  }

  if (!t.table || t.seat === null) {
    return (
      <Centered>
        <ActivityIndicator color={colors.white} />
        <Text style={styles.message}>{t.error ?? tr('Connecting…')}</Text>
      </Centered>
    );
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: worldOf(t.table.look.world).table }]}>
      {t.status !== 'open' && (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>{t.status === 'stopped' ? t.stopReason ?? 'Disconnected' : tr('Reconnecting…')}</Text>
        </View>
      )}
      {t.table.status === 'lobby' ? (
        <Lobby table={t.table} me={t.seat} isCreator={t.isCreator} send={t.send} />
      ) : (
        <Game table={t.table} me={t.seat} isCreator={t.isCreator} last={t.last} send={t.send} rejected={t.rejected} said={t.said} reacted={t.reacted} />
      )}
      {t.error && (
        <View style={styles.toast}>
          <Text style={styles.toastText} onPress={t.clearError}>
            {t.error}
          </Text>
        </View>
      )}
    </SafeAreaView>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <SafeAreaView style={[styles.screen, styles.centered]}>{children}</SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.felt },
  centered: { alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  panel: { backgroundColor: colors.feltDark, borderRadius: radius, padding: 16, gap: 12, width: '100%', maxWidth: 420 },
  heading: { color: colors.white, fontSize: 20, fontWeight: '700' },
  input: { backgroundColor: colors.white, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  message: { color: colors.white, fontSize: 16, textAlign: 'center' },
  banner: { backgroundColor: '#7a5c00', padding: 6, alignItems: 'center' },
  bannerText: { color: colors.white, fontWeight: '600' },
  toast: { position: 'absolute', left: 16, right: 16, bottom: 24, backgroundColor: colors.danger, borderRadius: radius, padding: 12 },
  toastText: { color: colors.white, fontWeight: '600', textAlign: 'center' },
});
