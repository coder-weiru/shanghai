/**
 * A figure at the table, alive (SPEC "Table feel"): it hops now and then, often and higher on its turn,
 * squashes a little when it lands, and sways side to side. Away players stand still and faded.
 * With a `hero` it is a cartoon person (Wei Ru, Dec 19): the body hops, the head bobs on its own and the eyes blink.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { Svg } from 'react-native-svg';
import { colors } from '../theme';
import { HEROES, type HeroId } from './heroCast';
import type { ThemeId } from '../lib/themes';
import { HolidayHat, HolidayScarf, SantaHat, Scarf } from './festive';
import { HeroBody, HeroHead } from './heroes';

const native = Platform.OS !== 'web';

/** `theme` dresses a person: a Santa hat and knitted scarf at Christmas, a 福 cap at 春节, rabbit ears at Mid-Autumn. */
type Props = { emoji: string; hero?: HeroId | undefined; theme?: ThemeId; seat?: number; hat?: string; size: number; active?: boolean; still?: boolean; stand?: string };

export function Bouncy({ emoji, hero, theme, seat = 0, hat, size, active = false, still = false, stand = 'rgba(0,0,0,0.35)' }: Props) {
  const hop = useRef(new Animated.Value(0)).current;
  const squash = useRef(new Animated.Value(0)).current;
  const sway = useRef(new Animated.Value(0.5)).current;
  const [blink, setBlink] = useState(false);

  useEffect(() => {
    if (still || !hero) return;
    let t: ReturnType<typeof setTimeout>;
    const next = () => {
      t = setTimeout(() => {
        setBlink(true);
        t = setTimeout(() => {
          setBlink(false);
          next();
        }, 130);
      }, 2200 + Math.random() * 3200);
    };
    next();
    return () => clearTimeout(t);
  }, [still, hero]);

  useEffect(() => {
    if (still) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const jump = () => {
      if (stopped) return;
      Animated.sequence([
        Animated.timing(hop, { toValue: 1, duration: active ? 230 : 200, easing: Easing.out(Easing.quad), useNativeDriver: native }),
        Animated.timing(hop, { toValue: 0, duration: active ? 230 : 200, easing: Easing.in(Easing.quad), useNativeDriver: native }),
        Animated.timing(squash, { toValue: 1, duration: 70, useNativeDriver: native }),
        Animated.spring(squash, { toValue: 0, friction: 4, tension: 160, useNativeDriver: native }),
      ]).start(() => {
        timer = setTimeout(jump, active ? 160 : 1400 + Math.random() * 2600);
      });
    };
    timer = setTimeout(jump, Math.random() * (active ? 200 : 1500));
    return () => {
      stopped = true;
      clearTimeout(timer);
      hop.stopAnimation();
      squash.stopAnimation();
    };
  }, [active, still]);

  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(sway, { toValue: 1, duration: 950, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
        Animated.timing(sway, { toValue: 0, duration: 950, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [still]);

  const amp = active ? size * 0.32 : size * 0.12;
  return (
    <View style={{ width: size * 1.2, height: size * 1.35, alignItems: 'center', opacity: still ? 0.5 : 1 }}>
      {active && <View style={[styles.glow, { width: size * 1.2, height: size * 0.4, borderRadius: size, top: size * 1.02 }]} />}
      <View style={[styles.stand, { width: size, height: size * 0.26, borderRadius: size, top: size * 1.02, backgroundColor: stand }]} />
      <Animated.View
        style={{
          position: 'absolute',
          top: 0,
          alignItems: 'center',
          transformOrigin: 'bottom',
          transform: [
            { translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -amp] }) },
            { scaleY: squash.interpolate({ inputRange: [0, 1], outputRange: [1, 0.86] }) },
            { scaleX: squash.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] }) },
            { rotate: hero ? '0deg' : sway.interpolate({ inputRange: [0, 1], outputRange: [active ? '-10deg' : '-5deg', active ? '10deg' : '5deg'] }) },
          ],
        }}
      >
        {hero ? (
          <Person hero={hero} size={size} blink={blink} sway={sway} active={active} theme={theme} seat={seat} />
        ) : (
          <Text style={{ fontSize: size, lineHeight: size * 1.15 }}>{emoji}</Text>
        )}
        {!!hat && !(hero && dressed(theme)) && <Text style={[styles.hat, { fontSize: size * 0.5, top: -size * 0.28 }]}>{hat}</Text>}
      </Animated.View>
    </View>
  );
}

/** A cartoon person in a size×1.3·size box: the body below, the head on top, bobbing side to side. */
const dressed = (t?: ThemeId) => t === 'christmas' || t === 'chinesenewyear' || t === 'midautumn';

function Person({ hero, size, blink, sway, active, theme, seat }: { hero: HeroId; size: number; blink: boolean; sway: Animated.Value; active: boolean; theme?: ThemeId | undefined; seat: number }) {
  const holiday = theme === 'chinesenewyear' ? 'spring' : theme === 'midautumn' ? 'midautumn' : null;
  const headH = (size * 56) / 64;
  const bodyH = (size * 36) / 64;
  const neck = size * 0.14;
  // 大头's head is drawn larger, growing up and out from the neck.
  const big = HEROES[hero].bigHead ? 1.3 : 1;
  return (
    <View style={{ width: size, height: headH + bodyH - neck + size * 0.05 }}>
      <View style={{ position: 'absolute', top: headH - neck, left: 0 }}>
        <Svg width={size} height={bodyH} viewBox="0 0 64 36">
          <HeroBody hero={hero} />
          {theme === 'christmas' && <Scarf seat={seat} />}
          {holiday && <HolidayScarf kind={holiday} />}
        </Svg>
      </View>
      <Animated.View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          transformOrigin: 'bottom',
          transform: [{ rotate: sway.interpolate({ inputRange: [0, 1], outputRange: [active ? '-12deg' : '-7deg', active ? '12deg' : '7deg'] }) }],
        }}
      >
        <Svg width={size * big} height={headH * big} viewBox="0 0 64 56" style={big > 1 ? { marginLeft: (size - size * big) / 2, marginTop: headH - headH * big } : undefined}>
          <HeroHead hero={hero} blink={blink} />
          {theme === 'christmas' && <SantaHat />}
          {holiday && <HolidayHat kind={holiday} />}
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  stand: { position: 'absolute' },
  glow: { position: 'absolute', backgroundColor: colors.gold, opacity: 0.55 },
  hat: { position: 'absolute', right: -4 },
});
