import type { CinemaTrackId } from './neoStory';
import { CUSTOM6_VI_TRANSLATIONS } from './edgeOfGroundTrack';

export type SpecialWordKind = 'none' | 'self' | 'carousel' | 'emotion' | 'plea';

export interface SubtitleToken {
  text: string;
  special: SpecialWordKind;
}

/**
 * Poetic Vietnamese translations for Chapter 0 ("Merry Go Round" — 72 cues)
 * naturally honoring the intimate first-person voice ("tôi").
 */
export const CAROUSEL_VI_TRANSLATIONS: readonly string[] = [
  'Bạn có muốn lên vòng quay ngựa gỗ cùng tôi không?',
  'Dù bạn đang ở nơi đâu cũng chẳng sao cả.',
  'Đang vui lắm phải không nào?',
  'Bạn vẫn có thể kìm lòng lại được, đúng chứ?',
  '“Ôi, vòng quay ngựa gỗ… xin hãy đưa tôi trở về nơi người đã rời xa.”',
  'Vậy thì đừng dừng lại, cũng đừng chậm lại nhé,',
  'để rồi cuối cùng tôi và bạn sẽ cùng bật cười~',

  'Cứ xoay mãi, xoay mãi…',
  'khúc hát ru dịu dàng trong trái tim bạn,',
  'tình thương của mẹ…',
  '…liệu vẫn còn ở đó chứ?',
  'Hãy cùng tôi cất tiếng hát nào.',
  'Các em hẳn rất thích lắng nghe lắm nhỉ…',
  'Đừng bước xuống, cũng đừng ngoảnh lại,',
  'chúng ta sẽ cứ xoay vòng mãi thôi.',
  '“Ôi, vòng quay… vòng quay ngựa gỗ bé nhỏ ơi…”',
  '“Xin hãy đưa tôi trở về những ngày tháng tôi từng hạnh phúc, được không?”',
  '“Ôi, vòng quay… xin hãy mang tôi đi thật xa, đến bất cứ nơi đâu.”',
  '“Chỉ cần rời khỏi đây thôi…”',
  '“…Được không?”',
  'Bạn có muốn lên vòng quay ngựa gỗ cùng tôi không?',
  'Dù bạn đang ở nơi đâu cũng chẳng sao cả.',
  'Đang vui lắm phải không nào?',
  'Bạn vẫn có thể kìm lòng lại được, đúng chứ?',
  '“Ôi, vòng quay ngựa gỗ… xin hãy đưa tôi trở về nơi người đã rời xa.”',
  'Vậy thì đừng dừng lại, cũng đừng chậm lại nhé,',
  'để rồi cuối cùng tôi và bạn sẽ cùng bật cười.',

  'Xoay mãi, xoay mãi… tôi chẳng thể dừng lại được.',
  '…cứ xoay mãi, xoay mãi… bạn đã biến đi đâu mất rồi?',
  'Khúc hát ru trong trái tim tôi vẫn ngân vang, nhưng chẳng còn ai ở đây nữa.',
  'Ôi, vòng quay ngựa gỗ… xin hãy cho tôi bước xuống được không?',
  'Ai đó làm ơn giúp tôi với…?',
  'Bạn có muốn lên vòng quay ngựa gỗ cùng tôi không?',
  'Dù bạn đang ở nơi đâu cũng chẳng sao cả.',
  'Đang vui lắm phải không nào?',
  'Bạn vẫn có thể kìm lòng lại được, đúng chứ?',
  '“Ôi, vòng quay ơi… đầu tôi đã quay cuồng lắm rồi…”',
  'Làm ơn, cho tôi bước xuống đi mà.',
  'Vậy thì đừng dừng lại, cũng đừng chậm lại nhé,',
  'để rồi cuối cùng tôi và bạn sẽ cùng bật cười.',

  'Ôi, mẹ ơi… xin mẹ đừng như vậy.',
  'Tôi cầu xin mẹ đấy.',
  'Tôi thực sự muốn trở về nhà rồi, mẹ ơi.',
  'Xin đừng làm đau tôi nữa, được không?',
  'Tất cả chỉ là quá khứ thôi, đúng không…?',
  'Đây chỉ là một vòng quay ngựa gỗ thôi mà, đúng không…?',
  'Tôi chỉ cần bước xuống là xong thôi, đúng không…?',
  'Chẳng có gì phải sợ cả, đúng không…?',
  'Liệu tôi có lại ngã xuống lần nữa không?',
  'Liệu tôi có lại bị tổn thương nữa không?',
  'Liệu tôi có ổn không đây?',

  'Nhưng vòng quay vẫn cứ xoay mãi…',
  '…vẫn không ngừng xoay…',
  'Hơi thở của tôi…',
  '…đang dần tan biến…',
  'Liệu có quá muộn để tôi nói lời xin lỗi không?',
  'Thế nhưng, vòng quay vẫn cứ xoay mãi…',
  '…vẫn không ngừng xoay…',

  'Bạn có muốn lên vòng quay ngựa gỗ cùng tôi không?',
  'Dù bạn đang ở nơi đâu cũng chẳng sao cả.',
  'Đang vui lắm phải không nào?',
  'Bạn vẫn có thể kìm lòng lại được, đúng chứ?',
  '“Ôi, vòng quay ngựa gỗ… xin hãy đưa tôi trở về nơi người đã rời xa.”',
  'Vậy thì đừng dừng lại, cũng đừng chậm lại,',
  'đừng dừng lại, đừng chậm lại,',
  'đừng dừng lại, đừng chậm lại,',
  'và rồi chúng ta sẽ cùng bật cười.',
  'cùng bật cười.',
  'cùng bật cười.',
  'cùng bật cười.',
  'cùng bật cười.',
  'cùng bật cườ—',
] as const;

