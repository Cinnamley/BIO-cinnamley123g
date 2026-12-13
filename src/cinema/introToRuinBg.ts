import type { ActDefinition } from './trackCatalog';

/* ==========================================================================
   INTRO TO RUIN (A-Saph · 175 BPM · Chapter 1 Boss) — AUTHENTIC WEBGL BG
   Pure background shader & choreography engine (ZERO rhythm-game highway).
   Faithfully ports the exact WebGL passes (triangle_mosaic, adjustment,
   50-slice glitch, radial rgb_split), golden beam particles (F6), boss CG
   reveal, and "BE AFRAID. / CHILD OF MAN." cut-in from introtoruin_export.
   ========================================================================== */

export const INTRO_TO_RUIN_DURATION_SEC = 173.0;
export const INTRO_TO_RUIN_BPM = 175;
export const INTRO_TO_RUIN_INV_165_BEAT_MS = 60000 / 165;

export const INTRO_TO_RUIN_ACTS: readonly ActDefinition[] = [
  { id: 1, roman: 'I', name: 'Shattered Prelude', time: 0.0, label: '00:00' },
  { id: 2, roman: 'II', name: 'Glitch Awakening', time: 24.69, label: '00:24' },
  { id: 3, roman: 'III', name: 'Child of Man', time: 45.94, label: '00:45' },
  { id: 4, roman: 'IV', name: 'Hollow Monochrome', time: 87.77, label: '01:27' },
  { id: 5, roman: 'V', name: 'Boss Awakening', time: 117.94, label: '01:57' },
] as const;

/** Exact 9 major brightness flash + RGB split drop timestamps (ms) from introtoruin_source.js */
export const INTRO_K6_MS: readonly number[] = [
  2743, 13714, 24686, 30171, 35657, 46629, 57600, 68571, 85029,
] as const;

const INTRO_D6_MS = 60000 / 175 / 2;

const INTRO_KRE_RAW_MS: readonly number[] = [
  24686.66666666665 + 100, 30171.66666666665 + 100, 35657.66666666665 + 100,
  46746.66666666665, 47369.66666666665, 48084.66666666665, 48790.66666666665,
  49448.66666666665, 50123.66666666665, 50836.66666666665, 51517.66666666665,
  52205.66666666665, 52888.66666666665, 53564.66666666665, 54285.66666666665,
  54949.66666666665, 55635.66666666665, 56309.66666666665, 56993.66666666665,
  57719.66666666665, 58373.66666666665, 59064.66666666665, 59740.66666666665,
  60436.66666666665, 61119.66666666665, 61807.66666666665, 62485.66666666665,
  63177.66666666665, 63877.66666666665, 64551.66666666665, 65238.66666666665,
  65919.66666666666, 66598.66666666666, 67311.66666666666, 68027.66666666666,
  68652.66666666666, 69344.66666666666, 69835.66666666666, 70385.66666666666,
  70744.66666666666, 70898.66666666666, 71394.66666666666, 72085.66666666666,
  72569.66666666666, 73111.66666666666, 73474.66666666666, 73631.66666666666,
  74174.66666666666, 76532.66666666666, 76705.66666666666, 76862.66666666666,
  79262.66666666666, 79426.66666666666, 79611.66666666666, 80313.66666666666,
  80829.66666666666, 81356.66666666666, 81694.66666666666, 81866.66666666666,
  82328.66666666666, 82690.66666666666, 83075.66666666666, 83591.66666666666,
  84047.66666666666, 84576.66666666666, 85076.66666666666, 118027.66666666666,
  118716.66666666666, 120089.66666666666, 120789.66666666666, 121448.66666666666,
  121998.66666666666, 122479.66666666666, 122828.66666666666, 123473.66666666666,
  124221.66666666666, 124911.66666666666, 125564.66666666666, 126254.66666666666,
  126881.66666666666, 127397.66666666666, 128290.66666666666, 128971.66666666666,
  129670.66666666666, 130034.66666666666, 130367.66666666666, 130699.66666666666,
  131049.66666666666, 132451.66666666666, 132807.66666666666, 133108.66666666666,
  133281.66666666666, 133441.66666666666, 133758.66666666666, 135157.66666666666,
  135523.66666666666, 135858.66666666666, 136201.66666666666, 136542.66666666666,
  137218.66666666666, 137898.66666666666, 138614.66666666666, 139233.66666666666,
  139960.66666666666, 142732.66666666666, 145476.66666666666, 146840.66666666666,
  148190.66666666666, 148902.66666666666, 149565.66666666666, 150266.66666666666,
  150924.66666666666, 151299.66666666666, 151624.66666666666, 151991.66666666666,
  152307.66666666666, 153686.66666666666, 154043.66666666666, 154382.66666666666,
  154725.66666666666, 155058.66666666666, 156416.66666666666, 157128.66666666666,
  157458.66666666666, 157783.66666666666, 158491.66666666666, 159183.66666666666,
] as const;

/** Exact 127 beat-snapped glitch triggers (ms) matching M6 in introtoruin_source.js */
export const INTRO_M6_MS: readonly number[] = INTRO_KRE_RAW_MS.map(
  (t) => Math.round((t - 100) / INTRO_D6_MS) * INTRO_D6_MS,
);

/** Binary search for last element <= val (exact P6 helper) */
export function introBinarySearchLastLE(arr: readonly number[], val: number): number {
  let lo = 0;
  let hi = arr.length - 1;
  let idx = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] <= val) {
      idx = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return idx;
}

/** Exact linear range map (ae helper) */
export function introLinearMap(
  t: number,
  inStart: number,
  inEnd: number,
  outStart: number,
  outEnd: number,
): number {
  if (t < inStart) return outStart;
  if (t > inEnd) return outEnd;
  if (outStart === outEnd) return outStart;
  return ((t - inStart) / (inEnd - inStart)) * (outEnd - outStart) + outStart;
}

