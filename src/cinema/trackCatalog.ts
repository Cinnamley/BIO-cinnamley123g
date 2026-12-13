import {
  CUSTOM_ACTS,
  CUSTOM_DURATION_SEC,
  CUSTOM2_ACTS,
  CUSTOM2_DURATION_SEC,
  FINALE_ACTS,
  FINALE_DURATION_SEC,
} from './neoStory';
import { BINARY_DATA_ACTS, BINARY_DATA_DURATION_SEC } from './pianoFlashbackReel';
import { INTRO_TO_RUIN_ACTS, INTRO_TO_RUIN_DURATION_SEC } from './introToRuinBg';
import { FORLOOP_ACTS, FORLOOP_DURATION_SEC } from './forLoopTimeline';
import { EDGE_OF_GROUND_ACTS, EDGE_OF_GROUND_DURATION_SEC } from './edgeOfGroundTrack';

export interface ActDefinition {
  id: number;
  roman: string;
  name: string;
  time: number;
  label: string;
}

export interface TrackCatalogEntry {
  id: string;
  dockLabel: string;
  title: string;
  artist: string;
  album: string;
  drawerTitle: string;
  drawerSub: string;
  defaultDuration: number;
  audioFiles: string[];
  acts: ActDefinition[];
}

export type RawClauseTuple = [string, number, number, number];

export interface RawCue {
  t: number;
  act: number;
  en: string;
  c: RawClauseTuple[];
  lang?: string;
  end?: number;
  wolfHowl?: boolean;
  skip?: boolean;
  loop?: boolean;
  abrupt?: boolean;
}

export interface CompiledClause {
  idx: number;
  text: string;
  absStart: number;
  absEnd: number;
  relStart: number;
  relDur: number;
  weight: number;
  micro: string[];
}

export interface CompiledCut {
  idx: number;
  t: number;
  end: number;
  nextT: number;
  act: number;
  lang: 'en' | 'th';
  wolfHowl: boolean;
  skip: boolean;
  loop: boolean;
  abrupt: boolean;
  en: string;
  fullThai: string;
  clauses: CompiledClause[];
}

export interface RefusalTierEntry {
  text: string;
  th: boolean;
}

/* ======================================================================
   1. ENGINE CONFIG, ACTS & TRACK CATALOG
   ====================================================================== */
export const ENGINE_CONFIG = {
  audioFiles: [
    './media/music.m4a',
    './music.m4a',
  ],
  bannerGif: './media/1.webp',
  avatarGif: './media/2.webp',
  baseOffset: 0.0,
  targetVolume: 0.86,
  defaultDuration: 219.4,
};

export const CAROUSEL_ACTS: ActDefinition[] = [
  { id: 1, roman: 'I',   name: 'Invitation',  time: 1.50,   label: '00:01' },
  { id: 2, roman: 'II',  name: 'Lullaby',     time: 22.28,  label: '00:22' },
  { id: 3, roman: 'III', name: 'Vertigo',     time: 80.44,  label: '01:20' },
  { id: 4, roman: 'IV',  name: 'Plea',        time: 121.48, label: '02:01' },
  { id: 5, roman: 'V',   name: 'Broken Loop', time: 147.88, label: '02:27' },
];

