import type { ActNumber } from './director';

export type EditionMode = 'neo-cinema' | 'neo-full' | 'classic';
export type StageVisualTheme = 'neo' | 'carousel';
export type CinemaTrackId = 'carousel' | 'huntress' | 'custom' | 'custom2' | 'custom3' | 'custom4' | 'custom5' | 'custom6';

export interface ActDefinition {
  id: ActNumber;
  roman: string;
  name: string;
  time: number;
  label: string;
}

export interface RawLyricCue {
  t: number;
  end?: number;
  act: ActNumber;
  en: string;
  lang?: 'th' | 'en';
  wolfHowl?: boolean;
  loop?: boolean;
  skip?: boolean;
  abrupt?: boolean;
  c: ReadonlyArray<readonly [string, number, number, 1 | 2 | 3]>;
}

export interface NeoMemoryPlateSpec {
  id: string;
  label: string;
  warmUrl: string;
  vertigoUrl: string;
  crashoutUrl: string;
  epilogueUrl: string;
}

export interface NeoStageState {
  astrolabeSpeedRad: number;
  outerRingSpeedRad: number;
  orbitalTiltX: number;
  orbitalTiltZ: number;
  supernovaIntensity: number;
  supernovaColorHex: number;
  moonTintHex: number;
  keyColorHex: number;
  rimColorHex: number;
  ringColorHex: number;
  fogDensity: number;
  exposure: number;
  memoryTier: 'warm' | 'vertigo' | 'crashout' | 'epilogue';
  plateOpacity: number;
  plateGlitchJitter: number;
  okaanWarmthBlend: number;
}

export interface SubliminalCardState {
  active: boolean;
  cardId: 'none' | 'sinner' | 'savior';
  imageUrl: string;
  title: string;
  opacity: number;
}

export interface VnExpressionState {
  character: 'Shiro' | 'Lucia' | 'Okaan' | 'Rei' | 'Cinnamley' | '初音ミク · Camellia' | '???';
  moodLabel: string;
  imageUrl: string;
  accentTone: 'warm' | 'cool' | 'crimson' | 'ash' | 'amber';
}

export interface PixelCompanionState {
  xPct: number;
  dir: 1 | -1;
  walkPhase: number;
  idleTimer: number;
  lookTimer: number;
  lookDir: 'L' | 'R';
  ouchTimer: number;
  spriteUrl: string;
  moodText: string;
}

export interface ArchiveStandeeItem {
  id: string;
  name: string;
  role: string;
  caption: string;
  imageUrl: string;
  /** Strictly separates official NEODITRONIX canon cast from Collab / Non-Canon guest artworks */
  classification: 'canon' | 'collab';
  collabNote?: string;
  collabNoteVi?: string;
}

export interface CanonCharacterNode {
  id: string;
  name: string;
  alias?: string;
  chapter: string;
  chapterVi: string;
  layer: string;
  layerVi: string;
  role: string;
  roleVi: string;
  summary: string;
  summaryVi: string;
  /** Normalized SVG coordinates on 360x260 relation diagram */
  x: number;
  y: number;
  tone: 'gold' | 'ivory' | 'crimson' | 'amber' | 'cool';
}

export interface CanonCharacterRelation {
  id: string;
  from: string;
  to: string;
  label: string;
  labelVi: string;
  detail: string;
  detailVi: string;
  kind: 'family' | 'bond' | 'conflict' | 'rescue' | 'distinct';
}

export interface CosmicLayerTimelineEntry {
  id: string;
  stratum: string;
  stratumVi: string;
  era: string;
  eraVi: string;
  title: string;
  titleVi: string;
  summary: string;
  summaryVi: string;
  keyNodes: readonly string[];
}

export interface CollabArchiveEntry {
  id: string;
  kind: 'episode' | 'character';
  code: string;
  title: string;
  note: string;
  noteVi: string;
}

export interface ArchiveStickerItem {
  id: string;
  label: string;
  imageUrl: string;
}

export interface ArchiveSceneItem {
  id: string;
  chapter: string;
  title: string;
  caption: string;
  imageUrl: string;
}

export const NEO_CELESTIAL_MOON_URL = './media/neo/celestial-moon.webp';

export const NEO_SHARD_GLITCH_URLS: readonly string[] = [
  './media/neo/cg-ep0-shatter5.webp',
  './media/neo/cg-ep0-collapse.webp',
  './media/neo/cg-ep0-preend.webp',
  './media/neo/cg-ep1-boss.webp',
  './media/neo/cg-crashout1.webp',
  './media/neo/cg-crashout3.webp',
  './media/neo/cg-fight2red.webp',
  './media/neo/cg-ep0-final3.webp',
] as const;

export interface NeoDeadCollapseState {
  collapse: number;
  innerRingDropY: number;
  innerRingTiltX: number;
  innerRingTiltZ: number;
  outerRingDropY: number;
  outerRingTiltX: number;
  outerRingTiltZ: number;
  meridianDropY: number;
  meridianTiltX: number;
  meridianTiltZ: number;
  floorDropY: number;
  floorTiltX: number;
  floorTiltZ: number;
  planetRingBreakTilt: number;
  plateBurstRadius: number;
  plateDropY: number;
  plateTumbleRad: number;
  frameSplitGap: number;
}

/**
 * 8 Floating 3D Memory Glass Plates — GUARANTEED 8/8 unique images per tier (zero duplicates displayed simultaneously).
 * Drawn from Opening Cinematic, Chapter 0 Memory Pieces, and Episode 1 ELOXSPHERE scenes.
 */
export const NEO_MEMORY_PLATES: readonly NeoMemoryPlateSpec[] = [
  {
    id: 'plate-0',
    label: 'Starlight Prayer',
    warmUrl: './media/neo/cg-op-pray.webp',
    vertigoUrl: './media/neo/cg-ep0-paws.webp',
    crashoutUrl: './media/neo/cg-ep0-shatter5.webp',
    epilogueUrl: './media/neo/cg-ep0-wakeup.webp',
  },
  {
    id: 'plate-1',
    label: 'Lucia’s Lilium',
    warmUrl: './media/neo/cg-ep0-lilium.webp',
    vertigoUrl: './media/neo/cg-radiation.webp',
    crashoutUrl: './media/neo/cg-ep0-preend.webp',
    epilogueUrl: './media/neo/cg-ep0-okaan-sky.webp',
  },
  {
    id: 'plate-2',
    label: 'Warm Kitchen',
    warmUrl: './media/neo/cg-ep0-kitchen.webp',
    vertigoUrl: './media/neo/cg-ep0-gloom.webp',
    crashoutUrl: './media/neo/cg-ep0-collapse.webp',
    epilogueUrl: './media/neo/cg-ep1-instrument.webp',
  },
  {
    id: 'plate-3',
    label: 'Memory Prism',
    warmUrl: './media/neo/cg-op-prism.webp',
    vertigoUrl: './media/neo/cg-ep0-final3.webp',
    crashoutUrl: './media/neo/cg-ep1-boss.webp',
    epilogueUrl: './media/neo/cg-rei1.webp',
  },
  {
    id: 'plate-4',
    label: 'Pastel Shelter',
    warmUrl: './media/neo/cg-op-comfort.webp',
    vertigoUrl: './media/neo/cg-ep0-final5.webp',
    crashoutUrl: './media/neo/cg-crashout1.webp',
    epilogueUrl: './media/neo/cg-rei2.webp',
  },
  {
    id: 'plate-5',
    label: 'Instrument Room',
    warmUrl: './media/neo/cg-ep1-instrument.webp',
    vertigoUrl: './media/neo/cg-ep0-cry1.webp',
    crashoutUrl: './media/neo/cg-crashout3.webp',
    epilogueUrl: './media/neo/cg-okaan-remember.webp',
  },
  {
    id: 'plate-6',
    label: '4D Observer',
    warmUrl: './media/neo/cg-ep0-haryn.webp',
    vertigoUrl: './media/neo/cg-ep0-final4.webp',
    crashoutUrl: './media/neo/cg-crashout5.webp',
    epilogueUrl: './media/neo/cg-grave.webp',
  },
  {
    id: 'plate-7',
    label: 'Lullaby Piano',
    warmUrl: './media/neo/cg-piano-lia.webp',
    vertigoUrl: './media/neo/cg-bullied.webp',
    crashoutUrl: './media/neo/cg-fight2red.webp',
    epilogueUrl: './media/neo/cg-piano-okaan.webp',
  },
] as const;

export interface ArchiveLoreEntry {
  id: string;
  tag: string;
  tagVi: string;
  title: string;
  titleVi: string;
  summary: string;
  summaryVi: string;
  points?: readonly string[];
  pointsVi?: readonly string[];
  quote?: string;
  quoteVi?: string;
  imageUrl: string;
}

export const NEO_ARCHIVE_STANDEES: readonly ArchiveStandeeItem[] = [
  {
    id: 'cinnamley',
    name: 'Cinnamley',
    role: 'Collab · Non-Canon Guest',
    caption:
      'Collab character featured in Ep.Custom ("MORE THAN JUST HYPERTRANCE"). Not part of the official NEODITRONIX canon storyline.',
    imageUrl: './media/neo/standee-cinnamley.webp',
    classification: 'collab',
    collabNote: 'Collab guest character · Outside NEODITRONIX canon',
    collabNoteVi: 'Nhân vật Collab · Ngoài cốt truyện chính NEODITRONIX',
  },
  {
    id: 'shiro',
    name: 'Shiro Asahina',
    role: 'Chapter 0 Protagonist · Souta’s Genius Son',
    caption:
      'White-haired son of Souta & Lucia Asahina ("Shiro" — "White" in an extinct language). Wakes completely amnesiac aboard the spacecraft he designed for his mother’s glowing Lilium, weaving IDEAS into CONCEPTS via Constellation as he faces his father’s sins and transformed fur & paws.',
    imageUrl: './media/neo/standee-shiro.webp',
    classification: 'canon',
  },
  {
    id: 'okaan',
    name: 'Okaan',
    role: 'Chapter 1 Protagonist · "Down the Rabbit Hole"',
    caption:
      'Non-human girl adorned with orange blossoms and soft ears who shields Shiro from Chimeras at the end of Chapter 0. Lives on the post-Calamity lower layer with her enthusiastic best friend Lucia Kisaragi — preferring Koroha over idol Keiai.',
    imageUrl: './media/neo/standee-okaan.webp',
    classification: 'canon',
  },
  {
    id: 'rei',
    name: 'Rei',
    role: 'Shiro’s Childhood Best Friend (###)',
    caption:
      'Erased as "###" throughout Shiro’s fragmented memories — the close friend who quietly confessed affection during a sleepover and held Shiro crying the night he fled Souta. Revealed by Lucia Asahina’s decrypted message to still be alive.',
    imageUrl: './media/neo/standee-rei.webp',
    classification: 'canon',
  },
  {
    id: 'reishiro',
    name: 'Rei & Shiro',
    role: 'Before the Mother Earth Supernova',
    caption:
      'Quiet mornings preserved before Souta’s NEODITRONIX project ("The Twelfth Angel") tore their world apart — including the group-project sleepover where ### softly wished to stay closer to Shiro.',
    imageUrl: './media/neo/standee-reishiro.webp',
    classification: 'canon',
  },
  {
    id: 'liaokaan',
    name: 'Lia & Okaan',
    role: 'Collab Crossover Pairing · Non-Canon',
    caption:
      'Collab crossover illustration pairing canon protagonist Okaan with guest character Lia (Lia does not appear in the official NEODITRONIX storyline).',
    imageUrl: './media/neo/standee-eriokaan.webp',
    classification: 'collab',
    collabNote: 'Collab crossover art · Lia is outside NEODITRONIX canon',
    collabNoteVi: 'Tranh Collab · Lia là nhân vật collab ngoài cốt truyện chính',
  },
  {
    id: 'shirosat',
    name: 'Shiro · Awakening',
    role: 'Chapter 0 · Prologue',
    caption:
      'Waking barefoot on the cold metal floor beside glowing pink Lilium flowers, rebuilding language and identity from scratch by linking memory Fragments into Constellations.',
    imageUrl: './media/neo/standee-shirosat.webp',
    classification: 'canon',
  },
  {
    id: 'harynsophia',
    name: 'Haryn & Witness',
    role: 'Collab · Non-Canon Guest Art',
    caption:
      'Collab keepsake illustration featuring guest characters not named in the official NEODITRONIX Chapter 0 or Chapter 1 canon storyline.',
    imageUrl: './media/neo/standee-harynsophia.webp',
    classification: 'collab',
    collabNote: 'Collab guest artwork · Outside NEODITRONIX canon',
    collabNoteVi: 'Tranh Collab · Không xuất hiện trong cốt truyện chính NEODITRONIX',
  },
] as const;

export const NEO_ARCHIVE_SCENES: readonly ArchiveSceneItem[] = [
  {
    id: 'scene-op-intro',
    chapter: 'Opening Cinematic',
    title: 'Adrift in Pink Starlight',
    caption: 'Shiro floats weightless inside drifting pink cosmic dust at the threshold of memory.',
    imageUrl: './media/neo/cg-op-intro.webp',
  },
  {
    id: 'scene-op-pray',
    chapter: 'Opening Cinematic',
    title: 'Starlight Prayer',
    caption: 'Shiro closes his eyes amidst drifting cosmic dust before the memory Constellations align.',
    imageUrl: './media/neo/cg-op-pray.webp',
  },
  {
    id: 'scene-op-prism',
    chapter: 'Opening Cinematic',
    title: 'Glass Memory Prism',
    caption: 'Shiro and Rei sealed inside a fragile crystal keepsake before Souta’s experiments triggered the Mother Earth supernova.',
    imageUrl: './media/neo/cg-op-prism.webp',
  },
  {
    id: 'scene-op-comfort',
    chapter: 'Chapter 0 → Chapter 1',
    title: 'Orange Blossom Shelter',
    caption: 'Okaan kneeling beside a weeping Shiro — gentle eyes adorned with orange blossoms promising he is finally safe.',
    imageUrl: './media/neo/cg-op-comfort.webp',
  },
  {
    id: 'scene-ep0-lilium',
    chapter: 'Chapter 0 · Memory 5',
    title: 'Lucia Asahina’s Glowing Lilium',
    caption: 'Shiro’s mother, Lucia Asahina, gifts young Shiro rare Lilium seeds for his birthday; he promises to grow them on his own spaceship for a thousand years.',
    imageUrl: './media/neo/cg-ep0-lilium.webp',
  },
  {
    id: 'scene-ep0-kitchen',
    chapter: 'Chapter 0 · Memory 1',
    title: 'Souta’s House · Two Microwaves',
    caption: 'A bright memory of Souta’s home — coffee machine, terminals, complex scientific books, and two microwaves hinting at a third person living with them.',
    imageUrl: './media/neo/cg-ep0-kitchen.webp',
  },
  {
    id: 'scene-ep0-paws',
    chapter: 'Chapter 0 · Transformation',
    title: 'White Fur & Paws',
    caption: 'Aboard the spacecraft he designed, Shiro realizes he is no longer fully human — clenching white fur and paws at the climax of Chapter 0.',
    imageUrl: './media/neo/cg-ep0-paws.webp',
  },
  {
    id: 'scene-ep0-final3',
    chapter: 'Chapter 0 · Confrontation',
    title: 'Rei Holding Shiro',
    caption: 'After confronting Souta over NEODITRONIX killing real people, a bruised Shiro flees in the night to ### (Rei), trembling about radio waves and tangled wires.',
    imageUrl: './media/neo/cg-ep0-final3.webp',
  },
  {
    id: 'scene-ep0-shatter5',
    chapter: 'Chapter 0 · Souta’s Confession',
    title: 'Real Voice Before Supernova',
    caption: 'Learning the guiding voice was only an AI, Shiro hears the real Souta Asahina confess to causing Mother Earth’s supernova — before refusing to surrender: “I REFUSE!!!”',
    imageUrl: './media/neo/cg-ep0-shatter5.webp',
  },
  {
    id: 'scene-ep0-preend',
    chapter: 'Chapter 0 · Decrypted Audio',
    title: 'Lucia Asahina’s Final Message',
    caption: 'A partially decrypted recording from mother Lucia Asahina confirms both parents are gone, reveals Shiro’s friend is named “Rei,” and promises Rei still lives.',
    imageUrl: './media/neo/cg-ep0-preend.webp',
  },
  {
    id: 'scene-ep0-wakeup',
    chapter: 'Chapter 0 Ending → Chapter 1',
    title: 'Saved by Okaan',
    caption: 'Inches from being devoured by Chimeras, Shiro is embraced by a non-human girl with soft ears and orange blossoms — Okaan — opening Chapter 1: “Down the Rabbit Hole.”',
    imageUrl: './media/neo/cg-ep0-wakeup.webp',
  },
  {
    id: 'scene-ep1-instrument',
    chapter: 'Episode 1 · Sanctuary',
    title: 'Okaan’s Instrument Room',
    caption: 'Where Shiro’s piano melody echoes Lucia Asahina’s gentle lullaby and brings Okaan to tears.',
    imageUrl: './media/neo/cg-ep1-instrument.webp',
  },
  {
    id: 'scene-ep1-boss',
    chapter: 'Episode 1 · Core',
    title: 'Into the Radiation Core',
    caption: 'Bearing Asahina blood, Shiro steps alone into the lethal Core to draw the Chimeras away from Okaan and Lia.',
    imageUrl: './media/neo/cg-ep1-boss.webp',
  },
  {
    id: 'scene-ep1-remember',
    chapter: 'Episode 1 · Sanctuary',
    title: 'Okaan’s Fragmented Memory',
    caption: 'As Shiro’s melody resonates, buried echoes of a gentler past surface through Okaan’s tears.',
    imageUrl: './media/neo/cg-okaan-remember.webp',
  },
  {
    id: 'scene-ep1-grave',
    chapter: 'Episode 1 · ELOXSPHERE',
    title: 'Silent Memorial',
    caption: 'Beneath ELOXSPHERE’s twilight sky, a weathered marker stands in quiet witness after the Calamities.',
    imageUrl: './media/neo/cg-grave.webp',
  },
  {
    id: 'scene-ep1-rei',
    chapter: 'Episode 1 Finale · Huntress',
    title: 'Rei’s Reunion',
    caption: 'In crimson starlight after the Core collapse, Rei smiles beside Shiro’s bedside — “You are my ember, a waiting room for the stars.”',
    imageUrl: './media/neo/cg-rei2.webp',
  },
] as const;

