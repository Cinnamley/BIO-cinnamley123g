import type { ActNumber } from './director';
import type { CinemaTrackId } from './neoStory';
import { createThrottledImageLoader } from './requestQueue';
import {
  computeAmbientDioramaMotion,
  computeSceneTransitionPose,
  computeStoryCinemaFilterState,
  getStoryBeatsForTrack,
  resolveStoryDioramaBeat,
  type AmbientDioramaMotion,
  type StoryBeatSpec,
  type StoryCinemaFilterState,
  type StoryFilterMode,
  type StoryLayerSpec,
  type StoryParticleKind,
} from './storyDiorama';
import {
  applyCinemaLensOpticsPass,
  applyOpticalEchoTrailPass,
  applyRadialZoomBlurPass,
  applyTrueGlitchPixelSlices,
  applyTrueVhsTrackingWarp,
  computeAudioReactiveStageOptics,
  computeCinemaOpticsFrameState,
  createSmoothReactiveCameraRig,
  renderCurvedCrtOverlay,
  renderOrganicFilmEmulsionArtifacts,
  resetOpticalEchoBuffer,
  resetSmoothReactiveCameraRig,
  stepSmoothReactiveCameraRig,
  type AudioReactiveOpticsState,
} from './opticalDistortion';
import { computeOrbitalExplosionState } from './orbitalExplosionMath';
import { drawEdgeOfGroundDirectorOverlay } from './edgeOfGroundDirector';
import {
  resolveCustom3VisualTelemetry,
  resolvePianoFlashbackFrame,
} from './pianoFlashbackReel';
import {
  resolveCustom3FilmGateSlip,
  resolveCustom3OpticalCraft,
  resolveCustom3TitleIntercut,
} from './custom3DirectorCut';

export interface StoryDioramaFrameInput {
  dt: number;
  timeSec: number;
  songTimeSec: number;
  trackId: CinemaTrackId;
  act: ActNumber;
  playing: boolean;
  bass: number;
  mid?: number;
  treble?: number;
  beatPulse?: number;
  kickImpulse?: number;
  kickFired?: boolean;
  kickCount?: number;
  kickRateHz?: number;
  minigunHeat?: number;
  snareImpulse?: number;
  snareFired?: boolean;
  dropImpact?: number;
  deadProgress: number;
  parallaxX: number;
  parallaxY: number;
  cardHidden: boolean;
  isClimaxCut: boolean;
  filterMode?: StoryFilterMode;
  filterIntensity?: number;
  enableOpticalGlow?: boolean;
  enableAnalogFx?: boolean;
  halation?: number;
  grain?: number;
  warmth?: number;
  fade?: number;
  bypass?: boolean;
  /** Interactive pointer horizon position (0..1) and hold-to-inspect state for Ep.Custom 3 */
  pointerX?: number;
  pointerY?: number;
  pointerActive?: boolean;
  inspectHold?: boolean;
  /** Optional real-time Web Audio time-domain samples (0..255, centered at 128) for live oscilloscope */
  timeData?: Uint8Array | null;
}

export interface StoryDioramaQualityOptions {
  maxDpr: number;
  particleScale: number;
  enableAtmosphere: boolean;
  enableHeavyPostFx?: boolean;
}

export type StoryDioramaRenderMode = 'visible' | 'headless' | 'off';

export interface StoryDioramaController {
  update: (input: StoryDioramaFrameInput) => void;
  setEnabled: (enabled: boolean) => void;
  setRenderMode: (mode: StoryDioramaRenderMode) => void;
  getCanvas: () => HTMLCanvasElement;
  setQualityOptions: (opts: StoryDioramaQualityOptions) => void;
  getCurrentLocation: () => { locationLabel: string; chapterTag: string; beatId: string };
  dispose: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  hue: number;
  depth: number; // 0.35 (far) .. 1.15 (near)
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

const PARTICLE_COUNT = 64;

function createParticles(): Particle[] {
  const out: Particle[] = [];
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const s1 = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
    const s2 = Math.sin(i * 78.233 + 1.618) * 28461.1234;
    const s3 = Math.sin(i * 39.425 + 9.21) * 19384.777;
    const s4 = Math.sin(i * 91.137 + 3.1415) * 14923.512;
    const r1 = s1 - Math.floor(s1);
    const r2 = s2 - Math.floor(s2);
    const r3 = s3 - Math.floor(s3);
    const r4 = s4 - Math.floor(s4);
    out.push({
      x: r1,
      y: r2,
      vx: (r3 - 0.5) * 0.032,
      vy: (r1 - 0.5) * 0.025,
      size: 1.3 + r3 * 3.0,
      alpha: 0.24 + r2 * 0.60,
      phase: r1 * Math.PI * 2,
      hue: r3,
      depth: 0.35 + r4 * 0.85,
    });
  }
  return out;
}

/**
 * Full-bleed 2.5D Multi-Layer Parallax Story Diorama Stage.
 * Renders authentic NEODITRONIX game rooms, living flashback sprites, Story CGs,
 * vertical credits scroll, and crisp non-slop atmospherics.
 */