/**
 * Poetic Vietnamese translations for Episode 1 Finale ("Huntress" — 42 cues).
 */
export const FINALE_VI_TRANSLATIONS: readonly string[] = [
  'Nữ thợ săn giữa màn đêm',
  'Hãy chạm vào tôi thật chậm thôi',
  'Tôi thuộc về người',
  'Để tôi cảm nhận hơi ấm da thịt người',
  'Xé toạc vào sâu thẳm tất cả trong tôi',
  'Để dòng máu hòa nhịp khi ta đan vào nhau',
  'Cuốn tôi tan thành cát bụi',
  'Để tôi có thể hoàn thành sứ mệnh của mình',

  'Tôi đang khiêu vũ cùng những cơn ác mộng',
  'Và tập cách được ôm lấy thêm một lần nữa',
  'Từng giấc mơ nhỏ bé tôi từng ấp ủ',
  'Chỉ còn cách ngay khúc rẽ phía trước',
  'Tôi nhớ cảm giác tin tưởng như một đứa trẻ',
  'Vẫn lẻ loi một mình',
  'Trong một mái nhà khuôn mẫu',

  'Nữ thợ săn giữa màn đêm',
  'Tôi đã hằng khao khát',
  'Người suốt cả cuộc đời tôi',
  'Hãy cho tôi thấy những khát khao của người',
  'Khi tôi quỳ gối trước mặt người',
  'Đôi cánh lông vũ của tôi dần dịu lại',
  'Được gột rửa trong làn tuyết mềm',
  'Tôi bắt đầu trôi dạt như giữa một giấc mơ',
  'Và tất thảy trong tôi lắng đọng trong hơi ấm',

  'Người thương ơi, đã trót đánh rơi niềm tin',
  'Hãy để tôi mở cho người xem trái tim tôi',
  'Người là đốm lửa hồng của tôi',
  'Là phòng chờ lặng lẽ dành cho những vì sao',
  'Là phòng chờ lặng lẽ dành cho những vì sao',
  'Người từng lạc lối rồi lại được tìm thấy',
  'Ta vẫn sống tiếp giữa bao hệ quả',
  'Người là đốm lửa hồng của tôi',
  'Là phòng chờ lặng lẽ dành cho những vì sao',
  'Là phòng chờ lặng lẽ dành cho những vì sao',

  '(Tiếng sói tru giữa đêm sao)',
  'Tôi đang khiêu vũ cùng những cơn ác mộng',
  'Và tập cách được ôm lấy thêm một lần nữa',
  'Từng giấc mơ nhỏ bé tôi từng ấp ủ',
  'Chỉ còn cách ngay khúc rẽ phía trước',
  'Tôi nhớ cảm giác tin tưởng như một đứa trẻ',
  'Vẫn lẻ loi một mình',
  'Trong một mái nhà khuôn mẫu',
] as const;

