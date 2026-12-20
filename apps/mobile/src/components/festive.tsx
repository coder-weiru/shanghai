/**
 * Theme art drawn over the avatars and the table (Wei Ru, Dec 19: "Christmas theme, the avatar wears Santa hats and
 * scarves, table be decorated with Christmas clothes"). Ported from 80 Points' festive.tsx and holidays.tsx, with a
 * square Christmas tablecloth for this game's table. 春节 and Mid-Autumn get their own hats, scarves and table things.
 */
import { Circle, ClipPath, Defs, Ellipse, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

export const XMAS = { red: '#d62f3a', redDark: '#9e1b26', green: '#1f7a3d', greenDark: '#145228', gold: '#f2c14e', snow: '#ffffff' };
export type Holiday = 'spring' | 'midautumn';
export const SPRING = { red: '#d42a2a', redDark: '#8e1010', gold: '#f5c542' };
export const MOON = { gold: '#ffe08a', night: '#1f2a5a', rabbit: '#fbf8f2' };

function star(x: number, y: number, outer: number, inner: number): string {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? inner : outer;
    d += `${i ? 'L' : 'M'}${(x + rr * Math.cos(a)).toFixed(2)} ${(y + rr * Math.sin(a)).toFixed(2)} `;
  }
  return `${d}Z`;
}

/** A floppy Santa hat over the top of a figure's head, in the 64×56 head box. */
export function SantaHat() {
  return (
    <G>
      <Path d="M15 19 C16 8 27 1 40 2 C49 3 54 8 56 15 L52 16 C50 11 46 9 42 10 C46 13 48 16 49 19 Z" fill={XMAS.red} />
      <Path d="M22 16 C25 9 32 5 40 4" stroke={XMAS.redDark} strokeWidth={1.4} fill="none" opacity={0.5} strokeLinecap="round" />
      <Rect x={12} y={15} width={40} height={7} rx={3.5} fill={XMAS.snow} stroke="#dfe6ee" strokeWidth={0.8} />
      <Circle cx={55} cy={16} r={4.4} fill={XMAS.snow} stroke="#dfe6ee" strokeWidth={0.8} />
    </G>
  );
}

/** A knitted scarf round a figure's neck, in the 64×36 body box. Green for even seats, red for odd. */
export function Scarf({ seat = 0 }: { seat?: number }) {
  const main = seat % 2 ? XMAS.red : XMAS.green;
  const stripe = seat % 2 ? XMAS.snow : XMAS.red;
  return (
    <G>
      <Path d="M16 5 Q32 13 48 5 L49 11 Q32 19 15 11 Z" fill={main} />
      <Path d="M24 9.6 L24 15.4 M32 11 L32 17 M40 9.6 L40 15.4" stroke={stripe} strokeWidth={2.2} />
      <Path d="M37 13 L44 13 L45 28 L38 28 Z" fill={main} />
      <Path d="M37.6 18 L44.4 18 M38 23 L44.8 23" stroke={stripe} strokeWidth={2} />
      <Path d="M38 28 L38 31 M40 28 L40 31.5 M42 28 L42 31 M44 28 L44.5 31.5" stroke={main} strokeWidth={1.2} strokeLinecap="round" />
    </G>
  );
}

/** A holly wreath around the tablecloth, centred at c, for the table's 200×200 box. */
export function HollyWreath({ c, r }: { c: number; r: number }) {
  const n = 22;
  return (
    <G>
      <Circle cx={c} cy={c} r={r} fill="none" stroke={XMAS.greenDark} strokeWidth={4} strokeOpacity={0.6} />
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        const x = c + r * Math.cos(a);
        const y = c + r * Math.sin(a);
        const deg = (a * 180) / Math.PI;
        return (
          <G key={i} transform={`rotate(${deg + 90} ${x} ${y})`}>
            <Path
              d={`M${x - 6} ${y} Q${x - 4.5} ${y - 2.6} ${x - 3} ${y - 1.4} Q${x - 1.5} ${y - 3.4} ${x} ${y - 1.6} Q${x + 1.5} ${y - 3.4} ${x + 3} ${y - 1.4} Q${x + 4.5} ${y - 2.6} ${x + 6} ${y} Q${x + 4.5} ${y + 2.6} ${x + 3} ${y + 1.4} Q${x + 1.5} ${y + 3.4} ${x} ${y + 1.6} Q${x - 1.5} ${y + 3.4} ${x - 3} ${y + 1.4} Q${x - 4.5} ${y + 2.6} ${x - 6} ${y} Z`}
              fill={i % 2 ? XMAS.green : '#2e9450'}
              stroke={XMAS.greenDark}
              strokeWidth={0.5}
            />
            {i % 2 === 0 && (
              <G>
                <Circle cx={x - 1.3} cy={y - 3.4} r={1.6} fill={XMAS.red} />
                <Circle cx={x + 1.4} cy={y - 3.6} r={1.6} fill={XMAS.red} />
                <Circle cx={x} cy={y - 5.4} r={1.6} fill={XMAS.red} />
              </G>
            )}
          </G>
        );
      })}
    </G>
  );
}

