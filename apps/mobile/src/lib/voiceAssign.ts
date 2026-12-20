/**
 * Gives each seat its own device voice that fits the figure (ported from 80 Points' lib/voices.ts), so the four
 * players sound different (Wei Ru, Dec 20: voices still too alike). Pure, so it can be tested.
 */
export type Gender = 'm' | 'f';
export type DeviceVoice = { id: string; name: string; lang: string };

// Name hints for the common voices on iPhone, Mac, Android, Chrome and Windows. Anything else counts as unknown.
const FEMALE = /samantha|victoria|karen|moira|tessa|fiona|\bava\b|allison|susan|zoe|kate|serena|veena|nicky|joelle|zira|aria|jenny|libby|sonia|female|google us english|tingting|ting-ting|婷婷|meijia|mei-jia|美佳|sinji|善怡|lili|莉莉|yaoyao|huihui|xiaoxiao|xiaoyi|yu-shu|yushu|語舒|语舒|普通话|國語|女/i;
const MALE = /\balex\b|daniel|fred|\btom\b|aaron|arthur|oliver|rishi|gordon|\blee\b|\bmale\b|uk english male|david|\bmark\b|\bguy\b|ryan|evan|nathan|li-mu|limu|李牧|kangkang|yunxi|yunyang|yunjian|男/i;

export function genderOf(name: string): Gender | null {
  if (MALE.test(name) && !/female/i.test(name)) return 'm';
  if (FEMALE.test(name)) return 'f';
  return null;
}

/** How well a voice's language fits: lower is better, null means it doesn't speak the language. */
function langRank(voiceLang: string, lang: 'en' | 'zh'): number | null {
  const l = voiceLang.toLowerCase().replace('_', '-');
  if (lang === 'en') return l.startsWith('en-us') ? 0 : l.startsWith('en-gb') ? 1 : l.startsWith('en') ? 2 : null;
  if (l.startsWith('zh-cn') || l.startsWith('cmn') || l === 'zh' || l.startsWith('zh-hans')) return 0;
  if (l.startsWith('zh-tw') || l.startsWith('zh-hant')) return 1;
  return l.startsWith('zh') ? 3 : null; // Cantonese (zh-HK) last: it reads Mandarin text in Cantonese
}

/**
 * One voice id per seat. Prefers an unused voice of the right gender, then an unused voice we can't tell, then
 * sharing a voice of the right gender, then any unused voice. undefined when the device has no voice in the language.
 */
export function assignVoices(voices: DeviceVoice[], genders: (Gender | null)[], lang: 'en' | 'zh'): (string | undefined)[] {
  const pool = voices
    .map((v, i) => ({ v, i, rank: langRank(v.lang, lang), g: genderOf(v.name) }))
    .filter((x): x is typeof x & { rank: number } => x.rank !== null)
    .sort((a, b) => a.rank - b.rank || a.i - b.i);
  const used = new Map<string, number>();
  return genders.map((g) => {
    const free = pool.filter((x) => !used.has(x.v.id));
    const leastUsed = (xs: typeof pool) => [...xs].sort((a, b) => used.get(a.v.id)! - used.get(b.v.id)!)[0];
    const pick =
      g === null
        ? (free[0] ?? leastUsed(pool))
        : (free.find((x) => x.g === g) ?? free.find((x) => x.g === null) ?? leastUsed(pool.filter((x) => x.g === g)) ?? free[0] ?? pool[0]);
    if (!pick) return undefined;
    used.set(pick.v.id, (used.get(pick.v.id) ?? 0) + 1);
    return pick.v.id;
  });
}