export const TRACK_CATALOG: Record<string, TrackCatalogEntry> = {
  carousel: {
    id: 'carousel',
    dockLabel: 'ch.0 · carousel',
    title: 'merry go round',
    artist: 'log() feat. 初音ミク',
    album: 'NEODITRONIX · Chapter 0',
    drawerTitle: 'merry go round — transcript',
    drawerSub: 'chapter 0 · log() feat. 初音ミク · click any line to seek',
    defaultDuration: 219.43,
    audioFiles: ['./media/music.m4a', './music.m4a'],
    acts: CAROUSEL_ACTS,
  },
  huntress: {
    id: 'huntress',
    dockLabel: 'ep.1 · huntress',
    title: 'Huntress',
    artist: 'Rei · NEODITRONIX Episode 1 Finale',
    album: 'NEODITRONIX · Chapter 1 Episode 1',
    drawerTitle: 'huntress — ep.1 finale (rei)',
    drawerSub: 'chapter 1 · episode 1 ending · sung by rei · click any line to seek',
    defaultDuration: FINALE_DURATION_SEC,
    audioFiles: ['./media/huntress.m4a', './Huntress.m4a'],
    acts: FINALE_ACTS as ActDefinition[],
  },
  custom: {
    id: 'custom',
    dockLabel: 'ep.custom · hypertrance',
    title: 'MORE THAN JUST HYPERTRANCE',
    artist: 'Custom Session · Hypertrance × Speedcore',
    album: 'NEODITRONIX · Ep.Custom',
    drawerTitle: 'more than just hypertrance — ep.custom',
    drawerSub: 'ep.custom · hypertrance / switch / 600 bpm · click any line to seek',
    defaultDuration: CUSTOM_DURATION_SEC,
    audioFiles: [
      './media/MORETHANJUSTHYPERTRANCE.m4a',
      './assets/aistudio/MORETHANJUSTHYPERTRANCE_a0f7948a.m4a',
    ],
    acts: CUSTOM_ACTS as ActDefinition[],
  },
  custom2: {
    id: 'custom2',
    dockLabel: 'ep.custom 2 · winter',
    title: 'Ethereal Winter',
    artist: 'Collab Session · Orbital DnB',
    album: 'Collab Pack · Ep.Custom 2 (Non-Canon)',
    drawerTitle: 'ethereal winter — ep.custom 2 (collab)',
    drawerSub: 'collab non-canon · distant explosion & spaceship · click any line to seek',
    defaultDuration: CUSTOM2_DURATION_SEC,
    audioFiles: ['./media/Ethereal_Winter.mp3'],
    acts: CUSTOM2_ACTS as ActDefinition[],
  },
  custom3: {
    id: 'custom3',
    dockLabel: 'ep.custom 3 · binary data',
    title: 'Binary Data',
    artist: 'Collab Session · Artcore × Breakcore',
    album: 'Collab Pack · Ep.Custom 3 (Non-Canon)',
    drawerTitle: 'binary data — ep.custom 3 (collab)',
    drawerSub: 'collab non-canon · instrumental · artcore × breakcore archival montage',
    defaultDuration: BINARY_DATA_DURATION_SEC,
    audioFiles: ['./media/binary_data.mp3'],
    acts: BINARY_DATA_ACTS as ActDefinition[],
  },
  custom4: {
    id: 'custom4',
    dockLabel: 'ep.custom 4 · intro to ruin',
    title: 'Intro to Ruin',
    artist: 'A-Saph · Symphonic Dubstep (175 BPM)',
    album: 'Collab Pack · Intro to Ruin (Non-Canon)',
    drawerTitle: 'intro to ruin — ep.custom 4 (collab)',
    drawerSub: 'collab non-canon · 3d ruin sanctuary & boss shader bg · click any scene to seek',
    defaultDuration: INTRO_TO_RUIN_DURATION_SEC,
    audioFiles: ['./media/introtoruin/audio.ogg'],
    acts: INTRO_TO_RUIN_ACTS as ActDefinition[],
  },
  custom5: {
    id: 'custom5',
    dockLabel: 'ep.custom 5 · for.loop',
    title: 'for.loop',
    artist: 'log() vs. A-Saph · Hardwave (165 BPM)',
    album: 'Collab Pack · for.loop (Non-Canon)',
    drawerTitle: 'for.loop — ep.custom 5 (collab)',
    drawerSub: 'collab non-canon · 165 bpm hardwave · full shader & light-beam stage (no highway)',
    defaultDuration: FORLOOP_DURATION_SEC,
    audioFiles: ['./media/forloop.ogg', './media/forloop.mp3'],
    acts: FORLOOP_ACTS as ActDefinition[],
  },
  custom6: {
    id: 'custom6',
    dockLabel: 'ep.custom 6 · edge of ground',
    title: 'Looking for Edge of Ground',
    artist: 'Camellia feat. 初音ミク · Artcore × DnB (192 BPM)',
    album: 'Collab Pack · 大地の閾を探して (Non-Canon)',
    drawerTitle: 'looking for edge of ground — ep.custom 6 (collab)',
    drawerSub: 'collab non-canon · かめりあ ft. 初音ミク · 大地の閾を探して · click any line to seek',
    defaultDuration: EDGE_OF_GROUND_DURATION_SEC,
    audioFiles: ['./assets/aistudio/Camellia_-__________-Looking_for_Edge_of_Ground-_dca339a5.m4a'],
    acts: EDGE_OF_GROUND_ACTS as unknown as ActDefinition[],
  },
};

