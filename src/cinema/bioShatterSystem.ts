import { BIO_SHATTER_PIECE_SPECS } from './lyricChoreography';
import { NEO_SHARD_GLITCH_URLS } from './neoStory';
import { clamp, clamp01, mulberry32 } from './trackCatalog';

export const SHARD_POLYGONS: readonly string[] = [
  '0% 0%, 34% 0%, 28% 22%, 0% 18%',
  '34% 0%, 66% 0%, 58% 25%, 28% 22%',
  '66% 0%, 100% 0%, 100% 20%, 58% 25%',
  '0% 18%, 28% 22%, 38% 42%, 0% 44%',
  '28% 22%, 58% 25%, 52% 46%, 38% 42%',
  '58% 25%, 100% 20%, 100% 42%, 52% 46%',
  '0% 44%, 38% 42%, 30% 64%, 0% 62%',
  '38% 42%, 52% 46%, 64% 66%, 30% 64%',
  '52% 46%, 100% 42%, 100% 65%, 64% 66%',
  '0% 62%, 30% 64%, 24% 84%, 0% 82%',
  '30% 64%, 64% 66%, 56% 85%, 24% 84%',
  '64% 66%, 100% 65%, 100% 84%, 56% 85%',
  '0% 82%, 24% 84%, 32% 100%, 0% 100%',
  '24% 84%, 56% 85%, 68% 100%, 32% 100%',
  '56% 85%, 100% 84%, 100% 100%, 68% 100%',
  // Extra diagonal inner porcelain splinters for rich 3D parallax density
  '16% 12%, 44% 18%, 32% 36%',
  '54% 16%, 82% 14%, 70% 34%',
  '18% 48%, 46% 52%, 28% 72%',
  '56% 48%, 86% 54%, 72% 74%',
  '36% 72%, 62% 76%, 48% 94%',
];

export const ENV_SHARD_SPECS = [
  { x: '-2%',  y: '-2%',  w: '20vw', h: '24vh', poly: '0% 0%, 100% 0%, 72% 84%, 14% 100%',     vx: -115, vy: -82,  vz: 140, rx: 32,  ry: -46, rz: -26, delay: 0.04 },
  { x: '78%',  y: '-3%',  w: '24vw', h: '26vh', poly: '18% 0%, 100% 0%, 100% 92%, 6% 64%',     vx:  130, vy: -76,  vz: 165, rx: -28, ry:  52, rz:  29, delay: 0.06 },
  { x: '-4%',  y: '24%',  w: '18vw', h: '30vh', poly: '0% 10%, 94% 0%, 74% 88%, 0% 100%',      vx: -148, vy:  58,  vz: 180, rx: 44,  ry: -38, rz: -34, delay: 0.09 },
  { x: '84%',  y: '22%',  w: '19vw', h: '32vh', poly: '16% 0%, 100% 8%, 100% 100%, 4% 82%',    vx:  155, vy:  72,  vz: 195, rx: -36, ry:  44, rz:  32, delay: 0.08 },
  { x: '-3%',  y: '62%',  w: '22vw', h: '34vh', poly: '0% 0%, 84% 18%, 100% 100%, 0% 96%',     vx: -124, vy: 146,  vz: 150, rx: 52,  ry: -28, rz: -22, delay: 0.05 },
  { x: '80%',  y: '60%',  w: '22vw', h: '36vh', poly: '22% 12%, 100% 0%, 100% 100%, 0% 88%',   vx:  136, vy: 158,  vz: 170, rx: -48, ry:  34, rz:  26, delay: 0.07 },
  { x: '18%',  y: '-4%',  w: '20vw', h: '18vh', poly: '6% 0%, 96% 0%, 82% 100%, 18% 78%',      vx:  -48, vy: -110, vz: 110, rx: 42,  ry: -24, rz: -18, delay: 0.12 },
  { x: '58%',  y: '-4%',  w: '22vw', h: '19vh', poly: '0% 0%, 92% 0%, 100% 86%, 22% 100%',     vx:   62, vy: -102, vz: 125, rx: -38, ry:  28, rz:  20, delay: 0.14 },
  { x: '14%',  y: '80%',  w: '24vw', h: '22vh', poly: '12% 14%, 96% 0%, 100% 100%, 0% 100%',   vx:  -64, vy: 172,  vz: 135, rx: 38,  ry: -34, rz: -16, delay: 0.10 },
  { x: '60%',  y: '79%',  w: '24vw', h: '23vh', poly: '0% 6%, 88% 18%, 100% 100%, 12% 100%',   vx:   76, vy: 184,  vz: 145, rx: -42, ry:  38, rz:  21, delay: 0.11 },
  { x: '8%',   y: '42%',  w: '14vw', h: '20vh', poly: '18% 0%, 100% 24%, 76% 100%, 0% 74%',    vx: -112, vy:  95,  vz: 210, rx: 56,  ry: -54, rz: -38, delay: 0.16 },
  { x: '77%',  y: '44%',  w: '14vw', h: '20vh', poly: '0% 20%, 86% 0%, 100% 78%, 24% 100%',    vx:  118, vy: 102,  vz: 215, rx: -52, ry:  56, rz:  40, delay: 0.15 },
] as const;

