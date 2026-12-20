/**
 * The square mahjong table seen from above (SPEC "Table feel"): a wooden frame and cloth in the world's colours,
 * a pattern on the cloth that matches the world (Wei Ru, Dec 19), and the prevailing wind in the middle. Drawn in a 200×200 box and scaled to `size`; the play screen lays seats,
 * discards and the claim window over it.
 */
import type { ReactNode } from 'react';
import { Circle, ClipPath, Defs, Ellipse, G, Line, LinearGradient, Path, Polyline, Rect, Stop, Svg, Text as SvgText } from 'react-native-svg';
import type { WorldId } from '@shanghai/protocol';
import type { ThemeId } from '../lib/themes';
import type { World } from '../lib/worlds';
import { ChristmasCloth, CornerDecor, MoonCloth, SpringCloth } from './festive';

/** A colour lightened (t > 0) or darkened (t < 0) toward white or black. */
export function shade(hex: string, t: number): string {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.round(t > 0 ? c + (255 - c) * t : c * (1 + t)));
  return `#${ch.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** The wall to draw: tiles taken from the front and back, and where it breaks (`breakRel` is the wall's seat relative to you). */
export type WallLook = { total: number; front: number; back: number; breakRel: number; breakAt: number; seed: number };

export function SquareTable({ size, world, wind, theme, wall, hands }: { size: number; world: World; wind: string; theme?: ThemeId; wall?: WallLook; hands?: number[] }) {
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
        <ClipPath id="clothClip">
          <Rect x={12} y={12} width={174} height={174} rx={8} />
        </ClipPath>
      </Defs>
      {/* Shadow, frame with corner caps, then the cloth with a stitched border. */}
      <Rect x={4} y={6} width={194} height={194} rx={14} fill="rgba(0,0,0,0.35)" />
      <Rect x={1} y={1} width={196} height={196} rx={14} fill="url(#frame)" />
      {[[1, 1], [175, 1], [1, 175], [175, 175]].map(([x = 0, y = 0], i) => (
        <Rect key={i} x={x} y={y} width={22} height={22} rx={8} fill={shade(frame, -0.2)} />
      ))}
      <Rect x={12} y={12} width={174} height={174} rx={8} fill="url(#cloth)" />
      {theme === 'christmas' ? (
        <ChristmasCloth />
      ) : theme === 'chinesenewyear' ? (
        <SpringCloth />
      ) : theme === 'midautumn' ? (
        <MoonCloth />
      ) : (
        <G clipPath="url(#clothClip)" opacity={0.2}>
          {clothPattern(world.id, shade(cloth, 0.55))}
        </G>
      )}
      <Rect x={17} y={17} width={164} height={164} rx={6} fill="none" stroke={shade(cloth, 0.3)} strokeWidth={0.8} strokeDasharray="3 2" />
      <G opacity={0.22}>
        <Circle cx={100} cy={100} r={22} fill="none" stroke="#ffffff" strokeWidth={1.2} />
        <SvgText x={100} y={108} fontSize={22} fontWeight="bold" fill="#ffffff" textAnchor="middle">
          {wind}
        </SvgText>
      </G>
      {hands && <StandingHands hands={hands} back={world.tiles.back} edge={world.tiles.edge} seed={wall?.seed ?? 0} />}
      {theme && theme !== 'everyday' && <CornerDecor theme={theme} />}
      {wall && <Wall wall={wall} back={world.tiles.back} edge={world.tiles.edge} ink={world.tiles.backInk ?? '#ffffff'} />}
    </Svg>
  );
}

const ROT = [0, -90, 180, 90];
/** How far the wall's centre line sits from the table's centre, in the 200-unit box. Pulled well in (Wei Ru, Dec 19), so each player's tiles stand between them and the wall. */
const WALL_R = 63;
const HAND_R = 77;

/**
 * Each player's concealed tiles, standing up in a row in front of them, faces toward their owner (Wei Ru, Dec 19).
 * Seen from above you get the top edges: the tile back toward the middle of the table, the ivory face toward the
 * player, and a little shadow behind. `hands` is the count for each seat, counted from you (0) clockwise.
 */
function StandingHands({ hands, back, edge, seed }: { hands: number[]; back: string; edge: string; seed: number }) {
  const w = 6.6;
  const t = 5.2;
  return (
    <G>
      {hands.map((count, rel) => {
        const L = count * w;
        return (
          <G key={rel} transform={`rotate(${ROT[rel]} 100 100) rotate(${wobble(seed, 80 + rel) * 2} 100 ${100 + HAND_R})`}>
            <Rect x={100 - L / 2 - 0.4} y={100 + HAND_R - t / 2 + 1.2} width={L + 0.8} height={t} rx={1} fill="#000000" opacity={0.22} />
            {range(count).map((i) => {
              const x = 100 - L / 2 + i * w;
              const y = 100 + HAND_R - t / 2 + wobble(seed, 500 + rel * 20 + i) * 0.35;
              return (
                <G key={i}>
                  <Rect x={x + 0.15} y={y} width={w - 0.3} height={t} rx={0.8} fill="#f3ead2" stroke={shade(edge, -0.3)} strokeWidth={0.3} />
                  <Rect x={x + 0.15} y={y} width={w - 0.3} height={t * 0.55} rx={0.8} fill={back} />
                  <Line x1={x + 0.8} y1={y + 0.5} x2={x + w - 0.8} y2={y + 0.5} stroke="#ffffff" strokeOpacity={0.35} strokeWidth={0.4} />
                </G>
              );
            })}
          </G>
        );
      })}
    </G>
  );
}

/** A repeatable number in [-1, 1) for a hand and an index, so the wall's mess stays put between renders. */
const wobble = (seed: number, i: number) => {
  let x = (seed * 374761393 + i * 668265263) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 2 ** 31 - 1;
};

/**
 * The tile wall, like a real table (Wei Ru, Dec 19): `total` tiles in face-down stacks of two, four walls in front
 * of the four players. Like walls pushed out by hand, each one sits a little askew and pushed in toward the
 * middle, so their ends cross over each other, and every stack is slightly out of line. Draws take stacks from the break onwards, clockwise;
 * replacements take them from behind the break. A stack with one tile left shows one tile.
 */
export function Wall({ wall, back, edge, ink }: { wall: WallLook; back: string; edge: string; ink: string }) {
  const n = Math.round(wall.total / 8);
  const stacks = n * 4;
  const step = 7.2;
  const depth = 5.6;
  const R = WALL_R;
  const L = n * step;
  // Tiles left in each stack, in drawing order from the break.
  const left = Array.from({ length: stacks }, () => 2);
  const take = (count: number, fromEnd: boolean) => {
    for (let t = 0; t < count; t++) {
      const k = Math.floor(t / 2);
      const idx = fromEnd ? stacks - 1 - k : k;
      if (idx >= 0 && idx < stacks) left[idx] = Math.max(0, left[idx]! - 1);
    }
  };
  take(wall.front, false);
  take(wall.back, true);
  const next = left.findIndex((c) => c > 0);
  // Map drawing order to (wall, stack from that player's right).
  const spot = (k: number) => {
    const offset = wall.breakAt + k;
    const w = Math.floor(offset / n);
    return { rel: (((wall.breakRel - w) % 4) + 4) % 4, i: offset % n };
  };
  const items = left.map((c, k) => ({ c, k, ...spot(k) }));
  const seed = wall.seed;
  return (
    <G>
      {[0, 1, 2, 3].map((rel) => (
        <G
          key={rel}
          transform={`rotate(${ROT[rel]} 100 100) translate(${wobble(seed, 40 + rel) * 6} ${-2 - Math.abs(wobble(seed, 50 + rel)) * 4}) rotate(${wobble(seed, 60 + rel) * 6} 100 ${100 + R})`}
        >
          {items
            .filter((it) => it.rel === rel && it.c > 0)
            .map((it) => {
              const x = 100 + L / 2 - (it.i + 0.5) * step + depth / 2 + wobble(seed, 100 + it.k) * 0.5;
              const y = 100 + R + wobble(seed, 200 + it.k) * 0.9;
              const w = step - 0.7;
              return (
                <G key={it.k} transform={`rotate(${wobble(seed, 300 + it.k) * 4} ${x} ${y})`}>
                  {/* The lower tile shows below the upper one, so a full stack looks two tiles high. */}
                  <Rect x={x - w / 2} y={y - depth / 2 + 2} width={w} height={depth} rx={1.2} fill={shade(back, -0.4)} stroke={shade(edge, -0.3)} strokeWidth={0.4} />
                  <Rect x={x - w / 2} y={y - depth / 2 + 2 + depth - 1.4} width={w} height={1.4} rx={0.6} fill="#f3ead2" opacity={0.85} />
                  {it.c === 2 && (
                    <G>
                      <Rect x={x - w / 2} y={y - depth / 2 - 0.6} width={w} height={depth} rx={1.2} fill={back} stroke={ink} strokeOpacity={0.55} strokeWidth={0.5} />
                      <Rect x={x - w / 2} y={y - depth / 2 - 0.6 + depth - 1.3} width={w} height={1.3} rx={0.6} fill="#f3ead2" opacity={0.9} />
                      <Line x1={x - w / 2 + 1} y1={y - depth / 2 + 0.4} x2={x + w / 2 - 1} y2={y - depth / 2 + 0.4} stroke="#ffffff" strokeOpacity={0.35} strokeWidth={0.6} />
                    </G>
                  )}
                  {it.k === next && <Rect x={x - w / 2 - 0.6} y={y - depth / 2 - 1} width={w + 1.2} height={depth + 3} rx={1.6} fill="none" stroke="#ffd54a" strokeWidth={0.9} />}
                </G>
              );
            })}
        </G>
      ))}
    </G>
  );
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** A five-petal blossom. */
const blossom = (x: number, y: number, r: number, c: string, k: string) => (
  <G key={k}>
    {range(5).map((i) => {
      const a = (i * 72 - 90) * (Math.PI / 180);
      return <Circle key={i} cx={x + Math.cos(a) * r} cy={y + Math.sin(a) * r} r={r * 0.75} fill={c} />;
    })}
    <Circle cx={x} cy={y} r={r * 0.45} fill="#000000" opacity={0.25} />
  </G>
);

/** The cloth decoration for each world, drawn in one light colour over the 200×200 box. */
export function clothPattern(id: WorldId, c: string): ReactNode {
  switch (id) {
    case 'classic': // A lattice of coin-like rings, as on an old mahjong cloth.
      return range(7).flatMap((i) =>
        range(7).map((j) => (
          <G key={`${i}-${j}`}>
            <Circle cx={22 + i * 26} cy={22 + j * 26} r={7} fill="none" stroke={c} strokeWidth={1.4} />
            <Rect x={19 + i * 26} y={19 + j * 26} width={6} height={6} fill="none" stroke={c} strokeWidth={1} />
          </G>
        )),
      );
    case 'foursymbols': { // Constellations: stars joined by thin lines.
      const stars = [[30, 40], [55, 28], [80, 45], [140, 30], [165, 55], [150, 80], [35, 150], [60, 170], [45, 125], [150, 140], [170, 165], [130, 170]];
      return (
        <G>
          <Polyline points="30,40 55,28 80,45" fill="none" stroke={c} strokeWidth={0.8} />
          <Polyline points="140,30 165,55 150,80" fill="none" stroke={c} strokeWidth={0.8} />
          <Polyline points="45,125 35,150 60,170" fill="none" stroke={c} strokeWidth={0.8} />
          <Polyline points="150,140 170,165 130,170 150,140" fill="none" stroke={c} strokeWidth={0.8} />
          {stars.map(([x = 0, y = 0], i) => <Circle key={i} cx={x} cy={y} r={2.6} fill={c} />)}
          {range(30).map((i) => <Circle key={`d${i}`} cx={(i * 53) % 180 + 12} cy={(i * 37) % 180 + 12} r={0.9} fill={c} />)}
        </G>
      );
    }
    case 'oldshanghai': // Art Deco sunbursts from each corner.
      return [[12, 12], [188, 12], [12, 188], [188, 188]].flatMap(([x = 0, y = 0], k) =>
        range(9).map((i) => {
          const base = [0, 90, 270, 180][k]!;
          const a = (base + i * 11.25) * (Math.PI / 180);
          return <Line key={`${k}-${i}`} x1={x} y1={y} x2={x + Math.cos(a) * 70} y2={y + Math.sin(a) * 70} stroke={c} strokeWidth={i % 2 ? 0.8 : 2} />;
        }),
      ).concat([<Rect key="b" x={24} y={24} width={152} height={152} fill="none" stroke={c} strokeWidth={1.5} />]);
    case 'shikumen': // Stone blocks laid in courses, like a lane wall.
      return range(14).flatMap((j) =>
        range(8).map((i) => (
          <Rect key={`${i}-${j}`} x={12 + i * 26 + (j % 2) * 13 - 13} y={12 + j * 13} width={24} height={11} rx={1.5} fill="none" stroke={c} strokeWidth={1} />
        )),
      );
    case 'summernight': // A woven bamboo mat, and a moon.
      return (
        <G>
          {range(30).map((i) => <Line key={`h${i}`} x1={12} y1={12 + i * 6} x2={188} y2={12 + i * 6} stroke={c} strokeWidth={i % 2 ? 0.6 : 1.6} />)}
          {range(15).map((i) => <Line key={`v${i}`} x1={12 + i * 12} y1={12} x2={12 + i * 12} y2={188} stroke={c} strokeWidth={0.5} />)}
          <Circle cx={160} cy={40} r={14} fill={c} />
        </G>
      );
    case 'eightimmortals': // Auspicious clouds (祥云) drifting across.
      return [[40, 40], [130, 35], [75, 95], [160, 110], [35, 150], [120, 165]].map(([x = 0, y = 0], i) => (
        <Path
          key={i}
          d={`M${x - 22} ${y} q0 -10 10 -10 q2 -10 12 -8 q8 -8 16 0 q10 -2 10 8 q8 4 0 10 z M${x - 6} ${y - 4} a4 4 0 1 1 6 0`}
          fill="none"
          stroke={c}
          strokeWidth={1.4}
        />
      ));
    case 'fourbeauties': // Plum blossoms on a branch.
      return (
        <G>
          <Path d="M10 175 Q60 140 90 120 T150 60 T195 20" fill="none" stroke={c} strokeWidth={2.5} />
          <Path d="M90 120 Q80 90 60 80" fill="none" stroke={c} strokeWidth={1.5} />
          <Path d="M150 60 Q170 80 175 100" fill="none" stroke={c} strokeWidth={1.5} />
          {[[40, 152, 6], [90, 120, 7], [60, 80, 5], [120, 95, 6], [150, 60, 7], [175, 100, 5], [185, 25, 5], [25, 60, 4], [140, 160, 5]].map(([x, y, r], i) =>
            blossom(x!, y!, r!, c, `b${i}`),
          )}
        </G>
      );
    case 'tangpoets': // Ink mountains and a line of verse.
      return (
        <G>
          <Polyline points="12,170 40,130 60,150 90,105 120,150 140,128 188,172" fill="none" stroke={c} strokeWidth={2} />
          <Polyline points="12,182 50,158 80,176 120,150 160,178 188,165" fill="none" stroke={c} strokeWidth={1} />
          <Circle cx={45} cy={45} r={11} fill="none" stroke={c} strokeWidth={1.5} />
          {'床前明月光'.split('').map((ch, i) => (
            <SvgText key={i} x={168} y={34 + i * 15} fontSize={12} fill={c} textAnchor="middle">{ch}</SvgText>
          ))}
        </G>
      );
    case 'strangetales': // Paper lanterns, a crescent moon and drifting wisps.
      return (
        <G>
          {[[35, 30], [100, 22], [165, 30]].map(([x = 0, y = 0], i) => (
            <G key={i}>
              <Line x1={x} y1={12} x2={x} y2={y - 8} stroke={c} strokeWidth={0.8} />
              <Ellipse cx={x} cy={y} rx={8} ry={10} fill={c} />
              <Line x1={x} y1={y + 10} x2={x} y2={y + 17} stroke={c} strokeWidth={1} />
            </G>
          ))}
          <Path d="M150 150 a22 22 0 1 0 22 30 a17 17 0 1 1 -22 -30 z" fill={c} />
          {[[40, 120], [70, 165], [120, 140]].map(([x = 0, y = 0], i) => (
            <Path key={`w${i}`} d={`M${x} ${y} q10 -12 20 0 t20 0`} fill="none" stroke={c} strokeWidth={1.4} />
          ))}
        </G>
      );
  }
}
