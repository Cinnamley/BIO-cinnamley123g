import {
  FORLOOP_LANE_COLORS_HEX,
  computeForLoopFrameState,
} from './forLoopTimeline';

/* ==========================================================================
   FOR.LOOP (log() vs. A-Saph · 165 BPM) — ZERO-CONFLICT SHADER STAGE
   - In 2.5D Story mode ('visible'): owns a dedicated WebGL1 multi-pass
     shader pipeline (all 6 GLSL shaders from forloop_export/shaders/*.frag)
     with graceful 2D canvas fallback & webglcontextrestored recovery.
   - In 3D Stage mode ('headless'): releases the WebGL1 context completely
     so Three.js WebGL2 owns 100% of the GPU with ZERO competing contexts!
     Streams the crisp 2D scene compositor canvas (`sceneCanvas`) directly
     into SpatialCanvasTheater3D, which executes all 6 for.loop GLSL shaders
     natively inside Three.js's single WebGL2 context!
   ========================================================================== */

export type ForLoopRenderMode = 'visible' | 'headless' | 'off';

export interface ForLoopFrameInput {
  dt: number;
  songTimeSec: number;
  playing: boolean;
  parallaxX: number;
  parallaxY: number;
  cssFilter?: string;
  bypass?: boolean;
}

export interface ForLoopQualityOptions {
  maxDpr?: number;
}

export interface ForLoopShaderStageController {
  update: (input: ForLoopFrameInput) => void;
  setRenderMode: (mode: ForLoopRenderMode) => void;
  setQualityOptions: (opts: ForLoopQualityOptions) => void;
  getCanvas: () => HTMLCanvasElement;
  getFrameVersion: () => number;
  captureCanvas: () => HTMLCanvasElement | null;
  dispose: () => void;
}

const STD_VERT = `
attribute vec2 aVertexPosition;
attribute vec2 aTextureCoord;
varying vec2 vTextureCoord;
void main(void) {
  gl_Position = vec4(aVertexPosition, 0.0, 1.0);
  vTextureCoord = aTextureCoord;
}
`;

const PASSTHROUGH_FRAG = `
precision mediump float;
varying vec2 vTextureCoord;
uniform sampler2D uSampler;
void main(void) {
  gl_FragColor = texture2D(uSampler, vTextureCoord);
}
`;

const BLUR_FRAG = `
precision mediump float;
varying vec2 vTextureCoord;
uniform sampler2D uSampler;
uniform vec2 uTexelStep;
void main(void) {
  vec4 sum = vec4(0.0);
  sum += texture2D(uSampler, vTextureCoord - 3.0 * uTexelStep) * 0.06;
  sum += texture2D(uSampler, vTextureCoord - 2.0 * uTexelStep) * 0.12;
  sum += texture2D(uSampler, vTextureCoord - 1.0 * uTexelStep) * 0.18;
  sum += texture2D(uSampler, vTextureCoord) * 0.28;
  sum += texture2D(uSampler, vTextureCoord + 1.0 * uTexelStep) * 0.18;
  sum += texture2D(uSampler, vTextureCoord + 2.0 * uTexelStep) * 0.12;
  sum += texture2D(uSampler, vTextureCoord + 3.0 * uTexelStep) * 0.06;
  gl_FragColor = sum;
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
    vec3 rgb = pow(c.rgb, vec3(1. / gamma));
    rgb = mix(vec3(.5), mix(vec3(dot(vec3(.2125, .7154, .0721), rgb)), rgb, saturation), contrast);
    rgb.r *= red;
    rgb.g *= green;
    rgb.b *= blue;
    c.rgb = rgb * brightness;
    c.rgb *= c.a;
  }
  gl_FragColor = c * alpha;
}
`;

