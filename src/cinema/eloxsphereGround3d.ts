import * as THREE from 'three';
import { createSculptedAsteroidGeometry, createSculptedStarshipRig } from './starshipBuilder';

export interface EloxsphereGroundInput {
  songTimeSec: number;
  timeSec: number;
  bass: number;
  playing: boolean;
  /** 0..1 temporal freeze factor during Cut 8 memory flashback window (162.5..192.5s) */
  memoryFreezeFactor?: number;
  /** World time-scale multiplier (1.0 normal -> ~0.075..0.22 during memory suspension) */
  worldTimeScale?: number;
}

export interface EloxsphereGroundHandle {
  group: THREE.Group;
  update: (dt: number, input: EloxsphereGroundInput) => {
    meteorProgress: number;
    impactFlash: number;
  };
  dispose: () => void;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / Math.max(0.0001, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

/**
 * Pure Cut 8 falling-starship progress curve across the ELOXSPHERE sky (0..1).
 * - 148.0..162.5s: dramatic blazing descent (0.00 -> 0.58) across upper-left winter sky.
 * - 162.5..181.0s: enters temporal memory freeze right as the 22 aurora memory shards bloom,
 *   slowing the burning starship into a suspended slow-motion glide across the sky before
 *   gently disappearing behind the far glacial peaks!
 */
export function computeGroundMeteorProgress(songTimeSec: number): number {
  const songT = Math.max(0, Number.isFinite(songTimeSec) ? songTimeSec : 150);
  if (songT <= 148.0) return 0;
  if (songT <= 162.5) {
    return 0.58 * clamp((songT - 148.0) / 14.5, 0, 1);
  }
  if (songT <= 174.5) {
    // Deep slow-motion bullet-time hang in mid-sky while memories bloom! (~0.015/s vs 0.04/s pre-memory)
    const slowU = clamp((songT - 162.5) / 12.0, 0, 1);
    return 0.58 + slowU * 0.18;
  }
  const finishU = smoothstep(174.5, 181.5, songT);
  return clamp(0.76 + finishU * 0.24, 0, 1);
}

/**
 * Pure deterministic alpine height function for ELOXSPHERE's snowy surface.
 * Creates an open frozen glacial valley right around the ground-level viewer (0, 0, 12)
 * flanked by rugged snow ridges and towering far alpine peaks along z = -34..-85.
 */
export function eloxGroundHeightAt(x: number, z: number): number {
  const distFromViewer = Math.hypot(x * 0.72, (z - 12) * 0.85);
  const valleyMask = smoothstep(5.5, 28.0, distFromViewer);

  const farRidge = smoothstep(18.0, 68.0, -z);
  const sideRidges = smoothstep(13.5, 50.0, Math.abs(x));

  const wave1 = Math.sin(x * 0.085 + 0.5) * Math.cos(z * 0.072 - 0.3);
  const wave2 = Math.sin(x * 0.19 - z * 0.14 + 1.4) * 0.52;
  const ridgeSharp = Math.abs(Math.sin(x * 0.11 + z * 0.04)) * 0.85;
  const micro = Math.sin(x * 0.42 + z * 0.37) * 0.16;

  // Shallow frozen river basin running right down the center valley (x ≈ -3..+4)
  const riverCut = Math.exp(-Math.pow((x - Math.sin(z * 0.08) * 2.2) / 5.2, 2)) * (1.0 - farRidge) * 0.55;

  const hValley = (wave1 * 0.75 + micro) * 0.55 - riverCut;
  const hPeaks = (wave1 * 4.2 + wave2 * 3.1 + ridgeSharp * 6.8 + 4.8) * (farRidge * 1.18 + sideRidges * 0.56);

  return hValley + hPeaks * valleyMask;
}

const GROUND_SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const GROUND_SKY_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uFireGlow;
  uniform float uImpactGlow;
  uniform vec3 uMeteorDir;
  varying vec3 vDir;

  float hash21g(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float vnoise2g(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21g(i);
    float b = hash21g(i + vec2(1.0, 0.0));
    float c = hash21g(i + vec2(0.0, 1.0));
    float d = hash21g(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm4g(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * vnoise2g(p);
      p = rot * p * 2.03 + vec2(11.3, 7.1);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vDir);
    float elev = clamp(dir.y, -0.15, 1.0);

    // Ethereal Winter twilight sky gradient (deep indigo zenith -> luminous arctic sapphire horizon)
    vec3 cZenith = vec3(0.015, 0.025, 0.072);
    vec3 cMid = vec3(0.045, 0.095, 0.215);
    vec3 cHorizon = vec3(0.14, 0.28, 0.46);
    vec3 col = mix(cHorizon, cMid, smoothstep(0.0, 0.34, elev));
    col = mix(col, cZenith, smoothstep(0.28, 0.88, elev));

    // Shimmering ELOXSPHERE polar aurora curtains rippling overhead
    vec2 aUv = vec2(atan(dir.x, -dir.z) * 2.2, elev * 4.2);
    float curtainA = fbm4g(aUv + vec2(uTime * 0.055, -uTime * 0.03));
    float curtainB = fbm4g(aUv * 1.9 - vec2(uTime * 0.075, uTime * 0.035));
    float auroraBand = smoothstep(0.08, 0.30, elev) * smoothstep(0.88, 0.34, elev);
    float ribbon = smoothstep(0.40, 0.80, curtainA * 0.65 + curtainB * 0.45) * auroraBand;
    vec3 cAuroraCyan = vec3(0.18, 0.90, 0.88);
    vec3 cAuroraViolet = vec3(0.58, 0.30, 0.92);
    col += mix(cAuroraCyan, cAuroraViolet, curtainB) * ribbon * 0.46;

    // Distant dying Supernova scar glowing high in the upper-left winter sky
    vec3 snDir = normalize(vec3(-0.46, 0.56, -0.68));
    float snAlign = max(dot(dir, snDir), 0.0);
    float snCloud = fbm4g(dir.xy * 8.0 + vec2(uTime * 0.03, -uTime * 0.02));
    col += vec3(0.82, 0.44, 0.78) * pow(snAlign, 16.0) * (0.34 + snCloud * 0.48);
    col += vec3(1.0, 0.90, 0.96) * pow(snAlign, 88.0) * 0.65;

    // High-altitude winter clouds brightly under-lit by the falling burning starship!
    if (elev > 0.02) {
      vec2 cloudUv = dir.xz / (elev + 0.22) * 0.85 + vec2(uTime * 0.015, -uTime * 0.01);
      float clouds = smoothstep(0.44, 0.80, fbm4g(cloudUv * 2.2));
      float meteorAlign = max(dot(dir, normalize(uMeteorDir)), 0.0);
      vec3 cloudBase = vec3(0.16, 0.28, 0.46);
      vec3 cloudFire = vec3(1.24, 0.56, 0.20) * pow(meteorAlign, 2.8) * uFireGlow;
      col += (cloudBase * 0.28 + cloudFire * 0.82) * clouds * smoothstep(0.02, 0.20, elev);
    }

    // Incandescent atmospheric scatter halo around the plunging starship & distant mountain impact flash
    float mGlow = pow(max(dot(dir, normalize(uMeteorDir)), 0.0), 7.0);
    col += vec3(1.18, 0.54, 0.18) * mGlow * uFireGlow * 0.60;

    vec3 impDir = normalize(vec3(0.36, 0.06, -0.93));
    float impBloom = pow(max(dot(dir, impDir), 0.0), 5.0) * smoothstep(0.48, 0.0, elev);
    col += vec3(1.26, 0.60, 0.22) * impBloom * uImpactGlow * 0.95;

    // Crisp winter starfield pinpricks above the horizon
    vec2 sg = floor(vec2(atan(dir.x, -dir.z) * 58.0, elev * 115.0));
    float sRnd = hash21g(sg);
    if (sRnd > 0.985 && elev > 0.10) {
      float tw = 0.60 + 0.40 * sin(uTime * 2.6 + sRnd * 90.0);
      col += vec3(0.86, 0.94, 1.0) * tw * smoothstep(0.10, 0.26, elev) * 0.72;
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const METEOR_STREAK_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const METEOR_STREAK_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  varying vec2 vUv;

  float hash21m(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float vnoise2m(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21m(i), hash21m(i + vec2(1.0, 0.0)), f.x),
      mix(hash21m(i + vec2(0.0, 1.0)), hash21m(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    if (uIntensity < 0.01) discard;
    // vUv.x = 1.0 at blazing starship head -> 0.0 far trailing plasma & smoke wake across the sky
    float along = clamp(vUv.x, 0.0, 1.0);
    float across = abs(vUv.y - 0.5) * 2.0;

    float turb = vnoise2m(vec2(along * 22.0 - uTime * 9.5, vUv.y * 6.0));
    float widthMask = exp(-pow(across / (0.18 + (1.0 - along) * 0.46), 2.0));
    float headFlare = exp(-pow((1.0 - along) * 14.0, 2.0)) * exp(-pow(across * 2.0, 2.0));
    float tailMask = smoothstep(0.0, 0.90, along) * (0.55 + turb * 0.68);

    vec3 cHead = vec3(1.42, 1.24, 0.92);
    vec3 cFire = vec3(1.30, 0.48, 0.12);
    vec3 cSmokeGlow = vec3(0.74, 0.18, 0.36);

    vec3 col = mix(cSmokeGlow, cFire, smoothstep(0.08, 0.64, along + turb * 0.20));
    col = mix(col, cHead, smoothstep(0.74, 0.99, along) + headFlare * 0.72);

    float alpha = clamp((widthMask * tailMask + headFlare * 1.15) * uIntensity, 0.0, 0.96);
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

function createSnowTerrainTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#a8c2df';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 420; i++) {
    const h1 = Math.sin(i * 19.7 + 2.1) * 43758.5453;
    const h2 = Math.sin(i * 53.3 + 4.9) * 21983.1234;
    const r1 = h1 - Math.floor(h1);
    const r2 = h2 - Math.floor(h2);
    const x = r1 * 512;
    const y = r2 * 512;
    const w = 36 + r1 * 110;
    const h = 5 + r2 * 14;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(235, 246, 255, 0.24)' : 'rgba(38, 66, 112, 0.20)';
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, -0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

/**
 * Builds the dedicated 3D Ground-Level ELOXSPHERE Scene (Cut 8: 148..193s)
 * looking UP from the snowy crystalline alpine valley into the aurora winter sky
 * as the real sculpted, blazing ASTRA-0 starship tears diagonally overhead like a
 * burning meteor before plunging behind the far glacial peaks!
 */
export function createEloxsphereGround3DScene(isSoftwareGl: boolean): EloxsphereGroundHandle {
  const group = new THREE.Group();
  group.name = 'EloxsphereGroundLookingUp3D';
  group.visible = false;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const tGeo = <T extends THREE.BufferGeometry>(g: T): T => { geos.push(g); return g; };
  const tMat = <T extends THREE.Material>(m: T): T => { mats.push(m); return m; };
  const tTex = <T extends THREE.Texture>(t: T): T => { texs.push(t); return t; };

  // 1. Custom GLSL ELOXSPHERE Twilight-Winter Aurora Sky Dome
  const skyGeo = tGeo(new THREE.SphereGeometry(210, 36, 24));
  const skyUniforms = {
    uTime: { value: 0 },
    uFireGlow: { value: 0.9 },
    uImpactGlow: { value: 0 },
    uMeteorDir: { value: new THREE.Vector3(-0.3, 0.55, -0.78).normalize() },
  };
  const skyMat = tMat(
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      vertexShader: GROUND_SKY_VERT,
      fragmentShader: GROUND_SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    }),
  );
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.frustumCulled = false;
  skyDome.renderOrder = -100;
  group.add(skyDome);

  // 2. Ground Lighting Rig (cool arctic aurora fill + dynamic blazing meteor firelight!)
  const hemiLight = new THREE.HemisphereLight(0x88c8ff, 0x162444, 1.35);
  group.add(hemiLight);

  const moonlight = new THREE.DirectionalLight(0xa4d8ff, 1.25);
  moonlight.position.set(-22, 34, 18);
  group.add(moonlight);

  const meteorFireLight = new THREE.PointLight(0xff7832, 0, 160, 1.15);
  meteorFireLight.position.set(-14, 28, -36);
  group.add(meteorFireLight);

  const horizonImpactLight = new THREE.PointLight(0xff6b2e, 0, 130, 1.25);
  horizonImpactLight.position.set(24, 6, -64);
  group.add(horizonImpactLight);

  // 3. Displaced 3D Snowy Glacial Valley & Far Mountain Ridges (never boxed-in!)
  const snowTex = tTex(createSnowTerrainTexture());
  const terrainSegs = isSoftwareGl ? 56 : 78;
  const terrainGeo = tGeo(new THREE.PlaneGeometry(184, 184, terrainSegs, terrainSegs));
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    tPos.setY(i, eloxGroundHeightAt(x, z));
  }
  terrainGeo.computeVertexNormals();

  const terrainMat = tMat(
    new THREE.MeshStandardMaterial({
      color: 0xc2d8f0,
      map: snowTex,
      roughness: 0.72,
      metalness: 0.14,
      emissive: 0x0a1a34,
      emissiveIntensity: 0.34,
      fog: true,
    }),
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  group.add(terrainMesh);

  // Reflective frozen glacial mirror-river nestled in the valley floor (catches firelight & aurora!)
  const iceRiverGeo = tGeo(new THREE.PlaneGeometry(11.5, 42));
  iceRiverGeo.rotateX(-Math.PI / 2);
  const iceRiverMat = tMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x264872,
      roughness: 0.14,
      metalness: 0.80,
      clearcoat: 1.0,
      clearcoatRoughness: 0.10,
      emissive: 0x0a203e,
      emissiveIntensity: 0.36,
      fog: true,
    }),
  );
  const iceRiver = new THREE.Mesh(iceRiverGeo, iceRiverMat);
  iceRiver.position.set(0.2, -0.32, -3.5);
  group.add(iceRiver);

  // 4. Sculpted Craggy Glacial Rock Outcrops + Multi-Tier Alpine Pines (ZERO primitive cone slop!)
  const rockGeo = tGeo(createSculptedAsteroidGeometry(91.3, isSoftwareGl ? 1 : 2));
  const rockMat = tMat(
    new THREE.MeshStandardMaterial({
      color: 0x364d74,
      roughness: 0.78,
      metalness: 0.22,
      flatShading: true,
      emissive: 0x0d1c36,
      emissiveIntensity: 0.25,
      fog: true,
    }),
  );
  const ROCK_COUNT = 26;
  const rocksMesh = new THREE.InstancedMesh(rockGeo, rockMat, ROCK_COUNT);
  const _dummy = new THREE.Object3D();
  const _col = new THREE.Color();
  for (let i = 0; i < ROCK_COUNT; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const h1 = Math.sin(i * 23.1 + 1.4) * 43758.5453;
    const h2 = Math.sin(i * 47.9 + 3.2) * 27319.8765;
    const r1 = h1 - Math.floor(h1);
    const r2 = h2 - Math.floor(h2);
    const x = side * (8.5 + r1 * 32.0);
    const z = 5.0 - r2 * 46.0;
    const groundY = eloxGroundHeightAt(x, z);
    const sw = 1.4 + r1 * 3.4;
    const sh = 1.2 + r2 * 3.8;
    _dummy.position.set(x, groundY + sh * 0.28, z);
    _dummy.rotation.set(r1 * 1.4, r2 * Math.PI * 2, (r1 - 0.5) * 0.6);
    _dummy.scale.set(sw, sh, sw * 0.85);
    _dummy.updateMatrix();
    rocksMesh.setMatrixAt(i, _dummy.matrix);
    _col.setRGB(0.26 + r1 * 0.16, 0.36 + r2 * 0.18, 0.54 + r1 * 0.16);
    rocksMesh.setColorAt(i, _col);
  }
  rocksMesh.instanceMatrix.needsUpdate = true;
  if (rocksMesh.instanceColor) rocksMesh.instanceColor.needsUpdate = true;
  group.add(rocksMesh);

  // Multi-tier snow-dusted alpine evergreen pines framing the valley foreground/midground slopes
  const PINE_COUNT = 44;
  const trunkGeo = tGeo(new THREE.CylinderGeometry(0.11, 0.18, 1.35, 6));
  trunkGeo.translate(0, 0.675, 0);
  const trunkMat = tMat(
    new THREE.MeshStandardMaterial({ color: 0x26212c, roughness: 0.92, metalness: 0.05, fog: true }),
  );
  const foliageGeo = tGeo(new THREE.ConeGeometry(1.0, 1.6, 7));
  foliageGeo.translate(0, 0.8, 0);
  const foliageMat = tMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b334e,
      roughness: 0.84,
      metalness: 0.08,
      emissive: 0x0a1c30,
      emissiveIntensity: 0.28,
      flatShading: true,
      fog: true,
    }),
  );

  const trunksMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, PINE_COUNT);
  const foliageMesh = new THREE.InstancedMesh(foliageGeo, foliageMat, PINE_COUNT * 3);
  for (let i = 0; i < PINE_COUNT; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const h1 = Math.sin(i * 31.7 + 0.8) * 43758.5453;
    const h2 = Math.sin(i * 61.3 + 2.9) * 24611.3456;
    const r1 = h1 - Math.floor(h1);
    const r2 = h2 - Math.floor(h2);
    const x = side * (6.8 + r1 * 28.0);
    const z = 8.5 - r2 * 38.0;
    const gy = eloxGroundHeightAt(x, z);
    const scaleH = 1.0 + r1 * 1.45;

    _dummy.position.set(x, gy - 0.15, z);
    _dummy.rotation.set(0, r2 * Math.PI * 2, (r1 - 0.5) * 0.08);
    _dummy.scale.set(scaleH * 0.85, scaleH, scaleH * 0.85);
    _dummy.updateMatrix();
    trunksMesh.setMatrixAt(i, _dummy.matrix);

    // 3 stacked foliage tiers per tree
    const tierDefs: Array<[number, number, number]> = [
      [0.85, 1.25, 1.05],
      [1.75, 0.96, 0.95],
      [2.52, 0.64, 0.88],
    ];
    for (let tIdx = 0; tIdx < 3; tIdx++) {
      const [ty, tr, th] = tierDefs[tIdx];
      _dummy.position.set(x, gy - 0.15 + ty * scaleH, z);
      _dummy.rotation.set(0, r2 * Math.PI * 2 + tIdx * 0.7, (r1 - 0.5) * 0.08);
      _dummy.scale.set(tr * scaleH, th * scaleH, tr * scaleH);
      _dummy.updateMatrix();
      foliageMesh.setMatrixAt(i * 3 + tIdx, _dummy.matrix);
      _col.setRGB(
        0.10 + tIdx * 0.07 + r1 * 0.05,
        0.22 + tIdx * 0.09 + r2 * 0.06,
        0.34 + tIdx * 0.11 + r1 * 0.06,
      );
      foliageMesh.setColorAt(i * 3 + tIdx, _col);
    }
  }
  trunksMesh.instanceMatrix.needsUpdate = true;
  foliageMesh.instanceMatrix.needsUpdate = true;
  if (foliageMesh.instanceColor) foliageMesh.instanceColor.needsUpdate = true;
  group.add(trunksMesh, foliageMesh);