export const NEO_LORE_CHAPTERS: readonly ArchiveLoreEntry[] = [
  {
    id: 'lore-world',
    tag: 'I · WORLD & NEODITRONIX',
    tagVi: 'I · BỐI CẢNH & NEODITRONIX',
    title: 'Multi-Layered Civilization & Project "The Twelfth Angel"',
    titleVi: 'Vũ trụ đa tầng & Dự án "The Twelfth Angel"',
    summary:
      'Set in a distant future where humanity spans multiple cosmic layers. Souta Asahina founded the secret research organization NEODITRONIX under government security cover — culminating in the leaked project "The Twelfth Angel" and a record 7,623 missing and dead residents in Hakiria Alley.',
    summaryVi:
      'NEODITRONIX diễn ra trong tương lai xa khi nhân loại tồn tại trên nhiều "lớp" (layers) của vũ trụ. Souta Asahina sáng lập tổ chức khoa học bí mật NEODITRONIX dưới vỏ bọc hợp đồng chính phủ — dẫn tới vụ rò rỉ dự án "The Twelfth Angel" và kỷ lục 7,623 cư dân mất tích/tử vong tại Hakiria Alley.',
    points: [
      'Souta Asahina: genius scientist & tragic villain who proclaimed himself humanity’s new God.',
      'Hakiria Alley newspaper leak: 7,623 missing/dead residents tied to "The Twelfth Angel" before the article cuts off.',
      'Lewis Carroll (Alice in Wonderland) motif: a child falling into a strange world and losing themselves.',
    ],
    pointsVi: [
      'Souta Asahina: cha của Shiro, nhà khoa học thiên tài / kẻ phản diện bi kịch tự xưng là Chúa Trời mới.',
      'Tờ báo Hakiria Alley: 7,623 cư dân mất tích & tử vong liên quan tới dự án mật "The Twelfth Angel" (bài báo bị cắt đứt).',
      'Trích dẫn Lewis Carroll (Alice in Wonderland) mở đầu: đứa trẻ bước vào thế giới kỳ diệu và đánh mất chính mình.',
    ],
    quote: '“And so begins the divine hope for humanity. I shall name it NEODITRONIX. And I shall be your God.” — Souta Asahina',
    quoteVi: '“Và vì vậy... Bây giờ bắt đầu hy vọng thiêng liêng cho nhân loại. Tôi sẽ đặt tên nó là NEODITRONIX. Và tôi sẽ là Chúa Trời của các ngươi.” — Souta Asahina',
    imageUrl: './media/neo/cg-ep0-final4.webp',
  },
  {
    id: 'lore-myth',
    tag: 'II · CREATION MYTH & FRAGMENTS',
    tagVi: 'II · HUYỀN THOẠI SÁNG THẾ & FRAGMENTS',
    title: 'Lucia Asahina’s Parable: Fragments, Radiants & Chimeras',
    titleVi: 'Ngụ ngôn của Lucia Asahina: Fragments, Radiants & Chimeras',
    summary:
      'Written by Shiro’s mother, Lucia Asahina: God granted humanity to the angels, but humanity bred cruelty. The angels shattered the Sun and planets, making God weep blood into the River of Life — birthing the "Children of God," who were also slain one by one.',
    summaryVi:
      'Câu chuyện ngụ ngôn do mẹ Shiro — Lucia Asahina — viết: Chúa Trời ban nhân tính cho các thiên thần, nhưng nhân tính dẫn tới tàn ác. Các thiên thần hủy diệt Mặt Trời và các hành tinh khiến Chúa khóc ra máu rơi vào Dòng Sông Sự Sống, tạo nên "Con Cái của Chúa Trời" — nhưng họ cũng bị giết từng người một.',
    points: [
      'Fragments: glowing crystal shards from their corpses drifting like stars across space.',
      'Radiants: surviving transformed beings who retain consciousness (Shiro’s white fur & paws at the end of Ch.0).',
      'Chimeras: soulless, devouring creatures born from shattered fragments.',
    ],
    pointsVi: [
      'Fragments: mảnh thủy tinh phát sáng từ xác chết của họ, trôi bồng bềnh trong vũ trụ như các vì sao.',
      'Radiants: những sinh linh biến đổi vẫn giữ được ý thức (cuối Ch.0, Shiro nhận ra mình có lông trắng và bàn chân thú).',
      'Chimeras: sinh vật từ mảnh vỡ linh hồn suýt nuốt chửng Shiro ở cuối Chương 0.',
    ],
    quote: '“I hate this life as a Fragment.” — Lucia Asahina',
    quoteVi: '“Tôi ghét cuộc sống này như một mảnh vỡ.” — Lucia Asahina',
    imageUrl: './media/neo/cg-ep0-paws.webp',
  },
  {
    id: 'lore-ch0-awakening',
    tag: 'III · CHAPTER 0 · PROLOGUE',
    tagVi: 'III · CHƯƠNG 0 — "THỨC TỈNH"',
    title: 'Amnesia, Constellation & The 5 Memory Fragments',
    titleVi: 'Mất trí nhớ, Constellation & 5 Mảnh Ký Ức',
    summary:
      'Shiro Asahina wakes on a cold metal spaceship floor remembering nothing — not even language or thought. By collecting IDEAS and linking them into CONCEPTS via the Constellation system, he recovers five fragments of his former life.',
    summaryVi:
      'Shiro Asahina tỉnh dậy trên sàn kim loại lạnh của con tàu vũ trụ với ký ức trống rỗng — thậm chí không hiểu "suy nghĩ" hay "ngôn ngữ". Thu thập IDEAS và ghép thành CONCEPTS qua hệ thống Constellation như nối các vì sao, cậu lần lượt nhớ lại 5 mảnh ký ức:',
    points: [
      'Memory 1 (Souta’s House): coffee machine, terminals, science books, and two microwaves — hinting at a 3rd resident.',
      'Memory 2 (Playground): young Souta & Lucia choosing the name "Shiro" ("White" in an extinct language).',
      'Memory 3 (Nameless Friend ###): group-project sleepover where ### quietly confesses liking Shiro.',
      'Memory 4 (5th-Grade Gravity Test): Souta’s gravity regulator lifts young Shiro into the air.',
      'Memory 5 (Glowing Lilium): Lucia Asahina’s birthday seeds; Shiro promises to grow them on his spaceship for 1,000 years.',
    ],
    pointsVi: [
      'Ký ức 1 — Nhà của Souta: máy pha cà phê, terminal, sách khoa học và hai lò vi sóng (dấu hiệu có người thứ ba sống cùng).',
      'Ký ức 2 — Playground: cha mẹ hồi trẻ; "Shiro" là từ ngôn ngữ tuyệt chủng nghĩa là "Trắng".',
      'Ký ức 3 — Người bạn vô danh (###): ngủ lại làm bài nhóm và lén thú nhận thích Shiro khiến cậu bối rối.',
      'Ký ức 4 — Thí nghiệm trọng lực (lớp 5): Souta cho Shiro dẫm lên máy điều chỉnh trọng lực bay lơ lửng.',
      'Ký ức 5 — Hoa Lilium phát sáng: mẹ tặng hạt giống dịp sinh nhật; Shiro hứa trồng trên tàu vũ trụ suốt ngàn năm.',
    ],
    quote: '“You’ll have to be patient... It doesn’t glow yet, but in time it will shine just like you wished!” — Lucia Asahina',
    quoteVi: '“Con sẽ phải kiên nhẫn... Nó không phát sáng bây giờ, nhưng sau một thời gian, nó sẽ phát sáng như con muốn!” — Lucia Asahina',
    imageUrl: './media/neo/cg-ep0-lilium.webp',
  },
  {
    id: 'lore-ch0-truth',
    tag: 'IV · THE CONFRONTATION & SUPERNOVA',
    tagVi: 'IV · XUNG ĐỘT & LỜI THÚ NHẬN CỦA SOUTA',
    title: 'Radio Waves, AI vs Real Souta & Mother Earth’s End',
    titleVi: 'Sóng radio, Souta thật vs AI & Supernova xóa sổ Trái Đất',
    summary:
      'Shiro remembers confronting Souta for murdering real people and fleeing bruised into the night to ###, terrified of radio waves and tangled wires. Then the final tape plays: the voice guiding Shiro was only an AI — the real Souta confesses he triggered Mother Earth’s supernova.',
    summaryVi:
      'Ký ức đau đớn nhất ùa về: Shiro đối chất Souta vì giết người thật rồi chạy trốn trong đêm đến nhà ###, hoảng loạn về sóng radio và những đường dây điện xoắn rối. Băng ghi âm cuối vang lên: giọng nói đồng hành chỉ là AI — Souta thật thú nhận đã khiến Mother Earth (Trái Đất trung tâm) nổ supernova, xóa sạch sự sống trừ Shiro.',
    points: [
      'Shiro escaped aboard the spacecraft he designed himself, leaving the message receiver on.',
      'Real Souta: “I am the villain of the story that ended. You are its hero. ‘Who killed human civilization?’”',
      'Breaking down alone in space (“I’m still too young...”), Shiro rises again: “I REFUSE!!!”',
    ],
    pointsVi: [
      'Shiro thoát lên con tàu vũ trụ tự thiết kế mà quên tắt bộ thu tin nhắn nên nhận được lời trăn trối cuối.',
      'Souta thật: “Tôi là kẻ phản diện của câu chuyện đã kết thúc. Con là anh hùng của nó. ‘Ai đã giết nền văn minh nhân loại?’”',
      'Sụp đổ nức nở giữa vũ trụ rồi đứng dậy chống trả định mệnh: “Không. Tôi không từ bỏ... TÔI TỪ CHỐI!!!”',
    ],
    quote: '“Who killed human civilization? Find the answer to that question for me, Shiro, my dear son.” — Souta Asahina',
    quoteVi: '“‘Ai đã giết nền văn minh nhân loại?’ Hãy tìm câu trả lời cho câu hỏi đó của tôi, Shiro, con yêu.” — Souta Asahina',
    imageUrl: './media/neo/cg-ep0-shatter5.webp',
  },
  {
    id: 'lore-ch0-lucia-okaan',
    tag: 'V · CHAPTER 0 FINALE',
    tagVi: 'V · GIỌNG NÓI CỦA LUCIA & GẶP OKAAN',
    title: 'Rei’s Name Revealed & Okaan’s Rescue',
    titleVi: 'Tiết lộ tên "Rei" & Okaan xuất hiện cứu Shiro',
    summary:
      'A partially decrypted audio file brings back Lucia Asahina’s voice before corrupting: both parents are gone, but Shiro’s childhood friend survived the supernova — their name is "Rei." Moments later, inches from being devoured by Chimeras, Shiro is embraced by Okaan.',
    summaryVi:
      'Một tệp audio mã hóa được giải mã một phần vang lên giọng mẹ — Lucia Asahina — trước khi hỏng: cả cha lẫn mẹ đều đã mất, nhưng người bạn thân của Shiro vẫn còn sống sau supernova và tên cậu ấy là "Rei". Ngay sau đó, khi Shiro gục ngã chỉ cách chimeras một gang tay, Okaan (tai mềm mại, điểm hoa cam) xuất hiện ôm cậu vào lòng.',
    points: [
      'Lucia Asahina’s promise: “Your friend... I promise you he’s still alive. His name is ‘Rei.’”',
      'Okaan comforts the weeping child: “Hey... Just know that you’re safe now, okay? My name is... Okaan.”',
      'Chapter 0 closes with Okaan’s quiet wonder: “...Who is this child...?”',
    ],
    pointsVi: [
      'Lời hứa của mẹ Lucia Asahina: “Mẹ chắc chắn cậu ấy vẫn còn sống. Hãy đi tìm người bạn của con nữa nhé. Tên cậu ấy... là ‘Rei.’”',
      'Okaan ôm lấy Shiro đang khóc gọi mẹ: “Này... Cứ biết rằng con an toàn rồi, được không? Tên con là... Okaan.”',
      'Chương 0 khép lại bằng câu hỏi của Okaan: “...Đứa trẻ này là ai vậy...?”',
    ],
    quote: '“Goodnight, Shiro. When you wake up... everything will be okay again. Mom loves you forever...” — Lucia Asahina',
    quoteVi: '“Chúc con ngủ ngon, Shiro. Khi con thức dậy... mọi thứ sẽ ổn trở lại. Mẹ... mãi mãi yêu con...” — Lucia Asahina',
    imageUrl: './media/neo/cg-ep0-wakeup.webp',
  },
  {
    id: 'lore-ch1-rabbit-hole',
    tag: 'VI · CHAPTER 1 · 11/11/2026',
    tagVi: 'VI · CHƯƠNG 1 — "DOWN THE RABBIT HOLE"',
    title: 'Okaan, Lucia Kisaragi & Life on the Lower Layer',
    titleVi: 'Okaan, Lucia Kisaragi & Đời sống ở tầng dưới',
    summary:
      'The story shifts to Okaan on the post-Calamity lower layer. Woken up for school by her lively best friend Lucia Kisaragi (NOT Shiro’s mother!), Okaan hints she isn’t human (“But I’m not hu—”), visits the Keiai idol pop-up shop to buy a Koroha sticker, and starts every morning with her silly self-pep talk.',
    summaryVi:
      'Góc nhìn chuyển sang Okaan sống trên hành tinh sau thảm họa ở tầng dưới (lower layer). Cô được bạn thân nhiệt tình Lucia Kisaragi (KHÔNG PHẢI mẹ Shiro — Lucia Asahina!) gọi dậy đi học. Okaan để lộ bí ẩn không hoàn toàn là con người (“Nhưng tôi không phải là hu-”) trước khi bị Lucia ngắt lời.',
    points: [
      'Keiai Pop-Up Shop: Lucia Kisaragi buys every limited-edition Keiai figure; Okaan only buys a sticker of Koroha (Keiai’s girlfriend in the show).',
      'Okaan’s room: old slow PC for research & books, a closet full of colorful dresses she rarely wears.',
      'Morning ritual: “A morning a day takes the pain away!” — laughing at her own silliness before meeting “Miss Lucia Kisaragi.”',
    ],
    pointsVi: [
      'Cửa hàng pop-up Keiai: Lucia Kisaragi gom sạch merch & figure Keiai limited; Okaan chỉ mua 1 sticker của Koroha (bạn gái Keiai trong show).',
      'Phòng của Okaan: PC cũ chậm dùng để nghiên cứu và tìm sách, tủ đầy váy màu sắc nhưng cô chỉ mặc đồ thường ngày.',
      'Câu tự động viên mỗi sáng: “A morning a day takes the pain away!” trước khi chạy ra gặp “Miss Lucia Kisaragi”.',
    ],
    quote: '“A morning a day takes the pain away!” — Okaan',
    quoteVi: '“A morning a day takes the pain away!” — Okaan',
    imageUrl: './media/neo/cg-op-comfort.webp',
  },
  {
    id: 'lore-mysteries',
    tag: 'VII · TIMELINE & OPEN MYSTERIES',
    tagVi: 'VII · DÒNG THỜI GIAN & BÍ ẨN BỎ NGỎ',
    title: 'From Mother Earth’s Fall to the Search for Rei',
    titleVi: 'Từ thảm họa Supernova đến hành trình tìm Rei',
    summary:
      'Pre-Calamity Civilization → NEODITRONIX & "The Twelfth Angel" (Hakiria Alley 7,623+) → Mother Earth Supernova → Transformed Shiro escapes & wakes amnesiac under Souta AI → Remembers the truth → Rescued by Okaan → Chapter 1: Finding Rei & rebuilding humanity.',
    summaryVi:
      'Nền văn minh nhân loại → Souta lập NEODITRONIX & Dự án "The Twelfth Angel" (Hakiria Alley 7,623+) → Mother Earth Supernova → Shiro bị biến đổi, thoát lên tàu tự thiết kế & mất trí nhớ → Phục hồi qua AI của Souta, nhớ ra sự thật → Được Okaan cứu → Chương 1: Hành trình tìm Rei & tái thiết nhân loại.',
    points: [
      'Where is Rei now — and how did Rei survive the supernova?',
      'What exactly is Okaan if she is “not human”?',
      'What truly happened inside Project "The Twelfth Angel" & how was Shiro transformed (fur & paws)?',
      'How did Lucia Asahina become a Fragment — and how will a new civilization rise?',
    ],
    pointsVi: [
      'Rei đang ở đâu và đã sống sót qua supernova bằng cách nào?',
      'Okaan thực sự là giống loài gì khi cô nói mình “không phải con người”?',
      'Bản chất thật sự của dự án “The Twelfth Angel” là gì và Shiro đã bị biến đổi ra sao?',
      'Mẹ Lucia Asahina trở thành Fragment như thế nào — và nền văn minh mới sẽ được xây dựng ra sao?',
    ],
    quote: '“I will not give up. I am not alone. I don’t believe you, Dad!! I REFUSE!!!” — Shiro Asahina',
    quoteVi: '“Không. Tôi không từ bỏ. Tôi không một mình. Tôi không tin ông, bố!! TÔI TỪ CHỐI!!!” — Shiro Asahina',
    imageUrl: './media/neo/cg-rei2.webp',
  },
] as const;

export const NEO_ARCHIVE_STICKERS: readonly ArchiveStickerItem[] = [
  { id: 'st-1', label: 'Keepsake 01', imageUrl: './media/neo/sticker-1.webp' },
  { id: 'st-2', label: 'Keepsake 02', imageUrl: './media/neo/sticker-2.webp' },
  { id: 'st-3', label: 'Keepsake 03', imageUrl: './media/neo/sticker-3.webp' },
  { id: 'st-4', label: 'Keepsake 04', imageUrl: './media/neo/sticker-4.webp' },
  { id: 'st-5', label: 'Keepsake 05', imageUrl: './media/neo/sticker-5.webp' },
  { id: 'st-6', label: 'Keepsake 06', imageUrl: './media/neo/sticker-6.webp' },
] as const;

/**
 * STRICTLY OFFICIAL NEODITRONIX CANON CAST ONLY.
 * Zero collab / non-canon characters (Cinnamley, Lia, Haryn, Sophia) may ever appear here.
 */
