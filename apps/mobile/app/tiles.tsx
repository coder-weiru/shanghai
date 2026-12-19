/** A tile gallery: every face in the current world's style, at hand size and discard size. For checking tile art. */
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Tile } from '../src/components/Tile';
import { usePrefs } from '../src/lib/prefs';
import { worldOf } from '../src/lib/worlds';
import { colors } from '../src/theme';

const IDS = [...Array.from({ length: 34 }, (_, k) => k * 4), ...Array.from({ length: 8 }, (_, i) => 136 + i)];

export default function Tiles() {
  const { world } = usePrefs();
  const style = worldOf(world).tiles;
  return (
    <ScrollView style={{ backgroundColor: worldOf(world).table }} contentContainerStyle={styles.wrap}>
      {[40, 16].map((size) => (
        <View key={size}>
          <Text style={styles.h}>{size}</Text>
          <View style={styles.row}>
            {IDS.map((t) => <Tile key={t} tile={t} style={style} size={size} />)}
            <Tile tile={null} style={style} size={size} />
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 12, gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  h: { color: colors.white, fontWeight: '700', marginBottom: 4 },
});
