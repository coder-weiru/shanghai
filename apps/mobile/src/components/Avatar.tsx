/** A still cartoon person, for pickers and lists (the table uses Bouncy, which moves). */
import { View } from 'react-native';
import { Svg } from 'react-native-svg';
import { HEROES, type HeroId } from './heroCast';
import { HeroBody, HeroHead } from './heroes';

export function Avatar({ hero, size }: { hero: HeroId; size: number }) {
  const headH = (size * 56) / 64;
  const bodyH = (size * 36) / 64;
  const neck = size * 0.14;
  const big = HEROES[hero].bigHead ? 1.3 : 1;
  return (
    <View style={{ width: size, height: headH + bodyH - neck }}>
      <View style={{ position: 'absolute', top: headH - neck, left: 0 }}>
        <Svg width={size} height={bodyH} viewBox="0 0 64 36">
          <HeroBody hero={hero} />
        </Svg>
      </View>
      <View style={{ position: 'absolute', top: 0, left: 0 }}>
        <Svg width={size * big} height={headH * big} viewBox="0 0 64 56" style={big > 1 ? { marginLeft: (size - size * big) / 2, marginTop: headH - headH * big } : undefined}>
          <HeroHead hero={hero} blink={false} />
        </Svg>
      </View>
    </View>
  );
}