/**
 * Poetic Vietnamese translations for Ep.Custom ("MORE THAN JUST HYPERTRANCE" — 19 cues).
 */
export const CUSTOM_VI_TRANSLATIONS: readonly string[] = [
  'Dẫn lối đi, ôm lấy tôi — đêm nay ta cháy hết mình, hòa nhịp cùng nhau nhé',
  'Lại đây vui đi, đừng trót vương vấn — vì trái tim tôi vốn hoài nghi lắm rồi',
  'Dẫn lối đi, ôm lấy tôi — đêm nay ta cháy hết mình, hòa nhịp cùng nhau nhé',
  'Lại đây vui đi, đừng trót vương vấn — vì trái tim tôi vốn hoài nghi lắm rồi',

  'CHUYỂN NHỊP! (SWITCH!)',
  'Dẫn lối đi, ôm lấy tôi — vì đêm nay ta sẽ cháy hết mình',

  'Dẫn lối đi, ôm lấy tôi — đêm nay ta cháy hết mình, hòa nhịp cùng nhau nhé',
  'Lại đây vui đi, đừng trót vương vấn — vì trái tim tôi vốn hoài nghi lắm rồi',
  'Dẫn lối đi, ôm lấy tôi — đêm nay ta cháy hết mình, hòa nhịp cùng nhau nhé',
  'Lại đây vui đi, đừng trót vương vấn — vì trái tim tôi vốn hoài nghi lắm rồi',

  'Dẫn lối đi, ôm lấy tôi — đêm nay ta cháy hết mình, hòa nhịp cùng nhau nhé',
  'Lại đây vui đi, đừng trót vương vấn — vì trái tim tôi vốn hoài nghi lắm rồi',

  'Một giai điệu được dệt nên trong chiếc nôi của thời gian',
  'Những vì sao đang dần thẳng hàng…',
  'Những vì sao đang dần thẳng hàng…',

  'Dẫn lối đi, ôm lấy tôi — đêm nay ta cháy hết mình, hòa nhịp cùng nhau nhé',
  'Lại đây vui đi, đừng trót vương vấn — vì trái tim tôi vốn hoài nghi lắm rồi',
  'Dẫn lối đi, ôm lấy tôi — đêm nay ta cháy hết mình, hòa nhịp cùng nhau nhé',
  'Lại đây vui đi, đừng trót vương vấn — vì trái tim tôi vốn hoài nghi lắm rồi',
] as const;

/**
 * Poetic Vietnamese translations for Ep.Custom 2 ("Ethereal Winter" — 34 cues).
 */
