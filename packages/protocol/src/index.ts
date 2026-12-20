/**
 * Messages between the app and a table's room: JSON text frames over one WebSocket per phone per table.
 * See docs/design/protocol.md and ADR 0009.
 */
import { z } from 'zod';
import type { Event, FinishedHand, Kind, RulesConfig, Seat, SeatView, TileId } from '@shanghai/engine';

export const PROTOCOL_VERSION = 1;

const seat = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);
const tile = z.number().int().min(0).max(143);
const kind = z.number().int().min(0).max(33);
const rid = { rid: z.string().max(64).optional() };

/** Worlds and themes (SPEC.md "Worlds and themes", ADR 0018). The engine never sees them. */
export const WORLD_IDS = [
  'classic', 'foursymbols', 'oldshanghai', 'shikumen', 'summernight', 'eightimmortals', 'fourbeauties', 'tangpoets', 'strangetales',
] as const;
export type WorldId = (typeof WORLD_IDS)[number];
export const THEME_CHOICES = ['auto', 'everyday', 'christmas', 'chinesenewyear', 'midautumn'] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number];
export type TableLook = { world: WorldId; theme: ThemeChoice };

/** Each world has nine figures (Wei Ru, Dec 20); a player picks one by its slot. Bots take the rest. */
export const FIGURE_SLOTS = 9;

/** How many ready-made lines and emoji each world has (the app holds the words and pictures). */
export const QUICK_LINE_COUNT = 12;
export const EMOJI_COUNT = 16;
/** How a player sounds on every phone: a man's or woman's voice (or one to fit the figure), and a pitch. */
export const VOICE_KINDS = ['auto', 'man', 'woman'] as const;
export const VOICE_PITCHES = ['low', 'normal', 'high'] as const;
/** Speaking styles (Wei Ru, Dec 20: more kinds of voices). 'auto' picks one to fit the figure. */
export const VOICE_STYLES = ['auto', 'steady', 'brisk', 'elder', 'lively', 'gentle', 'showy'] as const;
export type VoiceChoice = { kind: (typeof VOICE_KINDS)[number]; pitch: (typeof VOICE_PITCHES)[number]; style?: (typeof VOICE_STYLES)[number] };
export const SAY_INTERVAL_MS = 2000;
export const REACT_INTERVAL_MS = 700;

/** The rules the lobby can change (ADR 0012); everything else comes from the preset. */
export type LobbyRules = Pick<RulesConfig, 'preset' | 'leziCap' | 'liability' | 'reservedTiles' | 'robKong' | 'startingChips' | 'whenBroke'>;
/** The starting stacks the lobby offers. Play chips only: no real value. */
export const CHIP_CHOICES = [500, 1000, 2000, 5000] as const;
export const DEFAULT_LOBBY_RULES: LobbyRules = { preset: 'qinghunpeng', leziCap: 1, liability: 'big', reservedTiles: 0, robKong: true, startingChips: 1000, whenBroke: 'end' };

const claim = z.discriminatedUnion('type', [
  z.object({ type: z.literal('win') }),
  z.object({ type: z.literal('kong') }),
  z.object({ type: z.literal('pung') }),
  z.object({ type: z.literal('chow'), tiles: z.tuple([tile, tile]) }),
]);

export const ClientMessage = z.discriminatedUnion('t', [
  z.object({ t: z.literal('hello'), v: z.number().int(), token: z.string().min(16).max(128), name: z.string().trim().max(24).optional(), ...rid }),
  z.object({ t: z.literal('sit'), seat, ...rid }),
  z.object({ t: z.literal('figure'), slot: z.number().int().min(0).max(FIGURE_SLOTS - 1), ...rid }),
  z.object({ t: z.literal('rename'), name: z.string().trim().max(24), ...rid }),
  z.object({ t: z.literal('swap'), a: seat, b: seat, ...rid }),
  z.object({ t: z.literal('addBots'), ...rid }),
  z.object({ t: z.literal('removeBots'), ...rid }),
  z.object({
    t: z.literal('config'),
    preset: z.enum(['qinghunpeng', 'qiaoma']).optional(),
    leziCap: z.union([z.literal(1), z.literal(2)]).optional(),
    liability: z.enum(['big', 'small']).optional(),
    reservedTiles: z.union([z.literal(0), z.literal(16)]).optional(),
    robKong: z.boolean().optional(),
    startingChips: z.union([z.literal(500), z.literal(1000), z.literal(2000), z.literal(5000)]).optional(),
    whenBroke: z.enum(['end', 'play-on']).optional(),
    world: z.enum(WORLD_IDS).optional(),
    theme: z.enum(THEME_CHOICES).optional(),
    ...rid,
  }),
  z.object({ t: z.literal('start'), ...rid }),
  z.object({ t: z.literal('nextHand'), ...rid }),
  z.object({ t: z.literal('discard'), tile, ready: z.boolean().optional(), ...rid }),
  z.object({ t: z.literal('kong'), kind, ...rid }),
  z.object({ t: z.literal('selfWin'), ...rid }),
  z.object({ t: z.literal('claim'), claim, ...rid }),
  z.object({ t: z.literal('pass'), ...rid }),
  z.object({ t: z.literal('autoPass'), on: z.boolean(), ...rid }),
  z.object({ t: z.literal('say'), line: z.number().int().min(0).max(QUICK_LINE_COUNT - 1), ...rid }),
  z.object({ t: z.literal('react'), emoji: z.number().int().min(0).max(EMOJI_COUNT - 1), ...rid }),
  z.object({ t: z.literal('voice'), kind: z.enum(VOICE_KINDS), pitch: z.enum(VOICE_PITCHES), style: z.enum(VOICE_STYLES).optional(), ...rid }),
  z.object({ t: z.literal('pause'), ...rid }),
  z.object({ t: z.literal('resume'), ...rid }),
  z.object({ t: z.literal('abandon'), ...rid }),
]);
export type ClientMessage = z.infer<typeof ClientMessage>;

