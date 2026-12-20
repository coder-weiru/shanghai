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
  /** Colour of the mark on the back; a soft white when not set. */
  backInk?: string;
  ink: { characters: string; bamboo: string; dots: string; honor: string; red: string; green: string; white: string; flower: string };
  /** The art on the eight flower tiles, in engine order: spring summer autumn winter plum orchid bamboo chrysanthemum. */
  flowers: [string, string, string, string, string, string, string, string];
};

/** `winLine` replaces the world's 胡 call for this figure (Tang Poets greet a win with their own verse). */
/** `hero` is the human avatar the figure sits at the table as (components/heroCast.ts); `emoji` stays for small labels. */
import type { HeroId } from '../components/heroCast';

export type Figure = { name: Line; emoji: string; voice: 'male' | 'female'; winLine?: Line; hero?: HeroId };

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
  foursymbols: { face: '#ecebe6', body: '#17234a', edge: '#0d1633', back: '#17234a', backMark: '✦', backInk: '#d9c77a', ink: { ...INK, characters: '#141a33' }, flowers: ['🐉', '🐦', '🐅', '🐢', '⭐', '✨', '🌟', '💫'] },
  oldshanghai: { face: '#f7efd9', body: '#1a1a1a', edge: '#c9a24a', back: '#1a1a1a', backMark: '☀', backInk: '#c9a24a', ink: INK, flowers: ['🌷', '🌹', '🍁', '⛄', '🌸', '🌺', '🎋', '🌼'] },
  shikumen: { face: '#f3e8d2', body: '#7a5234', edge: '#5a3a22', back: '#7a5234', backMark: '⌂', backInk: '#e8d3b0', ink: INK, flowers: ['🪴', '🐦', '👕', '🔥', '🌸', '🌿', '🎋', '🌼'] },
  summernight: { face: '#f2ecd0', body: '#9cc59a', edge: '#6f9a6d', back: '#9cc59a', backMark: '#', backInk: '#e9f3dc', ink: INK, flowers: ['🍉', '🪭', '🍦', '🦗', '🌙', '💡', '🎋', '🌼'] },
  eightimmortals: { face: '#fbfbf8', body: '#2b6aa8', edge: '#1d4f80', back: '#2b6aa8', backMark: '〰', backInk: '#e8f1fa', ink: INK, flowers: ['🗡️', '🦯', '🪷', '🫏', '🪈', '🪇', '🧺', '🪭'] },
  fourbeauties: { face: '#fdfaf6', body: '#e8a0a8', edge: '#c47a84', back: '#e8a0a8', backMark: '◯', backInk: '#fff4f5', ink: INK, flowers: ['🪷', '🌸', '🌕', '🌺', '🌸', '🌿', '🎋', '🌼'] },
  tangpoets: { face: '#f5f0e4', body: '#8fb8a0', edge: '#6a917a', back: '#8fb8a0', backMark: '⛰', backInk: '#f5f0e4', ink: { ...INK, characters: '#2a2a2a' }, flowers: ['🌱', '🌧️', '🍂', '❄️', '🌸', '🌿', '🎋', '🌼'] },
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

type Content = Omit<World, 'id' | 'name' | 'emoji' | 'tiles' | 'available'>;