export const CUSTOM2_VI_TRANSLATIONS: readonly string[] = [
  // Stanza 1 (9 lines)
  'Nếu tôi đã ra đi, liệu người vẫn giữ tôi sâu trong lòng chứ?',
  'Nếu tôi xóa sạch ký ức mình, người có khóc khi ánh pháo hoa rực sáng không?',
  'Nếu tôi để người rơi lệ, liệu tôi có cần dập tắt ngọn lửa kia?',
  'Nếu tôi tự khép lại sự tàn lụi của mình, liệu người vẫn sẽ tiếp tục sống chứ?',
  'Ôi, xin hãy nói cho tôi biết—',
  'Tôi phải cầu nguyện thế nào nếu tất cả rồi cũng hóa hư không?',
  'Bởi mỗi khi soi vào gương, người tôi thấy rốt cuộc cũng chỉ là người thôi.',
  'Người sẽ nói chứ, thật lòng nói chứ—rằng tôi vẫn là thật, chẳng hề khác biệt,',
  'Khi tôi ngả lưng xuống mặt đất vốn dĩ chưa từng có thật này?',

  // Stanza 2 (6 lines)
  'Khi hoa vẫn nở rộ giữa lúc tôi cố quên đi.',
  'Nhưng bầu trời lại quá xanh, khiến lồng ngực tôi nhói lên thật sai trái.',
  'Mùa xuân đến dịu dàng thế, vậy mà sao vẫn thấy lạc lõng đến vậy.',
  'Phải chăng đây chỉ là vai diễn tôi đã trót thuận theo…',
  'Khi tôi ngước nhìn lên BẦU TRỜI SAO,',
  'Đây có phải là BẢN NGÃ mà suốt bấy lâu tôi vẫn luôn cố giấu đi…',

  // Stanza 3 (10 lines)
  'Nhưng rồi mùa xuân cũng lặng lẽ khép lại.',
  'Đôi tay tôi vẫn ấm, nhưng chẳng còn cử động theo ý muốn của tôi nữa.',
  'Tôi cố cất lời, nhưng giọng nói ấy chẳng còn cảm giác là của riêng mình.',
  'Khi dường như ta đã trưởng thành, và người bỏ lại tôi lẻ loi nơi đây.',
  'Khi những cánh hoa rơi lả tả,',
  'Bầu trời lại bừng sáng như mới,',
  'Còn mùa xuân thì dần tan biến thật chậm rãi.',
  'Tôi đã ở đó, nhưng chưa đủ để được ở lại.',
  'Lặng lẽ trôi dạt đi xa…',
  'rồi tan vào trong bóng tối…',

  // Stanza 4 (9 lines)
  'Nếu tôi không cất tiếng, có nghĩa là tôi sẽ ổn thôi sao?',
  'Nếu tôi ngừng xuất hiện nữa, lần này người có gọi tôi trở về không?',
  'Khi tôi lặng nhìn người lớn lên cùng cái tên từng thuộc về tôi.',
  'Để rồi tôi bật khóc nơi góc khuất như thể nó chưa từng là của mình.',
  'Ôi, xin hãy nói cho tôi biết.',
  'Nếu tôi chỉ là một ký ức, vậy tại sao tôi vẫn còn hít thở?',
  'Dẫu tôi có khóc trong câm lặng, hãy nói đi — tôi vẫn còn được phép đau thương chứ?',
  'Nếu tôi đã trao lại cái tên của mình cho người, như thế đã đủ để tôi nói rằng,',
  'cuối cùng tôi cũng đã cố gắng hòa làm một với người lần nữa theo cách này chưa?',
] as const;

export function getSubtitleTranslation(
  trackId: CinemaTrackId,
  cutIdx: number,
  fallbackEn: string,
  lang: 'vi' | 'en',
): string {
  if (trackId === 'custom3' || trackId === 'custom4') return '';
  if (lang === 'en') return fallbackEn;
  const list =
    trackId === 'huntress'
      ? FINALE_VI_TRANSLATIONS
      : trackId === 'custom'
        ? CUSTOM_VI_TRANSLATIONS
        : trackId === 'custom2'
          ? CUSTOM2_VI_TRANSLATIONS
          : trackId === 'custom6'
            ? CUSTOM6_VI_TRANSLATIONS
            : CAROUSEL_VI_TRANSLATIONS;
  return list[cutIdx] ?? fallbackEn;
}

