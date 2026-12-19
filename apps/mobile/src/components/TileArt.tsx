/**
 * Traditional tile faces drawn in SVG (Wei Ru, Dec 19): 筒 as real circles and 条 as bamboo sticks, in the standard
 * layouts, with a bird on 1条. Drawn in a 30×40 box. The ink colours come from the world's tile style.
 */
import { Circle, Ellipse, G, Line, Path, Rect, Svg } from 'react-native-svg';

type Inks = { blue: string; green: string; red: string };

/** One 筒 circle: a coloured ring, a white ring, and a centre with a dot. */
function Dot({ x, y, r, c }: { x: number; y: number; r: number; c: string }) {
  return (
    <G>
      <Circle cx={x} cy={y} r={r} fill={c} />
      <Circle cx={x} cy={y} r={r * 0.72} fill="#fffdf6" />
      <Circle cx={x} cy={y} r={r * 0.5} fill="none" stroke={c} strokeWidth={r * 0.18} strokeDasharray={`${r * 0.22} ${r * 0.16}`} />
      <Circle cx={x} cy={y} r={r * 0.22} fill={c} />
    </G>
  );
}

/** The big 1筒: a flower-like medallion. */
function BigDot({ k }: { k: Inks }) {
  return (
    <G>
      <Circle cx={15} cy={20} r={12.5} fill={k.green} />
      <Circle cx={15} cy={20} r={10.6} fill="#fffdf6" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6;
        return <Circle key={i} cx={15 + Math.cos(a) * 8.4} cy={20 + Math.sin(a) * 8.4} r={1.5} fill={k.blue} />;
      })}
      <Circle cx={15} cy={20} r={6} fill={k.red} />
      <Circle cx={15} cy={20} r={4.2} fill="#fffdf6" />
      <Circle cx={15} cy={20} r={2.4} fill={k.blue} />
    </G>
  );
}

const DOTS: Record<number, { p: [number, number][]; c: (k: Inks, i: number) => string; r: number }> = {
  2: { p: [[15, 11], [15, 29]], c: (k, i) => (i ? k.blue : k.green), r: 6.6 },
  3: { p: [[7.5, 8], [15, 20], [22.5, 32]], c: (k, i) => [k.blue, k.red, k.green][i]!, r: 5.6 },
  4: { p: [[8.5, 11], [21.5, 11], [8.5, 29], [21.5, 29]], c: (k, i) => (i === 0 || i === 3 ? k.blue : k.green), r: 5.8 },
  5: { p: [[8, 9], [22, 9], [15, 20], [8, 31], [22, 31]], c: (k, i) => (i === 2 ? k.red : i === 0 || i === 4 ? k.blue : k.green), r: 5.2 },
  6: { p: [[9, 7.5], [21, 7.5], [9, 21], [21, 21], [9, 32.5], [21, 32.5]], c: (k, i) => (i < 2 ? k.green : k.red), r: 5 },
  7: { p: [[6.5, 5.5], [15, 9], [23.5, 12.5], [9, 23], [21, 23], [9, 33.5], [21, 33.5]], c: (k, i) => (i < 3 ? k.green : k.red), r: 4.3 },
  8: { p: [[9, 6], [21, 6], [9, 15.3], [21, 15.3], [9, 24.6], [21, 24.6], [9, 34], [21, 34]], c: (k) => k.blue, r: 4.3 },
  9: { p: [[6.5, 7.5], [15, 7.5], [23.5, 7.5], [6.5, 20], [15, 20], [23.5, 20], [6.5, 32.5], [15, 32.5], [23.5, 32.5]], c: (k, i) => [k.blue, k.red, k.green][Math.floor(i / 3)]!, r: 4.1 },
};

