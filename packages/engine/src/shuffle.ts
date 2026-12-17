/** Seeded shuffle of the wall. See ADR 0010. The engine never creates randomness. */
import { allTiles, type TileId } from './tiles.js';

/** xoshiro128** seeded from 16 bytes. Deterministic for a given seed. */
export function rng(seed: Uint8Array): () => number {
  if (seed.length < 16) throw new Error('Seed must be at least 16 bytes.');
  const view = new DataView(seed.buffer, seed.byteOffset, 16);
  let a = view.getUint32(0), b = view.getUint32(4), c = view.getUint32(8), d = view.getUint32(12);
  if ((a | b | c | d) === 0) a = 1;
  const rotl = (x: number, k: number) => (x << k) | (x >>> (32 - k));
  return () => {
    const result = Math.imul(rotl(Math.imul(b, 5), 7), 9) >>> 0;
    const t = b << 9;
    c ^= a; d ^= b; b ^= c; a ^= d; c ^= t; d = rotl(d, 11);
    return result / 4294967296;
  };
}

/** Fisher-Yates over the 144 tiles. */
export function shuffle(seed: Uint8Array): TileId[] {
  const wall = allTiles();
  const next = rng(seed);
  for (let i = wall.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [wall[i], wall[j]] = [wall[j]!, wall[i]!];
  }
  return wall;
}

/** A seed from a hex string (32 hex chars), handy for tests and replays. */
export function seedFromHex(hex: string): Uint8Array {
  const out = new Uint8Array(16);
  for (let i = 0; i < 16; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2) || '0', 16);
  return out;
}
