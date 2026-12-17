/** Win shapes: four sets and a pair (3+3+3+3+2), and every way a hand splits into them. See SPEC.md "Winning hands". */
import { isSuitKind, KIND_COUNT, rankOf, type Kind } from './tiles.js';

export type HandSet = { type: 'chow' | 'pung'; kind: Kind }; // a chow's kind is its lowest tile
export type Split = { pair: Kind; sets: HandSet[] };

function findSets(c: number[], need: number, out: HandSet[], acc: HandSet[][]): void {
  let i = 0;
  while (i < KIND_COUNT && c[i] === 0) i++;
  if (i === KIND_COUNT) {
    if (need === 0) acc.push([...out]);
    return;
  }
  if (need === 0) return;
  if (c[i]! >= 3) {
    c[i]! -= 3;
    out.push({ type: 'pung', kind: i });
    findSets(c, need - 1, out, acc);
    out.pop();
    c[i]! += 3;
  }
  if (isSuitKind(i) && rankOf(i) <= 7 && c[i + 1]! > 0 && c[i + 2]! > 0) {
    c[i]!--; c[i + 1]!--; c[i + 2]!--;
    out.push({ type: 'chow', kind: i });
    findSets(c, need - 1, out, acc);
    out.pop();
    c[i]!++; c[i + 1]!++; c[i + 2]!++;
  }
}

/** Every split of the concealed counts into `need` sets plus one pair. Empty if the shape doesn't win. */
export function splits(counts: readonly number[], need: number): Split[] {
  const total = counts.reduce((a, b) => a + b, 0);
  if (total !== need * 3 + 2) return [];
  const c = [...counts];
  const result: Split[] = [];
  for (let k = 0; k < KIND_COUNT; k++) {
    if (c[k]! < 2) continue;
    c[k]! -= 2;
    const acc: HandSet[][] = [];
    findSets(c, need, [], acc);
    for (const sets of acc) result.push({ pair: k, sets });
    c[k]! += 2;
  }
  return result;
}

export const isStandardShape = (counts: readonly number[], need: number): boolean => splits(counts, need).length > 0;
