import type { RawCue, RawClauseTuple } from './trackCatalog';

export interface EdgeOfGroundLyricSpec {
  t: number;
  end: number;
  act: 1 | 2 | 3 | 4 | 5;
  jp: string;
  en: string;
  vi: string;
  /** Optional explicit kinetic clause split (Japanese phrases) */
  clauses?: readonly string[];
}

export const EDGE_OF_GROUND_DURATION_SEC = 502.4;

export const EDGE_OF_GROUND_ACTS = [
  { id: 1, roman: 'I',   name: 'Waking Dream',       time: 0.00,   label: '00:00' },
  { id: 2, roman: 'II',  name: 'Horizon Threshold',  time: 62.76,  label: '01:02' },
  { id: 3, roman: 'III', name: 'Plastic Moon',       time: 154.50, label: '02:34' },
  { id: 4, roman: 'IV',  name: 'Proof of Eternity',  time: 230.40, label: '03:50' },
  { id: 5, roman: 'V',   name: 'Edge of Ground',     time: 344.18, label: '05:44' },
] as const;

/**
 * Complete 54 millisecond-synced LRC cues sourced from LRCLIB (id: 4163197, duration: 502s)
 * for Camellia feat. 初音ミク — 大地の閾を探して (Looking for Edge of Ground).
 */