/** A poinsettia: five red bracts, five smaller ones between, and a gold centre. */
export function Poinsettia({ x, y, r = 9 }: { x: number; y: number; r?: number }) {
  const bract = (len: number, w: number) => `M0 0 Q${w} ${-len * 0.45} 0 ${-len} Q${-w} ${-len * 0.45} 0 0 Z`;
  return (
    <G transform={`translate(${x} ${y})`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Path key={`g${i}`} d={bract(r * 1.05, r * 0.32)} fill={XMAS.green} transform={`rotate(${i * 72 + 36})`} />
      ))}
      {Array.from({ length: 5 }, (_, i) => (
        <Path key={`r${i}`} d={bract(r, r * 0.38)} fill={XMAS.red} stroke={XMAS.redDark} strokeWidth={0.4} transform={`rotate(${i * 72})`} />
      ))}
      {Array.from({ length: 5 }, (_, i) => (
        <Path key={`s${i}`} d={bract(r * 0.62, r * 0.26)} fill="#e8414c" transform={`rotate(${i * 72 + 36})`} />
      ))}
      {[[-1, -1], [1, -1], [0, 1.2], [-1.3, 0.6], [1.3, 0.6]].map(([dx, dy], i) => (
        <Circle key={i} cx={dx! * r * 0.12} cy={dy! * r * 0.12} r={r * 0.09} fill={XMAS.gold} stroke="#b8860b" strokeWidth={0.3} />
      ))}
    </G>
  );
}

/** A red silk scarf with gold coins (春节) or a soft yellow one with a moon (Mid-Autumn), in the 64×36 body box. */
export function HolidayScarf({ kind }: { kind: Holiday }) {
  const main = kind === 'spring' ? SPRING.red : '#f2c45a';
  const trim = kind === 'spring' ? SPRING.gold : '#fff6d8';
  return (
    <G>
      <Path d="M16 5 Q32 13 48 5 L49 11 Q32 19 15 11 Z" fill={main} />
      <Path d="M16 9.5 Q32 17 48 9.5" stroke={trim} strokeWidth={1} fill="none" />
      <Path d="M37 13 L44 13 L45 27 L38 27 Z" fill={main} />
      {kind === 'spring' ? (
        <G>
          <Circle cx={41.3} cy={20} r={2.4} fill={SPRING.gold} />
          <Rect x={40.5} y={19.2} width={1.6} height={1.6} fill={main} />
        </G>
      ) : (
        <Path d="M42.5 17.5 a3 3 0 1 0 0 5 a2.3 2.3 0 1 1 0 -5 Z" fill={trim} />
      )}
      <Path d="M38 27 L38 30.5 M40 27 L40 31 M42 27 L42 30.5 M44 27 L44.5 31" stroke={trim} strokeWidth={1.1} strokeLinecap="round" />
    </G>
  );
}

/** A small hat for the head (64×56 box): a red cap with a gold 福 (春节), or a rabbit-ear headband (Mid-Autumn). */
export function HolidayHat({ kind }: { kind: Holiday }) {
  if (kind === 'spring') {
    return (
      <G>
        <Path d="M17 17 Q18 5 32 4 Q46 5 47 17 Z" fill={SPRING.red} />
        <Rect x={15} y={15} width={34} height={5} rx={2.5} fill={SPRING.gold} />
        <Circle cx={32} cy={4} r={3} fill={SPRING.gold} />
        <SvgText x={32} y={14.5} fontSize={8} fontWeight="bold" fill={SPRING.gold} textAnchor="middle">福</SvgText>
      </G>
    );
  }
  return (
    <G>
      <Path d="M14 18 Q32 8 50 18" stroke="#e8e2d6" strokeWidth={2.4} fill="none" />
      <Path d="M22 14 Q16 -4 22 -6 Q28 -4 26 13 Z" fill={MOON.rabbit} stroke="#d8d0c2" strokeWidth={0.8} />
      <Path d="M22.5 11 Q19 -1 22.5 -3 Q25 -1 24.5 11 Z" fill="#f5b8c4" />
      <Path d="M38 13 Q38 -4 44 -5 Q49 -2 42 14 Z" fill={MOON.rabbit} stroke="#d8d0c2" strokeWidth={0.8} />
      <Path d="M39.5 11 Q40 -1 43.5 -2.5 Q46 0 41.5 11 Z" fill="#f5b8c4" />
    </G>
  );
}