const HSL_ADJUSTMENT_FRAG = `
precision mediump float;
varying vec2 vTextureCoord;
uniform sampler2D uSampler;
uniform float uHue;
uniform float uAlpha;
uniform bool uColorize;
uniform float uSaturation;
uniform float uLightness;

const vec3 weight = vec3(0.299, 0.587, 0.114);
float getWeightedAverage(vec3 rgb) {
  return rgb.r * weight.r + rgb.g * weight.g + rgb.b * weight.b;
}

const vec3 k = vec3(0.57735, 0.57735, 0.57735);
vec3 hueShift(vec3 color, float angle) {
  float cosAngle = cos(angle);
  return vec3(
    color * cosAngle +
    cross(k, color) * sin(angle) +
    k * dot(k, color) * (1.0 - cosAngle)
  );
}

void main() {
  vec4 color = texture2D(uSampler, vTextureCoord);
  vec4 result = color;
  if (uColorize) {
    result.rgb = vec3(getWeightedAverage(result.rgb), 0., 0.);
  }
  result.rgb = hueShift(result.rgb, uHue);
  float average = (result.r + result.g + result.b) / 3.0;
  if (uSaturation > 0.) {
    result.rgb += (average - result.rgb) * (1. - 1. / (1.001 - uSaturation));
  } else {
    result.rgb -= (average - result.rgb) * uSaturation;
  }
  result.rgb = mix(result.rgb, vec3(ceil(uLightness)) * color.a, abs(uLightness));
  gl_FragColor = mix(color, result, uAlpha);
}
`;

const BLOOM_EXTRACT_FRAG = `
precision mediump float;
varying vec2 vTextureCoord;
uniform sampler2D uSampler;
uniform float threshold;
void main() {
  vec4 color = texture2D(uSampler, vTextureCoord);
  float _max = max(max(color.r, color.g), color.b);
  float _min = min(min(color.r, color.g), color.b);
  float brightness = (_max + _min) * 0.5;
  if (brightness > threshold) {
    gl_FragColor = color;
  } else {
    gl_FragColor = vec4(0.0, 0.0, 0.0, 0.0);
  }
}
`;

const BLOOM_COMPOSITE_FRAG = `
precision mediump float;
uniform sampler2D uSampler;
varying vec2 vTextureCoord;
uniform sampler2D bloomTexture;
uniform float bloomScale;
uniform float brightness;
void main() {
  vec4 color = texture2D(uSampler, vTextureCoord);
  color.rgb *= brightness;
  vec4 bloomColor = vec4(texture2D(bloomTexture, vTextureCoord).rgb, 0.0);
  bloomColor.rgb *= bloomScale;
  gl_FragColor = color + bloomColor;
}
`;

const BULGE_PINCH_FRAG = `
precision mediump float;
uniform float radius;
uniform float strength;
uniform vec2 center;
uniform sampler2D uSampler;
varying vec2 vTextureCoord;
uniform vec4 filterArea;
uniform vec4 filterClamp;
uniform vec2 dimensions;
void main() {
  vec2 coord = vTextureCoord * filterArea.xy;
  coord -= center * dimensions.xy;
  float distance = length(coord);
  if (distance < radius) {
    float percent = distance / radius;
    if (strength > 0.0) {
      coord *= mix(1.0, smoothstep(0.0, radius / distance, percent), strength * 0.75);
    } else {
      coord *= mix(1.0, pow(percent, 1.0 + strength * 0.75) * radius / distance, 1.0 - percent);
    }
  }
  coord += center * dimensions.xy;
  coord /= filterArea.xy;
  vec2 clampedCoord = clamp(coord, filterClamp.xy, filterClamp.zw);
  vec4 color = texture2D(uSampler, clampedCoord);
  if (coord != clampedCoord) {
    color *= max(0.0, 1.0 - length(coord - clampedCoord));
  }
  gl_FragColor = color;
}
`;

const RGB_SPLIT_DISTANCE_FRAG = `
precision mediump float;
varying vec2 vTextureCoord;
uniform sampler2D uSampler;
uniform vec2 uResolution;
uniform vec2 uRed;
uniform vec2 uGreen;
uniform vec2 uBlue;
void main(void) {
  vec2 p = (vTextureCoord * 2.0 - 1.0) * (uResolution / min(uResolution.x, uResolution.y));
  gl_FragColor.r = texture2D(uSampler, vTextureCoord + uRed * p).r;
  gl_FragColor.g = texture2D(uSampler, vTextureCoord + uGreen * p).g;
  gl_FragColor.b = texture2D(uSampler, vTextureCoord + uBlue * p).b;
  gl_FragColor.a = texture2D(uSampler, vTextureCoord).a;
}
`;