export const NEO_CANON_CHARACTERS: readonly CanonCharacterNode[] = [
  {
    id: 'shiro',
    name: 'Shiro Asahina',
    alias: '"White" (Extinct Tongue)',
    chapter: 'Chapter 0 · Awakening',
    chapterVi: 'Chương 0 · Thức Tỉnh',
    layer: 'Drifting Vessel → Lower Layer',
    layerVi: 'Tàu Vũ Trụ → Tầng Dưới',
    role: 'Protagonist · Souta & Lucia’s Son',
    roleVi: 'Nhân vật chính Ch.0 · Con trai thiên tài của Souta & Lucia',
    summary:
      'Wakes completely amnesiac aboard the spacecraft he built for his mother’s Lilium. Links IDEAS into CONCEPTS via Constellation, rejects Souta’s despair, and survives onto the lower layer with Okaan.',
    summaryVi:
      'Tỉnh dậy mất trí nhớ hoàn toàn trên con tàu tự thiết kế cùng hoa Lilium của mẹ. Ghép IDEAS thành CONCEPTS qua Constellation, từ chối lời tuyệt vọng của Souta và được Okaan cứu ở tầng dưới.',
    x: 180,
    y: 122,
    tone: 'ivory',
  },
  {
    id: 'souta',
    name: 'Souta Asahina',
    alias: 'Founder of NEODITRONIX',
    chapter: 'Pre-Calamity & Chapter 0',
    chapterVi: 'Tiền Thảm Họa & Chương 0',
    layer: 'Upper Layer · Hakiria Alley 7,623',
    layerVi: 'Tầng Trên · Hakiria Alley 7,623',
    role: 'Shiro’s Father · Tragic Antagonist',
    roleVi: 'Cha của Shiro · Nhà khoa học thiên tài / Phản diện bi kịch',
    summary:
      'Founded NEODITRONIX and led Project "The Twelfth Angel". Built the AI memory guide out of guilt after the Mother Earth Supernova, yet tried to convince Shiro that humanity is doomed.',
    summaryVi:
      'Sáng lập NEODITRONIX và đứng đầu Dự án "The Twelfth Angel". Để lại lời thú tội và AI dẫn dắt ký ức vì ân hận sau Supernova, nhưng lại cố thuyết phục Shiro rằng nhân loại không thể cứu vãn.',
    x: 78,
    y: 44,
    tone: 'crimson',
  },
  {
    id: 'lucia-asahina',
    name: 'Lucia Asahina',
    alias: 'Fragment · Lilium Keeper',
    chapter: 'Pre-Calamity & Chapter 0',
    chapterVi: 'Tiền Thảm Họa & Chương 0',
    layer: 'Upper Layer → Fragment Echo',
    layerVi: 'Tầng Trên → Dư ảnh Fragment',
    role: 'Shiro’s Mother · Author of the Parable',
    roleVi: 'Mẹ của Shiro · Người trao hạt giống Lilium & truyện ngụ ngôn',
    summary:
      'Gentle mother who entrusted Shiro with glowing Lilium seeds and the parable of Fragments, Radiants, and Chimeras. Her decrypted message breaks Souta’s lie and confirms Rei is still alive.',
    summaryVi:
      'Người mẹ dịu dàng trao cho Shiro hạt giống hoa Lilium phát sáng và câu chuyện về Fragments, Radiants và Chimeras. Thông điệp giải mã cuối Ch.0 của bà phá tan lời nói dối của Souta và báo tin Rei còn sống.',
    x: 282,
    y: 44,
    tone: 'gold',
  },
  {
    id: 'rei',
    name: 'Rei',
    alias: 'Redacted as "###"',
    chapter: 'Chapter 0 Memories → Search Arc',
    chapterVi: 'Ký ức Chương 0 → Hành trình tìm kiếm',
    layer: 'Upper Layer → Unknown (Confirmed Alive)',
    layerVi: 'Tầng Trên → Chưa rõ tung tích (Đã xác nhận còn sống)',
    role: 'Shiro’s Childhood Best Friend',
    roleVi: 'Người bạn thân nhất từ thuở nhỏ của Shiro',
    summary:
      'Erased as "###" throughout Shiro’s broken memories until Lucia Asahina’s final message restores the name. Quietly confessed fondness during a sleepover and comforted Shiro the night he fled Souta.',
    summaryVi:
      'Bị xóa thành "###" xuyên suốt các mảnh ký ức của Shiro cho đến khi thông điệp của Lucia Asahina khôi phục tên thật. Từng thầm thổ lộ tình cảm trong buổi ngủ lại và ôm Shiro khóc đêm cậu bỏ trốn.',
    x: 56,
    y: 178,
    tone: 'cool',
  },
  {
    id: 'okaan',
    name: 'Okaan',
    alias: 'Non-Human Rescuer',
    chapter: 'Chapter 0 Ending & Chapter 1',
    chapterVi: 'Cuối Chương 0 & Chương 1',
    layer: 'Post-Calamity Lower Layer',
    layerVi: 'Tầng Dưới Hậu Thảm Họa',
    role: 'Chapter 1 Protagonist · "Down the Rabbit Hole"',
    roleVi: 'Nhân vật chính Chương 1 · "Down the Rabbit Hole"',
    summary:
      'A non-human girl with orange blossoms who rescues Shiro from Chimeras at the end of Chapter 0. Lives on the post-Calamity planet with Lucia Kisaragi and helps bridge Shiro’s new beginning.',
    summaryVi:
      'Cô gái không phải con người mang hoa cam, xuất hiện cứu Shiro khỏi bầy Chimeras ở cuối Chương 0. Sống trên hành tinh hậu thảm họa cùng bạn thân Lucia Kisaragi.',
    x: 224,
    y: 204,
    tone: 'amber',
  },
  {
    id: 'lucia-kisaragi',
    name: 'Lucia Kisaragi',
    alias: 'Not Lucia Asahina',
    chapter: 'Chapter 1 · Pop-Up Shop',
    chapterVi: 'Chương 1 · Cửa hàng Pop-Up',
    layer: 'Post-Calamity Lower Layer',
    layerVi: 'Tầng Dưới Hậu Thảm Họa',
    role: 'Okaan’s Best Friend · Keiai Superfan',
    roleVi: 'Bạn thân nhiệt huyết của Okaan · Fan cuồng idol Keiai',
    summary:
      'Energetic friend of Okaan in Chapter 1 who drags her to the idol Keiai Pop-Up Shop. Distinct person from Shiro’s mother Lucia Asahina despite sharing the given name Lucia.',
    summaryVi:
      'Cô bạn thân sôi nổi của Okaan ở Chương 1, kéo Okaan đi cửa hàng Pop-Up của idol Keiai. Hoàn toàn khác nhân vật với mẹ của Shiro (Lucia Asahina) dù trùng tên Lucia.',
    x: 314,
    y: 164,
    tone: 'amber',
  },
  {
    id: 'keiai-koroha',
    name: 'Keiai & Koroha',
    alias: 'In-World Idol Duo',
    chapter: 'Chapter 1 · Lower Layer Culture',
    chapterVi: 'Chương 1 · Văn hóa Tầng Dưới',
    layer: 'Post-Calamity Lower Layer',
    layerVi: 'Tầng Dưới Hậu Thảm Họa',
    role: 'In-World Idol & Girlfriend',
    roleVi: 'Idol nổi tiếng & bạn gái trong thế giới Chương 1',
    summary:
      'Popular in-world idol Keiai (adored by Lucia Kisaragi) and Keiai’s girlfriend Koroha (whom Okaan quietly prefers), glimpsed during the sunlit Chapter 1 Pop-Up Shop slice of life.',
    summaryVi:
      'Nữ idol Keiai được Lucia Kisaragi hâm mộ cuồng nhiệt cùng bạn gái Koroha (người Okaan thích hơn), xuất hiện qua đời sống thường nhật tại cửa hàng Pop-Up ở Chương 1.',
    x: 314,
    y: 236,
    tone: 'cool',
  },
] as const;

export const NEO_CANON_RELATIONS: readonly CanonCharacterRelation[] = [
  {
    id: 'rel-souta-shiro',
    from: 'souta',
    to: 'shiro',
    label: 'Father · Tragic Rift',
    labelVi: 'Cha con · Vết rạn bi kịch',
    detail:
      'Souta loves Shiro yet drags him into NEODITRONIX’s shadow ("The Twelfth Angel"); Shiro defies Souta’s AI despair with "I REFUSE!!!"',
    detailVi:
      'Souta thương con nhưng lại kéo Shiro vào bóng tối của NEODITRONIX ("The Twelfth Angel"); cuối Ch.0 Shiro bác bỏ lời tuyệt vọng của AI Souta.',
    kind: 'conflict',
  },
  {
    id: 'rel-lucia-shiro',
    from: 'lucia-asahina',
    to: 'shiro',
    label: 'Mother · Lilium & Hope',
    labelVi: 'Mẹ con · Hạt Lilium & Hy vọng',
    detail:
      'Lucia Asahina gives Shiro the Lilium seeds, the Radiants/Chimeras parable, and the decrypted message restoring his will to live.',
    detailVi:
      'Lucia Asahina trao cho Shiro hạt giống hoa Lilium, truyện ngụ ngôn Radiants/Chimeras và tin nhắn giải mã thắp lại hy vọng sống.',
    kind: 'family',
  },
  {
    id: 'rel-souta-lucia',
    from: 'souta',
    to: 'lucia-asahina',
    label: 'Spouses · Broken Home',
    labelVi: 'Vợ chồng · Mái ấm tan vỡ',
    detail:
      'Shiro’s parents before NEODITRONIX and the Mother Earth Supernova shattered their quiet family life.',
    detailVi:
      'Cha mẹ của Shiro trước khi dự án bí mật của NEODITRONIX và thảm họa Supernova phá vỡ mái ấm.',
    kind: 'family',
  },
  {
    id: 'rel-rei-shiro',
    from: 'rei',
    to: 'shiro',
    label: 'Childhood Bond (###)',
    labelVi: 'Bạn thân thuở nhỏ (###)',
    detail:
      'Erased as "###" across Ch.0 memories until Lucia Asahina confirms Rei survived—becoming Shiro’s beacon forward.',
    detailVi:
      'Bị xóa tên thành "###" trong ký ức Ch.0 cho đến khi Lucia Asahina báo tin Rei vẫn còn sống—trở thành mục tiêu tìm kiếm của Shiro.',
    kind: 'bond',
  },
  {
    id: 'rel-okaan-shiro',
    from: 'okaan',
    to: 'shiro',
    label: 'Rescuer · New Dawn',
    labelVi: 'Người cứu mạng · Khởi đầu mới',
    detail:
      'Okaan steps in at the climax of Ch.0 to protect the transformed Shiro from Chimeras on the post-Calamity planet.',
    detailVi:
      'Okaan xuất hiện ở cuối Ch.0 bảo vệ Shiro trước bầy Chimeras trên hành tinh tầng dưới hậu thảm họa.',
    kind: 'rescue',
  },
  {
    id: 'rel-okaan-luciak',
    from: 'okaan',
    to: 'lucia-kisaragi',
    label: 'Ch.1 Best Friends',
    labelVi: 'Đôi bạn thân Chương 1',
    detail:
      'Warm slice-of-life bond in Chapter 1 ("Down the Rabbit Hole"), balancing Okaan’s quiet resilience with Lucia Kisaragi’s energy.',
    detailVi:
      'Đôi bạn thân gắn bó ở Chương 1 ("Down the Rabbit Hole"), cân bằng giữa sự điềm tĩnh của Okaan và năng lượng sôi nổi của Lucia Kisaragi.',
    kind: 'bond',
  },
  {
    id: 'rel-luciak-keiai',
    from: 'lucia-kisaragi',
    to: 'keiai-koroha',
    label: 'Idol Fandom',
    labelVi: 'Fan & Thần tượng',
    detail:
      'Lucia Kisaragi enthusiastically follows idol Keiai’s Pop-Up Shop, while Okaan favors Keiai’s girlfriend Koroha.',
    detailVi:
      'Lucia Kisaragi hâm mộ cuồng nhiệt idol Keiai tại cửa hàng Pop-Up, còn Okaan lại thích cô bạn gái Koroha.',
    kind: 'bond',
  },
  {
    id: 'rel-lucias-distinct',
    from: 'lucia-asahina',
    to: 'lucia-kisaragi',
    label: 'Namesake Only (Distinct)',
    labelVi: 'Chỉ trùng tên (2 người khác nhau)',
    detail:
      'Lucia Asahina (Shiro’s mother in Ch.0) and Lucia Kisaragi (Okaan’s friend in Ch.1) are separate characters across layers.',
    detailVi:
      'Lucia Asahina (mẹ Shiro ở Ch.0) và Lucia Kisaragi (bạn thân Okaan ở Ch.1) là hai nhân vật hoàn toàn tách biệt.',
    kind: 'distinct',
  },
] as const;

/**
 * STRICTLY OFFICIAL NEODITRONIX MULTI-LAYER COSMIC & CHAPTER TIMELINE.
 */
export const NEO_COSMIC_LAYERS_TIMELINE: readonly CosmicLayerTimelineEntry[] = [
  {
    id: 'layer-upper-precalamity',
    stratum: 'Upper Cosmic Layer · Pre-Calamity',
    stratumVi: 'Tầng Vũ Trụ Trên · Tiền Thảm Họa',
    era: '01 · Foundation & Warmth',
    eraVi: '01 · Khởi nguồn & Ký ức ấm áp',
    title: 'Souta’s NEODITRONIX & Quiet Family Days',
    titleVi: 'Tổ chức NEODITRONIX & Những ngày bình yên',
    summary:
      'Humanity flourishes across multiple cosmic layers. Souta Asahina founds NEODITRONIX, introduces Shiro to gravity experiments, and Lucia Asahina nurtures glowing Lilium flowers while Shiro grows close with childhood friend Rei.',
    summaryVi:
      'Nền văn minh nhân loại tồn tại trên nhiều lớp vũ trụ. Souta Asahina sáng lập NEODITRONIX, cho Shiro thử máy trọng lực, mẹ Lucia Asahina chăm hoa Lilium còn Shiro lớn lên bên người bạn thân Rei.',
    keyNodes: ['Souta Asahina', 'Lucia Asahina', 'Shiro Asahina', 'Rei'],
  },
  {
    id: 'layer-twelfth-angel',
    stratum: 'Upper Cosmic Layer · Classified Facility',
    stratumVi: 'Tầng Trên · Cơ sở Mật Hakiria Alley',
    era: '02 · The Fracture',
    eraVi: '02 · Bước ngoặt Bi kịch',
    title: 'Hakiria Alley 7,623 & Project "The Twelfth Angel"',
    titleVi: 'Hakiria Alley 7,623 & Dự án "The Twelfth Angel"',
    summary:
      'Behind government secrecy, Souta escalates Project "The Twelfth Angel". Shiro endures severe psychological trauma and body transformation (fur & paws), fleeing one night into Rei’s arms before Mother Earth collapses in a Supernova.',
    summaryVi:
      'Dưới lớp vỏ bảo mật quốc gia, Souta đẩy mạnh Dự án "The Twelfth Angel". Shiro chịu tổn thương tâm lý nặng và biến đổi cơ thể (lông và bàn chân thú), bỏ chạy trong đêm tới chỗ Rei trước khi Mother Earth diệt vong bởi Supernova.',
    keyNodes: ['Hakiria Alley 7,623', 'The Twelfth Angel', 'Mother Earth Supernova'],
  },
  {
    id: 'layer-drifting-vessel',
    stratum: 'Inter-Layer Deep Space · Drifting Vessel',
    stratumVi: 'Không gian Giữa Các Tầng · Con Tàu Vũ Trụ',
    era: '03 · Chapter 0: Awakening',
    eraVi: '03 · Chương 0: Thức Tỉnh',
    title: 'Amnesia, Constellation & Defying Souta’s AI',
    titleVi: 'Mất trí nhớ, Hệ thống Constellation & Bác bỏ AI Souta',
    summary:
      'Shiro wakes on the cold metal deck knowing nothing—not even language. Gathering IDEAS into CONCEPTS via Constellation, he uncovers his father’s confession, reads Lucia Asahina’s decrypted message confirming Rei lives, and shouts "I REFUSE!!!"',
    summaryVi:
      'Shiro tỉnh dậy trên sàn kim loại lạnh không nhớ gì cả—kể cả ngôn ngữ. Cậu nối IDEAS thành CONCEPTS qua Constellation, đối diện lời thú tội của cha, đọc tin nhắn giải mã từ mẹ Lucia Asahina rằng Rei còn sống và hét lên "TÔI TỪ CHỐI!!!"',
    keyNodes: ['Constellation', 'Fragments / Radiants / Chimeras', 'Lilium'],
  },
  {
    id: 'layer-lower-postcalamity',
    stratum: 'Lower Cosmic Layer · Post-Calamity Planet',
    stratumVi: 'Tầng Vũ Trụ Dưới · Hành Tinh Hậu Thảm Họa',
    era: '04 · Chapter 1: Down the Rabbit Hole',
    eraVi: '04 · Chương 1: Down the Rabbit Hole',
    title: 'Okaan’s Rescue, Lucia Kisaragi & The Search for Rei',
    titleVi: 'Okaan Giải Cứu, Lucia Kisaragi & Hành Trình Tìm Rei',
    summary:
      'Down on the lower layer, non-human girl Okaan rescues Shiro from Chimeras. Alongside her energetic friend Lucia Kisaragi (and slice-of-life moments around idol Keiai & Koroha), Chapter 1 opens the road toward finding Rei and rebuilding civilization.',
    summaryVi:
      'Tại tầng dưới hậu thảm họa, cô gái không phải con người Okaan cứu Shiro khỏi bầy Chimeras. Cùng người bạn sôi nổi Lucia Kisaragi (và những khoảnh khắc đời thường quanh idol Keiai & Koroha), Chương 1 mở ra hành trình tìm Rei và tái thiết nền văn minh.',
    keyNodes: ['Okaan', 'Lucia Kisaragi', 'Keiai & Koroha', 'Search for Rei'],
  },
] as const;

/**
 * Explicitly separated Collab & Non-Canon catalog — NEVER merged into the official NEODITRONIX storyline.
 */