export const EDGE_OF_GROUND_LYRICS: readonly EdgeOfGroundLyricSpec[] = [
  // Act I — Waking Dream (Verse 1: 00:20.30 .. 01:02.76)
  {
    t: 20.30,
    end: 25.60,
    act: 1,
    jp: '醒めない正夢',
    en: 'A waking dream that never breaks',
    vi: 'Một giấc mơ thật chẳng thể tỉnh dậy',
    clauses: ['醒めない', '正夢'],
  },
  {
    t: 25.73,
    end: 31.12,
    act: 1,
    jp: '止まないおとぎ話',
    en: 'A fairy tale that never ends',
    vi: 'Câu chuyện cổ tích mãi chẳng chịu dừng',
    clauses: ['止まない', 'おとぎ話'],
  },
  {
    t: 31.26,
    end: 36.72,
    act: 1,
    jp: '産まれた大地は',
    en: 'The ground where I was born',
    vi: 'Mảnh đại địa nơi tôi cất tiếng chào đời',
    clauses: ['産まれた', '大地は'],
  },
  {
    t: 36.86,
    end: 43.75,
    act: 1,
    jp: '粗悪な模倣品のように硬く',
    en: 'Was hard like a cheap imitation,',
    vi: 'Cứng nhắc tựa một bản sao thô vụng,',
    clauses: ['粗悪な模倣品のように', '硬く'],
  },
  {
    t: 43.89,
    end: 46.70,
    act: 1,
    jp: '心地よかった',
    en: 'Yet it felt so comforting',
    vi: 'Thế nhưng lại dễ chịu đến lạ kỳ',
    clauses: ['心地よかった'],
  },
  {
    t: 46.82,
    end: 52.26,
    act: 1,
    jp: '正しさが円を描くホントの世界じゃ',
    en: 'In a "true" world where righteousness draws a perfect circle,',
    vi: 'Ở thế giới thật nơi lẽ phải vẽ thành vòng tròn khép kín,',
    clauses: ['正しさが円を描く', 'ホントの世界じゃ'],
  },
  {
    t: 52.38,
    end: 54.78,
    act: 1,
    jp: '大切な誰かだって',
    en: 'Even someone precious to me',
    vi: 'Ngay cả một người quý giá nhường nào',
    clauses: ['大切な', '誰かだって'],
  },
  {
    t: 54.88,
    end: 62.55,
    act: 1,
    jp: '塵になって空に舞う',
    en: 'Turns to dust and dances into the sky',
    vi: 'Cũng hóa thành tro bụi bay lên trời cao',
    clauses: ['塵になって', '空に舞う'],
  },

  // Act II — Horizon Threshold (Chorus 1: 01:02.76 .. 02:07.93)
  {
    t: 62.76,
    end: 65.62,
    act: 2,
    jp: '星よ移らないで離れないで',
    en: 'O stars, do not drift away, do not leave me',
    vi: 'Hỡi những vì sao, đừng đổi dời, đừng rời xa tôi',
    clauses: ['星よ移らないで', '離れないで'],
  },
  {
    t: 65.73,
    end: 73.30,
    act: 2,
    jp: 'この世界が本物だなんて 信じないよ',
    en: 'I refuse to believe that this world is real',
    vi: 'Tôi sẽ chẳng tin thế giới này là thật đâu',
    clauses: ['この世界が本物だなんて', '信じないよ'],
  },
  {
    t: 73.44,
    end: 78.92,
    act: 2,
    jp: '真実は正しいからしおれる花のように',
    en: 'Because truth is "right", just like a withering flower,',
    vi: 'Bởi chân lý vốn "đúng đắn", nên tựa đóa hoa dần tàn úa,',
    clauses: ['真実は正しいから', 'しおれる花のように'],
  },
  {
    t: 79.05,
    end: 85.22,
    act: 2,
    jp: 'いつしか終わりを残酷に見せてしまうから',
    en: 'It cruelly reveals an ending before we ever know',
    vi: 'Đến lúc nào đó sẽ phơi bày hồi kết thật tàn nhẫn',
    clauses: ['いつしか終わりを', '残酷に見せてしまうから'],
  },
  {
    t: 85.37,
    end: 92.10,
    act: 2,
    jp: '地平線を超えて水平線のどこか',
    en: 'Beyond the land’s horizon, somewhere past the sea’s edge,',
    vi: 'Vượt qua đường chân trời, đến một nơi ngoài khơi xa,',
    clauses: ['地平線を超えて', '水平線のどこか'],
  },
  {
    t: 92.25,
    end: 96.36,
    act: 2,
    jp: '地面と海の端へ',
    en: 'To the very rim where earth meets ocean',
    vi: 'Hướng về rìa tận cùng nơi đất chạm biển khơi',
    clauses: ['地面と海の', '端へ'],
  },
  {
    t: 96.49,
    end: 102.54,
    act: 2,
    jp: '終わりのない仮初めの世界なら',
    en: 'If this is an endless, transient world,',
    vi: 'Nếu đây chỉ là thế giới phù du không điểm dừng,',
    clauses: ['終わりのない', '仮初めの世界なら'],
  },
  {
    t: 102.68,
    end: 112.05,
    act: 2,
    jp: '大地の閾はどこかにあると信じてる',
    en: 'I believe the edge of the ground must exist somewhere',
    vi: 'Tôi tin ngưỡng tận cùng của đại địa nhất định tồn tại nơi nào đó',
    clauses: ['大地の閾は', 'どこかにあると信じてる'],
  },
  {
    t: 112.23,
    end: 121.20,
    act: 2,
    jp: '（約束しょって）',
    en: '(Carrying a promise on my back)',
    vi: '(Gánh trên vai một lời hẹn ước)',
    clauses: ['（約束しょって）'],
  },
  {
    t: 121.46,
    end: 127.80,
    act: 2,
    jp: '（前脚掻いて）',
    en: '(Scratching the soil with my front paws)',
    vi: '(Chân trước cào lên mặt đất)',
    clauses: ['（前脚掻いて）'],
  },

  // Act III — Plastic Moon (Little Fox Interlude + Quiet Bridge: 02:34.50 .. 03:50.40)
  {
    t: 154.50,
    end: 164.85,
    act: 3,
    jp: '定規で引いた道路彷徨う',
    en: 'Wandering down straight roads drawn with a ruler,',
    vi: 'Lang thang trên những con đường kẻ thẳng tắp bằng thước,',
    clauses: ['定規で引いた道路', '彷徨う'],
  },
  {
    t: 165.07,
    end: 174.80,
    act: 3,
    jp: '小狐の僕は空を目指す',
    en: 'As a little fox, I still aim for the sky',
    vi: 'Chú cáo nhỏ là tôi vẫn hướng về phía bầu trời',
    clauses: ['小狐の僕は', '空を目指す'],
  },
  {
    t: 214.98,
    end: 220.48,
    act: 3,
    jp: '偽の月に照らされる君さえ虚像でも',
    en: 'Even if you, illuminated by a fake moon, are only a mirage,',
    vi: 'Dẫu cả người được ánh trăng giả soi rọi chỉ là ảo ảnh,',
    clauses: ['偽の月に照らされる', '君さえ虚像でも'],
  },
  {
    t: 220.61,
    end: 223.36,
    act: 3,
    jp: 'プラスチックの目に映った',
    en: 'Reflected inside your plastic eyes,',
    vi: 'Hình bóng từng phản chiếu trong đôi mắt nhựa kia,',
    clauses: ['プラスチックの目に', '映った'],
  },
  {
    t: 223.47,
    end: 230.25,
    act: 3,
    jp: '姿を憶えている',
    en: 'I still remember the shape of you',
    vi: 'Tôi vẫn mãi khắc ghi dáng hình ấy',
    clauses: ['姿を', '憶えている'],
  },

  // Act IV — Proof of Eternity (Verse 2 & Chorus 2: 03:50.40 .. 04:59.00)
  {
    t: 230.40,
    end: 234.04,
    act: 4,
    jp: '時よまだ君を壊さないで',
    en: 'O time, please do not break them yet',
    vi: 'Hỡi thời gian, xin đừng vội làm vỡ tan người ấy',
    clauses: ['時よまだ', '君を壊さないで'],
  },
  {
    t: 234.15,
    end: 241.80,
    act: 4,
    jp: '愛したモノを喪わせないで星へ願う',
    en: 'I pray to the stars: do not let me lose what I loved',
    vi: 'Cầu nguyện cùng ngàn sao: xin đừng tước đi điều tôi trân quý',
    clauses: ['愛したモノを喪わせないで', '星へ願う'],
  },
  {
    t: 241.94,
    end: 243.86,
    act: 4,
    jp: '嘘で構わないさ',
    en: 'A lie is completely fine with me',
    vi: 'Là dối gian cũng chẳng sao cả đâu',
    clauses: ['嘘で構わないさ'],
  },
  {
    t: 243.95,
    end: 250.22,
    act: 4,
    jp: '運命に離れ離れにされるくらいなら',
    en: 'Rather than being torn apart by destiny,',
    vi: 'Thà vậy còn hơn để định mệnh chia lìa đôi ngả,',
    clauses: ['運命に離れ離れに', 'されるくらいなら'],
  },
  {
    t: 250.37,
    end: 253.75,
    act: 4,
    jp: '絵本の上で夢を見る',
    en: 'I will keep dreaming upon the pages of a picture book',
    vi: 'Tôi nguyện mãi mơ trên trang sách tranh này',
    clauses: ['絵本の上で', '夢を見る'],
  },
  {
    t: 253.87,
    end: 259.02,
    act: 4,
    jp: '紡がれたページならどこかに',
    en: 'If these pages were woven together, then somewhere',
    vi: 'Nếu đây là trang giấy được dệt nên, hẳn ở đâu đó',
    clauses: ['紡がれたページなら', 'どこかに'],
  },
  {
    t: 259.14,
    end: 263.14,
    act: 4,
    jp: 'ほころんだ縫い跡があるんだ',
    en: 'There must be a frayed seam left behind',
    vi: 'Vẫn còn lưu lại một đường chỉ sờn rách',
    clauses: ['ほころんだ縫い跡が', 'あるんだ'],
  },
  {
    t: 263.27,
    end: 268.52,
    act: 4,
    jp: '「誰かの箱庭でいい」',
    en: '“Someone’s miniature garden is fine”',
    vi: '“Là khu vườn hộp của ai đó cũng được”',
    clauses: ['「誰かの箱庭でいい」'],
  },
  {
    t: 268.67,
    end: 271.56,
    act: 4,
    jp: '「正しくなくていい」',
    en: '“It doesn’t have to be righteous”',
    vi: '“Chẳng cần phải đúng đắn cũng được”',
    clauses: ['「正しくなくていい」'],
  },
  {
    t: 271.68,
    end: 279.78,
    act: 4,
    jp: '永遠の証明をずっと探してる',
    en: 'I have been searching endlessly for proof of eternity',
    vi: 'Tôi vẫn mãi kiếm tìm bằng chứng của vĩnh hằng',
    clauses: ['永遠の証明を', 'ずっと探してる'],
  },
  {
    t: 279.93,
    end: 290.95,
    act: 4,
    jp: '（約束しょって 真実を知りに行こう）',
    en: '(Carrying our promise, let us go uncover the truth)',
    vi: '(Gánh lời hẹn ước, ta đi tìm hiểu chân lý thôi)',
    clauses: ['（約束しょって', '真実を知りに行こう）'],
  },
  {
    t: 291.13,
    end: 298.85,
    act: 4,
    jp: '（ココロ, ホンモノを抱いて）',
    en: '(Embracing a heart that is truly real)',
    vi: '(Ôm chặt trong lòng trái tim chân thật)',
    clauses: ['（ココロ,', 'ホンモノを抱いて）'],
  },

  // Act V — Edge of Ground (Dawn Bridge & Final Climax: 05:44.18 .. 07:33.23)
  {
    t: 344.18,
    end: 355.45,
    act: 5,
    jp: '雪の溶けない朝日の下',
    en: 'Beneath a morning sun where the snow never melts,',
    vi: 'Dưới ánh bình minh nơi tuyết trắng chẳng hề tan,',
    clauses: ['雪の溶けない', '朝日の下'],
  },
  {
    t: 355.66,
    end: 366.20,
    act: 5,
    jp: 'ペンキの雨雲紙屑寄せる海辺',
    en: 'Under painted rainclouds on a shore washing up paper scraps,',
    vi: 'Dưới mây mưa sơn vẽ bên bờ biển dạt đầy giấy vụn,',
    clauses: ['ペンキの雨雲', '紙屑寄せる海辺'],
  },
  {
    t: 366.42,
    end: 371.62,
    act: 5,
    jp: '編まれた大地に',
    en: 'Upon this woven earth,',
    vi: 'Trên mảnh đại địa được đan dệt này,',
    clauses: ['編まれた', '大地に'],
  },
  {
    t: 371.77,
    end: 377.08,
    act: 5,
    jp: '約束探し土を蹴る',
    en: 'I kick against the soil, searching for my promise',
    vi: 'Tôi đạp mạnh nền đất, chạy tìm lời hẹn ước xưa',
    clauses: ['約束探し', '土を蹴る'],
  },
  {
    t: 377.22,
    end: 380.04,
    act: 5,
    jp: '星よ移らないで離れないで',
    en: 'O stars, do not drift away, do not leave me',
    vi: 'Hỡi những vì sao, đừng đổi dời, đừng rời xa tôi',
    clauses: ['星よ移らないで', '離れないで'],
  },
  {
    t: 380.16,
    end: 387.75,
    act: 5,
    jp: 'この世界が本物だなんて信じないよ',
    en: 'I refuse to believe that this world is real',
    vi: 'Tôi sẽ chẳng tin thế giới này là thật đâu',
    clauses: ['この世界が本物だなんて', '信じないよ'],
  },
  {
    t: 387.90,
    end: 393.35,
    act: 5,
    jp: '真実は正しいからしおれる花のように',
    en: 'Because truth is "right", just like a withering flower,',
    vi: 'Bởi chân lý vốn "đúng đắn", nên tựa đóa hoa dần tàn úa,',
    clauses: ['真実は正しいから', 'しおれる花のように'],
  },
  {
    t: 393.47,
    end: 399.78,
    act: 5,
    jp: 'いつしか終わりを残酷に見せてしまうから',
    en: 'It cruelly reveals an ending before we ever know',
    vi: 'Đến lúc nào đó sẽ phơi bày hồi kết thật tàn nhẫn',
    clauses: ['いつしか終わりを', '残酷に見せてしまうから'],
  },
  {
    t: 399.93,
    end: 402.95,
    act: 5,
    jp: '夢よ終わらないで',
    en: 'O dream, please do not end',
    vi: 'Hỡi giấc mơ ơi, xin đừng vội khép lại',
    clauses: ['夢よ', '終わらないで'],
  },
  {
    t: 403.06,
    end: 405.16,
    act: 5,
    jp: '無限の道の先',
    en: 'Beyond this infinite road,',
    vi: 'Nơi tận cùng con đường vô tận,',
    clauses: ['無限の道の先'],
  },
  {
    t: 405.26,
    end: 410.18,
    act: 5,
    jp: '辿り着く祈り込めて',
    en: 'Pouring every prayer into finally arriving',
    vi: 'Gửi trọn lời cầu nguyện mong ngày đặt chân tới đích',
    clauses: ['辿り着く', '祈り込めて'],
  },
  {
    t: 410.31,
    end: 413.18,
    act: 5,
    jp: '永久なのなら待っていて',
    en: 'If it truly is eternal, please wait for me',
    vi: 'Nếu thật là vĩnh cửu, xin hãy đợi tôi nhé',
    clauses: ['永久なのなら', '待っていて'],
  },
  {
    t: 413.29,
    end: 418.48,
    act: 5,
    jp: '数万年先かもしれないけど',
    en: 'Even if it takes tens of thousands of years,',
    vi: 'Dẫu có phải mất hàng vạn năm về sau,',
    clauses: ['数万年先かも', 'しれないけど'],
  },
  {
    t: 418.63,
    end: 421.70,
    act: 5,
    jp: '思い出運んで帰るから',
    en: 'I will carry these memories back home to you',
    vi: 'Tôi nhất định mang ký ức này trở về bên người',
    clauses: ['思い出運んで', '帰るから'],
  },
  {
    t: 421.82,
    end: 426.24,
    act: 5,
    jp: '描かれ続ける星図',
    en: 'Across an ever-unfolding star chart,',
    vi: 'Trên tấm bản đồ sao vẽ mãi không ngừng,',
    clauses: ['描かれ続ける', '星図'],
  },
  {
    t: 426.37,
    end: 432.38,
    act: 5,
    jp: '名前のない崖の上で僕は吠える',
    en: 'I howl atop a nameless cliff',
    vi: 'Đứng trên vách đá vô danh, tôi cất tiếng hú vang',
    clauses: ['名前のない崖の上で', '僕は吠える'],
  },
  {
    t: 432.52,
    end: 439.18,
    act: 5,
    jp: '消えない残響届くと願った',
    en: 'Wishing this unfading echo will reach you',
    vi: 'Nguyện cầu dư âm bất diệt này sẽ vọng tới nơi người',
    clauses: ['消えない残響', '届くと願った'],
  },
  {
    t: 439.33,
    end: 449.95,
    act: 5,
    jp: '大地の閾にいつかは立つと信じてる',
    en: 'I still believe one day I will stand upon the edge of ground',
    vi: 'Tôi vẫn tin một ngày nào đó sẽ đứng trên ngưỡng tận cùng đại địa',
    clauses: ['大地の閾に', 'いつかは立つと信じてる'],
  },
  {
    t: 450.14,
    end: 453.23,
    act: 5,
    jp: '君に伝え戻る時まで',
    en: 'Until the day I return to tell you everything',
    vi: 'Cho đến ngày trở về kể lại cho người nghe',
    clauses: ['君に伝え', '戻る時まで'],
  },
] as const;

