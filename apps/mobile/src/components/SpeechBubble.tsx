/**
 * A comic speech bubble beside whoever spoke (Wei Ru, Dec 20: "also the speech bubble", like 80 Points).
 * Calls (吃 碰 杠 敲 胡) are shouted in a yellow starburst, quick lines and reactions are chat bubbles with a
 * tail, and nudges float in a dashed thought cloud. The edge follows the world's tiles, or the holiday's colour.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

export type BubbleKind = 'call' | 'chat' | 'nudge';

/** A starburst sized to the bubble. */
function burst(w: number, h: number): string {
  const pts: string[] = [];
  const n = 13;
  for (let i = 0; i < n * 2; i++) {
    const a = (Math.PI * i) / n;
    const r = i % 2 === 0 ? 1 : 0.78 + ((i * 7) % 5) * 0.025;
    pts.push(`${(w / 2 + (Math.cos(a) * (w - 4) * r) / 2).toFixed(1)},${(h / 2 + (Math.sin(a) * (h - 4) * r) / 2).toFixed(1)}`);
  }
  return pts.join(' ');
}

type Props = {
  text: string;
  kind: BubbleKind;
  /** Where the speaker sits: the tail points that way. */
  side: 'top' | 'left' | 'right' | 'me';
  edge: string;
};

export function SpeechBubble({ text, kind, side, edge }: Props) {
  const pop = useRef(new Animated.Value(0)).current;
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    pop.setValue(0);
    Animated.spring(pop, { toValue: 1, friction: kind === 'call' ? 4 : 6, tension: 120, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [pop, kind, text]);
  const onLayout = (e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  const tilt = kind === 'call' ? (side === 'right' ? '5deg' : '-5deg') : '0deg';
  const tail = side === 'left' ? styles.tailLeft : side === 'right' ? styles.tailRight : side === 'top' ? styles.tailTop : styles.tailBottom;
  const shape = kind === 'call' ? styles.call : kind === 'nudge' ? [styles.cloud, { borderColor: edge }] : [styles.chat, { borderColor: edge }];
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      onLayout={onLayout}
      style={[styles.wrap, shape, { opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }, { rotate: tilt }] }]}
    >
      {kind === 'call' && size.w > 0 && (
        <Svg style={StyleSheet.absoluteFill} width={size.w} height={size.h} viewBox={`0 0 ${size.w} ${size.h}`}>
          <Polygon points={burst(size.w, size.h)} fill="#ffe14d" stroke={edge} strokeWidth={2.5} strokeLinejoin="round" />
        </Svg>
      )}
      <Text style={[styles.text, kind === 'call' && styles.callText]} numberOfLines={3}>
        {text}
      </Text>
      {kind === 'chat' && <View style={[styles.tail, tail, { borderColor: edge }]} />}
      {kind === 'nudge' && (
        <>
          <View style={[styles.puff, styles.puffBig, tail, { borderColor: edge }]} />
          <View style={[styles.puff, styles.puffSmall, tail, { borderColor: edge }]} />
        </>
      )}
    </Animated.View>
  );
}

const PAPER = '#fffbea';
const styles = StyleSheet.create({
  wrap: { maxWidth: 170, zIndex: 40, elevation: 12, alignSelf: 'flex-start' },
  chat: { backgroundColor: PAPER, borderRadius: 14, borderWidth: 2, paddingHorizontal: 10, paddingVertical: 6 },
  cloud: { backgroundColor: PAPER, borderRadius: 22, borderWidth: 2, borderStyle: 'dashed', paddingHorizontal: 12, paddingVertical: 8 },
  call: { paddingHorizontal: 24, paddingVertical: 16 },
  text: { color: '#1d1a18', fontWeight: '700', fontSize: 13, textAlign: 'center' },
  callText: { color: '#8b0000', fontWeight: '900', fontSize: 17 },
  tail: { position: 'absolute', width: 11, height: 11, backgroundColor: PAPER, borderRightWidth: 2, borderBottomWidth: 2, transform: [{ rotate: '45deg' }] },
  tailBottom: { bottom: -7, left: 18 },
  tailTop: { top: -7, left: 18, transform: [{ rotate: '225deg' }] },
  tailLeft: { left: -7, top: 10, transform: [{ rotate: '135deg' }] },
  tailRight: { right: -7, top: 10, transform: [{ rotate: '-45deg' }] },
  puff: { position: 'absolute', backgroundColor: PAPER, borderWidth: 2, borderRadius: 99 },
  puffBig: { width: 10, height: 10, transform: [] },
  puffSmall: { width: 6, height: 6, marginTop: 8, marginLeft: -6, transform: [] },
});