export const NEO_COLLAB_ENTRIES: readonly CollabArchiveEntry[] = [
  {
    id: 'collab-ep-custom1',
    kind: 'episode',
    code: 'Ep.Custom 1',
    title: 'MORE THAN JUST HYPERTRANCE',
    note: 'Collab guest stage featuring Cinnamley · 600 BPM Hypertrance · Outside NEODITRONIX canon.',
    noteVi: 'Màn Collab khách mời với Cinnamley · 600 BPM Hypertrance · Ngoài cốt truyện chính.',
  },
  {
    id: 'collab-ep-custom2',
    kind: 'episode',
    code: 'Ep.Custom 2',
    title: 'Ethereal Winter',
    note: 'Collab orbital supernova & starship showcase · Outside official chapter sequence.',
    noteVi: 'Màn Collab trình diễn 3D Supernova & tàu vũ trụ · Ngoài mạch chương chính thức.',
  },
  {
    id: 'collab-ep-custom3',
    kind: 'episode',
    code: 'Ep.Custom 3',
    title: 'Binary Data',
    note: 'Collab instrumental piano flashback montage · Non-canon visual reel.',
    noteVi: 'Màn Collab nhạc không lời piano hồi ức · Tuyển tập hình ảnh ngoài cốt truyện.',
  },
  {
    id: 'collab-ep-custom4',
    kind: 'episode',
    code: 'Ep.Custom 4',
    title: 'Intro to Ruin (A-Saph)',
    note: 'Collab 175 BPM boss sanctuary stage · Interactive 3D Ruin Map · Non-canon.',
    noteVi: 'Màn Collab nhạc A-Saph (175 BPM) · Bản đồ 3D Thánh đường đổ nát · Ngoài cốt truyện chính.',
  },
  {
    id: 'collab-ep-custom5',
    kind: 'episode',
    code: 'Ep.Custom 5',
    title: 'for.loop (log() vs. A-Saph)',
    note: 'Collab 165 BPM Hardwave WebGL shader & light-beam stage (no rhythm highway) · Non-canon.',
    noteVi: 'Màn Collab nhạc log() vs. A-Saph (165 BPM Hardwave) · Full shader & hiệu ứng ánh sáng (không highway) · Ngoài cốt truyện chính.',
  },
  {
    id: 'collab-ep-custom6',
    kind: 'episode',
    code: 'Ep.Custom 6',
    title: 'Looking for Edge of Ground (Camellia feat. 初音ミク)',
    note: 'Collab 192 BPM Artcore × DnB with 54 LRCLIB-synced JP/EN/VI kinetic lyrics & 8-scene horizon diorama · Non-canon.',
    noteVi: 'Màn Collab nhạc Camellia feat. 初音ミク (192 BPM Artcore × DnB) với 54 câu lời sync chuẩn LRCLIB (JP + EN/VI) & 8 cảnh đường chân trời · Ngoài cốt truyện chính.',
  },
  {
    id: 'collab-chars',
    kind: 'character',
    code: 'Collab Cast',
    title: 'Cinnamley · Lia · Haryn & Witness',
    note: 'Crossover & guest illustrations kept in the Cast gallery — never part of official NEODITRONIX canon.',
    noteVi: 'Các nhân vật giao lưu / tranh khách mời trong mục Cast — không thuộc cốt truyện chính thức của NEODITRONIX.',
  },
] as const;

export const FINALE_DURATION_SEC = 289.046;

/**
 * 5 Waveform-locked Acts for Chapter 1 / Episode 1 Finale ("Huntress", 04:49).
 */
export const FINALE_ACTS: readonly ActDefinition[] = [
  { id: 1, roman: 'I',   name: 'Nocturne',     time: 0.00,   label: '00:00' },
  { id: 2, roman: 'II',  name: 'Nightmares',   time: 91.92,  label: '01:31' },
  { id: 3, roman: 'III', name: 'Soft Snow',    time: 120.50, label: '02:00' },
  { id: 4, roman: 'IV',  name: 'Ember',        time: 176.29, label: '02:56' },
  { id: 5, roman: 'V',   name: 'Wolf & Stars', time: 229.04, label: '03:49' },
] as const;

/**
 * Complete 36 LRC-synced lyric cues for Episode 1 Finale ("Huntress").
 * Instrumental pause boundaries ([01:26.64], [01:56.46], [02:52.49], [04:16.84])
 * are encoded as explicit `end` values so subtitles & kinetic typography clear cleanly.
 */
export const FINALE_RAW_CUES: readonly RawLyricCue[] = [
  // Act I — Nocturne (Verse 1: 00:37.08 .. 01:26.64)
  { t: 37.08, act: 1, lang: 'en', en: 'Huntress in the night', c: [['Huntress', 0.00, 2.20, 3], ['in the night', 2.25, 2.90, 2]] },
  { t: 43.21, act: 1, lang: 'en', en: 'Touch me slowly', c: [['Touch me', 0.00, 2.10, 2], ['slowly', 2.15, 2.40, 2]] },
  { t: 48.61, act: 1, lang: 'en', en: 'I am yours', c: [['I am yours', 0.00, 4.20, 3]] },
  { t: 54.09, act: 1, lang: 'en', en: 'Let me know your flesh', c: [['Let me know', 0.00, 2.80, 1], ['your flesh', 2.85, 3.60, 2]] },
  { t: 61.77, act: 1, lang: 'en', en: 'Tear into my everything', c: [['Tear into', 0.00, 2.20, 2], ['my everything', 2.25, 3.00, 3]] },
  { t: 67.63, act: 1, lang: 'en', en: 'Let the blood come as we make love', c: [['Let the blood come', 0.00, 2.85, 2], ['as we make love', 2.90, 3.10, 3]] },
  { t: 74.13, act: 1, lang: 'en', en: 'Fuck me into dust', c: [['Fuck me', 0.00, 2.10, 3], ['into dust', 2.15, 2.85, 3]] },
  { t: 79.71, end: 86.64, act: 1, lang: 'en', en: 'So that I can serve my purpose', c: [['So that I can', 0.00, 2.60, 1], ['serve my purpose', 2.65, 3.80, 3]] },

  // Act II — Nightmares (Chorus 1 shoegaze surge: 01:31.92 .. 01:56.46)
  { t: 91.92, act: 2, lang: 'en', en: "I'm dancing with my nightmares", c: [["I'm dancing", 0.00, 1.55, 2], ['with my nightmares', 1.60, 2.00, 3]] },
  { t: 95.68, act: 2, lang: 'en', en: 'And learning to be held again', c: [['And learning', 0.00, 1.85, 1], ['to be held again', 1.90, 3.10, 3]] },
  { t: 101.24, act: 2, lang: 'en', en: 'Every little dream I had', c: [['Every little dream', 0.00, 1.40, 2], ['I had', 1.42, 0.70, 1]] },
  { t: 103.36, act: 2, lang: 'en', en: 'Is just around the bend', c: [['Is just around', 0.00, 1.60, 1], ['the bend', 1.65, 2.10, 2]] },
  { t: 107.46, act: 2, lang: 'en', en: 'I remember trusting like a child', c: [['I remember trusting', 0.00, 1.85, 2], ['like a child', 1.90, 1.40, 2]] },
  { t: 110.85, act: 2, lang: 'en', en: 'Still alone', c: [['Still alone', 0.00, 2.25, 3]] },
  { t: 113.23, end: 116.46, act: 2, lang: 'en', en: 'In a model home', c: [['In a model home', 0.00, 3.10, 3]] },

  // Act III — Soft Snow (Verse 2 warmth: 02:00.50 .. 02:52.49)
  { t: 120.50, act: 3, lang: 'en', en: 'Huntress in the night', c: [['Huntress', 0.00, 2.40, 2], ['in the night', 2.45, 3.10, 2]] },
  { t: 126.74, act: 3, lang: 'en', en: 'I have longed for', c: [['I have longed for', 0.00, 4.40, 2]] },
  { t: 132.02, act: 3, lang: 'en', en: 'You all my life', c: [['You', 0.00, 1.80, 3], ['all my life', 1.85, 3.10, 2]] },
  { t: 137.62, act: 3, lang: 'en', en: 'Show me your desires', c: [['Show me', 0.00, 2.40, 1], ['your desires', 2.45, 3.60, 2]] },
  { t: 144.50, act: 3, lang: 'en', en: 'As I kneel before you', c: [['As I kneel', 0.00, 2.20, 2], ['before you', 2.25, 2.80, 2]] },
  { t: 149.92, act: 3, lang: 'en', en: 'My feathers do soften', c: [['My feathers', 0.00, 2.40, 2], ['do soften', 2.45, 3.20, 2]] },
  { t: 156.28, act: 3, lang: 'en', en: 'Baptized in soft snow', c: [['Baptized', 0.00, 1.85, 2], ['in soft snow', 1.90, 2.50, 3]] },
  { t: 160.82, act: 3, lang: 'en', en: 'I begin to drift like in a dream', c: [['I begin to drift', 0.00, 2.60, 2], ['like in a dream', 2.65, 3.10, 2]] },
  { t: 166.97, end: 172.49, act: 3, lang: 'en', en: 'And everything I am congeals in warmth', c: [['And everything I am', 0.00, 2.55, 2], ['congeals in warmth', 2.60, 2.80, 3]] },

  // Act IV — Ember (Orchestral Strings & Starlight Bridge: 02:56.29 .. 03:49.00)
  { t: 176.29, act: 4, lang: 'en', en: 'Darling, fallen to faithlessness', c: [['Darling,', 0.00, 2.40, 2], ['fallen to faithlessness', 2.50, 5.20, 2]] },
  { t: 185.77, act: 4, lang: 'en', en: 'Let me show you my heart', c: [['Let me show you', 0.00, 2.10, 1], ['my heart', 2.15, 2.30, 3]] },
  { t: 190.41, act: 4, lang: 'en', en: 'You are my ember', c: [['You are', 0.00, 1.65, 2], ['my ember', 1.70, 2.60, 3]] },
  { t: 194.93, act: 4, lang: 'en', en: 'A waiting room for the stars', c: [['A waiting room', 0.00, 1.35, 2], ['for the stars', 1.40, 1.45, 2]] },
  { t: 197.87, act: 4, lang: 'en', en: 'A waiting room for the stars', c: [['A waiting room', 0.00, 1.70, 2], ['for the stars', 1.75, 2.05, 3]] },
  { t: 201.86, act: 4, lang: 'en', en: 'You were lost and then found', c: [['You were lost', 0.00, 2.45, 2], ['and then found', 2.50, 3.10, 3]] },
  { t: 208.01, act: 4, lang: 'en', en: 'Still we live in consequence', c: [['Still we live', 0.00, 2.60, 2], ['in consequence', 2.65, 3.80, 2]] },
  { t: 215.19, act: 4, lang: 'en', en: 'You are my ember', c: [['You are', 0.00, 1.60, 2], ['my ember', 1.65, 2.50, 3]] },
  { t: 219.53, act: 4, lang: 'en', en: 'A waiting room for the stars', c: [['A waiting room', 0.00, 1.45, 2], ['for the stars', 1.50, 1.55, 2]] },
  { t: 222.65, end: 228.50, act: 4, lang: 'en', en: 'A waiting room for the stars', c: [['A waiting room', 0.00, 2.20, 2], ['for the stars', 2.25, 3.10, 3]] },

  // Act V — Wolf & Stars (Wolf howl + Final Reunion Supernova: 03:49.04 .. 04:16.84)
  { t: 229.04, act: 5, lang: 'en', wolfHowl: true, en: '(Wolf howls)', c: [['(Wolf howls)', 0.00, 2.05, 3]] },
  { t: 231.18, act: 5, lang: 'en', en: "I'm dancing with my nightmares", c: [["I'm dancing", 0.00, 1.55, 2], ['with my nightmares', 1.60, 2.00, 3]] },
  { t: 234.86, act: 5, lang: 'en', en: 'And learning to be held again', c: [['And learning', 0.00, 2.10, 2], ['to be held again', 2.15, 3.30, 3]] },
  { t: 240.64, act: 5, lang: 'en', en: 'Every little dream I had', c: [['Every little dream', 0.00, 1.35, 2], ['I had', 1.38, 0.65, 1]] },
  { t: 242.72, act: 5, lang: 'en', en: 'Is just around the bend', c: [['Is just around', 0.00, 1.65, 2], ['the bend', 1.70, 2.15, 2]] },
  { t: 246.84, act: 5, lang: 'en', en: 'I remember trusting like a child', c: [['I remember trusting', 0.00, 1.85, 2], ['like a child', 1.90, 1.35, 2]] },
  { t: 250.16, act: 5, lang: 'en', en: 'Still alone', c: [['Still alone', 0.00, 2.25, 3]] },
  { t: 252.64, end: 256.84, act: 5, lang: 'en', en: 'In a model home', c: [['In a model home', 0.00, 4.05, 3]] },
] as const;

export const CUSTOM_DURATION_SEC = 306.0;

/**
 * 5 Waveform-locked Acts for Ep.Custom ("MORE THAN JUST HYPERTRANCE", 05:06).
 */
export const CUSTOM_ACTS: readonly ActDefinition[] = [
  { id: 1, roman: 'I',   name: 'Physical Signal',       time: 0.00,   label: '00:00' },
  { id: 2, roman: 'II',  name: 'Switch Overload',       time: 25.80,  label: '00:25' },
  { id: 3, roman: 'III', name: 'Cynical Euphoria',      time: 87.60,  label: '01:27' },
  { id: 4, roman: 'IV',  name: 'Cradle of Time',        time: 152.20, label: '02:32' },
  { id: 5, roman: 'V',   name: 'Hypertrance Supernova', time: 196.80, label: '03:16' },
] as const;

/**
 * Complete 19 waveform-synced lyric cues for Ep.Custom ("MORE THAN JUST HYPERTRANCE").
 * Covers [Intro], [Drop] Switch!, [Verse], [Build], [Bridge], and final [Drop] Supernova Anthem.
 */
export const CUSTOM_RAW_CUES: readonly RawLyricCue[] = [
  // Act I — Physical Signal ([Intro]: 00:05.20 .. 00:25.55)
  {
    t: 5.20,
    end: 10.15,
    act: 1,
    lang: 'en',
    en: "Lead the way, hold me 'cuz tonight we're getting physical, getting physical baby",
    c: [
      ['Lead the way, hold me', 0.00, 2.05, 2],
      ["'cuz tonight we're getting physical,", 2.10, 1.55, 3],
      ['getting physical baby', 3.68, 1.25, 2],
    ],
  },
  {
    t: 10.30,
    end: 15.30,
    act: 1,
    lang: 'en',
    en: "Come and play, don't be catchin' feelings 'cuz I'm cynical, 'cuz I'm cynical baby",
    c: [
      ['Come and play,', 0.00, 1.15, 2],
      ["don't be catchin' feelings", 1.18, 1.35, 2],
      ["'cuz I'm cynical, 'cuz I'm cynical baby", 2.56, 2.38, 3],
    ],
  },
  {
    t: 15.50,
    end: 20.45,
    act: 1,
    lang: 'en',
    en: "Lead the way, hold me 'cuz tonight we're getting physical, getting physical baby",
    c: [
      ['Lead the way, hold me', 0.00, 2.05, 2],
      ["'cuz tonight we're getting physical,", 2.10, 1.55, 3],
      ['getting physical baby', 3.68, 1.25, 2],
    ],
  },
  {
    t: 20.60,
    end: 25.55,
    act: 1,
    lang: 'en',
    en: "Come and play, don't be catchin' feelings 'cuz I'm cynical, 'cuz I'm cynical baby",
    c: [
      ['Come and play,', 0.00, 1.15, 2],
      ["don't be catchin' feelings", 1.18, 1.35, 2],
      ["'cuz I'm cynical, 'cuz I'm cynical baby", 2.56, 2.35, 3],
    ],
  },

  // Act II — Switch Overload ([Drop]: 00:46.20 Switch! & 01:05.60 vocal trigger)
  {
    t: 46.20,
    end: 48.20,
    act: 2,
    lang: 'en',
    en: 'Switch!',
    c: [['SWITCH!', 0.00, 1.85, 3]],
  },
  {
    t: 65.60,
    end: 68.80,
    act: 2,
    lang: 'en',
    en: "Lead the way, hold me 'cuz tonight we're getting physical",
    c: [
      ['Lead the way, hold me', 0.00, 1.45, 2],
      ["'cuz tonight we're getting physical", 1.48, 1.65, 3],
    ],
  },

  // Act III — Cynical Euphoria ([Verse]: 01:28.00 .. 01:48.80 & [Build]: 01:49.20 .. 01:59.10)
  {
    t: 88.00,
    end: 93.00,
    act: 3,
    lang: 'en',
    en: "Lead the way, hold me 'cuz tonight we're getting physical, getting physical baby",
    c: [
      ['Lead the way, hold me', 0.00, 2.05, 2],
      ["'cuz tonight we're getting physical,", 2.10, 1.55, 3],
      ['getting physical baby', 3.68, 1.25, 2],
    ],
  },
  {
    t: 93.20,
    end: 98.25,
    act: 3,
    lang: 'en',
    en: "Come and play, don't be catchin' feelings 'cuz I'm cynical, 'cuz I'm cynical baby",
    c: [
      ['Come and play,', 0.00, 1.15, 2],
      ["don't be catchin' feelings", 1.18, 1.35, 2],
      ["'cuz I'm cynical, 'cuz I'm cynical baby", 2.56, 2.40, 3],
    ],
  },
  {
    t: 98.50,
    end: 103.50,
    act: 3,
    lang: 'en',
    en: "Lead the way, hold me 'cuz tonight we're getting physical, getting physical baby",
    c: [
      ['Lead the way, hold me', 0.00, 2.05, 2],
      ["'cuz tonight we're getting physical,", 2.10, 1.55, 3],
      ['getting physical baby', 3.68, 1.25, 2],
    ],
  },
  {
    t: 103.70,
    end: 108.80,
    act: 3,
    lang: 'en',
    en: "Come and play, don't be catchin' feelings 'cuz I'm cynical, 'cuz I'm cynical baby",
    c: [
      ['Come and play,', 0.00, 1.15, 2],
      ["don't be catchin' feelings", 1.18, 1.35, 2],
      ["'cuz I'm cynical, 'cuz I'm cynical baby", 2.56, 2.40, 3],
    ],
  },
  {
    t: 109.20,
    end: 114.15,
    act: 3,
    lang: 'en',
    en: "Lead the way, hold me 'cuz tonight we're getting physical, getting physical baby",
    c: [
      ['Lead the way, hold me', 0.00, 2.05, 2],
      ["'cuz tonight we're getting physical,", 2.10, 1.55, 3],
      ['getting physical baby', 3.68, 1.20, 3],
    ],
  },
  {
    t: 114.30,
    end: 119.10,
    act: 3,
    lang: 'en',
    en: "Come and play, don't be catchin' feelings 'cuz I'm cynical, 'cuz I'm cynical baby",
    c: [
      ['Come and play,', 0.00, 1.15, 2],
      ["don't be catchin' feelings", 1.18, 1.35, 2],
      ["'cuz I'm cynical, 'cuz I'm cynical baby", 2.56, 2.20, 3],
    ],
  },

  // Act IV — Cradle of Time ([Bridge]: 02:33.00 .. 02:56.40 & pre-cataclysm drop cue)
  {
    t: 153.00,
    end: 158.60,
    act: 4,
    lang: 'en',
    en: 'A melody composed in the cradle of time',
    c: [
      ['A melody composed', 0.00, 2.55, 2],
      ['in the cradle of time', 2.60, 2.95, 3],
    ],
  },
  {
    t: 174.20,
    end: 176.40,
    act: 4,
    lang: 'en',
    en: 'The stars align in it...',
    c: [['The stars...', 0.00, 2.10, 3]],
  },
  {
    t: 194.20,
    end: 196.70,
    act: 4,
    lang: 'en',
    en: 'The stars align in it...',
    c: [['The stars...', 0.00, 2.35, 3]],
  },

  // Act V — Hypertrance Supernova (Final [Drop] Anthem: 04:19.20 .. 04:40.20)
  {
    t: 259.20,
    end: 264.15,
    act: 5,
    lang: 'en',
    en: "Lead the way, hold me 'cuz tonight we're getting physical, getting physical baby",
    c: [
      ['Lead the way, hold me', 0.00, 2.05, 2],
      ["'cuz tonight we're getting physical,", 2.10, 1.55, 3],
      ['getting physical baby', 3.68, 1.25, 3],
    ],
  },
  {
    t: 264.30,
    end: 269.30,
    act: 5,
    lang: 'en',
    en: "Come and play, don't be catchin' feelings 'cuz I'm cynical, 'cuz I'm cynical baby",
    c: [
      ['Come and play,', 0.00, 1.15, 2],
      ["don't be catchin' feelings", 1.18, 1.35, 2],
      ["'cuz I'm cynical, 'cuz I'm cynical baby", 2.56, 2.40, 3],
    ],
  },
  {
    t: 269.50,
    end: 274.45,
    act: 5,
    lang: 'en',
    en: "Lead the way, hold me 'cuz tonight we're getting physical, getting physical baby",
    c: [
      ['Lead the way, hold me', 0.00, 2.05, 2],
      ["'cuz tonight we're getting physical,", 2.10, 1.55, 3],
      ['getting physical baby', 3.68, 1.25, 3],
    ],
  },
  {
    t: 274.60,
    end: 280.20,
    act: 5,
    lang: 'en',
    en: "Come and play, don't be catchin' feelings 'cuz I'm cynical, 'cuz I'm cynical baby",
    c: [
      ['Come and play,', 0.00, 1.15, 2],
      ["don't be catchin' feelings", 1.18, 1.35, 2],
      ["'cuz I'm cynical, 'cuz I'm cynical baby", 2.56, 2.80, 3],
    ],
  },
] as const;