export function createStoryDioramaStage(container: HTMLElement): StoryDioramaController {
  const canvas = document.createElement('canvas');
  canvas.className = 'story-diorama-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  container.appendChild(canvas);

  const ctx = canvas.getContext('2d', { alpha: false });
  let enabled = true;
  let renderMode: StoryDioramaRenderMode = 'visible';
  let disposed = false;
  let width = 1;
  let height = 1;
  let dpr = 1;
  let qualityOpts: StoryDioramaQualityOptions = {
    maxDpr: 1.65,
    particleScale: 1,
    enableAtmosphere: true,
    enableHeavyPostFx: true,
  };

  // ByetHost-safe throttled image loader: max 2 concurrent fetches spaced >= 150ms apart
  const loader = createThrottledImageLoader({
    maxConcurrency: 2,
    minSpacingMs: 150,
    retryDelayMs: 1100,
  });

  const preloadedBeatIds = new Set<string>();

  const preloadBeat = (
    beat: StoryBeatSpec | null | undefined,
    priority: 'high' | 'low' = 'high',
  ) => {
    if (!beat) return;
    if (priority === 'low' && preloadedBeatIds.has(beat.id)) return;
    preloadedBeatIds.add(beat.id);
    for (const layer of beat.layers) loader.request(layer.url, priority);
    if (beat.sprites) {
      for (const sp of beat.sprites) loader.request(sp.url, priority);
    }
  };

  // Load ONLY the opening active beat for the initially requested track (prevents ByetHost burst rate-limiting)
  const initialTrackParam = typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('track')
    : null;
  const initialTrack: CinemaTrackId =
    initialTrackParam === 'huntress' ||
    initialTrackParam === 'custom' ||
    initialTrackParam === 'custom2' ||
    initialTrackParam === 'custom3' ||
    initialTrackParam === 'custom4' ||
    initialTrackParam === 'custom5' ||
    initialTrackParam === 'custom6'
      ? initialTrackParam
      : 'carousel';
  preloadBeat(getStoryBeatsForTrack(initialTrack)[0], 'high');
  let lastReadyFlashbackImg: HTMLImageElement | null = null;

  const particles = createParticles();

  let activeTrackId: CinemaTrackId = 'carousel';
  let prevStorySongTime = -1;
  let activeBeatId = '';
  let nextBeatPreloadedFor = '';
  let prevBeat: StoryBeatSpec | null = null;
  let prevPanT = 0.5;
  let prevZoom = 1;
  let fadeAlpha = 1;
  let smoothPx = 0;
  let smoothPy = 0;
  let smoothBass = 0;
  let smoothScrim = 1;
  const reactiveCameraRig = createSmoothReactiveCameraRig();
  let currentMeta = {
    locationLabel: 'Shiro’s Bedroom',
    chapterTag: 'Ch.0 · Drifting Vessel',
    beatId: 'ch0-bedroom',
  };

  // Ep.Custom 3 Hold-to-Inspect focus state (piano spark/ribbon effects removed)
  let custom3InspectFocus = 0;
  let custom3InspectImg: HTMLImageElement | null = null;

  const resize = () => {
    if (disposed) return;
    let w: number;
    let h: number;
    let nextDpr: number;
    if (renderMode === 'headless') {
      // Lightweight 16:9 offscreen feed (854x480 = 1.6MB vs 3.7MB) for fast zero-stall 3D TV texture upload
      w = 854;
      h = 480;
      nextDpr = 1;
    } else {
      const rect = container.getBoundingClientRect();
      w = Math.max(1, Math.round(rect.width || window.innerWidth));
      h = Math.max(1, Math.round(rect.height || window.innerHeight));
      nextDpr = Math.min(window.devicePixelRatio || 1, qualityOpts.maxDpr);
    }
    if (w === width && h === height && nextDpr === dpr) return;
    width = w;
    height = h;
    dpr = nextDpr;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
  };
  resize();
  window.addEventListener('resize', resize, { passive: true });

  const drawLayer = (
    c: CanvasRenderingContext2D,
    layer: StoryLayerSpec,
    panT: number,
    zoom: number,
    px: number,
    py: number,
    ambient: AmbientDioramaMotion,
    timeSec: number,
  ) => {
    const img = loader.request(layer.url, 'high');
    if (!img || !img.complete || img.naturalWidth <= 0 || img.naturalHeight <= 0) return;

    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const aspect = iw / ih;
    const viewAspect = width / height;
    const fit = layer.fit ?? 'cover-pan';

    c.save();
    c.imageSmoothingEnabled = !layer.pixelArt;
    if (!layer.pixelArt) {
      c.imageSmoothingQuality = 'high';
    }
    const isLightOverlay = layer.blend === 'screen' || layer.blend === 'lighter';
    if (layer.blend && layer.blend !== 'source-over') {
      c.globalCompositeOperation = layer.blend;
    }
    const baseOpacity = layer.opacity ?? 1;
    const dynamicOpacity = isLightOverlay
      ? clamp(baseOpacity * ambient.overlayOpacityMult, 0.08, 1)
      : baseOpacity;
    c.globalAlpha *= dynamicOpacity;

    const depthWaveX = Math.sin(timeSec * 0.34 + layer.depth * 2.3) * 5.5 * layer.depth;
    const depthWaveY = Math.cos(timeSec * 0.27 + layer.depth * 1.9) * 3.0 * layer.depth;
    const effPx = clamp(px + ambient.driftX, -1.15, 1.15);
    const effPy = clamp(py + ambient.driftY, -1.15, 1.15);
    const effZoom = zoom * ambient.breathZoom;

    if (fit === 'scroll-vertical') {
      const overscan = 1.06 * effZoom;
      const drawW = Math.max(width * overscan, height * aspect * 0.72);
      const drawH = drawW / aspect;
      const extraY = Math.max(0, drawH - height);
      const scrollY = -panT * extraY;
      const shiftX = -effPx * 26 * layer.depth;
      const shiftY = -effPy * 16 * layer.depth;
      const drawX = (width - drawW) * 0.5 + shiftX;
      c.drawImage(img, drawX, scrollY + shiftY, drawW, drawH);
      c.restore();
      return;
    }

    if (fit === 'cover-cg') {
      const overscan = 1.08 * effZoom;
      let drawW: number;
      let drawH: number;
      if (aspect > viewAspect) {
        drawH = height * overscan;
        drawW = drawH * aspect;
      } else {
        drawW = width * overscan;
        drawH = drawW / aspect;
      }
      const extraX = Math.max(0, drawW - width);
      const extraY = Math.max(0, drawH - height);
      const anchorX = (0.5 - panT) * extraX * 0.65;
      const shiftX = -effPx * 38 * layer.depth + depthWaveX;
      const shiftY = -effPy * 24 * layer.depth + depthWaveY;
      const dx = (width - drawW) * 0.5 + anchorX + shiftX;
      const dy = (height - drawH) * 0.5 + clamp(shiftY, -extraY * 0.5, extraY * 0.5);
      c.drawImage(img, dx, dy, drawW, drawH);
      c.restore();
      return;
    }

    // Default: 'cover-pan' — Authentic ultra-wide 2.5D side-scrolling NEODITRONIX game room
    const verticalOverscan = 1.11 * effZoom;
    let drawH = height * verticalOverscan;
    let drawW = drawH * aspect;

    const minCoverageW = width * 1.14;
    if (drawW < minCoverageW) {
      drawW = minCoverageW;
      drawH = drawW / aspect;
    }

    const travelX = Math.max(0, drawW - width);
    const depthPan = clamp(0.5 + (panT - 0.5) * (0.48 + layer.depth * 0.56), 0, 1);
    const parallaxOffsetX = -effPx * 56 * layer.depth + depthWaveX;
    const parallaxOffsetY = -effPy * 24 * layer.depth + depthWaveY;

    const dx = clamp(-depthPan * travelX + parallaxOffsetX, -travelX, 0);
    const yAlign = layer.yAlign ?? 0.52;
    const dy = (height - drawH) * yAlign + parallaxOffsetY;

    c.drawImage(img, dx, dy, drawW, drawH);
    c.restore();
  };

  const drawBeat = (
    c: CanvasRenderingContext2D,
    beat: StoryBeatSpec,
    panT: number,
    zoom: number,
    px: number,
    py: number,
    timeSec: number,
    layerAlpha: number,
    ambient: AmbientDioramaMotion,
    transitionScale = 1,
    transitionOffsetY = 0,
    aerialHazeColor?: string,
    aerialHazeAlpha = 0,
  ) => {
    if (layerAlpha <= 0.004) return;
    c.save();
    c.globalAlpha = layerAlpha;

    if (transitionScale !== 1 || transitionOffsetY !== 0) {
      c.translate(width * 0.5, height * 0.5 + transitionOffsetY);
      c.scale(transitionScale, transitionScale);
      c.translate(-width * 0.5, -height * 0.5);
    }

    let aerialVeilDrawn = false;
    for (let li = 0; li < beat.layers.length; li++) {
      const layer = beat.layers[li];
      // Multi-plane aerial perspective depth haze: softly separates distant backdrop (depth <= 0.35)
      // from midground/foreground architectural planes (depth > 0.35) for cinema depth!
      if (
        !aerialVeilDrawn &&
        aerialHazeAlpha > 0.01 &&
        aerialHazeColor &&
        li > 0 &&
        layer.depth > 0.35
      ) {
        aerialVeilDrawn = true;
        c.save();
        c.globalCompositeOperation = 'screen';
        const ag = c.createLinearGradient(0, height * 0.22, 0, height);
        ag.addColorStop(0, 'rgba(0, 0, 0, 0)');
        ag.addColorStop(0.62, hexToRgba(aerialHazeColor, aerialHazeAlpha * 0.55));
        ag.addColorStop(1, hexToRgba(aerialHazeColor, aerialHazeAlpha));
        c.fillStyle = ag;
        c.fillRect(0, 0, width, height);
        c.restore();
      }
      drawLayer(c, layer, panT, zoom, px, py, ambient, timeSec);
    }

    if (beat.sprites && beat.sprites.length > 0) {
      const effPx = clamp(px + ambient.driftX, -1.15, 1.15);
      const effPy = clamp(py + ambient.driftY, -1.15, 1.15);
      for (const sp of beat.sprites) {
        const img = loader.request(sp.url, 'high');
        if (!img || !img.complete || img.naturalWidth <= 0) continue;
        const sh = height * sp.heightPct;
        const sw = sh * (img.naturalWidth / img.naturalHeight);
        const bobY =
          sp.motion === 'float'
            ? Math.sin(timeSec * 1.45) * 14 + Math.cos(timeSec * 0.72) * 4
            : sp.motion === 'breathe'
              ? Math.sin(timeSec * 1.95) * 3.2
              : Math.sin(timeSec * 1.2) * 1.4;
        const driftX =
          sp.motion === 'float'
            ? Math.cos(timeSec * 0.85) * 11
            : Math.sin(timeSec * 0.65) * 2.2;
        const breathScaleY =
          sp.motion === 'breathe' ? 1 + Math.sin(timeSec * 1.95) * 0.016 : 1;
        const sx =
          width * sp.x -
          sw * 0.5 +
          (0.5 - panT) * 70 * sp.depth -
          effPx * 46 * sp.depth +
          driftX;
        const sy = height * sp.y - sh * breathScaleY + bobY - effPy * 18 * sp.depth;

        c.save();
        // Grounded crisp contact shadow ellipse (subtle, non-muddy)
        c.fillStyle = 'rgba(12, 8, 22, 0.28)';
        c.beginPath();
        c.ellipse(sx + sw * 0.5, sy + sh * 0.96, sw * 0.34, Math.max(3, sh * 0.04), 0, 0, Math.PI * 2);
        c.fill();

        c.imageSmoothingEnabled = !sp.pixelArt;
        c.globalAlpha = layerAlpha * (sp.opacity ?? 0.92);
        c.drawImage(img, sx, sy, sw, sh * breathScaleY);
        c.restore();
      }
    }

    if (beat.tintColor) {
      c.fillStyle = beat.tintColor;
      c.fillRect(0, 0, width, height);
    }

    c.restore();
  };

  /**
   * Restrained architectural light shafts & subtle horizon mist wash (ZERO muddy radial gradient blobs).
   */
  const drawAtmosphere = (
    c: CanvasRenderingContext2D,
    kind: StoryParticleKind,
    ambient: AmbientDioramaMotion,
    timeSec: number,
    px: number,
  ) => {
    c.save();
    c.globalCompositeOperation = 'screen';

    const beamAlpha = ambient.lightBeamAlpha;
    const isCrimson = kind === 'embers';
    const isWarm = kind === 'dust' || kind === 'petals' || kind === 'fireflies';

    // Crisp diagonal window / moonlight shafts (3 clean architectural rays)
    for (let i = 0; i < 3; i++) {
      const phase = (ambient.lightBeamShift + i * 0.33) % 1;
      const bx = width * (0.14 + i * 0.34 + Math.sin(timeSec * 0.20 + i * 1.7) * 0.05) - px * 24;
      const beamW = width * (isWarm ? 0.11 : 0.085) * (1 + (i % 2) * 0.35);
      const alpha = (0.032 + 0.024 * Math.sin(phase * Math.PI * 2)) * beamAlpha;

      c.save();
      c.translate(bx, -height * 0.08);
      c.rotate((isWarm ? -0.26 : -0.18) + Math.sin(timeSec * 0.14 + i) * 0.02);
      const grad = c.createLinearGradient(0, 0, 0, height * 1.2);
      if (isCrimson) {
        grad.addColorStop(0, `rgba(244, 96, 134, ${(alpha * 1.05).toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(176, 68, 120, ${(alpha * 0.42).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(176, 68, 120, 0)');
      } else if (kind === 'fireflies') {
        grad.addColorStop(0, `rgba(250, 206, 146, ${(alpha * 1.2).toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(216, 174, 246, ${(alpha * 0.55).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(216, 174, 246, 0)');
      } else if (kind === 'snow') {
        grad.addColorStop(0, `rgba(214, 232, 255, ${(alpha * 1.1).toFixed(3)})`);
        grad.addColorStop(0.6, `rgba(180, 198, 248, ${(alpha * 0.42).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(180, 198, 248, 0)');
      } else {
        grad.addColorStop(0, `rgba(244, 228, 255, ${(alpha * 1.1).toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(196, 174, 244, ${(alpha * 0.48).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(196, 174, 244, 0)');
      }
      c.fillStyle = grad;
      c.fillRect(-beamW * 0.5, 0, beamW, height * 1.2);
      c.restore();
    }

    // Subtle ground-level atmospheric lift for dark/night rooms
    if (!isWarm) {
      const mistGrad = c.createLinearGradient(0, height * 0.72, 0, height);
      mistGrad.addColorStop(0, 'rgba(180, 156, 236, 0)');
      mistGrad.addColorStop(
        1,
        isCrimson
          ? `rgba(214, 72, 114, ${(0.065 * beamAlpha).toFixed(3)})`
          : `rgba(192, 174, 244, ${(0.055 * beamAlpha).toFixed(3)})`,
      );
      c.fillStyle = mistGrad;
      c.fillRect(0, height * 0.72, width, height * 0.28);
    }

    c.restore();
  };

  /**
   * Crisp handcrafted environmental particles (curved petals, velocity-aligned ember sparks,
   * 4-point starlight glints, sharp geometric snow/radiation motes — ZERO fuzzy double-circle glow balls).
   */
  const drawParticles = (
    c: CanvasRenderingContext2D,
    kind: StoryParticleKind,
    density: number,
    dt: number,
    timeSec: number,
    bass: number,
    px: number,
    py: number,
  ) => {
    const activeCount = Math.round(PARTICLE_COUNT * clamp(density, 0, 1));
    if (activeCount <= 0) return;

    c.save();
    for (let i = 0; i < activeCount; i++) {
      const p = particles[i];
      const depthSpeed = 0.55 + p.depth * 0.72;
      if (kind === 'snow') {
        p.x += (Math.sin(timeSec * 0.85 + p.phase) * 0.022 + p.vx * 0.45) * depthSpeed * dt;
        p.y += (0.040 + p.size * 0.010) * depthSpeed * dt;
      } else if (kind === 'petals') {
        p.x += (0.026 + Math.sin(timeSec * 1.15 + p.phase) * 0.024) * depthSpeed * dt;
        p.y += (0.025 + p.size * 0.008) * depthSpeed * dt;
      } else if (kind === 'embers') {
        p.x += (Math.sin(timeSec * 1.85 + p.phase) * 0.028) * depthSpeed * dt;
        p.y -= (0.062 + bass * 0.036 + p.size * 0.011) * depthSpeed * dt;
      } else if (kind === 'fireflies') {
        p.x += Math.sin(timeSec * 0.72 + p.phase) * 0.020 * depthSpeed * dt;
        p.y += Math.cos(timeSec * 0.62 + p.phase * 1.4) * 0.016 * depthSpeed * dt;
      } else if (kind === 'radiation') {
        p.x += p.vx * 1.05 * depthSpeed * dt;
        p.y -= 0.022 * depthSpeed * dt;
      } else {
        p.x += (p.vx * 0.55 + Math.sin(timeSec * 0.45 + p.phase) * 0.006) * depthSpeed * dt;
        p.y += (p.vy * 0.45 - 0.005) * depthSpeed * dt;
      }

      if (p.x < -0.05) p.x += 1.10;
      if (p.x > 1.05) p.x -= 1.10;
      if (p.y < -0.05) p.y += 1.10;
      if (p.y > 1.05) p.y -= 1.10;

      const x = p.x * width - px * 30 * p.depth;
      const y = p.y * height - py * 18 * p.depth;
      const twinkle = 0.54 + 0.46 * Math.sin(timeSec * (kind === 'fireflies' ? 2.6 : 1.7) + p.phase);
      const alpha = p.alpha * twinkle;

      if (kind === 'snow') {
        // Crisp crystalline diamond flakes
        const s = p.size * (0.68 + p.depth * 0.36);
        c.fillStyle = `rgba(244, 248, 255, ${(alpha * 0.88).toFixed(3)})`;
        c.save();
        c.translate(x, y);
        c.rotate(Math.PI * 0.25 + p.phase * 0.2);
        c.fillRect(-s * 0.65, -s * 0.65, s * 1.3, s * 1.3);
        c.restore();
      } else if (kind === 'petals') {
        // Curved organic sakura/lilac petal silhouette
        c.save();
        c.translate(x, y);
        c.rotate(timeSec * 0.72 + p.phase);
        const flutter = 0.42 + 0.58 * Math.abs(Math.cos(timeSec * 1.65 + p.phase));
        c.scale(1, flutter);
        const rx = p.size * (1.6 + p.depth * 0.45);
        const ry = p.size * 0.82;
        c.fillStyle =
          p.hue > 0.45
            ? `rgba(255, 204, 236, ${(alpha * 0.82).toFixed(3)})`
            : `rgba(224, 190, 255, ${(alpha * 0.76).toFixed(3)})`;
        c.beginPath();
        c.moveTo(-rx, 0);
        c.quadraticCurveTo(0, -ry * 1.4, rx, 0);
        c.quadraticCurveTo(0, ry * 1.1, -rx, 0);
        c.closePath();
        c.fill();
        c.restore();
      } else if (kind === 'embers') {
        // Crisp velocity-aligned rising spark streaks (no fuzzy circles)
        const streakLen = p.size * (2.6 + bass * 1.8);
        const driftAngle = Math.sin(timeSec * 1.85 + p.phase) * 0.32;
        c.save();
        c.translate(x, y);
        c.rotate(driftAngle);
        c.fillStyle =
          p.hue > 0.35
            ? `rgba(255, 114, 146, ${(alpha * 0.92).toFixed(3)})`
            : `rgba(255, 206, 138, ${(alpha * 0.90).toFixed(3)})`;
        c.fillRect(-0.9, -streakLen * 0.5, 1.8, streakLen);
        c.fillStyle = `rgba(255, 248, 240, ${(alpha * 0.95).toFixed(3)})`;
        c.fillRect(-0.55, -streakLen * 0.45, 1.1, streakLen * 0.35);
        c.restore();
      } else if (kind === 'fireflies') {
        // Sharp tiny diamond glints with hairline cross
        const s = p.size * 1.15;
        c.fillStyle =
          p.hue > 0.42
            ? `rgba(255, 224, 152, ${(alpha * 0.92).toFixed(3)})`
            : `rgba(238, 208, 255, ${(alpha * 0.90).toFixed(3)})`;
        c.fillRect(x - s * 0.7, y - 0.5, s * 1.4, 1);
        c.fillRect(x - 0.5, y - s * 0.7, 1, s * 1.4);
        c.fillStyle = `rgba(255, 252, 242, ${(alpha * 0.95).toFixed(3)})`;
        c.fillRect(x - 1.1, y - 1.1, 2.2, 2.2);
      } else if (kind === 'radiation') {
        c.save();
        c.translate(x, y);
        c.rotate(Math.PI * 0.25 + timeSec * 0.35);
        const s = p.size * 1.05;
        c.strokeStyle =
          p.hue > 0.5
            ? `rgba(148, 214, 248, ${(alpha * 0.78).toFixed(3)})`
            : `rgba(232, 132, 182, ${(alpha * 0.72).toFixed(3)})`;
        c.lineWidth = 1.1;
        c.strokeRect(-s * 0.5, -s * 0.5, s, s);
        c.restore();
      } else if (kind === 'starlight') {
        // Crisp 4-point starlight cross (no circular halo smudge)
        const s = p.size * (1.25 + p.depth * 0.4);
        c.fillStyle = `rgba(248, 240, 255, ${(alpha * 0.92).toFixed(3)})`;
        c.fillRect(x - s * 0.65, y - 0.55, s * 1.3, 1.1);
        c.fillRect(x - 0.55, y - s * 0.65, 1.1, s * 1.3);
      } else {
        // Fine sunlit dust motes (sharp pinpoint specks)
        const s = Math.max(1.2, p.size * 0.62);
        c.fillStyle = `rgba(244, 232, 255, ${(alpha * 0.62).toFixed(3)})`;
        c.fillRect(x - s * 0.5, y - s * 0.5, s, s);
      }
    }
    c.restore();
  };

  // Reusable quarter/eighth-res offscreen scratch buffers for GPU-fast optical passes (zero ctx.filter, zero GC!)
  let prismSrcCanvas: HTMLCanvasElement | null = null;
  let prismSrcCtx: CanvasRenderingContext2D | null = null;
  let prismTintCanvas: HTMLCanvasElement | null = null;
  let prismTintCtx: CanvasRenderingContext2D | null = null;
  let mistSrcCanvas: HTMLCanvasElement | null = null;
  let mistSrcCtx: CanvasRenderingContext2D | null = null;
  let sharedQuarterCanvas: HTMLCanvasElement | null = null;
  let sharedQuarterCtx: CanvasRenderingContext2D | null = null;
  let filmGrainPatterns: (CanvasPattern | null)[] | null = null;
  let appliedCanvasFilter = '';

  // Pre-baked offscreen radial/vertical glow sprites (eliminates dozens of per-frame createRadialGradient / createLinearGradient calls with identical smooth bilinear pixels!)
  const hexRgbCache = new Map<string, string>();
  let vignetteSpriteCanvas: HTMLCanvasElement | null = null;
  let centerScrimSpriteCanvas: HTMLCanvasElement | null = null;
  let lensFalloffSpriteCanvas: HTMLCanvasElement | null = null;
  const bokehSpriteCache = new Map<string, HTMLCanvasElement>();

  const getRadialOverlaySprite = (kind: 'vignette' | 'scrim' | 'falloff'): HTMLCanvasElement | null => {
    if (kind === 'vignette' && vignetteSpriteCanvas) return vignetteSpriteCanvas;
    if (kind === 'scrim' && centerScrimSpriteCanvas) return centerScrimSpriteCanvas;
    if (kind === 'falloff' && lensFalloffSpriteCanvas) return lensFalloffSpriteCanvas;
    const size = 256;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d');
    if (!octx) return null;
    const cx0 = size * 0.5;
    if (kind === 'vignette') {
      const cy0 = size * 0.48;
      const r = Math.hypot(size, size) * 0.62;
      const g = octx.createRadialGradient(cx0, cy0, r * 0.24, cx0, cy0, r);
      g.addColorStop(0, 'rgba(9, 6, 17, 0)');
      g.addColorStop(1, 'rgba(9, 6, 17, 1)');
      octx.fillStyle = g;
      octx.fillRect(0, 0, size, size);
      vignetteSpriteCanvas = off;
    } else if (kind === 'scrim') {
      const cy0 = size * 0.48;
      const r = size * 0.52;
      const g = octx.createRadialGradient(cx0, cy0, r * 0.08, cx0, cy0, r);
      g.addColorStop(0, 'rgba(11, 8, 20, 0.34)');
      g.addColorStop(0.62, 'rgba(11, 8, 20, 0.18)');
      g.addColorStop(1, 'rgba(11, 8, 20, 0)');
      octx.fillStyle = g;
      octx.fillRect(0, 0, size, size);
      centerScrimSpriteCanvas = off;
    } else {
      const cy0 = size * 0.49;
      const r = Math.hypot(size, size) * 0.58;
      const g = octx.createRadialGradient(cx0, cy0, r * 0.42, cx0, cy0, r);
      g.addColorStop(0, 'rgba(6, 5, 10, 0)');
      g.addColorStop(0.72, 'rgba(6, 5, 10, 0.24)');
      g.addColorStop(1, 'rgba(6, 5, 10, 0.72)');
      octx.fillStyle = g;
      octx.fillRect(0, 0, size, size);
      lensFalloffSpriteCanvas = off;
    }
    return off;
  };

  const getBokehOrbSprite = (colorHex: string): HTMLCanvasElement | null => {
    const cached = bokehSpriteCache.get(colorHex);
    if (cached) return cached;
    const size = 96;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d');
    if (!octx) return null;
    const r = size * 0.5;
    const g = octx.createRadialGradient(r, r, r * 0.08, r, r, r);
    g.addColorStop(0, hexToRgba(colorHex, 0.24));
    g.addColorStop(0.68, hexToRgba(colorHex, 0.12));
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    octx.fillStyle = g;
    octx.beginPath();
    octx.arc(r, r, r, 0, Math.PI * 2);
    octx.fill();
    if (bokehSpriteCache.size >= 12) {
      const firstKey = bokehSpriteCache.keys().next().value;
      if (firstKey !== undefined) bokehSpriteCache.delete(firstKey);
    }
    bokehSpriteCache.set(colorHex, off);
    return off;
  };

  const captureSharedQuarterFrame = (): HTMLCanvasElement | null => {
    const physW = canvas.width;
    const physH = canvas.height;
    if (physW < 32 || physH < 32) return null;
    const sw = Math.max(48, Math.round(physW * 0.25));
    const sh = Math.max(28, Math.round(physH * 0.25));
    if (!sharedQuarterCanvas) {
      sharedQuarterCanvas = document.createElement('canvas');
      sharedQuarterCtx = sharedQuarterCanvas.getContext('2d', { alpha: false });
    }
    if (!sharedQuarterCanvas || !sharedQuarterCtx) return null;
    if (sharedQuarterCanvas.width !== sw || sharedQuarterCanvas.height !== sh) {
      sharedQuarterCanvas.width = sw;
      sharedQuarterCanvas.height = sh;
    }
    sharedQuarterCtx.setTransform(1, 0, 0, 1, 0, 0);
    sharedQuarterCtx.globalCompositeOperation = 'copy';
    sharedQuarterCtx.imageSmoothingEnabled = true;
    sharedQuarterCtx.imageSmoothingQuality = 'medium';
    sharedQuarterCtx.drawImage(canvas, 0, 0, physW, physH, 0, 0, sw, sh);
    return sharedQuarterCanvas;
  };

  /**
   * Generates 4 fine monochrome Gaussian silver-halide 35mm film grain tiles once.
   * Stepped at 24fps in render with prime-offset translation for authentic organic motion.
   */
  const getFilmGrainPattern = (c: CanvasRenderingContext2D, frame24: number): CanvasPattern | null => {
    if (!filmGrainPatterns) {
      filmGrainPatterns = [];
      for (let t = 0; t < 4; t++) {
        const tile = document.createElement('canvas');
        tile.width = 128;
        tile.height = 128;
        const tctx = tile.getContext('2d');
        if (!tctx) {
          filmGrainPatterns.push(null);
          continue;
        }
        const imgData = tctx.createImageData(128, 128);
        const data = imgData.data;
        let seed = (t + 1) * 9301 + 49297;
        const nextRand = () => {
          seed = (seed * 16807) % 2147483647;
          return (seed - 1) / 2147483646;
        };
        for (let i = 0; i < data.length; i += 4) {
          // Triangular-Gaussian neutral silver-halide luminance (strictly monochrome, zero RGB blotches)
          const g = (nextRand() + nextRand() + nextRand()) / 3;
          const v = Math.round(clamp(128 + (g - 0.5) * 196, 18, 240));
          data[i] = v;
          data[i + 1] = v;
          data[i + 2] = v;
          data[i + 3] = 255;
        }
        tctx.putImageData(imgData, 0, 0);
        filmGrainPatterns.push(c.createPattern(tile, 'repeat'));
      }
    }
    return filmGrainPatterns[Math.abs(frame24) % filmGrainPatterns.length] ?? null;
  };

  /**
   * True Luminance-Extracted Black Pro-Mist 1/4 & 35mm Highlight Halation pass.
   * Downsamples the rendered scene to 1/8 resolution, squares luminance via self-multiply
   * so only genuine highlights survive, tints gently with film halation color, and blends back via screen.
   */
  const applyProMistHalationPass = (
    c: CanvasRenderingContext2D,
    proMistAlpha: number,
    proMistColor: string,
    preDownsampledCanvas?: HTMLCanvasElement | null,
  ) => {
    if (proMistAlpha < 0.025) return;
    const physW = canvas.width;
    const physH = canvas.height;
    if (physW < 16 || physH < 16) return;

    const sw = Math.max(12, Math.round(physW * 0.125));
    const sh = Math.max(8, Math.round(physH * 0.125));
    if (!mistSrcCanvas) {
      mistSrcCanvas = document.createElement('canvas');
      mistSrcCtx = mistSrcCanvas.getContext('2d', { alpha: false });
    }
    if (!mistSrcCanvas || !mistSrcCtx) return;
    if (mistSrcCanvas.width !== sw || mistSrcCanvas.height !== sh) {
      mistSrcCanvas.width = sw;
      mistSrcCanvas.height = sh;
    }

    // 1. Soft downsample of current frame (reuses shared quarter-res snapshot when available to eliminate full-Retina readback!)
    const sampleSrc =
      preDownsampledCanvas && preDownsampledCanvas.width >= sw && preDownsampledCanvas.height >= sh
        ? preDownsampledCanvas
        : canvas;
    mistSrcCtx.setTransform(1, 0, 0, 1, 0, 0);
    mistSrcCtx.globalCompositeOperation = 'copy';
    mistSrcCtx.imageSmoothingEnabled = true;
    mistSrcCtx.imageSmoothingQuality = 'medium';
    mistSrcCtx.drawImage(sampleSrc, 0, 0, sampleSrc.width, sampleSrc.height, 0, 0, sw, sh);

    // 2. Highlight extraction (self-multiply squares luminance: darks drop near 0, highlights stay bright)
    mistSrcCtx.globalCompositeOperation = 'multiply';
    mistSrcCtx.drawImage(mistSrcCanvas, 0, 0);

    // 3. Tint highlights gently with film-stock halation emulsion color (warm amber/ivory/rose)
    mistSrcCtx.fillStyle = proMistColor;
    mistSrcCtx.fillRect(0, 0, sw, sh);

    // 4. Composite smooth bilinear halation halo back over the scene
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'medium';
    c.globalCompositeOperation = 'screen';
    c.globalAlpha = clamp(proMistAlpha, 0, 0.52);
    c.drawImage(mistSrcCanvas, 0, 0, sw, sh, 0, 0, physW, physH);
    c.restore();
  };

  /**
   * Cinema Film Finish: Split-Tone Shadow/Highlight Grading, Matte Film Black Lift,
   * Color Temperature Shift, Optical Lens Peripheral Falloff, and 24fps 35mm Silver-Halide Grain.
   */
  const applySplitToneAndFilmFinishPass = (
    c: CanvasRenderingContext2D,
    sf: StoryCinemaFilterState,
    timeSec: number,
  ) => {
    // 1. Matte Film Black-Point Lift & Split Shadow Tint (lifts pure digital #000 into film shadow density)
    if (sf.blackLiftAlpha > 0.015 || sf.splitShadowAlpha > 0.015) {
      c.save();
      c.globalCompositeOperation = 'lighten';
      if (sf.blackLiftAlpha > 0.015) {
        c.fillStyle = hexToRgba(sf.blackLiftColor, clamp(sf.blackLiftAlpha * 0.72, 0, 0.24));
        c.fillRect(0, 0, width, height);
      }
      if (sf.splitShadowAlpha > 0.015) {
        c.fillStyle = hexToRgba(sf.splitShadowColor, clamp(sf.splitShadowAlpha * 0.65, 0, 0.20));
        c.fillRect(0, 0, width, height);
      }
      c.restore();
    }

    // 2. Split Highlight Grading & User Color Temperature (Warm Tungsten <-> Cool Moonlight)
    if (sf.splitHighlightAlpha > 0.015 || Math.abs(sf.warmthShift) > 0.03) {
      c.save();
      c.globalCompositeOperation = 'soft-light';
      if (sf.splitHighlightAlpha > 0.015) {
        c.fillStyle = hexToRgba(sf.splitHighlightColor, clamp(sf.splitHighlightAlpha * 0.62, 0, 0.18));
        c.fillRect(0, 0, width, height);
      }
      if (Math.abs(sf.warmthShift) > 0.03) {
        const tempHex = sf.warmthShift > 0 ? '#ffc480' : '#7cb4ff';
        const tempAlpha = clamp(Math.abs(sf.warmthShift) * 0.24, 0, 0.24);
        c.fillStyle = hexToRgba(tempHex, tempAlpha);
        c.fillRect(0, 0, width, height);
      }
      c.restore();
    }

    // 3. Natural cos^4 Optical Lens Peripheral Falloff (pre-baked radial texture sprite = zero per-frame gradient allocation!)
    if (sf.lensFalloffAlpha > 0.02) {
      const falloffSprite = getRadialOverlaySprite('falloff');
      if (falloffSprite) {
        c.save();
        c.globalAlpha = clamp(sf.lensFalloffAlpha, 0, 1);
        c.drawImage(falloffSprite, 0, 0, width, height);
        c.restore();
      }
    }

    // 4. Organic 24fps 35mm Monochrome Silver-Halide Film Grain (skipped on curved 3D TV feed to prevent overlay blend stall & moiré)
    if (renderMode !== 'headless' && sf.filmGrainAlpha > 0.008) {
      const frame24 = Math.floor(timeSec * 24);
      const pat = getFilmGrainPattern(c, frame24);
      if (pat) {
        const ox = (frame24 * 37) % 128;
        const oy = (frame24 * 73) % 128;
        c.save();
        c.globalCompositeOperation = 'overlay';
        c.globalAlpha = clamp(sf.filmGrainAlpha, 0, 0.16);
        c.translate(-ox, -oy);
        c.fillStyle = pat;
        c.fillRect(ox, oy, width + 128, height + 128);
        c.restore();
      }
    }
  };

  const hexToRgba = (hex: string, alpha: number): string => {
    const a = clamp(alpha, 0, 1).toFixed(3);
    let rgb = hexRgbCache.get(hex);
    if (rgb === undefined) {
      const clean = hex.charCodeAt(0) === 35 ? hex.slice(1) : hex;
      if (clean.length === 6) {
        const r = parseInt(clean.slice(0, 2), 16);
        const g = parseInt(clean.slice(2, 4), 16);
        const b = parseInt(clean.slice(4, 6), 16);
        rgb = Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b) ? `${r}, ${g}, ${b}` : '';
      } else {
        rgb = '';
      }
      if (hexRgbCache.size < 64) {
        hexRgbCache.set(hex, rgb);
      }
    }
    return rgb ? `rgba(${rgb}, ${a})` : hex;
  };

  const drawStoryCinemaOpticalSuite = (
    c: CanvasRenderingContext2D,
    sf: StoryCinemaFilterState,
    timeSec: number,
    bass: number,
    px: number,
    py: number,
    reactive?: AudioReactiveOpticsState,
  ) => {
    // 1. Volumetric Lunar / Dawn Diagonal God-Rays (soft cinema shafts, zero glare blowout)
    if (sf.godRayAlpha > 0.03) {
      c.save();
      c.globalCompositeOperation = 'screen';
      const rayCount = 3;
      for (let i = 0; i < rayCount; i++) {
        const drift = Math.sin(timeSec * (0.24 + i * 0.08) + i * 2.1) * width * 0.07 - px * width * 0.06;
        const rx = width * (0.18 + i * 0.31) + drift;
        const rayW = width * (0.14 + (i % 2) * 0.07);
        const grad = c.createLinearGradient(rx, 0, rx + width * 0.16, height * 0.92);
        grad.addColorStop(0, hexToRgba(sf.godRayColor, sf.godRayAlpha * (0.42 + bass * 0.14)));
        grad.addColorStop(0.58, hexToRgba(sf.godRayColor, sf.godRayAlpha * 0.14));
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        c.fillStyle = grad;
        c.beginPath();
        c.moveTo(rx - rayW * 0.35, 0);
        c.lineTo(rx + rayW * 0.65, 0);
        c.lineTo(rx + rayW * 1.15 + width * 0.14, height);
        c.lineTo(rx - rayW * 0.1 + width * 0.08, height);
        c.closePath();
        c.fill();
      }
      c.restore();
    }

    // 2. Anamorphic Film Light-Leak & Soft Lens Halation Bloom
    if (sf.lightLeakAlpha > 0.03 || sf.halationAlpha > 0.03) {
      c.save();
      c.globalCompositeOperation = 'screen';
      const lx = width * clamp(0.80 - px * 0.16 + Math.sin(timeSec * 0.32) * 0.06, 0.12, 0.92);
      const ly = height * clamp(0.18 - py * 0.12 + Math.cos(timeSec * 0.27) * 0.06, 0.08, 0.86);
      const leakR = Math.max(width, height) * 0.54;
      const lg = c.createRadialGradient(lx, ly, 0, lx, ly, leakR);
      lg.addColorStop(0, hexToRgba(sf.lightLeakColorA, sf.lightLeakAlpha * 0.44));
      lg.addColorStop(0.45, hexToRgba(sf.lightLeakColorB, sf.lightLeakAlpha * 0.20));
      lg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      c.fillStyle = lg;
      c.fillRect(0, 0, width, height);

      if (sf.halationAlpha > 0.04) {
        const hx = width * (0.22 + px * 0.10);
        const hy = height * (0.76 + py * 0.08);
        const halR = Math.max(width, height) * 0.44;
        const hg = c.createRadialGradient(hx, hy, 0, hx, hy, halR);
        hg.addColorStop(0, hexToRgba(sf.halationColor, sf.halationAlpha * 0.26));
        hg.addColorStop(0.55, hexToRgba(sf.halationColor, sf.halationAlpha * 0.09));
        hg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        c.fillStyle = hg;
        c.fillRect(0, 0, width, height);
      }
      c.restore();
    }

    // 3. Peripheral Color-Graded Rim Pressure (moonlight frost / crimson trauma edge)
    if (sf.rimTintAlpha > 0.04) {
      c.save();
      const rimR = Math.hypot(width, height) * 0.60;
      const rg = c.createRadialGradient(width * 0.5, height * 0.48, rimR * 0.44, width * 0.5, height * 0.48, rimR);
      rg.addColorStop(0, 'rgba(0, 0, 0, 0)');
      rg.addColorStop(1, hexToRgba(sf.rimTintColor, sf.rimTintAlpha * 0.46));
      c.fillStyle = rg;
      c.fillRect(0, 0, width, height);
      c.restore();
    }

    // 4. Barrel-Curved CRT Raster & Organic 35mm Emulsion Flecks (zero flat scanline bars or full-height straight lines)
    const totalCrtAlpha = clamp(sf.scanlineAlpha + (reactive?.crtAlphaAdd ?? 0), 0, 0.24);
    if (totalCrtAlpha > 0.03) {
      renderCurvedCrtOverlay(c, width, height, totalCrtAlpha, {
        barrelK: reactive?.crtBarrelK ?? 0.14,
        linePitchPx: 4,
        phosphorStrength: 0.72,
      });
    }

    if (sf.filmScratchAlpha > 0.04) {
      renderOrganicFilmEmulsionArtifacts(c, width, height, timeSec, sf.filmScratchAlpha, sf.halationColor);
    }

    // 5. Elliptical Anamorphic Cinema Lens Flare (smooth 2D Gaussian optical falloff, zero hard fillRect bars)
    const totalFlareAlpha = clamp(sf.anamorphicFlareAlpha + (reactive?.anamorphicAdd ?? 0), 0, 0.85);
    if (totalFlareAlpha > 0.03) {
      c.save();
      c.globalCompositeOperation = 'screen';
      const fy = height * clamp(0.24 + Math.sin(timeSec * 0.23) * 0.06 - py * 0.05, 0.14, 0.42);
      const fx = width * clamp(0.54 - px * 0.14 + Math.cos(timeSec * 0.19) * 0.09, 0.2, 0.8);
      const halfSpan = width * (0.34 + bass * 0.14 + (reactive?.anamorphicAdd ?? 0) * 0.22);
      const vertRatio = clamp((height * 0.022) / Math.max(1, halfSpan), 0.028, 0.095);
      c.translate(fx, fy);
      c.scale(1, vertRatio);
      const sg = c.createRadialGradient(0, 0, 0, 0, 0, halfSpan);
      sg.addColorStop(0, hexToRgba('#ffffff', totalFlareAlpha * (0.26 + bass * 0.12)));
      sg.addColorStop(0.22, hexToRgba(sf.anamorphicFlareColor, totalFlareAlpha * (0.36 + bass * 0.14)));
      sg.addColorStop(0.58, hexToRgba(sf.anamorphicFlareColor, totalFlareAlpha * 0.11));
      sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      c.fillStyle = sg;
      c.beginPath();
      c.arc(0, 0, halfSpan, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    // 6. Soft Drifting Optical Bokeh Orbs (pre-baked orb sprite blitted with globalAlpha = zero per-frame radial gradients!)
    if (sf.bokehAlpha > 0.03) {
      const orbSprite = getBokehOrbSprite(sf.bokehColor);
      if (orbSprite) {
        c.save();
        c.globalCompositeOperation = 'screen';
        const orbCount = 7;
        const minDim = Math.min(width, height);
        for (let i = 0; i < orbCount; i++) {
          const bxFrac = (0.08 + i * 0.145 + Math.sin(timeSec * (0.14 + i * 0.03) + i * 1.9) * 0.045) % 1;
          const byFrac = 0.14 + ((i * 29) % 72) / 100 + Math.cos(timeSec * (0.16 + i * 0.025) + i * 2.4) * 0.035;
          const bx = bxFrac * width - px * width * 0.04;
          const by = byFrac * height - py * height * 0.03;
          const r = minDim * (0.028 + (i % 3) * 0.015) * (1 + bass * 0.08);
          const pulse = 0.65 + 0.35 * Math.sin(timeSec * (0.7 + i * 0.19) + i * 1.3);
          c.globalAlpha = clamp(sf.bokehAlpha * pulse, 0, 1);
          c.drawImage(orbSprite, bx - r, by - r, r * 2, r * 2);
        }
        c.restore();
      }
    }

    // 7. True VHS tracking warp runs as a post-frame pixel-buffer shear pass (applyTrueVhsTrackingWarp)
    //    instead of painting a flat floating gradient rectangle over the artwork.

    // 8. Delicate 35mm Optical Gate Corner Registration Hairlines
    if (sf.gateFrameAlpha > 0.03) {
      c.save();
      const inset = Math.max(16, Math.round(Math.min(width, height) * 0.032));
      const arm = Math.max(12, Math.round(Math.min(width, height) * 0.024));
      c.strokeStyle = hexToRgba(sf.halationColor, sf.gateFrameAlpha * 0.42);
      c.lineWidth = 1;
      c.beginPath();
      // Top-left
      c.moveTo(inset, inset + arm);
      c.lineTo(inset, inset);
      c.lineTo(inset + arm, inset);
      // Top-right
      c.moveTo(width - inset - arm, inset);
      c.lineTo(width - inset, inset);
      c.lineTo(width - inset, inset + arm);
      // Bottom-left
      c.moveTo(inset, height - inset - arm);
      c.lineTo(inset, height - inset);
      c.lineTo(inset + arm, height - inset);
      // Bottom-right
      c.moveTo(width - inset - arm, height - inset);
      c.lineTo(width - inset, height - inset);
      c.lineTo(width - inset, height - inset - arm);
      c.stroke();
      c.restore();
    }
  };

  /**
   * Ep.Custom 2 ("Ethereal Winter") 2.5D cosmic Supernova composite:
   * renders a radiant distant Supernova starburst (ionization corona, relativistic bipolar jets,
   * anamorphic cinema flare, expanding shockwave ring) and a gliding orbital starship in deep space.
   */
  const drawOrbitalExplosion25DOverlay = (
    c: CanvasRenderingContext2D,
    songTimeSec: number,
    timeSec: number,
    bass: number,
    kick: number,
    playing: boolean,
    px: number,
    py: number,
  ) => {
    const orb = computeOrbitalExplosionState({
      songTimeSec,
      timeSec,
      bass,
      kickImpulse: kick,
      playing,
    });

    const minDim = Math.min(width, height);
    const isGroundCut = orb.cutId === 8;
    const freeze = orb.memoryFreezeFactor;
    const slowedTime = timeSec * (1 - freeze * 0.94);

    if (isGroundCut) {
      // Cut 8 (2.5D fallback): Ground-level snowy valley looking UP at the blazing falling starship (slows in Wave 1 memories!)
      const fallT =
        songTimeSec <= 162.5
          ? 0.58 * clamp((songTimeSec - 148.0) / 14.5, 0, 1)
          : clamp(0.58 + clamp((songTimeSec - 162.5) / 19.0, 0, 1) * 0.42, 0, 1);
      const sx = width * (0.16 + fallT * 0.70 - px * 0.04);
      const sy = height * (0.14 + fallT * 0.44 - py * 0.03);
      c.save();
      c.globalCompositeOperation = 'screen';
      const streakGrad = c.createLinearGradient(sx, sy, sx - minDim * 0.52, sy - minDim * 0.30);
      streakGrad.addColorStop(0, 'rgba(255, 250, 236, 0.95)');
      streakGrad.addColorStop(0.28, 'rgba(255, 148, 56, 0.72)');
      streakGrad.addColorStop(0.65, 'rgba(232, 68, 28, 0.28)');
      streakGrad.addColorStop(1, 'rgba(232, 68, 28, 0)');
      c.strokeStyle = streakGrad;
      c.lineWidth = Math.max(4, minDim * 0.016);
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx - minDim * 0.52, sy - minDim * 0.30);
      c.stroke();

      const fireball = c.createRadialGradient(sx, sy, 0, sx, sy, minDim * 0.09);
      fireball.addColorStop(0, 'rgba(255, 255, 245, 0.95)');
      fireball.addColorStop(0.35, 'rgba(255, 168, 72, 0.65)');
      fireball.addColorStop(1, 'rgba(255, 72, 24, 0)');
      c.fillStyle = fireball;
      c.beginPath();
      c.arc(sx, sy, minDim * 0.09, 0, Math.PI * 2);
      c.fill();
      c.restore();
      return;
    }

    // Supernova sits on the LEFT behind the ship so the starship blasts AWAY to the RIGHT
    const snX = width * (0.18 - px * 0.045);
    const snY = height * (0.42 - py * 0.035);

    // 1. Violent Supernova Remnant Nebula & Relativistic Bipolar Jets
    if (orb.explosionIntensity > 0.08) {
      c.save();
      c.globalCompositeOperation = 'screen';
      const pulse = 1 + Math.sin(slowedTime * 8.5) * 0.08 * (1 - freeze * 0.8);
      const glowR = minDim * (0.34 + orb.explosionIntensity * 0.32) * pulse;
      const a = clamp(orb.explosionIntensity * 0.42, 0.08, 0.46);

      const neb = c.createRadialGradient(snX, snY, 0, snX, snY, glowR);
      neb.addColorStop(0, `rgba(255, 252, 246, ${(a * 1.15).toFixed(3)})`);
      neb.addColorStop(0.18, `rgba(136, 228, 255, ${(a * 0.88).toFixed(3)})`);
      neb.addColorStop(0.42, `rgba(255, 158, 78, ${(a * (0.48 + orb.emberBlend * 0.48)).toFixed(3)})`);
      neb.addColorStop(0.72, `rgba(192, 68, 178, ${(a * 0.34).toFixed(3)})`);
      neb.addColorStop(1, 'rgba(0, 0, 0, 0)');
      c.fillStyle = neb;
      c.beginPath();
      c.arc(snX, snY, glowR, 0, Math.PI * 2);
      c.fill();

      c.save();
      c.translate(snX, snY);
      c.rotate(0.42);
      const jetLen = minDim * (0.30 + orb.explosionIntensity * 0.28);
      const jetGrad = c.createLinearGradient(0, -jetLen, 0, jetLen);
      jetGrad.addColorStop(0, 'rgba(92, 198, 255, 0)');
      jetGrad.addColorStop(0.42, `rgba(136, 228, 255, ${(a * 0.65).toFixed(3)})`);
      jetGrad.addColorStop(0.50, `rgba(255, 255, 255, ${(a * 0.96).toFixed(3)})`);
      jetGrad.addColorStop(0.58, `rgba(255, 148, 86, ${(a * 0.62).toFixed(3)})`);
      jetGrad.addColorStop(1, 'rgba(92, 198, 255, 0)');
      c.fillStyle = jetGrad;
      c.beginPath();
      c.ellipse(0, 0, minDim * 0.018, jetLen, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();

      const flareW = width * (0.28 + orb.explosionIntensity * 0.28);
      const flareGrad = c.createLinearGradient(snX - flareW, snY, snX + flareW, snY);
      flareGrad.addColorStop(0, 'rgba(118, 212, 255, 0)');
      flareGrad.addColorStop(0.44, `rgba(156, 228, 255, ${(a * 0.58).toFixed(3)})`);
      flareGrad.addColorStop(0.5, `rgba(255, 252, 244, ${(a * 0.98).toFixed(3)})`);
      flareGrad.addColorStop(0.56, `rgba(156, 228, 255, ${(a * 0.58).toFixed(3)})`);
      flareGrad.addColorStop(1, 'rgba(118, 212, 255, 0)');
      c.fillStyle = flareGrad;
      c.beginPath();
      c.ellipse(snX, snY, flareW, Math.max(1.5, minDim * 0.009), 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    // 2. Rapid Ionization Shockwave Ring blasting outward from the Supernova
    if (orb.shockwaveOpacity > 0.025) {
      c.save();
      c.globalCompositeOperation = 'screen';
      const swRx = minDim * (0.10 + orb.shockwaveProgress * 0.85);
      const swRy = swRx * 0.56;
      c.translate(snX, snY);
      c.rotate(0.22);
      c.strokeStyle = `rgba(255, 226, 178, ${(orb.shockwaveOpacity * 0.52).toFixed(3)})`;
      c.lineWidth = Math.max(1.5, minDim * (0.0085 * (1 - orb.shockwaveProgress * 0.45)));
      c.beginPath();
      c.ellipse(0, 0, swRx, swRy, 0, 0, Math.PI * 2);
      c.stroke();

      c.strokeStyle = `rgba(112, 224, 255, ${(orb.shockwaveOpacity * 0.34).toFixed(3)})`;
      c.lineWidth = Math.max(1, minDim * 0.0038);
      c.beginPath();
      c.ellipse(0, 0, swRx * 1.06, swRy * 1.06, 0, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }

    // 3. Subtle 2D cinematic hyperspeed stardust slipstream streaks -> contract to suspended motes in memory freeze!
    const speedFactor = (0.65 + orb.explosionIntensity * 1.15) * orb.worldTimeScale;
    c.save();
    c.globalCompositeOperation = 'screen';
    c.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const laneSpeed = (0.48 + (i % 5) * 0.22) * (0.65 + orb.explosionIntensity * 1.15);
      const pPhase = (slowedTime * laneSpeed + i * 0.197) % 1.0;
      const xHead = width * (1.12 - pPhase * 1.30);
      const yPos = height * (0.10 + ((i * 43 + 11) % 80) * 0.01);
      const len = Math.max(2.5, minDim * (0.045 + (i % 4) * 0.028) * speedFactor);
      const alpha = (0.14 + (i % 3) * 0.08) * Math.sin(pPhase * Math.PI);
      const streakGrad = c.createLinearGradient(xHead, yPos, xHead + len, yPos);
      streakGrad.addColorStop(0, `rgba(218, 242, 255, ${alpha.toFixed(3)})`);
      streakGrad.addColorStop(0.55, `rgba(128, 206, 255, ${(alpha * 0.45).toFixed(3)})`);
      streakGrad.addColorStop(1, 'rgba(90, 160, 255, 0)');
      c.strokeStyle = streakGrad;
      c.lineWidth = i % 3 === 0 ? 1.5 : 0.9;
      c.beginPath();
      c.moveTo(xHead, yPos);
      c.lineTo(xHead + len, yPos);
      c.stroke();
    }
    c.restore();

    // 4. Escaping ASTRA-0 starship blasting AWAY from the Supernova (freezes poise cleanly during memories!)
    c.save();
    const shipProgress = clamp(songTimeSec / 148.0, 0, 1);
    const orbitArc = Math.sin(slowedTime * 0.28) * 0.04 * (1 - freeze * 0.82);
    const shipX = width * (0.58 + shipProgress * 0.16 + orbitArc - px * 0.065);
    const shipY =
      height * (0.44 - shipProgress * 0.06 + Math.cos(slowedTime * 0.24) * 0.024 * (1 - freeze * 0.82) - py * 0.045) +
      orb.shipFloatY * 14;
    const shipScale = clamp(minDim / 600, 0.62, 1.38);

    c.translate(shipX, shipY);
    c.rotate(-0.08 + orb.shipPitchRad * 0.65 + orb.shipRollRad * 0.25);
    c.scale(shipScale, shipScale);

    // Intense twin afterburner contrails blasting backward toward the Supernova (-X)
    c.save();
    c.globalCompositeOperation = 'screen';
    const trailLen = 118 + orb.thrusterGlow * 76;
    const trailGrad = c.createLinearGradient(-22, 0, -22 - trailLen, 0);
    trailGrad.addColorStop(0, `rgba(224, 248, 255, ${(0.82 * orb.thrusterGlow).toFixed(3)})`);
    trailGrad.addColorStop(0.32, `rgba(88, 206, 255, ${(0.46 * orb.thrusterGlow).toFixed(3)})`);
    trailGrad.addColorStop(1, 'rgba(54, 132, 255, 0)');
    c.fillStyle = trailGrad;
    c.beginPath();
    c.moveTo(-22, -5.5);
    c.lineTo(-22 - trailLen, -1.5);
    c.lineTo(-22 - trailLen, 1.5);
    c.lineTo(-22, 5.5);
    c.closePath();
    c.fill();
    c.restore();

    // Sleek cranked-arrow interceptor silhouette pointing RIGHT (away from Supernova on LEFT)
    c.fillStyle = 'rgba(20, 28, 44, 0.92)';
    c.beginPath();
    c.moveTo(48, 0);
    c.lineTo(14, -6);
    c.lineTo(-14, -10);
    c.lineTo(-28, -22);
    c.lineTo(-24, -5);
    c.lineTo(-26, 5);
    c.lineTo(-28, 22);
    c.lineTo(-14, 10);
    c.lineTo(14, 6);
    c.closePath();
    c.fill();

    // Supernova rim highlight catching the blinding blast on the aft/ventral edges
    c.strokeStyle = `rgba(255, 206, 152, ${(0.36 + orb.explosionIntensity * 0.56).toFixed(3)})`;
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(-28, -22);
    c.lineTo(-24, -5);
    c.lineTo(-26, 5);
    c.lineTo(-28, 22);
    c.stroke();

    // Cyan cockpit & twin nozzle glow
    c.fillStyle = `rgba(182, 242, 255, ${(0.62 + orb.thrusterGlow * 0.34).toFixed(3)})`;
    c.beginPath();
    c.ellipse(18, -1.2, 7.5, 1.9, 0, 0, Math.PI * 2);
    c.fill();

    c.globalCompositeOperation = 'screen';
    const nozzleGlow = c.createRadialGradient(-26, 0, 0, -26, 0, 18);
    nozzleGlow.addColorStop(0, `rgba(232, 250, 255, ${(0.90 * orb.thrusterGlow).toFixed(3)})`);
    nozzleGlow.addColorStop(0.5, `rgba(98, 204, 255, ${(0.42 * orb.thrusterGlow).toFixed(3)})`);
    nozzleGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = nozzleGlow;
    c.beginPath();
    c.arc(-26, 0, 18, 0, Math.PI * 2);
    c.fill();

    c.restore();
  };

  const applyOpticalRgbPrismPass = (
    c: CanvasRenderingContext2D,
    splitPx: number,
    overdriveLevel: number,
    seed: number,
  ) => {
    if (splitPx < 1.5) return;
    const physW = canvas.width;
    const physH = canvas.height;
    if (physW < 8 || physH < 8) return;

    // 1/4 resolution (~360x225) = 16x fewer pixels & zero synchronous ctx.filter stalls!
    const sw = Math.max(2, Math.round(physW * 0.25));
    const sh = Math.max(2, Math.round(physH * 0.25));
    if (!prismSrcCanvas) {
      prismSrcCanvas = document.createElement('canvas');
      prismSrcCtx = prismSrcCanvas.getContext('2d', { alpha: false });
      prismTintCanvas = document.createElement('canvas');
      prismTintCtx = prismTintCanvas.getContext('2d', { alpha: false });
    }
    if (!prismSrcCanvas || !prismSrcCtx || !prismTintCanvas || !prismTintCtx) return;
    if (prismSrcCanvas.width !== sw || prismSrcCanvas.height !== sh) {
      prismSrcCanvas.width = sw;
      prismSrcCanvas.height = sh;
      prismTintCanvas.width = sw;
      prismTintCanvas.height = sh;
    }

    // 1. Single fast downsample of the rendered boss frame
    prismSrcCtx.setTransform(1, 0, 0, 1, 0, 0);
    prismSrcCtx.imageSmoothingEnabled = true;
    prismSrcCtx.imageSmoothingQuality = 'low';
    prismSrcCtx.drawImage(canvas, 0, 0, physW, physH, 0, 0, sw, sh);

    const dx = Math.round(splitPx * dpr);
    const channelAlpha = clamp(0.10 + overdriveLevel * 0.11, 0.09, 0.22);

    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'low';
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = channelAlpha;

    // 2. Leftward pure Crimson-Magenta optical prism channel (fast multiply tint, zero ctx.filter!)
    prismTintCtx.setTransform(1, 0, 0, 1, 0, 0);
    prismTintCtx.globalCompositeOperation = 'copy';
    prismTintCtx.drawImage(prismSrcCanvas, 0, 0);
    prismTintCtx.globalCompositeOperation = 'multiply';
    prismTintCtx.fillStyle = '#ff004c';
    prismTintCtx.fillRect(0, 0, sw, sh);
    c.drawImage(prismTintCanvas, 0, 0, sw, sh, -dx, 0, physW, physH);

    // 3. Rightward pure Electric-Cyan optical prism channel
    prismTintCtx.globalCompositeOperation = 'copy';
    prismTintCtx.drawImage(prismSrcCanvas, 0, 0);
    prismTintCtx.globalCompositeOperation = 'multiply';
    prismTintCtx.fillStyle = '#00f2ff';
    prismTintCtx.fillRect(0, 0, sw, sh);
    c.drawImage(prismTintCanvas, 0, 0, sw, sh, dx, 0, physW, physH);

    c.restore();

    // 4. Real pixel-buffer horizontal glitch displacement slices sampled from live frame (zero painted neon bars!)
    if (splitPx >= 2.2) {
      applyTrueGlitchPixelSlices({
        ctx: c,
        srcCanvas: prismSrcCanvas,
        tintCanvas: prismTintCanvas,
        tintCtx: prismTintCtx,
        physW,
        physH,
        splitPx,
        overdriveLevel,
        seed,
        dpr,
      });
    }
  };

  const update = (input: StoryDioramaFrameInput) => {
    if (disposed || !enabled || !ctx) return;

    const dt = clamp(input.dt || 0.016, 0.001, 0.08);
    if (activeTrackId !== input.trackId) {
      activeTrackId = input.trackId;
      prevStorySongTime = -1;
      resetSmoothReactiveCameraRig(reactiveCameraRig);
      resetOpticalEchoBuffer();
    }

    const resolved = resolveStoryDioramaBeat(input.trackId, input.songTimeSec);
    const { beat, nextBeat, panT, zoom, progress } = resolved;

    if (activeBeatId !== beat.id) {
      if (activeBeatId !== '') {
        const allTrackBeats = getStoryBeatsForTrack(input.trackId);
        const foundPrev =
          allTrackBeats.find((b) => b.id === activeBeatId) ??
          getStoryBeatsForTrack(input.trackId === 'huntress' ? 'carousel' : 'huntress').find(
            (b) => b.id === activeBeatId,
          ) ??
          null;
        prevBeat = foundPrev;
        fadeAlpha = 0;
      } else {
        fadeAlpha = 1;
      }
      activeBeatId = beat.id;
      nextBeatPreloadedFor = '';
      currentMeta = {
        locationLabel: beat.locationLabel,
        chapterTag: beat.chapterTag,
        beatId: beat.id,
      };
      preloadBeat(beat, 'high');
    }

    if (nextBeat && progress >= 0.52 && nextBeatPreloadedFor !== beat.id) {
      nextBeatPreloadedFor = beat.id;
      preloadBeat(nextBeat, 'low');
    }

    if (fadeAlpha < 1) {
      fadeAlpha = Math.min(1, fadeAlpha + dt / 1.15);
      if (fadeAlpha >= 1) {
        prevBeat = null;
      }
    }

    const smoothFactor = 1 - Math.exp(-6.5 * dt);
    smoothPx = lerp(smoothPx, clamp(input.parallaxX, -1, 1), smoothFactor);
    smoothPy = lerp(smoothPy, clamp(input.parallaxY, -1, 1), smoothFactor);
    smoothBass = lerp(smoothBass, clamp(input.bass, 0, 1), 1 - Math.exp(-4.5 * dt));
    smoothScrim = lerp(smoothScrim, input.cardHidden ? 0 : 1, 1 - Math.exp(-5.5 * dt));

    const ambient = computeAmbientDioramaMotion({
      timeSec: input.timeSec,
      bass: smoothBass,
      playing: input.playing,
      mode: beat.mode,
    });

    // UPGRADED CH.0, EP.1 & EP.CUSTOM STORY CINEMA RENDER
    // (35mm Film Stock LUTs + Audio-Reactive Optical Camera Rig + Extreme Peak Pixel-Buffer Optics)
    if (prevStorySongTime >= 0 && Math.abs(input.songTimeSec - prevStorySongTime) > 1.2) {
      resetSmoothReactiveCameraRig(reactiveCameraRig);
      resetOpticalEchoBuffer();
    }
    prevStorySongTime = input.songTimeSec;

    const liveBass = clamp(input.bass, 0, 1);
    const liveMid = clamp(input.mid ?? liveBass * 0.72, 0, 1);
    const liveTreble = clamp(input.treble ?? liveBass * 0.58, 0, 1);
    const liveKick = clamp(input.kickImpulse ?? input.beatPulse ?? liveBass * 0.6, 0, 1);
    const liveSnare = clamp(input.snareImpulse ?? 0, 0, 1);
    const liveDrop = clamp(input.dropImpact ?? 0, 0, 1);
    const liveHeat = clamp(input.minigunHeat ?? 0, 0, 1);

    const reactiveOptics = computeAudioReactiveStageOptics({
      trackId: input.trackId,
      songTimeSec: input.songTimeSec,
      timeSec: input.timeSec,
      bass: liveBass,
      mid: liveMid,
      treble: liveTreble,
      kickImpulse: liveKick,
      kickFired: input.kickFired,
      kickCount: input.kickCount,
      snareImpulse: liveSnare,
      snareFired: input.snareFired,
      dropImpact: liveDrop,
      minigunHeat: liveHeat,
      playing: input.playing,
      intensity: input.filterIntensity,
      enableGlow: input.enableOpticalGlow,
      enableAnalog: input.enableAnalogFx,
      bypass: input.bypass,
    });

    // Weighty critically-damped 2nd-order Steadicam rig (C1 continuous velocity, zero harsh shake!)
    const steppedCam = stepSmoothReactiveCameraRig(reactiveCameraRig, reactiveOptics, dt, width, height);
    const reactiveZoom = steppedCam.zoom;
    const reactiveRoll = steppedCam.roll;
    const reactiveShiftX = steppedCam.shiftX;
    const reactiveShiftY = steppedCam.shiftY;

    const reactiveBassSignal =
      input.trackId === 'custom'
        ? Math.max(smoothBass, liveBass, liveKick * 0.85)
        : input.trackId === 'custom2'
          ? Math.max(smoothBass, liveBass * 0.72)
          : smoothBass;

    const storyFilter = computeStoryCinemaFilterState({
      trackId: input.trackId,
      songTimeSec: input.songTimeSec,
      act: input.act,
      bass: reactiveBassSignal,
      deadProgress: input.deadProgress,
      glitchIntensity: beat.glitchIntensity ?? 0,
      isClimaxCut: input.isClimaxCut,
      overrideMode: input.filterMode,
      intensity: input.filterIntensity,
      enableGlow: input.enableOpticalGlow,
      enableAnalog: input.enableAnalogFx,
      halation: input.halation,
      grain: input.grain,
      warmth: input.warmth,
      fade: input.fade,
      bypass: input.bypass,
    });

    // Combine base film stock CSS LUT with quantized audio-reactive contrast/exposure/sakuga negative impact flash
    let targetCssFilter = storyFilter.cssFilter;
    const hasReactiveGrade =
      reactiveOptics.negativeFlash > 0.08 ||
      reactiveOptics.exposureFlash > 0.06 ||
      reactiveOptics.contrastBoost > 0.05 ||
      Math.abs(reactiveOptics.saturateBoost) > 0.05;
    if (hasReactiveGrade && !input.bypass) {
      const extraParts: string[] = [];
      if (storyFilter.cssFilter && storyFilter.cssFilter !== 'none') {
        extraParts.push(storyFilter.cssFilter);
      }
      if (reactiveOptics.contrastBoost > 0.04) {
        const qCon = (Math.round((1 + reactiveOptics.contrastBoost) * 20) / 20).toFixed(2);
        extraParts.push(`contrast(${qCon})`);
      }
      if (Math.abs(reactiveOptics.saturateBoost) > 0.04) {
        const qSat = (Math.round((1 + reactiveOptics.saturateBoost) * 20) / 20).toFixed(2);
        extraParts.push(`saturate(${qSat})`);
      }
      if (reactiveOptics.exposureFlash > 0.05) {
        const qBri = (Math.round((1 + reactiveOptics.exposureFlash * 0.32) * 20) / 20).toFixed(2);
        extraParts.push(`brightness(${qBri})`);
      }
      if (reactiveOptics.negativeFlash > 0.08) {
        const qInv = (Math.round(reactiveOptics.negativeFlash * 10) / 10).toFixed(1);
        extraParts.push(`invert(${qInv})`);
      }
      targetCssFilter = extraParts.join(' ');
    }
    if (appliedCanvasFilter !== targetCssFilter) {
      appliedCanvasFilter = targetCssFilter;
      canvas.style.filter = targetCssFilter;
    }

    const cinemaOptics = computeCinemaOpticsFrameState({
      fadeAlpha: prevBeat && fadeAlpha < 1 ? fadeAlpha : 1,
      timeSec: input.timeSec,
      intensity: input.filterIntensity,
      enableGlow: input.enableOpticalGlow,
      enableAnalog: input.enableAnalogFx,
      bypass: input.bypass,
      layerCount: beat.layers.length,
    });

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#090611';
    ctx.fillRect(0, 0, width, height);

    // Camera Rig Scope: apply optical kick zoom-punch, Dutch-angle roll & recoil with guaranteed zero-black-corner overscan
    ctx.save();
    const cx = width * 0.5;
    const cy = height * 0.48;

    if (
      reactiveZoom > 0.0005 ||
      steppedCam.safeScale > 1.0005 ||
      Math.abs(reactiveRoll) > 0.0004 ||
      Math.abs(reactiveShiftX) > 0.15 ||
      Math.abs(reactiveShiftY) > 0.15
    ) {
      ctx.translate(cx + reactiveShiftX, cy + reactiveShiftY);
      if (Math.abs(reactiveRoll) > 0.0004) {
        ctx.rotate(reactiveRoll);
      }
      ctx.scale(steppedCam.safeScale, steppedCam.safeScale);
      ctx.translate(-cx, -cy);
    }

    // Subtle 24fps 35mm optical projector gate-weave micro-breathing
    if (cinemaOptics.gateWeaveX !== 0 || cinemaOptics.gateWeaveY !== 0) {
      ctx.translate(cinemaOptics.gateWeaveX, cinemaOptics.gateWeaveY);
    }

    let custom3ExtraChroma = 0;
    let custom3ExtraVhs = 0;
    let custom3SpamStep = 0;

    if (input.trackId === 'custom3') {
      const fb = resolvePianoFlashbackFrame(input.songTimeSec, liveTreble);
      const curImg = loader.request(fb.memoryUrl, 'high');
      const prevImg = loader.request(fb.prevMemoryUrl, 'high');
      const altImg = loader.request(fb.glitchAltMemoryUrl, 'high');
      const prev2Img = loader.request(fb.prev2MemoryUrl, 'low');
      const nextImg = loader.request(fb.nextMemoryUrl, 'low');
      for (const upUrl of fb.upcomingUrls) {
        loader.request(upUrl, 'low');
      }

      const isReady = (img: HTMLImageElement | null): img is HTMLImageElement =>
        Boolean(img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0);

      if (isReady(curImg)) {
        lastReadyFlashbackImg = curImg;
      }
      const activeImg = isReady(curImg) ? curImg : lastReadyFlashbackImg;
      const readyPrevImg = isReady(prevImg) ? prevImg : activeImg;
      const readyAltImg = isReady(altImg) ? altImg : readyPrevImg;
      const readyPrev2Img = isReady(prev2Img) ? prev2Img : readyPrevImg;
      const readyNextImg = isReady(nextImg) ? nextImg : activeImg;

      custom3ExtraChroma = input.bypass ? 0 : clamp(fb.camera.chromaPx * 0.42, 0, 5.5);
      custom3ExtraVhs = input.bypass ? 0 : fb.drumSpamIntensity * 0.34;
      custom3SpamStep = fb.drumSpamStep;

      // Smooth Hold-to-Inspect focus: freeze the currently captured montage frame gently so user can inspect it up close
      const holdingInspect = Boolean(input.inspectHold) && fb.blackoutAlpha < 0.85;
      if (holdingInspect && custom3InspectFocus < 0.12 && activeImg) {
        custom3InspectImg = activeImg;
      }
      custom3InspectFocus = lerp(
        custom3InspectFocus,
        holdingInspect ? 1 : 0,
        1 - Math.exp(-dt * (holdingInspect ? 9.5 : 7.5)),
      );
      if (custom3InspectFocus < 0.01) {
        custom3InspectFocus = 0;
        custom3InspectImg = null;
      }

      const drawCoverInRect = (
        img: HTMLImageElement,
        rx: number,
        ry: number,
        rw: number,
        rh: number,
        zoomScale: number,
        offXNorm: number,
        offYNorm: number,
        tiltRad: number,
        alpha: number,
        composite: GlobalCompositeOperation = 'source-over',
      ) => {
        const iw = img.naturalWidth;
        const ih = img.naturalHeight;
        if (iw <= 0 || ih <= 0 || alpha <= 0.004 || rw <= 1 || rh <= 1) return;
        const imgAspect = iw / ih;
        const rectAspect = rw / rh;
        let baseW: number;
        let baseH: number;
        if (rectAspect >= imgAspect) {
          baseW = rw;
          baseH = rw / imgAspect;
        } else {
          baseH = rh;
          baseW = rh * imgAspect;
        }
        const drawW = baseW * zoomScale;
        const drawH = baseH * zoomScale;
        ctx.save();
        ctx.beginPath();
        ctx.rect(rx, ry, rw, rh);
        ctx.clip();
        ctx.globalCompositeOperation = composite;
        ctx.globalAlpha = clamp(alpha, 0, 1);
        ctx.imageSmoothingEnabled = true;
        ctx.translate(
          rx + rw * 0.5 + offXNorm * rw - smoothPx * 14,
          ry + rh * 0.5 + offYNorm * rh - smoothPy * 10,
        );
        if (Math.abs(tiltRad) > 0.0005) {
          ctx.rotate(tiltRad);
        }
        ctx.drawImage(img, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
        ctx.restore();
      };

      const drawPolaroidCard = (
        img: HTMLImageElement,
        cx: number,
        cy: number,
        cardW: number,
        cardH: number,
        rotRad: number,
        alpha: number,
        depthParallax: number,
        borderColor: string,
      ) => {
        if (alpha <= 0.01) return;
        const framePad = Math.max(6, Math.round(cardW * 0.018));
        const bottomLip = Math.max(12, Math.round(cardH * 0.055));
        const outerX = -cardW * 0.5 - framePad;
        const outerY = -cardH * 0.5 - framePad;
        const outerW = cardW + framePad * 2;
        const outerH = cardH + framePad + bottomLip;

        ctx.save();
        ctx.globalAlpha = clamp(alpha, 0, 1);
        ctx.translate(
          cx - smoothPx * 28 * depthParallax,
          cy - smoothPy * 18 * depthParallax,
        );
        ctx.rotate(rotRad);

        // GPU-fast layered soft drop shadow (replaces expensive per-frame Gaussian ctx.shadowBlur!)
        const dropY = 10 * depthParallax;
        ctx.fillStyle = 'rgba(4, 3, 12, 0.22)';
        ctx.fillRect(outerX - 10, outerY + dropY - 4, outerW + 20, outerH + 18);
        ctx.fillStyle = 'rgba(4, 3, 12, 0.34)';
        ctx.fillRect(outerX - 4, outerY + dropY * 0.65, outerW + 8, outerH + 8);

        // Archival 35mm / Polaroid matte card backing
        ctx.fillStyle = 'rgba(18, 16, 26, 0.94)';
        ctx.fillRect(outerX, outerY, outerW, outerH);

        // Crisp hairline ivory/accent frame
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = 1.25;
        ctx.strokeRect(outerX + 0.5, outerY + 0.5, outerW - 1, outerH - 1);

        // Photo interior (aspect-cover inside card)
        const iw = img.naturalWidth;
        const ih = img.naturalHeight;
        const imgAspect = iw / ih;
        const cardAspect = cardW / cardH;
        const drawW = cardAspect >= imgAspect ? cardW * 1.04 : cardH * imgAspect * 1.04;
        const drawH = cardAspect >= imgAspect ? (cardW / imgAspect) * 1.04 : cardH * 1.04;
        ctx.save();
        ctx.beginPath();
        ctx.rect(-cardW * 0.5, -cardH * 0.5, cardW, cardH);
        ctx.clip();
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(img, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
        ctx.restore();

        // Tiny sprocket ticks along bottom Polaroid lip
        ctx.fillStyle = 'rgba(250, 246, 255, 0.22)';
        const tickCount = 5;
        for (let k = 0; k < tickCount; k++) {
          const tx = -cardW * 0.42 + (k / (tickCount - 1)) * (cardW * 0.84);
          ctx.fillRect(tx - 4, cardH * 0.5 + bottomLip * 0.42, 8, 2);
        }
        ctx.restore();
      };

      const visMult = 1 - fb.blackoutAlpha * 0.94;
      if (activeImg && fb.blackoutAlpha < 0.99) {
        if (fb.layoutMode === 'deck') {
          // Layered 2.5D Memory Deck (Arpeggio, Lucid Reprise, Groove syncopation):
          // Soft dark atmospheric wash of deepest memory behind 3 stacked 35mm cards!
          if (readyPrev2Img) {
            drawCoverInRect(
              readyPrev2Img,
              0,
              0,
              width,
              height,
              1.18,
              -fb.camera.panX * 0.5,
              -fb.camera.panY * 0.5,
              0,
              0.30 * visMult,
              'source-over',
            );
          }
          ctx.fillStyle = 'rgba(7, 6, 14, 0.58)';
          ctx.fillRect(0, 0, width, height);

          const isCompact = width < 720;
          const baseCardW = Math.min(width * (isCompact ? 0.82 : 0.62), height * 1.18);
          const baseCardH = baseCardW * (9 / 16);
          const settle = 1 - Math.exp(-fb.noteAgeSec * 14.0);
          const flipSign = fb.noteIndex % 2 === 0 ? 1 : -1;
          const pitchShiftX = (fb.pitchNorm - 0.5) * width * 0.14;

          // Deepest memory card (t-2) pushed softly back into dark table shadow
          if (readyPrev2Img) {
            drawPolaroidCard(
              readyPrev2Img,
              width * 0.5 - flipSign * width * 0.11 - pitchShiftX * 0.35,
              height * 0.51 - height * 0.045,
              baseCardW * 0.84,
              baseCardH * 0.84,
              -flipSign * 0.085,
              0.42 * visMult,
              0.45,
              'rgba(255, 255, 255, 0.16)',
            );
          }
          // Previous memory card (t-1) stepping back as the new note drops in
          if (readyPrevImg) {
            drawPolaroidCard(
              readyPrevImg,
              width * 0.5 + flipSign * width * (0.045 + settle * 0.04) - pitchShiftX * 0.2,
              height * 0.5 + height * 0.025,
              baseCardW * (0.94 - settle * 0.04),
              baseCardH * (0.94 - settle * 0.04),
              flipSign * (0.042 + settle * 0.022),
              (0.76 - settle * 0.18) * visMult,
              0.78,
              'rgba(255, 255, 255, 0.28)',
            );
          }
          // Hero foreground memory card snapping in on the piano note attack (and smoothly zooming closer on Hold-to-Inspect!)
          const dropScale = (1.07 - settle * 0.07) * (1 + custom3InspectFocus * 0.13);
          const dropYOffset = (1 - settle) * -18 * (1 - custom3InspectFocus);
          const heroImg = custom3InspectFocus > 0.15 && custom3InspectImg ? custom3InspectImg : activeImg;
          const heroTilt = (fb.camera.tiltRad * 1.15 - flipSign * 0.018 * settle) * (1 - custom3InspectFocus * 0.88);
          drawPolaroidCard(
            heroImg,
            width * 0.5 + pitchShiftX * 0.65 * (1 - custom3InspectFocus),
            height * 0.49 + dropYOffset,
            baseCardW * dropScale,
            baseCardH * dropScale,
            heroTilt,
            (0.98 + custom3InspectFocus * 0.02) * visMult,
            1.15 - custom3InspectFocus * 0.45,
            custom3InspectFocus > 0.08
              ? hexToRgba('#ffffff', 0.55 + custom3InspectFocus * 0.35)
              : hexToRgba(fb.accentHex, 0.68),
          );
        } else if (fb.layoutMode === 'rewind-strip') {
          // Vertical 35mm filmstrip tape-brake pulling 4 stacked memories across the 2 real tape/filter brakes
          const stripImgs = [readyPrev2Img, readyPrevImg, activeImg, readyNextImg].filter(
            (x): x is HTMLImageElement => Boolean(x),
          );
          const brakeStart = input.songTimeSec >= 90.0 ? 91.16 : 17.76;
          const scrollFrac = Math.max(0, (input.songTimeSec - brakeStart) * 5.2);
          const slotH = height * 0.58;
          const gap = 14;
          const stride = slotH + gap;
          ctx.fillStyle = '#06040b';
          ctx.fillRect(0, 0, width, height);
          for (let i = -1; i <= 3; i++) {
            const img = stripImgs[((i + 8) % stripImgs.length + stripImgs.length) % stripImgs.length];
            const yPos = ((i - (scrollFrac % 1)) * stride) - stride * 0.15;
            drawCoverInRect(
              img,
              width * 0.06,
              yPos,
              width * 0.88,
              slotH,
              1.06,
              0,
              0,
              0,
              0.92 * visMult,
              'source-over',
            );
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
            ctx.lineWidth = 2;
            ctx.strokeRect(width * 0.06, yPos, width * 0.88, slotH);
          }
        } else if (fb.layoutMode === 'diptych') {
          // 2-pane Breakcore Split-Frame: left = previous memory, right = newly struck piano memory!
          const gutter = 4;
          const splitBias = fb.pitchRegister === 'high' ? 0.44 : fb.pitchRegister === 'low' ? 0.56 : 0.5;
          const leftW = Math.floor(width * splitBias) - gutter * 0.5;
          const rightX = leftW + gutter;
          const rightW = width - rightX;

          if (readyPrevImg) {
            drawCoverInRect(
              readyPrevImg,
              0,
              0,
              leftW,
              height,
              fb.camera.zoom * 1.02,
              -fb.camera.panX * 0.8,
              fb.camera.panY,
              -fb.camera.tiltRad * 0.5,
              0.88 * visMult,
              'source-over',
            );
          }
          drawCoverInRect(
            activeImg,
            rightX,
            0,
            rightW,
            height,
            fb.camera.zoom * 1.04,
            fb.camera.panX,
            -fb.camera.panY * 0.7,
            fb.camera.tiltRad * 0.6,
            visMult,
            'source-over',
          );

          // Razor obsidian matte divider + subtle glowing seam pulse
          ctx.fillStyle = '#05030a';
          ctx.fillRect(leftW, 0, gutter, height);
          if (fb.shutterFlash > 0.08 && !input.bypass) {
            ctx.fillStyle = hexToRgba(fb.accentHex, clamp(fb.shutterFlash * 0.65, 0, 0.72));
            ctx.fillRect(leftW + 1, 0, 2, height);
          }
        } else if (fb.layoutMode === 'triptych') {
          // 3-pane Final Life-Flash Rush: 3 consecutive memories flashing side-by-side in sync with notes!
          const gutter = 3;
          const paneW = (width - gutter * 2) / 3;
          const trio = [readyPrev2Img, activeImg, readyPrevImg];
          for (let p = 0; p < 3; p++) {
            const img = trio[p] || activeImg;
            const px = p * (paneW + gutter);
            const isCenter = p === 1;
            drawCoverInRect(
              img,
              px,
              0,
              paneW,
              height,
              fb.camera.zoom * (isCenter ? 1.07 : 1.01),
              fb.camera.panX * (isCenter ? 1.0 : -0.7),
              fb.camera.panY * (p - 1) * 0.5,
              isCenter ? fb.camera.tiltRad * 0.7 : 0,
              (isCenter ? 1.0 : 0.82) * visMult,
              'source-over',
            );
            if (p < 2) {
              ctx.fillStyle = '#05030a';
              ctx.fillRect(px + paneW, 0, gutter, height);
            }
          }
        } else if (fb.layoutMode === 'quad-contact') {
          // 2x2 35mm Contact-Sheet Montage: 4 consecutive memories stepping on the 210 BPM beat!
          const gutter = 4;
          const cellW = (width - gutter) * 0.5;
          const cellH = (height - gutter) * 0.5;
          const quadImgs = [readyPrev2Img, readyPrevImg, activeImg, readyNextImg];
          ctx.fillStyle = '#05030a';
          ctx.fillRect(0, 0, width, height);
          for (let q = 0; q < 4; q++) {
            const img = quadImgs[q] || activeImg;
            const col = q % 2;
            const row = q >> 1;
            const qx = col * (cellW + gutter);
            const qy = row * (cellH + gutter);
            const isActiveCell = q === fb.quadActiveIndex;
            drawCoverInRect(
              img,
              qx,
              qy,
              cellW,
              cellH,
              fb.camera.zoom * (isActiveCell ? 1.09 : 1.01),
              fb.camera.panX * (isActiveCell ? 1.0 : -0.55),
              fb.camera.panY * (row === 0 ? -0.6 : 0.6),
              isActiveCell ? fb.camera.tiltRad * 0.55 : 0,
              (isActiveCell ? 1.0 : 0.64) * visMult,
              'source-over',
            );
            if (isActiveCell && !input.bypass) {
              ctx.save();
              ctx.strokeStyle = hexToRgba(fb.accentHex, clamp(0.45 + fb.shutterFlash * 0.45, 0.35, 0.92));
              ctx.lineWidth = 2;
              ctx.strokeRect(qx + 1, qy + 1, cellW - 2, cellH - 2);
              ctx.restore();
            }
          }
        } else {
          // Fullscreen & Stuttered Tape mode: full-bleed cover memory + double-exposure ghost echo
          drawCoverInRect(
            activeImg,
            0,
            0,
            width,
            height,
            fb.camera.zoom,
            fb.camera.panX,
            fb.camera.panY,
            fb.camera.tiltRad,
            visMult,
            'source-over',
          );

          if (fb.ghostAlpha > 0.015 && readyPrevImg && readyPrevImg !== activeImg) {
            drawCoverInRect(
              readyPrevImg,
              0,
              0,
              width,
              height,
              fb.camera.zoom * 1.045,
              -fb.camera.panX * 1.35 + (fb.noteIndex % 2 === 0 ? 0.014 : -0.014),
              -fb.camera.panY * 0.9,
              -fb.camera.tiltRad * 0.8,
              fb.ghostAlpha * (1 - fb.blackoutAlpha),
              'screen',
            );
          }
        }

        // 400-600 BPM Rapid Drum-Spam Dual-Frame Glitch Datamosh:
        // Interleaves aspect-correct horizontal slices from two competing archival frames with crisp pixel shear
        if (fb.drumSpamIntensity > 0.25 && qualityOpts.enableAtmosphere && !input.bypass && readyAltImg) {
          const spamI = fb.drumSpamIntensity;
          const sliceCount = spamI >= 0.78 ? 7 : 5;
          const tick = fb.drumSpamStep;
          const viewAspect = width / Math.max(1, height);
          ctx.save();
          for (let s = 0; s < sliceCount; s++) {
            const seed = tick * 19.37 + s * 11.73;
            const useAlt = (s + tick) % 2 === 0;
            const srcImg = useAlt ? readyAltImg : (readyPrevImg || activeImg);
            const iw = srcImg.naturalWidth;
            const ih = srcImg.naturalHeight;
            if (iw <= 0 || ih <= 0) continue;

            const bandFrac = ((Math.sin(seed * 73.13) * 0.5 + 0.5) * 0.86) + 0.05;
            const bandH = Math.max(10, height * (0.022 + ((s * 5 + tick) % 3) * 0.018));
            const destY = clamp(bandFrac * height, 0, Math.max(0, height - bandH));
            const shiftPx = Math.sin(seed * 51.7) * (20 + spamI * 44);

            // Aspect-ratio-correct cover projection clipped strictly to the horizontal glitch tear strip!
            const imgAspect = iw / ih;
            const drawW = (viewAspect >= imgAspect ? width : height * imgAspect) * 1.08;
            const drawH = (viewAspect >= imgAspect ? width / imgAspect : height) * 1.08;
            const drawX = (width - drawW) * 0.5 + shiftPx;
            const drawY = (height - drawH) * 0.5;

            ctx.save();
            ctx.beginPath();
            ctx.rect(0, destY, width, bandH);
            ctx.clip();
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = clamp((0.82 + spamI * 0.16) * visMult, 0, 0.96);
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(srcImg, drawX, drawY, drawW, drawH);
            ctx.restore();

            // Razor-thin 1.5px cool signal-tear edge hairline along alternating datamosh cuts
            if (s % 2 === 0) {
              ctx.globalCompositeOperation = 'screen';
              ctx.fillStyle = hexToRgba(
                s % 4 === 0 ? '#98f2ff' : '#f2d8ff',
                clamp(0.14 + spamI * 0.14, 0, 0.28),
              );
              ctx.fillRect(0, destY, width, 1.5);
            }
          }
          ctx.restore();
        } else if (fb.tearIntensity > 0.08 && qualityOpts.enableAtmosphere) {
          // Analog projector slice-tears during non-spam Rewind & subtle Glitch transitions
          const sliceCount = fb.stutterLock ? 6 : 4;
          const iw = activeImg.naturalWidth;
          const ih = activeImg.naturalHeight;
          ctx.save();
          ctx.globalAlpha = clamp(fb.tearIntensity * 0.65, 0, 0.72);
          for (let s = 0; s < sliceCount; s++) {
            const seed = fb.noteIndex * 13.7 + s * 7.3 + Math.floor(input.timeSec * 16);
            const bandFrac = ((Math.sin(seed * 91.7) * 0.5 + 0.5) * 0.82) + 0.06;
            const bandH = Math.max(8, height * (0.028 + ((s % 3) * 0.018)));
            const destY = bandFrac * height;
            const srcY = clamp(bandFrac, 0, 0.92) * ih;
            const srcH = Math.max(8, (bandH / height) * ih);
            const shiftPx = Math.sin(seed * 43.1) * (14 + fb.tearIntensity * 26);
            ctx.drawImage(activeImg, 0, srcY, iw, srcH, shiftPx, destY, width, bandH);
          }
          ctx.restore();
        }

        // Hold-to-Inspect Spotlight for non-deck layouts (fullscreen, diptych, triptych, rewind-strip):
        // gently elevates the captured memory into a centered crisp 35mm inspection frame while dimming background!
        if (custom3InspectFocus > 0.02 && fb.layoutMode !== 'deck' && custom3InspectImg) {
          ctx.save();
          ctx.fillStyle = `rgba(6, 5, 14, ${(custom3InspectFocus * 0.62).toFixed(3)})`;
          ctx.fillRect(0, 0, width, height);
          const isCompact = width < 720;
          const inspW = Math.min(width * (isCompact ? 0.86 : 0.68), height * 1.24) * (0.94 + custom3InspectFocus * 0.08);
          const inspH = inspW * (9 / 16);
          drawPolaroidCard(
            custom3InspectImg,
            width * 0.5,
            height * 0.49,
            inspW,
            inspH,
            smoothPx * 0.035,
            custom3InspectFocus * visMult,
            0.7,
            hexToRgba('#ffffff', 0.42 + custom3InspectFocus * 0.46),
          );
          ctx.restore();
        }
      }

      // Crisp 1-frame 35mm Negative Impact Flash ONLY at high threshold (never muddy 0.5 grey!) and never double-inverted
      if (fb.negativeFlash >= 0.72 && reactiveOptics.negativeFlash < 0.1 && !input.bypass) {
        ctx.save();
        ctx.globalCompositeOperation = 'difference';
        ctx.globalAlpha = 0.94;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      // Phase & pitch-register mood veil
      ctx.fillStyle = fb.phaseTintRgba;
      ctx.fillRect(0, 0, width, height);

      // Crisp optical camera-shutter flash bloom positioned subtly toward the struck piano pitch!
      if (fb.shutterFlash > 0.012 && !input.bypass) {
        const flashX = width * (0.22 + fb.pitchNorm * 0.56);
        const flashGrad = ctx.createRadialGradient(
          flashX,
          height * 0.48,
          width * 0.04,
          width * 0.5,
          height * 0.5,
          Math.max(width, height) * 0.74,
        );
        const fAlpha = clamp(fb.shutterFlash * 0.26, 0, 0.24);
        flashGrad.addColorStop(0, hexToRgba(fb.accentHex, fAlpha));
        flashGrad.addColorStop(0.55, hexToRgba('#ffffff', fAlpha * 0.38));
        flashGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = flashGrad;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      // Exact 210 BPM Section-Drop Ignition Anamorphic Shockwave Streak across center horizon
      if (fb.sectionImpact > 0.05 && !input.bypass) {
        const streakH = Math.max(4, height * (0.018 + fb.sectionImpact * 0.085));
        const streakY = height * 0.5 - streakH * 0.5;
        const streakGrad = ctx.createLinearGradient(0, streakY, 0, streakY + streakH);
        const sa = clamp(fb.sectionImpact * 0.46, 0, 0.46);
        streakGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        streakGrad.addColorStop(0.35, hexToRgba(fb.accentHex, sa * 0.75));
        streakGrad.addColorStop(0.5, `rgba(255, 252, 255, ${sa.toFixed(3)})`);
        streakGrad.addColorStop(0.65, hexToRgba(fb.accentHex, sa * 0.75));
        streakGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = streakGrad;
        ctx.fillRect(0, streakY, width, streakH);
        ctx.restore();
      }

      // Ep.Custom 3 Director's Cut: Optical Craft (Anamorphic Focus + Celluloid Splice Burn)
      const opticalCraft = resolveCustom3OpticalCraft(input.songTimeSec, fb.phase);
      const totalSpliceBurn = clamp(opticalCraft.spliceBurn, 0, 1);
      const totalGateDim = clamp(fb.stutterGateDim, 0, 1);

      // 1) Peripheral Anamorphic Optical Depth Falloff (strictly calm Liquid Strings & Lucid Reprise — center stays razor sharp)
      if (opticalCraft.anamorphicFocus > 0.04 && !input.bypass) {
        const aFocus = opticalCraft.anamorphicFocus;
        ctx.save();
        // Delicate warm optical vignette + elliptical anamorphic lens edge falloff
        const focusGrad = ctx.createRadialGradient(
          width * 0.5,
          height * 0.48,
          Math.min(width, height) * 0.24,
          width * 0.5,
          height * 0.48,
          Math.hypot(width, height) * 0.58,
        );
        focusGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
        focusGrad.addColorStop(0.62, `rgba(18, 12, 30, ${(aFocus * 0.14).toFixed(3)})`);
        focusGrad.addColorStop(1, `rgba(10, 7, 18, ${(aFocus * 0.46).toFixed(3)})`);
        ctx.fillStyle = focusGrad;
        ctx.fillRect(0, 0, width, height);

        // Subtle warm ivory anamorphic halo along upper-right & lower-left lens edge
        ctx.globalCompositeOperation = 'screen';
        const bloomR = Math.max(width, height) * 0.42;
        const bGrad = ctx.createRadialGradient(width * 0.86, height * 0.16, 0, width * 0.86, height * 0.16, bloomR);
        bGrad.addColorStop(0, `rgba(246, 224, 206, ${(aFocus * 0.14).toFixed(3)})`);
        bGrad.addColorStop(0.5, `rgba(202, 184, 255, ${(aFocus * 0.06).toFixed(3)})`);
        bGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = bGrad;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      // 2) Organic 35mm Celluloid Film-Splice Edge Burn (on the 3 vinyl brakes)
      if (totalSpliceBurn > 0.04 && !input.bypass) {
        const burn = totalSpliceBurn;
        const sweep = opticalCraft.spliceSweep;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';

        // Warm Kodak amber/vermilion emulsion light-leak creeping in from left & right film gates
        const leftBurn = ctx.createRadialGradient(
          width * 0.04,
          height * (0.28 + sweep * 0.44),
          width * 0.02,
          width * 0.06,
          height * (0.28 + sweep * 0.44),
          width * 0.36,
        );
        leftBurn.addColorStop(0, `rgba(255, 198, 128, ${(burn * 0.62).toFixed(3)})`);
        leftBurn.addColorStop(0.38, `rgba(224, 72, 46, ${(burn * 0.44).toFixed(3)})`);
        leftBurn.addColorStop(0.75, `rgba(116, 24, 34, ${(burn * 0.18).toFixed(3)})`);
        leftBurn.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = leftBurn;
        ctx.fillRect(0, 0, width * 0.55, height);

        const rightBurn = ctx.createRadialGradient(
          width * 0.96,
          height * (0.72 - sweep * 0.42),
          width * 0.02,
          width * 0.94,
          height * (0.72 - sweep * 0.42),
          width * 0.32,
        );
        rightBurn.addColorStop(0, `rgba(255, 168, 92, ${(burn * 0.50).toFixed(3)})`);
        rightBurn.addColorStop(0.45, `rgba(196, 48, 38, ${(burn * 0.30).toFixed(3)})`);
        rightBurn.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = rightBurn;
        ctx.fillRect(width * 0.45, 0, width * 0.55, height);

        // Translucent horizontal celluloid splice cement seam sweeping across gate
        const seamY = height * (0.08 + sweep * 0.84);
        const seamH = Math.max(8, Math.round(height * 0.018));
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = `rgba(255, 232, 196, ${(burn * 0.16).toFixed(3)})`;
        ctx.fillRect(0, seamY - seamH * 0.5, width, seamH);
        ctx.fillStyle = `rgba(18, 10, 12, ${(burn * 0.42).toFixed(3)})`;
        ctx.fillRect(0, seamY - 1, width, 2);
        ctx.restore();
      }

      // 3) Authentic 35mm Film-Gate Vertical Slip & Optical Split-Prism Refraction on heavy Drop/Snare hits
      const gateSlip = resolveCustom3FilmGateSlip(
        input.songTimeSec,
        fb.sectionImpact,
        fb.drumSpamIntensity,
      );
      if (gateSlip.active && !input.bypass && fb.blackoutAlpha < 0.85) {
        ctx.save();
        // Subtle warm/cool optical split-prism edge refraction on active 35mm frame (never neon)
        if (activeImg && gateSlip.prismOffsetPx > 1.2) {
          const iw = activeImg.naturalWidth;
          const ih = activeImg.naturalHeight;
          if (iw > 0 && ih > 0) {
            const viewAspect = width / Math.max(1, height);
            const imgAspect = iw / ih;
            const drawW = (viewAspect >= imgAspect ? width : height * imgAspect) * 1.04;
            const drawH = (viewAspect >= imgAspect ? width / imgAspect : height) * 1.04;
            const slipPx = gateSlip.slipFrac * height;
            const drawX = (width - drawW) * 0.5;
            const drawY = (height - drawH) * 0.5 + slipPx;

            ctx.globalCompositeOperation = 'screen';
            ctx.globalAlpha = clamp(gateSlip.interframeBarAlpha * 0.16, 0.04, 0.16);
            ctx.drawImage(activeImg, drawX + gateSlip.prismOffsetPx, drawY, drawW, drawH);
            ctx.drawImage(activeImg, drawX - gateSlip.prismOffsetPx * 0.75, drawY, drawW, drawH);
          }
        }

        // Physical 35mm dark inter-frame rebate bar peeking briefly at top or bottom edge during gate claw slip
        const barPx = Math.max(6, Math.round(Math.abs(gateSlip.slipFrac) * height * 1.15));
        const isBottomSlip = gateSlip.slipFrac < 0;
        const barY = isBottomSlip ? height - barPx : 0;
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        ctx.fillStyle = `rgba(6, 5, 10, ${gateSlip.interframeBarAlpha.toFixed(3)})`;
        ctx.fillRect(0, barY, width, barPx);
        ctx.fillStyle = `rgba(244, 232, 212, ${(gateSlip.interframeBarAlpha * 0.34).toFixed(3)})`;
        ctx.fillRect(0, isBottomSlip ? barY : barPx - 1, width, 1);
        ctx.restore();
      }

      // Audio-Synced Stutter-Gate Projector Blink & CRT Horizontal Sync-Collapse Line (12 heard chops)
      if (totalGateDim > 0.02 && !input.bypass) {
        ctx.save();
        ctx.fillStyle = `rgba(4, 5, 12, ${(totalGateDim * 0.88).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
        const syncY = height * (0.5 + Math.sin(input.songTimeSec * 42.0) * 0.08);
        const syncW = width * clamp(1 - totalGateDim * 0.35, 0.35, 1);
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = hexToRgba(fb.accentHex, clamp(totalGateDim * 0.64, 0, 0.68));
        ctx.fillRect((width - syncW) * 0.5, syncY - 1, syncW, 2);
        ctx.restore();
      }

      // Dynamic 2.39:1 Cinema Letterbox Aperture (gently closes on calm strings/reprise/brakes, snaps wide open on Drops!)
      if (fb.letterboxFrac > 0.004 && fb.blackoutAlpha < 0.95) {
        const barH = Math.round(height * clamp(fb.letterboxFrac, 0, 0.11));
        if (barH >= 2) {
          ctx.save();
          ctx.fillStyle = 'rgba(4, 3, 9, 0.94)';
          ctx.fillRect(0, 0, width, barH);
          ctx.fillRect(0, height - barH, width, barH);
          ctx.fillStyle = hexToRgba(fb.accentHex, 0.16);
          ctx.fillRect(0, barH, width, 1);
          ctx.fillRect(0, height - barH - 1, width, 1);
          ctx.restore();
        }
      }

      // Subtle 35mm Filmstrip Sprocket Perforation Rails along left & right edges
      if (fb.filmSprocketAlpha > 0.04 && !input.bypass && width >= 480) {
        const railW = 16;
        const holeW = 6;
        const holeH = 10;
        const pitchPx = 28;
        const scrollOffset =
          fb.layoutMode === 'rewind-strip'
            ? ((input.songTimeSec * 420) % pitchPx)
            : ((fb.noteIndex * 9 + input.songTimeSec * 12) % pitchPx);
        ctx.save();
        ctx.fillStyle = `rgba(5, 3, 10, ${(fb.filmSprocketAlpha * 0.62).toFixed(3)})`;
        ctx.fillRect(0, 0, railW, height);
        ctx.fillRect(width - railW, 0, railW, height);
        ctx.fillStyle = `rgba(246, 240, 255, ${(fb.filmSprocketAlpha * 0.34).toFixed(3)})`;
        for (let y = -pitchPx + scrollOffset; y < height + pitchPx; y += pitchPx) {
          ctx.fillRect(5, y, holeW, holeH);
          ctx.fillRect(width - railW + 5, y, holeW, holeH);
        }
        ctx.restore();
      }

      // Ep.Custom 3: Live Audio-Reactive Oscilloscope & Kinetic Binary-Data Frame-Code Stamps
      if (!input.bypass && fb.blackoutAlpha < 0.85) {
        const telemetry = resolveCustom3VisualTelemetry(fb, input.songTimeSec);
        const letterboxPx = Math.round(height * clamp(fb.letterboxFrac, 0, 0.11));

        // 1) Precision Live Oscilloscope Wave (lab hairline on calm strings/reprise; snare-reactive spikes on drops)
        if (telemetry.oscilloscopeMode !== 'off' && telemetry.oscilloscopeIntensity > 0.04) {
          const isLab = telemetry.oscilloscopeMode === 'lab-wave';
          const oscMarginX = Math.max(36, width * 0.09);
          const oscW = Math.max(120, width - oscMarginX * 2);
          // Tuck safely above the bottom playback dock and clear of center bio card
          const oscBaseY = height - Math.max(88, letterboxPx + 28);
          const sampleCount = 96;
          const ampPx = isLab
            ? 8 + input.bass * 10
            : 12 + (input.snareImpulse ?? 0) * 26 + fb.drumSpamIntensity * 16 + fb.sectionImpact * 14;
          const td = input.timeData;
          let hasLiveSignal = false;
          if (td && td.length >= 64) {
            for (let k = 0; k < td.length; k += 8) {
              if (Math.abs(td[k] - 128) > 2) {
                hasLiveSignal = true;
                break;
              }
            }
          }

          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          ctx.beginPath();
          for (let i = 0; i <= sampleCount; i++) {
            const frac = i / sampleCount;
            const x = oscMarginX + frac * oscW;
            // Smooth cosine edge taper so waveform dissolves softly at both margins
            const edgeEnv = Math.sin(frac * Math.PI);
            const env = edgeEnv * edgeEnv;

            let v = 0;
            if (hasLiveSignal && td) {
              const tdIdx = Math.min(td.length - 1, Math.floor(frac * (td.length - 1)));
              v = (td[tdIdx] - 128) / 128;
              if (!isLab) {
                v = Math.sign(v) * Math.pow(Math.abs(v), 0.78) * 1.35;
              }
            } else {
              // Deterministic 210 BPM harmonic wave fallback when audio analyser is silent/paused
              const ph = input.timeSec * (isLab ? 3.5 : 14.0) + frac * Math.PI * (isLab ? 6 : 16);
              v =
                Math.sin(ph) * 0.48 +
                Math.sin(ph * 2.13 + input.songTimeSec * 4.2) * (isLab ? 0.22 : 0.45);
              if (!isLab && fb.drumSpamIntensity > 0.25) {
                v += Math.sin(frac * 92 + fb.drumSpamStep * 3.1) * 0.35;
              }
            }

            const y = oscBaseY + v * ampPx * env;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }

          // Subtle soft outer glow pass
          ctx.strokeStyle = hexToRgba(
            fb.accentHex,
            clamp(telemetry.oscilloscopeIntensity * (isLab ? 0.24 : 0.34), 0.05, 0.42),
          );
          ctx.lineWidth = isLab ? 3.2 : 4.0;
          ctx.stroke();

          // Razor-sharp inner oscilloscope hairline
          ctx.strokeStyle = hexToRgba(
            isLab ? '#f4f0ff' : fb.accentHex,
            clamp(telemetry.oscilloscopeIntensity * (isLab ? 0.62 : 0.82), 0.14, 0.88),
          );
          ctx.lineWidth = isLab ? 1.15 : 1.5;
          ctx.stroke();
          ctx.restore();
        }

        // 2) Kinetic Frame-Code & Binary Data Corner Stamps (PV leader marks on drops/stutter/overdrive only)
        if (telemetry.showKineticCode && width >= 540) {
          const kAlpha = clamp(telemetry.kineticOpacity * visMult * (1 - custom3InspectFocus * 0.8), 0, 0.9);
          if (kAlpha > 0.05) {
            const safeX = Math.max(46, Math.round(width * 0.038), fb.filmSprocketAlpha > 0.04 ? 48 : 42);
            const topY = Math.max(76, letterboxPx + 26);
            const botY = height - Math.max(96, letterboxPx + 26);

            ctx.save();
            ctx.font = '600 11px "JetBrains Mono", ui-monospace, SFMono-Regular, monospace';
            ctx.shadowColor = 'rgba(4, 3, 10, 0.86)';
            ctx.shadowBlur = 5;
            ctx.textBaseline = 'top';
            ctx.textAlign = 'left';

            // Top-left archival frame code + phase tag
            ctx.fillStyle = hexToRgba(fb.accentHex, kAlpha * 0.94);
            ctx.fillText(`${telemetry.frameCode}  ·  ${telemetry.phaseTag}`, safeX, topY);
            // Tiny registration crosshair bar beneath top-left stamp
            ctx.fillStyle = hexToRgba(fb.accentHex, kAlpha * 0.48);
            ctx.fillRect(safeX, topY + 15, 72 + fb.sectionImpact * 48, 1);

            // Bottom-right deterministic hex // binary data stamp
            ctx.textAlign = 'right';
            ctx.textBaseline = 'bottom';
            ctx.fillStyle = hexToRgba('#f4efff', kAlpha * 0.88);
            ctx.fillText(telemetry.dataStamp, width - safeX, botY);
            ctx.fillStyle = hexToRgba(fb.accentHex, kAlpha * 0.48);
            ctx.fillRect(width - safeX - 102, botY - 15, 102, 1);
            ctx.restore();
          }
        }
      }

      // Hard-Cut 35mm Criterion / Japanese PV Title Intercuts (0.28s right into the 4 major downbeats)
      const titleIntercut = resolveCustom3TitleIntercut(input.songTimeSec);
      if (titleIntercut.active && !input.bypass) {
        const isIvory = titleIntercut.stock === 'ivory';
        const bgCol = isIvory ? '#f2ece1' : '#08060d';
        const fgCol = isIvory ? '#0b0811' : '#f4efe6';
        const subCol = isIvory ? 'rgba(11, 8, 17, 0.62)' : 'rgba(244, 239, 230, 0.58)';
        const ruleCol = isIvory ? 'rgba(11, 8, 17, 0.22)' : 'rgba(244, 239, 230, 0.2)';

        ctx.save();
        // Full-bleed solid 35mm intercut stock (clean editorial contrast, never overlays art)
        ctx.fillStyle = bgCol;
        ctx.fillRect(0, 0, width, height);

        // Crisp 35mm optical frame hairline & 4 corner registration crosshairs (+)
        const insetX = Math.max(36, Math.round(width * 0.048));
        const insetY = Math.max(58, Math.round(height * 0.085));
        ctx.strokeStyle = ruleCol;
        ctx.lineWidth = 1;
        ctx.strokeRect(insetX, insetY, width - insetX * 2, height - insetY * 2);

        const drawCross = (cx: number, cy: number) => {
          ctx.beginPath();
          ctx.moveTo(cx - 8, cy);
          ctx.lineTo(cx + 8, cy);
          ctx.moveTo(cx, cy - 8);
          ctx.lineTo(cx, cy + 8);
          ctx.stroke();
        };
        ctx.strokeStyle = titleIntercut.accentHex;
        drawCross(insetX, insetY);
        drawCross(width - insetX, insetY);
        drawCross(insetX, height - insetY);
        drawCross(width - insetX, height - insetY);

        // Top & bottom monospace archival reel stamps (compact on narrow portrait mobile to avoid overlap)
        const isCompactMobile = width < 560;
        ctx.font = `600 ${isCompactMobile ? 10 : 12}px "JetBrains Mono", ui-monospace, monospace`;
        ctx.fillStyle = subCol;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(titleIntercut.reelTag, insetX + (isCompactMobile ? 10 : 18), insetY + (isCompactMobile ? 14 : 16));
        ctx.textAlign = 'right';
        ctx.fillText(
          isCompactMobile ? 'EP.03 · BINARY' : 'EP.CUSTOM 3 · BINARY DATA',
          width - insetX - (isCompactMobile ? 10 : 18),
          insetY + (isCompactMobile ? 14 : 16),
        );

        // Center Criterion / Japanese PV typographic lockup with razor vermilion bar
        const centerY = height * 0.49;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.fillStyle = titleIntercut.accentHex;
        ctx.font = '700 14px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(titleIntercut.actCode, width * 0.5, centerY - Math.max(48, height * 0.068));

        const titlePx = Math.round(clamp(width * 0.056, 32, 76));
        ctx.fillStyle = fgCol;
        ctx.font = `600 ${titlePx}px "Cormorant Garamond", Georgia, serif`;
        ctx.fillText(titleIntercut.title, width * 0.5, centerY);

        // Thin precision splice bar expanding slightly across the 0.28s cut
        const barW = Math.round(clamp(width * 0.18, 120, 260) * (0.7 + titleIntercut.progress * 0.3));
        ctx.fillStyle = titleIntercut.accentHex;
        ctx.fillRect(width * 0.5 - barW * 0.5, centerY + Math.max(36, titlePx * 0.62), barW, 2);

        ctx.fillStyle = subCol;
        ctx.font = '600 13px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(titleIntercut.subtitle, width * 0.5, centerY + Math.max(60, titlePx * 0.95));
        ctx.restore();
      }

      // Razor-sharp dead-stop blackout shutter at exact 02:08.00 (Bar 112) with collapsing ivory afterimage line
      if (fb.blackoutAlpha > 0.005) {
        ctx.fillStyle = `rgba(5, 3, 10, ${fb.blackoutAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
        const afterAge = Math.max(0, input.songTimeSec - 128.0);
        const lineAlpha = Math.exp(-afterAge * 3.4) * 0.85;
        if (lineAlpha > 0.01) {
          const lineW = width * Math.max(0.04, Math.exp(-afterAge * 2.6));
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          ctx.fillStyle = `rgba(250, 246, 255, ${lineAlpha.toFixed(3)})`;
          ctx.fillRect((width - lineW) * 0.5, height * 0.5 - 1, lineW, 2);
          ctx.restore();
        }
      }
    } else if (prevBeat && fadeAlpha < 1) {
      const tr = computeSceneTransitionPose(fadeAlpha);
      drawBeat(
        ctx,
        prevBeat,
        prevPanT,
        prevZoom,
        smoothPx,
        smoothPy,
        input.timeSec,
        1,
        ambient,
        tr.outgoingScale,
        tr.outgoingOffsetY,
        storyFilter.halationColor,
        qualityOpts.enableAtmosphere ? cinemaOptics.aerialHazeAlpha : 0,
      );
      drawBeat(
        ctx,
        beat,
        panT,
        zoom,
        smoothPx,
        smoothPy,
        input.timeSec,
        tr.incomingAlpha,
        ambient,
        tr.incomingScale,
        tr.incomingOffsetY,
        storyFilter.halationColor,
        qualityOpts.enableAtmosphere ? cinemaOptics.aerialHazeAlpha : 0,
      );
      if (tr.veilAlpha > 0.004) {
        ctx.fillStyle = hexToRgba(storyFilter.halationColor, tr.veilAlpha);
        ctx.fillRect(0, 0, width, height);
      }
    } else {
      drawBeat(
        ctx,
        beat,
        panT,
        zoom,
        smoothPx,
        smoothPy,
        input.timeSec,
        1,
        ambient,
        1,
        0,
        storyFilter.halationColor,
        qualityOpts.enableAtmosphere ? cinemaOptics.aerialHazeAlpha : 0,
      );
      prevPanT = panT;
      prevZoom = zoom;
    }

    if (qualityOpts.enableAtmosphere) {
      if (input.trackId === 'custom2') {
        drawOrbitalExplosion25DOverlay(
          ctx,
          input.songTimeSec,
          input.timeSec,
          reactiveBassSignal,
          liveKick,
          input.playing,
          smoothPx + ambient.driftX,
          smoothPy + ambient.driftY,
        );
      } else if (input.trackId === 'custom6') {
        drawEdgeOfGroundDirectorOverlay(
          ctx,
          width,
          height,
          input.songTimeSec,
          input.timeSec,
          reactiveBassSignal,
          liveKick,
          input.playing,
          smoothPx + ambient.driftX,
          smoothPy + ambient.driftY,
          qualityOpts.particleScale,
        );
      }
      drawAtmosphere(
        ctx,
        beat.particles,
        ambient,
        input.timeSec,
        smoothPx + ambient.driftX,
      );
    }

    drawParticles(
      ctx,
      beat.particles,
      beat.particleDensity * qualityOpts.particleScale,
      dt,
      input.timeSec,
      reactiveBassSignal,
      smoothPx + ambient.driftX,
      smoothPy + ambient.driftY,
    );
    ctx.restore();

    const heavyPostFx = qualityOpts.enableAtmosphere && qualityOpts.enableHeavyPostFx !== false;

    if (heavyPostFx) {
      drawStoryCinemaOpticalSuite(
        ctx,
        storyFilter,
        input.timeSec,
        reactiveBassSignal,
        smoothPx + ambient.driftX,
        smoothPy + ambient.driftY,
        reactiveOptics,
      );
    }

    const outerR = Math.hypot(width, height) * 0.62;
    const vigSprite = getRadialOverlaySprite('vignette');
    if (vigSprite) {
      ctx.save();
      ctx.globalAlpha = clamp(beat.vignetteStrength, 0.25, 0.80);
      ctx.drawImage(vigSprite, 0, 0, width, height);
      ctx.restore();
    }

    if (smoothScrim > 0.01) {
      const scrimSprite = getRadialOverlaySprite('scrim');
      if (scrimSprite) {
        ctx.save();
        ctx.globalAlpha = clamp(smoothScrim, 0, 1);
        ctx.drawImage(scrimSprite, 0, 0, width, height);
        ctx.restore();
      }
    }

    if (input.trackId === 'carousel' && input.deadProgress > 0.05 && input.songTimeSec < 212) {
      ctx.fillStyle = `rgba(148, 38, 72, ${(0.10 * input.deadProgress).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
    }

    // Capture a single shared 1/4-res optical snapshot when both Lens Optics and Pro-Mist Halation are active
    // so we cut full-Retina canvas readbacks in half while preserving 100% identical bilinear optical output!
    const runLensOptics =
      renderMode !== 'headless' &&
      heavyPostFx &&
      (cinemaOptics.fieldCurvatureAlpha > 0.02 || cinemaOptics.rackFocusAlpha > 0.02);
    const totalProMistAlpha = clamp(storyFilter.proMistAlpha + reactiveOptics.proMistAdd, 0, 0.62);
    const runProMist = heavyPostFx && totalProMistAlpha >= 0.025;
    const sharedPostSample = runLensOptics && runProMist ? captureSharedQuarterFrame() : null;

    // Cinema Lens Optics: Peripheral Anamorphic Field-Curvature Softness + Smooth Scene Rack-Focus Pull
    if (runLensOptics) {
      applyCinemaLensOpticsPass(ctx, canvas, cinemaOptics, sharedPostSample);
    }

    // True Highlight-Extracted Black Pro-Mist 1/4 & 35mm Halation Bloom (audio treble & supernova coupled!)
    if (runProMist) {
      applyProMistHalationPass(ctx, totalProMistAlpha, storyFilter.proMistColor, sharedPostSample);
    }

    // Cinema Film Finish: Split-Tone Shadows/Highlights, Matte Film Black Lift, Temp, Lens Falloff & 24fps 35mm Grain
    if (heavyPostFx) {
      applySplitToneAndFilmFinishPass(ctx, storyFilter, input.timeSec);
    }

    // Real Pixel-Buffer Optical Echo / Phosphor Motion Trail (active in BOTH 2D Story & 3D Theater canvas!)
    if (heavyPostFx && reactiveOptics.echoTrailAlpha > 0.015) {
      applyOpticalEchoTrailPass(
        ctx,
        canvas,
        reactiveOptics.echoTrailAlpha,
        0.012 + steppedCam.radialZoomBlur * 0.032,
        reactiveShiftX * 0.35 * dpr,
      );
    } else if (!heavyPostFx || reactiveOptics.echoTrailAlpha <= 0.015) {
      resetOpticalEchoBuffer();
    }

    // Real Pixel-Buffer Radial Zoom-Blur & Ultra-Wide Anamorphic Radial Dispersion (active in BOTH 2D & 3D Theater!)
    if (heavyPostFx && steppedCam.radialZoomBlur > 0.03) {
      applyRadialZoomBlurPass(ctx, canvas, steppedCam.radialZoomBlur);
    }

    // True pixel-buffer VHS magnetic head-tracking S-wave shear & bottom head-switching skew (audio snare/drop/spam coupled!)
    const totalVhsShear = clamp(storyFilter.vhsTrackBandAlpha + steppedCam.vhsShearAdd + custom3ExtraVhs, 0, 1);
    if (heavyPostFx && totalVhsShear > 0.03) {
      applyTrueVhsTrackingWarp(ctx, canvas, input.timeSec, totalVhsShear);
    }

    // True optical RGB prism split + real pixel-slice displacement (audio kick/snare/drop/drum-spam coupled!)
    const totalRgbSplit = clamp(
      storyFilter.rgbSplitPx + steppedCam.rgbSplitAddPx + custom3ExtraChroma,
      0,
      input.trackId === 'custom3' ? 14 : 24,
    );
    if (heavyPostFx && totalRgbSplit >= 1.5) {
      applyOpticalRgbPrismPass(
        ctx,
        totalRgbSplit,
        clamp(totalRgbSplit / 16, 0.08, 0.72),
        custom3SpamStep > 0
          ? custom3SpamStep
          : Math.floor(input.songTimeSec * (reactiveOptics.extremePhase === 'extratone-singularity' ? 16 : 10)),
      );
    }

    // Photographic Optical Shutter Overexposure / Supernova Bloom Veil on major drop ignitions
    if (heavyPostFx && reactiveOptics.exposureFlash > 0.04) {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'screen';
      const flashG = ctx.createRadialGradient(cx, cy, 0, cx, cy, outerR * 1.05);
      flashG.addColorStop(0, `rgba(248, 252, 255, ${(reactiveOptics.exposureFlash * 0.26).toFixed(3)})`);
      flashG.addColorStop(0.55, hexToRgba(storyFilter.halationColor, reactiveOptics.exposureFlash * 0.20));
      flashG.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = flashG;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    ctx.restore();
  };

  const setRenderMode = (nextMode: StoryDioramaRenderMode) => {
    renderMode = nextMode;
    enabled = nextMode !== 'off';
    container.style.display = nextMode === 'visible' ? '' : 'none';
    if (enabled) {
      resize();
    }
  };

  const setEnabled = (nextEnabled: boolean) => {
    setRenderMode(nextEnabled ? 'visible' : 'off');
  };

  const dispose = () => {
    disposed = true;
    window.removeEventListener('resize', resize);
    if (canvas.parentNode === container) {
      container.removeChild(canvas);
    }
    bokehSpriteCache.clear();
    hexRgbCache.clear();
    vignetteSpriteCanvas = null;
    centerScrimSpriteCanvas = null;
    lensFalloffSpriteCanvas = null;
    sharedQuarterCanvas = null;
    sharedQuarterCtx = null;
    prismSrcCanvas = null;
    prismSrcCtx = null;
    prismTintCanvas = null;
    prismTintCtx = null;
    mistSrcCanvas = null;
    mistSrcCtx = null;
    filmGrainPatterns = null;
    loader.dispose();
  };

  const setQualityOptions = (opts: StoryDioramaQualityOptions) => {
    qualityOpts = {
      maxDpr: clamp(opts.maxDpr, 0.75, 2),
      particleScale: clamp(opts.particleScale, 0.2, 1),
      enableAtmosphere: Boolean(opts.enableAtmosphere),
      enableHeavyPostFx: opts.enableHeavyPostFx !== false,
    };
    resize();
  };

  return {
    update,
    setEnabled,
    setRenderMode,
    getCanvas: () => canvas,
    setQualityOptions,
    getCurrentLocation: () => currentMeta,
    dispose,
  };
}