/** Exact easeOutQuint range map (Ce helper) */
export function introEaseOutQuintMap(
  t: number,
  inStart: number,
  inEnd: number,
  outStart: number,
  outEnd: number,
): number {
  if (t < inStart) return outStart;
  if (t > inEnd) return outEnd;
  if (outStart === outEnd) return outStart;
  const p = (t - inStart) / (inEnd - inStart);
  const eased = 1 - Math.pow(1 - p, 5);
  return eased * (outEnd - outStart) + outStart;
}

export interface IntroToRuinTimelineState {
  brightVal: number;
  satVal: number;
  bossCgAlpha: number;
  showBossText: boolean;
  rgbX: number;
  rgbY: number;
  glitchOffset: number;
  useGlitch: boolean;
  k6Index: number;
  m6Index: number;
  activeGlitchKey: number;
}

/**
 * Pure evaluation of the Intro to Ruin Pre(t) shader choreography at timestamp `timeMs`.
 * Strictly background-only (no UIContainer/highway state).
 */
export function evaluateIntroToRuinState(
  timeMs: number,
  viewportWidth: number,
): IntroToRuinTimelineState {
  const F = Number.isFinite(timeMs) ? Math.max(0, timeMs) : 0;
  const w = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 1280;

  const k6Index = introBinarySearchLastLE(INTRO_K6_MS, F);
  const k6Time = k6Index >= 0 ? INTRO_K6_MS[k6Index] : undefined;

  let brightVal = 1.0;
  let rgbX = 0;
  let rgbY = 0;

  if (k6Time !== undefined) {
    brightVal = introLinearMap(F, k6Time, k6Time + 500, 1.3, 1.0);
    const M = introLinearMap(F, k6Time, k6Time + INTRO_TO_RUIN_INV_165_BEAT_MS, 0.005, 0);
    rgbX = M === 0 ? 0 : -M;
    rgbY = M === 0 ? 0 : -M * 1.5;
  }

  let satVal = 1.0;
  if (F > 87771 && F < 91514) {
    satVal = introLinearMap(F, 87771, 90514, 1, 0);
  } else if (F >= 91514 && F <= 112457) {
    satVal = 0.0;
  } else if (F > 112457 && F < 115857) {
    satVal = introLinearMap(F, 112457, 114857, 0, 1);
  }

  const bossCgAlpha = introEaseOutQuintMap(F, 117943, 118443, 0, 1);
  const showBossText = F > 45943 && F < 46629;

  const m6Index = introBinarySearchLastLE(INTRO_M6_MS, F);
  const m6Time = k6Index >= 0 && m6Index >= 0 ? INTRO_M6_MS[m6Index] : undefined;
  let glitchOffset = 0;
  if (m6Time !== undefined) {
    const M = introLinearMap(F, m6Time, m6Time + 500, 0.005, 0);
    if (F <= m6Time + 500) {
      rgbX = M === 0 ? 0 : -M;
      rgbY = M === 0 ? 0 : -M * 1.5;
    }
    glitchOffset = w * 0.02 * introEaseOutQuintMap(F, m6Time, m6Time + 500, 1, 0);
  }

  return {
    brightVal,
    satVal,
    bossCgAlpha,
    showBossText,
    rgbX,
    rgbY,
    glitchOffset,
    useGlitch: glitchOffset > 1,
    k6Index,
    m6Index,
    activeGlitchKey: m6Time ?? -1,
  };
}

/** Computes aspect-preserving cover UV transform with gentle parallax overscan */
export function computeCoverUvTransform(
  viewW: number,
  viewH: number,
  imgW: number,
  imgH: number,
  parallaxX: number,
  parallaxY: number,
): { scaleX: number; scaleY: number; offsetX: number; offsetY: number } {
  const safeViewW = Math.max(1, viewW);
  const safeViewH = Math.max(1, viewH);
  const safeImgW = Math.max(1, imgW);
  const safeImgH = Math.max(1, imgH);
  const viewAspect = safeViewW / safeViewH;
  const imgAspect = safeImgW / safeImgH;

  let baseScaleX = 1;
  let baseScaleY = 1;
  if (viewAspect > imgAspect) {
    baseScaleY = imgAspect / viewAspect;
  } else {
    baseScaleX = viewAspect / imgAspect;
  }

  // Slight 3% overscan so mouse/gyro parallax glides smoothly without ever exposing edges
  const overscan = 0.97;
  const scaleX = baseScaleX * overscan;
  const scaleY = baseScaleY * overscan;
  const px = Math.max(-1, Math.min(1, Number.isFinite(parallaxX) ? parallaxX : 0));
  const py = Math.max(-1, Math.min(1, Number.isFinite(parallaxY) ? parallaxY : 0));
  const maxDriftX = Math.max(0, (1 - scaleX) * 0.5);
  const maxDriftY = Math.max(0, (1 - scaleY) * 0.5);
  const driftX = Math.min(maxDriftX, 0.014) * px;
  const driftY = Math.min(maxDriftY, 0.014) * -py;

  return {
    scaleX,
    scaleY,
    offsetX: (1 - scaleX) * 0.5 + driftX,
    offsetY: (1 - scaleY) * 0.5 + driftY,
  };
}

/* ==========================================================================
   EXACT EXTRACTED WEBGL SHADERS (from introtoruin_export/shaders/)
   ========================================================================== */

const STD_VERT = `
  attribute vec2 aVertexPosition;
  attribute vec2 aTextureCoord;
  uniform vec2 uUvScale;
  uniform vec2 uUvOffset;
  varying vec2 vTextureCoord;
  void main(void) {
    gl_Position = vec4(aVertexPosition, 0.0, 1.0);
    vTextureCoord = aTextureCoord * uUvScale + uUvOffset;
  }
`;

const PASSTHROUGH_FRAG = `
  precision mediump float;
  varying vec2 vTextureCoord;
  uniform sampler2D uSampler;
  uniform float uAlpha;
  void main(void) {
    vec4 c = texture2D(uSampler, vTextureCoord);
    gl_FragColor = vec4(c.rgb, c.a * uAlpha);
  }
`;

