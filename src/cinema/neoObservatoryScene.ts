import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import type { ActNumber, CameraBlockingState, VolumetricSweepState } from './director';
import {
  computeBulletTimeScale,
  computeCameraOrbitRig,
  createBulletTimeShards,
  evaluateBulletTimeShard,
  stepDoubleDamped,
  stepDoubleDampedAngle,
  type CameraPresetMode,
  type CinemaFilterMode,
  type DoubleDampChannel,
  type ResolvedShotId,
} from './carousel3dMath';

import {
  computeOrbitalExplosionCamera,
  computeOrbitalExplosionState,
  createOrbitalExplosion3DScene,
} from './orbitalExplosion3d';
import {
  createCutOpticalImpulseState,
  stepCutOpticalImpulse,
  triggerCutOpticalImpulse,
  type FreeDragOrbitOffset,
} from './orbitalCinemaCraft';
import {
  computeSpatialTheaterCamera,
  createSpatialCanvasTheater3D,
} from './spatialCanvasTheater3d';
import { createSpatialLyrics3D } from './spatialLyrics3d';
import { createIntroToRuin3DScene } from './introToRuin3d';
import { computeIntroToRuin3DCamera, type RuinCameraMode } from './introToRuin3dMath';
import { createRequestScheduler } from './requestQueue';
import type { StoryFilterMode } from './storyDiorama';
import { computeCinema3DReactiveOptics, type Cinema3DReactiveOpticsResult } from './cinema3dOptics';
import { createCinema3DOverlayRenderer } from './cinema3dOverlayRenderer';
import { resolvePianoFlashbackFrame } from './pianoFlashbackReel';

export interface Carousel3DFrameInput {
  act: ActNumber;
  trackId?: CinemaTrackId;
  filterMode: CinemaFilterMode;
  /** Unified 2D/3D Look film stock preset from the HUD Look selector */
  storyFilterMode?: StoryFilterMode;
  filterIntensity?: number;
  enableOpticalGlow?: boolean;
  enableAnalogFx?: boolean;
  halation?: number;
  grain?: number;
  warmth?: number;
  fade?: number;
  bypass?: boolean;
  cameraMode?: CameraPresetMode;
  timeSec: number;
  songTimeSec?: number;
  bass: number;
  mid?: number;
  treble?: number;
  beatPulse?: number;
  kickImpulse?: number;
  kickFired?: boolean;
  kickCount?: number;
  snareImpulse?: number;
  snareFired?: boolean;
  dropImpact?: number;
  minigunHeat?: number;
  playing?: boolean;
  deadProgress: number;
  parallaxX: number;
  parallaxY: number;
  isClimaxCut: boolean;
  filmBurnFlash: number;
  windUpFactor: number;
  blocking: CameraBlockingState;
  volumetric: VolumetricSweepState;
  /** Live headless 2.5D Story Diorama canvas to project inside the 3D Spatial Canvas Sanctuary */
  storyCanvas?: HTMLCanvasElement | null;
  /** Monotonic version bumped whenever storyCanvas renders a fresh frame */
  storyVersion?: number;
  /** Live compact offscreen Jizura kinetic lyric canvas projected as true 3D spatial planes */
  lyricCanvas?: HTMLCanvasElement | null;
  /** Live Jizura deep echo lyric canvas (unused in 3D mode to avoid redundant GPU uploads) */
  lyricBackCanvas?: HTMLCanvasElement | null;
  /** True when at least one lyric group or refusal stamp is currently painted onto lyricCanvas */
  hasActiveLyrics?: boolean;
  /** Monotonic version bumped only when lyricCanvas is actually repainted */
  lyricVersion?: number;
  /** Interactive 360° free-drag camera orbit offset (active on Ep.Custom 2 open-canvas drag) */
  dragOrbit?: FreeDragOrbitOffset | null;
  /** Interactive Ep.Custom 3 Hold-to-Inspect blend (0..1) & normalized pointer horizon X */
  inspectFocus?: number;
  pointerX?: number;
  pointerActive?: boolean;
  /** Interactive Ep.Custom 4 Boss Altar lightning surge (0..1) & expanding shockwave wave (0..1) */
  altarSurge?: number;
  altarPulseWave?: number;
}

export interface Carousel3DQualityOptions {
  max3dDpr: number;
  enablePostFx3d: boolean;
  particleScale: number;
  corridorFrameCount: number;
}

export interface Carousel3DTelemetry {
  shotId: ResolvedShotId;
  lyricTiltXDeg: number;
  lyricTiltYDeg: number;
}

export interface Carousel3DController {
  updateState(next: Carousel3DFrameInput): void;
  setQualityOptions?(opts: Carousel3DQualityOptions): void;
  triggerFractureImpulse(strength?: number): void;
  triggerJumpBlur?(strength?: number): void;
  setEnabled(enabled: boolean): void;
  isEnabled(): boolean;
  isSoftwareRenderer(): boolean;
  getTelemetry(): Carousel3DTelemetry;
  captureFrameCanvas?(): HTMLCanvasElement | null;
  resize(width: number, height: number): void;
  dispose(): void;
}
import {
  computeNeoDeadCollapse,
  computeNeoStageState,
  NEO_CELESTIAL_MOON_URL,
  NEO_MEMORY_PLATES,
  NEO_SHARD_GLITCH_URLS,
  type CinemaTrackId,
  type NeoStageState,
} from './neoStory';

const Neo35mmShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uHalation: { value: 0.28 },
    uFlare: { value: 0.24 },
    uGrain: { value: 0.048 },
    uChromatic: { value: 0.0014 },
    uVignette: { value: 0.42 },
    uBarrel: { value: 0.028 },
    uDesat: { value: 0.06 },
    uJumpBlur: { value: 0.0 },
    uTint: { value: new THREE.Vector3(1.03, 0.99, 0.94) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uHalation;
    uniform float uFlare;
    uniform float uGrain;
    uniform float uChromatic;
    uniform float uVignette;
    uniform float uBarrel;
    uniform float uDesat;
    uniform float uJumpBlur;
    uniform vec3 uTint;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    vec2 barrelUv(vec2 uv, float k) {
      vec2 d = uv - 0.5;
      float r2 = dot(d, d);
      return 0.5 + d * (1.0 + k * r2);
    }

    vec3 acesFilmicToneMap(vec3 x) {
      const float a = 2.51;
      const float b = 0.03;
      const float c = 2.43;
      const float d = 0.59;
      const float e = 0.14;
      return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
    }

    void main() {
      vec2 uv = barrelUv(vUv, uBarrel + uJumpBlur * 0.045);
      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
        gl_FragColor = vec4(0.015, 0.015, 0.022, 1.0);
        return;
      }

      vec2 centered = uv - 0.5;
      float dist = length(centered);
      vec2 chromaDir = centered * (uChromatic + uJumpBlur * 0.0085) * (0.45 + dist * 1.4);

      float r = texture2D(tDiffuse, clamp(uv - chromaDir, 0.001, 0.999)).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, clamp(uv + chromaDir, 0.001, 0.999)).b;
      vec3 col = vec3(r, g, b);

      // Cinematic Camera Jump-Blur (5-tap radial optical whip blur during dead collapse & cuts)
      if (uJumpBlur > 0.01) {
        vec2 radialStep = centered * uJumpBlur * 0.036;
        vec3 blurAccum = col * 0.34;
        blurAccum += texture2D(tDiffuse, clamp(uv - radialStep * 0.65, 0.001, 0.999)).rgb * 0.22;
        blurAccum += texture2D(tDiffuse, clamp(uv + radialStep * 0.65, 0.001, 0.999)).rgb * 0.22;
        blurAccum += texture2D(tDiffuse, clamp(uv - radialStep * 1.35, 0.001, 0.999)).rgb * 0.11;
        blurAccum += texture2D(tDiffuse, clamp(uv + radialStep * 1.35, 0.001, 0.999)).rgb * 0.11;
        col = mix(col, blurAccum, clamp(uJumpBlur * 0.95, 0.0, 0.92));
      }

      // 1. Horizontal Anamorphic Cinema Lens Flare Streak
      vec3 streak = vec3(0.0);
      streak += texture2D(tDiffuse, clamp(uv + vec2(0.014, 0.0), 0.001, 0.999)).rgb * 0.30;
      streak += texture2D(tDiffuse, clamp(uv - vec2(0.014, 0.0), 0.001, 0.999)).rgb * 0.30;
      streak += texture2D(tDiffuse, clamp(uv + vec2(0.032, 0.0), 0.001, 0.999)).rgb * 0.20;
      streak += texture2D(tDiffuse, clamp(uv - vec2(0.032, 0.0), 0.001, 0.999)).rgb * 0.20;
      float streakLuma = dot(streak, vec3(0.299, 0.587, 0.114));
      float flareMask = smoothstep(0.62, 0.98, streakLuma);
      col += streak * flareMask * uFlare * vec3(1.08, 0.88, 0.76);

      // 2. True Radial 4-Tap 35mm Film-Base Red-Amber Emulsion Halation Scatter
      vec3 halTap = vec3(0.0);
      halTap += texture2D(tDiffuse, clamp(uv + vec2(0.009, 0.012), 0.001, 0.999)).rgb * 0.25;
      halTap += texture2D(tDiffuse, clamp(uv + vec2(-0.009, 0.012), 0.001, 0.999)).rgb * 0.25;
      halTap += texture2D(tDiffuse, clamp(uv + vec2(0.009, -0.012), 0.001, 0.999)).rgb * 0.25;
      halTap += texture2D(tDiffuse, clamp(uv + vec2(-0.009, -0.012), 0.001, 0.999)).rgb * 0.25;
      float halLuma = dot(halTap, vec3(0.299, 0.587, 0.114));
      float halMask = smoothstep(0.66, 0.98, halLuma);
      col += vec3(1.0, 0.34, 0.22) * halMask * uHalation * 0.28;

      // 3. Cinema Split-Tone Harmony (cool midnight shadows, warm ivory highlights) + ACES Filmic Shoulder
      col *= uTint;
      float preLuma = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 shadowLift = vec3(0.012, 0.011, 0.026) * (1.0 - smoothstep(0.0, 0.34, preLuma));
      vec3 highWarm = vec3(1.02, 1.00, 0.96);
      col = mix(col + shadowLift, col * highWarm, smoothstep(0.45, 0.95, preLuma));
      col = mix(col, acesFilmicToneMap(col * 1.02), 0.45);

      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, vec3(luma), uDesat);

      // 4. Authentic 24fps Luminance-Weighted Silver-Halide Film Grain (richest in midtones!)
      float frame24 = floor(uTime * 24.0);
      float grainSample = hash12(uv * vec2(780.0, 440.0) + vec2(fract(frame24 * 0.173), fract(frame24 * 0.317))) - 0.5;
      float midtoneWeight = 0.25 + 0.75 * clamp(4.0 * luma * (1.0 - luma), 0.0, 1.0);
      col += grainSample * uGrain * midtoneWeight;

      float vig = smoothstep(0.95, 0.24, dist * (1.0 + uVignette * 0.65));
      col *= mix(1.0 - uVignette * 0.72, 1.0, vig);

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Generates procedural celestial star-chart & astrolabe meridian dial for the observatory floor.
 */
function createStarChartFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, size * 0.5);
  bg.addColorStop(0, '#13141c');
  bg.addColorStop(0.55, '#0b0c12');
  bg.addColorStop(1, '#060609');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Concentric orbital circles
  for (const [r, alpha] of [
    [68, 0.34],
    [130, 0.28],
    [192, 0.42],
    [236, 0.52],
  ] as const) {
    ctx.strokeStyle = `rgba(198, 174, 132, ${alpha})`;
    ctx.lineWidth = r === 236 ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Degree meridian ticks + constellation crosshairs
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const major = i % 6 === 0;
    ctx.strokeStyle = major ? 'rgba(222, 198, 152, 0.45)' : 'rgba(191, 167, 122, 0.16)';
    ctx.lineWidth = major ? 1.8 : 0.9;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (major ? 46 : 194), cy + Math.sin(a) * (major ? 46 : 194));
    ctx.lineTo(cx + Math.cos(a) * 236, cy + Math.sin(a) * 236);
    ctx.stroke();
  }

  // Subtle constellation nodes on the dial
  const nodes: [number, number][] = [
    [cx - 88, cy - 64],
    [cx - 32, cy - 110],
    [cx + 54, cy - 82],
    [cx + 112, cy - 18],
    [cx + 76, cy + 78],
    [cx - 48, cy + 96],
    [cx - 118, cy + 28],
  ];
  ctx.strokeStyle = 'rgba(182, 206, 228, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  nodes.forEach(([nx, ny], idx) => {
    if (idx === 0) ctx.moveTo(nx, ny);
    else ctx.lineTo(nx, ny);
  });
  ctx.closePath();
  ctx.stroke();

  for (const [nx, ny] of nodes) {
    ctx.fillStyle = 'rgba(242, 232, 208, 0.75)';
    ctx.beginPath();
    ctx.arc(nx, ny, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a fallback stylized memory glass texture before/if an image texture loads.
 */
function createMemoryPlaceholderTexture(label: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 256, 160);
  grad.addColorStop(0, '#181620');
  grad.addColorStop(1, '#0d0d14');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = 'rgba(191,167,122,0.35)';
  ctx.strokeRect(8, 8, 240, 144);
  ctx.fillStyle = 'rgba(230,225,214,0.45)';
  ctx.font = '12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, 128, 84);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createNeoObservatoryScene(
  container: HTMLElement,
  initialTrackId: CinemaTrackId = 'carousel',
): Carousel3DController {
  const isSoftwareGl = detectSoftwareWebGL();
  let width = Math.max(320, container.clientWidth || window.innerWidth);
  let height = Math.max(240, container.clientHeight || window.innerHeight);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(width, height, false);
  renderer.shadowMap.enabled = false;
  renderer.domElement.className = 'carousel-3d-canvas neo-3d-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  container.appendChild(renderer.domElement);

  // Unified 2D-parity 35mm cinema optical overlay canvas (Pro-Mist, light leaks, beat anamorphic flares, VHS, grain, vignette)
  const opticsOverlay = createCinema3DOverlayRenderer(container);
  let applied3dCssFilter = '';
  let smoothBeatFovPunch = 0;
  let smoothBeatRollKick = 0;

  const applyUnified3DCinemaOptics = (
    inp: Carousel3DFrameInput,
    dt: number,
    opts: {
      sceneFlash?: number;
      sceneGlitch?: number;
      sceneOverdrive?: number;
      sceneBlackout?: number;
      sceneMonochrome?: number;
      ambientOnly?: boolean;
      spatialTheater?: boolean;
      extraBloom?: number;
      extraJumpBlur?: number;
      extraFlare?: number;
      extraChromatic?: number;
    } = {},
  ): Cinema3DReactiveOpticsResult => {
    const optics = computeCinema3DReactiveOptics({
      trackId: inp.trackId ?? 'carousel',
      act: inp.act,
      songTimeSec: inp.songTimeSec ?? inp.timeSec,
      timeSec: inp.timeSec,
      playing: inp.playing ?? true,
      bass: inp.bass,
      mid: inp.mid,
      treble: inp.treble,
      beatPulse: inp.beatPulse,
      kickImpulse: inp.kickImpulse,
      kickFired: inp.kickFired,
      kickCount: inp.kickCount,
      snareImpulse: inp.snareImpulse,
      snareFired: inp.snareFired,
      dropImpact: inp.dropImpact,
      minigunHeat: inp.minigunHeat,
      deadProgress: inp.deadProgress,
      isClimaxCut: inp.isClimaxCut,
      filterMode: inp.storyFilterMode ?? 'auto',
      filterIntensity: inp.filterIntensity,
      enableOpticalGlow: inp.enableOpticalGlow,
      enableAnalogFx: inp.enableAnalogFx,
      halation: inp.halation,
      grain: inp.grain,
      warmth: inp.warmth,
      fade: inp.fade,
      bypass: inp.bypass,
      sceneFlash: opts.sceneFlash,
      sceneGlitch: opts.sceneGlitch,
      sceneOverdrive: opts.sceneOverdrive,
      sceneBlackout: opts.sceneBlackout,
      sceneMonochrome: opts.sceneMonochrome,
      spatialTheater: opts.spatialTheater,
    });

    smoothBeatFovPunch = THREE.MathUtils.damp(smoothBeatFovPunch, optics.fovPunchDeg, 10.5, dt);
    smoothBeatRollKick = THREE.MathUtils.damp(smoothBeatRollKick, optics.rollKickRad, 7.5, dt);

    // Quantized SVG 35mm Film Stock LUT + reactive contrast/exposure/negative flash on WebGL canvas
    const targetCss = opts.ambientOnly ? 'none' : optics.cssFilter;
    if (applied3dCssFilter !== targetCss) {
      applied3dCssFilter = targetCss;
      renderer.domElement.style.filter = targetCss;
    }

    // Sync hardware WebGL EffectComposer shader & UnrealBloomPass with the active Look preset + audio!
    if (filmPass && bloomPass) {
      if (opts.ambientOnly) {
        filmPass.uniforms.uTime.value = inp.timeSec;
        filmPass.uniforms.uHalation.value = 0.05;
        filmPass.uniforms.uFlare.value = 0.04;
        filmPass.uniforms.uGrain.value = 0.008;
        filmPass.uniforms.uChromatic.value = 0.00025 + (opts.extraChromatic ?? 0);
        filmPass.uniforms.uVignette.value = 0.16;
        filmPass.uniforms.uBarrel.value = 0.006;
        filmPass.uniforms.uDesat.value = 0.0;
        filmPass.uniforms.uJumpBlur.value = opts.extraJumpBlur ?? 0;
        filmPass.uniforms.uTint.value.set(1.0, 1.0, 1.0);
        bloomPass.threshold = THREE.MathUtils.damp(bloomPass.threshold, 0.80, 5.0, dt);
        bloomPass.radius = 0.48;
        bloomPass.strength = 0.24 + inp.bass * 0.12;
      } else {
        const s = optics.shader;
        filmPass.uniforms.uTime.value = inp.timeSec;
        filmPass.uniforms.uHalation.value = s.halation;
        filmPass.uniforms.uFlare.value = Math.min(0.85, s.flare + (opts.extraFlare ?? 0));
        filmPass.uniforms.uGrain.value = s.grain;
        filmPass.uniforms.uChromatic.value = Math.min(0.012, s.chromatic + (opts.extraChromatic ?? 0));
        filmPass.uniforms.uVignette.value = s.vignette;
        filmPass.uniforms.uBarrel.value = s.barrel;
        filmPass.uniforms.uDesat.value = s.desat;
        filmPass.uniforms.uJumpBlur.value = Math.min(1.25, s.jumpBlur + (opts.extraJumpBlur ?? 0));
        filmPass.uniforms.uTint.value.set(s.tintRgb[0], s.tintRgb[1], s.tintRgb[2]);
        bloomPass.threshold = THREE.MathUtils.damp(bloomPass.threshold, s.bloomThreshold, 5.5, dt);
        bloomPass.radius = s.bloomRadius;
        const maxBloomStrength = opts.spatialTheater ? 0.30 : 1.05;
        bloomPass.strength = Math.min(maxBloomStrength, s.bloomStrength + (opts.extraBloom ?? 0));
      }
    }

    // Render lightweight half-res screen-space optical suite (active on ALL GPUs & software WebGL!)
    opticsOverlay.render(
      optics.overlay,
      inp.timeSec,
      inp.bass,
      inp.parallaxX,
      inp.parallaxY,
      Boolean(opts.ambientOnly),
    );

    return optics;
  };

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050609);
  scene.fog = new THREE.FogExp2(0x050609, 0.036);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmremGenerator.dispose();

  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 340);
  camera.position.set(0, 0.65, 10.4);
  camera.lookAt(0, 0.14, -0.5);

  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTexs: THREE.Texture[] = [envTex];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposableTexs.push(t);
    return t;
  };

  // Throttled texture loader cache (max 2 concurrent, polite spacing, timeout-safe, lazy tier loading)
  const texScheduler = createRequestScheduler({
    maxConcurrency: 2,
    minSpacingMs: 140,
  });
  const activeImages = new Set<HTMLImageElement>();
  const textureCache = new Map<string, THREE.Texture>();
  const textureAspectListeners = new Map<string, Array<(tex: THREE.Texture) => void>>();
  let disposed = false;

  const loadCachedTexture = (
    url: string,
    onReady?: (tex: THREE.Texture) => void,
    priority: 'high' | 'low' = 'high',
  ): THREE.Texture => {
    const existing = textureCache.get(url);
    if (existing) {
      const img = existing.image as { naturalWidth?: number; width?: number } | undefined;
      if (onReady && img && (img.naturalWidth || img.width)) {
        onReady(existing);
      } else if (onReady) {
        const list = textureAspectListeners.get(url) ?? [];
        list.push(onReady);
        textureAspectListeners.set(url, list);
      }
      return existing;
    }
    if (onReady) {
      textureAspectListeners.set(url, [onReady]);
    }
    const tex = new THREE.Texture();
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    textureCache.set(url, tex);
    trackTex(tex);

    texScheduler.enqueue(
      url,
      (done) => {
        if (disposed) {
          done();
          return;
        }
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.decoding = 'async';
        activeImages.add(img);
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timeoutId);
          img.onload = null;
          img.onerror = null;
          activeImages.delete(img);
          done();
        };
        const timeoutId = window.setTimeout(() => {
          img.src = '';
          textureAspectListeners.delete(url);
          finish();
        }, 12000);
        img.onload = () => {
          if (!disposed) {
            tex.image = img;
            tex.needsUpdate = true;
            const listeners = textureAspectListeners.get(url);
            if (listeners) {
              for (const cb of listeners) cb(tex);
              textureAspectListeners.delete(url);
            }
          }
          finish();
        };
        img.onerror = () => {
          textureAspectListeners.delete(url);
          finish();
        };
        img.src = url;
      },
      priority,
    );
    return tex;
  };

  // Preload celestial moon upfront; memory plate tiers load lazily for the active tier only
  const moonTex = loadCachedTexture(
    NEO_CELESTIAL_MOON_URL,
    undefined,
    'high',
  );

  // Materials
  const starChartTex = trackTex(createStarChartFloorTexture(maxAnisotropy));

  const astrolabeBrassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc5a46e,
      metalness: 0.9,
      roughness: 0.24,
      envMapIntensity: 1.25,
    }),
  );
  const obsidianTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b1d26,
      metalness: 0.65,
      roughness: 0.44,
      envMapIntensity: 0.95,
    }),
  );
  const plateFrameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc9ab76,
      metalness: 0.86,
      roughness: 0.26,
      emissive: new THREE.Color(0x2a2015),
      emissiveIntensity: 0.45,
    }),
  );
  const beaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff2dc,
      emissive: new THREE.Color(0xffe0a8),
      emissiveIntensity: 1.65,
      roughness: 0.16,
      metalness: 0.05,
    }),
  );

  // =========================================================================
  // 1) DEEP CELESTIAL MOON / SUPERNOVA CORE (The Capital · 1st Calamity)
  // =========================================================================
  const celestialGroup = new THREE.Group();
  celestialGroup.position.set(0, 1.35, -9.8);
  scene.add(celestialGroup);

  // Circular billboarded Moon disc so the full moon.jpg photograph renders crisply with zero sphere UV seam
  const moonMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: moonTex,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const moonMesh = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(2.72, 64)), moonMat);
  celestialGroup.add(moonMesh);

  // Subtle dark eclipse backing disc directly behind moon to block stars from shining through it
  const moonOcclusion = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(2.42, 48)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0x050609 })),
  );
  moonOcclusion.position.z = -0.04;
  celestialGroup.add(moonOcclusion);

  // Volumetric Fresnel Supernova Corona Shell around the celestial body
  const coronaMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0xc9a976) },
        uIntensity: { value: 0.22 },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uIntensity;
        uniform float uTime;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float fresnel = pow(1.0 - max(0.0, dot(vNormal, vViewDir)), 2.8);
          float pulse = 0.86 + 0.14 * sin(uTime * 2.4 + vNormal.y * 5.0);
          float alpha = clamp(fresnel * uIntensity * pulse * 1.65, 0.0, 0.92);
          gl_FragColor = vec4(uColor * (1.2 + uIntensity * 0.85), alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
    }),
  );
  const coronaMesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(3.05, 32, 32)), coronaMat);
  celestialGroup.add(coronaMesh);

  // Planetary Orbital Debris Ring around the Moon/Earth
  const planetRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(3.75, 0.032, 10, 84)),
    astrolabeBrassMat,
  );
  planetRing.rotation.x = Math.PI * 0.42;
  planetRing.rotation.y = 0.28;
  celestialGroup.add(planetRing);

  // =========================================================================
  // 2) OBSERVATORY STAGE ROOT & GROUNDED STAR-CHART FLOOR DIAL
  // =========================================================================
  const stageRoot = new THREE.Group();
  stageRoot.position.set(0, -0.25, -0.8);
  scene.add(stageRoot);

  const floorDial = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(10.5, 64)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: starChartTex,
        color: 0xffffff,
        roughness: 0.68,
        metalness: 0.22,
      }),
    ),
  );
  floorDial.rotation.x = -Math.PI / 2;
  floorDial.position.y = -3.35;
  stageRoot.add(floorDial);

  const floorOuterRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(6.8, 0.036, 10, 96)),
    obsidianTrimMat,
  );
  floorOuterRim.rotation.x = Math.PI / 2;
  floorOuterRim.position.y = -3.32;
  stageRoot.add(floorOuterRim);

  // =========================================================================
  // 3) COMPOSITE 3-AXIS CELESTIAL ASTROLABE ("ROUND & ROUND" METAPHOR)
  // =========================================================================
  const astrolabeRoot = new THREE.Group();
  stageRoot.add(astrolabeRoot);

  // Inner Equatorial Armillary Ring + 12 Constellation Node Beacons
  const innerRingGroup = new THREE.Group();
  astrolabeRoot.add(innerRingGroup);

  const innerBand = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(3.35, 0.045, 14, 96)),
    astrolabeBrassMat,
  );
  innerBand.rotation.x = Math.PI / 2;
  innerRingGroup.add(innerBand);

  const innerRail = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(3.18, 0.022, 10, 96)),
    obsidianTrimMat,
  );
  innerRail.rotation.x = Math.PI / 2;
  innerRingGroup.add(innerRail);

  const NODE_COUNT = 12;
  const nodeGeo = trackGeo(new THREE.OctahedronGeometry(0.072, 0));
  const nodeInstanced = new THREE.InstancedMesh(nodeGeo, beaconMat, NODE_COUNT);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < NODE_COUNT; i++) {
    const a = (i / NODE_COUNT) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 3.35, 0, Math.sin(a) * 3.35);
    dummy.rotation.set(0, a, Math.PI / 4);
    dummy.scale.setScalar(i % 3 === 0 ? 1.25 : 0.82);
    dummy.updateMatrix();
    nodeInstanced.setMatrixAt(i, dummy.matrix);
  }
  nodeInstanced.instanceMatrix.needsUpdate = true;
  nodeInstanced.computeBoundingSphere();
  innerRingGroup.add(nodeInstanced);

  // Outer Counter-Rotating Meridian Ring + Cardinal Finials
  const outerRingGroup = new THREE.Group();
  astrolabeRoot.add(outerRingGroup);

  const outerBand = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(5.15, 0.052, 14, 112)),
    astrolabeBrassMat,
  );
  outerBand.rotation.x = Math.PI / 2;
  outerRingGroup.add(outerBand);

  const meridianArc = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(5.15, 0.026, 10, 112)),
    obsidianTrimMat,
  );
  meridianArc.rotation.y = Math.PI / 4;
  meridianArc.rotation.x = 0.52;
  outerRingGroup.add(meridianArc);

  const finialGeo = trackGeo(new THREE.ConeGeometry(0.085, 0.42, 8));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const finial = new THREE.Mesh(finialGeo, astrolabeBrassMat);
    finial.position.set(Math.cos(a) * 5.38, 0, Math.sin(a) * 5.38);
    finial.rotation.z = -Math.PI / 2;
    finial.rotation.y = -a;
    outerRingGroup.add(finial);
  }

  // =========================================================================
  // 4) 8 FLOATING 3D MEMORY GLASS PLATES (VN_Story_CGs ORBITING RING)
  // =========================================================================
  const memoryOrbitGroup = new THREE.Group();
  stageRoot.add(memoryOrbitGroup);

  const plateH = 1.24;
  const baseAspect = 16 / 9;
  const plateW = plateH * baseAspect;
  const frameThick = 0.042;
  const frameDepth = 0.042;
  const plateGeo = trackGeo(new THREE.PlaneGeometry(plateW, plateH));
  const unitBarGeo = trackGeo(new THREE.BoxGeometry(1, frameThick, frameDepth));
  const sideBarGeo = trackGeo(new THREE.BoxGeometry(frameThick, plateH, frameDepth));

  interface MemoryPlateRig {
    group: THREE.Group;
    artMesh: THREE.Mesh;
    artMat: THREE.MeshBasicMaterial;
    topBar: THREE.Mesh;
    botBar: THREE.Mesh;
    leftBar: THREE.Mesh;
    rightBar: THREE.Mesh;
    spec: (typeof NEO_MEMORY_PLATES)[number];
    baseAngle: number;
    baseY: number;
    orbitRadius: number;
    phase: number;
  }

  const fitPlateToTexture = (rig: MemoryPlateRig, tex: THREE.Texture) => {
    const img = tex.image as { naturalWidth?: number; naturalHeight?: number; width?: number; height?: number } | undefined;
    const nw = img?.naturalWidth || img?.width || 0;
    const nh = img?.naturalHeight || img?.height || 0;
    if (nw <= 0 || nh <= 0) return;
    const aspect = THREE.MathUtils.clamp(nw / nh, 0.55, 2.35);
    const targetW = plateH * aspect;
    rig.artMesh.scale.set(targetW / plateW, 1, 1);
    const barSpan = targetW + frameThick * 2;
    rig.topBar.scale.set(barSpan, 1, 1);
    rig.botBar.scale.set(barSpan, 1, 1);
    const halfX = (targetW + frameThick) * 0.5;
    rig.leftBar.position.x = -halfX;
    rig.rightBar.position.x = halfX;
  };

  const plateRigs: MemoryPlateRig[] = [];
  const PLATE_COUNT = NEO_MEMORY_PLATES.length;

  for (let i = 0; i < PLATE_COUNT; i++) {
    const spec = NEO_MEMORY_PLATES[i];
    const angle = (i / PLATE_COUNT) * Math.PI * 2 + 0.22;
    const radius = i % 2 === 0 ? 4.38 : 4.76;
    const baseY = i % 2 === 0 ? 0.56 : -0.44;

    const plateGroup = new THREE.Group();
    plateGroup.position.set(Math.cos(angle) * radius, baseY, Math.sin(angle) * radius);
    // Orient glass plate tangentially outward around the memory orbit
    plateGroup.rotation.y = -angle + Math.PI / 2;

    // Open 4-bar hollow metallic bezel frame (scales dynamically to exact image aspect ratio)
    const topBar = new THREE.Mesh(unitBarGeo, plateFrameMat);
    topBar.scale.set(plateW + frameThick * 2, 1, 1);
    topBar.position.y = (plateH + frameThick) * 0.5;
    plateGroup.add(topBar);

    const botBar = new THREE.Mesh(unitBarGeo, plateFrameMat);
    botBar.scale.set(plateW + frameThick * 2, 1, 1);
    botBar.position.y = -(plateH + frameThick) * 0.5;
    plateGroup.add(botBar);

    const leftBar = new THREE.Mesh(sideBarGeo, plateFrameMat);
    leftBar.position.x = -(plateW + frameThick) * 0.5;
    plateGroup.add(leftBar);

    const rightBar = new THREE.Mesh(sideBarGeo, plateFrameMat);
    rightBar.position.x = (plateW + frameThick) * 0.5;
    plateGroup.add(rightBar);

    const placeholderTex = trackTex(createMemoryPlaceholderTexture(spec.label));
    const artMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: placeholderTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0.86,
        side: THREE.DoubleSide,
      }),
    );
    const artMesh = new THREE.Mesh(plateGeo, artMat);
    plateGroup.add(artMesh);

    memoryOrbitGroup.add(plateGroup);
    const rig: MemoryPlateRig = {
      group: plateGroup,
      artMesh,
      artMat,
      topBar,
      botBar,
      leftBar,
      rightBar,
      spec,
      baseAngle: angle,
      baseY,
      orbitRadius: radius,
      phase: i * 0.92,
    };
    const initialUrl = initialTrackId === 'huntress' ? spec.epilogueUrl : spec.warmUrl;
    const initialTex = loadCachedTexture(
      initialUrl,
      (loaded) => {
        if (rig.artMat.map === loaded) fitPlateToTexture(rig, loaded);
      },
      'high',
    );
    rig.artMat.map = initialTex;
    rig.artMat.needsUpdate = true;
    fitPlateToTexture(rig, initialTex);
    plateRigs.push(rig);
  }

  // =========================================================================
  // 5) 140 CONSTELLATION STARDUST & LILIUM PETAL MOTES (InstancedMesh)
  // =========================================================================
  const STAR_COUNT = 140;
  const starGeo = trackGeo(new THREE.OctahedronGeometry(0.026, 0));
  const starMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xebdcb8,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
  );
  const starInstanced = new THREE.InstancedMesh(starGeo, starMat, STAR_COUNT);
  starInstanced.frustumCulled = false;
  const starSeeds = Array.from({ length: STAR_COUNT }, (_, i) => {
    const t = (i * 1.6180339) % 1;
    const r = 2.2 + ((i * 0.754877) % 1) * 9.5;
    const a = t * Math.PI * 2;
    return {
      x: Math.cos(a) * r,
      y: -3.2 + ((i * 0.56984) % 1) * 7.2,
      z: Math.sin(a) * r - 1.2,
      speed: 0.08 + (i % 9) * 0.02,
      phase: i * 0.87,
      scale: 0.55 + (i % 5) * 0.28,
    };
  });
  stageRoot.add(starInstanced);

  // =========================================================================
  // 6) 54 GLITCHED-IMAGE 3D SHATTER SHARDS (36 inner + 18 surrounding perimeter)
  //    Each shard renders a live RGB-split, scanline-glitched Story CG fragment!
  // =========================================================================
  const SHARD_COUNT = 54;
  const shardShape = new THREE.Shape();
  shardShape.moveTo(0, 0.64);
  shardShape.lineTo(0.42, 0.14);
  shardShape.lineTo(0.26, -0.52);
  shardShape.lineTo(-0.38, -0.26);
  shardShape.lineTo(-0.46, 0.24);
  shardShape.closePath();

  const shardGeo = trackGeo(
    new THREE.ExtrudeGeometry(shardShape, {
      depth: 0.055,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.014,
      bevelSegments: 1,
    }),
  );
  shardGeo.center();

  // Normalize ExtrudeGeometry UVs cleanly into [0..1] so every shard samples its full Story CG tile
  const posAttr = shardGeo.attributes.position;
  const uvAttr = shardGeo.attributes.uv;
  for (let i = 0; i < posAttr.count; i++) {
    const px = posAttr.getX(i);
    const py = posAttr.getY(i);
    uvAttr.setXY(i, THREE.MathUtils.clamp((px + 0.48) / 0.96, 0, 1), THREE.MathUtils.clamp((py + 0.58) / 1.24, 0, 1));
  }
  uvAttr.needsUpdate = true;

  // Build 4x2 Story CG Glitch Atlas CanvasTexture (1024x512) populated dynamically as CGs load
  const atlasCanvas = document.createElement('canvas');
  atlasCanvas.width = 1024;
  atlasCanvas.height = 512;
  const atlasCtx = atlasCanvas.getContext('2d')!;
  atlasCtx.fillStyle = '#14131c';
  atlasCtx.fillRect(0, 0, 1024, 512);
  // Stylized glitch fallback stripes before images finish decoding
  for (let t = 0; t < 8; t++) {
    const col = t % 4;
    const row = Math.floor(t / 4);
    const grad = atlasCtx.createLinearGradient(col * 256, row * 256, (col + 1) * 256, (row + 1) * 256);
    grad.addColorStop(0, t % 2 === 0 ? '#3a1a24' : '#1b2636');
    grad.addColorStop(1, '#12121a');
    atlasCtx.fillStyle = grad;
    atlasCtx.fillRect(col * 256, row * 256, 256, 256);
  }
  const shardAtlasTex = trackTex(new THREE.CanvasTexture(atlasCanvas));
  shardAtlasTex.colorSpace = THREE.SRGBColorSpace;
  shardAtlasTex.needsUpdate = true;

  NEO_SHARD_GLITCH_URLS.forEach((url, tileIdx) => {
    const col = tileIdx % 4;
    const row = Math.floor(tileIdx / 4);
    const drawToAtlas = (tex: THREE.Texture) => {
      const img = tex.image as CanvasImageSource | undefined;
      if (!img) return;
      try {
        atlasCtx.drawImage(img, col * 256, row * 256, 256, 256);
        shardAtlasTex.needsUpdate = true;
      } catch {
        // Ignore cross-origin/incomplete draw
      }
    };
    loadCachedTexture(url, drawToAtlas, 'low');
  });

  // Per-instance tile index & glitch phase attributes (zero extra draw calls!)
  const tileIndices = new Float32Array(SHARD_COUNT);
  const shardPhases = new Float32Array(SHARD_COUNT);
  for (let i = 0; i < SHARD_COUNT; i++) {
    tileIndices[i] = i % 8;
    shardPhases[i] = i * 1.37;
  }
  shardGeo.setAttribute('aTileIndex', new THREE.InstancedBufferAttribute(tileIndices, 1));
  shardGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(shardPhases, 1));

  const shardMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: {
        uAtlas: { value: shardAtlasTex },
        uTime: { value: 0 },
        uGlitch: { value: 0.75 },
      },
      vertexShader: /* glsl */ `
        attribute float aTileIndex;
        attribute float aPhase;
        varying vec2 vUv;
        varying float vTile;
        varying float vPhase;
        varying vec3 vNormalDir;
        void main() {
          vUv = uv;
          vTile = aTileIndex;
          vPhase = aPhase;
          vNormalDir = normalize(normalMatrix * mat3(instanceMatrix) * normal);
          vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas;
        uniform float uTime;
        uniform float uGlitch;
        varying vec2 vUv;
        varying float vTile;
        varying float vPhase;
        varying vec3 vNormalDir;

        float hash1(float n) {
          return fract(sin(n) * 43758.5453);
        }

        void main() {
          float col = mod(floor(vTile + 0.5), 4.0);
          float row = floor((vTile + 0.5) / 4.0);

          // Live horizontal glitch slice tears + RGB channel split
          float sliceIdx = floor(vUv.y * 14.0);
          float tick = floor(uTime * 12.0 + vPhase);
          float tearGate = step(0.68, hash1(sliceIdx * 17.3 + tick * 3.1));
          float tearOffset = (hash1(sliceIdx * 9.7 + tick) - 0.5) * 0.18 * uGlitch * tearGate;

          vec2 localUv = vec2(clamp(vUv.x + tearOffset, 0.02, 0.98), clamp(vUv.y, 0.02, 0.98));
          vec2 tileMin = vec2(col * 0.25, (1.0 - row) * 0.5);
          vec2 tileSize = vec2(0.25, 0.5);

          float split = (0.012 + 0.018 * tearGate) * uGlitch;
          vec2 uvR = tileMin + vec2(clamp(localUv.x + split, 0.01, 0.99), localUv.y) * tileSize;
          vec2 uvG = tileMin + localUv * tileSize;
          vec2 uvB = tileMin + vec2(clamp(localUv.x - split, 0.01, 0.99), localUv.y) * tileSize;

          float r = texture2D(uAtlas, uvR).r;
          float g = texture2D(uAtlas, uvG).g;
          float b = texture2D(uAtlas, uvB).b;
          vec3 imgCol = vec3(r, g, b) * 1.18;

          // Barrel-curved CRT phosphor raster + jagged crimson/ivory glass rim highlight
          vec2 cUv = vUv * 2.0 - 1.0;
          float curvedY = cUv.y * (1.0 + 0.18 * dot(cUv, cUv));
          float scan = 0.90 + 0.10 * sin(curvedY * 44.0);
          float rim = pow(1.0 - abs(vNormalDir.z), 1.8);
          vec3 edgeTint = mix(vec3(0.95, 0.92, 0.86), vec3(0.92, 0.22, 0.30), 0.55 + 0.45 * sin(vPhase));
          vec3 finalCol = imgCol * scan + edgeTint * rim * 0.85;

          gl_FragColor = vec4(finalCol, 0.96);
        }
      `,
      transparent: true,
      side: THREE.DoubleSide,
    }),
  );

  const shardsInstanced = new THREE.InstancedMesh(shardGeo, shardMat, SHARD_COUNT);
  shardsInstanced.frustumCulled = false;
  const shardData = createBulletTimeShards(SHARD_COUNT, 719);
  // Push indices 36..53 outward into the surrounding viewport perimeter so the whole environment shatters!
  for (let i = 36; i < SHARD_COUNT; i++) {
    const ringAng = ((i - 36) / (SHARD_COUNT - 36)) * Math.PI * 2;
    const periRad = 5.4 + (i % 3) * 1.35;
    shardData[i].originX = Math.cos(ringAng) * periRad;
    shardData[i].originY = -2.2 + ((i * 0.618) % 1) * 4.8;
    shardData[i].originZ = Math.sin(ringAng) * periRad * 0.72 + 1.2;
    shardData[i].vx *= 1.55;
    shardData[i].vy *= 1.35;
    shardData[i].scaleX *= 1.45;
    shardData[i].scaleY *= 1.45;
    shardData[i].delay *= 0.65;
  }
  for (let i = 0; i < SHARD_COUNT; i++) {
    dummy.scale.setScalar(0);
    dummy.updateMatrix();
    shardsInstanced.setMatrixAt(i, dummy.matrix);
  }
  shardsInstanced.instanceMatrix.needsUpdate = true;
  scene.add(shardsInstanced);

  // =========================================================================
  // 7) 3-POINT + HEMISPHERE + SUPERNOVA BACKLIGHT RIG
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight(0x7c96b8, 0x0b0b12, 0.42);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xe6cfa4, 1.42);
  keyLight.position.set(5.5, 7.2, 6.4);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x7b93ad, 1.35);
  rimLight.position.set(-5.8, 3.8, -6.5);
  scene.add(rimLight);

  const supernovaLight = new THREE.PointLight(0xc9a976, 4.5, 28, 1.5);
  supernovaLight.position.set(0, 1.2, -5.8);
  scene.add(supernovaLight);

  // =========================================================================
  // 8) ORBITAL SUPERNOVA (EP.CUSTOM 2),
  //    & SPATIAL 2.5D-CANVAS SANCTUARY (CH.0 / EP.1 / EP.CUSTOM + 3D FLASHBACK SHARDS)
  // =========================================================================
  const loadFlashbackTexture = (url: string, onReady?: (tex: THREE.Texture) => void) =>
    loadCachedTexture(url, onReady, 'low');
  const loadRuinTexture = (url: string, onReady?: (tex: THREE.Texture) => void) =>
    loadCachedTexture(url, onReady, 'high');
  const orbitalExplosion3d = createOrbitalExplosion3DScene(isSoftwareGl, loadFlashbackTexture, maxAnisotropy);
  scene.add(orbitalExplosion3d.group);
  const introToRuin3d = createIntroToRuin3DScene(isSoftwareGl, loadRuinTexture, maxAnisotropy);
  scene.add(introToRuin3d.group);
  const spatialTheater3d = createSpatialCanvasTheater3D(maxAnisotropy, loadFlashbackTexture);
  scene.add(spatialTheater3d.group);
  const observatorySpatialLyrics = createSpatialLyrics3D(maxAnisotropy, 'orbital');
  scene.add(observatorySpatialLyrics.group);

  // =========================================================================
  // GPU 35mm POST-PROCESSING PIPELINE (Skipped cleanly on software WebGL)
  // =========================================================================
  let composer: EffectComposer | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  let filmPass: ShaderPass | null = null;

  const computeBloomDims = (w: number, h: number): [number, number] => [
    Math.max(160, Math.round(w * 0.5)),
    Math.max(90, Math.round(h * 0.5)),
  ];

  if (!isSoftwareGl) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const [bw, bh] = computeBloomDims(width, height);
    bloomPass = new UnrealBloomPass(new THREE.Vector2(bw, bh), 0.34, 0.58, 0.68);
    composer.addPass(bloomPass);
    filmPass = new ShaderPass(Neo35mmShader);
    composer.addPass(filmPass);
    renderer.compile(scene, camera);
  }

  // =========================================================================
  // ZERO-GC LOOP STATE & SILKY STEADICAM S-CURVE CHANNELS
  // =========================================================================
  const _targetKeyColor = new THREE.Color();
  const _targetRimColor = new THREE.Color();
  const _targetRingColor = new THREE.Color();
  const _targetNovaColor = new THREE.Color();
  const _targetMoonTint = new THREE.Color();
  const _bgObservatory = new THREE.Color(0x050609);
  const _bgOrbitalSpace = new THREE.Color(0x040711);
  const _camLook = new THREE.Vector3(0, 0.14, -0.5);
  const _rollAxisZ = new THREE.Vector3(0, 0, 1);
  const _rollQuat = new THREE.Quaternion();

  let enabled = true;
  let frameId = 0;
  let lastTickMs = performance.now();
  let innerOrbitAngle = 0;
  let outerOrbitAngle = 0;
  let plateOrbitAngle = 0;
  let fractureImpulse = 0;
  let jumpBlurImpulse = 0;
  let prevDeadActive = false;
  let shardsWereActive = false;
  let lastBodyMemoryFreeze = '';
  let lastBodyWorldTimescale = '';
  let bulletTimeBlend = 0;
  let currentShotId: ResolvedShotId = 'wide';
  let currentLyricTiltX = 0;
  let currentLyricTiltY = 0;
  let activeMemoryTier: NeoStageState['memoryTier'] =
    initialTrackId === 'huntress' ? 'epilogue' : 'warm';

  const makeCh = (v: number): DoubleDampChannel => ({ mid: v, value: v });
  const chRadius = makeCh(10.4);
  const chYaw = makeCh(0);
  const chElevY = makeCh(0.68);
  const chLookX = makeCh(0);
  const chLookY = makeCh(0.14);
  const chLookZ = makeCh(-0.5);
  const chFov = makeCh(40);
  const chRoll = makeCh(0);
  const chTiltX = makeCh(0);
  const chTiltY = makeCh(0);

  // Dedicated smooth Steadicam channels for Ep.Custom 2 Multi-Cut Supernova & ELOXSPHERE Descent
  const chOrbPosX = makeCh(-5.4);
  const chOrbPosY = makeCh(1.8);
  const chOrbPosZ = makeCh(10.6);
  const chOrbLookX = makeCh(1.8);
  const chOrbLookY = makeCh(0.5);
  const chOrbLookZ = makeCh(-12.0);
  const chOrbFov = makeCh(60);
  const chOrbRoll = makeCh(0);
  let lastOrbitalCutId = -1;
  let lastOrbitalSubShotId = -1;
  let lastOrbitalWasCockpit = false;
  const cutOpticalState = createCutOpticalImpulseState();

  // Dedicated smooth Steadicam channels for Spatial 3D 2.5D-Canvas Theater Sanctuary
  const chTheaterPosX = makeCh(0);
  const chTheaterPosY = makeCh(0.22);
  const chTheaterPosZ = makeCh(8.45);
  const chTheaterLookX = makeCh(0);
  const chTheaterLookY = makeCh(0.08);
  const chTheaterLookZ = makeCh(-1.85);
  const chTheaterFov = makeCh(45.5);
  let wasSpatialTheater = false;

  // Dedicated smooth Steadicam channels for Ep.Custom 4 Native 3D Ruin Sanctuary Map
  const chRuinPosX = makeCh(0);
  const chRuinPosY = makeCh(5.2);
  const chRuinPosZ = makeCh(20.0);
  const chRuinLookX = makeCh(0);
  const chRuinLookY = makeCh(4.6);
  const chRuinLookZ = makeCh(-12.0);
  const chRuinFov = makeCh(52);
  const chRuinRoll = makeCh(0);
  let wasCustom4Ruin = false;
  let qualityMax3dDpr = 1.5;
  let qualityEnablePostFx3d = true;
  let qualityParticleScale = 1.0;
  let qualityCorridorFrameCount = 12;

  let latestInput: Carousel3DFrameInput = {
    act: 1,
    trackId: initialTrackId,
    filterMode: 'porcelain',
    cameraMode: 'auto',
    timeSec: 0,
    bass: 0,
    deadProgress: 0,
    parallaxX: 0,
    parallaxY: 0,
    isClimaxCut: false,
    filmBurnFlash: 0,
    windUpFactor: 1,
    blocking: {
      dollyZoom: 1,
      dutchRollRad: 0,
      handheldX: 0,
      handheldY: 0,
      bgCounterScale: 1,
      steppedTimeSec: 0,
      gateWeaveX: 0,
      gateWeaveY: 0,
      isStepPrinted: false,
    },
    volumetric: {
      beamAngleRad: 0,
      beamCenterXNorm: 0.5,
      beamOpacity: 0.15,
      cardSheenX: 50,
      cardSheenY: 32,
      cardGlintBoost: 0.3,
      primaryRgb: [191, 167, 122],
      secondaryRgb: [244, 240, 232],
      hazeOpacity: 0.14,
    },
  };

  function syncMemoryPlateTextures(tier: NeoStageState['memoryTier']) {
    if (tier === activeMemoryTier) return;
    activeMemoryTier = tier;
    for (const rig of plateRigs) {
      const nextUrl =
        tier === 'warm'
          ? rig.spec.warmUrl
          : tier === 'vertigo'
            ? rig.spec.vertigoUrl
            : tier === 'crashout'
              ? rig.spec.crashoutUrl
              : rig.spec.epilogueUrl;
      const nextTex = loadCachedTexture(nextUrl, (loaded) => {
        if (rig.artMat.map === loaded) fitPlateToTexture(rig, loaded);
      });
      if (rig.artMat.map !== nextTex) {
        rig.artMat.map = nextTex;
        rig.artMat.needsUpdate = true;
      }
      fitPlateToTexture(rig, nextTex);
    }
  }

  function afterDraw(cb: () => void) {
    if (disposed) return;
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 12);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 140);
        }
      };
      frameId = window.setTimeout(poll, 12);
    } else {
      frameId = window.setTimeout(cb, 140);
    }
  }

  function stepScene(dt: number) {
    const inp = latestInput;
    const isCustom2 = inp.trackId === 'custom2';
    const isCustom4 = inp.trackId === 'custom4';
    const isStandaloneCollab3D = isCustom2 || isCustom4;
    const useSpatialTheater = !isStandaloneCollab3D && Boolean(inp.storyCanvas);
    const hideObservatory = isStandaloneCollab3D || useSpatialTheater;

    // Toggle dedicated standalone 3D worlds (custom2/custom4), Spatial Theater, or Observatory
    // Spatial Theater has its own calibrated darkroom sanctuary lights; turn off Observatory key/rim to prevent double-lighting!
    const useObservatoryLights = !hideObservatory;
    celestialGroup.visible = !hideObservatory;
    stageRoot.visible = !hideObservatory;
    shardsInstanced.visible = !hideObservatory;
    supernovaLight.visible = !hideObservatory;
    hemiLight.visible = !isStandaloneCollab3D;
    keyLight.visible = useObservatoryLights;
    rimLight.visible = useObservatoryLights;
    orbitalExplosion3d.group.visible = isCustom2;
    introToRuin3d.group.visible = isCustom4;
    spatialTheater3d.group.visible = useSpatialTheater;
    if (isCustom2 || useSpatialTheater) {
      observatorySpatialLyrics.group.visible = false;
    }

    if (!isCustom2 && typeof document !== 'undefined' && document.body) {
      if (lastBodyMemoryFreeze && lastBodyMemoryFreeze !== '0.00') {
        lastBodyMemoryFreeze = '0.00';
        document.body.dataset.memoryFreeze = '0.00';
      }
      if (lastBodyWorldTimescale && lastBodyWorldTimescale !== '1.00') {
        lastBodyWorldTimescale = '1.00';
        document.body.dataset.worldTimescale = '1.00';
      }
    }

    if (isCustom4) {
      wasSpatialTheater = false;
      fractureImpulse = 0;
      jumpBlurImpulse = 0;
      const songT = inp.songTimeSec ?? inp.timeSec;
      const ruinState = introToRuin3d.update(dt, {
        timeSec: inp.timeSec,
        songTimeSec: songT,
        bass: inp.bass,
        playing: inp.playing ?? true,
        particleScale: qualityParticleScale,
        altarSurge: inp.altarSurge ?? 0,
        surgePulseWave: inp.altarPulseWave ?? 0,
      });

      const ruinCamMode: RuinCameraMode =
        inp.cameraMode === 'wide' ||
        inp.cameraMode === 'low' ||
        inp.cameraMode === 'orbit' ||
        inp.cameraMode === 'close'
          ? inp.cameraMode
          : 'auto';

      const camPose = computeIntroToRuin3DCamera({
        songTimeSec: songT,
        timeSec: inp.timeSec,
        act: ruinState.act,
        bass: inp.bass,
        parallaxX: inp.parallaxX,
        parallaxY: inp.parallaxY,
        cameraMode: ruinCamMode,
        dragOrbit: inp.dragOrbit ?? null,
        flashImpulse: ruinState.flashImpulse,
        glitchPulse: ruinState.glitchPulse,
        showChildOfMan: ruinState.showChildOfMan,
        altarSurge: ruinState.altarSurge,
      });

      const portraitBlend = Math.min(1, Math.max(0, (1.15 - camera.aspect) / 0.65));
      const targetPosX = camPose.posX;
      const targetPosY = camPose.posY + portraitBlend * 0.9;
      const targetPosZ = camPose.posZ + portraitBlend * 4.5;
      const targetFov = camPose.fov + portraitBlend * 6.5;

      let rx: number;
      let ry: number;
      let rz: number;
      let lx: number;
      let ly: number;
      let lz: number;
      let rfov: number;
      let rroll: number;

      if (!wasCustom4Ruin) {
        wasCustom4Ruin = true;
        chRuinPosX.value = chRuinPosX.mid = rx = targetPosX;
        chRuinPosY.value = chRuinPosY.mid = ry = targetPosY;
        chRuinPosZ.value = chRuinPosZ.mid = rz = targetPosZ;
        chRuinLookX.value = chRuinLookX.mid = lx = camPose.lookAtX;
        chRuinLookY.value = chRuinLookY.mid = ly = camPose.lookAtY;
        chRuinLookZ.value = chRuinLookZ.mid = lz = camPose.lookAtZ;
        chRuinFov.value = chRuinFov.mid = rfov = targetFov;
        chRuinRoll.value = chRuinRoll.mid = rroll = camPose.rollRad;
      } else {
        const lam = camPose.dampingLambda;
        rx = stepDoubleDamped(chRuinPosX, targetPosX, lam, dt);
        ry = stepDoubleDamped(chRuinPosY, targetPosY, lam, dt);
        rz = stepDoubleDamped(chRuinPosZ, targetPosZ, lam, dt);
        lx = stepDoubleDamped(chRuinLookX, camPose.lookAtX, lam, dt);
        ly = stepDoubleDamped(chRuinLookY, camPose.lookAtY, lam, dt);
        lz = stepDoubleDamped(chRuinLookZ, camPose.lookAtZ, lam, dt);
        rfov = stepDoubleDamped(chRuinFov, targetFov, lam, dt);
        rroll = stepDoubleDamped(chRuinRoll, camPose.rollRad, lam, dt);
      }

      const ruinOptics = applyUnified3DCinemaOptics(inp, dt, {
        sceneFlash: ruinState.flashImpulse,
        sceneGlitch: ruinState.glitchPulse,
        sceneOverdrive: ruinState.bossAwakening,
        sceneMonochrome: ruinState.monochromeFactor,
        extraBloom: ruinState.beamIntensity * 0.16,
        extraFlare: ruinState.beamIntensity * 0.12,
      });

      camera.position.set(rx, ry, rz);
      const reactiveRfov = Math.max(28, rfov + smoothBeatFovPunch);
      if (Math.abs(camera.fov - reactiveRfov) > 0.01) {
        camera.fov = reactiveRfov;
        camera.updateProjectionMatrix();
      }
      _camLook.set(lx, ly, lz);
      camera.lookAt(_camLook);
      const reactiveRroll = rroll + smoothBeatRollKick;
      if (Math.abs(reactiveRroll) > 0.0005) {
        _rollQuat.setFromAxisAngle(_rollAxisZ, reactiveRroll);
        camera.quaternion.multiply(_rollQuat);
      }

      // Horizon-matched atmospheric volcanic / monochrome fog
      const mono = ruinState.monochromeFactor;
      if (scene.background instanceof THREE.Color) {
        _targetNovaColor.setRGB(
          THREE.MathUtils.lerp(0.08, 0.055, mono),
          THREE.MathUtils.lerp(0.045, 0.058, mono),
          THREE.MathUtils.lerp(0.04, 0.068, mono),
        );
        scene.background.lerp(_targetNovaColor, Math.min(1, dt * 4.5));
      }
      if (scene.fog instanceof THREE.FogExp2) {
        _targetNovaColor.setRGB(
          THREE.MathUtils.lerp(0.14, 0.075, mono),
          THREE.MathUtils.lerp(0.075, 0.08, mono),
          THREE.MathUtils.lerp(0.055, 0.092, mono),
        );
        scene.fog.color.lerp(_targetNovaColor, Math.min(1, dt * 4.5));
        scene.fog.density = THREE.MathUtils.damp(
          scene.fog.density,
          0.0165 - ruinState.bossAwakening * 0.0035 + mono * 0.004,
          4.0,
          dt,
        );
      }
      renderer.toneMappingExposure = THREE.MathUtils.damp(
        renderer.toneMappingExposure,
        1.08 + ruinState.flashImpulse * 0.24 + ruinState.bossAwakening * 0.08 + ruinOptics.exposureBoost,
        5.5,
        dt,
      );

      currentLyricTiltX = THREE.MathUtils.clamp(-inp.parallaxY * 3.0, -4, 4);
      currentLyricTiltY = THREE.MathUtils.clamp(inp.parallaxX * 4.0, -5, 5);
      currentShotId =
        ruinCamMode !== 'auto'
          ? ruinCamMode
          : ruinState.act === 2
            ? 'low'
            : ruinState.act === 3
              ? 'orbit'
              : ruinState.act === 5
                ? 'close'
                : 'wide';

      observatorySpatialLyrics.update(dt, {
        timeSec: inp.timeSec,
        songTimeSec: songT,
        lyricCanvas: inp.lyricCanvas ?? null,
        lyricBackCanvas: inp.lyricBackCanvas ?? null,
        hasActiveLyrics: inp.hasActiveLyrics,
        lyricVersion: inp.lyricVersion,
        bass: inp.bass,
        parallaxX: inp.parallaxX,
        parallaxY: inp.parallaxY,
        cameraMode: inp.cameraMode ?? 'auto',
        accentColorHex: mono > 0.5 ? 0xdde6f2 : 0xf0a958,
        cameraPosition: camera.position,
        cameraQuaternion: camera.quaternion,
        cameraFov: camera.fov,
        cameraAspect: camera.aspect,
      });

      return;
    }
    wasCustom4Ruin = false;

    if (useSpatialTheater) {
      const trackId = inp.trackId ?? 'carousel';
      const neoStage = computeNeoStageState({
        act: inp.act,
        trackId,
        timeSec: inp.timeSec,
        songTimeSec: inp.songTimeSec ?? inp.timeSec,
        bass: inp.bass,
        deadProgress: inp.deadProgress,
        windUpFactor: inp.windUpFactor,
      });
      const isCustomTrack = trackId === 'custom';
      const songT = inp.songTimeSec ?? inp.timeSec;
      const custom3Fb =
        trackId === 'custom3'
          ? resolvePianoFlashbackFrame(songT, inp.treble ?? inp.bass * 0.55)
          : null;
      const custom3AccentNum = custom3Fb
        ? Number.parseInt(custom3Fb.accentHex.replace('#', ''), 16)
        : 0x6ce8ff;
      const custom3RimNum = custom3Fb
        ? custom3Fb.phase === 'strings' || custom3Fb.phase === 'reprise'
          ? 0xffd2a8
          : custom3Fb.phase === 'glitch-stutter'
            ? 0x38d8ff
            : 0xff62b8
        : neoStage.rimColorHex;
      const custom3OverdriveLevel = custom3Fb
        ? songT >= 109.71
          ? 1.0
          : songT >= 91.43
            ? 0.78
            : Math.max(custom3Fb.drumSpamIntensity * 0.85, custom3Fb.phase === 'storm' ? 0.35 : 0)
        : 0;

      const camPose = computeSpatialTheaterCamera({
        timeSec: inp.timeSec,
        act: inp.act,
        trackId,
        parallaxX: inp.parallaxX,
        parallaxY: inp.parallaxY,
        bass: inp.bass,
        cameraMode: inp.cameraMode ?? 'auto',
        inspectFocus: inp.inspectFocus ?? 0,
      });

      const portraitBlend = Math.min(1, Math.max(0, (1.15 - camera.aspect) / 0.65));
      const targetPosX = camPose.posX;
      const targetPosY = camPose.posY + portraitBlend * 0.35;
      const targetPosZ = camPose.posZ + portraitBlend * 4.4;
      const targetFov = camPose.fov + portraitBlend * 8.5;

      let tx: number;
      let ty: number;
      let tz: number;
      let lx: number;
      let ly: number;
      let lz: number;
      let tfov: number;

      if (!wasSpatialTheater) {
        wasSpatialTheater = true;
        chTheaterPosX.value = chTheaterPosX.mid = tx = targetPosX;
        chTheaterPosY.value = chTheaterPosY.mid = ty = targetPosY;
        chTheaterPosZ.value = chTheaterPosZ.mid = tz = targetPosZ;
        chTheaterLookX.value = chTheaterLookX.mid = lx = camPose.lookAtX;
        chTheaterLookY.value = chTheaterLookY.mid = ly = camPose.lookAtY;
        chTheaterLookZ.value = chTheaterLookZ.mid = lz = camPose.lookAtZ;
        chTheaterFov.value = chTheaterFov.mid = tfov = targetFov;
      } else {
        const lam = camPose.dampingLambda;
        tx = stepDoubleDamped(chTheaterPosX, targetPosX, lam, dt);
        ty = stepDoubleDamped(chTheaterPosY, targetPosY, lam, dt);
        tz = stepDoubleDamped(chTheaterPosZ, targetPosZ, lam, dt);
        lx = stepDoubleDamped(chTheaterLookX, camPose.lookAtX, lam, dt);
        ly = stepDoubleDamped(chTheaterLookY, camPose.lookAtY, lam, dt);
        lz = stepDoubleDamped(chTheaterLookZ, camPose.lookAtZ, lam, dt);
        tfov = stepDoubleDamped(chTheaterFov, targetFov, lam, dt);
      }

      jumpBlurImpulse = Math.max(0, jumpBlurImpulse - dt * 2.8);

      const c3DropFovPunch = custom3Fb ? -custom3Fb.sectionImpact * 2.6 + custom3Fb.rewindPull * 1.8 : 0;
      const finalFov = THREE.MathUtils.clamp(tfov + smoothBeatFovPunch + c3DropFovPunch, 28, 72);
      camera.position.set(tx, ty, tz);
      if (Math.abs(camera.fov - finalFov) > 0.01) {
        camera.fov = finalFov;
        camera.updateProjectionMatrix();
      }
      _camLook.set(lx, ly, lz);
      camera.lookAt(_camLook);
      if (Math.abs(smoothBeatRollKick) > 0.0002) {
        _rollQuat.setFromAxisAngle(_rollAxisZ, smoothBeatRollKick);
        camera.quaternion.multiply(_rollQuat);
      }

      spatialTheater3d.update(dt, {
        timeSec: inp.timeSec,
        songTimeSec: songT,
        trackId,
        act: inp.act,
        bass: inp.bass,
        deadProgress: inp.deadProgress,
        storyCanvas: inp.storyCanvas ?? null,
        storyVersion: inp.storyVersion,
        lyricCanvas: inp.lyricCanvas ?? null,
        lyricBackCanvas: inp.lyricBackCanvas ?? null,
        hasActiveLyrics: inp.hasActiveLyrics,
        lyricVersion: inp.lyricVersion,
        parallaxX: inp.parallaxX,
        parallaxY: inp.parallaxY,
        cameraMode: inp.cameraMode ?? 'auto',
        accentColorHex: custom3Fb
          ? Number.isFinite(custom3AccentNum)
            ? custom3AccentNum
            : 0x6ce8ff
          : trackId === 'custom5'
            ? 0x44e6ff
            : trackId === 'custom6'
              ? neoStage.ringColorHex
              : isCustomTrack
                ? 0x6ce8ff
                : neoStage.ringColorHex,
        rimColorHex: custom3Fb
          ? custom3RimNum
          : trackId === 'custom5'
            ? 0xff4fd8
            : trackId === 'custom6'
              ? neoStage.rimColorHex
              : isCustomTrack
                ? 0xff7ad9
                : neoStage.rimColorHex,
        inspectFocus: inp.inspectFocus ?? 0,
        pointerX: inp.pointerX,
        pointerActive: inp.pointerActive,
        corridorFrameCount: qualityCorridorFrameCount,
        particleScale: qualityParticleScale,
        custom3Impact: custom3Fb
          ? Math.max(custom3Fb.sectionImpact, custom3Fb.drumSpamIntensity * 0.65)
          : 0,
        custom3Overdrive: custom3OverdriveLevel,
        custom3GateDim: custom3Fb ? custom3Fb.stutterGateDim : 0,
        cameraFov: finalFov,
        cameraAspect: camera.aspect,
        cameraPosZ: tz,
        cameraPosition: camera.position,
        cameraQuaternion: camera.quaternion,
      });

      if (scene.background instanceof THREE.Color) {
        _targetNovaColor.setHex(isCustomTrack ? 0x050714 : 0x05060b);
        scene.background.lerp(_targetNovaColor, Math.min(1, dt * 4));
      }
      if (scene.fog instanceof THREE.FogExp2) {
        _targetNovaColor.setHex(isCustomTrack ? 0x070a1c : 0x060810);
        scene.fog.color.lerp(_targetNovaColor, Math.min(1, dt * 4));
        scene.fog.density = THREE.MathUtils.damp(scene.fog.density, 0.014, 4.0, dt);
      }

      // Darkroom-calibrated 35mm Look stock LUT, restrained WebGL bloom/chromatic/halation, and zero double-exposure glare!
      const theaterOptics = applyUnified3DCinemaOptics(inp, dt, {
        spatialTheater: true,
        sceneFlash: custom3Fb
          ? Math.max(custom3Fb.shutterFlash * 0.30, custom3Fb.sectionImpact * 0.34)
          : 0,
        sceneGlitch: custom3Fb
          ? Math.max(custom3Fb.tearIntensity, custom3Fb.drumSpamIntensity, custom3Fb.stutterGateDim * 0.75)
          : 0,
        sceneOverdrive: custom3Fb
          ? songT >= 91.43
            ? 0.38
            : Math.max(custom3Fb.drumSpamIntensity * 0.36, custom3Fb.sectionImpact * 0.36)
          : 0,
        sceneBlackout: custom3Fb ? Math.max(custom3Fb.blackoutAlpha, custom3Fb.stutterGateDim * 0.52) : 0,
        extraChromatic:
          jumpBlurImpulse * 0.0014 +
          (custom3Fb ? custom3Fb.drumSpamIntensity * 0.0045 + custom3Fb.sectionImpact * 0.0032 : 0),
        extraJumpBlur:
          jumpBlurImpulse * 0.25 +
          (custom3Fb ? custom3Fb.drumSpamIntensity * 0.34 + custom3Fb.sectionImpact * 0.28 : 0),
        extraBloom: custom3Fb ? custom3Fb.drumSpamIntensity * 0.03 + custom3Fb.sectionImpact * 0.04 : 0,
      });

      renderer.toneMappingExposure = THREE.MathUtils.damp(
        renderer.toneMappingExposure,
        (0.94 + theaterOptics.exposureBoost * 0.35) * (1 - (custom3Fb ? custom3Fb.stutterGateDim * 0.36 : 0)),
        5.5,
        dt,
      );

      currentLyricTiltX = THREE.MathUtils.clamp(-inp.parallaxY * 3.5, -5, 5);
      currentLyricTiltY = THREE.MathUtils.clamp(inp.parallaxX * 4.5, -6, 6);
      currentShotId =
        inp.cameraMode === 'close' || inp.cameraMode === 'low' || inp.cameraMode === 'orbit'
          ? inp.cameraMode
          : 'wide';
      return;
    }
    wasSpatialTheater = false;

    if (isCustom2) {
      // Silky-smooth wide orbital Steadicam looking from afar at the distant explosion & receding spaceship
      fractureImpulse = 0;
      jumpBlurImpulse = 0;

      const songT = inp.songTimeSec ?? inp.timeSec;
      const orbPreview = computeOrbitalExplosionState({
        songTimeSec: songT,
        timeSec: inp.timeSec,
        bass: inp.bass,
        kickImpulse: inp.kickImpulse ?? inp.bass * 0.65,
        playing: inp.playing ?? true,
      });

      const orbCamMode =
        inp.cameraMode === 'wide' ||
        inp.cameraMode === 'close' ||
        inp.cameraMode === 'low' ||
        inp.cameraMode === 'orbit' ||
        inp.cameraMode === 'cockpit'
          ? inp.cameraMode
          : 'auto';

      const camPose = computeOrbitalExplosionCamera({
        songTimeSec: songT,
        timeSec: inp.timeSec,
        parallaxX: inp.parallaxX,
        parallaxY: inp.parallaxY,
        explosionIntensity: orbPreview.explosionIntensity,
        cameraMode: orbCamMode,
        dragOrbit: inp.dragOrbit ?? null,
        reentryIntensity: orbPreview.reentryIntensity,
        damageIntensity: orbPreview.damageIntensity,
      });

      const lam = camPose.dampingLambda;
      const portraitBlend = Math.min(1, Math.max(0, (0.95 - camera.aspect) / 0.52));
      const targetPosX = camPose.isCockpitPov ? camPose.posX : camPose.posX - portraitBlend * 1.4;
      const targetPosY = camPose.isCockpitPov ? camPose.posY : camPose.posY + portraitBlend * 0.7;
      const targetPosZ = camPose.isCockpitPov ? camPose.posZ : camPose.posZ + portraitBlend * 5.2;
      const targetFov = camPose.fov + portraitBlend * (camPose.isCockpitPov ? 8.0 : 11.0);

      let ox: number;
      let oy: number;
      let oz: number;
      let lx: number;
      let ly: number;
      let lz: number;
      let ofov: number;
      let oroll: number;

      // Crisp cinematic film edit cut when switching between Cut 1..8, Cut 6/7 sub-shots, or Cockpit POV
      const isEditorialCut =
        camPose.cutId !== lastOrbitalCutId ||
        (orbCamMode === 'auto' && camPose.subShotId !== lastOrbitalSubShotId) ||
        camPose.isCockpitPov !== lastOrbitalWasCockpit;
      if (isEditorialCut) {
        const hadPrevCut = lastOrbitalCutId !== -1;
        lastOrbitalCutId = camPose.cutId;
        lastOrbitalSubShotId = camPose.subShotId;
        lastOrbitalWasCockpit = camPose.isCockpitPov;
        if (hadPrevCut) {
          const cutEnergy = camPose.cutId === 2 || camPose.cutId === 6 || camPose.cutId === 7 ? 0.64 : 0.46;
          triggerCutOpticalImpulse(cutOpticalState, cutEnergy, orbPreview.emberBlend);
        }
        chOrbPosX.value = chOrbPosX.mid = ox = targetPosX;
        chOrbPosY.value = chOrbPosY.mid = oy = targetPosY;
        chOrbPosZ.value = chOrbPosZ.mid = oz = targetPosZ;
        chOrbLookX.value = chOrbLookX.mid = lx = camPose.lookAtX;
        chOrbLookY.value = chOrbLookY.mid = ly = camPose.lookAtY;
        chOrbLookZ.value = chOrbLookZ.mid = lz = camPose.lookAtZ;
        chOrbFov.value = chOrbFov.mid = ofov = targetFov;
        chOrbRoll.value = chOrbRoll.mid = oroll = camPose.rollRad;
      } else if (camPose.isCockpitPov) {
        // Zero-lag lock to ASTRA-0's analytical flight frame so canopy & optical collimator never drift!
        chOrbPosX.value = chOrbPosX.mid = ox = targetPosX;
        chOrbPosY.value = chOrbPosY.mid = oy = targetPosY;
        chOrbPosZ.value = chOrbPosZ.mid = oz = targetPosZ;
        chOrbLookX.value = chOrbLookX.mid = lx = camPose.lookAtX;
        chOrbLookY.value = chOrbLookY.mid = ly = camPose.lookAtY;
        chOrbLookZ.value = chOrbLookZ.mid = lz = camPose.lookAtZ;
        chOrbFov.value = chOrbFov.mid = ofov = targetFov;
        chOrbRoll.value = chOrbRoll.mid = oroll = camPose.rollRad;
      } else {
        ox = stepDoubleDamped(chOrbPosX, targetPosX, lam, dt);
        oy = stepDoubleDamped(chOrbPosY, targetPosY, lam, dt);
        oz = stepDoubleDamped(chOrbPosZ, targetPosZ, lam, dt);
        lx = stepDoubleDamped(chOrbLookX, camPose.lookAtX, lam, dt);
        ly = stepDoubleDamped(chOrbLookY, camPose.lookAtY, lam, dt);
        lz = stepDoubleDamped(chOrbLookZ, camPose.lookAtZ, lam, dt);
        ofov = stepDoubleDamped(chOrbFov, targetFov, lam, dt);
        oroll = stepDoubleDamped(chOrbRoll, camPose.rollRad, lam, dt);
      }

      const cutOpt = stepCutOpticalImpulse(cutOpticalState, dt);

      // Apply live camera pose FIRST so in-world 3D spatial lyrics & cut flare align with zero 1-frame lag!
      camera.position.set(ox, oy, oz);
      if (Math.abs(camera.fov - ofov) > 0.01) {
        camera.fov = ofov;
        camera.updateProjectionMatrix();
      }
      _camLook.set(lx, ly, lz);
      camera.lookAt(_camLook);
      if (Math.abs(oroll) > 0.0002) {
        _rollQuat.setFromAxisAngle(_rollAxisZ, oroll);
        camera.quaternion.multiply(_rollQuat);
      }
      camera.updateMatrixWorld(true);

      const orbState = orbitalExplosion3d.update(dt, {
        songTimeSec: songT,
        timeSec: inp.timeSec,
        bass: inp.bass,
        kickImpulse: inp.kickImpulse ?? inp.bass * 0.65,
        playing: inp.playing ?? true,
        parallaxX: inp.parallaxX,
        parallaxY: inp.parallaxY,
        lyricCanvas: inp.lyricCanvas ?? null,
        lyricBackCanvas: inp.lyricBackCanvas ?? null,
        hasActiveLyrics: inp.hasActiveLyrics,
        lyricVersion: inp.lyricVersion,
        cameraPosition: camera.position,
        cameraQuaternion: camera.quaternion,
        cameraFov: camera.fov,
        cameraAspect: camera.aspect,
        isCockpitPov: camPose.isCockpitPov,
        cutOpticalImpulse: cutOpt.intensity,
        cutOpticalWarmth: cutOpt.warmth,
      });

      const isGroundCut = orbState.cutId === 8;
      if (scene.background instanceof THREE.Color) {
        if (isGroundCut) {
          _targetNovaColor.setHex(0x091326);
          scene.background.lerp(_targetNovaColor, Math.min(1, dt * 5));
        } else {
          scene.background.lerp(_bgOrbitalSpace, Math.min(1, dt * 4));
        }
      }
      if (scene.fog instanceof THREE.FogExp2) {
        if (isGroundCut) {
          _targetNovaColor.setHex(0x0c1a30);
          scene.fog.color.lerp(_targetNovaColor, Math.min(1, dt * 5));
          scene.fog.density = THREE.MathUtils.damp(scene.fog.density, 0.0052, 4.0, dt);
        } else {
          scene.fog.color.lerp(_bgOrbitalSpace, Math.min(1, dt * 4));
          scene.fog.density = THREE.MathUtils.damp(
            scene.fog.density,
            0.0011 + (1 - orbState.explosionIntensity) * 0.0008,
            3.2,
            dt,
          );
        }
      }
      renderer.toneMappingExposure = THREE.MathUtils.damp(
        renderer.toneMappingExposure,
        (isGroundCut
          ? 1.08 + orbState.reentryIntensity * 0.06
          : 0.98 + orbState.explosionIntensity * 0.08 + orbState.reentryIntensity * 0.06) + cutOpt.exposureBreath,
        4.8,
        dt,
      );

      currentLyricTiltX = 0;
      currentLyricTiltY = 0;
      currentShotId =
        orbCamMode === 'cockpit'
          ? 'close'
          : orbCamMode !== 'auto'
            ? orbCamMode
            : camPose.cutId === 2 || camPose.cutId === 3
              ? 'close'
              : camPose.cutId === 4
                ? 'orbit'
                : camPose.cutId === 5 || camPose.cutId === 8
                  ? 'low'
                  : 'wide';

      const freeze = orbState.memoryFreezeFactor;
      if (typeof document !== 'undefined' && document.body) {
        const freezeStr = freeze.toFixed(2);
        const scaleStr = orbState.worldTimeScale.toFixed(2);
        if (lastBodyMemoryFreeze !== freezeStr) {
          lastBodyMemoryFreeze = freezeStr;
          document.body.dataset.memoryFreeze = freezeStr;
        }
        if (lastBodyWorldTimescale !== scaleStr) {
          lastBodyWorldTimescale = scaleStr;
          document.body.dataset.worldTimescale = scaleStr;
        }
      }

      const orbOptics = applyUnified3DCinemaOptics(inp, dt, {
        sceneFlash: Math.min(1, orbState.explosionIntensity * 0.45 + cutOpt.intensity * 0.55),
        sceneOverdrive: orbState.reentryIntensity,
        extraBloom: orbState.bloomBoost * 0.22,
        extraFlare: orbState.bloomBoost * 0.16 + cutOpt.anamorphicStreak,
        extraChromatic: orbState.shockwaveOpacity * 0.0016 + cutOpt.chromaticSplit,
        extraJumpBlur: cutOpt.shutterBlur,
      });
      renderer.toneMappingExposure = THREE.MathUtils.damp(
        renderer.toneMappingExposure,
        (isGroundCut
          ? 1.08 + orbState.reentryIntensity * 0.06
          : 0.98 + orbState.explosionIntensity * 0.08 + orbState.reentryIntensity * 0.06) +
          cutOpt.exposureBreath +
          orbOptics.exposureBoost * 0.75,
        5.0,
        dt,
      );
      return;
    }

    if (scene.background instanceof THREE.Color) {
      scene.background.lerp(_bgObservatory, Math.min(1, dt * 4));
    }
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.lerp(_bgObservatory, Math.min(1, dt * 4));
    }
    if (bloomPass) {
      bloomPass.threshold = 0.68;
      bloomPass.radius = 0.58;
    }

    const neo = computeNeoStageState({
      act: inp.act,
      trackId: inp.trackId ?? 'carousel',
      timeSec: inp.timeSec,
      songTimeSec: inp.songTimeSec ?? inp.timeSec,
      bass: inp.bass,
      deadProgress: inp.deadProgress,
      windUpFactor: inp.windUpFactor,
    });

    syncMemoryPlateTextures(neo.memoryTier);

    fractureImpulse = Math.max(0, fractureImpulse - dt * 0.42);
    jumpBlurImpulse = Math.max(0, jumpBlurImpulse - dt * 2.25);

    const isDeadActive = inp.deadProgress > 0.02;
    if (isDeadActive && !prevDeadActive) {
      jumpBlurImpulse = Math.max(jumpBlurImpulse, 1.15);
    }
    prevDeadActive = isDeadActive;

    const collapse = computeNeoDeadCollapse(inp.deadProgress, inp.timeSec);
    const timeScale = computeBulletTimeScale(inp.deadProgress, fractureImpulse);
    const targetBulletBlend = timeScale < 0.7 ? 1 : 0;
    bulletTimeBlend = THREE.MathUtils.damp(bulletTimeBlend, targetBulletBlend, 4.5, dt);

    const effDt = dt * timeScale;
    const collapseSlow = 1 - collapse.collapse * 0.72;
    innerOrbitAngle += neo.astrolabeSpeedRad * effDt * collapseSlow;
    outerOrbitAngle += neo.outerRingSpeedRad * effDt * collapseSlow;
    plateOrbitAngle += neo.astrolabeSpeedRad * 0.56 * effDt * collapseSlow;

    // Astrolabe gimbal precession + dramatic dead collapse fracture (rings tilt, separate & drop!)
    innerRingGroup.rotation.y = innerOrbitAngle;
    innerRingGroup.rotation.x = THREE.MathUtils.damp(innerRingGroup.rotation.x, collapse.innerRingTiltX, 3.2, dt);
    innerRingGroup.rotation.z = THREE.MathUtils.damp(innerRingGroup.rotation.z, collapse.innerRingTiltZ, 3.2, dt);
    innerRingGroup.position.y = THREE.MathUtils.damp(innerRingGroup.position.y, collapse.innerRingDropY, 2.8, dt);

    outerRingGroup.rotation.y = outerOrbitAngle;
    outerRingGroup.rotation.x = THREE.MathUtils.damp(outerRingGroup.rotation.x, collapse.outerRingTiltX, 2.9, dt);
    outerRingGroup.rotation.z = THREE.MathUtils.damp(outerRingGroup.rotation.z, collapse.outerRingTiltZ, 2.9, dt);
    outerRingGroup.position.y = THREE.MathUtils.damp(outerRingGroup.position.y, collapse.outerRingDropY, 2.6, dt);

    meridianArc.position.y = THREE.MathUtils.damp(meridianArc.position.y, collapse.meridianDropY, 2.5, dt);
    meridianArc.rotation.x = THREE.MathUtils.damp(meridianArc.rotation.x, 0.52 + collapse.meridianTiltX, 2.6, dt);
    meridianArc.rotation.z = THREE.MathUtils.damp(meridianArc.rotation.z, collapse.meridianTiltZ, 2.6, dt);

    floorDial.position.y = THREE.MathUtils.damp(floorDial.position.y, -3.35 + collapse.floorDropY, 2.4, dt);
    floorDial.rotation.x = THREE.MathUtils.damp(floorDial.rotation.x, -Math.PI / 2 + collapse.floorTiltX, 2.4, dt);
    floorDial.rotation.z = THREE.MathUtils.damp(floorDial.rotation.z, collapse.floorTiltZ, 2.4, dt);
    floorOuterRim.position.y = THREE.MathUtils.damp(floorOuterRim.position.y, -3.32 + collapse.floorDropY * 1.15, 2.4, dt);
    floorOuterRim.rotation.x = THREE.MathUtils.damp(floorOuterRim.rotation.x, Math.PI / 2 - collapse.floorTiltX * 1.3, 2.4, dt);

    astrolabeRoot.rotation.x = THREE.MathUtils.damp(astrolabeRoot.rotation.x, neo.orbitalTiltX, 2.2, dt);
    astrolabeRoot.rotation.z = THREE.MathUtils.damp(astrolabeRoot.rotation.z, neo.orbitalTiltZ, 2.2, dt);

    // Floating Memory Glass Plates orbit + zero-gravity bobbing + dead shatter burst & frame crack!
    memoryOrbitGroup.rotation.y = plateOrbitAngle;
    memoryOrbitGroup.rotation.x = astrolabeRoot.rotation.x * 0.48;
    memoryOrbitGroup.rotation.z = astrolabeRoot.rotation.z * 0.48;

    for (let i = 0; i < plateRigs.length; i++) {
      const rig = plateRigs[i];
      const bob = Math.sin(inp.timeSec * 0.85 + rig.phase) * 0.22;
      const glitchOffset =
        neo.plateGlitchJitter > 0.12 && Math.sin(inp.timeSec * 19 + rig.phase * 3.1) > 0.86
          ? Math.sin(inp.timeSec * 41 + i) * 0.14 * neo.plateGlitchJitter
          : 0;
      const burstDir = i % 2 === 0 ? 1 : -1;
      const effRadius = rig.orbitRadius + collapse.plateBurstRadius * (0.72 + (i % 3) * 0.22);
      const dropOffset = collapse.plateDropY * (0.68 + ((i * 0.37) % 0.65));

      rig.group.position.set(
        Math.cos(rig.baseAngle) * effRadius + glitchOffset,
        rig.baseY + bob + dropOffset,
        Math.sin(rig.baseAngle) * effRadius,
      );
      rig.group.rotation.set(
        collapse.plateTumbleRad * 0.62 * burstDir,
        -rig.baseAngle + Math.PI / 2 + collapse.plateTumbleRad * 0.48 * Math.sin(rig.phase),
        collapse.plateTumbleRad * 0.54 * Math.cos(rig.phase),
      );
      // Separate the 4 brass bezel bars slightly as the glass plate fractures
      const splitGap = collapse.frameSplitGap;
      rig.topBar.position.y = (plateH + frameThick) * 0.5 + splitGap;
      rig.botBar.position.y = -(plateH + frameThick) * 0.5 - splitGap;
      const targetOpacity = neo.plateOpacity * (1 - collapse.collapse * 0.42);
      rig.artMat.opacity = THREE.MathUtils.damp(rig.artMat.opacity, targetOpacity, 3.0, dt);
    }

    // Celestial Moon gently faces camera (zero UV seam) + Supernova Fresnel Corona pulse + dead ring break
    moonMesh.lookAt(camera.position);
    moonOcclusion.lookAt(camera.position);
    planetRing.rotation.z += effDt * 0.08 * collapseSlow;
    planetRing.rotation.x = THREE.MathUtils.damp(planetRing.rotation.x, Math.PI * 0.42 + collapse.planetRingBreakTilt, 2.5, dt);
    _targetNovaColor.setHex(neo.supernovaColorHex);
    _targetMoonTint.setHex(neo.moonTintHex);
    moonMat.color.lerp(_targetMoonTint, Math.min(1, dt * 2.5));
    coronaMat.uniforms.uColor.value.lerp(_targetNovaColor, Math.min(1, dt * 2.8));
    coronaMat.uniforms.uIntensity.value = THREE.MathUtils.damp(
      coronaMat.uniforms.uIntensity.value,
      neo.supernovaIntensity + collapse.collapse * 0.45,
      3.2,
      dt,
    );
    coronaMat.uniforms.uTime.value = inp.timeSec;
    const novaScale = 1 + neo.supernovaIntensity * 0.16 + inp.bass * 0.06 + collapse.collapse * 0.24;
    coronaMesh.scale.setScalar(THREE.MathUtils.damp(coronaMesh.scale.x, novaScale, 4.0, dt));

    // Lighting, rings & atmospheric fog transitions across 5 Acts
    _targetKeyColor.setHex(neo.keyColorHex);
    _targetRimColor.setHex(neo.rimColorHex);
    _targetRingColor.setHex(neo.ringColorHex);
    keyLight.color.lerp(_targetKeyColor, Math.min(1, dt * 2.8));
    rimLight.color.lerp(_targetRimColor, Math.min(1, dt * 2.8));
    astrolabeBrassMat.color.lerp(_targetRingColor, Math.min(1, dt * 2.4));
    plateFrameMat.color.lerp(_targetRingColor, Math.min(1, dt * 2.4));
    supernovaLight.color.lerp(_targetNovaColor, Math.min(1, dt * 2.8));
    supernovaLight.intensity = THREE.MathUtils.damp(
      supernovaLight.intensity,
      3.5 + neo.supernovaIntensity * 10.5 + inp.bass * 3.2,
      3.5,
      dt,
    );
    beaconMat.emissive.lerp(_targetNovaColor, Math.min(1, dt * 3.0));
    beaconMat.emissiveIntensity = THREE.MathUtils.damp(
      beaconMat.emissiveIntensity,
      1.25 + neo.supernovaIntensity * 1.4 + inp.bass * 0.8,
      4.0,
      dt,
    );
    starMat.color.lerp(_targetMoonTint, Math.min(1, dt * 2.5));

    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.density = THREE.MathUtils.damp(scene.fog.density, neo.fogDensity, 2.5, dt);
    }
    renderer.toneMappingExposure = THREE.MathUtils.damp(renderer.toneMappingExposure, neo.exposure, 2.8, dt);

    // 140 Stardust & Lilium Motes (InstancedMesh, zero GC)
    const tSec = inp.timeSec;
    for (let i = 0; i < STAR_COUNT; i++) {
      const s = starSeeds[i];
      const yWrap = ((s.y + tSec * s.speed + 3.6) % 7.2) - 3.6;
      dummy.position.set(
        s.x + Math.sin(tSec * 0.35 + s.phase) * 0.28,
        yWrap,
        s.z + Math.cos(tSec * 0.32 + s.phase) * 0.28,
      );
      dummy.rotation.set(tSec * 0.3 + s.phase, tSec * 0.25, 0);
      dummy.scale.setScalar(s.scale * (0.85 + inp.bass * 0.45));
      dummy.updateMatrix();
      starInstanced.setMatrixAt(i, dummy.matrix);
    }
    starInstanced.instanceMatrix.needsUpdate = true;

    // 54 Glitched-Image 3D Shatter Shards (skip GPU matrix uploads entirely when shatter is dormant)
    const shardsActive = inp.deadProgress > 0.005 || fractureImpulse > 0.005;
    if (shardsActive || shardsWereActive) {
      shardsInstanced.visible = shardsActive;
      shardMat.uniforms.uTime.value = inp.timeSec;
      shardMat.uniforms.uGlitch.value = Math.min(1.4, 0.65 + inp.bass * 0.45 + collapse.collapse * 0.55 + fractureImpulse * 0.45);
      for (let i = 0; i < SHARD_COUNT; i++) {
        const ev = shardsActive
          ? evaluateBulletTimeShard(shardData[i], inp.deadProgress, fractureImpulse, inp.timeSec)
          : { visible: false, x: 0, y: -24, z: 0, rx: 0, ry: 0, rz: 0, scale: 0 };
        if (ev.visible) {
          dummy.position.set(ev.x, ev.y, ev.z);
          dummy.rotation.set(ev.rx, ev.ry, ev.rz);
          dummy.scale.set(
            shardData[i].scaleX * ev.scale,
            shardData[i].scaleY * ev.scale,
            shardData[i].scaleZ * ev.scale,
          );
        } else {
          dummy.position.set(0, -24, 0);
          dummy.scale.setScalar(0);
        }
        dummy.updateMatrix();
        shardsInstanced.setMatrixAt(i, dummy.matrix);
      }
      shardsInstanced.instanceMatrix.needsUpdate = true;
      shardsWereActive = shardsActive;
    } else if (shardsInstanced.visible) {
      shardsInstanced.visible = false;
    }

    // Silky 2-stage S-curve Steadicam Camera Rig (shared math with carousel3dMath)
    const camRig = computeCameraOrbitRig({
      act: inp.act,
      timeSec: inp.timeSec,
      parallaxX: inp.parallaxX,
      parallaxY: inp.parallaxY,
      blocking: inp.blocking,
      deadProgress: inp.deadProgress,
      bulletTimeAmount: bulletTimeBlend,
      cameraMode: inp.cameraMode ?? 'auto',
      isClimaxCut: inp.isClimaxCut,
    });
    if (camRig.shotId !== currentShotId) {
      // Subtle optical jump-blur & focus-pull when the cinema camera cuts to a new angle
      jumpBlurImpulse = Math.max(jumpBlurImpulse, 0.58);
    }
    currentShotId = camRig.shotId;
    const lam = camRig.dampingLambda;

    const smoothRadius = stepDoubleDamped(chRadius, camRig.radius, lam, dt);
    const smoothYaw = stepDoubleDampedAngle(chYaw, camRig.yawRad, lam, dt, 1.05);
    const smoothY = stepDoubleDamped(chElevY, camRig.elevationY, lam, dt);
    const smoothLookX = stepDoubleDamped(chLookX, camRig.lookAtX, lam * 1.15, dt);
    const smoothLookY = stepDoubleDamped(chLookY, camRig.lookAtY, lam * 1.05, dt);
    const smoothLookZ = stepDoubleDamped(chLookZ, camRig.lookAtZ, lam, dt);
    const smoothFov = stepDoubleDamped(chFov, camRig.fov, lam * 0.9, dt);
    const smoothRoll = stepDoubleDamped(chRoll, camRig.rollRad, lam * 1.1, dt);

    const jumpFovKick = jumpBlurImpulse * 4.8;
    const jumpShakeX = jumpBlurImpulse > 0.05 ? Math.sin(inp.timeSec * 38) * 0.12 * jumpBlurImpulse : 0;
    const jumpShakeY = jumpBlurImpulse > 0.05 ? Math.cos(inp.timeSec * 33) * 0.08 * jumpBlurImpulse : 0;

    // On portrait phones (aspect < 0.95), pull camera back, widen FOV, and aim slightly lower
    // so the celestial moon, astrolabe rings, and orbiting memory plates frame cleanly in the open upper sky.
    const portraitBlend = Math.min(1, Math.max(0, (0.95 - camera.aspect) / 0.52));
    const effectiveRadius = smoothRadius * (1 + portraitBlend * 0.56);
    const effectiveY = smoothY + portraitBlend * 0.42;

    camera.position.set(
      Math.sin(smoothYaw) * effectiveRadius + inp.blocking.handheldX * 0.018 + jumpShakeX,
      effectiveY + jumpShakeY,
      Math.cos(smoothYaw) * effectiveRadius,
    );
    const effectiveFov = smoothFov + jumpFovKick + portraitBlend * 11.0;
    if (Math.abs(camera.fov - effectiveFov) > 0.01) {
      camera.fov = effectiveFov;
      camera.updateProjectionMatrix();
    }
    _camLook.set(smoothLookX, smoothLookY - portraitBlend * 1.55, smoothLookZ);
    camera.lookAt(_camLook);
    camera.rotation.z += smoothRoll;

    currentLyricTiltX = stepDoubleDamped(chTiltX, camRig.lyricTiltXDeg, lam * 1.05, dt);
    currentLyricTiltY = stepDoubleDamped(chTiltY, camRig.lyricTiltYDeg, lam * 1.05, dt);

    // Camera-anchored 3D Spatial Lyrics safety net so Observatory fallback ALWAYS projects active lyrics
    observatorySpatialLyrics.update(dt, {
      timeSec: inp.timeSec,
      songTimeSec: inp.songTimeSec ?? inp.timeSec,
      lyricCanvas: inp.lyricCanvas ?? null,
      lyricBackCanvas: inp.lyricBackCanvas ?? null,
      hasActiveLyrics: inp.hasActiveLyrics,
      lyricVersion: inp.lyricVersion,
      bass: inp.bass,
      parallaxX: inp.parallaxX,
      parallaxY: inp.parallaxY,
      cameraMode: inp.cameraMode ?? 'auto',
      accentColorHex: neo.ringColorHex,
      cameraPosition: camera.position,
      cameraQuaternion: camera.quaternion,
      cameraFov: camera.fov,
      cameraAspect: camera.aspect,
    });

    applyUnified3DCinemaOptics(inp, dt, {
      sceneFlash: inp.filmBurnFlash,
      sceneOverdrive: neo.supernovaIntensity,
      extraBloom: neo.supernovaIntensity * 0.28 + jumpBlurImpulse * 0.20,
      extraFlare: jumpBlurImpulse * 0.30,
      extraJumpBlur: Math.min(1.25, jumpBlurImpulse),
    });
  }

  let isTabHidden = typeof document !== 'undefined' ? document.hidden : false;
  let hasReceivedState = false;

  function tick() {
    if (disposed || isTabHidden) {
      frameId = 0;
      return;
    }
    const now = performance.now();
    const dt = Math.min(0.08, Math.max(0.001, (now - lastTickMs) / 1000));
    lastTickMs = now;

    if (enabled && hasReceivedState) {
      stepScene(dt);
      // Run full WebGL EffectComposer (UnrealBloomPass + FilmShaderPass) on hardware GPUs across ALL 3D stages!
      if (composer && !isSoftwareGl && qualityEnablePostFx3d) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    }

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  const onVisibilityChange = () => {
    if (disposed) return;
    isTabHidden = document.hidden;
    if (isTabHidden) {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      frameId = 0;
    } else if (!frameId) {
      lastTickMs = performance.now();
      tick();
    }
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  if (!isTabHidden) {
    tick();
  }

  return {
    updateState(next: Carousel3DFrameInput) {
      const firstState = !hasReceivedState;
      latestInput = next;
      hasReceivedState = true;
      if (firstState && enabled && !disposed && !isTabHidden) {
        stepScene(0.016);
        if (composer && !isSoftwareGl && qualityEnablePostFx3d) {
          composer.render();
        } else {
          renderer.render(scene, camera);
        }
      }
    },
    setQualityOptions(opts: Carousel3DQualityOptions) {
      qualityMax3dDpr = Math.min(2, Math.max(0.75, opts.max3dDpr || 1.5));
      qualityEnablePostFx3d = Boolean(opts.enablePostFx3d);
      qualityParticleScale = Math.min(1, Math.max(0.2, opts.particleScale ?? 1));
      qualityCorridorFrameCount = Math.min(12, Math.max(4, Math.round(opts.corridorFrameCount || 12)));
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, qualityMax3dDpr));
      renderer.setSize(width, height, false);
      if (composer) composer.setSize(width, height);
      if (bloomPass) {
        const [bw, bh] = computeBloomDims(width, height);
        bloomPass.resolution.set(bw, bh);
      }
    },
    triggerFractureImpulse(strength = 0.85) {
      const tid = latestInput.trackId;
      if (tid === 'custom' || tid === 'custom2' || tid === 'custom3' || tid === 'custom4' || tid === 'custom5' || tid === 'custom6') return;
      fractureImpulse = Math.min(1, Math.max(fractureImpulse, strength));
      jumpBlurImpulse = Math.min(1.25, Math.max(jumpBlurImpulse, strength * 0.75));
    },
    triggerJumpBlur(strength = 0.95) {
      const tid = latestInput.trackId;
      if (tid === 'custom' || tid === 'custom2' || tid === 'custom3' || tid === 'custom4' || tid === 'custom5' || tid === 'custom6') return;
      jumpBlurImpulse = Math.min(1.35, Math.max(jumpBlurImpulse, strength));
    },
    setEnabled(nextEnabled: boolean) {
      enabled = nextEnabled;
      renderer.domElement.style.opacity = nextEnabled ? '1' : '0';
      opticsOverlay.canvas.style.opacity = nextEnabled ? '1' : '0';
      if (!nextEnabled) {
        opticsOverlay.clear();
      }
    },
    isEnabled() {
      return enabled;
    },
    isSoftwareRenderer() {
      return isSoftwareGl;
    },
    getTelemetry() {
      return {
        shotId: currentShotId,
        lyricTiltXDeg: currentLyricTiltX,
        lyricTiltYDeg: currentLyricTiltY,
      };
    },
    captureFrameCanvas() {
      if (disposed || !enabled) return null;
      // Render synchronously right before canvas export since WebGL clears the drawing buffer after presentation
      if (composer && !isSoftwareGl && qualityEnablePostFx3d) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
      return renderer.domElement;
    },
    resize(nextW: number, nextH: number) {
      width = Math.max(320, nextW);
      height = Math.max(240, nextH);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, qualityMax3dDpr));
      renderer.setSize(width, height, false);
      opticsOverlay.resize(width, height);
      if (composer) composer.setSize(width, height);
      if (bloomPass) {
        const [bw, bh] = computeBloomDims(width, height);
        bloomPass.resolution.set(bw, bh);
      }
    },
    dispose() {
      disposed = true;
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
      texScheduler.clearPending();
      for (const img of activeImages) {
        img.onload = null;
        img.onerror = null;
        img.src = '';
      }
      activeImages.clear();
      textureAspectListeners.clear();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      composer?.dispose();
      orbitalExplosion3d.dispose();
      introToRuin3d.dispose();
      spatialTheater3d.dispose();
      observatorySpatialLyrics.dispose();
      opticsOverlay.dispose();
      renderer.domElement.style.filter = '';
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableTexs.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