const PIXELATE_FRAG = `
precision mediump float;
varying vec2 vTextureCoord;
uniform vec2 size;
uniform sampler2D uSampler;
uniform vec4 filterArea;
vec2 mapCoord(vec2 coord) {
  coord *= filterArea.xy;
  coord += filterArea.zw;
  return coord;
}
vec2 unmapCoord(vec2 coord) {
  coord -= filterArea.zw;
  coord /= filterArea.xy;
  return coord;
}
vec2 pixelate(vec2 coord, vec2 sz) {
  return floor(coord / sz) * sz;
}
void main(void) {
  vec2 coord = mapCoord(vTextureCoord);
  coord = pixelate(coord, size);
  coord = unmapCoord(coord);
  gl_FragColor = texture2D(uSampler, coord);
}
`;

interface FboTarget {
  fbo: WebGLFramebuffer;
  tex: WebGLTexture;
  w: number;
  h: number;
}

interface CompiledProgram {
  program: WebGLProgram;
  aPos: number;
  aUv: number;
  uniforms: Record<string, WebGLUniformLocation | null>;
}

interface WebGLPipeline {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  quadBuf: WebGLBuffer;
  texScene: WebGLTexture;
  progPass: CompiledProgram;
  progAdj: CompiledProgram;
  progHsl: CompiledProgram;
  progBloomExt: CompiledProgram;
  progBlur: CompiledProgram;
  progBloomComp: CompiledProgram;
  progBulge: CompiledProgram;
  progRgb: CompiledProgram;
  progPix: CompiledProgram;
  compiledShaders: WebGLShader[];
  compiledPrograms: WebGLProgram[];
  fboPing: FboTarget | null;
  fboPong: FboTarget | null;
  fboBloomA: FboTarget | null;
  fboBloomB: FboTarget | null;
  contextLost: boolean;
  onContextLost: (e: Event) => void;
  onContextRestored: () => void;
}

