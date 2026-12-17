/**
 * What each world looks and sounds like (SPEC.md "Worlds and themes"). Pure data, so it can be tested in Node.
 * Classic ships with the game; the other worlds come one per PR (SPEC rules question 16). Their tile styles are
 * already here so the tile component is built for all of them.
 */
import type { WorldId } from '@shanghai/protocol';

export type Lang = 'en' | 'zh';
export type Line = { en: string; zh: string };

/** Ink colours for the tile marks. Shapes never change between worlds; only the inks may shift. */
export type TileStyle = {
  face: string;
  body: string;
  edge: string;
  back: string;
  backMark: string;
  ink: { characters: string; bamboo: string; dots: string; honor: string; red: string; green: string; white: string; flower: string };
  /** The art on the eight flower tiles, in engine order: spring summer autumn winter plum orchid bamboo chrysanthemum. */
  flowers: [string, string, string, string, string, string, string, string];
};

export type Figure = { name: Line; emoji: string; voice: 'male' | 'female' };

export type CallName = 'pung' | 'kong' | 'chow' | 'win' | 'selfWin' | 'ready';
export type ReactionName = 'twoMouths' | 'kongBloom' | 'fedWin' | 'lezi' | 'drawn';

export type World = {
  id: WorldId;
  name: Line;
  emoji: string;
  available: boolean;
  table: string;
  tiles: TileStyle;
  figures: Figure[];
  bot: Figure;
  calls: Record<CallName, Line>;
  nudges: Line[];
  quickLines: Line[];
  reactions: Record<ReactionName, Line>;
};

const INK = { characters: '#1b1b1b', bamboo: '#1d7a3a', dots: '#1f4fa8', honor: '#1b1b1b', red: '#c62828', green: '#1d7a3a', white: '#1f4fa8', flower: '#8a3ea8' };
const TRAD_FLOWERS: TileStyle['flowers'] = ['🌱', '☀️', '🍂', '❄️', '🌸', '🌿', '🎋', '🌼'];

const STYLES: Record<WorldId, TileStyle> = {
  classic: { face: '#fbf6e6', body: '#2e8b6a', edge: '#1c6b4f', back: '#2e8b6a', backMark: '', ink: INK, flowers: TRAD_FLOWERS },
  foursymbols: { face: '#ecebe6', body: '#17234a', edge: '#0d1633', back: '#17234a', backMark: '✦', ink: { ...INK, characters: '#141a33' }, flowers: ['🐉', '🐦', '🐅', '🐢', '⭐', '✨', '🌟', '💫'] },
  oldshanghai: { face: '#f7efd9', body: '#1a1a1a', edge: '#c9a24a', back: '#1a1a1a', backMark: '☀', ink: INK, flowers: ['🌷', '🌹', '🍁', '⛄', '🌸', '🌺', '🎋', '🌼'] },
  shikumen: { face: '#f3e8d2', body: '#7a5234', edge: '#5a3a22', back: '#7a5234', backMark: '⌂', ink: INK, flowers: ['🪴', '🐦', '👕', '🔥', '🌸', '🌿', '🎋', '🌼'] },
  summernight: { face: '#f2ecd0', body: '#9cc59a', edge: '#6f9a6d', back: '#9cc59a', backMark: '#', ink: INK, flowers: ['🍉', '🪭', '🍦', '🦗', '🌙', '💡', '🎋', '🌼'] },
  eightimmortals: { face: '#fbfbf8', body: '#2b6aa8', edge: '#1d4f80', back: '#2b6aa8', backMark: '〰', ink: INK, flowers: ['🗡️', '🦯', '🪷', '🫏', '🪈', '🪇', '🧺', '🪭'] },
  fourbeauties: { face: '#fdfaf6', body: '#e8a0a8', edge: '#c47a84', back: '#e8a0a8', backMark: '◯', ink: INK, flowers: ['🪷', '🌸', '🌕', '🌺', '🌸', '🌿', '🎋', '🌼'] },
  tangpoets: { face: '#f5f0e4', body: '#8fb8a0', edge: '#6a917a', back: '#8fb8a0', backMark: '⛰', ink: { ...INK, characters: '#2a2a2a' }, flowers: ['🌱', '🌧️', '🍂', '❄️', '🌸', '🌿', '🎋', '🌼'] },
  strangetales: { face: '#efe2c4', body: '#6e1a1a', edge: '#4a0f0f', back: '#6e1a1a', backMark: '🏮', ink: INK, flowers: ['🦊', '🏮', '🌿', '🌕', '🌸', '👻', '🎋', '🌼'] },
};

