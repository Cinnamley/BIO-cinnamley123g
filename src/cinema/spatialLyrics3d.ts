import * as THREE from 'three';
import type { CameraPresetMode } from './carousel3dMath';

export type SpatialLyricsMode = 'theater' | 'orbital';

export interface SpatialLyricsPose {
  posX: number;
  posY: number;
  posZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scaleX: number;
  scaleY: number;
  envBlend: number;
  echoOffsetZ: number;
}

export interface SpatialLyricsInput {
  timeSec: number;
  songTimeSec: number;
  lyricCanvas: HTMLCanvasElement | null;
  lyricBackCanvas?: HTMLCanvasElement | null;
  hasActiveLyrics?: boolean;
  /** Monotonic version incremented only when lyricCanvas is actually repainted */
  lyricVersion?: number;
  bass: number;
  parallaxX: number;
  parallaxY: number;
  cameraMode?: CameraPresetMode;
  /** Optional orbital world-space parameters (used when mode === 'orbital') */
  cutId?: number;
  isGroundView?: boolean;
  anchorX?: number;
  anchorY?: number;
  anchorZ?: number;
  emberBlend?: number;
  explosionIntensity?: number;
  accentColorHex?: number;
  cameraPosition?: { x: number; y: number; z: number };
  cameraQuaternion?: { x: number; y: number; z: number; w: number };
  cameraFov?: number;
  cameraAspect?: number;
}

export interface SpatialLyricsHandle {
  group: THREE.Group;
  update: (dt: number, input: SpatialLyricsInput) => void;
  dispose: () => void;
}