/** A diamond of red paper with 福, and a string of firecrackers: for the table's 200×200 box. */
function SpringTable({ c }: { c: number }) {
  return (
    <G>
      <G transform={`translate(${c - 48} ${c - 46}) rotate(45)`}>
        <Rect x={-10} y={-10} width={20} height={20} fill={SPRING.red} stroke={SPRING.gold} strokeWidth={1} />
      </G>
      {/* 福 upside down: 福到了, luck has arrived. */}
      <SvgText x={c - 48} y={c - 50} fontSize={14} fontWeight="bold" fill={SPRING.gold} textAnchor="middle" transform={`rotate(180 ${c - 48} ${c - 46})`}>福</SvgText>
      <G transform={`translate(${c + 44} ${c - 52}) rotate(25)`}>
        <Path d="M0 -4 Q2 4 0 30" stroke="#6b4a2b" strokeWidth={0.8} fill="none" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <G key={i}>
            <Rect x={-4.5} y={i * 5} width={4} height={3.4} rx={0.8} fill={SPRING.red} />
            <Rect x={0.5} y={i * 5 + 2} width={4} height={3.4} rx={0.8} fill={SPRING.red} />
          </G>
        ))}
      </G>
      {/* Two red envelopes. */}
      {[[c + 40, c + 44, -12], [c + 50, c + 40, 10]].map(([x, y, r], i) => (
        <G key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
          <Rect x={-5} y={-7} width={10} height={14} rx={1} fill={SPRING.red} stroke={SPRING.redDark} strokeWidth={0.5} />
          <Circle cx={0} cy={-1} r={2.4} fill={SPRING.gold} />
        </G>
      ))}
    </G>
  );
}

/** A plate of mooncakes and a sprig of osmanthus, for the table's 200×200 box. */
function MidAutumnTable({ c }: { c: number }) {
  return (
    <G>
      <G transform={`translate(${c - 46} ${c + 44})`}>
        <Ellipse cx={0} cy={0} rx={17} ry={12} fill="#f4f1ea" stroke="#c9c2b2" strokeWidth={0.8} />
        {[[-6, -2], [6, -2], [0, 5]].map(([x, y], i) => (
          <G key={i}>
            <Circle cx={x} cy={y} r={5.4} fill="#c98a3c" stroke="#8a5a22" strokeWidth={0.6} />
            <Circle cx={x} cy={y} r={3.2} fill="none" stroke="#e8b56a" strokeWidth={0.6} />
          </G>
        ))}
      </G>
      <G transform={`translate(${c + 48} ${c - 46}) rotate(-30)`}>
        <Path d="M-12 0 Q0 -2 12 0" stroke="#5a4a2a" strokeWidth={0.8} fill="none" />
        {[-9, -4, 1, 6, 10].map((x, i) => (
          <G key={i}>
            <Ellipse cx={x} cy={i % 2 ? 3 : -3} rx={2.6} ry={1.2} fill="#4f7a3a" />
            <Circle cx={x + 1} cy={i % 2 ? -1 : 1} r={1.1} fill="#f2a93b" />
          </G>
        ))}
      </G>
    </G>
  );
}

/**
 * The Christmas tablecloth, for the square table's 200×200 box (cloth from 12 to 186): a red and green tartan,
 * a candy-cane border, a holly wreath with poinsettias, gold stars and snowflakes.
 */