const NAMES: Record<WorldId, [string, string, string]> = {
  classic: ['Classic', '经典', '🀄'],
  foursymbols: ['Four Symbols', '四象', '🐉'],
  oldshanghai: ['Old Shanghai', '老上海', '🌃'],
  shikumen: ['Shikumen Lane', '石库门弄堂', '🏮'],
  summernight: ['Summer Night by the Road', '大热天马路边乘凉', '🍉'],
  eightimmortals: ['Eight Immortals', '八仙过海', '🌊'],
  fourbeauties: ['Four Beauties', '四大美女', '🌙'],
  tangpoets: ['Tang Poets', '唐诗', '📜'],
  strangetales: ['Strange Tales', '聊斋', '🦊'],
};

const l = (en: string, zh: string): Line => ({ en, zh });

const CLASSIC: Omit<World, 'id' | 'name' | 'emoji' | 'tiles'> = {
  available: true,
  table: '#1f5f45',
  figures: [
    { name: l('Panda', '熊猫'), emoji: '🐼', voice: 'male' },
    { name: l('Cat', '小猫'), emoji: '🐱', voice: 'female' },
    { name: l('Tiger', '老虎'), emoji: '🐯', voice: 'male' },
    { name: l('Rabbit', '兔子'), emoji: '🐰', voice: 'female' },
    { name: l('Carp', '锦鲤'), emoji: '🐟', voice: 'female' },
    { name: l('Rooster', '公鸡'), emoji: '🐓', voice: 'male' },
  ],
  bot: { name: l('Robot', '机器人'), emoji: '🤖', voice: 'male' },
  calls: {
    pung: l('Pung!', '碰!'),
    kong: l('Kong!', '杠!'),
    chow: l('Chow!', '吃!'),
    win: l('Mahjong!', '胡了!'),
    selfWin: l('Self-drawn!', '自摸!'),
    ready: l('Knock! I’m ready.', '敲!'),
  },
  nudges: [
    l('Tick tock, the tiles are getting cold!', '快点呀，牌都凉了！'),
    l('Still thinking? Even the panda has woken up.', '还在想？熊猫都睡醒了。'),
    l('Any tile will do. Really, any tile!', '随便打一张嘛，真的随便！'),
  ],
  quickLines: [
    l('Hurry up!', '快点快点！'),
    l('Nice one!', '打得好！'),
    l('Don’t you dare pung that.', '不许碰！'),
    l('I’m nowhere near ready.', '我还差得远呢。'),
    l('Feed me a tile, friend.', '喂我一张嘛。'),
    l('Lucky draw!', '手气真好！'),
    l('That was mine!', '那张是我的！'),
    l('Watch out, I’m close.', '小心，我快听了。'),
    l('Too many flowers!', '花太多了！'),
    l('One more hand?', '再来一把？'),
    l('Well played, everyone.', '大家打得好。'),
    l('Tea break soon?', '要不要喝口茶？'),
  ],
  reactions: {
    twoMouths: l('Who’s feeding whom? That’s two mouths already!', '谁在喂谁呀？已经两口了！'),
    kongBloom: l('A flower on the kong! What luck!', '杠上开花！好运气！'),
    fedWin: l('Oh no, you threw the winning tile!', '哎呀，放炮了！'),
    lezi: l('A 勒子 hand! Everybody pays!', '勒子！大家都要付！'),
    drawn: l('Nobody wins this time. Shuffle!', '荒庄了，洗牌！'),
  },
};

export const WORLDS: World[] = (Object.keys(NAMES) as WorldId[]).map((id) => {
  const [en, zh, emoji] = NAMES[id];
  return { ...CLASSIC, id, name: { en, zh }, emoji, tiles: STYLES[id], available: id === 'classic' };
});

export const worldOf = (id: WorldId | undefined): World => WORLDS.find((w) => w.id === id && w.available) ?? WORLDS[0]!;

export const pick = (line: Line, lang: Lang) => line[lang];

export const EMOJI = ['😂', '👍', '😡', '🔥', '😭', '🎉', '🤔', '😎', '🐢', '💤', '🤡', '🙈', '🐒', '💩', '❤️', '👏'];

export function figureOf(world: World, figure: number | null, bot?: boolean): Figure {
  if (bot || figure === null) return world.bot;
  return world.figures[figure] ?? world.bot;
}