export interface CameraFramedSpatialLyricsConfig {
  distance: number;
  scaleX: number;
  scaleY: number;
  localOffsetX: number;
  localOffsetY: number;
  obliqueRotX: number;
  obliqueRotY: number;
  obliqueRotZ: number;
  envBlend: number;
  echoOffsetZ: number;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Computes exact frustum-safe 3D projection dimensions & subtle oblique 3D tilt angles
 * for camera-anchored orbital spatial lyrics so 100% of every kinetic cue stays inside
 * the camera frame (never edge-on, never facing away, never clipped at screen borders)
 * while maintaining unmistakable curved 3D depth & atmospheric parallax!
 */
export function computeCameraFramedSpatialLyricsConfig(params: {
  timeSec: number;
  parallaxX: number;
  parallaxY: number;
  bass: number;
  cutId?: number;
  isGroundView?: boolean;
  cameraFov: number;
  cameraAspect: number;
  canvasAspect: number;
}): CameraFramedSpatialLyricsConfig {
  const t = params.timeSec;
  const px = clamp(Number.isFinite(params.parallaxX) ? params.parallaxX : 0, -1, 1);
  const py = clamp(Number.isFinite(params.parallaxY) ? params.parallaxY : 0, -1, 1);
  const bass = clamp(Number.isFinite(params.bass) ? params.bass : 0, 0, 1);
  const cutId = params.cutId ?? 1;
  const fovRad = THREE.MathUtils.degToRad(clamp(params.cameraFov || 60, 35, 90));
  const aspect = clamp(params.cameraAspect || 16 / 9, 0.38, 2.8);
  const canvasAspect = clamp(params.canvasAspect || 16 / 9, 0.38, 2.4);

  const distance = 7.4 - bass * 0.14;
  const visibleHeight = 2 * distance * Math.tan(fovRad * 0.5);
  const visibleWidth = visibleHeight * aspect;

  // Fill ~91% of the camera frustum cleanly (respecting exact live canvas aspect ratio)
  // so left/right wing layouts align accurately with the Bio Card & viewport safe margins.
  const maxFitW = visibleWidth * 0.91;
  const maxFitH = visibleHeight * 0.91;
  let scaleX = maxFitW;
  let scaleY = scaleX / canvasAspect;
  if (scaleY > maxFitH) {
    scaleY = maxFitH;
    scaleX = scaleY * canvasAspect;
  }

  // Distinct per-cut gentle 3D oblique angles (kept well under ±11° so edges never clip!)
  let baseYaw = 0.095;
  let basePitch = -0.035;
  let baseRoll = -0.014;
  if (params.isGroundView || cutId === 8) {
    baseYaw = -0.065;
    basePitch = 0.065;
    baseRoll = 0.012;
  } else if (cutId === 3) {
    baseYaw = 0.135;
    basePitch = -0.025;
    baseRoll = -0.016;
  } else if (cutId === 4) {
    baseYaw = 0.06;
    basePitch = -0.095;
    baseRoll = 0.014;
  } else if (cutId === 5) {
    baseYaw = -0.075;
    basePitch = 0.07;
    baseRoll = 0.012;
  } else if (cutId === 7) {
    baseYaw = -0.105;
    basePitch = -0.055;
    baseRoll = -0.022;
  }

  return {
    distance,
    scaleX,
    scaleY,
    localOffsetX: Math.sin(t * 0.36) * 0.08 + px * 0.16,
    localOffsetY: Math.cos(t * 0.31) * 0.06 - py * 0.11,
    obliqueRotX: basePitch + Math.sin(t * 0.28) * 0.016 + py * 0.045,
    obliqueRotY: baseYaw + Math.cos(t * 0.25) * 0.028 - px * 0.065,
    obliqueRotZ: baseRoll + Math.sin(t * 0.22) * 0.01,
    envBlend: params.isGroundView || cutId === 8 ? 0.88 : 0.82,
    echoOffsetZ: -0.78,
  };
}

/**
 * Pure deterministic 3D spatial placement & genuine 3D perspective angle solver for in-world lyrics.
 * - `theater`: Suspended cleanly in front of the curved 2.5D screen (z = +1.35 vs screen z = -1.95)
 *   with genuine 3D yaw/pitch/roll angles and real parallax depth against the screen behind it.
 * - `orbital`: Blended directly INTO the Ep.Custom 2 3D environment — angled along the fleeing
 *   starship's cosmic flight corridor in Cuts 1–7, and projected high across the northern aurora
 *   night sky above the snowy ELOXSPHERE ridge in Cut 8!
 */
export function computeSpatialLyricsPose(params: {
  mode: SpatialLyricsMode;
  timeSec: number;
  parallaxX: number;
  parallaxY: number;
  bass: number;
  cameraMode?: CameraPresetMode;
  cutId?: number;
  isGroundView?: boolean;
  anchorX?: number;
  anchorY?: number;
  anchorZ?: number;
}): SpatialLyricsPose {
  const t = params.timeSec;
  const px = clamp(Number.isFinite(params.parallaxX) ? params.parallaxX : 0, -1, 1);
  const py = clamp(Number.isFinite(params.parallaxY) ? params.parallaxY : 0, -1, 1);
  const bass = clamp(Number.isFinite(params.bass) ? params.bass : 0, 0, 1);

  if (params.mode === 'orbital') {
    if (params.isGroundView || params.cutId === 8) {
      // Cut 8 (ELOXSPHERE Ground View looking up): high up in the aurora night sky above the snowy peaks!
      return {
        posX: 0.45 + Math.sin(t * 0.24) * 0.55 + px * 0.8,
        posY: 10.6 + Math.cos(t * 0.21) * 0.35 - py * 0.4,
        posZ: -17.5,
        rotX: 0.26 + Math.sin(t * 0.18) * 0.03,
        rotY: -0.10 + Math.sin(t * 0.22) * 0.07 - px * 0.08,
        rotZ: Math.sin(t * 0.16) * 0.025,
        scaleX: 18.8,
        scaleY: 10.575,
        envBlend: 0.92,
        echoOffsetZ: -2.4,
      };
    }

    const ax = params.anchorX ?? 0;
    const ay = params.anchorY ?? 0;
    const az = params.anchorZ ?? 0;
    const cutId = params.cutId ?? 1;

    // Cuts 1–7: Positioned in true 3D cosmic space along the camera-to-ship sightline with oblique 3D angles!
    let posX = ax + 0.65;
    let posY = ay + 1.05;
    let posZ = az + 1.15;
    let rotX = -0.07;
    let rotY = 0.26;
    let rotZ = -0.03;
    let scaleX = 8.4;

    if (cutId === 2) {
      // Close detonation chase: angled dynamically across the bow & supernova axis
      posX = ax + 0.35;
      posY = ay + 0.95;
      posZ = az + 1.05;
      rotX = -0.08;
      rotY = 0.30;
      rotZ = -0.04;
      scaleX = 7.4;
    } else if (cutId === 3) {
      // Broadside side-tracking dolly: angled steeply (~42 deg) to align with the starship's broadside profile!
      posX = ax + 1.45;
      posY = ay + 0.95;
      posZ = az + 0.85;
      rotX = -0.05;
      rotY = 0.62;
      rotZ = -0.03;
      scaleX = 7.6;
    } else if (cutId === 4) {
      // High overhead bird's-eye: tilted upward toward the overhead camera like a celestial map overlay!
      posX = ax + 0.25;
      posY = ay + 1.65;
      posZ = az + 1.15;
      rotX = -0.58;
      rotY = 0.14;
      rotZ = 0.04;
      scaleX = 7.8;
    } else if (cutId === 5) {
      // Low ventral belly flyby looking up: angled downward from above the hull!
      posX = ax + 0.25;
      posY = ay + 1.10;
      posZ = az + 1.45;
      rotX = 0.18;
      rotY = 0.12;
      rotZ = 0.03;
      scaleX = 7.6;
    } else if (cutId === 7) {
      // Molten ELOXSPHERE plunge: tilted along the steep atmospheric entry descent
      posX = ax + 0.95;
      posY = ay + 1.15;
      posZ = az + 1.35;
      rotX = -0.22;
      rotY = 0.34;
      rotZ = -0.08;
      scaleX = 8.2;
    } else {
      // Cuts 1 & 6: classic dramatic 3/4 cosmic oblique angle facing the chase camera
      posX = ax + 0.85;
      posY = ay + 1.15;
      posZ = az + 1.25;
      rotX = -0.06;
      rotY = 0.28;
      rotZ = -0.03;
      scaleX = 8.4;
    }

    const scaleY = scaleX * (9 / 16);
    return {
      posX: posX + Math.sin(t * 0.42) * 0.16 + px * 0.38,
      posY: posY + Math.cos(t * 0.35) * 0.12 - py * 0.24,
      posZ: posZ - bass * 0.14,
      rotX: rotX + Math.sin(t * 0.32) * 0.025 + py * 0.08,
      rotY: rotY + Math.cos(t * 0.28) * 0.045 - px * 0.12,
      rotZ: rotZ + Math.sin(t * 0.25) * 0.018,
      scaleX,
      scaleY,
      envBlend: 0.85,
      echoOffsetZ: -1.45,
    };
  }

  // Theater mode: suspended in genuine 3D space IN FRONT of the curved 2.5D canvas (screen at z = -1.95)
  // Giving unmistakable 3D perspective angle, depth separation, and parallax glide!
  const mode = params.cameraMode ?? 'auto';
  const baseYaw =
    mode === 'orbit'
      ? Math.sin(t * 0.24) * 0.26
      : Math.sin(t * 0.34) * 0.16;
  const basePitch =
    mode === 'low'
      ? 0.14
      : Math.cos(t * 0.27) * 0.055;
  const zDepth = mode === 'close' ? 1.05 : mode === 'wide' ? 1.85 : 1.45;
  const scaleX = mode === 'close' ? 7.6 : mode === 'wide' ? 9.4 : 8.55;

  return {
    posX: Math.sin(t * 0.29) * 0.24 - px * 0.35,
    posY: 0.22 + Math.cos(t * 0.24) * 0.10 + py * 0.20,
    posZ: zDepth + bass * 0.12,
    rotX: basePitch + py * 0.12,
    rotY: baseYaw - px * 0.18,
    rotZ: Math.sin(t * 0.21) * 0.022 - px * 0.03,
    scaleX,
    scaleY: scaleX * (9 / 16),
    envBlend: 0.42,
    echoOffsetZ: -1.65,
  };
}

export interface TheaterSpatialLyricsFit {
  scaleX: number;
  scaleY: number;
  posXScale: number;
  rotYScale: number;
}

/**
 * Clamps Theater-mode 3D spatial lyrics inside the live camera frustum while preserving
 * exact canvas aspect ratio — desktop keeps its full 8.55 cinematic span while portrait
 * mobile viewports never clip left/right lyric edges or stretch typography.
 */
export function computeTheaterSpatialLyricsFit(params: {
  desiredScaleX: number;
  canvasAspect: number;
  cameraFov?: number;
  cameraAspect?: number;
  cameraPosZ?: number;
  lyricPosZ: number;
}): TheaterSpatialLyricsFit {
  const safeCanvasAspect = clamp(params.canvasAspect || 16 / 9, 0.38, 2.4);
  let scaleX = Math.max(1, params.desiredScaleX);
  let scaleY = scaleX / safeCanvasAspect;
  let posXScale = 1;
  let rotYScale = 1;

  if (
    params.cameraFov !== undefined &&
    params.cameraAspect !== undefined &&
    Number.isFinite(params.cameraFov) &&
    Number.isFinite(params.cameraAspect) &&
    params.cameraAspect > 0
  ) {
    const fovRad = THREE.MathUtils.degToRad(clamp(params.cameraFov, 28, 90));
    const camAspect = clamp(params.cameraAspect, 0.38, 2.8);
    const camZ = Number.isFinite(params.cameraPosZ) ? (params.cameraPosZ as number) : 8.45;
    const distance = Math.max(2.5, camZ - params.lyricPosZ);
    const visibleHeight = 2 * distance * Math.tan(fovRad * 0.5);
    const visibleWidth = visibleHeight * camAspect;

    const maxFitW = visibleWidth * 0.90;
    const maxFitH = visibleHeight * 0.90;
    if (scaleX > maxFitW) {
      scaleX = maxFitW;
      scaleY = scaleX / safeCanvasAspect;
    }
    if (scaleY > maxFitH) {
      scaleY = maxFitH;
      scaleX = scaleY * safeCanvasAspect;
    }
    if (camAspect < 0.95) {
      const portraitTighten = clamp((0.95 - camAspect) / 0.5, 0, 1);
      posXScale = 1 - portraitTighten * 0.62;
      rotYScale = 1 - portraitTighten * 0.45;
    }
  }

  return { scaleX, scaleY, posXScale, rotYScale };
}

const SPATIAL_LYRICS_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalV = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

// Branch-light, discard-free fragment shader for zero Early-Z GPU stalls across ANGLE/Metal/Intel
const SPATIAL_LYRICS_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uHasMap;
  uniform float uTime;
  uniform float uEnvBlend;
  uniform float uOpacity;
  uniform float uGlowBoost;
  uniform vec3 uEnvTint;
  uniform vec3 uEmberTint;
  uniform float uEmberMix;

  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewDir;

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    float rawAlpha = tex.a * uHasMap;