/** One bamboo stick, centred at (x, y), `h` long, optionally tilted. */
function Stick({ x, y, h, c, tilt = 0 }: { x: number; y: number; h: number; c: string; tilt?: number }) {
  const w = 4.6;
  return (
    <G transform={`rotate(${tilt} ${x} ${y})`}>
      <Rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={1.6} fill={c} />
      <Line x1={x} y1={y - h / 2 + 1.2} x2={x} y2={y + h / 2 - 1.2} stroke="#fffdf6" strokeWidth={0.5} opacity={0.4} />
      <Rect x={x - w / 2 - 0.4} y={y - 0.6} width={w + 0.8} height={1.2} rx={0.6} fill={c} stroke="#fffdf6" strokeWidth={0.35} />
      <Rect x={x - w / 2 - 0.3} y={y - h / 2} width={w + 0.6} height={0.9} rx={0.4} fill={c} />
      <Rect x={x - w / 2 - 0.3} y={y + h / 2 - 0.9} width={w + 0.6} height={0.9} rx={0.4} fill={c} />
    </G>
  );
}

const STICKS: Record<number, { s: [number, number, number?][]; red?: number[]; h: number }> = {
  2: { s: [[15, 11], [15, 29]], h: 14 },
  3: { s: [[15, 11], [9, 29], [21, 29]], h: 14 },
  4: { s: [[9, 11], [21, 11], [9, 29], [21, 29]], h: 14 },
  5: { s: [[7.5, 11], [22.5, 11], [15, 20], [7.5, 29], [22.5, 29]], red: [2], h: 14 },
  6: { s: [[7, 11], [15, 11], [23, 11], [7, 29], [15, 29], [23, 29]], h: 14 },
  7: { s: [[15, 7], [7, 20], [15, 20], [23, 20], [7, 33], [15, 33], [23, 33]], red: [0], h: 10.5 },
  8: { s: [[7, 11, 18], [12, 11, -18], [18, 11, 18], [23, 11, -18], [7, 29, -18], [12, 29, 18], [18, 29, -18], [23, 29, 18]], h: 14 },
  9: { s: [[7, 7], [15, 7], [23, 7], [7, 20], [15, 20], [23, 20], [7, 33], [15, 33], [23, 33]], red: [1, 4, 7], h: 10.5 },
};

/** 1条: a little bird (幺鸡) on a bamboo stem. */
function Bird({ k }: { k: Inks }) {
  return (
    <G>
      {/* Tail feathers. */}
      <Path d="M12 25 Q3 30 4 38 Q9 33 13 30 Z" fill={k.green} />
      <Path d="M13 26 Q8 34 11 39 Q14 33 15 29 Z" fill={k.blue} />
      <Path d="M14 27 Q14 35 18 38 Q18 32 17 28 Z" fill={k.red} />
      {/* Body, wing and head. */}
      <Ellipse cx={16} cy={20} rx={7} ry={8.5} fill={k.green} />
      <Path d="M13 16 Q20 17 20 25 Q15 24 13 16 Z" fill={k.blue} />
      <Circle cx={18} cy={9.5} r={4.6} fill={k.green} />
      <Path d="M22 8.5 L27 10 L22 11.5 Z" fill={k.red} />
      <Circle cx={19.4} cy={8.6} r={1.1} fill="#fffdf6" />
      <Circle cx={19.6} cy={8.6} r={0.55} fill="#1b1b1b" />
      <Path d="M15 5.5 Q16 1.5 19 2.5 Q17 4 18 5.2 Z" fill={k.red} />
      {/* Legs. */}
      <Line x1={15} y1={28} x2={14} y2={33} stroke={k.red} strokeWidth={0.9} />
      <Line x1={18} y1={28} x2={19} y2={33} stroke={k.red} strokeWidth={0.9} />
    </G>
  );
}

export function SuitArt({ suit, rank, inks, width, height }: { suit: 1 | 2; rank: number; inks: Inks; width: number; height: number }) {
  let art;
  if (suit === 2) {
    if (rank === 1) art = <BigDot k={inks} />;
    else {
      const d = DOTS[rank]!;
      art = d.p.map(([x, y], i) => <Dot key={i} x={x} y={y} r={d.r} c={d.c(inks, i)} />);
    }
  } else if (rank === 1) art = <Bird k={inks} />;
  else {
    const b = STICKS[rank]!;
    art = b.s.map(([x, y, t], i) => <Stick key={i} x={x} y={y} h={b.h} tilt={t ?? 0} c={b.red?.includes(i) ? inks.red : inks.green} />);
  }
  return (
    <Svg width={width} height={height} viewBox="0 0 30 40">
      {art}
    </Svg>
  );
}