const TRIANGLE_MOSAIC_FRAG = `
  precision mediump float;

  varying vec2 vTextureCoord;
  uniform float uSize;
  uniform sampler2D uSampler;
  uniform float uTime;
  uniform vec4 uTextureInputSize;
  uniform int uRadius;

  float random(vec2 st) {
    return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
  }
  float random2(vec2 st) {
    return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
  }

  void main() {
    float gridSize = uSize;
    vec2 coord = vTextureCoord * gridSize;
    float yPrime = coord.y * 0.75;
    float xPrime = coord.x - yPrime * 0.7;
    vec2 p = vec2(xPrime, yPrime);
    vec2 id = floor(p);
    vec2 f = fract(p);
    float randomID = random2(id * 0.48975843) * 10.0;
    float isTopTriangle = step(1.0, f.x + f.y);
    vec2 triId = id + vec2(randomID - fract(randomID));
    float triRnd = random(triId);

    vec2 offsetUV = vTextureCoord;
    if (triRnd > 0.4) {
      float angle = triRnd * 6.28318;
      vec2 shiftDir = vec2(cos(angle), sin(angle));
      float strength = 0.04;
      float anim = sin(uTime * 1.5 + triRnd * 10.0);
      offsetUV += shiftDir * strength * (0.8 + 0.2 * anim);
    }

    vec4 texColor = texture2D(uSampler, offsetUV);
    float factor2 = 1.0;
    if (triRnd > 0.4) {
      factor2 = 0.6;
    }
    float factor3 = sin(uTime * 1.5 + triRnd * 10.0) * 0.4;
    float randomShade = random2(id + vec2(isTopTriangle * 1.7, 3.1)) * 1.0;
    vec3 glassColor = texColor.rgb * (factor2 + triRnd - (factor3 * 0.5));

    gl_FragColor = vec4(glassColor, texColor.a);
  }
`;

const ADJUSTMENT_FRAG = `
  precision mediump float;

  varying vec2 vTextureCoord;
  uniform sampler2D uSampler;

  uniform float gamma;
  uniform float contrast;
  uniform float saturation;
  uniform float brightness;
  uniform float red;
  uniform float green;
  uniform float blue;
  uniform float alpha;

  void main(void) {
    vec4 c = texture2D(uSampler, vTextureCoord);

    if (c.a > 0.0) {
      c.rgb /= c.a;

      vec3 rgb = pow(c.rgb, vec3(1.0 / gamma));
      rgb = mix(vec3(0.5), mix(vec3(dot(vec3(0.2125, 0.7154, 0.0721), rgb)), rgb, saturation), contrast);
      rgb.r *= red;
      rgb.g *= green;
      rgb.b *= blue;
      c.rgb = rgb * brightness;

      c.rgb *= c.a;
    }

    gl_FragColor = c * alpha;
  }
`;

const GLITCH_FRAG = `
  precision mediump float;

  varying vec2 vTextureCoord;
  uniform sampler2D uSampler;

  uniform vec4 filterArea;
  uniform vec4 filterClamp;
  uniform vec2 dimensions;
  uniform float aspect;

  uniform sampler2D displacementMap;
  uniform float offset;
  uniform float sinDir;
  uniform float cosDir;
  uniform int fillMode;

  uniform float seed;
  uniform vec2 red;
  uniform vec2 green;
  uniform vec2 blue;

  const int TRANSPARENT = 0;
  const int ORIGINAL = 1;
  const int LOOP = 2;
  const int CLAMP = 3;
  const int MIRROR = 4;

  void main(void) {
    vec2 coord = (vTextureCoord * filterArea.xy) / dimensions;

    if (coord.x > 1.0 || coord.y > 1.0) {
      return;
    }

    float cx = coord.x - 0.5;
    float cy = (coord.y - 0.5) * aspect;
    float ny = (-sinDir * cx + cosDir * cy) / aspect + 0.5;

    ny = ny > 1.0 ? 2.0 - ny : (ny < 0.0 ? -ny : ny);

    vec4 dc = texture2D(displacementMap, vec2(0.5, ny));

    float displacement = (dc.r - dc.g) * (offset / filterArea.x);

    coord = vTextureCoord + vec2(cosDir * displacement, sinDir * displacement * aspect);

    if (fillMode == CLAMP) {
      coord = clamp(coord, filterClamp.xy, filterClamp.zw);
    } else {
      if (coord.x > filterClamp.z) {
        if (fillMode == TRANSPARENT) {
          discard;
        } else if (fillMode == LOOP) {
          coord.x -= filterClamp.z;
        } else if (fillMode == MIRROR) {
          coord.x = filterClamp.z * 2.0 - coord.x;
        }
      } else if (coord.x < filterClamp.x) {
        if (fillMode == TRANSPARENT) {
          discard;
        } else if (fillMode == LOOP) {
          coord.x += filterClamp.z;
        } else if (fillMode == MIRROR) {
          coord.x *= -filterClamp.z;
        }
      }

      if (coord.y > filterClamp.w) {
        if (fillMode == TRANSPARENT) {
          discard;
        } else if (fillMode == LOOP) {
          coord.y -= filterClamp.w;
        } else if (fillMode == MIRROR) {
          coord.y = filterClamp.w * 2.0 - coord.y;
        }
      } else if (coord.y < filterClamp.y) {
        if (fillMode == TRANSPARENT) {
          discard;
        } else if (fillMode == LOOP) {
          coord.y += filterClamp.w;
        } else if (fillMode == MIRROR) {
          coord.y *= -filterClamp.w;
        }
      }
    }

    gl_FragColor.r = texture2D(uSampler, coord + red * (1.0 - seed * 0.4) / filterArea.xy).r;
    gl_FragColor.g = texture2D(uSampler, coord + green * (1.0 - seed * 0.3) / filterArea.xy).g;
    gl_FragColor.b = texture2D(uSampler, coord + blue * (1.0 - seed * 0.2) / filterArea.xy).b;
    gl_FragColor.a = texture2D(uSampler, coord).a;
  }
`;