export function getCodaSubtitleText(trackId: CinemaTrackId, lang: 'vi' | 'en'): string {
  if (trackId === 'custom3' || trackId === 'custom4' || trackId === 'custom5') return '';
  if (trackId === 'custom6') {
    return lang === 'vi'
      ? '…Dư âm trên vách đá vô danh vẫn vọng mãi. Ngưỡng tận cùng của đại địa rồi sẽ hiện ra.'
      : '…The echo from the nameless cliff rings on. Someday we will stand upon the edge of ground.';
  }
  if (trackId === 'custom2') {
    return lang === 'vi'
      ? '…Con tàu lặng lẽ trôi xa khỏi quầng lửa chân trời. Mùa đông thanh khiết giữa bầu trời sao.'
      : '…Drifting afar from the burning horizon. An ethereal winter beneath the stellar sky.';
  }
  if (trackId === 'custom') {
    return lang === 'vi'
      ? '…Giai điệu vẫn ngân vang trong chiếc nôi của thời gian. Hơn cả một cơn mộng siêu thanh.'
      : '…A melody composed in the cradle of time. More than just hypertrance.';
  }
  if (trackId === 'huntress') {
    return lang === 'vi'
      ? '…Phòng chờ lặng lẽ cho những vì sao. Tôi và ta vẫn còn tồn tại.'
      : '…A waiting room for the stars. We still persist.';
  }
  return lang === 'vi'
    ? '…Hơi ấm của Okaan trên ELOXSPHERE đổ nát. Tôi vẫn còn tồn tại.'
    : '…Okaan’s warmth on ruined ELOXSPHERE. We still persist.';
}

