import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../src/components/Button';
import { createTable, deleteTable, normalizeCode } from '../src/lib/api';
import { tablePath } from '../src/lib/config';
import { setPrefs, usePrefs, useT } from '../src/lib/prefs';
import { deviceToken, forgetTable, savedTables, saveTable, type SavedTable } from '../src/lib/storage';
import { autoTheme, THEME_LIST, THEMES } from '../src/lib/themes';
import { pick, WORLDS } from '../src/lib/worlds';
import { colors, radius } from '../src/theme';

export default function Home() {
  const tr = useT();
  const { lang, sound, world, theme, hints } = usePrefs();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [tables, setTables] = useState<SavedTable[]>([]);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // 🗑 then a second tap: the creator deletes the table for everyone; anyone else just drops it from this phone (Wei Ru, Dec 20).
  const remove = async (c: string) => {
    if (confirming !== c) return setConfirming(c);
    setConfirming(null);
    try {
      const result = await deleteTable(c, await deviceToken());
      setNotice(result === 'forbidden' ? tr('Removed from your list. Only the creator can delete the table.') : tr('Table deleted.'));
    } catch {
      setNotice(tr('Could not reach the server.'));
      return;
    }
    await forgetTable(c);
    setTables(await savedTables());
  };
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void savedTables().then(setTables);
    }, []),
  );

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      const token = await deviceToken();
      const t = await createTable(name.trim(), token, { world, theme });
      await saveTable(t.code, name.trim());
      router.push(tablePath(t.code));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const join = () => {
    const c = normalizeCode(code);
    if (c.length !== 6) return setError(lang === 'zh' ? '桌号是6位。' : 'A table code has 6 letters.');
    router.push(tablePath(c));
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.wrap}>
        <View style={styles.topBar}>
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Settings')} hitSlop={10} onPress={() => setSettingsOpen(!settingsOpen)} style={styles.gear}>
            <Text style={styles.gearText}>⚙️</Text>
          </Pressable>
        </View>
        {settingsOpen && (
          <View style={styles.panel}>
            <Text style={styles.heading}>⚙️ {tr('Settings')}</Text>
            <Text style={styles.label}>{tr('World')}</Text>
            <View style={styles.row}>
              {WORLDS.filter((w) => w.available).map((w) => (
                <Button key={w.id} small kind={w.id === world ? 'secondary' : 'ghost'} title={`${w.emoji} ${pick(w.name, lang)}`} onPress={() => setPrefs({ world: w.id })} />
              ))}
            </View>
            <Text style={styles.label}>{tr('Theme')}</Text>
            <View style={styles.row}>
              <Button small kind={theme === 'auto' ? 'secondary' : 'ghost'} title={`${tr('Auto')} (${THEMES[autoTheme(new Date())].emoji})`} onPress={() => setPrefs({ theme: 'auto' })} />
              {THEME_LIST.map((t) => (
                <Button key={t.id} small kind={t.id === theme ? 'secondary' : 'ghost'} title={`${t.emoji} ${pick(t.name, lang)}`} onPress={() => setPrefs({ theme: t.id })} />
              ))}
            </View>
            <View style={styles.row}>
              <Button small kind="ghost" title={lang === 'zh' ? 'EN' : '中文'} onPress={() => setPrefs({ lang: lang === 'zh' ? 'en' : 'zh' })} />
              <Button small kind="ghost" title={`${tr('Sound')} ${sound ? '🔊' : '🔇'}`} onPress={() => setPrefs({ sound: !sound })} />
              <Button small kind={hints ? 'secondary' : 'ghost'} title={`💡 ${tr('Hints')} ${hints ? '✓' : '✗'}`} onPress={() => setPrefs({ hints: !hints })} />
            </View>
          </View>
        )}
        <Text style={styles.title}>🀄 上海麻将</Text>
        <Text style={styles.subtitle}>Shanghai Mahjong</Text>

        <View style={styles.panel}>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder={tr('Your name')} maxLength={24} />
          <Button title={tr('New table')} onPress={() => void create()} disabled={busy} />
        </View>

        <View style={styles.panel}>
          <TextInput style={styles.input} value={code} onChangeText={setCode} placeholder={tr('Table code')} autoCapitalize="characters" maxLength={8} />
          <Button kind="secondary" title={tr('Join')} onPress={join} />
        </View>

        {tables.length > 0 && (
          <View style={styles.panel}>
            <Text style={styles.heading}>{tr('Your tables')}</Text>
            {tables.map((t) => (
              <Pressable key={t.code} style={styles.saved} onPress={() => router.push(tablePath(t.code))}>
                <Text style={styles.savedText}>
                  {t.code.slice(0, 3)} {t.code.slice(3)}
                </Text>
                <View style={styles.savedRight}>
                  <Text style={styles.savedSub}>{new Date(t.lastSeen).toLocaleDateString()}</Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${tr('Delete')} ${t.code}`}
                    hitSlop={8}
                    onPress={() => void remove(t.code)}
                  >
                    <Text style={[styles.savedLink, confirming === t.code && styles.savedDanger]}>
                      {confirming === t.code ? tr('Tap again to delete') : '🗑'}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${tr('History')} ${t.code}`}
                    hitSlop={8}
                    onPress={() => router.push(`/history/${t.code}`)}
                  >
                    <Text style={styles.savedLink}>📜 {tr('History')}</Text>
                  </Pressable>
                </View>
              </Pressable>
            ))}
          </View>
        )}

        {notice && <Text style={styles.notice}>{notice}</Text>}
        {error && <Text style={styles.error}>{error}</Text>}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.felt },
  wrap: { padding: 20, gap: 16, maxWidth: 460, width: '100%', alignSelf: 'center' },
  title: { color: colors.white, fontSize: 36, fontWeight: '900', textAlign: 'center', marginTop: 20 },
  subtitle: { color: colors.muted, fontSize: 16, textAlign: 'center', marginTop: -10 },
  panel: { backgroundColor: colors.feltDark, borderRadius: radius, padding: 14, gap: 10 },
  heading: { color: colors.white, fontWeight: '800', fontSize: 16 },
  input: { backgroundColor: colors.white, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  saved: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
  savedText: { color: colors.white, fontWeight: '700', fontSize: 16, letterSpacing: 1 },
  savedSub: { color: colors.muted },
  savedRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  savedLink: { color: colors.glow, fontWeight: '700' },
  savedDanger: { color: '#ffb4ab' },
  notice: { color: colors.glow, textAlign: 'center', fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  label: { color: colors.muted, fontWeight: '700', textAlign: 'center', marginBottom: -6 },
  error: { color: '#ffb4ab', textAlign: 'center', fontWeight: '700' },
  topBar: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: -20 },
  gear: { padding: 6, borderRadius: 20, backgroundColor: colors.feltDark },
  gearText: { fontSize: 22 },
});
