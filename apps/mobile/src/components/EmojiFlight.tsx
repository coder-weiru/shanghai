/**
 * A thrown emoji flies up from the thrower, like 80 Points (Wei Ru, Dec 20: "the emoji does not fly up"):
 * three copies rise from their figure, each moving its own way (bouncing, shaking, spinning...), then fade.
 */
import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text } from 'react-native';

type Motion = 'bounce' | 'shake' | 'spin' | 'pulse' | 'wobble' | 'drop' | 'zigzag' | 'grow';

/** How each emoji (in EMOJI order) moves. */
const MOTION: Motion[] = ['bounce', 'pulse', 'shake', 'grow', 'drop', 'spin', 'wobble', 'zigzag', 'wobble', 'zigzag', 'spin', 'shake', 'bounce', 'drop', 'pulse', 'grow'];

const FLIGHT_MS = 2200;
export const EMOJI_FLIGHT_MS = FLIGHT_MS + 400;
const native = Platform.OS !== 'web';

export function EmojiFlight({ char, index, x, y }: { char: string; index: number; x: number; y: number }) {
  const motion = MOTION[index] ?? 'bounce';
  return (
    <>
      {[0, 1, 2].map((i) => (
        <Flyer key={i} char={char} motion={motion} x={x + (i - 1) * 28} y={y} delay={i * 140} big={i === 1} />
      ))}
    </>
  );
}

function Flyer({ char, motion, x, y, delay, big }: { char: string; motion: Motion; x: number; y: number; delay: number; big: boolean }) {
  const t = useRef(new Animated.Value(0)).current;
  const m = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: FLIGHT_MS, delay, easing: Easing.out(Easing.quad), useNativeDriver: native }).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(m, { toValue: 1, duration: 260, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
        Animated.timing(m, { toValue: 0, duration: 260, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [t, m, delay]);

  const rise = motion === 'drop' ? [-40, 90] : [0, -170];
  const transforms: object[] = [
    { translateY: t.interpolate({ inputRange: [0, 1], outputRange: rise }) },
    { scale: t.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.3, big ? 1.6 : 1.15, big ? 1.35 : 1] }) },
  ];
  if (motion === 'bounce') transforms.push({ translateY: m.interpolate({ inputRange: [0, 1], outputRange: [0, -18] }) });
  if (motion === 'shake') transforms.push({ translateX: m.interpolate({ inputRange: [0, 0.25, 0.75, 1], outputRange: [0, -8, 8, 0] }) });
  if (motion === 'spin') transforms.push({ rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '720deg'] }) });
  if (motion === 'pulse') transforms.push({ scale: m.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] }) });
  if (motion === 'wobble') transforms.push({ rotate: m.interpolate({ inputRange: [0, 1], outputRange: ['-18deg', '18deg'] }) });
  if (motion === 'zigzag') transforms.push({ translateX: m.interpolate({ inputRange: [0, 1], outputRange: [-14, 14] }) });
  if (motion === 'grow') transforms.push({ scale: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.8, 1.6, 1.2] }) });
  if (motion === 'drop') transforms.push({ rotate: m.interpolate({ inputRange: [0, 1], outputRange: ['-8deg', '8deg'] }) });

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.flyer, { left: x - 22, top: y - 22, opacity: t.interpolate({ inputRange: [0, 0.08, 0.75, 1], outputRange: [0, 1, 1, 0] }), transform: transforms as never }]}
    >
      <Text style={styles.char}>{char}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flyer: { position: 'absolute', width: 44, height: 44, alignItems: 'center', justifyContent: 'center', zIndex: 70, elevation: 30 },
  char: { fontSize: 32 },
});
