/**
 * The square mahjong table seen from above (SPEC "Table feel"): a wooden frame and cloth in the world's colours,
 * the prevailing wind in the middle. Drawn in a 200×200 box and scaled to `size`; the play screen lays seats,
 * discards and the claim window over it.
 */
import { Circle, Defs, G, LinearGradient, Rect, Stop, Svg, Text as SvgText } from 'react-native-svg';
import type { World } from '../lib/worlds';

/** A colour lightened (t > 0) or darkened (t < 0) toward white or black. */
export function shade(hex: string, t: number): string {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.round(t > 0 ? c + (255 - c) * t : c * (1 + t)));
  return `#${ch.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

export function SquareTable({ size, world, wind }: { size: number; world: World; wind: string }) {
  const cloth = shade(world.table, 0.18);
  const frame = world.tiles.back;
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Defs>
        <LinearGradient id="frame" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={shade(frame, 0.25)} />
          <Stop offset="1" stopColor={shade(frame, -0.35)} />
        </LinearGradient>
        <LinearGradient id="cloth" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={shade(cloth, 0.12)} />
          <Stop offset="1" stopColor={shade(cloth, -0.18)} />
        </LinearGradient>
      </Defs>
      {/* Shadow, frame with corner caps, then the cloth with a stitched border. */}
      <Rect x={4} y={6} width={194} height={194} rx={14} fill="rgba(0,0,0,0.35)" />
      <Rect x={1} y={1} width={196} height={196} rx={14} fill="url(#frame)" />
      {[[1, 1], [175, 1], [1, 175], [175, 175]].map(([x, y], i) => (
        <Rect key={i} x={x} y={y} width={22} height={22} rx={8} fill={shade(frame, -0.2)} />
      ))}
      <Rect x={12} y={12} width={174} height={174} rx={8} fill="url(#cloth)" />
      <Rect x={17} y={17} width={164} height={164} rx={6} fill="none" stroke={shade(cloth, 0.3)} strokeWidth={0.8} strokeDasharray="3 2" />
      <G opacity={0.22}>
        <Circle cx={100} cy={100} r={22} fill="none" stroke="#ffffff" strokeWidth={1.2} />
        <SvgText x={100} y={108} fontSize={22} fontWeight="bold" fill="#ffffff" textAnchor="middle">
          {wind}
        </SvgText>
      </G>
    </Svg>
  );
}
