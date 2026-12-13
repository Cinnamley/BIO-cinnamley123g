import * as THREE from 'three';
import type { ActNumber } from './director';
import type { CameraPresetMode } from './carousel3dMath';
import type { CinemaTrackId } from './neoStory';
import { createMemoryFlashbackShards3D } from './memoryFlashbackShards3d';
import { createSpatialLyrics3D } from './spatialLyrics3d';
import { createCustom3MemoryTunnel3D } from './custom3MemoryTunnel3d';
import { createCustom3ProjectorBeam3D } from './custom3ProjectorBeam3d';
import { computeForLoopFrameState } from './forLoopTimeline';

export interface SpatialTheaterCameraPose {
  posX: number;
  posY: number;
  posZ: number;
  lookAtX: number;
  lookAtY: number;
  lookAtZ: number;
  fov: number;
  dampingLambda: number;
}

export interface SpatialCanvasTheaterInput {
  timeSec: number;
  songTimeSec: number;
  trackId: CinemaTrackId;
  act: ActNumber;
  bass: number;
  deadProgress: number;
  storyCanvas: HTMLCanvasElement | null;
  storyVersion?: number;
  lyricCanvas?: HTMLCanvasElement | null;
  lyricBackCanvas?: HTMLCanvasElement | null;
  hasActiveLyrics?: boolean;
  lyricVersion?: number;
  parallaxX?: number;
  parallaxY?: number;
  cameraMode?: CameraPresetMode;
  accentColorHex: number;
  rimColorHex: number;
  inspectFocus?: number;
  pointerX?: number;
  pointerActive?: boolean;
  corridorFrameCount?: number;
  particleScale?: number;
  /** Optional Ep.Custom 3 beat/drop ignition impulse (0..1) */
  custom3Impact?: number;
  /** Optional Ep.Custom 3 overdrive velocity factor (0..1) */
  custom3Overdrive?: number;
  /** Optional Ep.Custom 3 stutter-gate silence dim (0..1) */
  custom3GateDim?: number;
  /** Optional live camera frustum metrics for portrait-safe 3D spatial lyrics fitting */
  cameraFov?: number;
  cameraAspect?: number;
  cameraPosZ?: number;
  cameraPosition?: { x: number; y: number; z: number };
  cameraQuaternion?: { x: number; y: number; z: number; w: number };
}

