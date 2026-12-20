/**
 * Your hand, in the order you arranged it (Wei Ru, Dec 20: "player can drag drop tile to any places so he can
 * reorganize them by his own ideas"). A tap still selects and discards; a sideways drag moves the tile, and on
 * release it drops into the slot under your finger.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, StyleSheet, View } from 'react-native';
import type { TileId } from '@shanghai/engine';
import { Tile } from './Tile';
import type { TileStyle } from '../lib/worlds';

type Props = {
  tiles: TileId[];
  size: number;
  style: TileStyle;
  selected: TileId | null;
  dim: (t: TileId) => boolean;
  onTap: (t: TileId) => void;
  onMove: (from: number, to: number) => void;
  wrap?: (t: TileId, i: number, child: React.ReactNode) => React.ReactNode;
};

const GAP = 2;

export function HandRow({ tiles, size, style, selected, dim, onTap, onMove, wrap }: Props) {
  const row = useRef<unknown>(null);
  // Older iPhone Safari ignores touch-action on some elements: stop it scrolling the page from under a finger
  // that's on the hand, so the drag gets every move.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const el = row.current as unknown as HTMLElement | null;
    if (!el?.addEventListener) return;
    const stop = (e: TouchEvent) => e.cancelable && e.preventDefault();
    el.addEventListener('touchmove', stop, { passive: false });
    return () => el.removeEventListener('touchmove', stop);
  }, []);
  return (
    <View ref={row as never} style={styles.row}>
      {tiles.map((t, i) => (
        <Draggable key={t} index={i} count={tiles.length} slot={size + GAP} onMove={onMove}>
          {(() => {
            const tile = <Tile tile={t} style={style} size={size} selected={selected === t} dim={dim(t)} onPress={() => onTap(t)} />;
            return wrap ? wrap(t, i, tile) : tile;
          })()}
        </Draggable>
      ))}
    </View>
  );
}

function Draggable({ index, count, slot, onMove, children }: { index: number; count: number; slot: number; onMove: (from: number, to: number) => void; children: React.ReactNode }) {
  const x = useRef(new Animated.Value(0)).current;
  const [lifted, setLifted] = useState(false);
  // Keep the latest props for the responder, which is made once.
  const live = useRef({ index, count, slot, onMove });
  live.current = { index, count, slot, onMove };
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 5 && Math.abs(g.dx) > Math.abs(g.dy) * 0.8,
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 5 && Math.abs(g.dx) > Math.abs(g.dy) * 0.8,
      // Once a tile is lifted, keep it: don't let a scroll or the browser take the gesture away mid-drag.
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => setLifted(true),
      onPanResponderMove: (_, g) => x.setValue(g.dx),
      onPanResponderRelease: (_, g) => {
        const { index: from, count: n, slot: w, onMove: move } = live.current;
        const to = Math.max(0, Math.min(n - 1, from + Math.round(g.dx / w)));
        x.setValue(0);
        setLifted(false);
        if (to !== from) move(from, to);
      },
      onPanResponderTerminate: () => {
        x.setValue(0);
        setLifted(false);
      },
    }),
  ).current;
  return (
    <Animated.View {...pan.panHandlers} style={[styles.grab, { transform: [{ translateX: x }, { translateY: lifted ? -8 : 0 }] }, lifted && styles.lifted]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: GAP },
  lifted: { zIndex: 10, opacity: 0.9 },
  // On iPhone Safari the browser otherwise claims a finger moving over the hand for page scrolling and cancels the
  // drag (Wei Ru, Dec 20: "I still cannot move my tile around"). touch-action: none hands the gesture to us, and
  // no text selection or long-press callout pops up mid-drag.
  grab: Platform.OS === 'web' ? ({ touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' } as object) : {},
});