export function ChristmasCloth() {
  const lo = 12;
  const span = 174;
  const bands = [20, 52, 84, 116, 148];
  const c = 100;
  return (
    <G>
      <Defs>
        <ClipPath id="xmasCloth">
          <Rect x={lo} y={lo} width={span} height={span} rx={8} />
        </ClipPath>
      </Defs>
      <G clipPath="url(#xmasCloth)">
        <Rect x={lo} y={lo} width={span} height={span} fill="#b81f2f" />
        {bands.map((b) => (
          <G key={b}>
            <Rect x={b} y={lo} width={12} height={span} fill={XMAS.greenDark} opacity={0.55} />
            <Rect x={lo} y={b} width={span} height={12} fill={XMAS.greenDark} opacity={0.55} />
            <Rect x={b + 5.4} y={lo} width={1.2} height={span} fill="#ffffff" opacity={0.5} />
            <Rect x={lo} y={b + 5.4} width={span} height={1.2} fill="#ffffff" opacity={0.5} />
            <Rect x={b + 22} y={lo} width={0.9} height={span} fill={XMAS.gold} opacity={0.6} />
            <Rect x={lo} y={b + 22} width={span} height={0.9} fill={XMAS.gold} opacity={0.6} />
          </G>
        ))}
        {/* Candy-cane border. */}
        <Rect x={lo + 3} y={lo + 3} width={span - 6} height={span - 6} rx={6} fill="none" stroke="#ffffff" strokeWidth={6} />
        <Rect x={lo + 3} y={lo + 3} width={span - 6} height={span - 6} rx={6} fill="none" stroke={XMAS.red} strokeWidth={6} strokeDasharray="4 4" />
        <Rect x={lo + 7} y={lo + 7} width={span - 14} height={span - 14} rx={4} fill="none" stroke={XMAS.gold} strokeWidth={0.8} />
      </G>
      <G opacity={0.85}>
        <HollyWreath c={c} r={58} />
      </G>
      {[[100, 26], [26, 100], [174, 100], [100, 174]].map(([x = 0, y = 0]) => <Path key={`${x}${y}`} d={star(x, y, 4.6, 2)} fill={XMAS.gold} stroke="#b8860b" strokeWidth={0.4} />)}
      <G stroke="#ffffff" strokeOpacity={0.5} strokeWidth={0.9} strokeLinecap="round">
        {[[58, 52], [142, 56], [54, 146], [146, 142], [100, 60], [100, 140]].map(([x = 0, y = 0]) => (
          <G key={`${x}${y}`}>
            <Line x1={x - 3} y1={y} x2={x + 3} y2={y} />
            <Line x1={x - 1.5} y1={y - 2.6} x2={x + 1.5} y2={y + 2.6} />
            <Line x1={x - 1.5} y1={y + 2.6} x2={x + 1.5} y2={y - 2.6} />
          </G>
        ))}
      </G>
    </G>
  );
}

/** A gold cloud curl (祥云) at (x, y). */
const cloud = (x: number, y: number, r: number, c: string, k: string) => (
  <Path key={k} d={`M${x - r * 1.6} ${y} a${r * 0.6} ${r * 0.6} 0 0 1 ${r * 0.9} ${-r * 0.5} a${r * 0.7} ${r * 0.7} 0 0 1 ${r * 1.3} ${-r * 0.2} a${r * 0.6} ${r * 0.6} 0 0 1 ${r} ${r * 0.7} Z`} fill="none" stroke={c} strokeWidth={0.9} strokeLinecap="round" />
);

/**
 * The 春节 tablecloth, for the 200×200 box (cloth from 12 to 186): deep red with a gold 回纹 key border,
 * gold lucky clouds and coins, and a large faint 福 in the middle.
 */
export function SpringCloth() {
  const lo = 12;
  const span = 174;
  const grid = [34, 66, 98, 130, 162];
  return (
    <G>
      <Defs>
        <ClipPath id="springCloth">
          <Rect x={lo} y={lo} width={span} height={span} rx={8} />
        </ClipPath>
      </Defs>
      <G clipPath="url(#springCloth)">
        <Rect x={lo} y={lo} width={span} height={span} fill="#b3171d" />
        {grid.map((x, i) => grid.map((y, j) => ((i + j) % 2 ? cloud(x, y + 2, 5, SPRING.gold, `c${x}${y}`) : (
          <G key={`k${x}${y}`} opacity={0.75}>
            <Circle cx={x} cy={y} r={3.6} fill="none" stroke={SPRING.gold} strokeWidth={0.8} />
            <Rect x={x - 1.2} y={y - 1.2} width={2.4} height={2.4} fill="none" stroke={SPRING.gold} strokeWidth={0.6} />
          </G>
        ))))}
        {/* 回纹 key border in gold */}
        <Rect x={lo + 3} y={lo + 3} width={span - 6} height={span - 6} rx={6} fill="none" stroke={SPRING.gold} strokeWidth={1.4} />
        <Rect x={lo + 7} y={lo + 7} width={span - 14} height={span - 14} rx={4} fill="none" stroke={SPRING.gold} strokeWidth={3.2} strokeDasharray="3 1.5 1 1.5" opacity={0.85} />
        <SvgText x={100} y={118} fontSize={56} fontWeight="bold" fill={SPRING.gold} opacity={0.14} textAnchor="middle">福</SvgText>
      </G>
    </G>
  );
}