export interface SpatialCanvasTheaterHandle {
  group: THREE.Group;
  update: (dt: number, input: SpatialCanvasTheaterInput) => void;
  dispose: () => void;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Pure smooth Steadicam framing for the 3D Spatial 2.5D-Canvas Sanctuary.
 * Positions the 3D camera so the live curved 2.5D Story Canvas stays crisp and legible
 * (~76–84% of the frame) while showcasing its curved 3D bezel, glossy mirror floor reflection,
 * rotating astrolabe sanctuary arches, and periodic floating 3D flashback memory shards!
 */
export function computeSpatialTheaterCamera(params: {
  timeSec: number;
  act: ActNumber;
  trackId: CinemaTrackId;
  parallaxX: number;
  parallaxY: number;
  bass: number;
  cameraMode: CameraPresetMode;
  inspectFocus?: number;
}): SpatialTheaterCameraPose {
  const t = params.timeSec;
  const px = clamp(Number.isFinite(params.parallaxX) ? params.parallaxX : 0, -1, 1);
  const py = clamp(Number.isFinite(params.parallaxY) ? params.parallaxY : 0, -1, 1);
  const bass = clamp(Number.isFinite(params.bass) ? params.bass : 0, 0, 1);
  const inspect = clamp(Number.isFinite(params.inspectFocus) ? (params.inspectFocus as number) : 0, 0, 1);

  const isCustom = params.trackId === 'custom';
  const isCustom3 = params.trackId === 'custom3';
  const isCustom4 = params.trackId === 'custom4' || params.trackId === 'custom5';
  const swaySpeed = isCustom4 ? 0.36 : isCustom3 ? 0.34 : isCustom ? 0.28 : 0.17;
  const swayDamp = isCustom3 ? 1 - inspect * 0.78 : 1;
  const swayX = Math.sin(t * swaySpeed) * (isCustom4 ? 0.92 : isCustom3 ? 0.95 : isCustom ? 1.15 : 0.72) * swayDamp;
  const swayY = Math.cos(t * swaySpeed * 0.76) * (isCustom4 ? 0.30 : isCustom3 ? 0.28 : 0.24) * swayDamp;

  let posX = swayX + px * (1.45 - inspect * 0.55);
  let posY = 0.22 + swayY - py * (0.65 - inspect * 0.25);
  let posZ = (isCustom3 ? 8.15 - inspect * 0.85 : isCustom4 ? 8.28 : 8.45) - bass * (isCustom4 ? 0.42 : isCustom3 ? 0.36 : 0.28);
  let lookAtX = px * 0.32;
  let lookAtY = 0.08 - py * 0.22;
  let lookAtZ = -1.85;
  let fov = isCustom3 ? 45.5 - inspect * 2.2 : isCustom4 ? 45.8 : 45.5;

  if (params.cameraMode === 'wide') {
    posZ = 10.6;
    posY = 0.68 + swayY * 1.2 - py * 0.75;
    fov = 48.0;
  } else if (params.cameraMode === 'low') {
    posY = -1.55 + swayY * 0.5 - py * 0.45;
    posZ = 8.95;
    lookAtY = 0.48;
    fov = 47.0;
  } else if (params.cameraMode === 'close') {
    posX = swayX * 0.45 + px * 0.85;
    posY = 0.12 + swayY * 0.5 - py * 0.45;
    posZ = 6.95 - bass * 0.18;
    fov = 43.0;
  } else if (params.cameraMode === 'orbit') {
    const orbitAngle = Math.sin(t * 0.24) * 0.34;
    posX = Math.sin(orbitAngle) * 9.8 + px * 1.2;
    posZ = Math.cos(orbitAngle) * 9.4;
    posY = 0.45 + Math.cos(t * 0.21) * 0.42 - py * 0.55;
    fov = 47.5;
  }

  return {
    posX,
    posY,
    posZ,
    lookAtX,
    lookAtY,
    lookAtZ,
    fov,
    dampingLambda: 3.1,
  };
}

/**
 * Builds a concave curved panoramic screen surface facing +Z (viewer inside arc)
 * with strictly non-mirrored UVs (u=0 on viewer LEFT -X, u=1 on viewer RIGHT +X).
 * Accepts an explicit shared `pivotZ` so concentric shells (screen vs backing vs rails)
 * maintain a strictly uniform radial gap everywhere (zero Z-fighting seam at x=0!).
 */
function createCurvedCinemaScreenGeometry(
  radius: number,
  height: number,
  arcRad: number,
  pivotZ: number,
  radialSegments = 48,
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(
    radius,
    radius,
    height,
    radialSegments,
    1,
    true,
    Math.PI - arcRad * 0.5,
    arcRad,
  );
  // Flip horizontal UV so when viewed from the inside (BackSide), u=0 sits on viewer LEFT (-X) and u=1 on RIGHT (+X)!
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    uv.setX(i, 1.0 - uv.getX(i));
  }
  uv.needsUpdate = true;
  geo.translate(0, 0, pivotZ);
  return geo;
}

/**
 * Builds a thin curved arc bezel rail matching the panoramic screen curvature around shared `pivotZ`.
 */
function createCurvedRailGeometry(
  radius: number,
  arcRad: number,
  tubeThickness: number,
  yOffset: number,
  pivotZ: number,
  segments = 48,
): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const f = i / segments;
    const theta = Math.PI - arcRad * 0.5 + f * arcRad;
    pts.push(
      new THREE.Vector3(
        Math.sin(theta) * radius,
        yOffset,
        Math.cos(theta) * radius + pivotZ,
      ),
    );
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, segments, tubeThickness, 10, false);
}

