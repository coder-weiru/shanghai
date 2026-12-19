/**
 * One mahjong tile, drawn with views so it scales and restyles per world (SPEC "Tiles in each world").
 * It looks like a real block (Wei Ru, Dec 19): an ivory face on a coloured body, the body's depth showing below,
 * a bevel that catches light on the top and left, a gloss on the face and a drop shadow.
 */
import type { TileId } from '@shanghai/engine';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { tileFace, tileLabel } from '../lib/faces';
import type { TileStyle } from '../lib/worlds';
import { shade } from './SquareTable';
import { SuitArt } from './TileArt';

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
  const edge = Math.max(3, Math.round(size / 7));
  const box = { width: w, height: h + edge };
  const bevel = {
    borderTopColor: shade(style.body, 0.35),
    borderLeftColor: shade(style.body, 0.2),
    borderRightColor: shade(style.body, -0.3),
    borderBottomColor: shade(style.body, -0.45),
  };
  const body = (
    <View
      style={[
        styles.tile,
        box,
        { backgroundColor: style.body, borderRadius: size / 7, paddingBottom: edge },
        bevel,
        selected && { transform: [{ translateY: -size / 3 }] },
        dim && styles.dim,
      ]}
    >
      {tile === null ? (
        <View style={[styles.face, { backgroundColor: style.back, borderRadius: size / 8, borderColor: style.edge }]}>
          <View style={[styles.gloss, { borderTopLeftRadius: size / 8, borderTopRightRadius: size / 8 }]} pointerEvents="none" />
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
    <View
      style={[
        styles.face,
        {
          backgroundColor: style.face,
          borderRadius: size / 8,
          borderColor: highlight ? '#ffb300' : shade(style.face, -0.12),
          borderWidth: highlight ? 2 : 1,
          // The ivory layer's own thickness, just above the coloured body.
          borderBottomWidth: highlight ? 2 : Math.max(2, Math.round(size / 14)),
          borderBottomColor: highlight ? '#ffb300' : shade(style.face, -0.22),
        },
      ]}
    >
      <View style={[styles.gloss, { borderTopLeftRadius: size / 8, borderTopRightRadius: size / 8 }]} pointerEvents="none" />
      {f.flower !== undefined && <Text style={{ fontSize: size * 0.34 }}>{style.flowers[f.flower]}</Text>}
      {f.suit !== undefined ? (
        <SuitArt suit={f.suit} rank={f.rank!} inks={{ blue: style.ink.dots, green: style.ink.bamboo, red: style.ink.red }} width={size * 0.8} height={size * 1.07} />
      ) : white ? (
        <View style={[styles.whiteFrame, { borderColor: ink, width: size * 0.62, height: size * 0.82 }]} />
      ) : (
        <Text allowFontScaling={false} style={[styles.main, { color: ink, fontSize: f.flower !== undefined ? size * 0.34 : f.sub ? size * 0.46 : size * 0.6 }]}>
          {f.main}
        </Text>
      )}
      {!!f.sub && f.suit === undefined && (
        <Text allowFontScaling={false} style={[styles.sub, { color: f.ink === 'characters' ? style.ink.red : ink, fontSize: size * 0.36 }]}>
          {f.sub}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { padding: 1, borderWidth: 1, shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 2.5, shadowOffset: { width: 1, height: 2 }, elevation: 4 },
  gloss: { position: 'absolute', top: 0, left: 0, right: 0, height: '38%', backgroundColor: 'rgba(255,255,255,0.28)' },
  face: { flex: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 1, overflow: 'hidden' },
  main: { fontWeight: '800', lineHeight: undefined, includeFontPadding: false },
  sub: { fontWeight: '700', includeFontPadding: false, marginTop: -2 },
  whiteFrame: { borderWidth: 2, borderRadius: 3 },
  backMark: { color: 'rgba(255,255,255,0.5)' },
  dim: { opacity: 0.45 },
});