  // 5. Human-Scale ELOXSPHERE Alpine Observatory Beacon Outpost (grounded on left-midground ridge!)
  const outpostGroup = new THREE.Group();
  const ox = -11.8;
  const oz = -16.5;
  const oy = eloxGroundHeightAt(ox, oz);
  outpostGroup.position.set(ox, oy - 0.25, oz);
  group.add(outpostGroup);

  const outpostMat = tMat(
    new THREE.MeshStandardMaterial({ color: 0x26344e, roughness: 0.54, metalness: 0.62, fog: true }),
  );
  const outpostTrimMat = tMat(
    new THREE.MeshStandardMaterial({ color: 0x8eaad0, roughness: 0.35, metalness: 0.78, fog: true }),
  );
  const outpostGlowMat = tMat(new THREE.MeshBasicMaterial({ color: 0xffc478, fog: false }));

  const basePlinth = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(1.55, 1.85, 1.4, 8)), outpostMat);
  basePlinth.position.y = 0.7;
  const obsDome = new THREE.Mesh(
    tGeo(new THREE.SphereGeometry(1.22, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)),
    outpostTrimMat,
  );
  obsDome.position.y = 1.38;
  const beaconMast = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(0.06, 0.12, 3.6, 8)), outpostTrimMat);
  beaconMast.position.set(1.25, 1.8, 0.35);
  const beaconLamp = new THREE.Mesh(tGeo(new THREE.SphereGeometry(0.18, 10, 8)), outpostGlowMat);
  beaconLamp.position.set(1.25, 3.65, 0.35);
  const windowBand = new THREE.Mesh(tGeo(new THREE.CylinderGeometry(1.58, 1.58, 0.22, 8)), outpostGlowMat);
  windowBand.position.y = 1.12;
  outpostGroup.add(basePlinth, obsDome, beaconMast, beaconLamp, windowBand);

  // 6. REAL SCULPTED BLAZING FALLING STARSHIP ("ASTRA-0") + MASSIVE METEOR PLASMA STREAK!
  const meteorGroup = new THREE.Group();
  group.add(meteorGroup);

  const fallingShip = createSculptedStarshipRig();
  // Orient sculpted ASTRA-0 nose (local -Z) along +X dive axis of meteorGroup!
  fallingShip.group.rotation.order = 'YXZ';
  fallingShip.group.rotation.set(0, -Math.PI / 2, 0);
  fallingShip.group.scale.setScalar(1.38);
  fallingShip.reentryShield.visible = true;
  fallingShip.emergencyStrobe.visible = true;
  meteorGroup.add(fallingShip.group);

  // Twin crossed incandescent molten plasma & glowing smoke ribbons trailing 56 units behind the ship!
  const streakUniforms = { uTime: { value: 0 }, uIntensity: { value: 1.0 } };
  const streakMat = tMat(
    new THREE.ShaderMaterial({
      uniforms: streakUniforms,
      vertexShader: METEOR_STREAK_VERT,
      fragmentShader: METEOR_STREAK_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );
  const streakGeo = tGeo(new THREE.PlaneGeometry(56, 6.2));
  streakGeo.translate(-26.5, 0, 0); // Blazing head wraps ship nose, long fiery tail trails behind along -X
  const streakA = new THREE.Mesh(streakGeo, streakMat);
  const streakB = new THREE.Mesh(streakGeo, streakMat);
  streakB.rotation.x = Math.PI * 0.5;
  meteorGroup.add(streakA, streakB);

  // 7. Detached Burning Debris Chunks & Glowing Re-Entry Smoke Trail Shedding Across the Sky!
  const DEBRIS_COUNT = 180;
  const debrisGeo = tGeo(new THREE.OctahedronGeometry(0.22, 0));
  const debrisMat = tMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  const debrisMesh = new THREE.InstancedMesh(debrisGeo, debrisMat, DEBRIS_COUNT);
  debrisMesh.frustumCulled = false;
  group.add(debrisMesh);

  const debrisSeeds = Array.from({ length: DEBRIS_COUNT }, (_, i) => {
    const h1 = Math.sin(i * 41.3 + 0.7) * 43758.5453;
    const h2 = Math.sin(i * 73.9 + 2.5) * 29381.1234;
    const r1 = h1 - Math.floor(h1);
    const r2 = h2 - Math.floor(h2);
    return {
      offset: i / DEBRIS_COUNT,
      spreadY: (r1 - 0.5) * 4.4,
      spreadZ: (r2 - 0.5) * 4.4,
      scale: 0.45 + r1 * 1.65,
      isSmoke: i % 3 === 0,
      phase: r2 * Math.PI * 2,
    };
  });

  // 8. Gentle 3D Ethereal Winter Snowfall Drifting Past the Ground Camera
  const SNOW_COUNT = 280;
  const snowPositions = new Float32Array(SNOW_COUNT * 3);
  const snowSeeds = Array.from({ length: SNOW_COUNT }, (_, i) => {
    const h1 = Math.sin(i * 12.9898 + 1.1) * 43758.5453;
    const h2 = Math.sin(i * 78.233 + 3.7) * 28461.1234;
    const h3 = Math.sin(i * 39.425 + 6.4) * 19384.777;
    const r1 = h1 - Math.floor(h1);
    const r2 = h2 - Math.floor(h2);
    const r3 = h3 - Math.floor(h3);
    return {
      x: (r1 - 0.5) * 38,
      y: r2 * 24,
      z: 18 - r3 * 46,
      speed: 0.65 + r1 * 1.15,
      phase: r3 * Math.PI * 2,
    };
  });
  const snowGeo = tGeo(new THREE.BufferGeometry());
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowMat = tMat(
    new THREE.PointsMaterial({
      color: 0xdff2ff,
      size: isSoftwareGl ? 0.20 : 0.16,
      transparent: true,
      opacity: 0.84,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.frustumCulled = false;
  group.add(snowPoints);

  const _cHot = new THREE.Color(0xfff0c8);
  const _cOrange = new THREE.Color(0xff6b22);
  const _cCrimson = new THREE.Color(0x982a4c);
  const _cWork = new THREE.Color();
  const _meteorPos = new THREE.Vector3();
  const _diveDir = new THREE.Vector3(58.0, -31.7, -36.0).normalize();
  const _trailDir = _diveDir.clone().negate();
  const _diveQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), _diveDir);

  let groundWorldTime = 0;
  let lastGroundSongT = -1;

  const update = (dt: number, input: EloxsphereGroundInput) => {
    const safeDt = clamp(dt || 0.016, 0.001, 0.08);
    const songT = Math.max(0, Number.isFinite(input.songTimeSec) ? input.songTimeSec : 150);
    const t = input.timeSec;
    const worldTimeScale = clamp(
      Number.isFinite(input.worldTimeScale) ? input.worldTimeScale! : 1.0,
      0.03,
      1.0,
    );
    const freeze = clamp(
      Number.isFinite(input.memoryFreezeFactor) ? input.memoryFreezeFactor! : 0,
      0,
      1,
    );

    if (lastGroundSongT < 0 || Math.abs(songT - lastGroundSongT) > 1.2) {
      groundWorldTime = t;
    } else {
      groundWorldTime += safeDt * worldTimeScale * (input.playing ? 1.0 : 0.35);
    }
    lastGroundSongT = songT;
    const wt = groundWorldTime;

    // Blazing starship screams across the sky from 148.0s -> 162.5s, then suspends in slow-motion as memories bloom!
    const meteorProgress = computeGroundMeteorProgress(songT);
    const meteorVisible = songT >= 147.5 && songT < 182.0;
    const descentEase = meteorProgress * (0.86 + 0.14 * meteorProgress);

    // Sweeps close & bold from upper-left (-32, 34.5, -28) diagonally overhead down-right behind ridges (+26, 2.8, -64)!
    const mx = lerp(-32.0, 26.0, descentEase);
    const my = lerp(34.5, 2.8, descentEase);
    const mz = lerp(-28.0, -64.0, descentEase);
    _meteorPos.set(mx, my, mz);

    const meteorIntensity = meteorVisible
      ? smoothstep(147.8, 150.0, songT) * (1.0 - smoothstep(177.2, 181.5, songT))
      : 0;

    // Dramatic warm golden-orange horizon flash as the falling starship passes behind the mountains (175.5..187.5s)
    const impactFlash =
      songT >= 175.5
        ? smoothstep(175.5, 178.4, songT) * (1.0 - smoothstep(179.2, 187.5, songT))
        : 0;

    meteorGroup.visible = meteorIntensity > 0.01;
    if (meteorGroup.visible) {
      meteorGroup.position.copy(_meteorPos);
      // Align ship nose (+X of meteorGroup), plasma streak (-X), and debris trail 100% collinear with dive path!
      meteorGroup.quaternion.copy(_diveQuat);
      // Damaged starship lists & rolls dramatically in slow-motion inside the suspended plasma fireball!
      fallingShip.group.rotation.set(0, -Math.PI / 2, Math.sin(wt * 2.2) * 0.45 + wt * 0.65);
      fallingShip.reentryUniforms.uTime.value = wt;
      fallingShip.reentryUniforms.uReentry.value = meteorIntensity * 1.15;
      fallingShip.portPlumeUniforms.uTime.value = wt;
      fallingShip.portPlumeUniforms.uGlow.value = 0.25;
      fallingShip.stbdPlumeUniforms.uTime.value = wt + 0.6;
      fallingShip.stbdPlumeUniforms.uGlow.value = 0.55;
      fallingShip.thrusterTrails[0].scale.set(1, 1, 0.45);
      fallingShip.thrusterTrails[1].scale.set(1, 1, 0.85);
      fallingShip.emergencyStrobe.visible = Math.sin(wt * 14.0) > 0;

      streakUniforms.uTime.value = wt;
      streakUniforms.uIntensity.value = meteorIntensity;
    }

    // Update sky dome & terrain bounce firelight (aurora breathes gently while meteor fire freezes with wt)
    skyUniforms.uTime.value = lerp(t, wt, freeze * 0.55);
    skyUniforms.uFireGlow.value = meteorIntensity * (0.88 + Math.sin(wt * 10.0) * 0.12);
    skyUniforms.uImpactGlow.value = impactFlash;
    skyUniforms.uMeteorDir.value.copy(_meteorPos).normalize();

    meteorFireLight.position.set(mx, Math.max(4, my), mz + 12);
    meteorFireLight.intensity = meteorIntensity * (26.0 + Math.sin(wt * 16.0) * 4.5);
    horizonImpactLight.intensity = impactFlash * 36.0;

    // Detached fiery debris & illuminated smoke trail frozen in dramatic slow-motion behind the falling starship
    debrisMesh.visible = meteorIntensity > 0.01;
    if (debrisMesh.visible) {
      for (let i = 0; i < DEBRIS_COUNT; i++) {
        const d = debrisSeeds[i];
        const age = (((d.offset + wt * 0.68) % 1.0) + 1.0) % 1.0;
        const backDist = age * 48.0;
        const spread = age * age * 1.6;
        // Gravity pull makes detached sparks arc slightly downward behind the trail
        const gravDrop = d.isSmoke ? 0 : age * age * 3.2;
        const px = mx + _trailDir.x * backDist + Math.sin(wt * 2.8 + d.phase) * spread;
        const py = my + _trailDir.y * backDist + d.spreadY * spread - gravDrop;
        const pz = mz + _trailDir.z * backDist + d.spreadZ * spread;

        _dummy.position.set(px, py, pz);
        _dummy.rotation.set(wt * 2.4 + d.phase, wt * 1.6, d.phase);
        const fade = (1.0 - age) * meteorIntensity;
        const s = d.scale * (d.isSmoke ? 0.95 + age * 2.6 : 0.45 + fade * 1.05) * clamp(fade * 1.5, 0.02, 1.0);
        _dummy.scale.setScalar(s);
        _dummy.updateMatrix();
        debrisMesh.setMatrixAt(i, _dummy.matrix);

        if (d.isSmoke) {
          _cWork.copy(_cOrange).lerp(_cCrimson, clamp(age * 1.35, 0, 1));
        } else {
          _cWork.copy(_cHot).lerp(_cOrange, clamp(age * 1.65, 0, 1));
        }
        debrisMesh.setColorAt(i, _cWork);
      }
      debrisMesh.instanceMatrix.needsUpdate = true;
      if (debrisMesh.instanceColor) debrisMesh.instanceColor.needsUpdate = true;
    }

    // Gentle snowfall suspends into crystalline bullet-time snow during memory wave!
    const sAttr = snowGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < SNOW_COUNT; i++) {
      const s = snowSeeds[i];
      const yWrap = (((s.y - wt * s.speed * 1.35) % 24) + 24) % 24 + 0.4;
      const xDrift = s.x + Math.sin(wt * 0.65 + s.phase) * 0.85;
      sAttr.setXYZ(i, xDrift, yWrap, s.z);
    }
    sAttr.needsUpdate = true;

    return { meteorProgress, impactFlash };
  };

  return {
    group,
    update,
    dispose: () => {
      fallingShip.dispose();
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const t of texs) t.dispose();
    },
  };
}