const RGB_SPLIT_FRAG = `
  precision mediump float;

  varying vec2 vTextureCoord;
  uniform sampler2D uSampler;

  uniform vec2 uResolution;
  uniform vec2 uRed;
  uniform vec2 uGreen;
  uniform vec2 uBlue;

  void main(void) {
    vec2 p = (vTextureCoord * 2.0 - 1.0) *
      (uResolution / min(uResolution.x, uResolution.y));

    gl_FragColor.r = texture2D(uSampler, vTextureCoord + uRed * p).r;
    gl_FragColor.g = texture2D(uSampler, vTextureCoord + uGreen * p).g;
    gl_FragColor.b = texture2D(uSampler, vTextureCoord + uBlue * p).b;
    gl_FragColor.a = texture2D(uSampler, vTextureCoord).a;
  }
`;

/* ==========================================================================
   WEBGL STAGE CONTROLLER
   ========================================================================== */

export type IntroToRuinRenderMode = 'visible' | 'headless' | 'off';

export interface IntroToRuinQualityOptions {
  maxDpr: number;
  particleScale: number;
}

export interface IntroToRuinFrameInput {
  dt: number;
  songTimeSec: number;
  playing: boolean;
  parallaxX: number;
  parallaxY: number;
}

export interface IntroToRuinBgController {
  update: (input: IntroToRuinFrameInput) => void;
  setRenderMode: (mode: IntroToRuinRenderMode) => void;
  setQualityOptions: (opts: IntroToRuinQualityOptions) => void;
  getCanvas: () => HTMLCanvasElement;
  captureCanvas: () => HTMLCanvasElement | null;
  resetTimeline: () => void;
  dispose: () => void;
}

interface TextureEntry {
  tex: WebGLTexture;
  w: number;
  h: number;
}

interface FboEntry {
  fbo: WebGLFramebuffer;
  tex: WebGLTexture;
  w: number;
  h: number;
}

interface GoldenParticle {
  side: 0 | 1;
  xNorm: number;
  yNorm: number;
  spawnMs: number;
  alpha: number;
}

interface CachedProgram {
  program: WebGLProgram;
  aPos: number;
  aUv: number;
  uUvScale: WebGLUniformLocation | null;
  uUvOffset: WebGLUniformLocation | null;
  uSampler: WebGLUniformLocation | null;
  uniforms: Record<string, WebGLUniformLocation | null>;
}

const ASSET_URLS = {
  ch1boss: './media/introtoruin/ch1boss.png',
  bossCg: './media/introtoruin/boss.jpg',
  goldenParticle: './media/introtoruin/golden.png',
} as const;