export interface BioShatterDeps {
  stage: HTMLElement | null;
  bioCard3d: HTMLElement;
  bioStage3d: HTMLElement;
  dcShardField: HTMLElement;
  dcCrackSvg: HTMLElement;
  bgCanvas: HTMLCanvasElement;
  backCanvas: HTMLCanvasElement;
  getState: () => {
    trackId: string;
    playing: boolean;
    deadCrackPlayed: boolean;
  };
  setDeadProgress: (p: number) => void;
  setDeadCrackPlayed: (played: boolean) => void;
  onCrackImpact: () => void;
}

export function createBioShatterController(deps: BioShatterDeps) {
  const { stage, bioCard3d, bioStage3d, dcShardField, dcCrackSvg, bgCanvas, backCanvas } = deps;

  const shardRng = mulberry32(404165);
  const SHARDS = SHARD_POLYGONS.map((poly, idx) => {
    // Bottom shards begin detaching earlier; upper shards follow slowly
    const rowBias = idx < 15 ? Math.floor(idx / 3) / 4 : 0.35 + shardRng() * 0.5;
    const colBias = idx < 15 ? ((idx % 3) - 1) : (shardRng() * 2 - 1);
    return {
      el: null as HTMLDivElement | null,
      imgUrl: '',
      poly,
      delay: (1 - rowBias) * 0.24 + shardRng() * 0.08,
      vx: colBias * (58 + shardRng() * 88) + (shardRng() - 0.5) * 44,
      vy: 230 + shardRng() * 220 + rowBias * 80,
      vz: (shardRng() - 0.35) * 240,
      rx: (shardRng() - 0.5) * 140,
      ry: (shardRng() - 0.5) * 165,
      rz: colBias * (28 + shardRng() * 52) + (shardRng() - 0.5) * 34,
      phase: shardRng() * Math.PI * 2,
      crackGapX: colBias * (3 + shardRng() * 5),
      crackGapY: (rowBias - 0.5) * (3 + shardRng() * 5),
    };
  });

  let shardsHydrated = false;
  (function initPorcelainShards() {
    const frag = document.createDocumentFragment();
    SHARDS.forEach((sh, idx) => {
      const div = document.createElement('div');
      div.className = 'porcelain-shard';
      div.style.clipPath = `polygon(${sh.poly})`;
      const posX = 18 + ((idx * 29) % 64);
      const posY = 16 + ((idx * 37) % 68);
      sh.imgUrl = new URL(NEO_SHARD_GLITCH_URLS[idx % NEO_SHARD_GLITCH_URLS.length], document.baseURI).href;
      div.style.setProperty('--shard-pos', `${posX}% ${posY}%`);
      sh.el = div;
      frag.appendChild(div);
    });
    dcShardField.appendChild(frag);
  })();

  // 12 Surrounding Viewport-Edge Shatter Shards (hydrated lazily only during Act V shatter)
  const existingEnvField = stage ? stage.querySelector('.env-shatter-field') : null;
  if (existingEnvField) existingEnvField.remove();
  const envShatterField = document.createElement('div');
  envShatterField.className = 'env-shatter-field';
  const ENV_SHARDS = ENV_SHARD_SPECS.map((spec, idx) => {
    const div = document.createElement('div');
    div.className = 'env-shatter-shard';
    div.style.setProperty('--env-x', spec.x);
    div.style.setProperty('--env-y', spec.y);
    div.style.setProperty('--env-w', spec.w);
    div.style.setProperty('--env-h', spec.h);
    div.style.clipPath = `polygon(${spec.poly})`;
    const imgUrl = new URL(NEO_SHARD_GLITCH_URLS[(idx + 2) % NEO_SHARD_GLITCH_URLS.length], document.baseURI).href;
    envShatterField.appendChild(div);
    return { ...spec, el: div, imgUrl, phase: idx * 0.93 + 0.4 };
  });
  if (stage) {
    stage.appendChild(envShatterField);
  }

  function hydrateShardTexturesIfNeeded() {
    if (shardsHydrated) return;
    shardsHydrated = true;
    SHARDS.forEach((sh) => {
      if (sh.el && sh.imgUrl) sh.el.style.setProperty('--shard-img', `url("${sh.imgUrl}")`);
    });
    ENV_SHARDS.forEach((es) => {
      if (es.el && es.imgUrl) es.el.style.setProperty('--shard-img', `url("${es.imgUrl}")`);
    });
  }

  // Bio card child pieces that detach and drift slowly downward in 3D during 'dead'
  const BIO_DETACH_PIECES = BIO_SHATTER_PIECE_SPECS.map(item => ({
    ...item,
    el: bioCard3d.querySelector(item.sel) as HTMLElement | null,
  }));

  function resolveDetachPieceEl(piece: (typeof BIO_DETACH_PIECES)[number]): HTMLElement | null {
    if (piece.el && piece.el.isConnected) return piece.el;
    piece.el = bioCard3d.querySelector(piece.sel) as HTMLElement | null;
    return piece.el;
  }

  let shatterResetDone = true;

  // Cinematic Jump-Cam & Rack-Focus Motion Blur rig for the 'dead' shatter sequence
  const deadCam = {
    zoom: 1,
    tZoom: 1,
    x: 0,
    tX: 0,
    y: 0,
    tY: 0,
    roll: 0,
    tRoll: 0,
    blur: 0,
    bgBlur: 0,
    jumpCount: 0,
    triggerJump(intensity = 1.0) {
      // Calm depth focus breathe without violent camera snap/shake
      this.jumpCount++;
      this.tZoom = 1.03 + 0.03 * intensity;
      this.blur = Math.min(2.4, 1.2 + 0.8 * intensity);
    },
    reset() {
      this.zoom = 1;
      this.tZoom = 1;
      this.x = 0;
      this.tX = 0;
      this.y = 0;
      this.tY = 0;
      this.roll = 0;
      this.tRoll = 0;
      this.blur = 0;
      this.bgBlur = 0;
      bioStage3d.style.transform = '';
      bioStage3d.style.filter = '';
      bgCanvas.style.filter = '';
      backCanvas.style.filter = '';
    },
    update(dt: number, deadProgress: number) {
      // Gently track downward with the falling shards while relaxing toward subtle zoom-in
      const trackY = deadProgress * -22;
      const baseZoom = 1 + Math.sin(deadProgress * Math.PI) * 0.08;
      this.tZoom += (baseZoom - this.tZoom) * Math.min(1, dt * 1.4);
      this.tX += (0 - this.tX) * Math.min(1, dt * 1.8);
      this.tY += (trackY - this.tY) * Math.min(1, dt * 1.6);
      this.tRoll += (0 - this.tRoll) * Math.min(1, dt * 1.8);

      const k = Math.min(1, dt * 9.5);
      this.zoom += (this.tZoom - this.zoom) * k;
      this.x += (this.tX - this.x) * k;
      this.y += (this.tY - this.y) * k;
      this.roll += (this.tRoll - this.roll) * k;

      // Crisp cinema rack-focus decay (fast snap out of motion blur, subtle lingering depth haze)
      const baseHaze = deadProgress > 0.14 ? Math.sin(deadProgress * Math.PI) * 0.65 : 0;
      this.blur += (baseHaze - this.blur) * Math.min(1, dt * 6.8);
      this.bgBlur += ((deadProgress * 2.4) - this.bgBlur) * Math.min(1, dt * 4.5);

      bioStage3d.style.transform =
        `translate3d(${this.x.toFixed(2)}px, ${this.y.toFixed(2)}px, 0) ` +
        `scale(${this.zoom.toFixed(4)}) rotate(${this.roll.toFixed(2)}deg)`;
      bioStage3d.style.filter = this.blur > 0.12 ? `blur(${this.blur.toFixed(1)}px)` : '';
    },
  };

  function updateDeadShatter(songTime: number, nowSec: number, dt = 0.016) {
    // Exact audio-synced milestones from music.m4a (decoded RMS envelope):
    // 165.72s..172.19s: quiet whisper + 4s void silence (02:48..02:51.6) -> silent hairline crack tension builds
    // 172.20s: MASSIVE musical drop (RMS jumps 150x) -> 1st Calamity porcelain shatter + 3D collapse + jump-blur!
    // 208.15s..211.99s: abrupt CRT power-cut + 3.85s crash debris impacts -> shards smoothly settle/re-coalesce
    // 212.00s..219.43s: steady calm ambient hum -> Episode 1 ELOXSPHERE dawn with Okaan
    const PRE_CRACK_START = 165.72;
    const DEAD_START = 172.20;
    const DEAD_END = 208.15;
    const CRASH_SETTLE = 212.00;
    const curState = deps.getState();

    if (curState.trackId !== 'carousel' || songTime < DEAD_START || songTime >= CRASH_SETTLE) {
      deps.setDeadProgress(0);
      if (curState.trackId !== 'carousel' || songTime < DEAD_START) {
        deps.setDeadCrackPlayed(false);
      }
      if (!shatterResetDone) {
        shatterResetDone = true;
        bioCard3d.classList.remove('is-shattering');
        dcCrackSvg.style.opacity = '0';
        BIO_DETACH_PIECES.forEach(p => {
          const el = resolveDetachPieceEl(p);
          if (!el) return;
          el.style.transform = '';
          el.style.opacity = '';
          el.style.filter = '';
        });
        SHARDS.forEach(sh => {
          if (!sh.el) return;
          sh.el.style.opacity = '0';
          sh.el.style.transform = '';
          sh.el.style.filter = '';
        });
        ENV_SHARDS.forEach(es => {
          es.el.style.opacity = '0';
          es.el.style.transform = '';
          es.el.style.filter = '';
        });
        deadCam.reset();
      }
      // Silent pre-shatter hairline cracks creep across the monochrome card during the 4s silence before 02:52.20
      if (curState.trackId === 'carousel' && songTime >= PRE_CRACK_START && songTime < DEAD_START) {
        const tension = clamp01((songTime - PRE_CRACK_START) / (DEAD_START - PRE_CRACK_START));
        dcCrackSvg.style.opacity = (Math.pow(tension, 1.35) * 0.85).toFixed(3);
      }
      return;
    }

    // Trigger crystalline porcelain crack sound + cinematic jump-cam whip blur RIGHT ON THE 02:52.20 DROP!
    if (!curState.deadCrackPlayed && curState.playing && songTime < DEAD_END) {
      deps.setDeadCrackPlayed(true);
      deps.onCrackImpact();
      deadCam.triggerJump(1.22);
    }

    shatterResetDone = false;
    // Rise 0->1 across 172.20..208.15s, hold through CRT cut (208.15..209.4s), then ease smoothly back 1->0 before 212.00s dawn
    const p = songTime <= DEAD_END
      ? clamp01((songTime - DEAD_START) / (DEAD_END - DEAD_START))
      : (1 - Math.pow(clamp01((songTime - 209.4) / (CRASH_SETTLE - 209.4)), 1.6));
    deps.setDeadProgress(p);
    bioCard3d.classList.toggle('is-shattering', p > 0.08);
    const isCardFlipped = bioCard3d.classList.contains('is-flipped');

    // Phase 1: Glow peak right on impact, then fade as the shell breaks apart into shards
    const crackOut = clamp01((p - 0.10) / 0.22);
    dcCrackSvg.style.opacity = (1 - crackOut).toFixed(3);

    // Phase 2: Card body & UI layers slowly detach, tilt in 3D, and sink in slow motion
    const fallMaster = clamp01((p - 0.10) / 0.90);
    for (let i = 0; i < BIO_DETACH_PIECES.length; i++) {
      const piece = BIO_DETACH_PIECES[i];
      const el = resolveDetachPieceEl(piece);
      if (!el) continue;

      if (piece.onlyWhenFlipped && !isCardFlipped) {
        if (el.style.transform || el.style.opacity || el.style.filter) {
          el.style.transform = '';
          el.style.opacity = '';
          el.style.filter = '';
        }
        continue;
      }

      const lp = clamp01((fallMaster - piece.delay) / Math.max(0.18, 1 - piece.delay));
      const drift = Math.pow(lp, 1.55); // Slow start, gentle weightless gravity
      const swayX = Math.sin(nowSec * 0.95 + i * 1.3) * 10 * lp;
      const tx = piece.vx * drift + swayX;
      const ty = piece.vy * drift;
      const tz = piece.baseZ + piece.vz * drift;
      const rx = piece.rx * drift;
      const ry = piece.ry * drift;
      const rz = piece.rz * drift;

      // Main charcoal surface dissolves into the 20 porcelain shards early so you see individual pieces
      if (piece.isShell) {
        const shellFade = 1 - clamp01((p - 0.12) / 0.18);
        el.style.opacity = shellFade.toFixed(3);
        el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, ${tz.toFixed(1)}px) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg)`;
      } else {
        const alpha = 1 - clamp01((lp - 0.55) / 0.45);
        const dofBlur = clamp(Math.abs(tz - piece.baseZ) * 0.032 * lp, 0, 4.2);
        el.style.opacity = alpha.toFixed(3);
        el.style.filter = dofBlur > 0.15 ? `blur(${dofBlur.toFixed(2)}px)` : '';
        el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, ${tz.toFixed(1)}px) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg) rotateZ(${rz.toFixed(1)}deg)`;
      }
    }

    hydrateShardTexturesIfNeeded();
    // Phase 3: 20 3D Porcelain Shards separate smoothly along crack lines (zero twitch)
    const shardAppear = clamp01((p - 0.06) / 0.12);
    for (let i = 0; i < SHARDS.length; i++) {
      const sh = SHARDS[i];
      if (!sh.el) continue;
      const lp = clamp01((fallMaster - sh.delay) / Math.max(0.22, 1 - sh.delay));
      const fall = Math.pow(lp, 1.62);
      const floatFlutter = Math.sin(nowSec * 1.05 + sh.phase) * 10 * lp;
      const rotFlutter = Math.cos(nowSec * 0.78 + sh.phase) * 7 * lp;

      const tx = sh.crackGapX * shardAppear + sh.vx * fall + floatFlutter;
      const ty = sh.crackGapY * shardAppear + sh.vy * fall;
      const tz = sh.vz * fall + shardAppear * 6;
      const rx = sh.rx * fall + rotFlutter;
      const ry = sh.ry * fall - rotFlutter * 0.8;
      const rz = sh.rz * fall;
      const alpha = shardAppear * (1 - clamp01((lp - 0.68) / 0.32));

      sh.el.style.opacity = alpha.toFixed(3);
      sh.el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, ${tz.toFixed(1)}px) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg) rotateZ(${rz.toFixed(1)}deg)`;
    }

    // Phase 4: Surrounding Viewport-Edge Shatter Splinters drifting smoothly (zero twitch)
    const envAppear = clamp01((p - 0.03) / 0.12);
    for (let i = 0; i < ENV_SHARDS.length; i++) {
      const es = ENV_SHARDS[i];
      const lp = clamp01((p - es.delay) / Math.max(0.24, 1 - es.delay));
      const drift = Math.pow(lp, 1.48);
      const tx = es.vx * drift;
      const ty = es.vy * drift + Math.sin(nowSec * 1.0 + es.phase) * 7 * lp;
      const tz = es.vz * drift;
      const rx = es.rx * drift;
      const ry = es.ry * drift;
      const rz = es.rz * drift;
      const alpha = envAppear * 0.84 * (1 - clamp01((lp - 0.66) / 0.34));
      es.el.style.opacity = alpha.toFixed(3);
      es.el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, ${tz.toFixed(1)}px) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg) rotateZ(${rz.toFixed(1)}deg)`;
    }

    deadCam.update(dt, p);
  }

  function dispose() {
    if (envShatterField && envShatterField.parentNode) {
      envShatterField.parentNode.removeChild(envShatterField);
    }
  }

  return { deadCam, updateDeadShatter, dispose };
}