    // Genuine 3D grazing-angle Fresnel shimmer & environmental light integration
    float ndotv = abs(dot(normalize(vNormalV), normalize(vViewDir)));
    float fresnel = pow(1.0 - ndotv, 1.8);

    float shimmer = 0.97 + 0.03 * sin(vUv.y * 120.0 + uTime * 3.2);
    float edgeMask = smoothstep(0.0, 0.015, vUv.x) * smoothstep(1.0, 0.985, vUv.x)
                   * smoothstep(0.0, 0.020, vUv.y) * smoothstep(1.0, 0.980, vUv.y);

    vec3 atmoColor = mix(uEnvTint, uEmberTint, uEmberMix);
    // Keep crisp luminance on core text pixels while tinting atmospheric edges
    vec3 litCol = mix(tex.rgb, tex.rgb * (0.90 + atmoColor * 0.34), uEnvBlend * 0.45);
    litCol += atmoColor * (fresnel * 0.34 + uGlowBoost * 0.18) * uEnvBlend * smoothstep(0.15, 0.85, rawAlpha);
    litCol *= shimmer;

    float angleFade = 0.84 + 0.16 * smoothstep(0.08, 0.55, ndotv);
    float alpha = clamp(rawAlpha * uOpacity * edgeMask * angleFade, 0.0, 0.99);

