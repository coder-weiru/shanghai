import { describe, expect, it } from 'vitest';
import { parseClientMessage, publicEvent } from '../src/index.js';

describe('Client messages', () => {
  it('parses game actions', () => {
    expect(parseClientMessage(JSON.stringify({ t: 'discard', tile: 12, ready: true }))).toMatchObject({ t: 'discard', tile: 12, ready: true });
    expect(parseClientMessage(JSON.stringify({ t: 'claim', claim: { type: 'chow', tiles: [1, 5] } }))).not.toBeNull();
    expect(parseClientMessage(JSON.stringify({ t: 'config', world: 'oldshanghai', reservedTiles: 16 }))).not.toBeNull();
  });
  it('rejects bad tiles, unknown worlds and junk', () => {
    expect(parseClientMessage(JSON.stringify({ t: 'discard', tile: 144 }))).toBeNull();
    expect(parseClientMessage(JSON.stringify({ t: 'config', world: 'zodiac' }))).toBeNull();
    expect(parseClientMessage('nope')).toBeNull();
  });
});

describe('Public events', () => {
  it("hides other players' draws and concealed kongs, and who answered a claim", () => {
    expect(publicEvent({ type: 'Drew', seat: 1, tile: 40, replacement: false }, 2)).toEqual({ type: 'Drew', seat: 1 });
    expect(publicEvent({ type: 'Drew', seat: 1, tile: 40, replacement: false }, 1)).toEqual({ type: 'Drew', seat: 1, tile: 40 });
    expect(publicEvent({ type: 'KongDeclared', seat: 1, kind: 4, how: 'concealed' }, 2)).toEqual({ type: 'KongDeclared', seat: 1, meld: 'kong' });
    expect(publicEvent({ type: 'ClaimAnswered', seat: 1, answer: 'pass' }, 2)).toEqual({ type: 'ClaimAnswered' });
  });
});