const SELF_PATTERN =
  /^(tôi|mình|ta|i|i'm|i’m|me|my|myself|mine)$/i;

const CAROUSEL_PATTERN =
  /^(vòng|quay|ngựa|gỗ|xoay|carousel|round|spinning|orbit|drift|dạt|khiêu|vũ|dancing)$/i;

const EMOTION_PATTERN =
  /^(trái|tim|mẹ|hạnh|phúc|hơi|thở|giấc|mơ|ác|mộng|đốm|lửa|hồng|vì|sao|tuyết|ấm|máu|lẻ|loi|nhà|giai|điệu|thời|gian|pháo|hoa|xuân|ký|ức|bầu|trời|heart|mother|mom|happy|breath|breathe|dream|nightmares|ember|stars|stellar|sky|snow|warmth|blood|alone|home|darling|huntress|flesh|feathers|child|wolf|physical|melody|cradle|tonight|fireworks|fire|flowers|spring|springtime|memory|mirror|self)$/i;

const PLEA_PATTERN =
  /^(đừng|dừng|xin|lỗi|đau|sợ|ngã|tan|biến|cầu|lạc|cát|bụi|hoài|nghi|chuyển|nhịp|khóc|quên|bóng|tối|don't|don’t|stop|slow|please|sorry|hurt|afraid|fall|fading|fades|lost|found|dust|tear|beg|kneel|cynical|switch|cry|pray|waste|shade|grieve|hide|forget|died|demise)$/i;

// Multi-word Vietnamese poetic phrases matched first before single-word fallback
const MULTI_WORD_SPECIALS: ReadonlyArray<{ regex: RegExp; kind: SpecialWordKind }> = [
  { regex: /vòng quay ngựa gỗ|vòng quay|ngựa gỗ|xoay mãi|xoay vòng/gi, kind: 'carousel' },
  { regex: /trái tim|hơi thở|giấc mơ|ác mộng|đốm lửa hồng|vì sao|tuyết mềm|hạnh phúc|hơi ấm|lẻ loi|khúc hát ru|nữ thợ săn|giai điệu|chiếc nôi của thời gian|cháy hết mình|pháo hoa|bầu trời sao|mùa xuân|ký ức|bản ngã/gi, kind: 'emotion' },
  { regex: /xin lỗi|đừng dừng lại|đừng chậm lại|tan biến|tổn thương|cát bụi|cầu xin|lạc lối|hoài nghi|chuyển nhịp|bóng tối|đau thương|hòa làm một/gi, kind: 'plea' },
  { regex: /soft snow|my ember|the stars|model home|my heart|in the night|don't stop|getting physical|cradle of time|stellar sky|fireworks shine|become one again/gi, kind: 'emotion' },
];

/**
 * Classifies an individual word or short phrase into a special lyric motif category.
 * Supports Vietnamese ("tôi", "vòng quay", "trái tim", ...), Thai ("หนู", "เรา", "ม้าหมุน", ...),
 * and English ("I", "me", "my", "carousel", "ember", "stars", ...).
 */
export function classifySpecialLyricWord(rawText: string): SpecialWordKind {
  const clean = rawText.trim();
  if (!clean) return 'none';

  // Thai direct checks (Thai has no spaces between words)
  if (/[\u0E00-\u0E7F]/.test(clean)) {
    if (/(หนู|เรา|ฉัน|ชั้น)/.test(clean)) return 'self';
    if (/(ม้าหมุน|หมุน|เจ้าม้า)/.test(clean)) return 'carousel';
    if (/(หัวใจ|แม่|ความสุข|ลมหายใจ|รัก|หัวเราะ|เพลง)/.test(clean)) return 'emotion';
    if (/(อย่า|หยุด|ช่วย|เจ็บ|กลัว|ขอโทษ|จางหาย|ล้ม|มึนหัว|ได้ไหม)/.test(clean)) return 'plea';
    return 'none';
  }

  // Strip surrounding quotes/punctuation for Latin/Vietnamese matching
  const stripped = clean.replace(/^["“”'‘’(—….,!?~]+|["“”'‘’)—….,!?~]+$/g, '');
  if (!stripped) return 'none';

  if (SELF_PATTERN.test(stripped)) return 'self';
  if (CAROUSEL_PATTERN.test(stripped)) return 'carousel';
  if (EMOTION_PATTERN.test(stripped)) return 'emotion';
  if (PLEA_PATTERN.test(stripped)) return 'plea';

  // Multi-word clause check (for canvas clauses like "I am yours", "my ember", "vòng quay")
  if (/\s/.test(stripped)) {
    const words = stripped.split(/\s+/);
    for (const w of words) {
      const k = classifySpecialLyricWord(w);
      if (k === 'self') return 'self';
    }
    for (const w of words) {
      const k = classifySpecialLyricWord(w);
      if (k !== 'none') return k;
    }
  }

  return 'none';
}

/**
 * Tokenizes a subtitle string into plain text and special-word spans so key words
 * (such as "tôi", "vòng quay", "trái tim", "hơi thở", "I", "ember", "stars")
 * receive bespoke editorial animations without any box background.
 */
export function tokenizeSpecialSubtitleText(text: string): SubtitleToken[] {
  if (!text) return [];

  // Step 1: find non-overlapping multi-word phrase matches
  const ranges: Array<{ start: number; end: number; kind: SpecialWordKind }> = [];
  for (const rule of MULTI_WORD_SPECIALS) {
    const re = new RegExp(rule.regex.source, rule.regex.flags);
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const start = m.index;
      const end = start + m[0].length;
      const overlaps = ranges.some((r) => start < r.end && end > r.start);
      if (!overlaps) {
        ranges.push({ start, end, kind: rule.kind });
      }
    }
  }
  ranges.sort((a, b) => a.start - b.start);

  const tokens: SubtitleToken[] = [];
  const pushPlainSegment = (segment: string) => {
    if (!segment) return;
    // Split preserving whitespace so spacing stays exact
    const parts = segment.split(/(\s+)/);
    for (const part of parts) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        tokens.push({ text: part, special: 'none' });
        continue;
      }
      // Preserve leading/trailing punctuation outside the highlighted core word
      const match = part.match(/^([“"‘'(—…]*)(.+?)([”"’')—….,!?~]*)$/);
      if (!match) {
        tokens.push({ text: part, special: classifySpecialLyricWord(part) });
        continue;
      }
      const [, lead, core, trail] = match;
      const kind = classifySpecialLyricWord(core);
      if (kind === 'none') {
        tokens.push({ text: part, special: 'none' });
      } else {
        if (lead) tokens.push({ text: lead, special: 'none' });
        tokens.push({ text: core, special: kind });
        if (trail) tokens.push({ text: trail, special: 'none' });
      }
    }
  };

  let cursor = 0;
  for (const r of ranges) {
    if (r.start > cursor) {
      pushPlainSegment(text.slice(cursor, r.start));
    }
    tokens.push({ text: text.slice(r.start, r.end), special: r.kind });
    cursor = r.end;
  }
  if (cursor < text.length) {
    pushPlainSegment(text.slice(cursor));
  }

  return tokens;
}