const CLASSIC: Content = {
  table: '#1f5f45',
  figures: [
    { name: l('Mahjong Master', '雀神'), emoji: '🎩', voice: 'male', hero: 'queshen' },
    { name: l('Auntie Wang', '王阿姨'), emoji: '👩', voice: 'female', hero: 'auntiewang' },
    { name: l('Old Li', '老李'), emoji: '👴', voice: 'male', hero: 'oldli' },
    { name: l('Xiaomei', '小美'), emoji: '👧', voice: 'female', hero: 'xiaomei' },
    { name: l('Da Zhuang', '大壮'), emoji: '💪', voice: 'male', hero: 'dazhuang' },
    { name: l('Grandma', '奶奶'), emoji: '👵', voice: 'female', hero: 'nainai' },
    { name: l('Ah Qiang', '阿强'), emoji: '🧢', voice: 'male', hero: 'aqiang' },
    { name: l('Auntie Li', '李家姆妈'), emoji: '🫖', voice: 'female', hero: 'auntieli' },
    { name: l('Xiao Pang', '小胖'), emoji: '🍭', voice: 'male', hero: 'xiaopang' },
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
    l('Wake up, {name}! The tiles won’t play themselves!', '{name}，醒醒！牌不会自己打的！'),
    l('Tick tock, {name}, the tiles are getting cold!', '{name}，快点呀，牌都凉了！'),
    l('Still thinking, {name}? Even Grandma has finished her tea.', '{name}，还在想？奶奶茶都喝完了。'),
    l('{name}, any tile will do. Really, any tile!', '{name}，随便打一张嘛，真的随便！'),
    l('{name}, the tea has gone cold three times!', '{name}，茶都凉了三回了！'),
    l('{name}, your tea is getting cold!', '{name}，茶都凉了！'),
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

const OLD_SHANGHAI: Content = {
  table: '#26213d',
  figures: [
    { name: l('Bund Gentleman', '外滩绅士'), emoji: '🎩', voice: 'male', hero: 'gentleman' },
    { name: l('Qipao Singer', '旗袍歌女'), emoji: '💃', voice: 'female', hero: 'singer' },
    { name: l('Rickshaw Puller', '黄包车夫'), emoji: '🛺', voice: 'male', hero: 'puller' },
    { name: l('Newspaper Boy', '报童'), emoji: '📰', voice: 'male', hero: 'newsboy' },
    { name: l('Tram Conductor', '电车售票员'), emoji: '🚋', voice: 'female', hero: 'conductor' },
    { name: l('Tea House Owner', '茶馆老板娘'), emoji: '🫖', voice: 'female', hero: 'teahouse' },
    { name: l('Young Master', '小开'), emoji: '🎟️', voice: 'male', hero: 'youngmaster' },
    { name: l('Tailor', '裁缝师傅'), emoji: '✂️', voice: 'male', hero: 'tailor' },
    { name: l('Painter', '画家'), emoji: '🎨', voice: 'male', hero: 'painter' },
  ],
  bot: { name: l('Gramophone', '留声机'), emoji: '📻', voice: 'male' },
  calls: {
    pung: l('Pung, if you please!', '碰！承让承让。'),
    kong: l('Kong! Four strikes, like the Customs House clock!', '杠！海关大钟敲四下！'),
    chow: l('I’ll take that, thank you kindly.', '吃！谢谢侬。'),
    win: l('Mahjong! Champagne for the table!', '胡了！香槟开起来！'),
    selfWin: l('Drew it myself, darling!', '自摸！手气交关好！'),
    ready: l('Knock knock. Saving the last dance for me.', '敲！就等最后一支舞。'),
  },
  nudges: [
    l('{name}, the band has played three songs already!', '{name}，乐队都唱了三首歌了！'),
    l('{name}, the tram has come by three times!', '{name}，电车都开过三班了！'),
    l('{name}, the evening paper is out and you still haven’t played!', '{name}，夜报都出来了，侬还没出牌！'),
    l('{name}, my rickshaw charges by the hour, you know!', '{name}，我的黄包车可是按钟点算的！'),
    l('{name}, the tea has gone cold. Again.', '{name}，茶又凉了。'),
    l('{name}, the Customs House clock is about to strike!', '{name}，海关大钟要敲了！'),
  ],
  quickLines: [
    l('Hurry up, the night is young!', '快点，夜还长着呢！'),
    l('Splendid play!', '打得漂亮！'),
    l('Don’t you dare pung that.', '这张不许碰！'),
    l('My luck is colder than the Huangpu in winter.', '手气比冬天的黄浦江还冷。'),
    l('Feed me a tile, old friend.', '老朋友，喂我一张。'),
    l('What a lucky draw, darling!', '手气真好！'),
    l('That one was mine!', '那张是我的！'),
    l('Careful, I’m almost there.', '当心，我快听了。'),
    l('Too many flowers for one table!', '花太多了！'),
    l('One more hand before dawn?', '天亮前再来一把？'),
    l('A fine game, ladies and gentlemen.', '各位，打得好。'),
    l('Waiter, more tea!', '伙计，再来壶茶！'),
  ],
  reactions: {
    twoMouths: l('Who’s feeding whom? That’s two mouths already!', '谁在喂谁呀？已经两口了！'),
    kongBloom: l('A flower on the kong! Fireworks over the Bund!', '杠上开花！外滩放烟花了！'),
    fedWin: l('Oh dear, you’ve just paid for everyone’s dinner!', '哎呀，放炮了，请大家吃饭吧！'),
    lezi: l('A 勒子 hand! Front-page news tomorrow!', '勒子！明天上头版！'),
    drawn: l('Nobody wins. The band takes a break.', '荒庄了，乐队歇一歇。'),
  },
};

const SHIKUMEN: Content = {
  table: '#3b3128',
  figures: [
    { name: l('Lane Auntie', '阿姨'), emoji: '👩', voice: 'female', hero: 'laneauntie' },
    { name: l('Lane Uncle', '爷叔'), emoji: '🧔', voice: 'male', hero: 'laneuncle' },
    { name: l('Tofu Seller', '卖豆腐的'), emoji: '🫘', voice: 'male', hero: 'tofuseller' },
    { name: l('Barber', '剃头师傅'), emoji: '💈', voice: 'male', hero: 'barber' },
    { name: l('Schoolkid', '小囡'), emoji: '🎒', voice: 'female', hero: 'schoolkid' },
    { name: l('Granny', '老阿婆'), emoji: '👵', voice: 'female', hero: 'granny' },
    { name: l('Cobbler', '修鞋师傅'), emoji: '👞', voice: 'male', hero: 'cobbler' },
    { name: l('Wonton Seller', '卖馄饨的'), emoji: '🥟', voice: 'male', hero: 'wontonseller' },
    { name: l('Lane Sister', '弄堂小姐姐'), emoji: '🎀', voice: 'female', hero: 'lanesister' },
  ],
  bot: { name: l('Lane Cat', '弄堂猫'), emoji: '🐈', voice: 'female' },
  calls: {
    pung: l('Pung! Mine, thank you.', '碰！谢谢侬！'),
    kong: l('Kong! Four of them, not bad eh?', '杠！结棍伐？'),
    chow: l('Chow, I’ll have that.', '吃！阿拉要了。'),
    win: l('Mahjong! Pay up, neighbours!', '胡了！邻居们，付钞票！'),
    selfWin: l('Drew it myself! Lovely!', '自摸！老灵额！'),
    ready: l('Knock! Just one tile to go.', '敲！就差一只了。'),
  },
  nudges: [
    l('{name}, are you asleep? Play a tile!', '{name}，侬睏着啦？快点出牌！'),
    l('{name}, Auntie has finished cooking dinner!', '{name}，阿姨饭都烧好了！'),
    l('{name}, the laundry is dry already!', '{name}，衣裳都晒干了！'),
    l('{name}, the whole lane is waiting for you!', '{name}，一条弄堂都等侬一家头！'),
    l('{name}, the thermos has gone cold!', '{name}，热水瓶都冷掉了！'),
    l('{name}, the barber has done three haircuts since your last move!', '{name}，剃头师傅都剃了三只头了！'),
  ],
  quickLines: [
    l('Hurry up, dinner’s getting cold!', '快点，饭要冷掉了！'),
    l('Lovely play!', '老灵额！'),
    l('Don’t pung that one!', '这只不许碰！'),
    l('My hand is a total mess.', '我这副牌搞七廿三。'),
    l('Neighbour, feed me a tile.', '邻居，喂我一只嘛。'),
    l('Such luck!', '手气嘎好！'),
    l('That one was mine!', '这只是我的！'),
    l('Watch out, I’m nearly there.', '当心，我快听了。'),
    l('So many flowers!', '花嘎许多！'),
    l('One more round?', '再来一圈伐？'),
    l('Good game, everyone.', '大家打得好！'),
    l('Who wants some tea?', '啥人要吃茶？'),
  ],
  reactions: {
    twoMouths: l('Who’s feeding whom? That’s two mouths already!', '啥人喂啥人啊？已经两口了！'),
    kongBloom: l('A flower on the kong! The whole lane is cheering!', '杠上开花！一条弄堂都拍手！'),
    fedWin: l('Aiya, you threw the winning tile!', '哎呀，放炮了！'),
    lezi: l('A 勒子 hand! Everyone pays!', '勒子！大家付钞票！'),
    drawn: l('Nobody wins. Time for dinner!', '荒庄了，吃夜饭去！'),
  },
};

const SUMMER_NIGHT: Content = {
  table: '#22343a',
  figures: [
    { name: l('Fan Uncle', '摇扇爷叔'), emoji: '🪭', voice: 'male', hero: 'fanuncle' },
    { name: l('Bamboo-Bed Auntie', '竹榻阿姨'), emoji: '🛏️', voice: 'female', hero: 'bedauntie' },
    { name: l('Watermelon Kid', '吃西瓜小囡'), emoji: '🍉', voice: 'female', hero: 'melonkid' },
    { name: l('Ice-Lolly Seller', '卖棒冰的'), emoji: '🍦', voice: 'male', hero: 'lollyseller' },
    { name: l('Cricket Boy', '斗蟋蟀小伙'), emoji: '🦗', voice: 'male', hero: 'cricketboy' },
    { name: l('Storyteller Grandpa', '讲故事老伯伯'), emoji: '👴', voice: 'male', hero: 'storyteller' },
    { name: l('Uncle Pang', '胖叔'), emoji: '🪭', voice: 'male', hero: 'pangshu' },
    { name: l('Granny Tao', '陶家阿婆'), emoji: '👵', voice: 'female', hero: 'taopo' },
    { name: l('Big Head', '大头'), emoji: '🍉', voice: 'male', hero: 'datou' },
  ],
  bot: { name: l('Electric Fan', '电风扇'), emoji: '🌀', voice: 'female' },
  calls: {
    pung: l('Pung! Cool as ice.', '碰！爽气！'),
    kong: l('Kong! Hotter than the pavement!', '杠！比柏油马路还烫！'),
    chow: l('Chow! Pass it here.', '吃！拿过来。'),
    win: l('Mahjong! Watermelon is on me!', '胡了！西瓜我请客！'),
    selfWin: l('Drew it myself! Better than an ice lolly!', '自摸！比吃棒冰还爽！'),
    ready: l('Knock! Just waiting for a breeze.', '敲！就等一阵风。'),
  },
  nudges: [
    l('{name}, the watermelon is going to bake in the heat!', '{name}，西瓜都要晒熟了！'),
    l('{name}, the ice lolly is melting!', '{name}，棒冰都烊掉了！'),
    l('{name}, the cicadas have sung a whole opera!', '{name}，知了都唱了一出戏了！'),
    l('{name}, I’ve fanned myself a hundred times!', '{name}，我扇子都摇了一百记了！'),
    l('{name}, the mosquitoes are eating me alive!', '{name}，蚊子都要把我吃光了！'),
    l('{name}, even the street lamp is getting sleepy!', '{name}，路灯都要打瞌睡了！'),
  ],
  quickLines: [
    l('Hurry, it’s too hot to wait!', '快点，热煞了！'),
    l('Nice one!', '漂亮！'),
    l('Don’t pung that!', '这只不许碰！'),
    l('My hand is as limp as wilted greens.', '我这副牌像晒蔫的青菜。'),
    l('Neighbour, feed me a tile.', '邻居，喂我一只。'),
    l('Lucky as a cool breeze!', '手气像一阵凉风！'),
    l('That one was mine!', '这只是我的！'),
    l('Careful, I’m nearly there.', '当心，我快听了。'),
    l('Who wants a slice of watermelon?', '啥人要吃西瓜？'),
    l('One more round before bed?', '睏觉前再来一圈？'),
    l('Pass me the fan, please!', '扇子递给我！'),
    l('Good game, everyone.', '大家打得好！'),
  ],
  reactions: {
    twoMouths: l('Who’s feeding whom? That’s two mouths already!', '啥人喂啥人啊？已经两口了！'),
    kongBloom: l('A flower on the kong! Better than a cold bath!', '杠上开花！比汏冷水浴还爽！'),
    fedWin: l('Aiya, that tile was too hot to hold!', '哎呀，放炮了，烫手的牌！'),
    lezi: l('A 勒子 hand! Hotter than the dog days!', '勒子！比三伏天还热！'),
    drawn: l('Nobody wins. Back to the bamboo bed!', '荒庄了，回竹榻上乘风凉！'),
  },
};

const FOUR_SYMBOLS: Content = {
  table: '#141c38',
  figures: [
    { name: l('Azure Dragon', '青龙'), emoji: '🐉', voice: 'male', hero: 'qinglong' },
    { name: l('Vermilion Bird', '朱雀'), emoji: '🐦', voice: 'female', hero: 'zhuque' },
    { name: l('White Tiger', '白虎'), emoji: '🐅', voice: 'male', hero: 'baihu' },
    { name: l('Black Tortoise', '玄武'), emoji: '🐢', voice: 'male', hero: 'xuanwu' },
    { name: l('Qilin', '麒麟'), emoji: '🦄', voice: 'female', hero: 'qilin' },
    { name: l('Star Keeper', '司星童子'), emoji: '⭐', voice: 'female', hero: 'starkeeper' },
    { name: l('Yellow Dragon', '黄龙'), emoji: '🐲', voice: 'male', hero: 'huanglong' },
    { name: l('Phoenix', '凤凰'), emoji: '🪶', voice: 'female', hero: 'fenghuang' },
    { name: l('Bai Ze', '白泽'), emoji: '📜', voice: 'male', hero: 'baize' },
  ],
  bot: { name: l('Comet', '彗星'), emoji: '☄️', voice: 'male' },
  calls: {
    pung: l('Pung! The stars align.', '碰！星宿归位！'),
    kong: l('Kong! Four guardians, four tiles!', '杠！四象齐聚！'),
    chow: l('Chow! The constellation is complete.', '吃！连成一线！'),
    win: l('Mahjong! The heavens have spoken!', '胡了！天命所归！'),
    selfWin: l('Self-drawn! Written in the stars!', '自摸！星象早定！'),
    ready: l('Knock! The stars are nearly aligned.', '敲！星辰将齐！'),
  },
  nudges: [
    l('{speaker} breathes fire. Your move, {name}!', '{speaker}喷火了，{name}快出牌！'),
    l('{name}, even the Black Tortoise moves faster!', '{name}，玄武都比你快！'),
    l('{name}, the stars have turned a whole season!', '{name}，星斗都转了一季了！'),
    l('{name}, the White Tiger is losing patience!', '{name}，白虎快没耐心了！'),
    l('{name}, the Vermilion Bird has flown round the sky twice!', '{name}，朱雀都绕天飞了两圈了！'),
    l('{name}, the Azure Dragon is yawning!', '{name}，青龙都打哈欠了！'),
  ],
  quickLines: [
    l('Hurry, the night sky won’t wait!', '快点，星空不等人！'),
    l('A heavenly move!', '神来之笔！'),
    l('Don’t pung that one!', '这张不许碰！'),
    l('My stars are badly aligned today.', '今天星象不利。'),
    l('Feed me a tile, fellow guardian.', '护法同僚，喂我一张。'),
    l('Blessed by the heavens!', '天助我也！'),
    l('That one was mine!', '那张是我的！'),
    l('Beware, I am almost there.', '小心，我快听了。'),
    l('Flowers as many as the stars!', '花多如繁星！'),
    l('Another round until dawn?', '再战到天明？'),
    l('Well played, guardians all.', '诸位护法，好牌！'),
    l('East, South, West, North: all mine!', '东南西北，尽归我手！'),
  ],
  reactions: {
    twoMouths: l('Who’s feeding whom? That’s two mouths already!', '谁在喂谁？已经两口了！'),
    kongBloom: l('A flower on the kong! A shooting star!', '杠上开花！流星划过！'),
    fedWin: l('Alas, the stars turned against you!', '哎呀，放炮了，星象不利！'),
    lezi: l('A 勒子 hand! Heaven and earth tremble!', '勒子！天地震动！'),
    drawn: l('Nobody wins. The stars rest tonight.', '荒庄了，星辰今夜休息。'),
  },
};

/** All eight immortals, plus the Queen Mother of the West, sit at the table (nine figures per world). */
const EIGHT_IMMORTALS: Content = {
  table: '#123a5a',
  figures: [
    { name: l('Lü Dongbin', '吕洞宾'), emoji: '🗡️', voice: 'male', hero: 'ludongbin' },
    { name: l('Iron-Crutch Li', '铁拐李'), emoji: '🦯', voice: 'male', hero: 'tieguai' },
    { name: l('He Xiangu', '何仙姑'), emoji: '🪷', voice: 'female', hero: 'xiangu' },
    { name: l('Zhang Guolao', '张果老'), emoji: '🫏', voice: 'male', hero: 'guolao' },
    { name: l('Han Xiangzi', '韩湘子'), emoji: '🪈', voice: 'male', hero: 'xiangzi' },
    { name: l('Lan Caihe', '蓝采和'), emoji: '🧺', voice: 'female', hero: 'caihe' },
    { name: l('Cao Guojiu', '曹国舅'), emoji: '🎶', voice: 'male', hero: 'guojiu' },
    { name: l('Zhongli Quan', '汉钟离'), emoji: '🪭', voice: 'male', hero: 'zhongli' },
    { name: l('Queen Mother of the West', '王母娘娘'), emoji: '🍑', voice: 'female', hero: 'wangmu' },
  ],
  bot: { name: l('Immortal Crane', '仙鹤'), emoji: '🕊️', voice: 'female' },
  calls: {
    pung: l('Pung! Across the sea we go!', '碰！过海喽！'),
    kong: l('Kong! Each shows their magic!', '杠！各显神通！'),
    chow: l('Chow! A small magic trick.', '吃！小小法术。'),
    win: l('Mahjong! Immortal luck!', '胡了！仙运亨通！'),
    selfWin: l('Self-drawn! Straight from the clouds!', '自摸！从云里摸来的！'),
    ready: l('Knock! My magic is ready.', '敲！法宝已备！'),
  },
  nudges: [
    l('{name}, even Zhang Guolao riding backwards on his donkey is faster!', '{name}，张果老倒骑毛驴都比你快！'),
    l('{name}, the peaches of immortality have ripened again!', '{name}，蟠桃都又熟了一回！'),
    l('{name}, the sea is getting rough out here!', '{name}，海上起风浪了！'),
    l('{name}, Han Xiangzi has played his flute three times!', '{name}，韩湘子笛子都吹了三曲了！'),
    l('{name}, a hundred years in heaven pass quicker than this!', '{name}，天上一百年都比这快！'),
    l('{name}, Iron-Crutch Li has emptied his gourd!', '{name}，铁拐李葫芦都喝空了！'),
  ],
  quickLines: [
    l('Hurry, the sea won’t cross itself!', '快点，海不会自己过！'),
    l('A truly immortal move!', '神仙手笔！'),
    l('Don’t you pung that!', '这张不许碰！'),
    l('My magic fails me today.', '今天法术不灵。'),
    l('Feed me a tile, fellow immortal.', '仙友，喂我一张。'),
    l('Heaven smiles on me!', '天降好运！'),
    l('That one was mine!', '那张是我的！'),
    l('Careful, I’m nearly there.', '小心，我快听了。'),
    l('Flowers enough for Lan Caihe’s basket!', '花多得能装满蓝采和的篮子！'),
    l('One more round? We have eternity.', '再来一圈？反正长生不老。'),
    l('Well played, immortals all.', '诸位仙友，好牌！'),
    l('Pass the peaches!', '递个蟠桃来！'),
  ],
  reactions: {
    twoMouths: l('Who’s feeding whom? That’s two mouths already!', '谁在喂谁？已经两口了！'),
    kongBloom: l('A flower on the kong! Even He Xiangu’s lotus is jealous!', '杠上开花！何仙姑的荷花都羡慕！'),
    fedWin: l('Oh dear, that tile sank in the sea!', '哎呀，放炮了，掉海里了！'),
    lezi: l('A 勒子 hand! The Jade Emperor is watching!', '勒子！玉帝都在看！'),
    drawn: l('Nobody wins. Back to the clouds!', '荒庄了，回云上歇歇！'),
  },
};

const FOUR_BEAUTIES: Content = {
  table: '#4f2735',
  figures: [
    { name: l('Xi Shi', '西施'), emoji: '🐟', voice: 'female', hero: 'xishi' },
    { name: l('Wang Zhaojun', '王昭君'), emoji: '🪿', voice: 'female', hero: 'zhaojun' },
    { name: l('Diaochan', '貂蝉'), emoji: '🌙', voice: 'female', hero: 'diaochan' },
    { name: l('Yang Guifei', '杨贵妃'), emoji: '🌺', voice: 'female', hero: 'guifei' },
    { name: l('Fan Li', '范蠡'), emoji: '🛶', voice: 'male', hero: 'fanli' },
    { name: l('Court Musician', '宫廷乐师'), emoji: '🎶', voice: 'male', hero: 'musician' },
    { name: l('Zhao Feiyan', '赵飞燕'), emoji: '🩰', voice: 'female', hero: 'feiyan' },
    { name: l('Zhuo Wenjun', '卓文君'), emoji: '🎐', voice: 'female', hero: 'wenjun' },
    { name: l('Emperor Xuanzong', '唐玄宗'), emoji: '👑', voice: 'male', hero: 'xuanzong' },
  ],
  bot: { name: l('Palace Cat', '御猫'), emoji: '🐈‍⬛', voice: 'female' },
  calls: {
    pung: l('Pung! How elegant.', '碰！雅致！'),
    kong: l('Kong! A full set of jade!', '杠！一整套美玉！'),
    chow: l('Chow, if I may.', '吃，失礼了。'),
    win: l('Mahjong! The moon hides its face!', '胡了！闭月羞花！'),
    selfWin: l('Self-drawn, graceful as a landing goose!', '自摸！如雁落平沙！'),
    ready: l('Knock. I wait, gracefully.', '敲！静候佳音。'),
  },
  nudges: [
    l('{name}, Xi Shi has washed all the silk in the river already!', '{name}，西施纱都浣完了！'),
    l('{name}, the moon has risen and set again!', '{name}，月亮都升起又落下了！'),
    l('{name}, the wild geese have flown south and back!', '{name}，大雁都南飞又回来了！'),
    l('{name}, Yang Guifei’s lychees have arrived from the south!', '{name}，贵妃的荔枝都从岭南送到了！'),
    l('{name}, the palace flowers are wilting!', '{name}，御花园的花都谢了！'),
    l('{name}, the pipa song has ended three times!', '{name}，琵琶曲都弹完三遍了！'),
  ],
  quickLines: [
    l('Hurry, the night is fading!', '快些，夜色将尽！'),
    l('How graceful!', '好身手！'),
    l('Please don’t pung that.', '此张莫碰。'),
    l('My luck is pale as moonlight.', '手气淡如月色。'),
    l('Feed me a tile, dear sister.', '好姐姐，喂我一张。'),
    l('Fortune smiles on me!', '福星高照！'),
    l('That one was mine!', '那张本是我的！'),
    l('Careful, I am nearly there.', '小心，我快听了。'),
    l('A garden full of flowers!', '满园春色！'),
    l('One more round by moonlight?', '月下再来一局？'),
    l('Well played, sisters.', '姐妹们，好牌！'),
    l('More tea, please.', '再添一盏茶。'),
  ],
  reactions: {
    twoMouths: l('Who’s feeding whom? That’s two mouths already!', '谁在喂谁？已经两口了！'),
    kongBloom: l('A flower on the kong! Even the flowers blush!', '杠上开花！花都害羞了！'),
    fedWin: l('Alas, a tile let slip!', '哎呀，放炮了！'),
    lezi: l('A 勒子 hand! Beauty beyond compare!', '勒子！倾国倾城！'),
    drawn: l('Nobody wins. The moon hides behind the clouds.', '荒庄了，月亮躲进云里了。'),
  },
};

/** Each poet greets a win with a line of their own verse (Tang poems, public domain; English by us). */
const TANG_POETS: Content = {
  table: '#2c3b36',
  figures: [
    { name: l('Li Bai', '李白'), emoji: '🍶', voice: 'male', hero: 'libai', winLine: l('Heaven made my talent for a reason!', '天生我材必有用！') },
    { name: l('Du Fu', '杜甫'), emoji: '⛰️', voice: 'male', hero: 'dufu', winLine: l('From the summit, all other mountains look small!', '会当凌绝顶，一览众山小！') },
    { name: l('Wang Wei', '王维'), emoji: '☁️', voice: 'male', hero: 'wangwei', winLine: l('Walk to where the water ends, sit and watch the clouds rise.', '行到水穷处，坐看云起时。') },
    { name: l('Bai Juyi', '白居易'), emoji: '🌾', voice: 'male', hero: 'baijuyi', winLine: l('Wildfire can’t burn it out; the spring wind brings it back!', '野火烧不尽，春风吹又生！') },
    { name: l('Meng Haoran', '孟浩然'), emoji: '🐦', voice: 'male', hero: 'menghaoran', winLine: l('Spring sleep, unaware of dawn; birds singing everywhere.', '春眠不觉晓，处处闻啼鸟。') },
    { name: l('Wang Changling', '王昌龄'), emoji: '🏜️', voice: 'male', hero: 'wangchangling', winLine: l('We won’t go home until Loulan falls!', '不破楼兰终不还！') },
    { name: l('Wang Bo', '王勃'), emoji: '🌅', voice: 'male', hero: 'wangbo', winLine: l("Sunset clouds fly with a lone duck; autumn water shares the sky's colour.", '落霞与孤鹜齐飞，秋水共长天一色！') },
    { name: l('Du Mu', '杜牧'), emoji: '🍁', voice: 'male', hero: 'dumu', winLine: l("Frosted leaves, redder than spring flowers!", '霜叶红于二月花！') },
    { name: l('Wang Zhihuan', '王之涣'), emoji: '🏯', voice: 'male', hero: 'wangzhihuan', winLine: l("To see a thousand miles, climb one more floor!", '欲穷千里目，更上一层楼！') },
  ],
  bot: { name: l('Ink Brush', '毛笔'), emoji: '🖌️', voice: 'female' },
  calls: {
    pung: l('Pung! A fine couplet.', '碰！好一副对仗！'),
    kong: l('Kong! Four lines make a quatrain!', '杠！四句成绝句！'),
    chow: l('Chow! Rhyme and rhythm.', '吃！平仄相合！'),
    win: l('Mahjong! A masterpiece!', '胡了！千古绝唱！'),
    selfWin: l('Self-drawn! Inspiration strikes!', '自摸！灵感来了！'),
    ready: l('Knock. One line left to write.', '敲！只差最后一句。'),
  },
  nudges: [
    l('{speaker} has finished a whole poem, {name}!', '{name}，{speaker}都写完一首诗了！'),
    l('{name}, the moonlight before the bed has lasted till dawn!', '{name}，床前明月光都照到天亮了！'),
    l('{name}, Li Bai has emptied three cups already!', '{name}，李白都喝了三杯了！'),
    l('{name}, the ink is drying on the stone!', '{name}，砚台里的墨都干了！'),
    l('{name}, the Yellow River has reached the sea!', '{name}，黄河都流到海里了！'),
    l('{name}, spring has turned into autumn!', '{name}，春天都等成秋天了！'),
  ],
  quickLines: [
    l('Hurry, the wine is getting warm!', '快些，酒都温了！'),
    l('A line worthy of the ages!', '好句！可流传千古！'),
    l('Do not pung that, I beg you.', '此张莫碰。'),
    l('My muse has left me today.', '今日诗兴全无。'),
    l('Feed me a tile, dear friend.', '知己，赠我一张。'),
    l('Fortune flows like the Yellow River!', '好运如黄河之水！'),
    l('That one was mine!', '那张本属于我！'),
    l('Beware, my poem is nearly done.', '小心，我诗将成。'),
    l('Flowers enough for a hundred poems!', '花多得可写百首诗！'),
    l('Another round, another cup?', '再来一局，再饮一杯？'),
    l('Well played, fellow poets.', '诸位诗友，好牌！'),
    l('Raise your cups to the moon!', '举杯邀明月！'),
  ],
  reactions: {
    twoMouths: l('Who’s feeding whom? That’s two mouths already!', '谁在喂谁？已经两口了！'),
    kongBloom: l('A flower on the kong! Worth a poem!', '杠上开花！值得赋诗一首！'),
    fedWin: l('Alas, a tile given away like a farewell gift!', '哎呀，放炮了，如送别赠礼！'),
    lezi: l('A 勒子 hand! Ink enough for a whole scroll!', '勒子！够写一整卷！'),
    drawn: l('Nobody wins. Let’s drink and write instead.', '荒庄了，不如饮酒作诗。'),
  },
};

const STRANGE_TALES: Content = {
  table: '#2a1418',
  figures: [
    { name: l('Fox Spirit', '狐仙'), emoji: '🦊', voice: 'female', hero: 'xiaocui' },
    { name: l('Scholar', '书生'), emoji: '📖', voice: 'male', hero: 'caichen' },
    { name: l('Taoist Priest', '道士'), emoji: '☯️', voice: 'male', hero: 'laoshan' },
    { name: l('Painted-Skin Ghost', '画皮鬼'), emoji: '👻', voice: 'female', hero: 'huapi' },
    { name: l('Lantern Spirit', '灯笼精'), emoji: '🏮', voice: 'female', hero: 'xiaoqian' },
    { name: l('Old Tree Spirit', '老树精'), emoji: '🌳', voice: 'male', hero: 'treespirit' },
    { name: l('Yingning', '婴宁'), emoji: '🌸', voice: 'female', hero: 'yingning' },
    { name: l('Yan Chixia', '燕赤霞'), emoji: '⚔️', voice: 'male', hero: 'chixia' },
    { name: l('Judge Lu', '陆判'), emoji: '⚖️', voice: 'male', hero: 'lupan' },
  ],
  bot: { name: l('Candle Ghost', '烛灵'), emoji: '🕯️', voice: 'female' },
  calls: {
    pung: l('Pung! Hee hee hee!', '碰！嘻嘻嘻！'),
    kong: l('Kong! Four ghosts in a row!', '杠！四鬼排排坐！'),
    chow: l('Chow! Snatched by a spirit!', '吃！被我摄走了！'),
    win: l('Mahjong! The spirits cheer!', '胡了！群鬼欢呼！'),
    selfWin: l('Self-drawn! A little fox magic!', '自摸！小小狐术！'),
    ready: l('Knock. The lantern is lit.', '敲！灯笼已点亮。'),
  },
  nudges: [
    l('{name}, the fox spirit is getting bored. Careful!', '{name}，狐仙等得不耐烦了，小心！'),
    l('{name}, even the ghosts are tired of waiting!', '{name}，鬼都等得不耐烦了！'),
    l('{name}, the lantern is burning down!', '{name}，灯笼都快烧完了！'),
    l('{name}, the rooster will crow soon and we must vanish!', '{name}，鸡快叫了，我们要散了！'),
    l('{name}, the scholar has read three books already!', '{name}，书生都读完三本书了！'),
    l('{name}, the Taoist is reaching for his talismans!', '{name}，道士要掏符咒了！'),
  ],
  quickLines: [
    l('Hurry, before the rooster crows!', '快点，鸡叫前打完！'),
    l('Spooky good!', '妙得吓人！'),
    l('Don’t pung that, or I’ll haunt you!', '敢碰这张，我就缠着你！'),
    l('My luck is as pale as a ghost.', '手气白得像鬼。'),
    l('Feed me a tile and I’ll leave you alone.', '喂我一张，我就放过你。'),
    l('The fox spirit is on my side!', '狐仙保佑！'),
    l('That one was mine!', '那张是我的！'),
    l('Beware, I’m nearly there…', '小心，我快听了……'),
    l('Flowers blooming in the graveyard!', '坟头开满了花！'),
    l('One more round before dawn?', '天亮前再来一局？'),
    l('Well played, fellow spirits.', '诸位鬼友，好牌！'),
    l('Who blew out the candle?', '谁吹灭了蜡烛？'),
  ],
  reactions: {
    twoMouths: l('Who’s feeding whom? That’s two mouths already!', '谁在喂谁？已经两口了！'),
    kongBloom: l('A flower on the kong! The ghosts are cheering!', '杠上开花！群鬼喝彩！'),
    fedWin: l('Oh no, you fed the ghost!', '哎呀，放炮了，喂了鬼了！'),
    lezi: l('A 勒子 hand! Even the Taoist is scared!', '勒子！道士都吓到了！'),
    drawn: l('Nobody wins. The rooster crows, everyone vanish!', '荒庄了，鸡叫了，散了散了！'),
  },
};

/** Every world's content. A world missing here would fall back to Classic. */
const CONTENT: Partial<Record<WorldId, Content>> = { classic: CLASSIC, oldshanghai: OLD_SHANGHAI, shikumen: SHIKUMEN, summernight: SUMMER_NIGHT, foursymbols: FOUR_SYMBOLS, eightimmortals: EIGHT_IMMORTALS, fourbeauties: FOUR_BEAUTIES, tangpoets: TANG_POETS, strangetales: STRANGE_TALES };

export const WORLDS: World[] = (Object.keys(NAMES) as WorldId[]).map((id) => {
  const [en, zh, emoji] = NAMES[id];
  return { ...(CONTENT[id] ?? CLASSIC), id, name: { en, zh }, emoji, tiles: STYLES[id], available: !!CONTENT[id] };
});

export const worldOf = (id: WorldId | undefined): World => WORLDS.find((w) => w.id === id && w.available) ?? WORLDS[0]!;

export const pick = (line: Line, lang: Lang) => line[lang];

/** Fills {name} and {speaker} in a line. */
export const fill = (line: Line, vars: { name?: string; speaker?: string }): Line => {
  const f = (t: string) => t.replace(/\{name\}/g, vars.name ?? '').replace(/\{speaker\}/g, vars.speaker ?? '');
  return { en: f(line.en), zh: f(line.zh) };
};

export const EMOJI = ['😂', '👍', '😡', '🔥', '😭', '🎉', '🤔', '😎', '🐢', '💤', '🤡', '🙈', '🐒', '💩', '❤️', '👏'];

export function figureOf(world: World, figure: number | null, _bot?: boolean): Figure {
  // Older tables seated computer players with no figure; they keep the world's bot look.
  if (figure === null) return world.bot;
  return world.figures[figure] ?? world.bot;
}
