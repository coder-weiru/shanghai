/** This phone's own choices: language, sound, and the world new tables start with. */
import type { ThemeChoice, VoiceChoice, WorldId } from '@shanghai/protocol';
import { create } from 'zustand';
import { getItem, setItem } from './storage';
import type { Lang } from './worlds';

/** `rate` is the speaking speed for spoken calls and lines. */
/** hints: point out 吃/碰 and keep the hand sorted (default on); off, you play it all yourself (Wei Ru, Dec 20). */
/** voice: how everyone at the table hears you (Wei Ru, Dec 20, like 80 Points). */
type Prefs = { lang: Lang; sound: boolean; rate: number; world: WorldId; theme: ThemeChoice; hints: boolean; voice: VoiceChoice; loaded: boolean };
const KEY = 'prefs';

export const usePrefs = create<Prefs>(() => ({ lang: 'en', sound: true, rate: 1, world: 'classic', theme: 'auto', hints: true, voice: { kind: 'auto', pitch: 'normal' }, loaded: false }));

export async function loadPrefs(): Promise<void> {
  try {
    const saved = JSON.parse((await getItem(KEY)) ?? '{}') as Partial<Prefs>;
    usePrefs.setState({ ...saved, loaded: true });
  } catch {
    usePrefs.setState({ loaded: true });
  }
}

export function setPrefs(p: Partial<Omit<Prefs, 'loaded'>>): void {
  usePrefs.setState(p);
  const { lang, sound, rate, world, theme, hints, voice } = usePrefs.getState();
  void setItem(KEY, JSON.stringify({ lang, sound, rate, world, theme, hints, voice }));
}