/**
 * The Mid-Autumn tablecloth, for the 200×200 box: night blue with a large pale full moon, the jade rabbit,
 * stars, osmanthus sprigs and a silver cloud border.
 */
export function MoonCloth() {
  const lo = 12;
  const span = 174;
  return (
    <G>
      <Defs>
        <ClipPath id="moonCloth">
          <Rect x={lo} y={lo} width={span} height={span} rx={8} />
        </ClipPath>
      </Defs>
      <G clipPath="url(#moonCloth)">
        <Rect x={lo} y={lo} width={span} height={span} fill={MOON.night} />
        <Circle cx={100} cy={100} r={44} fill={MOON.gold} opacity={0.16} />
        <Circle cx={100} cy={100} r={34} fill={MOON.gold} opacity={0.18} />
        {/* The jade rabbit, sitting on the moon */}
        <G opacity={0.3} transform="translate(112 112)">
          <Ellipse cx={0} cy={0} rx={7} ry={5.4} fill={MOON.rabbit} />
          <Circle cx={-6} cy={-4} r={3.4} fill={MOON.rabbit} />
          <Ellipse cx={-8} cy={-10} rx={1.2} ry={4} fill={MOON.rabbit} transform="rotate(-15 -8 -10)" />
          <Ellipse cx={-5} cy={-10.5} rx={1.2} ry={4} fill={MOON.rabbit} transform="rotate(10 -5 -10.5)" />
        </G>
        {[[30, 40], [168, 36], [46, 160], [158, 150], [100, 30], [28, 104], [172, 98], [100, 172], [62, 66], [140, 64], [64, 138], [138, 140]].map(([x = 0, y = 0], i) => (
          <Circle key={i} cx={x} cy={y} r={i % 3 ? 0.9 : 1.4} fill="#ffffff" opacity={0.7} />
        ))}
        {[[50, 48, 30], [150, 152, 210], [150, 48, 150], [50, 152, -30]].map(([x = 0, y = 0, a = 0], i) => (
          <G key={`o${i}`} transform={`translate(${x} ${y}) rotate(${a})`} opacity={0.75}>
            <Path d="M-10 0 Q0 -2 10 0" stroke="#7a6a3a" strokeWidth={0.7} fill="none" />
            {[-7, -2, 3, 8].map((dx, j) => (
              <G key={j}>
                <Ellipse cx={dx} cy={j % 2 ? 2.4 : -2.4} rx={2.2} ry={1} fill="#4f7a3a" />
                <Circle cx={dx + 1} cy={j % 2 ? -0.8 : 0.8} r={0.9} fill="#f2a93b" />
              </G>
            ))}
          </G>
        ))}
        <Rect x={lo + 3} y={lo + 3} width={span - 6} height={span - 6} rx={6} fill="none" stroke="#d9dde8" strokeWidth={1.2} opacity={0.7} />
        {[30, 70, 110, 150].map((x) => cloud(x + 8, lo + 12, 4, '#d9dde8', `t${x}`))}
        {[30, 70, 110, 150].map((x) => cloud(x + 8, lo + span - 6, 4, '#d9dde8', `b${x}`))}
      </G>
    </G>
  );
}

/** A poinsettia in a red foil pot with a gold band, standing at (0, 0) on its base. */
function PottedPoinsettia() {
  return (
    <G>
      <Ellipse cx={0} cy={1} rx={9} ry={2.4} fill="#000000" opacity={0.25} />
      <Path d="M-7 -10 L7 -10 L5.2 0 L-5.2 0 Z" fill={XMAS.red} stroke={XMAS.redDark} strokeWidth={0.6} />
      <Rect x={-7.6} y={-11.5} width={15.2} height={3} rx={1} fill={XMAS.gold} stroke="#b8860b" strokeWidth={0.4} />
      <Path d="M-2 -8 L0 -4 L2 -8" stroke="#ffffff" strokeOpacity={0.5} strokeWidth={0.6} fill="none" />
      <Poinsettia x={0} y={-17} r={9} />
    </G>
  );
}