export const CAM_MODES_DEFAULT: readonly string[] = ['auto', 'wide', 'low', 'orbit', 'close'];
export const CAM_MODES_CUSTOM2: readonly string[] = ['auto', 'wide', 'low', 'orbit', 'close', 'cockpit'];

export const CAM_MODE_LABELS: Record<string, string> = {
  auto: 'Auto Director',
  wide: 'Establishing Wide',
  low: 'Low-Angle Hero',
  orbit: 'Vertigo Orbit',
  close: 'Claustrophobic Close',
  cockpit: 'Cockpit POV',
};

export const FILTER_MODES: readonly string[] = [
  'auto',
  'kodak2383',
  'eterna',
  'cinestill',
  'bleach',
  'archival',
  'cinema',
  'lilac',
  'nocturne',
  'frost',
  'dream',
  'velvet',
  'porcelain',
  'mono',
  'vhs',
  'glitch',
  'overdrive',
];

export const REFUSAL_TIERS: readonly RefusalTierEntry[][] = [
  [
    { text: 'it keeps spinning...', th: false },
    { text: 'อย่าลง อย่าหันหลัง', th: true },
  ],
  [
    { text: "you can't step down", th: false },
    { text: 'อย่าหยุดสิ อย่าเพิ่งช้า', th: true },
  ],
  [
    { text: 'หนูหยุดไม่ได้...', th: true },
    { text: "it's just a carousel, right?", th: false },
  ],
  [
    { text: 'แต่ก็ยังคงหมุนไป', th: true },
    { text: 'laugh together...', th: false },
  ],
];

export const TRAIT_ORDER: readonly string[] = ['F', 'E', 'M', 'B', 'O', 'Y'];

export const MB_NOTES: readonly number[] = [
  523.25, 622.25, 783.99, 622.25, 587.33, 466.16,
  523.25, 622.25, 783.99, 830.61, 783.99, 622.25,
  466.16, 587.33, 698.46, 587.33, 523.25, 493.88,
];

/* ======================================================================
   2. COMPLETE 72 SPOKEN-PHRASE CUES (+1.50s ALREADY BAKED IN)
      c: [[thaiPhrase, relStartSec, relDurSec, weight(1|2|3)], ...]
   ====================================================================== */