function buildKineticClauses(spec: EdgeOfGroundLyricSpec): RawClauseTuple[] {
  const parts = spec.clauses && spec.clauses.length > 0 ? spec.clauses : [spec.jp];
  const totalDur = Math.max(0.45, spec.end - spec.t);
  const totalWeight = parts.reduce((sum, part) => sum + Math.max(2, part.length), 0);
  const gap = parts.length > 1 ? Math.min(0.08, totalDur * 0.04) : 0;
  const usableDur = Math.max(0.35, totalDur - gap * (parts.length - 1));

  let cursor = 0;
  return parts.map((text, idx) => {
    const share = Math.max(2, text.length) / totalWeight;
    const dur = Math.max(0.28, Number((usableDur * share).toFixed(2)));
    const start = Number(cursor.toFixed(2));
    cursor += dur + gap;
    const weight = idx === parts.length - 1 ? 3 : 2;
    return [text, start, dur, weight] as RawClauseTuple;
  });
}

/**
 * Compiled RawCue array compatible with `compileCuts` in trackCatalog.ts & JIZURA typography.
 */
export const CUSTOM6_RAW_CUES: readonly RawCue[] = EDGE_OF_GROUND_LYRICS.map((spec) => ({
  t: spec.t,
  end: spec.end,
  act: spec.act,
  lang: 'th', // Renders primary Japanese kinetic clauses + EN/VI subtitle bar cleanly
  en: spec.en,
  c: buildKineticClauses(spec),
}));