export const CUSTOM2_DURATION_SEC = 193.0;

/**
 * 5 Waveform-locked Acts for Ep.Custom 2 ("Ethereal Winter" — 03:13, 174 BPM).
 * Story perspective: Watching a distant planetary explosion from afar aboard an orbital spaceship.
 */
export const CUSTOM2_ACTS: readonly ActDefinition[] = [
  { id: 1, roman: 'I',   name: 'Orbital Drift',         time: 0.00,  label: '00:00' },
  { id: 2, roman: 'II',  name: 'Supernova Ignition',    time: 27.46, label: '00:27' },
  { id: 3, roman: 'III', name: 'The Stellar Sky',       time: 52.26, label: '00:52' },
  { id: 4, roman: 'IV',  name: 'Springtime Fades',      time: 73.72, label: '01:13' },
  { id: 5, roman: 'V',   name: 'Ethereal Winter',       time: 96.08, label: '01:36' },
] as const;

/**
 * Complete 34 exact LRC-synced lyric cues (4 stanzas) for Ep.Custom 2 ("Ethereal Winter").
 */
export const CUSTOM2_RAW_CUES: readonly RawLyricCue[] = [
  // Stanza 1 — Act II: Supernova Ignition (00:27.46 .. 00:50.80)
  {
    t: 27.46,
    end: 29.70,
    act: 2,
    lang: 'en',
    en: 'If I had died, would you still keep me inside?',
    c: [
      ['If I had died,', 0.00, 0.95, 2],
      ['would you still keep me inside?', 0.98, 1.24, 3],
    ],
  },
  {
    t: 29.75,
    end: 32.40,
    act: 2,
    lang: 'en',
    en: 'If I wiped all my mind, would you cry as fireworks shine?',
    c: [
      ['If I wiped all my mind,', 0.00, 1.18, 2],
      ['would you cry as fireworks shine?', 1.21, 1.42, 3],
    ],
  },
  {
    t: 32.45,
    end: 35.20,
    act: 2,
    lang: 'en',
    en: 'If I let you to cry, do I need to stop that fire?',
    c: [
      ['If I let you to cry,', 0.00, 1.22, 2],
      ['do I need to stop that fire?', 1.25, 1.48, 3],
    ],
  },
  {
    t: 35.26,
    end: 37.86,
    act: 2,
    lang: 'en',
    en: 'If I had ended my demise, would you still remain alive?',
    c: [
      ['If I had ended my demise,', 0.00, 1.24, 2],
      ['would you still remain alive?', 1.27, 1.31, 3],
    ],
  },
  {
    t: 37.91,
    end: 38.28,
    act: 2,
    lang: 'en',
    en: 'Oh, tell me—',
    c: [['Oh, tell me—', 0.00, 0.36, 3]],
  },
  {
    t: 38.30,
    end: 40.64,
    act: 2,
    lang: 'en',
    en: 'How should I pray if it all just goes to waste?',
    c: [
      ['How should I pray', 0.00, 1.02, 2],
      ['if it all just goes to waste?', 1.05, 1.26, 3],
    ],
  },
  {
    t: 40.69,
    end: 43.36,
    act: 2,
    lang: 'en',
    en: '’Cause when I look in the mirror, I see just you anyway.',
    c: [
      ['’Cause when I look in the mirror,', 0.00, 1.32, 2],
      ['I see just you anyway.', 1.35, 1.30, 3],
    ],
  },
  {
    t: 43.42,
    end: 46.12,
    act: 2,
    lang: 'en',
    en: 'Would you say, really say—that I’m real, like all the same,',
    c: [
      ['Would you say, really say—', 0.00, 1.28, 2],
      ['that I’m real, like all the same,', 1.31, 1.36, 3],
    ],
  },
  {
    t: 46.18,
    end: 50.80,
    act: 2,
    lang: 'en',
    en: "As I lay down on the ground that wasn't real anyway?",
    c: [
      ['As I lay down on the ground', 0.00, 2.05, 2],
      ["that wasn't real anyway?", 2.10, 2.45, 3],
    ],
  },

  // Stanza 2 — Act III: The Stellar Sky (00:52.26 .. 01:13.50)
  {
    t: 52.26,
    end: 56.86,
    act: 3,
    lang: 'en',
    en: 'As flowers bloom as I tried to forget.',
    c: [
      ['As flowers bloom', 0.00, 2.10, 2],
      ['as I tried to forget.', 2.15, 2.40, 2],
    ],
  },
  {
    t: 56.94,
    end: 62.60,
    act: 3,
    lang: 'en',
    en: 'But the sky was too blue, It felt so wrong in my chest.',
    c: [
      ['But the sky was too blue,', 0.00, 2.65, 2],
      ['It felt so wrong in my chest.', 2.70, 2.90, 3],
    ],
  },
  {
    t: 62.69,
    end: 65.62,
    act: 3,
    lang: 'en',
    en: 'The spring came soft, but why does it feel so wrong.',
    c: [
      ['The spring came soft,', 0.00, 1.32, 2],
      ['but why does it feel so wrong.', 1.36, 1.54, 2],
    ],
  },
  {
    t: 65.68,
    end: 68.06,
    act: 3,
    lang: 'en',
    en: 'Was this a role that I had played along...',
    c: [
      ['Was this a role', 0.00, 1.08, 2],
      ['that I had played along...', 1.12, 1.24, 2],
    ],
  },
  {
    t: 68.12,
    end: 69.76,
    act: 3,
    lang: 'en',
    en: 'As I watched the STELLAR SKY,',
    c: [
      ['As I watched', 0.00, 0.72, 2],
      ['the STELLAR SKY,', 0.75, 0.86, 3],
    ],
  },
  {
    t: 69.81,
    end: 73.50,
    act: 3,
    lang: 'en',
    en: 'Is this the SELF that I had tried to hide away all these time....',
    c: [
      ['Is this the SELF', 0.00, 1.38, 3],
      ['that I had tried to hide away all these time....', 1.42, 2.22, 2],
    ],
  },

  // Stanza 3 — Act IV: Springtime Fades in Shade (01:13.72 .. 01:35.85)
  {
    t: 73.72,
    end: 76.44,
    act: 4,
    lang: 'en',
    en: 'But then the spring had slowly come to a close.',
    c: [
      ['But then the spring', 0.00, 1.24, 2],
      ['had slowly come to a close.', 1.28, 1.40, 2],
    ],
  },
  {
    t: 76.50,
    end: 79.38,
    act: 4,
    lang: 'en',
    en: 'My hands were warm but it no longer moved like I had chose.',
    c: [
      ['My hands were warm', 0.00, 1.26, 2],
      ['but it no longer moved like I had chose.', 1.30, 1.54, 2],
    ],
  },
  {
    t: 79.44,
    end: 82.05,
    act: 4,
    lang: 'en',
    en: 'I tried to speak but the voice no longer feels my own.',
    c: [
      ['I tried to speak', 0.00, 1.18, 2],
      ['but the voice no longer feels my own.', 1.22, 1.36, 3],
    ],
  },
  {
    t: 82.11,
    end: 84.78,
    act: 4,
    lang: 'en',
    en: 'As we had seem to grown as he left me here all alone.',
    c: [
      ['As we had seem to grown', 0.00, 1.22, 2],
      ['as he left me here all alone.', 1.26, 1.38, 3],
    ],
  },
  {
    t: 84.83,
    end: 85.74,
    act: 4,
    lang: 'en',
    en: 'As flowers fall through,',
    c: [['As flowers fall through,', 0.00, 0.88, 2]],
  },
  {
    t: 85.78,
    end: 87.52,
    act: 4,
    lang: 'en',
    en: 'The sky had shined anew,',
    c: [['The sky had shined anew,', 0.00, 1.70, 2]],
  },
  {
    t: 87.58,
    end: 89.96,
    act: 4,
    lang: 'en',
    en: 'As springtime slowly fades away.',
    c: [
      ['As springtime', 0.00, 1.04, 2],
      ['slowly fades away.', 1.08, 1.26, 3],
    ],
  },
  {
    t: 90.03,
    end: 91.78,
    act: 4,
    lang: 'en',
    en: 'I was there but not enough to stay.',
    c: [
      ['I was there', 0.00, 0.78, 2],
      ['but not enough to stay.', 0.82, 0.90, 3],
    ],
  },
  {
    t: 91.84,
    end: 93.16,
    act: 4,
    lang: 'en',
    en: 'Slowly drift away...',
    c: [['Slowly drift away...', 0.00, 1.28, 2]],
  },
  {
    t: 93.21,
    end: 95.85,
    act: 4,
    lang: 'en',
    en: 'end up in a shade...',
    c: [['end up in a shade...', 0.00, 2.58, 3]],
  },

  // Stanza 4 — Act V: Ethereal Winter / Become One Again (01:36.08 .. 01:59.50)
  {
    t: 96.08,
    end: 98.58,
    act: 5,
    lang: 'en',
    en: "If I don't speak, does it mean that I'll be fine?",
    c: [
      ["If I don't speak,", 0.00, 1.08, 2],
      ["does it mean that I'll be fine?", 1.12, 1.34, 3],
    ],
  },
  {
    t: 98.64,
    end: 101.34,
    act: 5,
    lang: 'en',
    en: 'If I stop showing up, will you call me back this time?',
    c: [
      ['If I stop showing up,', 0.00, 1.20, 2],
      ['will you call me back this time?', 1.24, 1.42, 3],
    ],
  },
  {
    t: 101.40,
    end: 104.00,
    act: 5,
    lang: 'en',
    en: 'As I watch you grow up with name used to be mine.',
    c: [
      ['As I watch you grow up', 0.00, 1.18, 2],
      ['with name used to be mine.', 1.22, 1.34, 3],
    ],
  },
  {
    t: 104.05,
    end: 106.72,
    act: 5,
    lang: 'en',
    en: "As I then cry in the corner like it wasn't really mine.",
    c: [
      ['As I then cry in the corner', 0.00, 1.24, 2],
      ["like it wasn't really mine.", 1.28, 1.36, 3],
    ],
  },
  {
    t: 106.78,
    end: 107.17,
    act: 5,
    lang: 'en',
    en: 'Oh, tell me.',
    c: [['Oh, tell me.', 0.00, 0.38, 3]],
  },
  {
    t: 107.19,
    end: 109.40,
    act: 5,
    lang: 'en',
    en: "If I'm just a memory then why do I still breathe?",
    c: [
      ["If I'm just a memory", 0.00, 1.02, 2],
      ['then why do I still breathe?', 1.05, 1.12, 3],
    ],
  },
  {
    t: 109.45,
    end: 112.05,
    act: 5,
    lang: 'en',
    en: 'Even if I cry without a voice. tell me. do I still get to grieve?',
    c: [
      ['Even if I cry without a voice.', 0.00, 1.22, 2],
      ['tell me. do I still get to grieve?', 1.26, 1.30, 3],
    ],
  },
  {
    t: 112.11,
    end: 114.90,
    act: 5,
    lang: 'en',
    en: 'If I had given you my name, is it enough for me to say,',
    c: [
      ['If I had given you my name,', 0.00, 1.30, 2],
      ['is it enough for me to say,', 1.34, 1.42, 2],
    ],
  },
  {
    t: 114.96,
    end: 119.50,
    act: 5,
    lang: 'en',
    en: 'that I had finally tried to become one again with you this way?',
    c: [
      ['that I had finally tried', 0.00, 1.85, 2],
      ['to become one again with you this way?', 1.90, 2.58, 3],
    ],
  },
] as const;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Pure 5-Act NEODITRONIX Orbital Memory Observatory state model.
 * Supports both Chapter 0 ("carousel" — music.m4a) and Episode 1 Finale ("huntress" — huntress.m4a).
 */