/** A fanned stack of red packets (红包) with gold 福 coins, standing at (0, 0). */
function RedPackets() {
  const packets: [number, number, number][] = [[-8, -2, -24], [-3, -5, -8], [3, -5, 8], [8, -2, 24], [0, 0, 0]];
  return (
    <G>
      <Ellipse cx={0} cy={2} rx={13} ry={2.6} fill="#000000" opacity={0.25} />
      {packets.map(([x, y, a], i) => (
        <G key={i} transform={`translate(${x} ${y}) rotate(${a})`}>
          <Rect x={-5} y={-15} width={10} height={15} rx={1} fill={SPRING.red} stroke={SPRING.redDark} strokeWidth={0.5} />
          <Path d="M-5 -15 L0 -11 L5 -15" fill="none" stroke={SPRING.redDark} strokeWidth={0.5} />
          <Circle cx={0} cy={-7} r={2.8} fill={SPRING.gold} stroke="#b8860b" strokeWidth={0.4} />
          <SvgText x={0} y={-5.8} fontSize={3.4} fontWeight="bold" fill={SPRING.redDark} textAnchor="middle">福</SvgText>
        </G>
      ))}
    </G>
  );
}

/** A teapot and cup with a plate of two mooncakes, standing at (0, 0). */
function TeaSet() {
  return (
    <G>
      <Ellipse cx={0} cy={1} rx={16} ry={3.2} fill="#000000" opacity={0.25} />
      {/* Teapot */}
      <Path d="M-14 -6 Q-19 -10 -17 -15" stroke="#7a4b2a" strokeWidth={1.8} fill="none" strokeLinecap="round" />
      <Path d="M-2 -10 Q2 -8 0 -4" stroke="#7a4b2a" strokeWidth={1.6} fill="none" />
      <Ellipse cx={-8} cy={-7} rx={7} ry={6} fill="#9c5a32" stroke="#6b3a1e" strokeWidth={0.6} />
      <Ellipse cx={-8} cy={-12.6} rx={3.6} ry={1.4} fill="#7a4b2a" />
      <Circle cx={-8} cy={-14.4} r={1.1} fill="#7a4b2a" />
      <Path d="M-11 -9 Q-8 -10.5 -5 -9" stroke="#e8c39a" strokeOpacity={0.6} strokeWidth={0.6} fill="none" />
      {/* Cup */}
      <Path d="M-1 -5 L5 -5 L4 0 L0 0 Z" fill="#f4f1ea" stroke="#c9c2b2" strokeWidth={0.5} />
      <Rect x={-1} y={-5.4} width={6} height={1} fill="#4f7a3a" opacity={0.7} />
      {/* Plate of mooncakes */}
      <Ellipse cx={10} cy={-1} rx={7.5} ry={2.6} fill="#f4f1ea" stroke="#c9c2b2" strokeWidth={0.5} />
      {[[7.5, -3.4], [12.5, -3.4]].map(([x, y], i) => (
        <G key={i}>
          <Ellipse cx={x} cy={y} rx={2.9} ry={2} fill="#c98a3c" stroke="#8a5a22" strokeWidth={0.4} />
          <Ellipse cx={x} cy={y} rx={1.6} ry={1} fill="none" stroke="#e8b56a" strokeWidth={0.4} />
        </G>
      ))}
    </G>
  );
}

/**
 * The holiday's decoration at the table's four corners (Wei Ru, Dec 19): potted poinsettias for Christmas,
 * fanned red packets for 春节, tea sets with mooncakes for Mid-Autumn. For the 200×200 box.
 */
export function CornerDecor({ theme }: { theme: 'christmas' | 'chinesenewyear' | 'midautumn' }) {
  const spots: [number, number, number][] = [[16, 20, -1], [184, 20, 1], [16, 192, -1], [184, 192, 1]];
  return (
    <G>
      {spots.map(([x, y, side], i) => (
        <G key={i} transform={`translate(${x} ${y})`}>
          {theme === 'christmas' && <PottedPoinsettia />}
          {theme === 'chinesenewyear' && <RedPackets />}
          {theme === 'midautumn' && <G transform={`scale(${side} 1)`}><TeaSet /></G>}
        </G>
      ))}
    </G>
  );
}

/** What 春节 or Mid-Autumn puts on the table, for the 200×200 box. */
export function HolidayTable({ kind }: { kind: Holiday }) {
  return kind === 'spring' ? <SpringTable c={100} /> : <MidAutumnTable c={100} />;
}