/**
 * Vietnamese translation table aligned 1:1 with CUSTOM6_RAW_CUES.
 */
export const CUSTOM6_VI_TRANSLATIONS: readonly string[] = EDGE_OF_GROUND_LYRICS.map(
  (spec) => spec.vi,
);

/**
 * Phase helper for audio reactivity, 3D Observatory mood, and Bio Card palette sync.
 */
export type EdgeOfGroundPhase =
  | 'prelude'
  | 'verse1'
  | 'chorus1'
  | 'drop1-neuro'
  | 'little-fox'
  | 'drop2-neuro'
  | 'plastic-moon'
  | 'eternity-chorus'
  | 'drop3-artcore'
  | 'dawn-bridge'
  | 'final-climax'
  | 'coda';

export function resolveEdgeOfGroundPhase(songTimeSec: number): EdgeOfGroundPhase {
  const t = Number.isFinite(songTimeSec) ? Math.max(0, songTimeSec) : 0;
  if (t < 20.30) return 'prelude';
  if (t < 62.76) return 'verse1';
  if (t < 127.93) return 'chorus1';
  if (t < 154.50) return 'drop1-neuro';
  if (t < 174.97) return 'little-fox';
  if (t < 214.98) return 'drop2-neuro';
  if (t < 230.40) return 'plastic-moon';
  if (t < 299.00) return 'eternity-chorus';
  if (t < 344.18) return 'drop3-artcore';
  if (t < 377.22) return 'dawn-bridge';
  if (t < 453.23) return 'final-climax';
  return 'coda';
}