export function computeNeoStageState(params: {
  act: ActNumber;
  trackId?: CinemaTrackId;
  timeSec: number;
  songTimeSec?: number;
  bass: number;
  deadProgress: number;
  windUpFactor: number;
}): NeoStageState {
  const { act, trackId = 'carousel', timeSec, songTimeSec, bass, deadProgress, windUpFactor } = params;
  const safeBass = clamp(bass, 0, 1);
  const safeWind = clamp(windUpFactor, 0.08, 1.35);
  const safeDead = clamp(deadProgress, 0, 1);
  const trackTime = typeof songTimeSec === 'number' ? songTimeSec : timeSec;

  if (trackId === 'custom') {
    // Ep.Custom ("MORE THAN JUST HYPERTRANCE"): Overture/Vocal -> Drop I -> Switch! -> Breakbeat -> Drop II/Frenchcore -> Spoken Cradle (152..155.8s) -> 303 Acid Acceleration (155.8..176s) -> Rawstyle -> 600 BPM Singularity -> Supernova -> Tape-Stop Outro (>=290s)
    const isBridge = (trackTime >= 152.0 && trackTime < 155.8) || (trackTime >= 174.6 && trackTime < 176.0);
    const isAcidArp = trackTime >= 155.8 && trackTime < 174.6;
    const isExtratone = trackTime >= 196.8 && trackTime < 238.5;
    const isSwitch =
      (trackTime >= 46.2 && trackTime < 87.6) ||
      (trackTime >= 139.0 && trackTime < 152.0) ||
      (trackTime >= 176.0 && trackTime < 196.8);
    const isOutro = trackTime >= 290.0;

    if (isBridge || isOutro) {
      return {
        astrolabeSpeedRad: 0.17 * safeWind,
        outerRingSpeedRad: -0.09 * safeWind,
        orbitalTiltX: 0.16 + Math.sin(timeSec * 0.22) * 0.03,
        orbitalTiltZ: Math.cos(timeSec * 0.18) * 0.04,
        supernovaIntensity: 0.36 + safeBass * 0.16,
        supernovaColorHex: isOutro ? 0xd8a8ff : 0x5ce6ff,
        moonTintHex: isOutro ? 0xf2e4ff : 0xd6f4ff,
        keyColorHex: isOutro ? 0xe0b8ff : 0x84ecff,
        rimColorHex: 0xc26eff,
        ringColorHex: isOutro ? 0xc898ff : 0x6ce4ff,
        fogDensity: 0.032,
        exposure: 1.12,
        memoryTier: 'epilogue',
        plateOpacity: 0.84,
        plateGlitchJitter: 0,
        okaanWarmthBlend: isOutro ? 0.65 : 0.22,
      };
    }

    if (isAcidArp) {
      const ramp = clamp((trackTime - 155.8) / 18.8, 0, 1);
      return {
        astrolabeSpeedRad: (0.34 + ramp * 0.34 + safeBass * 0.16) * safeWind,
        outerRingSpeedRad: (-0.22 - ramp * 0.24) * safeWind,
        orbitalTiltX: 0.28 + Math.sin(timeSec * 0.56) * 0.08,
        orbitalTiltZ: Math.cos(timeSec * 0.48) * 0.10,
        supernovaIntensity: clamp(0.66 + ramp * 0.36 + safeBass * 0.22, 0.56, 1.22),
        supernovaColorHex: 0x3ef2ff,
        moonTintHex: 0xd0f8ff,
        keyColorHex: 0x4ae8ff,
        rimColorHex: 0xc45cff,
        ringColorHex: 0x54f0ff,
        fogDensity: 0.038,
        exposure: 1.16 + safeBass * 0.08,
        memoryTier: 'vertigo',
        plateOpacity: 0.86,
        plateGlitchJitter: 0.18 + ramp * 0.26,
        okaanWarmthBlend: 0.08,
      };
    }

    if (isExtratone || isSwitch) {
      return {
        astrolabeSpeedRad: (0.48 + safeBass * 0.24 + (isExtratone ? 0.22 : 0)) * safeWind,
        outerRingSpeedRad: (-0.32 - safeBass * 0.18) * safeWind,
        orbitalTiltX: 0.38 + Math.sin(timeSec * 0.72) * 0.11,
        orbitalTiltZ: Math.sin(timeSec * 0.62) * 0.15,
        supernovaIntensity: clamp(0.90 + safeBass * 0.34, 0.78, 1.25),
        supernovaColorHex: isExtratone ? 0xff2894 : 0x2cf2ff,
        moonTintHex: isExtratone ? 0xffc6e8 : 0xcaf8ff,
        keyColorHex: isExtratone ? 0xff40a8 : 0x38ecff,
        rimColorHex: isExtratone ? 0x30f2ff : 0xff3ea6,
        ringColorHex: isExtratone ? 0xff3ca2 : 0x48eaff,
        fogDensity: 0.044,
        exposure: 1.20 + safeBass * 0.10,
        memoryTier: 'crashout',
        plateOpacity: 0.86,
        plateGlitchJitter: isExtratone ? 0.56 + safeBass * 0.30 : 0.34 + safeBass * 0.22,
        okaanWarmthBlend: 0.05,
      };
    }

    // Intro, Verse/Build, and Hypertrance Supernova Anthem
    const isSupernova = trackTime >= 238.5;
    return {
      astrolabeSpeedRad: (isSupernova ? 0.36 : 0.26 + safeBass * 0.12) * safeWind,
      outerRingSpeedRad: (isSupernova ? -0.22 : -0.15 - safeBass * 0.08) * safeWind,
      orbitalTiltX: 0.22 + Math.sin(timeSec * 0.34) * 0.05,
      orbitalTiltZ: Math.cos(timeSec * 0.28) * 0.07,
      supernovaIntensity: clamp((isSupernova ? 0.84 : 0.56) + safeBass * 0.24, 0.44, 1.18),
      supernovaColorHex: isSupernova ? 0xe05cff : 0xa66eff,
      moonTintHex: 0xeadbff,
      keyColorHex: isSupernova ? 0x62f2ff : 0xc89eff,
      rimColorHex: 0xff5ec4,
      ringColorHex: isSupernova ? 0x58eaff : 0xc28cff,
      fogDensity: 0.036,
      exposure: 1.15 + safeBass * 0.06,
      memoryTier: act >= 3 ? 'vertigo' : 'warm',
      plateOpacity: 0.88,
      plateGlitchJitter: act === 2 || act === 3 ? 0.10 + safeBass * 0.12 : 0,
      okaanWarmthBlend: isSupernova ? 0.35 : 0.14,
    };
  }

  if (trackId === 'custom3') {
    const isGlitch = trackTime >= 55.5 && trackTime < 64.2;
    const isOverdrive = trackTime >= 91.55 && trackTime < 128.05;
    const isStrings = trackTime >= 28.0 && trackTime < 37.0;
    const isBlackout = trackTime >= 128.05;
    return {
      astrolabeSpeedRad: (isBlackout ? 0.02 : isOverdrive ? 0.42 : isGlitch ? 0.08 : isStrings ? 0.15 : 0.24) * safeWind,
      outerRingSpeedRad: (isBlackout ? -0.01 : isOverdrive ? -0.26 : isStrings ? -0.08 : -0.13) * safeWind,
      orbitalTiltX: 0.16 + Math.sin(timeSec * 0.32) * 0.04,
      orbitalTiltZ: Math.cos(timeSec * 0.26) * 0.045,
      supernovaIntensity: isBlackout ? 0.04 : clamp((isOverdrive ? 0.88 : isStrings ? 0.44 : 0.62) + safeBass * 0.22, 0.2, 1.15),
      supernovaColorHex: isGlitch ? 0x6ae8ff : isOverdrive ? 0xfff0d6 : isStrings ? 0xffdfb8 : 0xe4d4ff,
      moonTintHex: isGlitch ? 0xc2f6ff : 0xf6f0ff,
      keyColorHex: isGlitch ? 0x80ecff : isOverdrive ? 0xffe4b8 : 0xeadcff,
      rimColorHex: isGlitch ? 0x52d4ff : 0xc8b4ff,
      ringColorHex: isGlitch ? 0x6ce8ff : isOverdrive ? 0xffe0a8 : 0xd8c8ff,
      fogDensity: isBlackout ? 0.06 : 0.028,
      exposure: isBlackout ? 0.42 : 1.12 + safeBass * 0.05,
      memoryTier: isGlitch || isOverdrive ? 'vertigo' : 'warm',
      plateOpacity: isBlackout ? 0 : 0.86,
      plateGlitchJitter: isGlitch ? 0.48 : 0,
      okaanWarmthBlend: isStrings ? 0.42 : 0.12,
    };
  }

  if (trackId === 'custom4') {
    // Ep.Custom 4 ("Intro to Ruin"): Shattered Prelude -> Glitch Awakening -> Child of Man -> Hollow Monochrome -> Boss Awakening
    const isMonochrome = trackTime >= 87.77 && trackTime <= 112.46;
    const isBossAwakening = trackTime >= 117.94;
    const isGlitchAct = (trackTime >= 24.69 && trackTime < 87.77) || isBossAwakening;

    if (isMonochrome) {
      return {
        astrolabeSpeedRad: 0.14 * safeWind,
        outerRingSpeedRad: -0.07 * safeWind,
        orbitalTiltX: 0.16 + Math.sin(timeSec * 0.22) * 0.03,
        orbitalTiltZ: Math.cos(timeSec * 0.18) * 0.035,
        supernovaIntensity: clamp(0.28 + safeBass * 0.14, 0.2, 0.56),
        supernovaColorHex: 0xcfd6e2,
        moonTintHex: 0xe6ebf4,
        keyColorHex: 0xd0d7e3,
        rimColorHex: 0x8b94a6,
        ringColorHex: 0xbcc4d4,
        fogDensity: 0.034,
        exposure: 1.04,
        memoryTier: 'vertigo',
        plateOpacity: 0.84,
        plateGlitchJitter: 0,
        okaanWarmthBlend: 0.04,
      };
    }

    return {
      astrolabeSpeedRad: ((isBossAwakening ? 0.44 : isGlitchAct ? 0.34 : 0.22) + safeBass * 0.16) * safeWind,
      outerRingSpeedRad: ((isBossAwakening ? -0.28 : isGlitchAct ? -0.20 : -0.12) - safeBass * 0.10) * safeWind,
      orbitalTiltX: 0.24 + Math.sin(timeSec * 0.42) * 0.055,
      orbitalTiltZ: Math.cos(timeSec * 0.34) * 0.065,
      supernovaIntensity: clamp((isBossAwakening ? 0.94 : 0.66) + safeBass * 0.26, 0.48, 1.22),
      supernovaColorHex: isBossAwakening ? 0xff9a3c : 0xf0a958,
      moonTintHex: isBossAwakening ? 0xffe0b8 : 0xf6dfc0,
      keyColorHex: isBossAwakening ? 0xffa84c : 0xf0a958,
      rimColorHex: isBossAwakening ? 0xff3f56 : 0x5efafa,
      ringColorHex: isBossAwakening ? 0xff9f44 : 0xf0a958,
      fogDensity: 0.030,
      exposure: 1.12 + safeBass * 0.06,
      memoryTier: isBossAwakening ? 'crashout' : isGlitchAct ? 'vertigo' : 'warm',
      plateOpacity: 0.88,
      plateGlitchJitter: isGlitchAct ? 0.24 + safeBass * 0.18 : 0,
      okaanWarmthBlend: isBossAwakening ? 0.28 : 0.16,
    };
  }

  if (trackId === 'custom5') {
    // Ep.Custom 5 ("for.loop" — log() vs. A-Saph, 165 BPM Hardwave): cyan/magenta beam & shader stage
    const isBlackout =
      (trackTime >= 56.5 && trackTime < 61.1) ||
      (trackTime >= 95.8 && trackTime < 96.0) ||
      trackTime >= 165.8;
    const isClimax = trackTime >= 96.0 && trackTime < 154.0;
    const isDrop1 = trackTime >= 26.2 && trackTime < 56.5;
    const isHardwaveBreak = trackTime >= 92.6 && trackTime < 96.0;

    return {
      astrolabeSpeedRad: ((isBlackout ? 0.04 : isClimax ? 0.42 : isDrop1 ? 0.34 : 0.20) + safeBass * 0.14) * safeWind,
      outerRingSpeedRad: ((isBlackout ? -0.02 : isClimax ? -0.26 : isDrop1 ? -0.20 : -0.10) - safeBass * 0.08) * safeWind,
      orbitalTiltX: 0.20 + Math.sin(timeSec * 0.36) * 0.045,
      orbitalTiltZ: Math.cos(timeSec * 0.30) * 0.05,
      supernovaIntensity: isBlackout ? 0.06 : clamp((isClimax ? 0.96 : isDrop1 ? 0.80 : 0.56) + safeBass * 0.22, 0.28, 1.24),
      supernovaColorHex: isHardwaveBreak ? 0xff40b8 : isClimax ? 0x00ffff : 0x52d8ff,
      moonTintHex: isClimax ? 0xe0ffff : 0xd8ecff,
      keyColorHex: isClimax ? 0x2ef2ff : 0x72d6ff,
      rimColorHex: isClimax ? 0xff3ca8 : 0x9b5cff,
      ringColorHex: isHardwaveBreak ? 0xff52c4 : 0x00e5ff,
      fogDensity: isBlackout ? 0.052 : 0.026,
      exposure: isBlackout ? 0.50 : 1.12 + safeBass * 0.05,
      memoryTier: isClimax || isHardwaveBreak ? 'crashout' : isDrop1 ? 'vertigo' : 'warm',
      plateOpacity: isBlackout ? 0.12 : 0.90,
      plateGlitchJitter: isHardwaveBreak ? 0.32 : 0,
      okaanWarmthBlend: 0.08,
    };
  }

  if (trackId === 'custom6') {
    // Ep.Custom 6 ("大地の閾を探して — Looking for Edge of Ground", Camellia feat. 初音ミク, 192 BPM Artcore × Neurofunk DnB)
    // 12-phase astronomical arc: Starlight Prelude -> Imitation Earth -> Horizon Chorus -> Neurofunk Drops -> Little Fox Road
    // -> Plastic Moon -> Picture-Book Miniature Garden -> Artcore Storm -> Unmelting Dawn Snow -> Nameless Cliff Finale -> Unfading Echo Coda
    const isPrelude = trackTime < 20.30;
    const isVerse1 = trackTime >= 20.30 && trackTime < 62.76;
    const isDrop1 = trackTime >= 127.93 && trackTime < 154.50;
    const isLittleFox = trackTime >= 154.50 && trackTime < 174.97;
    const isDrop2 = trackTime >= 174.97 && trackTime < 214.98;
    const isPlasticMoon = trackTime >= 214.98 && trackTime < 230.40;
    const isArtcoreDrop3 = trackTime >= 299.00 && trackTime < 344.18;
    const isDawnSnow = trackTime >= 344.18 && trackTime < 377.22;
    const isFinalClimax = trackTime >= 377.22 && trackTime < 453.23;
    const isCoda = trackTime >= 453.23;
    const isDrop = isDrop1 || isDrop2 || isArtcoreDrop3;
    const isQuiet = isPrelude || isPlasticMoon || isDawnSnow || isCoda;

    const astrolabeBase = isArtcoreDrop3
      ? 0.52
      : isDrop
        ? 0.44
        : isFinalClimax
          ? 0.38
          : isLittleFox
            ? 0.27
            : isQuiet
              ? 0.12
              : 0.23;

    const outerBase = isArtcoreDrop3
      ? -0.34
      : isDrop
        ? -0.27
        : isFinalClimax
          ? -0.24
          : isQuiet
            ? -0.06
            : -0.14;

    const supernovaColorHex = isFinalClimax
      ? 0xffe29c
      : isArtcoreDrop3
        ? 0xff62d8
        : isDrop
          ? 0x42ecff
          : isDawnSnow
            ? 0xbce8ff
            : isPlasticMoon
              ? 0xc6b8ff
              : isVerse1
                ? 0xffcf9a
                : isCoda
                  ? 0xaed8ff
                  : 0x74d8ff;

    const keyColorHex = isFinalClimax
      ? 0xffdca4
      : isArtcoreDrop3
        ? 0x56f0ff
        : isDrop
          ? 0x3ee2ff
          : isDawnSnow
            ? 0xd6f0ff
            : isPlasticMoon
              ? 0xbec0ff
              : isVerse1
                ? 0xffd2a6
                : 0x88ccff;

    const rimColorHex = isFinalClimax
      ? 0x6ae4ff
      : isArtcoreDrop3
        ? 0xff58c8
        : isDrop
          ? 0xc472ff
          : isDawnSnow
            ? 0xffd6b8
            : isLittleFox
              ? 0xff9e78
              : 0xeaa6dc;

    const ringColorHex = isFinalClimax
      ? 0xffe096
      : isArtcoreDrop3
        ? 0x52f2ff
        : isDrop
          ? 0x46e6ff
          : isPlasticMoon
            ? 0xd0c2ff
            : 0x86d4ff;

    return {
      astrolabeSpeedRad: (astrolabeBase + safeBass * 0.16) * safeWind,
      outerRingSpeedRad: (outerBase - safeBass * 0.09) * safeWind,
      orbitalTiltX: (isArtcoreDrop3 ? 0.24 : isLittleFox ? 0.14 : 0.19) + Math.sin(timeSec * 0.36) * 0.045,
      orbitalTiltZ: Math.cos(timeSec * 0.29) * (isDrop ? 0.068 : 0.042),
      supernovaIntensity: clamp(
        (isFinalClimax ? 1.02 : isArtcoreDrop3 ? 0.96 : isDrop ? 0.86 : isQuiet ? 0.36 : 0.64) + safeBass * 0.22,
        0.28,
        1.28,
      ),
      supernovaColorHex,
      moonTintHex: isFinalClimax ? 0xfff0c8 : isPlasticMoon ? 0xe6e0ff : isDawnSnow ? 0xe8f6ff : 0xdceeff,
      keyColorHex,
      rimColorHex,
      ringColorHex,
      fogDensity: isDawnSnow || isCoda ? 0.023 : isArtcoreDrop3 ? 0.031 : 0.027,
      exposure: isQuiet ? 1.07 : isFinalClimax ? 1.16 + safeBass * 0.05 : 1.12 + safeBass * 0.05,
      memoryTier: isDrop ? 'crashout' : isFinalClimax ? 'vertigo' : isQuiet ? 'epilogue' : 'warm',
      plateOpacity: isCoda ? 0.72 : 0.90,
      plateGlitchJitter: isArtcoreDrop3 ? 0.34 + safeBass * 0.18 : isDrop ? 0.24 + safeBass * 0.14 : 0,
      okaanWarmthBlend: isFinalClimax ? 0.48 : isDawnSnow ? 0.34 : isCoda ? 0.30 : isVerse1 ? 0.22 : 0.12,
    };
  }

  if (trackId === 'custom2') {
    // Ep.Custom 2 ("Ethereal Winter"): Orbital Drift -> Supernova Ignition -> The Stellar Sky -> Fading Spring -> Supernova Climax -> Ethereal Winter Coda
    const isCoda = trackTime >= 163.0;
    const isStellarSky = trackTime >= 52.26 && trackTime < 73.72;
    const isIgnition = trackTime >= 27.46 && trackTime < 52.26;
    const isClimax = trackTime >= 96.08 && trackTime < 163.0;

    if (isCoda || isStellarSky) {
      return {
        astrolabeSpeedRad: 0.13 * safeWind,
        outerRingSpeedRad: -0.065 * safeWind,
        orbitalTiltX: 0.14 + Math.sin(timeSec * 0.18) * 0.025,
        orbitalTiltZ: Math.cos(timeSec * 0.15) * 0.03,
        supernovaIntensity: 0.32 + safeBass * 0.12,
        supernovaColorHex: isCoda ? 0xbce6ff : 0x8cc8ff,
        moonTintHex: 0xe6f4ff,
        keyColorHex: isCoda ? 0xd2f0ff : 0xa6dcff,
        rimColorHex: 0xf0a888,
        ringColorHex: 0x9cd2f8,
        fogDensity: 0.026,
        exposure: 1.08,
        memoryTier: 'epilogue',
        plateOpacity: 0.78,
        plateGlitchJitter: 0,
        okaanWarmthBlend: isCoda ? 0.55 : 0.25,
      };
    }

    if (isIgnition || isClimax) {
      return {
        astrolabeSpeedRad: (0.28 + safeBass * 0.12) * safeWind,
        outerRingSpeedRad: (-0.17 - safeBass * 0.08) * safeWind,
        orbitalTiltX: 0.22 + Math.sin(timeSec * 0.34) * 0.045,
        orbitalTiltZ: Math.cos(timeSec * 0.28) * 0.055,
        supernovaIntensity: clamp((isClimax ? 0.92 : 0.80) + safeBass * 0.22, 0.68, 1.18),
        supernovaColorHex: isClimax ? 0xff7848 : 0xff9456,
        moonTintHex: 0xffdfc4,
        keyColorHex: 0xffb278,
        rimColorHex: 0x72c8ff,
        ringColorHex: 0xff9a62,
        fogDensity: 0.030,
        exposure: 1.15 + safeBass * 0.06,
        memoryTier: isClimax ? 'crashout' : 'vertigo',
        plateOpacity: 0.84,
        plateGlitchJitter: 0,
        okaanWarmthBlend: 0.42,
      };
    }

    // Orbital Drift (0..27.46) & Springtime Fades Build (73.72..96.08)
    const isBuild = trackTime >= 73.72;
    return {
      astrolabeSpeedRad: (isBuild ? 0.22 : 0.16) * safeWind,
      outerRingSpeedRad: (isBuild ? -0.12 : -0.08) * safeWind,
      orbitalTiltX: 0.17 + Math.sin(timeSec * 0.24) * 0.03,
      orbitalTiltZ: Math.cos(timeSec * 0.20) * 0.04,
      supernovaIntensity: clamp((isBuild ? 0.52 : 0.34) + safeBass * 0.16, 0.28, 0.84),
      supernovaColorHex: isBuild ? 0xf2a06c : 0x9ec4f0,
      moonTintHex: isBuild ? 0xf4dec6 : 0xd8e8fa,
      keyColorHex: isBuild ? 0xf0be96 : 0xb4d4f6,
      rimColorHex: 0xff9a6e,
      ringColorHex: isBuild ? 0xe0aa82 : 0x8fb8e6,
      fogDensity: 0.028,
      exposure: 1.10,
      memoryTier: isBuild ? 'vertigo' : 'warm',
      plateOpacity: 0.82,
      plateGlitchJitter: 0,
      okaanWarmthBlend: isBuild ? 0.35 : 0.18,
    };
  }

  if (trackId === 'huntress') {
    // Episode 1 Finale ("Huntress"): Nocturne -> Nightmares -> Soft Snow -> Ember -> Wolf & Stars
    if (act === 1) {
      return {
        astrolabeSpeedRad: 0.13 * safeWind,
        outerRingSpeedRad: -0.065 * safeWind,
        orbitalTiltX: 0.15 + Math.sin(timeSec * 0.16) * 0.03,
        orbitalTiltZ: Math.cos(timeSec * 0.13) * 0.04,
        supernovaIntensity: 0.24 + safeBass * 0.14,
        supernovaColorHex: 0x9b88c8,
        moonTintHex: 0xd8d3ec,
        keyColorHex: 0xc2b8e0,
        rimColorHex: 0x6f7ea8,
        ringColorHex: 0xa69dc4,
        fogDensity: 0.036,
        exposure: 1.06,
        memoryTier: 'warm',
        plateOpacity: 0.78,
        plateGlitchJitter: 0,
        okaanWarmthBlend: 0.12,
      };
    }
    if (act === 2) {
      // Chorus 1 shoegaze surge ("I'm dancing with my nightmares")
      return {
        astrolabeSpeedRad: (0.34 + safeBass * 0.12) * safeWind,
        outerRingSpeedRad: (-0.22 - safeBass * 0.08) * safeWind,
        orbitalTiltX: 0.32 + Math.sin(timeSec * 0.52) * 0.08,
        orbitalTiltZ: Math.sin(timeSec * 0.44) * 0.11,
        supernovaIntensity: 0.72 + safeBass * 0.26,
        supernovaColorHex: 0xd14462,
        moonTintHex: 0xe8b2c0,
        keyColorHex: 0xd67c92,
        rimColorHex: 0x8e72b8,
        ringColorHex: 0xb8647c,
        fogDensity: 0.042,
        exposure: 1.12 + safeBass * 0.06,
        memoryTier: 'vertigo',
        plateOpacity: 0.86,
        plateGlitchJitter: 0.16 + safeBass * 0.16,
        okaanWarmthBlend: 0.18,
      };
    }
    if (act === 3) {
      // Soft Snow ("Baptized in soft snow / congeals in warmth")
      return {
        astrolabeSpeedRad: 0.18 * safeWind,
        outerRingSpeedRad: -0.09 * safeWind,
        orbitalTiltX: 0.18 + Math.sin(timeSec * 0.20) * 0.035,
        orbitalTiltZ: Math.cos(timeSec * 0.18) * 0.045,
        supernovaIntensity: 0.34 + safeBass * 0.12,
        supernovaColorHex: 0xc9d7e8,
        moonTintHex: 0xf0ece2,
        keyColorHex: 0xe3e7f0,
        rimColorHex: 0xc9a982,
        ringColorHex: 0xcfd3de,
        fogDensity: 0.033,
        exposure: 1.10,
        memoryTier: 'epilogue',
        plateOpacity: 0.84,
        plateGlitchJitter: 0,
        okaanWarmthBlend: 0.45,
      };
    }
    if (act === 4) {
      // Ember ("You are my ember / A waiting room for the stars")
      return {
        astrolabeSpeedRad: 0.22 * safeWind,
        outerRingSpeedRad: -0.12 * safeWind,
        orbitalTiltX: 0.17 + Math.sin(timeSec * 0.22) * 0.04,
        orbitalTiltZ: Math.sin(timeSec * 0.19) * 0.05,
        supernovaIntensity: 0.56 + safeBass * 0.18,
        supernovaColorHex: 0xf0a354,
        moonTintHex: 0xf7dfc0,
        keyColorHex: 0xf2c58a,
        rimColorHex: 0xd97d54,
        ringColorHex: 0xdfb278,
        fogDensity: 0.031,
        exposure: 1.15,
        memoryTier: 'epilogue',
        plateOpacity: 0.88,
        plateGlitchJitter: 0,
        okaanWarmthBlend: 0.85,
      };
    }
    // Act V — Wolf & Stars: (Wolf howls) at 229.04s -> final shoegaze supernova (231..280s) -> cosmic starlight decay (280..289s)
    const outroCalm = clamp((trackTime - 280.0) / 7.5, 0, 1);
    return {
      astrolabeSpeedRad: (0.38 * (1 - outroCalm * 0.68) + safeBass * 0.12) * safeWind,
      outerRingSpeedRad: (-0.24 * (1 - outroCalm * 0.65)) * safeWind,
      orbitalTiltX: 0.28 - outroCalm * 0.13,
      orbitalTiltZ: Math.sin(timeSec * 0.34) * (0.09 * (1 - outroCalm * 0.65)),
      supernovaIntensity: clamp(0.86 * (1 - outroCalm * 0.48) + safeBass * 0.26, 0.32, 1.14),
      supernovaColorHex: outroCalm > 0.35 ? 0xebba7c : 0xe46276,
      moonTintHex: outroCalm > 0.35 ? 0xf6e6ce : 0xf2c2c8,
      keyColorHex: outroCalm > 0.35 ? 0xf0cfa2 : 0xe89ca8,
      rimColorHex: outroCalm > 0.35 ? 0x9bb2d4 : 0xf0b27a,
      ringColorHex: outroCalm > 0.35 ? 0xdec092 : 0xd98c84,
      fogDensity: 0.034 - outroCalm * 0.006,
      exposure: 1.16 - outroCalm * 0.04 + safeBass * 0.06,
      memoryTier: 'epilogue',
      plateOpacity: 0.90,
      plateGlitchJitter: 0,
      okaanWarmthBlend: clamp(0.75 + outroCalm * 0.25, 0, 1),
    };
  }

  // True quiet ambient hum in music.m4a begins at 212.00s (after 208.15s..211.95s crash impacts settle)
  const okaanWarmthBlend = act === 5 ? clamp((trackTime - 212.0) / 5.5, 0, 1) : 0;

  if (act === 1) {
    return {
      astrolabeSpeedRad: 0.14 * safeWind,
      outerRingSpeedRad: -0.07 * safeWind,
      orbitalTiltX: 0.16 + Math.sin(timeSec * 0.18) * 0.03,
      orbitalTiltZ: Math.cos(timeSec * 0.14) * 0.04,
      supernovaIntensity: 0.16 + safeBass * 0.08,
      supernovaColorHex: 0xc9a976,
      moonTintHex: 0xe8dec8,
      keyColorHex: 0xe6cfa4,
      rimColorHex: 0x7b93ad,
      ringColorHex: 0xc5a46e,
      fogDensity: 0.034,
      exposure: 1.08,
      memoryTier: 'warm',
      plateOpacity: 0.78,
      plateGlitchJitter: 0,
      okaanWarmthBlend: 0,
    };
  }

  if (act === 2) {
    return {
      astrolabeSpeedRad: 0.22 * safeWind,
      outerRingSpeedRad: -0.11 * safeWind,
      orbitalTiltX: 0.20 + Math.sin(timeSec * 0.24) * 0.045,
      orbitalTiltZ: Math.sin(timeSec * 0.20) * 0.06,
      supernovaIntensity: 0.24 + safeBass * 0.12,
      supernovaColorHex: 0xd9a86c,
      moonTintHex: 0xead8b8,
      keyColorHex: 0xedd19e,
      rimColorHex: 0x8299b0,
      ringColorHex: 0xd0ae74,
      fogDensity: 0.036,
      exposure: 1.12,
      memoryTier: 'warm',
      plateOpacity: 0.84,
      plateGlitchJitter: 0,
      okaanWarmthBlend: 0,
    };
  }

  if (act === 3) {
    // Vertigo: NEODITRONIX Lab dread, inclined astrolabe precession, cold clinical cyan-slate
    return {
      astrolabeSpeedRad: (0.28 + safeBass * 0.09) * safeWind,
      outerRingSpeedRad: (-0.18 - safeBass * 0.06) * safeWind,
      orbitalTiltX: 0.34 + Math.sin(timeSec * 0.42) * 0.09,
      orbitalTiltZ: Math.cos(timeSec * 0.38) * 0.14,
      supernovaIntensity: 0.44 + safeBass * 0.22,
      supernovaColorHex: 0x6f99b8,
      moonTintHex: 0xb6cadb,
      keyColorHex: 0x9bb8cc,
      rimColorHex: 0xb56b73,
      ringColorHex: 0x8ca2b5,
      fogDensity: 0.044,
      exposure: 1.04,
      memoryTier: 'vertigo',
      plateOpacity: 0.82,
      plateGlitchJitter: 0.28 + safeBass * 0.22,
      okaanWarmthBlend: 0,
    };
  }

  if (act === 4) {
    // Plea: 1st Calamity Supernova ignition + Shiro Ego Death (1 ≈ 0) crashout
    return {
      astrolabeSpeedRad: (0.40 + safeBass * 0.14) * safeWind,
      outerRingSpeedRad: (-0.28 - safeBass * 0.10) * safeWind,
      orbitalTiltX: 0.44 + Math.sin(timeSec * 0.65) * 0.12,
      orbitalTiltZ: Math.sin(timeSec * 0.58) * 0.18,
      supernovaIntensity: clamp(0.88 + safeBass * 0.32, 0.8, 1.2),
      supernovaColorHex: 0xd93644,
      moonTintHex: 0xe39aa0,
      keyColorHex: 0xd46a74,
      rimColorHex: 0xf0a088,
      ringColorHex: 0xa83a46,
      fogDensity: 0.048,
      exposure: 1.14 + safeBass * 0.08,
      memoryTier: 'crashout',
      plateOpacity: 0.90,
      plateGlitchJitter: 0.68 + safeBass * 0.32,
      okaanWarmthBlend: 0,
    };
  }

  // Act V:
  // - 147.88s..155.79s (peak climax) & 172.20s..211.99s (broken-vinyl shatter & crash impacts) stay in 'crashout'
  // - 155.80s..172.19s (Lucia's fading voice message & 4s void) and >= 212.00s (ELOXSPHERE dawn) use 'epilogue'
  const isShatterOrPeak = trackTime < 155.8 || (trackTime >= 172.2 && trackTime < 212.0);
  const epilogueWarm = okaanWarmthBlend > 0.3;
  return {
    astrolabeSpeedRad: (0.26 * (1 - safeDead * 0.45) + safeBass * 0.09) * safeWind,
    outerRingSpeedRad: (-0.15 * (1 - safeDead * 0.4)) * safeWind,
    orbitalTiltX: 0.24 - okaanWarmthBlend * 0.08,
    orbitalTiltZ: Math.sin(timeSec * 0.22) * (0.09 * (1 - okaanWarmthBlend * 0.6)),
    supernovaIntensity: clamp(
      (isShatterOrPeak ? 0.64 : 0.46) - safeDead * 0.20 + okaanWarmthBlend * 0.26,
      0.2,
      0.84,
    ),
    supernovaColorHex: epilogueWarm ? 0xe69553 : isShatterOrPeak ? 0xb83a48 : 0xcbd0d8,
    moonTintHex: epilogueWarm ? 0xf2cfa8 : 0xd5d8de,
    keyColorHex: epilogueWarm ? 0xebb882 : 0xc6cbd4,
    rimColorHex: epilogueWarm ? 0xd97d48 : isShatterOrPeak ? 0xb84a56 : 0x8f99a8,
    ringColorHex: epilogueWarm ? 0xd49c62 : 0x9aa0aa,
    fogDensity: 0.042 - okaanWarmthBlend * 0.008,
    exposure: 1.02 + okaanWarmthBlend * 0.12,
    memoryTier: isShatterOrPeak ? 'crashout' : 'epilogue',
    plateOpacity: 0.76 + okaanWarmthBlend * 0.14,
    plateGlitchJitter: isShatterOrPeak
      ? Math.max(0.24, 0.56 - safeDead * 0.18)
      : Math.max(0, 0.22 * (1 - okaanWarmthBlend)),
    okaanWarmthBlend,
  };
}