    gl_FragColor = vec4(litCol, alpha);
  }
`;

/**
 * Creates a TRUE In-World 3D Spatial Lyrics Projector inside Three.js:
 *  - Binds ONE compact offscreen kinetic lyric canvas onto dual-depth 3D curved planes
 *    (primary hero plane + additive deep atmospheric echo plane sharing the exact same texture —
 *    zero duplicate WebGL texImage2D upload and version-gated at 30 Hz for buttery-smooth 60+ FPS!).
 *  - Supports both `theater` mode (floating with true 3D angles & parallax depth in front of the curved
 *    2.5D canvas) and `orbital` mode (camera-frustum-safe curved 3D holographic projection blended into
 *    Ep.Custom 2's cosmic space & aurora sky with zero occlusion from ships/asteroids/shards!).
 */
export function createSpatialLyrics3D(
  _maxAnisotropy: number,
  mode: SpatialLyricsMode,
): SpatialLyricsHandle {
  const group = new THREE.Group();
  group.name = `SpatialLyrics3D_${mode}`;
  group.visible = false;

  const pivotGroup = new THREE.Group();
  pivotGroup.name = 'SpatialLyricsPivot';
  group.add(pivotGroup);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const tGeo = <T extends THREE.BufferGeometry>(g: T): T => { geos.push(g); return g; };
  const tMat = <T extends THREE.Material>(m: T): T => { mats.push(m); return m; };

  // Gently curved shallow 3D projection surface (zero flat-billboard feel, zero sharp distortion)
  const buildGentleArcPlane = (segments = 20): THREE.BufferGeometry => {
    const geo = new THREE.PlaneGeometry(1, 1, segments, 1);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i); // -0.5 .. +0.5
      // Soft concave bow curving subtly toward viewer at the edges
      const zCurve = (x * x) * 0.14;
      pos.setZ(i, zCurve);
    }
    geo.computeVertexNormals();
    return geo;
  };

  const primaryGeo = tGeo(buildGentleArcPlane(20));
  const echoGeo = tGeo(buildGentleArcPlane(12));

  // Disable depthTest + use DoubleSide + high renderOrder across BOTH orbital and theater modes
  // so starships, asteroids, astrolabe arches, memory tunnels, and shards NEVER occlude 3D lyrics!
  const isOrbital = mode === 'orbital';

  const primaryUniforms = {
    uMap: { value: null as THREE.Texture | null },
    uHasMap: { value: 0 },
    uTime: { value: 0 },
    uEnvBlend: { value: isOrbital ? 0.82 : 0.42 },
    uOpacity: { value: 0.98 },
    uGlowBoost: { value: 0.2 },
    uEnvTint: { value: new THREE.Color(0x9ce2ff) },
    uEmberTint: { value: new THREE.Color(0xffb47a) },
    uEmberMix: { value: 0 },
  };

  const primaryMat = tMat(
    new THREE.ShaderMaterial({
      uniforms: primaryUniforms,
      vertexShader: SPATIAL_LYRICS_VERT,
      fragmentShader: SPATIAL_LYRICS_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );

  const echoUniforms = {
    uMap: { value: null as THREE.Texture | null },
    uHasMap: { value: 0 },
    uTime: { value: 0 },
    uEnvBlend: { value: 1.0 },
    uOpacity: { value: isOrbital ? 0.28 : 0.34 },
    uGlowBoost: { value: 0.45 },
    uEnvTint: { value: new THREE.Color(0x76d6ff) },
    uEmberTint: { value: new THREE.Color(0xff9662) },
    uEmberMix: { value: 0 },
  };

  const echoMat = tMat(
    new THREE.ShaderMaterial({
      uniforms: echoUniforms,
      vertexShader: SPATIAL_LYRICS_VERT,
      fragmentShader: SPATIAL_LYRICS_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );

  const primaryMesh = new THREE.Mesh(primaryGeo, primaryMat);
  primaryMesh.name = 'SpatialLyricsHeroPlane';
  primaryMesh.renderOrder = 42;
  primaryMesh.frustumCulled = false;
  pivotGroup.add(primaryMesh);

  const echoMesh = new THREE.Mesh(echoGeo, echoMat);
  echoMesh.name = 'SpatialLyricsEchoPlane';
  echoMesh.renderOrder = 40;
  echoMesh.frustumCulled = false;
  pivotGroup.add(echoMesh);

  let boundMainCanvas: HTMLCanvasElement | null = null;
  let boundCanvasW = 0;
  let boundCanvasH = 0;
  let mainTex: THREE.CanvasTexture | null = null;
  let lastUploadedVersion = -1;
  let fallbackUploadAccum = 0;

  let initialized = false;
  let lastCutId = -99;
  let smPosX = 0;
  let smPosY = 0;
  let smPosZ = 0;
  let smRotX = 0;
  let smRotY = 0;
  let smRotZ = 0;
  let smScaleX = 8.4;
  let smScaleY = 4.725;
  let smOrbRotX = 0;
  let smOrbRotY = 0;
  let smOrbRotZ = 0;

  const _cAccent = new THREE.Color(0x9ce2ff);
  const _camPos = new THREE.Vector3();
  const _camQuat = new THREE.Quaternion();
  const _camFwd = new THREE.Vector3();
  const _camRight = new THREE.Vector3();
  const _camUp = new THREE.Vector3();
  const _obliqueEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const _obliqueQuat = new THREE.Quaternion();

  const bindCanvasTexture = (
    canvas: HTMLCanvasElement,
    existing: THREE.CanvasTexture | null,
  ): THREE.CanvasTexture => {
    if (existing) existing.dispose();
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    // Keep anisotropy at 1 because mipmaps are disabled — avoids slow driver fallback paths on dynamic canvases
    tex.anisotropy = 1;
    return tex;
  };

  const update = (dt: number, input: SpatialLyricsInput) => {
    const safeDt = clamp(dt || 0.016, 0.001, 0.08);
    if (
      input.hasActiveLyrics === false ||
      !input.lyricCanvas ||
      input.lyricCanvas.width <= 0 ||
      input.lyricCanvas.height <= 0
    ) {
      group.visible = false;
      fallbackUploadAccum = 1;
      return;
    }

    const canvasResized =
      input.lyricCanvas.width !== boundCanvasW ||
      input.lyricCanvas.height !== boundCanvasH;

    if (input.lyricCanvas !== boundMainCanvas || canvasResized) {
      boundMainCanvas = input.lyricCanvas;
      boundCanvasW = boundMainCanvas.width;
      boundCanvasH = boundMainCanvas.height;
      mainTex = bindCanvasTexture(boundMainCanvas, mainTex);
      primaryUniforms.uMap.value = mainTex;
      primaryUniforms.uHasMap.value = 1.0;
      // Share the exact same GPU texture for the atmospheric volumetric echo plane (ZERO second texImage2D!)
      echoUniforms.uMap.value = mainTex;
      echoUniforms.uHasMap.value = 1.0;
      lastUploadedVersion = -1;
      fallbackUploadAccum = 1;
      if (canvasResized) {
        initialized = false;
      }
    }

    // Version-gated (or 30Hz fallback) GPU texture upload so high-refresh monitors never stall on redundant texImage2D
    if (mainTex) {
      if (input.lyricVersion !== undefined) {
        if (input.lyricVersion !== lastUploadedVersion) {
          lastUploadedVersion = input.lyricVersion;
          mainTex.needsUpdate = true;
        }
      } else {
        fallbackUploadAccum += safeDt;
        if (fallbackUploadAccum >= 0.033) {
          fallbackUploadAccum = 0;
          mainTex.needsUpdate = true;
        }
      }
    }

    group.visible = true;

    const canvasAspect = clamp(input.lyricCanvas.width / Math.max(1, input.lyricCanvas.height), 0.38, 2.4);
    const cutChanged = isOrbital && input.cutId !== undefined && input.cutId !== lastCutId;

    let envBlend = isOrbital ? 0.82 : 0.42;
    let echoOffsetZ = -1.45;

    const isPortraitTheater =
      !isOrbital &&
      input.cameraAspect !== undefined &&
      input.cameraAspect < 0.95 &&
      Boolean(input.cameraPosition && input.cameraQuaternion);

    if ((isOrbital || isPortraitTheater) && input.cameraPosition && input.cameraQuaternion) {
      // Camera-anchored frustum-safe 3D holographic projection for Ep.Custom 2 AND portrait mobile Theater:
      // Always centered cleanly in the live camera frustum with subtle 3D oblique yaw/pitch/roll
      // perspective, curved concave depth, and ZERO occlusion or edge clipping during camera sway!
      const cfg = computeCameraFramedSpatialLyricsConfig({
        timeSec: input.timeSec,
        parallaxX: input.parallaxX,
        parallaxY: input.parallaxY,
        bass: input.bass,
        cutId: isOrbital ? input.cutId : 1,
        isGroundView: isOrbital ? input.isGroundView : false,
        cameraFov: input.cameraFov ?? 54,
        cameraAspect: input.cameraAspect ?? canvasAspect,
        canvasAspect,
      });
      if (isPortraitTheater) {
        // Slightly tighter safe margin on narrow phones so oblique 3D yaw never clips side characters
        cfg.scaleX *= 0.94;
        cfg.scaleY *= 0.94;
        cfg.obliqueRotY *= 0.55;
        cfg.localOffsetX *= 0.45;
        cfg.envBlend = 0.42;
      }

      if (!initialized || cutChanged) {
        initialized = true;
        lastCutId = input.cutId ?? -99;
        smOrbRotX = cfg.obliqueRotX;
        smOrbRotY = cfg.obliqueRotY;
        smOrbRotZ = cfg.obliqueRotZ;
        smScaleX = cfg.scaleX;
        smScaleY = cfg.scaleY;
      } else {
        const lam = 6.5;
        smOrbRotX = THREE.MathUtils.damp(smOrbRotX, cfg.obliqueRotX, lam, safeDt);
        smOrbRotY = THREE.MathUtils.damp(smOrbRotY, cfg.obliqueRotY, lam, safeDt);
        smOrbRotZ = THREE.MathUtils.damp(smOrbRotZ, cfg.obliqueRotZ, lam, safeDt);
        smScaleX = THREE.MathUtils.damp(smScaleX, cfg.scaleX, lam, safeDt);
        smScaleY = THREE.MathUtils.damp(smScaleY, cfg.scaleY, lam, safeDt);
      }

      _camPos.set(input.cameraPosition.x, input.cameraPosition.y, input.cameraPosition.z);
      _camQuat.set(
        input.cameraQuaternion.x,
        input.cameraQuaternion.y,
        input.cameraQuaternion.z,
        input.cameraQuaternion.w,
      ).normalize();

      _camFwd.set(0, 0, -1).applyQuaternion(_camQuat);
      _camRight.set(1, 0, 0).applyQuaternion(_camQuat);
      _camUp.set(0, 1, 0).applyQuaternion(_camQuat);

      pivotGroup.position
        .copy(_camPos)
        .addScaledVector(_camFwd, cfg.distance)
        .addScaledVector(_camRight, cfg.localOffsetX)
        .addScaledVector(_camUp, cfg.localOffsetY);

      _obliqueEuler.set(smOrbRotX, smOrbRotY, smOrbRotZ, 'YXZ');
      _obliqueQuat.setFromEuler(_obliqueEuler);
      pivotGroup.quaternion.copy(_camQuat).multiply(_obliqueQuat);

      envBlend = cfg.envBlend;
      echoOffsetZ = cfg.echoOffsetZ;
    } else {
      const pose = computeSpatialLyricsPose({
        mode,
        timeSec: input.timeSec,
        parallaxX: input.parallaxX,
        parallaxY: input.parallaxY,
        bass: input.bass,
        cameraMode: input.cameraMode,
        cutId: input.cutId,
        isGroundView: input.isGroundView,
        anchorX: input.anchorX,
        anchorY: input.anchorY,
        anchorZ: input.anchorZ,
      });

      const fit = computeTheaterSpatialLyricsFit({
        desiredScaleX: pose.scaleX,
        canvasAspect,
        cameraFov: input.cameraFov,
        cameraAspect: input.cameraAspect,
        cameraPosZ: input.cameraPosition?.z,
        lyricPosZ: pose.posZ,
      });
      const targetPosX = pose.posX * fit.posXScale;
      const targetRotY = pose.rotY * fit.rotYScale;
      const targetScaleX = fit.scaleX;
      const targetScaleY = fit.scaleY;

      if (!initialized || cutChanged) {
        initialized = true;
        lastCutId = input.cutId ?? -99;
        smPosX = targetPosX;
        smPosY = pose.posY;
        smPosZ = pose.posZ;
        smRotX = pose.rotX;
        smRotY = targetRotY;
        smRotZ = pose.rotZ;
        smScaleX = targetScaleX;
        smScaleY = targetScaleY;
      } else {
        const lam = 5.2;
        smPosX = THREE.MathUtils.damp(smPosX, targetPosX, lam, safeDt);
        smPosY = THREE.MathUtils.damp(smPosY, pose.posY, lam, safeDt);
        smPosZ = THREE.MathUtils.damp(smPosZ, pose.posZ, lam, safeDt);
        smRotX = THREE.MathUtils.damp(smRotX, pose.rotX, lam, safeDt);
        smRotY = THREE.MathUtils.damp(smRotY, targetRotY, lam, safeDt);
        smRotZ = THREE.MathUtils.damp(smRotZ, pose.rotZ, lam, safeDt);
        smScaleX = THREE.MathUtils.damp(smScaleX, targetScaleX, lam, safeDt);
        smScaleY = THREE.MathUtils.damp(smScaleY, targetScaleY, lam, safeDt);
      }

      pivotGroup.position.set(smPosX, smPosY, smPosZ);
      pivotGroup.rotation.set(smRotX, smRotY, smRotZ);

      envBlend = pose.envBlend;
      echoOffsetZ = pose.echoOffsetZ;
    }

    primaryMesh.scale.set(smScaleX, smScaleY, 1);
    echoMesh.scale.set(smScaleX * 1.045, smScaleY * 1.045, 1);
    echoMesh.position.set(0, 0, echoOffsetZ);

    _cAccent.setHex(input.accentColorHex ?? (input.isGroundView ? 0x76f0ff : 0x9ce2ff));
    const ember = clamp(input.emberBlend ?? 0, 0, 1);
    const glow = clamp((input.explosionIntensity ?? 0) * 0.45 + input.bass * 0.35, 0, 1);

    primaryUniforms.uTime.value = input.timeSec;
    primaryUniforms.uEnvBlend.value = envBlend;
    primaryUniforms.uGlowBoost.value = glow;
    primaryUniforms.uEnvTint.value.lerp(_cAccent, Math.min(1, safeDt * 4));
    primaryUniforms.uEmberMix.value = input.isGroundView ? 0.08 : ember;

    echoUniforms.uTime.value = input.timeSec;
    echoUniforms.uGlowBoost.value = 0.35 + glow * 0.55;
    echoUniforms.uEnvTint.value.lerp(_cAccent, Math.min(1, safeDt * 4));
    echoUniforms.uEmberMix.value = input.isGroundView ? 0.08 : ember;
    echoUniforms.uOpacity.value = isOrbital
      ? (input.isGroundView ? 0.32 : 0.24 + glow * 0.12)
      : 0.34;
  };

  return {
    group,
    update,
    dispose: () => {
      if (mainTex) mainTex.dispose();
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