const REFLECTION_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const REFLECTION_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uHasMap;
  uniform float uStrength;
  varying vec2 vUv;

  void main() {
    if (uHasMap < 0.5) discard;
    // Flip V vertically so the bottom of the live 2.5D canvas mirrors softly onto the obsidian floor!
    vec2 rUv = vec2(vUv.x, 1.0 - vUv.y);
    vec3 col = texture2D(uMap, rUv).rgb;
    float fadeDist = smoothstep(0.0, 0.78, vUv.y);
    float edgeSoft = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
    float alpha = fadeDist * edgeSoft * uStrength;
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

const FORLOOP_SCREEN_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Native single-context Three.js WebGL2 shader implementing all 6 Ep.Custom 5 (for.loop)
// post-processing filters directly on the curved cinema screen from a zero-conflict 2D CanvasTexture!
const FORLOOP_SCREEN_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uHasMap;
  uniform vec2 uResolution;
  uniform float uAdjBrightness;
  uniform float uHslSat;
  uniform float uHslLight;
  uniform float uBloomScale;
  uniform float uBloomBright;
  uniform float uBulgeStrength;
  uniform vec2 uRgbRed;
  uniform vec2 uRgbGreen;
  uniform vec2 uRgbBlue;
  uniform float uPixSize;
  varying vec2 vUv;

  vec3 sampleSrgb(vec2 uv) {
    vec2 cUv = clamp(uv, vec2(0.001), vec2(0.999));
    vec3 lin = max(texture2D(uMap, cUv).rgb, vec3(0.0));
    return pow(lin, vec3(1.0 / 2.2));
  }

  vec2 applyBulge(vec2 uv, float strength) {
    if (abs(strength) <= 0.0005) return uv;
    vec2 coord = uv * uResolution - 0.5 * uResolution;
    float radius = uResolution.x * 0.5;
    float dist = length(coord);
    if (dist > 0.0001 && dist < radius) {
      float pct = dist / radius;
      if (strength > 0.0) {
        coord *= mix(1.0, smoothstep(0.0, radius / dist, pct), strength * 0.75);
      } else {
        coord *= mix(1.0, pow(pct, 1.0 + strength * 0.75) * radius / dist, 1.0 - pct);
      }
    }
    return (coord + 0.5 * uResolution) / uResolution;
  }

  vec3 applyColorGrade(vec3 c) {
    // Pass 1: AdjustmentFilter (brightness)
    c *= uAdjBrightness;
    // Pass 2: HslAdjustmentFilter (saturation, lightness)
    if (abs(uHslSat) > 0.001 || abs(uHslLight) > 0.001) {
      float avg = (c.r + c.g + c.b) / 3.0;
      if (uHslSat > 0.0) {
        c += (avg - c) * (1.0 - 1.0 / (1.001 - min(uHslSat, 0.99)));
      } else {
        c -= (avg - c) * uHslSat;
      }
      c = mix(c, vec3(ceil(uHslLight)), abs(uHslLight));
    }
    return max(c, vec3(0.0));
  }

  void main() {
    if (uHasMap < 0.5) {
      gl_FragColor = vec4(0.015, 0.02, 0.04, 1.0);
      return;
    }

    // Pass 6 (Coordinate space): PixelateFilter
    vec2 uv = vUv;
    if (uPixSize > 0.5) {
      vec2 px = uv * uResolution;
      px = floor(px / uPixSize) * uPixSize + uPixSize * 0.5;
      uv = px / uResolution;
    }

    // Pass 4: BulgePinchFilter
    vec2 bulgeUv = applyBulge(uv, uBulgeStrength);
    vec2 clampedUv = clamp(bulgeUv, vec2(0.0), vec2(1.0));
    float edgeFade = bulgeUv == clampedUv ? 1.0 : max(0.0, 1.0 - length(bulgeUv - clampedUv));

    // Pass 5: Distance RGBSplitFilter
    vec2 p = (clampedUv * 2.0 - 1.0) * (uResolution / min(uResolution.x, uResolution.y));
    vec3 col;
    if (length(uRgbRed) + length(uRgbGreen) + length(uRgbBlue) > 1e-6) {
      col.r = sampleSrgb(clampedUv + uRgbRed * p).r;
      col.g = sampleSrgb(clampedUv + uRgbGreen * p).g;
      col.b = sampleSrgb(clampedUv + uRgbBlue * p).b;
    } else {
      col = sampleSrgb(clampedUv);
    }
    col = applyColorGrade(col) * edgeFade;

    // Pass 3: Compact 9-tap radial bloom composite (identical beat-reactive glow with zero extra FBOs)
    if (uBloomScale > 0.001 || abs(uBloomBright - 1.0) > 0.001) {
      vec2 stepUv = vec2(2.6 / uResolution.x, 2.6 / uResolution.y);
      vec3 blur = col * 0.24;
      blur += applyColorGrade(sampleSrgb(clampedUv + vec2( stepUv.x, 0.0))) * 0.12;
      blur += applyColorGrade(sampleSrgb(clampedUv + vec2(-stepUv.x, 0.0))) * 0.12;
      blur += applyColorGrade(sampleSrgb(clampedUv + vec2(0.0,  stepUv.y))) * 0.12;
      blur += applyColorGrade(sampleSrgb(clampedUv + vec2(0.0, -stepUv.y))) * 0.12;
      blur += applyColorGrade(sampleSrgb(clampedUv + vec2( stepUv.x,  stepUv.y) * 1.4)) * 0.07;
      blur += applyColorGrade(sampleSrgb(clampedUv + vec2(-stepUv.x,  stepUv.y) * 1.4)) * 0.07;
      blur += applyColorGrade(sampleSrgb(clampedUv + vec2( stepUv.x, -stepUv.y) * 1.4)) * 0.07;
      blur += applyColorGrade(sampleSrgb(clampedUv + vec2(-stepUv.x, -stepUv.y) * 1.4)) * 0.07;
      col = col * uBloomBright + blur * uBloomScale;
    }

    // Calibrated matte cinema screen reflectance (~0.92) + linear output for colorspace_fragment
    vec3 srgbOut = clamp(col * 0.92, 0.0, 1.0);
    gl_FragColor = vec4(pow(srgbOut, vec3(2.2)), 1.0);
    #include <colorspace_fragment>
  }
`;

/**
 * NEODITRONIX 3D Spatial Memory Theater:
 * Embeds the FULL live 2.5D Story Diorama Canvas (preserving every layer, filter, 35mm stock,
 * VHS/prism optical FX, and story beat) onto a sculpted curved panoramic 3D cinema monolith inside
 * a dark obsidian & brass Observatory Sanctuary, with live floor mirror reflection, 3D depth motes,
 * rotating astrolabe halo arches, and periodic floating 3D flashback memory shards for Ep.Custom!
 */
export function createSpatialCanvasTheater3D(
  maxAnisotropy: number,
  loadTexture: (url: string) => THREE.Texture,
): SpatialCanvasTheaterHandle {
  const group = new THREE.Group();
  group.name = 'SpatialCanvasTheater3D';
  group.visible = false;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const tGeo = <T extends THREE.BufferGeometry>(g: T): T => { geos.push(g); return g; };
  const tMat = <T extends THREE.Material>(m: T): T => { mats.push(m); return m; };

  const SCREEN_RADIUS = 13.8;
  const SCREEN_PIVOT_Z = SCREEN_RADIUS - 1.95; // Shared concentric center: screen center sits at z = -1.95
  const SCREEN_ARC = 0.86; // ~49 deg panoramic 16:9 curved arc (~11.86w x 6.67h)
  const SCREEN_HEIGHT = 6.67;

  // 1. Live Curved Panoramic 2.5D Story Canvas Screen
  let boundCanvas: HTMLCanvasElement | null = null;
  let boundCanvasW = 0;
  let boundCanvasH = 0;
  let canvasTex: THREE.CanvasTexture | null = null;
  let lastStoryVersion = -1;

  const screenGeo = tGeo(createCurvedCinemaScreenGeometry(SCREEN_RADIUS, SCREEN_HEIGHT, SCREEN_ARC, SCREEN_PIVOT_Z, 56));
  const screenMat = tMat(
    new THREE.MeshBasicMaterial({
      color: 0xe6ebf2, // Calibrated matte cinema projection reflectance (~0.91) so peak whites stay crisp below HDR bloom threshold!
      side: THREE.BackSide,
      toneMapped: false, // Preserve exact 2.5D color grading & 35mm LUT fidelity!
      fog: false,
    }),
  );
  const forLoopScreenUniforms = {
    uMap: { value: null as THREE.Texture | null },
    uHasMap: { value: 0 },
    uResolution: { value: new THREE.Vector2(960, 540) },
    uAdjBrightness: { value: 1.0 },
    uHslSat: { value: 0.0 },
    uHslLight: { value: 0.0 },
    uBloomScale: { value: 0.0 },
    uBloomBright: { value: 1.0 },
    uBulgeStrength: { value: 0.0 },
    uRgbRed: { value: new THREE.Vector2(0, 0) },
    uRgbGreen: { value: new THREE.Vector2(0, 0) },
    uRgbBlue: { value: new THREE.Vector2(0, 0) },
    uPixSize: { value: 0.0 },
  };
  const forLoopScreenMat = tMat(
    new THREE.ShaderMaterial({
      uniforms: forLoopScreenUniforms,
      vertexShader: FORLOOP_SCREEN_VERT,
      fragmentShader: FORLOOP_SCREEN_FRAG,
      side: THREE.BackSide,
      toneMapped: false,
      fog: false,
    }),
  );
  const screenMesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh<
    THREE.BufferGeometry,
    THREE.Material
  >(screenGeo, screenMat);
  screenMesh.name = 'SpatialCurvedScreen25D';
  screenMesh.position.y = 0.24;
  screenMesh.renderOrder = 2;
  group.add(screenMesh);

  // Concentric dark backing shell strictly 0.22 units BEHIND screenMesh across the ENTIRE arc (zero center seam!)
  const backingGeo = tGeo(
    createCurvedCinemaScreenGeometry(SCREEN_RADIUS + 0.22, SCREEN_HEIGHT + 0.22, SCREEN_ARC + 0.015, SCREEN_PIVOT_Z, 48),
  );
  const backingMat = tMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b101c,
      metalness: 0.72,
      roughness: 0.42,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );
  const backingMesh = new THREE.Mesh(backingGeo, backingMat);
  backingMesh.name = 'SpatialCurvedScreenBacking';
  backingMesh.position.y = 0.24;
  backingMesh.renderOrder = 1;
  group.add(backingMesh);

  // 2. Sculpted Multi-Part 3D Titanium & Glowing Rim Sanctuary Bezel (strictly concentric with SCREEN_PIVOT_Z)
  const bezelMat = tMat(
    new THREE.MeshStandardMaterial({
      color: 0x202a3e,
      metalness: 0.88,
      roughness: 0.26,
      fog: false,
    }),
  );
  const glowStripMat = tMat(
    new THREE.MeshBasicMaterial({
      color: 0x76dcff,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );

  const topBezel = new THREE.Mesh(
    tGeo(createCurvedRailGeometry(SCREEN_RADIUS + 0.04, SCREEN_ARC + 0.02, 0.085, SCREEN_HEIGHT * 0.5 + 0.30, SCREEN_PIVOT_Z)),
    bezelMat,
  );
  const botBezel = new THREE.Mesh(
    tGeo(createCurvedRailGeometry(SCREEN_RADIUS + 0.04, SCREEN_ARC + 0.02, 0.095, -SCREEN_HEIGHT * 0.5 + 0.18, SCREEN_PIVOT_Z)),
    bezelMat,
  );
  const topGlowRail = new THREE.Mesh(
    tGeo(createCurvedRailGeometry(SCREEN_RADIUS - 0.05, SCREEN_ARC + 0.01, 0.022, SCREEN_HEIGHT * 0.5 + 0.24, SCREEN_PIVOT_Z)),
    glowStripMat,
  );
  const botGlowRail = new THREE.Mesh(
    tGeo(createCurvedRailGeometry(SCREEN_RADIUS - 0.05, SCREEN_ARC + 0.01, 0.022, -SCREEN_HEIGHT * 0.5 + 0.24, SCREEN_PIVOT_Z)),
    glowStripMat,
  );
  group.add(topBezel, botBezel, topGlowRail, botGlowRail);

  // Twin vertical sculpted edge pylons anchoring the left & right flanks of the curved screen
  const pylonGeo = tGeo(new THREE.BoxGeometry(0.18, SCREEN_HEIGHT + 0.55, 0.30));
  const pylonGlowGeo = tGeo(new THREE.BoxGeometry(0.032, SCREEN_HEIGHT + 0.18, 0.06));
  for (const side of [-1, 1] as const) {
    const theta = Math.PI + side * (SCREEN_ARC * 0.5 + 0.012);
    const px = Math.sin(theta) * SCREEN_RADIUS;
    const pz = Math.cos(theta) * SCREEN_RADIUS + SCREEN_PIVOT_Z;
    const pylon = new THREE.Mesh(pylonGeo, bezelMat);
    pylon.position.set(px, 0.24, pz);
    pylon.rotation.y = side * -(SCREEN_ARC * 0.5);
    group.add(pylon);

    const pGlow = new THREE.Mesh(pylonGlowGeo, glowStripMat);
    pGlow.position.set(px - side * 0.09, 0.24, pz + 0.14);
    pGlow.rotation.y = side * -(SCREEN_ARC * 0.5);
    group.add(pGlow);
  }

  // 3. Obsidian Mirror Sanctuary Floor Plinth + Live Mirrored Reflection of the 2.5D Canvas!
  const floorY = -3.72;
  const floorPlinth = new THREE.Mesh(
    tGeo(new THREE.CylinderGeometry(13.5, 14.2, 0.36, 40)),
    tMat(
      new THREE.MeshStandardMaterial({
        color: 0x090d18,
        metalness: 0.78,
        roughness: 0.22,
      }),
    ),
  );
  floorPlinth.position.set(0, floorY - 0.18, 0.8);
  group.add(floorPlinth);

  // Subtle concentric observatory brass/cyan floor inlay rings
  const ringInlayMat = tMat(
    new THREE.MeshBasicMaterial({
      color: 0x54a8dd,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  for (const rad of [5.4, 8.8, 12.2]) {
    const rGeo = tGeo(new THREE.RingGeometry(rad, rad + 0.055, 64));
    rGeo.rotateX(-Math.PI / 2);
    const ringMesh = new THREE.Mesh(rGeo, ringInlayMat);
    ringMesh.position.set(0, floorY + 0.015, 0.8);
    group.add(ringMesh);
  }

  const reflUniforms = {
    uMap: { value: null as THREE.Texture | null },
    uHasMap: { value: 0 },
    uStrength: { value: 0.28 },
  };
  const reflMat = tMat(
    new THREE.ShaderMaterial({
      uniforms: reflUniforms,
      vertexShader: REFLECTION_VERT,
      fragmentShader: REFLECTION_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const reflGeo = tGeo(new THREE.PlaneGeometry(11.6, 5.2));
  reflGeo.rotateX(-Math.PI / 2);
  const reflMesh = new THREE.Mesh(reflGeo, reflMat);
  reflMesh.position.set(0, floorY + 0.022, 0.9);
  group.add(reflMesh);

  // 4. Sculpted Rear Astrolabe Halo Arches & Atmospheric Sanctuary Lights
  const rearHaloGroup = new THREE.Group();
  rearHaloGroup.position.set(0, 0.35, -4.6);
  group.add(rearHaloGroup);

  const haloMat = tMat(
    new THREE.MeshStandardMaterial({
      color: 0x6280a8,
      metalness: 0.88,
      roughness: 0.28,
      transparent: true,
      opacity: 0.52,
    }),
  );
  const haloRingA = new THREE.Mesh(tGeo(new THREE.TorusGeometry(6.9, 0.045, 10, 80)), haloMat);
  const haloRingB = new THREE.Mesh(tGeo(new THREE.TorusGeometry(8.6, 0.032, 8, 92)), haloMat);
  haloRingB.rotation.x = 0.28;
  rearHaloGroup.add(haloRingA, haloRingB);

  const theaterKeyLight = new THREE.PointLight(0x8cd4ff, 3.4, 28, 1.5);
  theaterKeyLight.position.set(0, 4.8, 4.2);
  group.add(theaterKeyLight);

  const theaterRimLight = new THREE.PointLight(0xd28aff, 2.8, 26, 1.5);
  theaterRimLight.position.set(-7.5, 1.8, -3.5);
  group.add(theaterRimLight);

  // 5. 3D Depth Parallax Dust & Starlight Motes drifting IN FRONT OF & BEHIND the curved canvas
  const MOTE_COUNT = 120;
  const moteGeo = tGeo(new THREE.OctahedronGeometry(0.032, 0));
  const moteMat = tMat(
    new THREE.MeshBasicMaterial({
      color: 0xd0e6f8,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const motesMesh = new THREE.InstancedMesh(moteGeo, moteMat, MOTE_COUNT);
  motesMesh.frustumCulled = false;
  group.add(motesMesh);

  const moteSeeds = Array.from({ length: MOTE_COUNT }, (_, i) => {
    const h1 = Math.sin(i * 19.3 + 0.7) * 43758.5453;
    const h2 = Math.sin(i * 47.7 + 2.3) * 28461.1234;
    const h3 = Math.sin(i * 83.1 + 5.1) * 19384.777;
    const r1 = h1 - Math.floor(h1);
    const r2 = h2 - Math.floor(h2);
    const r3 = h3 - Math.floor(h3);
    return {
      x: (r1 - 0.5) * 18.0,
      y: (r2 - 0.48) * 8.4,
      z: -5.2 + r3 * 10.4,
      speed: 0.16 + r1 * 0.28,
      phase: r3 * Math.PI * 2,
      scale: 0.55 + r2 * 1.15,
    };
  });

  // 6. Periodic Floating 3D Memory Flashback Frames & Shattered Crystal Shards (Ep.Custom)
  const flashbackShards = createMemoryFlashbackShards3D(loadTexture, 'theater');
  group.add(flashbackShards.group);

  // 7. True In-World 3D Spatial Lyrics Projector (suspended with real 3D angles & parallax depth in front of screen!)
  const spatialLyrics = createSpatialLyrics3D(maxAnisotropy, 'theater');
  group.add(spatialLyrics.group);

  // 8. Ep.Custom 3 Act V 3D Memory Tunnel (01:31.43 -> 02:08.00 Overdrive rush collapsing into singularity)
  const custom3Tunnel = createCustom3MemoryTunnel3D(loadTexture);
  group.add(custom3Tunnel.group);

  // 9. Ep.Custom 3 Volumetric 35mm Projector Beam + Illuminated Film-Dust Motes + Flank Floor Bounce
  const custom3Projector = createCustom3ProjectorBeam3D();
  group.add(custom3Projector.group);

  const _dummy = new THREE.Object3D();
  const _cAccent = new THREE.Color(0x76dcff);
  const _cRim = new THREE.Color(0xd28aff);

  const update = (dt: number, input: SpatialCanvasTheaterInput) => {
    // Bind or refresh the live 2.5D / WebGL Story CanvasTexture.
    // Recreate the CanvasTexture whenever either the canvas reference OR its backing pixel
    // dimensions change so WebGL2 immutable texStorage2D never hits GL_INVALID_OPERATION.
    const nextCanvas = input.storyCanvas;
    if (nextCanvas && nextCanvas.width > 0 && nextCanvas.height > 0) {
      const dimsChanged =
        nextCanvas !== boundCanvas ||
        nextCanvas.width !== boundCanvasW ||
        nextCanvas.height !== boundCanvasH;
      if (dimsChanged) {
        if (canvasTex) {
          canvasTex.dispose();
        }
        boundCanvas = nextCanvas;
        boundCanvasW = nextCanvas.width;
        boundCanvasH = nextCanvas.height;
        canvasTex = new THREE.CanvasTexture(boundCanvas);
        canvasTex.colorSpace = THREE.SRGBColorSpace;
        canvasTex.generateMipmaps = false;
        canvasTex.minFilter = THREE.LinearFilter;
        canvasTex.magFilter = THREE.LinearFilter;
        canvasTex.anisotropy = 1;
        screenMat.map = canvasTex;
        screenMat.needsUpdate = true;
        forLoopScreenUniforms.uMap.value = canvasTex;
        forLoopScreenUniforms.uHasMap.value = 1.0;
        forLoopScreenUniforms.uResolution.value.set(boundCanvasW, boundCanvasH);
        reflUniforms.uMap.value = canvasTex;
        reflUniforms.uHasMap.value = 1.0;
        lastStoryVersion = -1;
      }
      if (canvasTex && (input.storyVersion === undefined || input.storyVersion !== lastStoryVersion)) {
        lastStoryVersion = input.storyVersion ?? (lastStoryVersion + 1);
        canvasTex.needsUpdate = true;
      }
    }

    // Native single-context WebGL2 shader path for Ep.Custom 5 (for.loop) — zero competing WebGL1 contexts!
    const isCustom5 = input.trackId === 'custom5';
    const desiredScreenMat: THREE.Material = isCustom5 ? forLoopScreenMat : screenMat;
    if (screenMesh.material !== desiredScreenMat) {
      screenMesh.material = desiredScreenMat;
    }
    if (isCustom5) {
      const songMs = Math.max(0, (Number.isFinite(input.songTimeSec) ? input.songTimeSec : 0) * 1000);
      const wallMs = typeof performance !== 'undefined' ? performance.now() : songMs;
      const flW = boundCanvasW > 0 ? boundCanvasW : 960;
      const flSt = computeForLoopFrameState(songMs, wallMs, flW);
      forLoopScreenUniforms.uAdjBrightness.value = flSt.adjBrightness;
      forLoopScreenUniforms.uHslSat.value = flSt.hslSat;
      forLoopScreenUniforms.uHslLight.value = flSt.hslLight;
      forLoopScreenUniforms.uBloomScale.value = flSt.bloomScale;
      forLoopScreenUniforms.uBloomBright.value = flSt.bloomBright;
      forLoopScreenUniforms.uBulgeStrength.value = flSt.bulgeStrength;
      forLoopScreenUniforms.uRgbRed.value.set(flSt.rgbRed[0], flSt.rgbRed[1]);
      forLoopScreenUniforms.uRgbGreen.value.set(flSt.rgbGreen[0], flSt.rgbGreen[1]);
      forLoopScreenUniforms.uRgbBlue.value.set(flSt.rgbBlue[0], flSt.rgbBlue[1]);
      forLoopScreenUniforms.uPixSize.value = flSt.pixSize;
    }

    // Dynamic act-reactive sanctuary rim glow & reflection intensity (plus Ep.Custom 3 beat/gate sync!)
    const c3Impact = clamp(input.custom3Impact ?? 0, 0, 1);
    const c3Overdrive = clamp(input.custom3Overdrive ?? 0, 0, 1);
    const c3GateDim = clamp(input.custom3GateDim ?? 0, 0, 1);
    const gateMult = 1 - c3GateDim * 0.78;
    _cAccent.setHex(input.accentColorHex);
    _cRim.setHex(input.rimColorHex);
    glowStripMat.color.lerp(_cAccent, Math.min(1, dt * 4.5));
    glowStripMat.opacity = clamp((0.26 + input.bass * 0.16 + c3Impact * 0.16) * gateMult, 0.08, 0.54);
    ringInlayMat.color.lerp(_cAccent, Math.min(1, dt * 3.5));
    haloMat.color.lerp(_cRim, Math.min(1, dt * 3.0));
    theaterKeyLight.color.lerp(_cAccent, Math.min(1, dt * 3.5));
    theaterKeyLight.intensity = (3.2 + input.bass * 1.8 + c3Impact * 1.8 + c3Overdrive * 0.7) * gateMult;
    theaterRimLight.color.lerp(_cRim, Math.min(1, dt * 3.5));
    theaterRimLight.intensity = (2.8 + c3Overdrive * 1.1 + c3Impact * 1.2) * gateMult;
    reflUniforms.uStrength.value = (0.15 + input.bass * 0.05 + c3Impact * 0.04) * (1 - c3GateDim * 0.55);

    // Gentle rotating astrolabe sanctuary rings (accelerating smoothly during Ep.Custom 3 overdrive & drops!)
    const t = input.timeSec;
    const ringBoost = 1 + c3Overdrive * 1.45 + c3Impact * 0.85;
    haloRingA.rotation.z += dt * 0.08 * ringBoost;
    haloRingB.rotation.z -= dt * 0.055 * ringBoost;
    haloRingB.rotation.y = Math.sin(t * 0.14) * (0.22 + c3Overdrive * 0.14);

    // 3D depth parallax motes drifting gracefully around the curved canvas (quality-scaled!)
    const activeMoteCount = Math.max(12, Math.round(MOTE_COUNT * clamp(input.particleScale ?? 1, 0.25, 1)));
    motesMesh.count = activeMoteCount;
    for (let i = 0; i < activeMoteCount; i++) {
      const m = moteSeeds[i];
      const yWrap = (((m.y + t * m.speed + 4.2) % 8.4) + 8.4) % 8.4 - 4.2;
      _dummy.position.set(
        m.x + Math.sin(t * 0.42 + m.phase) * 0.35,
        yWrap,
        m.z + Math.cos(t * 0.36 + m.phase) * 0.25,
      );
      _dummy.rotation.set(t * 0.5 + m.phase, t * 0.4, 0);
      _dummy.scale.setScalar(m.scale * (0.82 + input.bass * 0.48));
      _dummy.updateMatrix();
      motesMesh.setMatrixAt(i, _dummy.matrix);
    }
    motesMesh.instanceMatrix.needsUpdate = true;

    // Ep.Custom: intermittent floating 3D flashback memory shards
    flashbackShards.update(dt, {
      songTimeSec: input.songTimeSec,
      timeSec: t,
      bass: input.bass,
      active: input.trackId === 'custom',
      accentHex: input.accentColorHex,
    });

    // Ep.Custom 3 Act V: bilateral 3D Memory Tunnel rushing past camera flanks & collapsing into 02:08 singularity
    custom3Tunnel.update(dt, {
      songTimeSec: input.songTimeSec,
      timeSec: t,
      active: input.trackId === 'custom3',
      impact: c3Impact,
      gateDim: c3GateDim,
      accentColorHex: input.accentColorHex,
      rimColorHex: input.rimColorHex,
      cardScale: input.particleScale !== undefined ? 0.85 + clamp(input.particleScale, 0.35, 1) * 0.15 : 1,
    });

    // Ep.Custom 3: volumetric 35mm cinema projector light cone, illuminated film dust & Act V floor bounce
    custom3Projector.update(dt, {
      active: input.trackId === 'custom3',
      songTimeSec: input.songTimeSec,
      timeSec: t,
      bass: input.bass,
      impact: c3Impact,
      overdrive: c3Overdrive,
      gateDim: c3GateDim,
      accentColorHex: input.accentColorHex,
      rimColorHex: input.rimColorHex,
      particleScale: input.particleScale,
    });

    // Live 3D Spatial Lyrics floating cleanly in front of the curved canvas with real 3D perspective & depth
    spatialLyrics.update(dt, {
      timeSec: t,
      songTimeSec: input.songTimeSec,
      lyricCanvas: input.lyricCanvas ?? null,
      lyricBackCanvas: input.lyricBackCanvas ?? null,
      hasActiveLyrics: input.hasActiveLyrics,
      lyricVersion: input.lyricVersion,
      bass: input.bass,
      parallaxX: input.parallaxX ?? 0,
      parallaxY: input.parallaxY ?? 0,
      cameraMode: input.cameraMode ?? 'auto',
      accentColorHex: input.accentColorHex,
      cameraFov: input.cameraFov,
      cameraAspect: input.cameraAspect,
      cameraPosition:
        input.cameraPosition ??
        (input.cameraPosZ !== undefined ? { x: 0, y: 0, z: input.cameraPosZ } : undefined),
      cameraQuaternion: input.cameraQuaternion,
    });
  };

  return {
    group,
    update,
    dispose: () => {
      custom3Projector.dispose();
      custom3Tunnel.dispose();
      spatialLyrics.dispose();
      flashbackShards.dispose();
      if (canvasTex) canvasTex.dispose();
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