/**
 * Pure deterministic 3D Observatory structural collapse kinematics during Act V dead shatter.
 * 100% scrubbable & reversible: deadProgress <= 0.005 leaves every structure aligned & intact.
 */
export function computeNeoDeadCollapse(deadProgress: number, timeSec: number): NeoDeadCollapseState {
  const p = clamp(deadProgress, 0, 1);
  if (p <= 0.005) {
    return {
      collapse: 0,
      innerRingDropY: 0,
      innerRingTiltX: 0,
      innerRingTiltZ: 0,
      outerRingDropY: 0,
      outerRingTiltX: 0,
      outerRingTiltZ: 0,
      meridianDropY: 0,
      meridianTiltX: 0,
      meridianTiltZ: 0,
      floorDropY: 0,
      floorTiltX: 0,
      floorTiltZ: 0,
      planetRingBreakTilt: 0,
      plateBurstRadius: 0,
      plateDropY: 0,
      plateTumbleRad: 0,
      frameSplitGap: 0,
    };
  }

  // Initial fracture shudder followed by sweeping zero-gravity structural collapse
  const c = Math.pow(clamp((p - 0.04) / 0.96, 0, 1), 1.32);
  const quake = Math.sin(timeSec * 18.0) * 0.028 * Math.sin(p * Math.PI);

  return {
    collapse: c,
    innerRingDropY: -1.65 * c,
    innerRingTiltX: 0.56 * c + quake,
    innerRingTiltZ: -0.44 * c - quake * 0.8,
    outerRingDropY: -2.55 * c,
    outerRingTiltX: -0.48 * c - quake,
    outerRingTiltZ: 0.68 * c + quake * 0.9,
    meridianDropY: -1.95 * c,
    meridianTiltX: 0.82 * c,
    meridianTiltZ: -0.62 * c,
    floorDropY: -2.1 * c,
    floorTiltX: 0.24 * c,
    floorTiltZ: -0.18 * c,
    planetRingBreakTilt: 0.72 * c,
    plateBurstRadius: 2.85 * Math.pow(c, 0.85),
    plateDropY: -2.45 * c,
    plateTumbleRad: 1.55 * c,
    frameSplitGap: 0.28 * Math.pow(c, 0.75),
  };
}

/**
 * Resolves authentic NEODITRONIX Opening subliminal title card flashes (Chapter 0 only).
 * During Episode 1 Finale ("huntress"), subliminal horror flashes remain inactive.
 */
export function resolveSubliminalCard(params: {
  lyricTime: number;
  act: ActNumber;
  deadProgress: number;
  gateOpen: boolean;
  trackId?: CinemaTrackId;
}): SubliminalCardState {
  const { lyricTime, gateOpen, trackId = 'carousel' } = params;
  if (gateOpen || trackId !== 'carousel') {
    return { active: false, cardId: 'none', imageUrl: '', title: '', opacity: 0 };
  }

  const envelope = (t: number, start: number, end: number): number => {
    if (t < start || t > end) return 0;
    const dur = end - start;
    const u = (t - start) / dur;
    const fadeIn = clamp(u / 0.22, 0, 1);
    const fadeOut = clamp((1 - u) / 0.28, 0, 1);
    return Math.min(fadeIn, fadeOut);
  };

  // Souta Asahina ("HUMAN #1 · the sinner"): Act IV lab-trauma reveal & exact 172.20s Calamity shatter impact
  const sinnerEnv = Math.max(
    envelope(lyricTime, 128.6, 131.6),
    envelope(lyricTime, 172.2, 174.9),
  );
  if (sinnerEnv > 0.02) {
    return {
      active: true,
      cardId: 'sinner',
      imageUrl: './media/neo/card-sinner.webp',
      title: 'HUMAN #1 · SOUTA ASAHINA',
      opacity: Number((sinnerEnv * 0.86).toFixed(3)),
    };
  }

  // Lucia Asahina ("HUMAN #2 · the savior"): Act V fading voice-message farewell (lucia_souta_vmsg.ogg)
  const saviorEnv = envelope(lyricTime, 155.8, 159.8);
  if (saviorEnv > 0.02) {
    return {
      active: true,
      cardId: 'savior',
      imageUrl: './media/neo/card-savior.webp',
      title: 'HUMAN #2 · LUCIA ASAHINA',
      opacity: Number((saviorEnv * 0.88).toFixed(3)),
    };
  }

  return { active: false, cardId: 'none', imageUrl: '', title: '', opacity: 0 };
}

/**
 * Selects the synced Mini VN Expression portrait beside the Cinema Subtitle bar.
 * - Chapter 0 ("carousel"): Shiro -> Lucia (lullaby/vmsg) -> Shiro (shatter) -> Okaan (>=212s ELOXSPHERE dawn)
 * - Episode 1 Finale ("huntress" — sung by Rei): Rei across all 5 acts
 *   (Nocturne/Nightmares solemn gaze -> Soft Snow kneeling by prism -> Ember/Wolf & Stars warm reunion smile)
 */