export const RAW_CUES: RawCue[] = [
  { t: 1.50,   act: 1, en: 'Wanna get on a carousel?', c: [['ลองมาเล่น', 0.00, 0.85, 1], ['ม้าหมุน', 0.85, 0.90, 2], ['กับเราไหม', 1.75, 0.95, 1]] },
  { t: 4.74,   act: 1, en: "It doesn't matter where you are.", c: [['ไม่ต้องสน', 0.00, 0.95, 1], ['ว่าเธออยู่ไหน', 0.95, 1.15, 2]] },
  { t: 7.14,   act: 1, en: 'Are you having fun?', c: [['สนุกมากเลยแหละ', 0.00, 1.35, 2], ['ใช่ไหม?', 1.38, 0.85, 2]] },
  { t: 9.66,   act: 1, en: 'You can resist it, right?', c: [['เธอคงห้ามใจ', 0.00, 1.15, 1], ['ได้ใช่ไหม', 1.15, 0.95, 2]] },
  { t: 12.00,  act: 1, en: '"Oh, Carousel... Please take me back to where you came from."', c: [['โอ้เจ้าม้า', 0.00, 1.15, 2], ['จงพาหนูให้ไป', 1.28, 1.35, 1], ['ที่เจ้าได้จากมา', 2.68, 1.45, 2]] },
  { t: 16.42,  act: 1, en: "Then don't stop, don't slow down,", c: [['อย่าหยุดสิ', 0.00, 1.05, 2], ['อย่าเพิ่งช้า', 1.15, 1.15, 2]] },
  { t: 19.02,  act: 1, en: 'and we will finally laugh together.', c: [['เรามา', 0.00, 0.65, 1], ['หัวเราะ', 0.68, 1.05, 2], ['ด้วยกัน~', 1.75, 1.15, 2]] },

  { t: 22.28,  act: 2, en: 'Round and round...', c: [['หมุน', 0.00, 0.70, 2], ['และหมุนไป', 0.72, 1.25, 1]] },
  { t: 24.58,  act: 2, en: 'the lullaby in your heart,', c: [['บรรเลง', 0.00, 0.95, 1], ['หัวใจ', 0.98, 1.15, 2]] },
  { t: 27.06,  act: 2, en: "your mother's love...", c: [['รักของแม่', 0.00, 1.15, 2], ['เธอ', 1.18, 0.70, 1]] },
  { t: 29.12,  act: 2, en: '...is it still there?', c: [['ลองหา', 0.00, 0.85, 1], ['ให้เจอ', 0.88, 1.15, 2]] },
  { t: 31.50,  act: 2, en: "Let's sing together.", c: [['มาร้อง', 0.00, 0.85, 1], ['ไปด้วยกัน', 0.88, 1.25, 2]] },
  { t: 33.96,  act: 2, en: 'You kids probably love listening...', c: [['พวกหนู', 0.00, 0.85, 1], ['คงชอบฟัง', 0.88, 1.20, 2]] },
  { t: 36.36,  act: 2, en: "Don't leave, don't turn back,", c: [['อย่าลง', 0.00, 0.85, 2], ['อย่าหันหลัง', 0.90, 0.98, 2]] },
  { t: 38.38,  act: 2, en: 'round and round we will go.', c: [['เราจะหมุน', 0.00, 1.05, 1], ['และหมุนไป', 1.08, 1.15, 2]] },
  { t: 40.86,  act: 2, en: '"Oh, Carousel... Little Carousel..."', c: [['โอ้เจ้าม้า', 0.00, 1.20, 2], ['ตัวน้อย', 1.25, 1.15, 2]] },
  { t: 43.58,  act: 2, en: '"Can you please take me back to the days when I was still happy?"', c: [['ช่วยพากลับไป', 0.00, 1.65, 2], ['ในวันที่หนู', 1.80, 1.50, 1], ['เคยมีความสุข', 3.35, 1.60, 2], ['ได้ไหม', 5.05, 1.35, 2]] },
  { t: 50.58,  act: 2, en: '"Oh, Carousel... Please take me anywhere far away."', c: [['โอ้เจ้าม้า', 0.00, 1.35, 2], ['จงพาให้หนู', 1.45, 1.55, 1], ['ไปไกลๆ', 3.10, 1.65, 2]] },
  { t: 55.84,  act: 2, en: '"Just anywhere..."', c: [['ออกไป', 0.00, 1.10, 3]] },
  { t: 57.12,  act: 2, en: '"...Can you?"', c: [['ไ ด้', 0.00, 1.35, 3], ['ไ ห ม', 1.45, 1.65, 3]] },
  { t: 61.08,  act: 2, en: 'Wanna get on a carousel?', c: [['ลองมาเล่น', 0.00, 0.65, 1], ['ม้าหมุน', 0.65, 0.65, 2], ['กับเราไหม', 1.30, 0.65, 1]] },
  { t: 63.10,  act: 2, en: "It doesn't matter where you are.", c: [['ไม่ต้องสน', 0.00, 0.95, 1], ['ว่าเธออยู่ไหน', 0.95, 1.15, 2]] },
  { t: 65.52,  act: 2, en: 'Are you having fun?', c: [['สนุกมากเลยแหละ', 0.00, 1.30, 2], ['ใช่ไหม?', 1.35, 0.85, 2]] },
  { t: 67.96,  act: 2, en: 'You can resist it, right?', c: [['เธอคงห้ามใจ', 0.00, 1.15, 1], ['ได้ใช่ไหม', 1.15, 0.95, 2]] },
  { t: 70.34,  act: 2, en: '"Oh, Carousel... Please take me back to where you came from."', c: [['โอ้เจ้าม้า', 0.00, 1.15, 2], ['จงพาหนูให้ไป', 1.25, 1.40, 1], ['ที่เจ้าได้จากมา', 2.70, 1.50, 2]] },
  { t: 74.88,  act: 2, en: "Then don't stop, don't slow down,", c: [['อย่าหยุดสิ', 0.00, 1.00, 2], ['อย่าเพิ่งช้า', 1.08, 1.05, 2]] },
  { t: 77.22,  act: 2, en: 'and we will finally laugh together.', c: [['เรามา', 0.00, 0.65, 1], ['หัวเราะ', 0.68, 1.05, 2], ['ด้วยกัน', 1.75, 1.15, 2]] },

  { t: 80.44,  act: 3, en: "Round, and round... I can't seem to stop.", c: [['หมุนและหมุน', 0.00, 1.65, 2], ['หนูหยุดไม่ได้', 1.85, 2.15, 3]] },
  { t: 85.04,  act: 3, en: '...and round, and round... Where did you go?', c: [['และหมุนและหมุน', 0.00, 1.75, 2], ['เธอหายไปไหน', 1.95, 1.95, 3]] },
  { t: 89.30,  act: 3, en: "The lullaby in my heart still plays, but you're no longer here.", c: [['เสียงเพลงยังคง', 0.00, 1.45, 1], ['บรรเลง', 1.55, 1.20, 2], ['แต่ไม่มีใคร', 2.90, 1.85, 3]] },
  { t: 94.32,  act: 3, en: 'Oh, Carousel... Can you please take me down?', c: [['โอ้เจ้าม้าเอ๋ย...', 0.00, 2.00, 2], ['พาหนูลงได้ไหม?', 2.25, 2.45, 3]] },
  { t: 99.52,  act: 3, en: 'Can you help me, please...?', c: [['ช่วยหนู', 0.00, 0.80, 2], ['ได้ไหม?', 0.82, 0.85, 3]] },
  { t: 101.28, act: 3, en: 'Wanna get on a carousel?', c: [['ลองมาเล่น', 0.00, 0.90, 1], ['ม้าหมุน', 0.92, 0.95, 2], ['กับเราไหม', 1.90, 1.00, 1]] },
  { t: 104.52, act: 3, en: "It doesn't matter where you are.", c: [['ไม่ต้องสน', 0.00, 0.95, 1], ['ว่าเธออยู่ไหน', 0.98, 1.15, 2]] },
  { t: 106.88, act: 3, en: 'Are you having fun?', c: [['สนุกมากเลยแหละ', 0.00, 1.35, 2], ['ใช่ไหม?', 1.38, 0.85, 2]] },
  { t: 109.36, act: 3, en: 'You can resist it, right?', c: [['เธอคงห้ามใจ', 0.00, 1.15, 1], ['ได้ใช่ไหม', 1.18, 0.95, 2]] },
  { t: 111.76, act: 3, en: '"Oh, Carousel... I am already dizzy..."', c: [['โอ้เจ้าม้า', 0.00, 1.00, 2], ['หนูมึนหัวแล้ว', 1.05, 1.25, 3]] },
  { t: 114.22, act: 3, en: 'Please, take me down.', c: [['โปรดพาหนู', 0.00, 0.95, 2], ['ลงหน่อยนะ', 0.98, 0.95, 3]] },
  { t: 116.26, act: 3, en: "Then don't stop, don't slow down,", c: [['อย่าหยุดสิ', 0.00, 1.05, 2], ['อย่าเพิ่งช้า', 1.10, 1.10, 2]] },
  { t: 118.68, act: 3, en: 'and we will finally laugh together.', c: [['เรามา', 0.00, 0.65, 1], ['หัวเราะ', 0.68, 0.95, 2], ['ด้วยกัน', 1.65, 0.95, 2]] },

  { t: 121.48, act: 4, en: "Oh, Mom... Please don't.", c: [['โอ้คุณแม่', 0.00, 0.95, 3], ['ได้โปรดอย่านะ', 0.98, 1.25, 3]] },
  { t: 123.94, act: 4, en: 'I beg you.', c: [['หนูขอร้อง', 0.00, 0.85, 2], ['แม่เลยนะ', 0.88, 0.95, 3]] },
  { t: 125.90, act: 4, en: 'I really want to go home, Mom.', c: [['อยากกลับบ้านแล้ว', 0.00, 1.35, 3], ['ค่ะแม่ขา', 1.40, 1.25, 2]] },
  { t: 128.86, act: 4, en: 'Can you please not hurt me?', c: [['อย่าทำร้ายหนู', 0.00, 1.05, 3], ['ได้ไหม', 1.08, 0.80, 2]] },
  { t: 130.88, act: 4, en: "It's all in the past, right...?", c: [['มันเป็นแค่อดีต', 0.00, 1.35, 2], ['ใช่ไหม', 1.42, 1.10, 3]] },
  { t: 133.68, act: 4, en: "It's just a carousel, right...?", c: [['มันเป็นแค่ม้าหมุน', 0.00, 1.25, 2], ['ใช่ไหม', 1.30, 0.95, 3]] },
  { t: 136.10, act: 4, en: 'I can just step down, right...?', c: [['ก็แค่เดินลง', 0.00, 1.05, 2], ['ใช่ไหม', 1.08, 0.85, 3]] },
  { t: 138.18, act: 4, en: "There's nothing to be afraid of, right...?", c: [['ไม่ต้องกลัวเลย', 0.00, 1.20, 2], ['ใช่ไหม', 1.25, 0.95, 3]] },
  { t: 140.60, act: 4, en: 'Am I going to fall again?', c: [['หนูจะล้ม', 0.00, 1.05, 3], ['อีกทีไหม', 1.10, 1.05, 2]] },
  { t: 143.00, act: 4, en: 'Will I get hurt again?', c: [['หนูจะเจ็บตัว', 0.00, 1.15, 3], ['อีกไหม', 1.20, 0.95, 2]] },
  { t: 145.42, act: 4, en: 'Will I be alright?', c: [['หนูจะเป็น', 0.00, 0.95, 2], ['อะไรไหม', 1.00, 1.15, 3]] },

  { t: 147.88, act: 5, en: 'But it keeps spinning...', c: [['แต่ก็ยังคง', 0.00, 1.80, 2], ['หมุนไป', 1.95, 2.80, 3]] },
  { t: 153.62, act: 5, en: '...still spinning...', c: [['ยังคง', 0.00, 0.95, 2], ['หมุนไป', 1.00, 1.25, 3]] },
  { t: 156.02, act: 5, en: 'My breath...', c: [['ลมหายใจ', 0.00, 2.00, 3]] },
  { t: 158.38, act: 5, en: '...is fading away...', c: [['จางหายไป', 0.00, 2.05, 3]] },
  { t: 160.82, act: 5, en: 'Is it too late to say sorry?', c: [['ขอโทษ', 0.00, 1.05, 3], ['ได้ไหม', 1.10, 1.10, 2]] },
  { t: 163.22, act: 5, en: 'But still, it keeps spinning...', c: [['แต่ก็', 0.00, 0.85, 1], ['หมุนไป', 0.90, 1.30, 3]] },
  { t: 165.72, act: 5, en: '...still spinning...', c: [['ยังคง', 0.00, 0.95, 2], ['หมุนไป', 1.00, 2.20, 3]] },

  /* Broken-Vinyl Ending Loop (Synced to exact MP3 drop at 02:52.20, 2.40s/bar, abrupt cut at 03:28.15) */
  { t: 172.20, act: 5, loop: true, en: 'Wanna get on a carousel?', c: [['ลองมาเล่น', 0.00, 0.85, 1], ['ม้าหมุน', 0.85, 0.90, 2], ['กับเราไหม', 1.75, 0.95, 1]] },
  { t: 175.44, act: 5, loop: true, en: "It doesn't matter where you are.", c: [['ไม่ต้องสน', 0.00, 0.95, 1], ['ว่าเธออยู่ไหน', 0.95, 1.15, 2]] },
  { t: 177.84, act: 5, loop: true, en: 'Are you having fun?', c: [['สนุกมากเลยแหละ', 0.00, 1.35, 2], ['ใช่ไหม?', 1.38, 0.85, 2]] },
  { t: 180.36, act: 5, loop: true, en: 'You can resist it, right?', c: [['เธอคงห้ามใจ', 0.00, 1.15, 1], ['ได้ใช่ไหม', 1.15, 0.95, 2]] },
  { t: 182.70, act: 5, loop: true, en: '"Oh, Carousel... Please take me back to where you came from."', c: [['โอ้เจ้าม้า', 0.00, 1.15, 2], ['จงพาหนูให้ไป', 1.25, 1.40, 1], ['ที่เจ้าได้จากมา', 2.70, 1.50, 2]] },
  { t: 187.12, act: 5, skip: true, en: "Then don't stop, don't slow down,", c: [['อย่าหยุดสิ', 0.00, 1.05, 2], ['อย่าเพิ่งช้า', 1.10, 1.10, 2]] },
  { t: 189.52, act: 5, skip: true, en: "don't stop, don't slow down,", c: [['อย่าหยุดสิ', 0.00, 1.05, 3], ['อย่าเพิ่งช้า', 1.10, 1.10, 3]] },
  { t: 191.92, act: 5, skip: true, en: "don't stop, don't slow down,", c: [['อย่าหยุดสิ', 0.00, 1.05, 3], ['อย่าเพิ่งช้า', 1.10, 1.10, 3]] },
  { t: 194.32, act: 5, skip: true, en: 'and we will finally laugh together.', c: [['เรามาหัวเราะ', 0.00, 1.25, 2], ['ด้วยกัน', 1.28, 0.98, 2]] },
  { t: 196.72, act: 5, skip: true, en: 'laugh together.', c: [['เรามาหัวเราะ', 0.00, 1.25, 2], ['ด้วยกัน', 1.28, 0.98, 2]] },
  { t: 199.12, act: 5, skip: true, en: 'laugh together.', c: [['เรามาหัวเราะ', 0.00, 1.25, 3], ['ด้วยกัน', 1.28, 0.98, 3]] },
  { t: 201.52, act: 5, skip: true, en: 'laugh together.', c: [['เรามาหัวเราะ', 0.00, 1.25, 3], ['ด้วยกัน', 1.28, 0.98, 3]] },
  { t: 203.92, act: 5, skip: true, en: 'laugh together.', c: [['เรามาหัวเราะ', 0.00, 1.25, 3], ['ด้วยกัน', 1.28, 0.98, 3]] },
  { t: 206.32, act: 5, skip: true, abrupt: true, en: 'laugh toge—', c: [['เรามาหัวเราะ—', 0.00, 1.75, 3]] },
];