export function mountForLoopShaderStage(
  container: HTMLElement,
): ForLoopShaderStageController | null {
  // Pure 2D compositor canvas: ALWAYS available with ZERO WebGL context overhead.
  // Used directly as the 3D Spatial Theater CanvasTexture feed in 'headless' mode
  // AND as the input/fallback layer in 'visible' 2.5D Story mode!
  const sceneCanvas = document.createElement('canvas');
  sceneCanvas.className = 'forloop-shader-canvas';
  sceneCanvas.width = 960;
  sceneCanvas.height = 540;
  sceneCanvas.style.position = 'absolute';
  sceneCanvas.style.inset = '0';
  sceneCanvas.style.width = '100%';
  sceneCanvas.style.height = '100%';
  sceneCanvas.style.display = 'none';
  sceneCanvas.style.pointerEvents = 'none';
  const sceneCtx = sceneCanvas.getContext('2d');
  if (!sceneCtx) return null;
  container.appendChild(sceneCanvas);

  let disposed = false;
  let renderMode: ForLoopRenderMode = 'off';
  let maxDpr = 1.5;
  let assetsStarted = false;
  let lastCssFilter = '';
  let frameVersion = 0;
  let glPipe: WebGLPipeline | null = null;
  let lastInput: ForLoopFrameInput = {
    dt: 0.016,
    songTimeSec: 0,
    playing: false,
    parallaxX: 0,
    parallaxY: 0,
  };

  function createFbo(gl: WebGLRenderingContext, w: number, h: number): FboTarget | null {
    const fbo = gl.createFramebuffer();
    const tex = gl.createTexture();
    if (!fbo || !tex) return null;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fbo, tex, w, h };
  }

  function releaseWebGL() {
    if (!glPipe) return;
    const p = glPipe;
    glPipe = null;
    for (const f of [p.fboPing, p.fboPong, p.fboBloomA, p.fboBloomB]) {
      if (f) {
        p.gl.deleteFramebuffer(f.fbo);
        p.gl.deleteTexture(f.tex);
      }
    }
    p.gl.deleteTexture(p.texScene);
    p.gl.deleteBuffer(p.quadBuf);
    for (const prog of p.compiledPrograms) p.gl.deleteProgram(prog);
    for (const sh of p.compiledShaders) p.gl.deleteShader(sh);
    p.canvas.removeEventListener('webglcontextlost', p.onContextLost, false);
    p.canvas.removeEventListener('webglcontextrestored', p.onContextRestored, false);
    try {
      p.gl.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      // Ignore if already lost
    }
    p.canvas.remove();
  }

  function ensureWebGLPipeline(): WebGLPipeline | null {
    if (disposed || renderMode !== 'visible') return null;
    if (glPipe && !glPipe.contextLost) return glPipe;
    if (glPipe && glPipe.contextLost) {
      releaseWebGL();
    }

    const canvas = document.createElement('canvas');
    canvas.className = 'forloop-shader-canvas';
    canvas.style.position = 'absolute';
    canvas.style.inset = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.pointerEvents = 'none';

    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    if (!gl) return null;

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

    function buildProgram(fragSrc: string, uniformNames: readonly string[]): CompiledProgram | null {
      const vs = compileShader(gl!.VERTEX_SHADER, STD_VERT);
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
        uniforms,
      };
    }

    const progPass = buildProgram(PASSTHROUGH_FRAG, ['uSampler']);
    const progAdj = buildProgram(ADJUSTMENT_FRAG, [
      'uSampler', 'gamma', 'contrast', 'saturation', 'brightness', 'red', 'green', 'blue', 'alpha',
    ]);
    const progHsl = buildProgram(HSL_ADJUSTMENT_FRAG, [
      'uSampler', 'uHue', 'uAlpha', 'uColorize', 'uSaturation', 'uLightness',
    ]);
    const progBloomExt = buildProgram(BLOOM_EXTRACT_FRAG, ['uSampler', 'threshold']);
    const progBlur = buildProgram(BLUR_FRAG, ['uSampler', 'uTexelStep']);
    const progBloomComp = buildProgram(BLOOM_COMPOSITE_FRAG, [
      'uSampler', 'bloomTexture', 'bloomScale', 'brightness',
    ]);
    const progBulge = buildProgram(BULGE_PINCH_FRAG, [
      'uSampler', 'radius', 'strength', 'center', 'filterArea', 'filterClamp', 'dimensions',
    ]);
    const progRgb = buildProgram(RGB_SPLIT_DISTANCE_FRAG, [
      'uSampler', 'uResolution', 'uRed', 'uGreen', 'uBlue',
    ]);
    const progPix = buildProgram(PIXELATE_FRAG, ['uSampler', 'size', 'filterArea']);

    if (
      !progPass || !progAdj || !progHsl || !progBloomExt ||
      !progBlur || !progBloomComp || !progBulge || !progRgb || !progPix
    ) {
      for (const p of compiledPrograms) gl.deleteProgram(p);
      for (const s of compiledShaders) gl.deleteShader(s);
      return null;
    }

    const quadBuf = gl.createBuffer();
    const texScene = gl.createTexture();
    if (!quadBuf || !texScene) {
      for (const p of compiledPrograms) gl.deleteProgram(p);
      for (const s of compiledShaders) gl.deleteShader(s);
      return null;
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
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

    gl.bindTexture(gl.TEXTURE_2D, texScene);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const pipe: WebGLPipeline = {
      canvas,
      gl,
      quadBuf,
      texScene,
      progPass,
      progAdj,
      progHsl,
      progBloomExt,
      progBlur,
      progBloomComp,
      progBulge,
      progRgb,
      progPix,
      compiledShaders,
      compiledPrograms,
      fboPing: null,
      fboPong: null,
      fboBloomA: null,
      fboBloomB: null,
      contextLost: false,
      onContextLost: (e: Event) => {
        e.preventDefault();
        pipe.contextLost = true;
        sceneCanvas.style.display = renderMode === 'visible' ? 'block' : 'none';
      },
      onContextRestored: () => {
        if (!disposed && renderMode === 'visible') {
          releaseWebGL();
          renderFrame(lastInput);
        }
      },
    };

    canvas.addEventListener('webglcontextlost', pipe.onContextLost, false);
    canvas.addEventListener('webglcontextrestored', pipe.onContextRestored, false);
    container.appendChild(canvas);
    sceneCanvas.style.display = 'none';
    glPipe = pipe;
    return pipe;
  }

  function resolveTargetDims(): [number, number] {
    const isHeadless = renderMode === 'headless';
    const cssW = Math.max(320, container.clientWidth || window.innerWidth || 1280);
    const cssH = Math.max(180, container.clientHeight || window.innerHeight || 720);
    if (isHeadless) {
      // Locked crisp 16:9 960x540 2D feed for Spatial 3D curved cinema screen
      return [960, 540];
    }
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    return [Math.max(320, Math.floor(cssW * dpr)), Math.max(180, Math.floor(cssH * dpr))];
  }

  function resizePipelineIfNeeded(pipe: WebGLPipeline, targetW: number, targetH: number) {
    if (pipe.canvas.width === targetW && pipe.canvas.height === targetH && pipe.fboPing) return;
    pipe.canvas.width = targetW;
    pipe.canvas.height = targetH;
    for (const f of [pipe.fboPing, pipe.fboPong, pipe.fboBloomA, pipe.fboBloomB]) {
      if (f) {
        pipe.gl.deleteFramebuffer(f.fbo);
        pipe.gl.deleteTexture(f.tex);
      }
    }
    pipe.fboPing = createFbo(pipe.gl, targetW, targetH);
    pipe.fboPong = createFbo(pipe.gl, targetW, targetH);
    const bw = Math.max(160, Math.floor(targetW * 0.5));
    const bh = Math.max(90, Math.floor(targetH * 0.5));
    pipe.fboBloomA = createFbo(pipe.gl, bw, bh);
    pipe.fboBloomB = createFbo(pipe.gl, bw, bh);
  }

  // Lazy-loaded assets (only fetched once custom5 is activated)
  const imgVsBg = new Image();
  const imgJacket2 = new Image();
  const imgOverlay2 = new Image();
  const tintedBeams: HTMLCanvasElement[] = [];

  function triggerAssetRefresh() {
    if (disposed || renderMode === 'off') return;
    renderFrame(lastInput);
  }

  function ensureAssetsLoaded() {
    if (assetsStarted) return;
    assetsStarted = true;
    imgVsBg.decoding = 'async';
    imgJacket2.decoding = 'async';
    imgOverlay2.decoding = 'async';
    imgVsBg.onload = triggerAssetRefresh;
    imgJacket2.onload = triggerAssetRefresh;
    imgOverlay2.onload = () => {
      tintedBeams.length = 0;
      for (const hex of FORLOOP_LANE_COLORS_HEX) {
        const c = document.createElement('canvas');
        c.width = imgOverlay2.naturalWidth;
        c.height = imgOverlay2.naturalHeight;
        const g = c.getContext('2d');
        if (!g) continue;
        g.drawImage(imgOverlay2, 0, 0);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = hex;
        g.fillRect(0, 0, c.width, c.height);
        tintedBeams.push(c);
      }
      triggerAssetRefresh();
    };
    imgVsBg.src = './assets/forloop/vs.jpg';
    imgJacket2.src = './assets/forloop/jacket2.jpg';
    imgOverlay2.src = './assets/forloop/overlay2.png';
  }

  function drawQuadTo(
    pipe: WebGLPipeline,
    prog: CompiledProgram,
    target: FboTarget | null,
    setupUniforms: () => void,
  ) {
    const gl = pipe.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
    gl.viewport(0, 0, target ? target.w : pipe.canvas.width, target ? target.h : pipe.canvas.height);
    gl.useProgram(prog.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, pipe.quadBuf);
    if (prog.aPos >= 0) {
      gl.enableVertexAttribArray(prog.aPos);
      gl.vertexAttribPointer(prog.aPos, 2, gl.FLOAT, false, 16, 0);
    }
    if (prog.aUv >= 0) {
      gl.enableVertexAttribArray(prog.aUv);
      gl.vertexAttribPointer(prog.aUv, 2, gl.FLOAT, false, 16, 8);
    }
    setupUniforms();
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function renderFrame(input: ForLoopFrameInput) {
    if (disposed || renderMode === 'off') return;
    ensureAssetsLoaded();

    const [w, h] = resolveTargetDims();
    if (sceneCanvas.width !== w || sceneCanvas.height !== h) {
      sceneCanvas.width = w;
      sceneCanvas.height = h;
    }

    const songMs = Math.max(0, (Number.isFinite(input.songTimeSec) ? input.songTimeSec : 0) * 1000);
    const wallMs = typeof performance !== 'undefined' ? performance.now() : songMs;
    const st = computeForLoopFrameState(songMs, wallMs, w);

    // 2D Scene Compositor (Layers 1-4 & 6 — strictly NO 4K highway!)
    const ctx = sceneCtx!;
    const sc = Math.min(w / 1280, h / 720);
    const px = Number.isFinite(input.parallaxX) ? input.parallaxX : 0;
    const py = Number.isFinite(input.parallaxY) ? input.parallaxY : 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#04060d';
    ctx.fillRect(0, 0, w, h);

    // Layer 1: vs.jpg (cover fit with subtle gentle parallax breath)
    if (imgVsBg.complete && imgVsBg.naturalWidth > 0) {
      const iw = imgVsBg.naturalWidth;
      const ih = imgVsBg.naturalHeight;
      const s = Math.max((w * 1.03) / iw, (h * 1.03) / ih);
      ctx.drawImage(
        imgVsBg,
        (w - iw * s) * 0.5 - px * w * 0.012,
        (h - ih * s) * 0.5 - py * h * 0.012,
        iw * s,
        ih * s,
      );
    }

    // Layer 2: Climax jacket2.jpg fading in at 96001..97001ms + vertical float
    if (st.jacketAlpha > 0.002 && imgJacket2.complete && imgJacket2.naturalWidth > 0) {
      const iw = imgJacket2.naturalWidth;
      const ih = imgJacket2.naturalHeight;
      const s = Math.max((w * 1.1) / iw, (h * 1.1) / ih);
      ctx.save();
      ctx.globalAlpha = st.jacketAlpha;
      ctx.drawImage(
        imgJacket2,
        (w - iw * s) * 0.5 - px * w * 0.016,
        h * 0.5 + st.jacketYOff - (ih * s) * 0.5 - py * h * 0.014,
        iw * s,
        ih * s,
      );
      ctx.restore();
    }

    // Layer 3: Black Curtain Overlay (deterministic blackouts & fades)
    if (st.curtainAlpha > 0.002) {
      ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(1, Math.max(0, st.curtainAlpha))})`;
      ctx.fillRect(0, 0, w, h);
    }

    // Layer 4: Pre-tinted overlay2.png additive light beams spawned on Wy timestamps
    if (tintedBeams.length === 4 && st.activeBeams.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.34;
      for (const beam of st.activeBeams) {
        const beamTex = tintedBeams[beam.colorIndex];
        if (!beamTex) continue;
        ctx.save();
        ctx.translate(beam.relX * w, h * 0.5);
        ctx.rotate((beam.angleDeg * Math.PI) / 180);
        ctx.drawImage(beamTex, -beam.widthPx * 0.5, -(h * 1.5) * 0.5, beam.widthPx, h * 1.5);
        ctx.restore();
      }
      ctx.restore();
    }

    // Layer 6: C6 / Tre kinetic text popup ("THIS" -> "THIS IS A STATE OF HARDWAVE", 92638..96000ms)
    if (st.lyricPopup) {
      ctx.save();
      ctx.translate(w * 0.5, h * 0.5);
      ctx.scale(1, st.lyricPopup.scaleY);
      ctx.font = `700 ${Math.round(w * 0.032)}px "Montserrat-Bold", "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
      ctx.shadowBlur = 10 * sc;
      ctx.shadowOffsetX = 3 * sc;
      ctx.shadowOffsetY = 4 * sc;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(st.lyricPopup.text, 0, 0);
      ctx.restore();
    }

    frameVersion++;

    // In 'headless' mode (3D Stage), STOP HERE!
    // Zero secondary WebGL1 context -> zero GPU conflict with Three.js WebGL2!
    // SpatialCanvasTheater3D uploads pure 2D `sceneCanvas` and runs all 6 GLSL shaders natively in WebGL2!
    if (renderMode === 'headless') {
      return;
    }

    // In 'visible' 2.5D Story mode: run the full 6-pass WebGL1 shader pipeline (fallback to 2D sceneCanvas if unavailable)
    const pipe = ensureWebGLPipeline();
    if (!pipe) {
      sceneCanvas.style.display = 'block';
      const nextFilter = input.bypass || !input.cssFilter ? 'none' : input.cssFilter;
      if (nextFilter !== lastCssFilter) {
        lastCssFilter = nextFilter;
        sceneCanvas.style.filter = nextFilter === 'none' ? '' : nextFilter;
      }
      return;
    }

    resizePipelineIfNeeded(pipe, w, h);
    if (!pipe.fboPing || !pipe.fboPong || !pipe.fboBloomA || !pipe.fboBloomB) {
      sceneCanvas.style.display = 'block';
      return;
    }

    const nextFilter = input.bypass || !input.cssFilter ? 'none' : input.cssFilter;
    if (nextFilter !== lastCssFilter) {
      lastCssFilter = nextFilter;
      pipe.canvas.style.filter = nextFilter === 'none' ? '' : nextFilter;
    }

    const gl = pipe.gl;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, pipe.texScene);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sceneCanvas);

    // Multi-pass WebGL1 shader pipeline (Ping <-> Pong)
    let curTex: WebGLTexture = pipe.texScene;
    let ping = true;
    const nextTarget = (): FboTarget => {
      const f = ping ? pipe.fboPing! : pipe.fboPong!;
      ping = !ping;
      return f;
    };

    // Pass 1: AdjustmentFilter (brightness)
    if (Math.abs(st.adjBrightness - 1) > 0.001) {
      const tgt = nextTarget();
      drawQuadTo(pipe, pipe.progAdj, tgt, () => {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, curTex);
        gl.uniform1i(pipe.progAdj.uniforms.uSampler, 0);
        gl.uniform1f(pipe.progAdj.uniforms.gamma, 1.0);
        gl.uniform1f(pipe.progAdj.uniforms.contrast, 1.0);
        gl.uniform1f(pipe.progAdj.uniforms.saturation, 1.0);
        gl.uniform1f(pipe.progAdj.uniforms.brightness, st.adjBrightness);
        gl.uniform1f(pipe.progAdj.uniforms.red, 1.0);
        gl.uniform1f(pipe.progAdj.uniforms.green, 1.0);
        gl.uniform1f(pipe.progAdj.uniforms.blue, 1.0);
        gl.uniform1f(pipe.progAdj.uniforms.alpha, 1.0);
      });
      curTex = tgt.tex;
    }

    // Pass 2: HslAdjustmentFilter (saturation, lightness)
    if (Math.abs(st.hslSat) > 0.001 || Math.abs(st.hslLight) > 0.001) {
      const tgt = nextTarget();
      drawQuadTo(pipe, pipe.progHsl, tgt, () => {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, curTex);
        gl.uniform1i(pipe.progHsl.uniforms.uSampler, 0);
        gl.uniform1f(pipe.progHsl.uniforms.uHue, 0.0);
        gl.uniform1f(pipe.progHsl.uniforms.uAlpha, 1.0);
        gl.uniform1i(pipe.progHsl.uniforms.uColorize, 0);
        gl.uniform1f(pipe.progHsl.uniforms.uSaturation, st.hslSat);
        gl.uniform1f(pipe.progHsl.uniforms.uLightness, st.hslLight);
      });
      curTex = tgt.tex;
    }

    // Pass 3: AdvancedBloomFilter (extract -> separable Gaussian blur -> composite)
    if (st.bloomScale > 0.001 || Math.abs(st.bloomBright - 1) > 0.001) {
      drawQuadTo(pipe, pipe.progBloomExt, pipe.fboBloomA, () => {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, curTex);
        gl.uniform1i(pipe.progBloomExt.uniforms.uSampler, 0);
        gl.uniform1f(pipe.progBloomExt.uniforms.threshold, 0.0);
      });
      const blurAmt = Math.max(1.0, w * 0.0025);
      drawQuadTo(pipe, pipe.progBlur, pipe.fboBloomB, () => {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, pipe.fboBloomA!.tex);
        gl.uniform1i(pipe.progBlur.uniforms.uSampler, 0);
        gl.uniform2f(pipe.progBlur.uniforms.uTexelStep, blurAmt / pipe.fboBloomA!.w, 0);
      });
      drawQuadTo(pipe, pipe.progBlur, pipe.fboBloomA, () => {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, pipe.fboBloomB!.tex);
        gl.uniform1i(pipe.progBlur.uniforms.uSampler, 0);
        gl.uniform2f(pipe.progBlur.uniforms.uTexelStep, 0, blurAmt / pipe.fboBloomB!.h);
      });
      const tgt = nextTarget();
      drawQuadTo(pipe, pipe.progBloomComp, tgt, () => {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, curTex);
        gl.uniform1i(pipe.progBloomComp.uniforms.uSampler, 0);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, pipe.fboBloomA!.tex);
        gl.uniform1i(pipe.progBloomComp.uniforms.bloomTexture, 1);
        gl.uniform1f(pipe.progBloomComp.uniforms.bloomScale, st.bloomScale);
        gl.uniform1f(pipe.progBloomComp.uniforms.brightness, st.bloomBright);
      });
      curTex = tgt.tex;
    }

    // Pass 4: BulgePinchFilter
    if (Math.abs(st.bulgeStrength) > 0.0005) {
      const tgt = nextTarget();
      drawQuadTo(pipe, pipe.progBulge, tgt, () => {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, curTex);
        gl.uniform1i(pipe.progBulge.uniforms.uSampler, 0);
        gl.uniform1f(pipe.progBulge.uniforms.radius, w * 0.5);
        gl.uniform1f(pipe.progBulge.uniforms.strength, st.bulgeStrength);
        gl.uniform2f(pipe.progBulge.uniforms.center, 0.5, 0.5);
        gl.uniform4f(pipe.progBulge.uniforms.filterArea, w, h, 0, 0);
        gl.uniform4f(pipe.progBulge.uniforms.filterClamp, 0, 0, 1, 1);
        gl.uniform2f(pipe.progBulge.uniforms.dimensions, w, h);
      });
      curTex = tgt.tex;
    }

    // Pass 5: Distance RGBSplitFilter
    const hasRgb =
      Math.abs(st.rgbRed[0]) > 1e-6 ||
      Math.abs(st.rgbGreen[0]) > 1e-6 ||
      Math.abs(st.rgbBlue[0]) > 1e-6;
    if (hasRgb) {
      const tgt = nextTarget();
      drawQuadTo(pipe, pipe.progRgb, tgt, () => {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, curTex);
        gl.uniform1i(pipe.progRgb.uniforms.uSampler, 0);
        gl.uniform2f(pipe.progRgb.uniforms.uResolution, w, h);
        gl.uniform2f(pipe.progRgb.uniforms.uRed, st.rgbRed[0], st.rgbRed[1]);
        gl.uniform2f(pipe.progRgb.uniforms.uGreen, st.rgbGreen[0], st.rgbGreen[1]);
        gl.uniform2f(pipe.progRgb.uniforms.uBlue, st.rgbBlue[0], st.rgbBlue[1]);
      });
      curTex = tgt.tex;
    }

    // Pass 6 (Final): PixelateFilter or Passthrough directly to screen
    if (st.pixSize > 0.5) {
      drawQuadTo(pipe, pipe.progPix, null, () => {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, curTex);
        gl.uniform1i(pipe.progPix.uniforms.uSampler, 0);
        gl.uniform2f(pipe.progPix.uniforms.size, st.pixSize, st.pixSize);
        gl.uniform4f(pipe.progPix.uniforms.filterArea, w, h, 0, 0);
      });
    } else {
      drawQuadTo(pipe, pipe.progPass, null, () => {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, curTex);
        gl.uniform1i(pipe.progPass.uniforms.uSampler, 0);
      });
    }
  }

  return {
    update(input: ForLoopFrameInput) {
      lastInput = input;
      renderFrame(input);
    },
    setRenderMode(mode: ForLoopRenderMode) {
      if (renderMode === mode) return;
      renderMode = mode;
      container.style.display = mode === 'visible' ? '' : 'none';
      if (mode !== 'visible') {
        // Release secondary WebGL1 context immediately so Three.js neo3d owns 100% of the GPU!
        releaseWebGL();
        sceneCanvas.style.display = 'none';
      }
      if (mode !== 'off') {
        ensureAssetsLoaded();
        renderFrame(lastInput);
      }
    },
    setQualityOptions(opts: ForLoopQualityOptions) {
      maxDpr = Math.max(1, Math.min(2, Number.isFinite(opts.maxDpr) ? (opts.maxDpr as number) : 1.5));
    },
    getCanvas() {
      // In 3D Stage ('headless'), ALWAYS stream the pure 2D sceneCanvas (zero cross-WebGL context conflict!)
      if (renderMode === 'headless') return sceneCanvas;
      return glPipe && !glPipe.contextLost ? glPipe.canvas : sceneCanvas;
    },
    getFrameVersion() {
      return frameVersion;
    },
    captureCanvas() {
      if (disposed || renderMode === 'off') return null;
      renderFrame(lastInput);
      return renderMode === 'headless'
        ? sceneCanvas
        : glPipe && !glPipe.contextLost
          ? glPipe.canvas
          : sceneCanvas;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      releaseWebGL();
      sceneCanvas.remove();
      container.style.display = 'none';
    },
  };
}