/** Short UI strings in both languages. */
const ZH: Record<string, string> = {
  'New table': '开新桌',
  'Back': '返回',
  'Table settings': '牌桌设置',
  'Settings': '设置',
  'The creator starts the game when all four seats are filled.': '四个座位坐满后，由开桌的人开始。',
  'Play chips only: no real value.': '只是游戏筹码，没有真实价值。',
  'End when someone runs out': '有人输光就结束',
  'Play on when someone runs out': '输光了也继续打',
  'Chips': '筹码',
  'History': '牌局记录',
  'Delete': '删除',
  'Hints': '提示',
  'Hints on: 吃/碰 shown and hand sorted. Off: you play it all yourself.': '开：提示吃/碰并自动理牌。关：全部自己来。',
  'You can\'t 碰 that tile.': '这张牌碰不了。',
  'You can\'t 吃 that tile.': '这张牌吃不了。',
  'Drag tiles to arrange them.': '拖动牌可以自己理牌。',
  'Could not reach the server.': '连不上服务器。',
  'Tap again to delete': '再点一下删除',
  'Table deleted.': '牌桌已删除。',
  'Removed from your list. Only the creator can delete the table.': '已从列表移除。只有开桌的人能删除牌桌。',
  'Loading…': '加载中…',
  'you': '你',
  'No hands finished yet.': '还没有打完的一局。',
  'No history for this table on this phone.': '这台手机上没有这桌的记录。',
  'Show every hand': '看每家的牌',
  'Show winners only': '只看胡牌的',
  'Join': '加入',
  'Table code': '桌号',
  'Your name': '你的名字',
  'Your tables': '我的牌桌',
  'Start': '开始',
  'Fill with computer players': '用电脑补位',
  'Remove computer players': '移除电脑玩家',
  'Share invite link': '分享邀请链接',
  'Waiting for four players.': '等待四位玩家。',
  'Rules': '规则',
  'Pass': '过',
  'Next hand': '下一局',
  'Home': '首页',
  'Connecting…': '连接中…',
  'Reconnecting…': '重新连接中…',
  'Drawn hand': '荒庄',
  'Waiting on': '听',
  'Your turn': '轮到你了',
  'Tap a tile, then tap it again to discard.': '点一张牌，再点一次打出。',
  'Auto-pass': '自动过',
  'Game over': '牌局结束',
  'Scores': '分数',
  'Paused': '暂停中',
  'Mute': '静音',
  'Starting…': '正在开始…',
  '🔊 Playing. No sound? Check the silent switch and volume.': '🔊 正在播放。没声音？看看静音开关和音量。',
  '✓ Played. No sound? Check the silent switch and volume.': '✓ 已播放。没声音？看看静音开关和音量。',
  'Sound is off. Tap On first.': '声音关着，先点「开」。',
  'This phone has no voices for the app yet. Try opening the game in Safari.': '这台手机还没有可用的语音。试试在 Safari 里打开游戏。',
  "The phone didn't start speaking. Try opening the game in Safari.": '手机没有开始说话。试试在 Safari 里打开游戏。',
  "This browser can't speak. Try Safari.": '这个浏览器不能说话，试试 Safari。',
  'No sound on iPhone? Flip the silent switch off and turn the volume up.': 'iPhone 没声音？把侧面的静音开关拨开，再调大音量。',
  'On': '开',
  'My voice': '我的声音',
  'Man': '男声',
  'Woman': '女声',
  'Pitch': '音调',
  'Low': '低',
  'Mid': '中',
  'High': '高',
  'Speed': '语速',
  'Test my voice': '试听',
  Table: '桌号',
  'Claim or pass?': '吃、碰还是过？',
  'Your turn to play a tile': '轮到你出牌',
  'Your tiles make a hand, but under 敲麻 you must 敲 first.': '牌已经齐了，但敲麻要先敲才能胡。',
  "平胡 can't win under 清混碰: only 混一色, 清一色, 碰碰胡 or 风向 hands win. To count hands like 平胡, choose 敲麻 in the lobby under ⚙️ before you start.": '平胡在清混碰里不能胡：只有混一色、清一色、碰碰胡或风向牌能胡。想让平胡也能胡，开局前在大厅 ⚙️ 里选 敲麻。',
  'Pick a tile, then tap 出牌 (or tap the tile again).': '选一张牌，再点 出牌（或者再点一下那张牌）。',
  'Voice used:': '刚才用的声音：',
  'Voices this phone gives the game:': '这台手机给游戏的语音：',
  none: '没有',
  Style: '风格',
  Steady: '稳重',
  Brisk: '爽快',
  'Old-timer': '老派',
  Lively: '活泼',
  Gentle: '温柔',
  Showy: '夸张',
  'Your phone speaks only after a tap. Tap ▶ Test my voice to start the voices.': '手机要先点一下才能出声。请点 ▶ 试听 打开声音。',
  'This phone has no voice for this language. Add one in Settings → Accessibility → Spoken Content → Voices.': '这台手机没有这种语言的语音。请在 设置 → 辅助功能 → 朗读内容 → 声音 里添加。',
  "This browser can't speak. Try Safari or Chrome.": '这个浏览器不能发声，请用 Safari 或 Chrome。',
  'Everyone at the table hears you with this voice.': '桌上每个人都会用这个声音听到你。',
  'This is my voice. Your turn!': '这是我的声音。该你了！',
  'You can leave and come back to this table any time.': '可以先离开，随时回到这桌接着打。',
  'Resume': '继续',
  'Pick your figure': '选你的角色',
  'Only the creator can change these.': '只有开桌人可以改。',
  'Play to the last tile': '摸到最后一张',
  'Keep 16 tiles back': '留16张',
  'Rob a kong (抢杠胡)': '抢杠胡',
  'Liability': '包牌',
  'Wall': '牌墙',
  'Hand': '局',
  'pays': '付',
  'Language': '语言',
  'Sound': '声音',
  'Auto': '自动',
  'World': '世界',
  'Theme': '主题',
  'Voice': '语音',
  'Slow': '慢',
  'Normal': '正常',
  'Fast': '快',
  'Hear a sample': '试听',
};
export const t = (s: string, lang: Lang) => (lang === 'zh' ? ZH[s] ?? s : s);
export const useT = () => {
  const lang = usePrefs((p) => p.lang);
  return (s: string) => t(s, lang);
};