/** Parses one text frame. Returns null for anything that isn't a valid message. */
export function parseClientMessage(text: string): ClientMessage | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  const r = ClientMessage.safeParse(raw);
  return r.success ? r.data : null;
}

export type TableStatus = 'lobby' | 'playing' | 'paused' | 'over' | 'abandoned';

export type SeatInfo = { seat: Seat; name: string | null; connected: boolean; figure: number | null; bot?: boolean; autoPass?: boolean; voice?: VoiceChoice };

export type TableView = {
  code: string;
  you: Seat;
  status: TableStatus;
  creatorSeat: Seat;
  rules: LobbyRules;
  look: TableLook;
  seats: SeatInfo[];
  /** Who paused the game, while it is paused. Any seated player may pause or resume. */
  pausedBy?: Seat;
  game?: SeatView;
  /** Milliseconds until the open claim window closes at the latest; the same for every seat. */
  claimMsLeft?: number;
};

/** A table's finished hands, for the history screen. Only a player seated at the table may fetch it. */
export type TableHistory = {
  code: string;
  you: Seat;
  status: TableStatus;
  rules: LobbyRules;
  look: TableLook;
  seats: { seat: Seat; name: string | null; figure: number | null; bot?: boolean }[];
  scores: number[];
  /** Oldest first. A hand still being played is never included. */
  hands: FinishedHand[];
};

/** The last change, for animation and spoken calls. Hidden tiles are left out. */
export type PublicEvent = { type: Event['type']; seat?: Seat; tile?: TileId; kind?: Kind; meld?: 'chow' | 'pung' | 'kong'; ready?: boolean };

export type ErrorCode =
  | 'BAD_MESSAGE' | 'UNAUTHORIZED' | 'UPGRADE_REQUIRED' | 'TABLE_FULL' | 'RULE' | 'NOT_CREATOR' | 'PAUSED' | 'NOT_NOW' | 'SEAT_TAKEN';

export type ServerMessage =
  | { t: 'welcome'; seat: Seat; isCreator: boolean; v: number }
  | { t: 'view'; seq: number; table: TableView; last?: PublicEvent }
  | { t: 'error'; code: ErrorCode; message: string; rule?: string; rid?: string }
  | { t: 'said'; seat: Seat; line: number }
  | { t: 'reacted'; seat: Seat; emoji: number };

export const CLOSE = { UNAUTHORIZED: 4401, UPGRADE: 4426, RATE: 4429, REPLACED: 4000 } as const;

/** What one seat may learn from an engine event. */
export function publicEvent(e: Event, viewer: Seat): PublicEvent {
  switch (e.type) {
    case 'Drew':
      return e.seat === viewer ? { type: e.type, seat: e.seat, tile: e.tile } : { type: e.type, seat: e.seat };
    case 'FlowerOut':
      return { type: e.type, seat: e.seat, tile: e.tile };
    case 'Discarded':
      return { type: e.type, seat: e.seat, tile: e.tile, ready: e.ready };
    case 'Melded':
      return { type: e.type, seat: e.seat, meld: e.meld.type, kind: e.meld.kind };
    case 'KongDeclared':
      return e.how === 'added' || e.seat === viewer ? { type: e.type, seat: e.seat, kind: e.kind, meld: 'kong' } : { type: e.type, seat: e.seat, meld: 'kong' };
    case 'RobWindow':
      return { type: e.type, seat: e.seat, tile: e.tile };
    case 'Won':
      return { type: e.type, seat: e.wins[0]!.seat, tile: e.wins[0]!.tile };
    case 'ClaimAnswered':
      // Who answered and how stays private until the window closes.
      return { type: e.type };
    default:
      return 'seat' in e && typeof e.seat === 'number' ? { type: e.type, seat: e.seat as Seat } : { type: e.type };
  }
}