/* ======================================================================
   3. THAI MICRO-ARTICULATION SEGMENTER & CUE COMPILER
   ====================================================================== */
const thaiSegmenter = (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function')
  ? new Intl.Segmenter('th', { granularity: 'word' })
  : null;

/**
 * Breaks a spoken Thai clause into 1..3 clean micro-articulation sub-phrases
 * so vowels/tone marks never break and timing stays faithful to vocal breath.
 */
export function segmentClauseMicro(text: string): string[] {
  if (/\s/.test(text) && text.split(/\s+/).every(p => p.length <= 2)) {
    return [text];
  }
  if (text.length <= 6) return [text];

  let rawTokens: string[] = [];
  if (thaiSegmenter) {
    for (const seg of thaiSegmenter.segment(text)) {
      const s = seg.segment.trim();
      if (!s) continue;
      if (/^[.,!?~"…—ฯๆ·]+$/.test(s) && rawTokens.length > 0) {
        rawTokens[rawTokens.length - 1] += s;
      } else {
        rawTokens.push(s);
      }
    }
  } else {
    rawTokens = text.split(/\s+/).filter(Boolean);
  }

  if (rawTokens.length <= 1) return [text];

  // Group into at most 3 balanced micro-chunks so Thai legibility stays sculptural
  const chunks: string[] = [];
  const targetChunks = Math.min(3, rawTokens.length);
  const perChunk = Math.ceil(rawTokens.length / targetChunks);
  for (let i = 0; i < rawTokens.length; i += perChunk) {
    chunks.push(rawTokens.slice(i, i + perChunk).join(''));
  }
  return chunks.length ? chunks : [text];
}

export function compileCuts(rawList: RawCue[]): CompiledCut[] {
  return rawList.map((cue, idx) => {
    const nextT = idx + 1 < rawList.length ? rawList[idx + 1].t : cue.t + 3.2;
    const lang: 'en' | 'th' = cue.lang === 'en' ? 'en' : 'th';
    const clauses: CompiledClause[] = cue.c.map((entry, ci) => {
      const text = entry[0];
      const relStart = entry[1];
      const relDur = entry[2];
      const weight = entry[3];
      const micro = lang === 'en' ? [text] : segmentClauseMicro(text);
      return {
        idx: ci,
        text,
        absStart: cue.t + relStart,
        absEnd: cue.t + relStart + relDur,
        relStart,
        relDur,
        weight,
        micro,
      };
    });
    const lastClauseEnd = clauses.reduce((m, cl) => Math.max(m, cl.absEnd), cue.t + 1.2);
    const fullThai = clauses.map(cl => cl.text).join(' ');
    const explicitEnd = typeof cue.end === 'number' ? cue.end : Math.max(nextT, lastClauseEnd);
    return {
      idx,
      t: cue.t,
      end: explicitEnd,
      nextT: typeof cue.end === 'number' ? Math.min(nextT, cue.end) : nextT,
      act: cue.act,
      lang,
      wolfHowl: Boolean(cue.wolfHowl),
      skip: Boolean(cue.skip),
      loop: Boolean(cue.loop),
      abrupt: Boolean(cue.abrupt),
      en: cue.en,
      fullThai,
      clauses,
    };
  });
}

/* ======================================================================
   4. DETERMINISTIC PRNG, MATH & EASING UTILITIES
   ====================================================================== */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : (v > hi ? hi : v));
export const clamp01 = (v: number): number => clamp(v, 0, 1);
export const easeOutExpo = (t: number): number => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
export const easeInExpo = (t: number): number => (t <= 0 ? 0 : Math.pow(2, 10 * (t - 1)));
export const easeOutQuint = (t: number): number => {
  const u = 1 - clamp01(t);
  return 1 - u * u * u * u * u;
};
export const easeOutCubic = (t: number): number => {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
};
export const easeInCubic = (t: number): number => {
  const c = clamp01(t);
  return c * c * c;
};
export const easeInOutSine = (t: number): number => -(Math.cos(Math.PI * clamp01(t)) - 1) * 0.5;
export const easeOutBack = (t: number): number => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
export const easeInOutCubic = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function formatMMSS(sec: number): string {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