export function createIntroToRuinBgStage(container: HTMLElement): IntroToRuinBgController | null {
  const canvas = document.createElement('canvas');
  canvas.className = 'intro-ruin-bg-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  container.appendChild(canvas);

  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });

  if (!gl) {
    canvas.remove();
    return null;
  }

  const onContextLost = (e: Event) => {
    e.preventDefault();
  };
  canvas.addEventListener('webglcontextlost', onContextLost, false);

  let disposed = false;
  let renderMode: IntroToRuinRenderMode = 'off';
  let maxDpr = 1.6;
  let particleScale = 1.0;
  let assetsStarted = false;
  let animTime = 0;
  let lastGlitchRefreshMs = -1;
  let lastGlitchTrigger = -1;
  let lastInput: IntroToRuinFrameInput = {
    dt: 0.016,
    songTimeSec: 0,
    playing: false,
    parallaxX: 0,
    parallaxY: 0,
  };

  container.style.display = 'none';

  const compiledShaders: WebGLShader[] = [];
  const compiledPrograms: WebGLProgram[] = [];

  function compileShader(type: number, src: string): WebGLShader | null {
    const sh = gl!.createShader(type);
    if (!sh) return null;
    gl!.shaderSource(sh, src);
    gl!.compileShader(sh);
    if (!gl!.getShaderParameter(sh, gl!.COMPILE_STATUS)) {
      gl!.deleteShader(sh);
      return null;
    }
    compiledShaders.push(sh);
    return sh;
  }

  function createCachedProgram(
    vertSrc: string,
    fragSrc: string,
    uniformNames: readonly string[],
  ): CachedProgram | null {
    const vs = compileShader(gl!.VERTEX_SHADER, vertSrc);
    const fs = compileShader(gl!.FRAGMENT_SHADER, fragSrc);
    if (!vs || !fs) return null;
    const program = gl!.createProgram();
    if (!program) return null;
    gl!.attachShader(program, vs);
    gl!.attachShader(program, fs);
    gl!.linkProgram(program);
    if (!gl!.getProgramParameter(program, gl!.LINK_STATUS)) {
      gl!.deleteProgram(program);
      return null;
    }
    compiledPrograms.push(program);
    const uniforms: Record<string, WebGLUniformLocation | null> = {};
    for (const name of uniformNames) {
      uniforms[name] = gl!.getUniformLocation(program, name);
    }
    return {
      program,
      aPos: gl!.getAttribLocation(program, 'aVertexPosition'),
      aUv: gl!.getAttribLocation(program, 'aTextureCoord'),
      uUvScale: gl!.getUniformLocation(program, 'uUvScale'),
      uUvOffset: gl!.getUniformLocation(program, 'uUvOffset'),
      uSampler: gl!.getUniformLocation(program, 'uSampler'),
      uniforms,
    };
  }

  const progPass = createCachedProgram(STD_VERT, PASSTHROUGH_FRAG, ['uAlpha']);
  const progMosaic = createCachedProgram(STD_VERT, TRIANGLE_MOSAIC_FRAG, [
    'uSize',
    'uTime',
    'uTextureInputSize',
  ]);
  const progAdj = createCachedProgram(STD_VERT, ADJUSTMENT_FRAG, [
    'gamma',
    'contrast',
    'saturation',
    'brightness',
    'red',
    'green',
    'blue',
    'alpha',
  ]);
  const progRgb = createCachedProgram(STD_VERT, RGB_SPLIT_FRAG, [
    'uResolution',
    'uRed',
    'uGreen',
    'uBlue',
  ]);
  const progGlitch = createCachedProgram(STD_VERT, GLITCH_FRAG, [
    'displacementMap',
    'filterArea',
    'filterClamp',
    'dimensions',
    'aspect',
    'offset',
    'sinDir',
    'cosDir',
    'fillMode',
    'seed',
    'red',
    'green',
    'blue',
  ]);

  if (!progPass || !progMosaic || !progAdj || !progRgb || !progGlitch) {
    canvas.remove();
    return null;
  }

  // Static fullscreen quad (-1..1 pos, 0..1 uv) + reusable dynamic particle quad buffer (zero per-frame alloc)
  const fullQuadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, fullQuadBuf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([
      -1, -1, 0, 0,
       1, -1, 1, 0,
      -1,  1, 0, 1,
       1,  1, 1, 1,
    ]),
    gl.STATIC_DRAW,
  );

  const particleQuadData = new Float32Array(16);
  const particleQuadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, particleQuadBuf);
  gl.bufferData(gl.ARRAY_BUFFER, particleQuadData, gl.DYNAMIC_DRAW);

  function bindBufferAttribs(prog: CachedProgram, buf: WebGLBuffer | null) {
    gl!.bindBuffer(gl!.ARRAY_BUFFER, buf);
    if (prog.aPos >= 0) {
      gl!.enableVertexAttribArray(prog.aPos);
      gl!.vertexAttribPointer(prog.aPos, 2, gl!.FLOAT, false, 16, 0);
    }
    if (prog.aUv >= 0) {
      gl!.enableVertexAttribArray(prog.aUv);
      gl!.vertexAttribPointer(prog.aUv, 2, gl!.FLOAT, false, 16, 8);
    }
  }

  function createTexture(source: TexImageSource | null): WebGLTexture | null {
    const tex = gl!.createTexture();
    if (!tex) return null;
    gl!.bindTexture(gl!.TEXTURE_2D, tex);
    gl!.pixelStorei(gl!.UNPACK_FLIP_Y_WEBGL, 1);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
    if (source) {
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, source);
    }
    return tex;
  }

  function createFbo(w: number, h: number): FboEntry | null {
    const fbo = gl!.createFramebuffer();
    const tex = gl!.createTexture();
    if (!fbo || !tex) return null;
    gl!.bindTexture(gl!.TEXTURE_2D, tex);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, w, h, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, fbo);
    gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, tex, 0);
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
    return { fbo, tex, w, h };
  }

  let fboScene: FboEntry | null = null;
  let fboPing: FboEntry | null = null;
  let fboPong: FboEntry | null = null;

  // 50-slice Glitch Displacement Map (preallocated buffers, zero per-frame alloc)
  const GLITCH_SLICES = 50;
  const GLITCH_SAMPLE_SIZE = 512;
  const glitchSizes = new Float32Array(GLITCH_SLICES);
  const glitchOffsets = new Float32Array(GLITCH_SLICES);
  const glitchCanvas = document.createElement('canvas');
  glitchCanvas.width = 4;
  glitchCanvas.height = GLITCH_SAMPLE_SIZE;
  const glitchCtx = glitchCanvas.getContext('2d');
  const glitchDispTex = gl.createTexture();
  if (glitchDispTex) {
    gl.bindTexture(gl.TEXTURE_2D, glitchDispTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  }

  function refreshGlitchSlices() {
    if (!glitchCtx || !glitchDispTex) return;
    let remaining = 1;
    const stepBase = Math.sqrt(1 / GLITCH_SLICES);
    for (let i = 0; i < GLITCH_SLICES - 1; i++) {
      const len = Math.max(stepBase * remaining * Math.random(), 8 / GLITCH_SAMPLE_SIZE);
      glitchSizes[i] = len;
      remaining -= len;
    }
    glitchSizes[GLITCH_SLICES - 1] = Math.max(0, remaining);
    for (let i = 0; i < GLITCH_SLICES; i++) {
      glitchOffsets[i] = Math.random() * (Math.random() < 0.5 ? -1 : 1);
    }

    glitchCtx.clearRect(0, 0, 4, GLITCH_SAMPLE_SIZE);
    let y = 0;
    for (let i = 0; i < GLITCH_SLICES; i++) {
      const val = Math.floor(glitchOffsets[i] * 256);
      const h = glitchSizes[i] * GLITCH_SAMPLE_SIZE;
      const r = val > 0 ? val : 0;
      const g = val < 0 ? -val : 0;
      glitchCtx.fillStyle = `rgb(${r},${g},0)`;
      glitchCtx.fillRect(0, y >> 0, 4, (h + 1) >> 0);
      y += h;
    }
    gl!.bindTexture(gl!.TEXTURE_2D, glitchDispTex);
    gl!.pixelStorei(gl!.UNPACK_FLIP_Y_WEBGL, 1);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, glitchCanvas);
  }
  refreshGlitchSlices();

  // Boss Cut-in Text ("BE AFRAID.\nCHILD OF MAN.") rendered onto offscreen canvas & filtered with DS(2)
  const bossTextCanvas = document.createElement('canvas');
  const bossTextCtx = bossTextCanvas.getContext('2d');
  let texBossText: WebGLTexture | null = null;
  let bossTextNeedsRedraw = true;

  function renderBossTextTexture() {
    if (!bossTextCtx || disposed) return;
    const w = canvas.width || 1280;
    const h = canvas.height || 720;
    if (bossTextCanvas.width !== w || bossTextCanvas.height !== h) {
      bossTextCanvas.width = w;
      bossTextCanvas.height = h;
    }
    bossTextCtx.clearRect(0, 0, w, h);
    const fontSize = Math.max(28, Math.round(Math.min(w * 0.112, h * 0.19)));
    bossTextCtx.font = `700 ${fontSize}px "PixelCraft Bold", "PixelCraft", monospace`;
    bossTextCtx.textAlign = 'center';
    bossTextCtx.textBaseline = 'middle';
    bossTextCtx.fillStyle = 'rgb(240, 169, 88)';
    bossTextCtx.fillText('BE AFRAID.', w * 0.5, h * 0.41);
    bossTextCtx.fillText('CHILD OF MAN.', w * 0.5, h * 0.59);

    if (!texBossText) {
      texBossText = createTexture(bossTextCanvas);
    } else {
      gl!.bindTexture(gl!.TEXTURE_2D, texBossText);
      gl!.pixelStorei(gl!.UNPACK_FLIP_Y_WEBGL, 1);
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, bossTextCanvas);
    }
    bossTextNeedsRedraw = false;
  }

  // Re-render Boss Cut-in texture automatically once PixelCraft Bold finishes loading
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    document.fonts.ready.then(() => {
      if (!disposed) {
        bossTextNeedsRedraw = true;
      }
    });
  }

  // Lazy-loaded image textures (only fetched once custom4 is actually activated)
  const textures: Partial<Record<keyof typeof ASSET_URLS, TextureEntry>> = {};

  function loadImageTex(key: keyof typeof ASSET_URLS, url: string) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (disposed) return;
      const tex = createTexture(img);
      if (tex) {
        textures[key] = { tex, w: img.naturalWidth || img.width || 1600, h: img.naturalHeight || img.height || 900 };
        if (renderMode !== 'off') {
          renderFrame(lastInput, false);
        }
      }
    };
    img.src = url;
  }

  function ensureAssetsLoaded() {
    if (assetsStarted) return;
    assetsStarted = true;
    loadImageTex('ch1boss', ASSET_URLS.ch1boss);
    loadImageTex('bossCg', ASSET_URLS.bossCg);
    loadImageTex('goldenParticle', ASSET_URLS.goldenParticle);
    // Warm up PixelCraft Bold webfont in background
    if (typeof document !== 'undefined' && document.fonts?.load) {
      document.fonts.load('700 48px "PixelCraft Bold"').then(() => {
        if (!disposed) bossTextNeedsRedraw = true;
      }).catch(() => {});
    }
  }

  // 30 F6 Golden Beam Particles (15 left wing, 15 right wing)
  const particles: GoldenParticle[] = [];
  for (let i = 0; i < 30; i++) {
    const side: 0 | 1 = i < 15 ? 0 : 1;
    particles.push({
      side,
      xNorm: side === 0 ? Math.random() * 0.35 : 0.65 + Math.random() * 0.35,
      yNorm: -Math.random() * 2.0,
      spawnMs: 1500 + (0.5 - Math.random() * 0.5) * 2000,
      alpha: 0.2 + Math.random() * 0.6,
    });
  }

  function resizeFbosIfNeeded() {
    let w: number;
    let h: number;
    if (renderMode === 'headless') {
      // Lean 16:9 canvas feed for 3D Theater projection
      w = 960;
      h = 540;
    } else {
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const cssW = container.clientWidth || window.innerWidth || 1280;
      const cssH = container.clientHeight || window.innerHeight || 720;
      w = Math.max(320, Math.floor(cssW * dpr));
      h = Math.max(180, Math.floor(cssH * dpr));
    }

    if (canvas.width === w && canvas.height === h && fboScene) {
      if (bossTextNeedsRedraw) renderBossTextTexture();
      return;
    }

    canvas.width = w;
    canvas.height = h;
    for (const f of [fboScene, fboPing, fboPong]) {
      if (f) {
        gl!.deleteFramebuffer(f.fbo);
        gl!.deleteTexture(f.tex);
      }
    }
    fboScene = createFbo(w, h);
    fboPing = createFbo(w, h);
    fboPong = createFbo(w, h);
    bossTextNeedsRedraw = true;
    renderBossTextTexture();
  }

  function drawFullQuad(
    prog: CachedProgram,
    tex: WebGLTexture,
    uvScaleX = 1,
    uvScaleY = 1,
    uvOffsetX = 0,
    uvOffsetY = 0,
    setupUniforms?: () => void,
  ) {
    gl!.useProgram(prog.program);
    bindBufferAttribs(prog, fullQuadBuf);
    if (prog.uUvScale) gl!.uniform2f(prog.uUvScale, uvScaleX, uvScaleY);
    if (prog.uUvOffset) gl!.uniform2f(prog.uUvOffset, uvOffsetX, uvOffsetY);
    gl!.activeTexture(gl!.TEXTURE0);
    gl!.bindTexture(gl!.TEXTURE_2D, tex);
    if (prog.uSampler) gl!.uniform1i(prog.uSampler, 0);
    if (setupUniforms) setupUniforms();
    gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
  }

  function updateAndDrawParticles(songMs: number, dtMs: number, advanceMotion: boolean) {
    const pTex = textures.goldenParticle;
    if (!pTex) return;
    const activeCount = Math.max(10, Math.min(particles.length, Math.round(particles.length * particleScale)));

    gl!.useProgram(progPass!.program);
    gl!.enable(gl!.BLEND);
    gl!.blendFunc(gl!.SRC_ALPHA, gl!.ONE); // ADD blend matching Pixi we.ADD

    bindBufferAttribs(progPass!, particleQuadBuf);
    if (progPass!.uUvScale) gl!.uniform2f(progPass!.uUvScale, 1, 1);
    if (progPass!.uUvOffset) gl!.uniform2f(progPass!.uUvOffset, 0, 0);
    gl!.activeTexture(gl!.TEXTURE0);
    gl!.bindTexture(gl!.TEXTURE_2D, pTex.tex);
    if (progPass!.uSampler) gl!.uniform1i(progPass!.uSampler, 0);

    const uAlphaLoc = progPass!.uniforms.uAlpha;
    const speed = 15;
    const aspectRatio = canvas.width / Math.max(1, canvas.height);
    const halfW = 0.04;
    const halfH = 0.85 * Math.min(1.85, Math.max(0.75, aspectRatio));

    for (let i = 0; i < activeCount; i++) {
      const pt = particles[i];
      if (advanceMotion) {
        pt.yNorm += 0.02 * speed * (dtMs / 16) * 0.14;
      }
      const fade = introLinearMap(songMs, pt.spawnMs, pt.spawnMs + 500, 0, 1);
      if (pt.yNorm > 1.8) {
        pt.yNorm = -Math.random() * 1.6 - 0.3;
        pt.xNorm = pt.side === 0 ? Math.random() * 0.35 : 0.65 + Math.random() * 0.35;
        pt.spawnMs = songMs;
      }
      const cx = pt.xNorm * 2 - 1;
      const cy = 1 - pt.yNorm * 2;
      const x0 = cx - halfW;
      const x1 = cx + halfW;
      const y0 = cy - halfH;
      const y1 = cy + halfH;

      particleQuadData[0] = x0; particleQuadData[1] = y0; particleQuadData[2] = 0; particleQuadData[3] = 0;
      particleQuadData[4] = x1; particleQuadData[5] = y0; particleQuadData[6] = 1; particleQuadData[7] = 0;
      particleQuadData[8] = x0; particleQuadData[9] = y1; particleQuadData[10] = 0; particleQuadData[11] = 1;
      particleQuadData[12] = x1; particleQuadData[13] = y1; particleQuadData[14] = 1; particleQuadData[15] = 1;

      gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, particleQuadData);
      if (uAlphaLoc) gl!.uniform1f(uAlphaLoc, pt.alpha * fade * 0.5);
      gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
    }

    gl!.blendFunc(gl!.SRC_ALPHA, gl!.ONE_MINUS_SRC_ALPHA);
  }

  function renderFrame(input: IntroToRuinFrameInput, advanceState: boolean) {
    if (disposed || renderMode === 'off') return;
    ensureAssetsLoaded();
    resizeFbosIfNeeded();
    if (!fboScene || !fboPing || !fboPong) return;

    const dtMs = Math.min(50, Math.max(1, (Number.isFinite(input.dt) ? input.dt : 0.016) * 1000));
    if (advanceState) {
      const O = dtMs / 16.6667;
      animTime += O * 0.01;
    }

    const songMs = Math.max(0, (Number.isFinite(input.songTimeSec) ? input.songTimeSec : 0) * 1000);
    const st = evaluateIntroToRuinState(songMs, canvas.width);

    if (st.useGlitch && advanceState) {
      const nowPerf = typeof performance !== 'undefined' ? performance.now() : 0;
      if (st.activeGlitchKey !== lastGlitchTrigger || nowPerf - lastGlitchRefreshMs >= 28) {
        lastGlitchTrigger = st.activeGlitchKey;
        lastGlitchRefreshMs = nowPerf;
        refreshGlitchSlices();
      }
    }

    // === PASS 1: Render Pure Background Scene into fboScene (ZERO Highway / ZERO UIContainer) ===
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, fboScene.fbo);
    gl!.viewport(0, 0, canvas.width, canvas.height);
    gl!.clearColor(0, 0, 0, 1);
    gl!.clear(gl!.COLOR_BUFFER_BIT);
    gl!.enable(gl!.BLEND);
    gl!.blendFunc(gl!.SRC_ALPHA, gl!.ONE_MINUS_SRC_ALPHA);

    const ch1 = textures.ch1boss;
    if (ch1) {
      const uv = computeCoverUvTransform(
        canvas.width,
        canvas.height,
        ch1.w,
        ch1.h,
        input.parallaxX,
        input.parallaxY,
      );

      // Base dimmed ch1boss layer (0.35 alpha)
      drawFullQuad(progPass!, ch1.tex, uv.scaleX, uv.scaleY, uv.offsetX, uv.offsetY, () => {
        if (progPass!.uniforms.uAlpha) gl!.uniform1f(progPass!.uniforms.uAlpha, 0.35);
      });

      // DS(7) Triangle Mosaic ch1boss layer modulated cleanly by satVal alpha
      if (st.satVal > 0.001) {
        gl!.disable(gl!.BLEND);
        gl!.bindFramebuffer(gl!.FRAMEBUFFER, fboPong.fbo);
        gl!.viewport(0, 0, canvas.width, canvas.height);
        drawFullQuad(progMosaic!, ch1.tex, uv.scaleX, uv.scaleY, uv.offsetX, uv.offsetY, () => {
          if (progMosaic!.uniforms.uSize) gl!.uniform1f(progMosaic!.uniforms.uSize, 7.0);
          if (progMosaic!.uniforms.uTime) gl!.uniform1f(progMosaic!.uniforms.uTime, animTime);
          if (progMosaic!.uniforms.uTextureInputSize) {
            gl!.uniform4f(
              progMosaic!.uniforms.uTextureInputSize,
              canvas.width,
              canvas.height,
              1 / canvas.width,
              1 / canvas.height,
            );
          }
        });

        gl!.bindFramebuffer(gl!.FRAMEBUFFER, fboScene.fbo);
        gl!.viewport(0, 0, canvas.width, canvas.height);
        gl!.enable(gl!.BLEND);
        gl!.blendFunc(gl!.SRC_ALPHA, gl!.ONE_MINUS_SRC_ALPHA);
        drawFullQuad(progPass!, fboPong.tex, 1, 1, 0, 0, () => {
          if (progPass!.uniforms.uAlpha) gl!.uniform1f(progPass!.uniforms.uAlpha, st.satVal);
        });
      }
    }

    // Boss CG reveal (117,943 - 118,443 ms easeOutQuint)
    const boss = textures.bossCg;
    if (st.bossCgAlpha > 0.001 && boss) {
      const uv = computeCoverUvTransform(
        canvas.width,
        canvas.height,
        boss.w,
        boss.h,
        input.parallaxX * 0.8,
        input.parallaxY * 0.8,
      );
      drawFullQuad(progPass!, boss.tex, uv.scaleX, uv.scaleY, uv.offsetX, uv.offsetY, () => {
        if (progPass!.uniforms.uAlpha) gl!.uniform1f(progPass!.uniforms.uAlpha, st.bossCgAlpha);
      });
    }

    // 30 Additive Golden Beam Particles (F6)
    updateAndDrawParticles(songMs, dtMs, advanceState);

    // Boss Cut-in Text ("BE AFRAID.\nCHILD OF MAN.") filtered through DS(2) triangle mosaic
    if (st.showBossText && texBossText) {
      if (bossTextNeedsRedraw) renderBossTextTexture();
      drawFullQuad(progMosaic!, texBossText, 1, 1, 0, 0, () => {
        if (progMosaic!.uniforms.uSize) gl!.uniform1f(progMosaic!.uniforms.uSize, 2.0);
        if (progMosaic!.uniforms.uTime) gl!.uniform1f(progMosaic!.uniforms.uTime, animTime * 2.0);
        if (progMosaic!.uniforms.uTextureInputSize) {
          gl!.uniform4f(
            progMosaic!.uniforms.uTextureInputSize,
            canvas.width,
            canvas.height,
            1 / canvas.width,
            1 / canvas.height,
          );
        }
      });
    }

    gl!.disable(gl!.BLEND);

    // === PASS 2: Stage Post-Processing Chain (Adjustment -> Optional Glitch -> RGBSplit) ===
    // Pass A: AdjustmentFilter -> fboPing
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, fboPing.fbo);
    gl!.viewport(0, 0, canvas.width, canvas.height);
    drawFullQuad(progAdj!, fboScene.tex, 1, 1, 0, 0, () => {
      const u = progAdj!.uniforms;
      if (u.gamma) gl!.uniform1f(u.gamma, 1.0);
      if (u.contrast) gl!.uniform1f(u.contrast, 1.0);
      if (u.saturation) gl!.uniform1f(u.saturation, st.satVal);
      if (u.brightness) gl!.uniform1f(u.brightness, st.brightVal);
      if (u.red) gl!.uniform1f(u.red, 1.0);
      if (u.green) gl!.uniform1f(u.green, 1.0);
      if (u.blue) gl!.uniform1f(u.blue, 1.0);
      if (u.alpha) gl!.uniform1f(u.alpha, 1.0);
    });

    let stageOutTex = fboPing.tex;

    // Pass B: GlitchFilter -> fboPong (only when glitchOffset > 1)
    if (st.useGlitch && glitchDispTex) {
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, fboPong.fbo);
      gl!.viewport(0, 0, canvas.width, canvas.height);
      drawFullQuad(progGlitch!, stageOutTex, 1, 1, 0, 0, () => {
        const u = progGlitch!.uniforms;
        gl!.activeTexture(gl!.TEXTURE1);
        gl!.bindTexture(gl!.TEXTURE_2D, glitchDispTex);
        if (u.displacementMap) gl!.uniform1i(u.displacementMap, 1);
        if (u.filterArea) {
          gl!.uniform4f(u.filterArea, canvas.width, canvas.height, 1 / canvas.width, 1 / canvas.height);
        }
        if (u.filterClamp) gl!.uniform4f(u.filterClamp, 0.0, 0.0, 1.0, 1.0);
        if (u.dimensions) gl!.uniform2f(u.dimensions, canvas.width, canvas.height);
        if (u.aspect) gl!.uniform1f(u.aspect, canvas.height / Math.max(1, canvas.width));
        if (u.offset) gl!.uniform1f(u.offset, st.glitchOffset);
        if (u.sinDir) gl!.uniform1f(u.sinDir, 0.0);
        if (u.cosDir) gl!.uniform1f(u.cosDir, 1.0);
        if (u.fillMode) gl!.uniform1i(u.fillMode, 3); // CLAMP
        if (u.seed) gl!.uniform1f(u.seed, Math.random());
        if (u.red) gl!.uniform2f(u.red, 0, 0);
        if (u.green) gl!.uniform2f(u.green, 0, 0);
        if (u.blue) gl!.uniform2f(u.blue, 0, 0);
      });
      stageOutTex = fboPong.tex;
    }

    // Pass C: RGBSplitFilter -> Screen (null framebuffer)
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
    gl!.viewport(0, 0, canvas.width, canvas.height);
    drawFullQuad(progRgb!, stageOutTex, 1, 1, 0, 0, () => {
      const u = progRgb!.uniforms;
      if (u.uResolution) gl!.uniform2f(u.uResolution, canvas.width, canvas.height);
      if (u.uRed) gl!.uniform2f(u.uRed, st.rgbX, st.rgbY);
      if (u.uGreen) gl!.uniform2f(u.uGreen, st.rgbX, st.rgbY);
      if (u.uBlue) gl!.uniform2f(u.uBlue, 0, 0);
    });

    if (renderMode === 'headless') {
      gl!.flush();
    }
  }

  return {
    update(input: IntroToRuinFrameInput) {
      lastInput = input;
      renderFrame(input, true);
    },
    setRenderMode(mode: IntroToRuinRenderMode) {
      if (renderMode === mode) return;
      renderMode = mode;
      container.style.display = mode === 'visible' ? '' : 'none';
      if (mode !== 'off') {
        ensureAssetsLoaded();
        resizeFbosIfNeeded();
        renderFrame(lastInput, false);
      }
    },
    setQualityOptions(opts: IntroToRuinQualityOptions) {
      maxDpr = Math.max(1, Math.min(2, Number.isFinite(opts.maxDpr) ? opts.maxDpr : 1.5));
      particleScale = Math.max(0.35, Math.min(1, Number.isFinite(opts.particleScale) ? opts.particleScale : 1));
    },
    getCanvas() {
      return canvas;
    },
    captureCanvas() {
      if (disposed || renderMode === 'off') return null;
      // Synchronously re-render the current frame so drawImage reads a populated WebGL buffer
      renderFrame(lastInput, false);
      return canvas;
    },
    resetTimeline() {
      lastGlitchTrigger = -1;
      lastGlitchRefreshMs = -1;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const f of [fboScene, fboPing, fboPong]) {
        if (f) {
          gl.deleteFramebuffer(f.fbo);
          gl.deleteTexture(f.tex);
        }
      }
      fboScene = null;
      fboPing = null;
      fboPong = null;
      for (const entry of Object.values(textures)) {
        if (entry) gl.deleteTexture(entry.tex);
      }
      if (texBossText) gl.deleteTexture(texBossText);
      if (glitchDispTex) gl.deleteTexture(glitchDispTex);
      if (fullQuadBuf) gl.deleteBuffer(fullQuadBuf);
      if (particleQuadBuf) gl.deleteBuffer(particleQuadBuf);
      for (const prog of compiledPrograms) gl.deleteProgram(prog);
      for (const sh of compiledShaders) gl.deleteShader(sh);
      canvas.removeEventListener('webglcontextlost', onContextLost, false);
      try {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      } catch {
        // Ignore if context is already lost
      }
      canvas.remove();
      container.style.display = 'none';
    },
  };
}
