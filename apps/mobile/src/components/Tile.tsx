/** One mahjong tile, drawn with views so it scales and restyles per world (SPEC "Tiles in each world"). */
import type { TileId } from '@shanghai/engine';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { tileFace, tileLabel } from '../lib/faces';
import type { TileStyle } from '../lib/worlds';

type Props = {
  tile: TileId | null;
  style: TileStyle;
  /** Width in points; height follows. */
  size?: number;
  selected?: boolean;
  dim?: boolean;
  highlight?: boolean;
  onPress?: () => void;
};

export function Tile({ tile, style, size = 36, selected, dim, highlight, onPress }: Props) {
  const w = size;
  const h = Math.round(size * 1.36);
  const edge = Math.max(2, Math.round(size / 10));
  const box = { width: w, height: h + edge };
  const body = (
    <View
      style={[
        styles.tile,
        box,
        { backgroundColor: style.body, borderRadius: size / 7 },
        selected && { transform: [{ translateY: -size / 3 }] },
        dim && styles.dim,
      ]}
    >
      {tile === null ? (
        <View style={[styles.face, { backgroundColor: style.back, borderRadius: size / 8, borderColor: style.edge }]}>
          {!!style.backMark && <Text style={[styles.backMark, { fontSize: size * 0.4 }, !!style.backInk && { color: style.backInk }]}>{style.backMark}</Text>}
        </View>
      ) : (
        <Face tile={tile} style={style} size={size} highlight={highlight} />
      )}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={tile === null ? 'tile' : tileLabel(tile)} onPress={onPress} hitSlop={2}>
      {body}
    </Pressable>
  );
}

function Face({ tile, style, size, highlight }: { tile: TileId; style: TileStyle; size: number; highlight?: boolean }) {
  const f = tileFace(tile);
  const ink = style.ink[f.ink];
  const white = f.ink === 'white';
  return (
    <View style={[styles.face, { backgroundColor: style.face, borderRadius: size / 8, borderColor: highlight ? '#ffb300' : style.edge, borderWidth: highlight ? 2 : 1 }]}>
      {f.flower !== undefined && <Text style={{ fontSize: size * 0.34 }}>{style.flowers[f.flower]}</Text>}
      {white ? (
        <View style={[styles.whiteFrame, { borderColor: ink, width: size * 0.62, height: size * 0.82 }]} />
      ) : (
        <Text allowFontScaling={false} style={[styles.main, { color: ink, fontSize: f.flower !== undefined ? size * 0.34 : f.sub ? size * 0.46 : size * 0.6 }]}>
          {f.main}
        </Text>
      )}
      {!!f.sub && (
        <Text allowFontScaling={false} style={[styles.sub, { color: f.ink === 'characters' ? style.ink.red : ink, fontSize: size * 0.36 }]}>
          {f.sub}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { padding: 1, paddingBottom: 3, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
  face: { flex: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 1, overflow: 'hidden' },
  main: { fontWeight: '800', lineHeight: undefined, includeFontPadding: false },
  sub: { fontWeight: '700', includeFontPadding: false, marginTop: -2 },
  whiteFrame: { borderWidth: 2, borderRadius: 3 },
  backMark: { color: 'rgba(255,255,255,0.5)' },
  dim: { opacity: 0.45 },
});