export function resolveVnExpression(params: {
  act: ActNumber;
  lyricTime: number;
  deadProgress: number;
  trackId?: CinemaTrackId;
}): VnExpressionState {
  const { act, lyricTime, trackId = 'carousel' } = params;

  if (trackId === 'custom3') {
    return {
      character: '???',
      moodLabel: '',
      imageUrl: '',
      accentTone: 'cool',
    };
  }

  if (trackId === 'custom6') {
    if (lyricTime >= 453.23) {
      return {
        character: '初音ミク · Camellia',
        moodLabel: 'coda · unfading echo across the stars',
        imageUrl: '',
        accentTone: 'warm',
      };
    }
    if (lyricTime >= 421.82) {
      return {
        character: '初音ミク · Camellia',
        moodLabel: 'nameless cliff · howling at the edge of ground',
        imageUrl: '',
        accentTone: 'amber',
      };
    }
    if (lyricTime >= 377.22) {
      return {
        character: '初音ミク · Camellia',
        moodLabel: 'infinite road · star chart finale',
        imageUrl: '',
        accentTone: 'amber',
      };
    }
    if (lyricTime >= 344.18) {
      return {
        character: '初音ミク · Camellia',
        moodLabel: lyricTime >= 366.42 ? 'woven earth · promise ignition' : 'unmelting snow · painted dawn shore',
        imageUrl: '',
        accentTone: 'warm',
      };
    }
    if (lyricTime >= 299.00) {
      return {
        character: '初音ミク · Camellia',
        moodLabel: '192 bpm · artcore astrolabe overdrive',
        imageUrl: '',
        accentTone: 'crimson',
      };
    }
    if (lyricTime >= 250.37) {
      return {
        character: '初音ミク · Camellia',
        moodLabel: lyricTime >= 271.68 ? 'proof of eternity · real heart' : 'picture book · frayed miniature seam',
        imageUrl: '',
        accentTone: 'amber',
      };
    }
    if (lyricTime >= 230.40) {
      return {
        character: '初音ミク · Camellia',
        moodLabel: 'plea to time · do not break them',
        imageUrl: '',
        accentTone: 'warm',
      };
    }
    if (lyricTime >= 214.98) {
      return {
        character: '初音ミク · Camellia',
        moodLabel: 'plastic moon · mirrored eyes',
        imageUrl: '',
        accentTone: 'cool',
      };
    }
    if (lyricTime >= 154.50) {
      return {
        character: '初音ミク · Camellia',
        moodLabel: lyricTime >= 174.97 ? '192 bpm · star-map rupture' : 'little fox · ruler-drawn road',
        imageUrl: '',
        accentTone: lyricTime >= 174.97 ? 'crimson' : 'cool',
      };
    }
    if (lyricTime >= 127.93) {
      return {
        character: '初音ミク · Camellia',
        moodLabel: '192 bpm · neurofunk prism drop',
        imageUrl: '',
        accentTone: 'crimson',
      };
    }
    if (lyricTime >= 62.76) {
      return {
        character: '初音ミク · Camellia',
        moodLabel: lyricTime >= 85.37 ? 'horizon threshold · sea & earth rim' : 'o stars · do not drift away',
        imageUrl: '',
        accentTone: 'amber',
      };
    }
    return {
      character: '初音ミク · Camellia',
      moodLabel: lyricTime >= 20.30 ? 'waking dream · imitation earth' : 'prelude · celestial star chart',
      imageUrl: '',
      accentTone: 'cool',
    };
  }

  if (trackId === 'custom') {
    if (lyricTime >= 285.0) {
      return {
        character: '???',
        moodLabel: 'cradle of time · echo',
        imageUrl: '',
        accentTone: 'warm',
      };
    }
    if (lyricTime >= 238.5) {
      return {
        character: 'Cinnamley',
        moodLabel: 'hypertrance · supernova',
        imageUrl: './media/2.webp',
        accentTone: 'amber',
      };
    }
    if (lyricTime >= 196.8) {
      return {
        character: 'Cinnamley',
        moodLabel: '600 bpm · singularity',
        imageUrl: './media/2.webp',
        accentTone: 'crimson',
      };
    }
    if (lyricTime >= 152.2 && lyricTime < 176.2) {
      return {
        character: 'Cinnamley',
        moodLabel: 'cradle of time · stars',
        imageUrl: './media/neo/standee-cinnamley.webp',
        accentTone: 'cool',
      };
    }
    if ((lyricTime >= 46.2 && lyricTime < 87.6) || lyricTime >= 176.2) {
      return {
        character: 'Cinnamley',
        moodLabel: 'switch! · overload',
        imageUrl: './media/2.webp',
        accentTone: 'crimson',
      };
    }
    return {
      character: 'Cinnamley',
      moodLabel: act >= 3 ? 'cynical · euphoria' : 'ep.custom · physical',
      imageUrl: act >= 3 ? './media/2.webp' : './media/neo/standee-cinnamley.webp',
      accentTone: 'cool',
    };
  }

  if (trackId === 'custom2') {
    if (lyricTime >= 163.0) {
      return {
        character: '???',
        moodLabel: 'ethereal winter · afar',
        imageUrl: '',
        accentTone: 'cool',
      };
    }
    if (lyricTime >= 96.08) {
      return {
        character: 'Shiro',
        moodLabel: lyricTime >= 119.5 ? 'orbital escape · supernova' : 'become one · supernova',
        imageUrl: './media/neo/expr-act4.webp',
        accentTone: 'amber',
      };
    }
    if (lyricTime >= 73.72) {
      return {
        character: 'Shiro',
        moodLabel: 'spring fades · in shade',
        imageUrl: './media/neo/expr-act2.webp',
        accentTone: 'ash',
      };
    }
    if (lyricTime >= 52.26) {
      return {
        character: 'Shiro',
        moodLabel: 'the stellar sky · silent',
        imageUrl: './media/neo/expr-act3.webp',
        accentTone: 'cool',
      };
    }
    if (lyricTime >= 27.46) {
      return {
        character: 'Shiro',
        moodLabel: 'supernova · distant orbit',
        imageUrl: './media/neo/expr-act3.webp',
        accentTone: 'amber',
      };
    }
    return {
      character: 'Shiro',
      moodLabel: 'ep.custom 2 · orbital drift',
      imageUrl: './media/neo/expr-act1.webp',
      accentTone: 'cool',
    };
  }

  if (trackId === 'huntress') {
    if (lyricTime >= 258.0) {
      return {
        character: '???',
        moodLabel: 'waiting room · stars',
        imageUrl: '',
        accentTone: 'amber',
      };
    }
    if (lyricTime >= 229.04) {
      return {
        character: 'Rei',
        moodLabel: 'ep.1 · wolf & stars',
        imageUrl: './media/neo/expr-ep1-rei.webp',
        accentTone: 'crimson',
      };
    }
    if (lyricTime >= 176.29) {
      return {
        character: 'Rei',
        moodLabel: 'my ember · stars',
        imageUrl: './media/neo/expr-ep1-rei.webp',
        accentTone: 'amber',
      };
    }
    if (lyricTime >= 120.5) {
      return {
        character: 'Rei',
        moodLabel: 'baptized · soft snow',
        imageUrl: './media/neo/expr-ep1-rei-snow.webp',
        accentTone: 'warm',
      };
    }
    if (lyricTime >= 91.92) {
      return {
        character: 'Rei',
        moodLabel: 'dancing · nightmares',
        imageUrl: './media/neo/expr-ep1-rei-night.webp',
        accentTone: 'crimson',
      };
    }
    return {
      character: 'Rei',
      moodLabel: 'ep.1 · nocturne',
      imageUrl: './media/neo/expr-ep1-rei-night.webp',
      accentTone: 'cool',
    };
  }

  if (act === 1) {
    return {
      character: 'Shiro',
      moodLabel: 'chapter 0 · awakening',
      imageUrl: './media/neo/expr-act1.webp',
      accentTone: 'warm',
    };
  }
  if (act === 2) {
    if (lyricTime >= 26.8 && lyricTime < 33.95) {
      return {
        character: 'Lucia',
        moodLabel: 'mother · lilium lullaby',
        imageUrl: './media/neo/expr-act5-lucia.webp',
        accentTone: 'warm',
      };
    }
    return {
      character: 'Shiro',
      moodLabel: 'lullaby · longing',
      imageUrl: './media/neo/expr-act2.webp',
      accentTone: 'warm',
    };
  }
  if (act === 3) {
    return {
      character: 'Shiro',
      moodLabel: 'vertigo · radiation',
      imageUrl: './media/neo/expr-act3.webp',
      accentTone: 'cool',
    };
  }
  if (act === 4) {
    return {
      character: 'Shiro',
      moodLabel: 'ego death · 1 ≈ 0',
      imageUrl: './media/neo/expr-act4.webp',
      accentTone: 'crimson',
    };
  }

  // Post-crash calm ambient hum (>= 212.00s in music.m4a) -> Episode 1 dawn narration coda
  if (lyricTime >= 212.0) {
    return {
      character: '???',
      moodLabel: 'eloxsphere · dawn',
      imageUrl: '',
      accentTone: 'amber',
    };
  }

  // Act V Broken-Vinyl Shatter & Atmospheric Crash Debris (172.20s..211.99s) -> Shiro in the collapsing loop
  if (lyricTime >= 172.2) {
    return {
      character: 'Shiro',
      moodLabel: lyricTime >= 208.15 ? 'eloxsphere · impact' : 'broken loop · shatter',
      imageUrl: './media/neo/expr-act4.webp',
      accentTone: 'crimson',
    };
  }

  // Act V Breath-fading farewell & 4s suspense silence (155.8s..172.19s) -> Lucia's final voice recording
  if (lyricTime >= 155.8) {
    return {
      character: 'Lucia',
      moodLabel: 'vmsg · fading breath',
      imageUrl: './media/neo/expr-act5-lucia.webp',
      accentTone: 'ash',
    };
  }

  return {
    character: 'Shiro',
    moodLabel: 'spinning · numb',
    imageUrl: './media/neo/expr-act4.webp',
    accentTone: 'ash',
  };
}

/**
 * Pure deterministic kinematics for the Mini Pixel Companion perched on top of the dock.
 * Uses EXCLUSIVELY one cohesive character sprite set (bunny_idle, walking1..4, lookL/R, read)
 * so idle, walking, reading, and click-poke NEVER morph into a different character.
 */
export function createInitialPixelCompanion(): PixelCompanionState {
  return {
    xPct: 18,
    dir: 1,
    walkPhase: 0,
    idleTimer: 0,
    lookTimer: 0,
    lookDir: 'R',
    ouchTimer: 0,
    spriteUrl: './media/neo/mini/bunny_idle.png',
    moodText: 'drifting...',
  };
}

function resolveCompanionSceneWhisper(params: {
  act: ActNumber;
  beatId?: string;
  trackId?: CinemaTrackId;
  idle?: boolean;
}): string {
  const { act, beatId = '', trackId = 'carousel', idle = false } = params;
  if (trackId === 'custom') {
    if (beatId.includes('outro')) return idle ? 'echoes of time ✦' : 'slowing down...';
    if (beatId.includes('supernova')) return idle ? 'hypertrance climax!' : 'getting physical!';
    if (beatId.includes('extratone') || act === 5) return idle ? '600 bpm warp!!' : 'singularity rush!';
    if (beatId.includes('cradle') || act === 4) return idle ? 'cradle of time...' : 'stars aligning ✦';
    if (beatId.includes('switch') || act === 2) return idle ? 'switch overload!' : 'feel the drop!';
    if (act === 3) return idle ? 'cynical euphoria' : 'soaring synth wave';
    return idle ? 'physical signal ✦' : 'hypertrance ready';
  }
  if (trackId === 'custom3') {
    if (beatId.includes('overdrive') || act === 5) return idle ? 'every past at once ✦' : 'piano life-flash!';
    if (beatId.includes('reprise') || act === 4) return idle ? 'lucid piano notes...' : 'clear glass memories';
    if (beatId.includes('glitch') || act === 3) return idle ? 'tape stuttering...' : 'binary rewind ✦';
    if (beatId.includes('storm') || act === 2) return idle ? 'memories rushing by' : 'breakcore flashbacks!';
    return idle ? 'piano flashbacks ✦' : 'flipping past frames...';
  }
  if (trackId === 'custom2') {
    if (beatId.includes('coda') || beatId.includes('winter')) return idle ? 'ethereal winter ✦' : 'drifting into snow...';
    if (beatId.includes('climax') || act === 5) return idle ? 'watching from afar...' : 'distant shockwave ✦';
    if (beatId.includes('shade') || act === 4) return idle ? 'springtime fading' : 'staying in orbit...';
    if (beatId.includes('stellar') || act === 3) return idle ? 'the stellar sky ✦' : 'blue quiet horizon';
    if (beatId.includes('ignition') || act === 2) return idle ? 'fireworks afar...' : 'horizon igniting';
    return idle ? 'orbital drift ✦' : 'vessel departing...';
  }
  if (trackId === 'huntress') {
    if (beatId.includes('snow') || act === 3) return idle ? 'soft snow falling' : 'baptized in snow';
    if (beatId.includes('ember') || beatId.includes('rei') || act === 4) {
      return idle ? 'waiting for stars' : 'warm ember light';
    }
    if (act === 5) return idle ? 'wolf & starlight' : 'we still persist';
    if (act === 2) return idle ? 'dancing softly...' : 'through nightmares';
    return idle ? 'night watch...' : 'nocturne drift';
  }

  if (beatId.includes('bedroom')) return idle ? 'lilium by the bed' : 'waking gently...';
  if (beatId.includes('greenhouse') || beatId.includes('garden')) {
    return idle ? 'petals drifting' : 'lucia’s garden';
  }
  if (beatId.includes('kitchen')) return idle ? 'warm morning...' : 'remembering home';
  if (beatId.includes('lab') || beatId.includes('radiation') || act === 3) {
    return idle ? 'signal wavering' : 'staying steady...';
  }
  if (beatId.includes('core') || beatId.includes('collapse') || act === 4) {
    return idle ? '1 ≈ 0 · hold on' : 'holding onto light';
  }
  if (beatId.includes('okaan') || beatId.includes('elox') || beatId.includes('dawn')) {
    return idle ? 'eloxsphere dawn' : 'okaan’s sky...';
  }
  if (act === 5) return idle ? 'eloxsphere wind' : 'remembering lucia';
  return idle ? 'listening...' : 'orbiting softly';
}

export function stepPixelCompanion(
  prev: PixelCompanionState,
  dtSec: number,
  controls: {
    playing: boolean;
    act: ActNumber;
    drawerOpen: boolean;
    clicked?: boolean;
    beatId?: string;
    trackId?: CinemaTrackId;
    bass?: number;
  },
): PixelCompanionState {
  const dt = clamp(dtSec, 0, 0.1);
  let { xPct, dir, walkPhase, idleTimer, lookTimer, lookDir, ouchTimer } = prev;

  if (controls.clicked) {
    ouchTimer = 1.15;
  }

  if (ouchTimer > 0) {
    ouchTimer = Math.max(0, ouchTimer - dt);
    return {
      xPct,
      dir,
      walkPhase,
      idleTimer,
      lookTimer,
      lookDir,
      ouchTimer,
      spriteUrl:
        ouchTimer > 0.56
          ? './media/neo/mini/bunny_idle.png'
          : dir === 1
            ? './media/neo/mini/lookR.png'
            : './media/neo/mini/lookL.png',
      moodText: controls.act >= 4 ? "don't fade..." : 'here with you ✦',
    };
  }

  if (controls.drawerOpen) {
    return {
      xPct,
      dir,
      walkPhase,
      idleTimer,
      lookTimer,
      lookDir,
      ouchTimer: 0,
      spriteUrl: './media/neo/mini/read.png',
      moodText: 'reading keepsakes',
    };
  }

  if (!controls.playing) {
    lookTimer += dt;
    const cycle = lookTimer % 4.6;
    let spriteUrl = './media/neo/mini/bunny_idle.png';
    if (cycle > 2.2 && cycle < 3.2) {
      spriteUrl = './media/neo/mini/lookL.png';
      lookDir = 'L';
    } else if (cycle >= 3.2 && cycle < 4.1) {
      spriteUrl = './media/neo/mini/lookR.png';
      lookDir = 'R';
    }
    return {
      xPct,
      dir,
      walkPhase,
      idleTimer: 0,
      lookTimer,
      lookDir,
      ouchTimer: 0,
      spriteUrl,
      moodText: 'waiting for music',
    };
  }

  // Music playing -> smooth patrol along the top of the bottom dock (12% .. 88%)
  if (idleTimer > 0) {
    idleTimer = Math.max(0, idleTimer - dt);
    const spriteUrl = dir === 1 ? './media/neo/mini/lookR.png' : './media/neo/mini/lookL.png';
    return {
      xPct,
      dir,
      walkPhase,
      idleTimer,
      lookTimer,
      lookDir: dir === 1 ? 'R' : 'L',
      ouchTimer: 0,
      spriteUrl,
      moodText: resolveCompanionSceneWhisper({
        act: controls.act,
        beatId: controls.beatId,
        trackId: controls.trackId,
        idle: true,
      }),
    };
  }

  const bassBoost = clamp(controls.bass ?? 0, 0, 1) * 1.4;
  const speedPctPerSec = (controls.act === 4 ? 10.6 : controls.act === 3 ? 8.6 : 6.2) + bassBoost;
  xPct += dir * speedPctPerSec * dt;
  walkPhase += dt * (controls.act >= 4 ? 7.4 : 5.4);

  if (xPct >= 88) {
    xPct = 88;
    dir = -1;
    idleTimer = 1.35;
  } else if (xPct <= 12) {
    xPct = 12;
    dir = 1;
    idleTimer = 1.35;
  }

  const frameIdx = (Math.floor(walkPhase) % 4) + 1;
  return {
    xPct: Number(xPct.toFixed(3)),
    dir,
    walkPhase,
    idleTimer,
    lookTimer: 0,
    lookDir: dir === 1 ? 'R' : 'L',
    ouchTimer: 0,
    spriteUrl: `./media/neo/mini/walking${frameIdx}.png`,
    moodText: resolveCompanionSceneWhisper({
      act: controls.act,
      beatId: controls.beatId,
      trackId: controls.trackId,
      idle: false,
    }),
  };
}
