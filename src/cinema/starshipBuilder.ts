import * as THREE from 'three';

export interface SculptedStarshipRig {
  group: THREE.Group;
  portPlumeUniforms: { uTime: { value: number }; uGlow: { value: number } };
  stbdPlumeUniforms: { uTime: { value: number }; uGlow: { value: number } };
  thrusterTrails: [THREE.Group, THREE.Group];
  wingtipTrails: [THREE.Mesh, THREE.Mesh];
  contrailUniforms: { uTime: { value: number }; uIntensity: { value: number }; uEmber: { value: number } };
  matEngineRingPort: THREE.MeshBasicMaterial;
  emergencyStrobe: THREE.Mesh;
  reentryShield: THREE.Mesh;
  reentryUniforms: { uTime: { value: number }; uReentry: { value: number } };
  canopyMesh: THREE.Mesh;
  hudArch: THREE.Mesh;
  cockpitInteriorGroup: THREE.Group;
  cockpitHudUniforms: {
    uTime: { value: number };
    uPitch: { value: number };
    uRoll: { value: number };
    uSpeed: { value: number };
    uDamage: { value: number };
    uReentry: { value: number };
  };
  cockpitGlassUniforms: {
    uTime: { value: number };
    uEmber: { value: number };
    uReentry: { value: number };
    uIntensity: { value: number };
  };
  dispose: () => void;
}

const GLSL_NOISE_SMALL = /* glsl */ `
  float hash21s(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float vnoise2s(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21s(i);
    float b = hash21s(i + vec2(1.0, 0.0));
    float c = hash21s(i + vec2(0.0, 1.0));
    float d = hash21s(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm4s(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * vnoise2s(p);
      p = rot * p * 2.04 + vec2(13.7, 9.2);
      a *= 0.5;
    }
    return v;
  }
`;

const ION_PLUME_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewPos;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalV = normalize(normalMatrix * normal);
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

/**
 * Nozzle-anchored volumetric Mach-diamond ion plasma exhaust shader.
 * UV.y = 1.0 right at the engine nozzle exit (z = 0), tapering smoothly to 0.0 at aft tip (+Z).
 */
const ION_PLUME_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uGlow;
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewPos;

  void main() {
    float along = clamp(vUv.y, 0.0, 1.0);
    float ndotv = abs(dot(normalize(vNormalV), normalize(vViewPos)));
    float coreMask = pow(ndotv, 0.72);

    float shockDiamonds = 0.68 + 0.32 * sin(along * 30.0 + uTime * 46.0);
    float flicker = 0.88 + 0.12 * sin(uTime * 38.0 + along * 18.0);
    float longitudinal = smoothstep(0.0, 0.24, along) * pow(along, 0.68);

    vec3 cTail = vec3(0.10, 0.46, 1.15);
    vec3 cMid = vec3(0.38, 0.90, 1.32);
    vec3 cNozzle = vec3(1.18, 1.24, 1.32);

    vec3 col = mix(cTail, cMid, smoothstep(0.08, 0.68, along));
    col = mix(col, cNozzle, smoothstep(0.68, 1.0, along) * (0.45 + 0.55 * coreMask));
    col *= shockDiamonds;

    float alpha = clamp(longitudinal * coreMask * flicker * (0.62 + uGlow * 0.46), 0.0, 0.96);
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

const WINGTIP_CONTRAIL_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const WINGTIP_CONTRAIL_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uEmber;
  varying vec2 vUv;

  void main() {
    float along = clamp(vUv.y, 0.0, 1.0);
    float across = abs(vUv.x - 0.5) * 2.0;
    float widthCore = exp(-across * across * 6.5);
    float taper = smoothstep(0.0, 0.14, along) * pow(1.0 - along, 1.45);
    float shimmer = 0.78 + 0.22 * sin(along * 26.0 - uTime * 28.0);
    vec3 cCool = vec3(0.46, 0.88, 1.24);
    vec3 cWarm = vec3(1.12, 0.72, 0.94);
    vec3 col = mix(cCool, cWarm, uEmber * 0.45 * along) * shimmer;
    float alpha = clamp(widthCore * taper * uIntensity * 0.72, 0.0, 0.78);
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

const REENTRY_PLASMA_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uReentry;
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewPos;
  ${GLSL_NOISE_SMALL}

  void main() {
    vUv = uv;
    float flutter = fbm4s(vec2(uv.x * 6.5, uv.y * 5.5 - uTime * 6.8));
    vec3 displaced = position + normal * ((flutter - 0.5) * 0.18 * uReentry);
    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vNormalV = normalize(normalMatrix * normal);
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const REENTRY_PLASMA_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uReentry;
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewPos;
  ${GLSL_NOISE_SMALL}

  void main() {
    if (uReentry < 0.01) discard;
    float along = clamp(vUv.y, 0.0, 1.0);
    float noseHeat = 1.0 - along;
    float ndotv = abs(dot(normalize(vNormalV), normalize(vViewPos)));
    float rim = pow(1.0 - ndotv, 1.05);

    float flameA = fbm4s(vec2(vUv.x * 9.5, along * 7.0 - uTime * 8.2));
    float flameB = fbm4s(vec2(vUv.x * 16.5 - uTime * 2.1, along * 11.5 - uTime * 11.5));
    float flame = flameA * 0.62 + flameB * 0.38;
    float licks = smoothstep(0.12, 0.74, flame + noseHeat * 0.70);

    vec3 cWhiteGold = vec3(1.32, 1.15, 0.84);
    vec3 cMoltenOrange = vec3(1.26, 0.46, 0.10);
    vec3 cCrimsonPlasma = vec3(0.96, 0.16, 0.34);

    vec3 col = mix(cCrimsonPlasma, cMoltenOrange, smoothstep(0.05, 0.56, noseHeat + flame * 0.20));
    col = mix(col, cWhiteGold, smoothstep(0.52, 0.96, noseHeat * (0.82 + flame * 0.45)));

    float bowArc = smoothstep(1.0, 0.05, along) * (0.58 + rim * 0.88);
    float alpha = clamp(bowArc * licks * uReentry * 1.12, 0.0, 0.96);
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

// =============================================================================
// RESTRAINED AEROSPACE OPTICAL COLLIMATOR HUD & INNER CANOPY GLASS SHADERS
// (Authentic MIL-STD fighter glass optics — zero neon AI-slop clutter!)
// =============================================================================

const COCKPIT_COLLIMATOR_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const COCKPIT_COLLIMATOR_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uPitch;
  uniform float uRoll;
  uniform float uSpeed;
  uniform float uDamage;
  uniform float uReentry;
  varying vec2 vUv;

  float sdSeg(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a;
    vec2 ba = b - a;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.00001), 0.0, 1.0);
    return length(pa - ba * h);
  }

  void main() {
    // Aspect-corrected local glass coordinates (-1..1 in Y, -1.32..1.32 in X)
    vec2 p = (vUv - 0.5) * 2.0;
    p.x *= 1.32;

    // Subtle physical optical combiner glass silhouette with chamfered top corners
    vec2 q = abs(vUv - 0.5) * 2.0;
    float topBevel = max(q.x + max(vUv.y - 0.5, 0.0) * 0.65 - 1.24, 0.0);
    if (topBevel > 0.0) discard;

    float edgeDist = max(q.x, q.y);
    float glassBevel = smoothstep(0.955, 0.998, edgeDist) * 0.24 + smoothstep(0.92, 0.995, q.x + max(vUv.y - 0.5, 0.0) * 0.65 - 0.24) * 0.16;

    // Rotate pitch ladder smoothly with aircraft roll & shift with pitch angle
    float cR = cos(-uRoll);
    float sR = sin(-uRoll);
    vec2 pr = mat2(cR, -sR, sR, cR) * p;
    float pitchOffset = clamp(uPitch * 0.68, -0.58, 0.58);

    float lineW = 0.0095;
    float reticle = 0.0;

    // 1. Artificial Horizon Line (open center gap so sightline stays completely unobstructed!)
    float horY = pr.y - pitchOffset;
    float dHorL = sdSeg(vec2(pr.x, horY), vec2(-0.56, 0.0), vec2(-0.18, 0.0));
    float dHorR = sdSeg(vec2(pr.x, horY), vec2(0.18, 0.0), vec2(0.56, 0.0));
    float dHorTickL = sdSeg(vec2(pr.x, horY), vec2(-0.56, 0.0), vec2(-0.56, -0.045));
    float dHorTickR = sdSeg(vec2(pr.x, horY), vec2(0.56, 0.0), vec2(0.56, -0.045));
    reticle = max(reticle, smoothstep(lineW, lineW * 0.25, min(min(dHorL, dHorR), min(dHorTickL, dHorTickR))) * 0.85);

    // 2. +10 deg / -10 deg Pitch Ladder Bars (clean aerospace ticks)
    float upY = horY - 0.30;
    float dnY = horY + 0.30;
    float dUpL = sdSeg(vec2(pr.x, upY), vec2(-0.34, 0.0), vec2(-0.16, 0.0));
    float dUpR = sdSeg(vec2(pr.x, upY), vec2(0.16, 0.0), vec2(0.34, 0.0));
    float dDnL = sdSeg(vec2(pr.x, dnY), vec2(-0.34, 0.0), vec2(-0.22, 0.0));
    float dDnR = sdSeg(vec2(pr.x, dnY), vec2(0.22, 0.0), vec2(0.34, 0.0));
    float ladder = smoothstep(lineW, lineW * 0.25, min(min(dUpL, dUpR), min(dDnL, dDnR))) * 0.58;
    // Clip pitch ladder softly inside central combiner aperture
    float apertureMask = smoothstep(0.86, 0.66, length(p * vec2(0.82, 1.0)));
    reticle = max(reticle, ladder * apertureMask);

    // 3. Minimal Center Flight-Path Marker (Velocity Vector Pip — open ring + tiny wings)
    float fpmCircle = abs(length(p) - 0.072);
    float dFpmL = sdSeg(p, vec2(-0.145, 0.0), vec2(-0.074, 0.0));
    float dFpmR = sdSeg(p, vec2(0.074, 0.0), vec2(0.145, 0.0));
    float dFpmTop = sdSeg(p, vec2(0.0, 0.074), vec2(0.0, 0.125));
    float fpm = smoothstep(lineW, lineW * 0.25, min(min(fpmCircle, dFpmTop), min(dFpmL, dFpmR)));
    reticle = max(reticle, fpm * 0.96);

    // 4. Subtle Peripheral Velocity & Thermal Tape Ticks (left & right glass margins)
    float speedPhase = fract(uSpeed * 0.025 + uTime * 0.22);
    float tickGrid = abs(fract((p.y + speedPhase * 0.24) * 4.2) - 0.5);
    float leftMask = smoothstep(0.016, 0.004, abs(p.x + 0.94)) * smoothstep(0.62, 0.52, abs(p.y));
    float leftTicks = smoothstep(0.055, 0.015, tickGrid) * smoothstep(0.06, 0.01, abs(p.x + 0.90)) * smoothstep(0.58, 0.48, abs(p.y));
    float rightMask = smoothstep(0.016, 0.004, abs(p.x - 0.94)) * smoothstep(0.62, 0.52, abs(p.y));
    float rightCaret = smoothstep(lineW * 1.1, lineW * 0.25, sdSeg(p, vec2(0.84, pitchOffset * 0.55), vec2(0.92, pitchOffset * 0.55)));
    reticle = max(reticle, (leftMask * 0.36 + leftTicks * 0.42 + rightMask * 0.36 + rightCaret * 0.78));

    // 5. Quiet Upper Caution Bracket (ONLY activates during genuine hull breach or molten re-entry!)
    float alertLevel = clamp(max((uDamage - 0.24) * 1.35, (uReentry - 0.32) * 1.15), 0.0, 1.0);
    float alertPulse = 0.58 + 0.42 * sin(uTime * 11.0);
    float dWarnL = sdSeg(p, vec2(-0.26, 0.72), vec2(-0.10, 0.72));
    float dWarnR = sdSeg(p, vec2(0.10, 0.72), vec2(0.26, 0.72));
    float warnBar = smoothstep(lineW * 1.2, lineW * 0.3, min(dWarnL, dWarnR)) * alertLevel * alertPulse;

    // Restrained optical palette: pale aerospace ice-ivory, shifting gently toward warm amber-crimson on breach
    vec3 colNormal = vec3(0.76, 0.92, 1.0);
    vec3 colAlert = vec3(1.0, 0.42, 0.28);
    vec3 opticCol = mix(colNormal, colAlert, alertLevel * 0.55);
    vec3 glassTint = vec3(0.45, 0.72, 0.92) * (0.045 + glassBevel * 0.65);

    vec3 finalCol = glassTint + opticCol * reticle * 0.68 + colAlert * warnBar * 0.95;
    float alpha = clamp(0.025 + glassBevel * 0.38 + reticle * 0.52 + warnBar * 0.68, 0.0, 0.76);
    gl_FragColor = vec4(finalCol, alpha);
  }
`;

const COCKPIT_CANOPY_INTERIOR_VERT = /* glsl */ `
  varying vec3 vNormalV;
  varying vec3 vViewDir;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalV = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const COCKPIT_CANOPY_INTERIOR_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uEmber;
  uniform float uReentry;
  uniform float uIntensity;
  varying vec3 vNormalV;
  varying vec3 vViewDir;
  varying vec2 vUv;

  void main() {
    // Strictly crystal-clear center, delicate physical Fresnel sheen only at curved periphery!
    float ndotv = abs(dot(normalize(vNormalV), normalize(vViewDir)));
    float fresnel = pow(1.0 - ndotv, 3.2);
    float streak = exp(-pow((vUv.x - 0.5 + sin(uTime * 0.35) * 0.08) * 5.2, 2.0)) * 0.22;

    vec3 coolSheen = vec3(0.36, 0.66, 0.96);
    vec3 warmSheen = vec3(1.04, 0.52, 0.24);
    vec3 col = mix(coolSheen, warmSheen, clamp(uEmber * 0.45 + uReentry * 0.78, 0.0, 1.0));

    float alpha = clamp((fresnel * 0.24 + streak * fresnel * 0.16) * (0.45 + uIntensity * 0.35 + uReentry * 0.55), 0.0, 0.22);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

// =============================================================================
// PROCEDURAL HIGH-CRAFT AEROSPACE SKIN & PLANETOID TEXTURES
// =============================================================================

function createAerospaceSkinTextures(): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 512;
  const cA = document.createElement('canvas');
  const cR = document.createElement('canvas');
  const cB = document.createElement('canvas');
  cA.width = cR.width = cB.width = size;
  cA.height = cR.height = cB.height = size;

  const ctxA = cA.getContext('2d')!;
  const ctxR = cR.getContext('2d')!;
  const ctxB = cB.getContext('2d')!;

  // Ceramic-pearl aerospace composite base with subtle longitudinal tone gradient
  const grad = ctxA.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#d2deec');
  grad.addColorStop(0.18, '#eef5fc');
  grad.addColorStop(0.55, '#dfe9f4');
  grad.addColorStop(0.84, '#c7d5e6');
  grad.addColorStop(1.0, '#8e9eb4');
  ctxA.fillStyle = grad;
  ctxA.fillRect(0, 0, size, size);

  // Base roughness & neutral bump
  ctxR.fillStyle = '#4a4a4a';
  ctxR.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, size, size);

  // Distinct composite panel shade variations (realistic tiled aerospace hull plates)
  const panels: Array<[number, number, number, number, string, string]> = [
    [0, 32, 256, 96, 'rgba(255,255,255,0.08)', '#3e3e3e'],
    [256, 32, 256, 96, 'rgba(28,46,74,0.06)', '#585858'],
    [64, 144, 192, 112, 'rgba(255,255,255,0.06)', '#444444'],
    [256, 144, 192, 112, 'rgba(22,38,66,0.07)', '#5a5a5a'],
    [0, 272, 256, 112, 'rgba(30,48,78,0.08)', '#5c5c5c'],
    [256, 272, 256, 112, 'rgba(255,255,255,0.05)', '#404040'],
    [0, 400, 512, 112, 'rgba(18,28,48,0.16)', '#6c6c6c'],
  ];
  for (const [x, y, w, h, fillA, fillR] of panels) {
    ctxA.fillStyle = fillA;
    ctxA.fillRect(x, y, w, h);
    ctxR.fillStyle = fillR;
    ctxR.fillRect(x, y, w, h);
  }

  // Fine longitudinal brushed-titanium grain lines
  for (let i = 0; i < 220; i++) {
    const h = Math.sin(i * 41.7 + 1.9) * 43758.5453;
    const r = h - Math.floor(h);
    const x = Math.floor(r * size);
    ctxA.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(24,40,68,0.03)';
    ctxA.fillRect(x, 0, 1.5, size);
  }

  // Precision hull panel seam grooves (crisply etched in albedo, bump, and roughness)
  const seamXs = [0, 64, 128, 256, 384, 448, 512];
  const seamYs = [0, 64, 144, 240, 336, 424, 512];
  ctxA.strokeStyle = 'rgba(20, 34, 58, 0.42)';
  ctxA.lineWidth = 1.4;
  ctxB.strokeStyle = '#323232';
  ctxB.lineWidth = 2.0;
  ctxR.strokeStyle = '#909090';
  ctxR.lineWidth = 1.4;
  for (const x of seamXs) {
    ctxA.beginPath(); ctxA.moveTo(x, 0); ctxA.lineTo(x, size); ctxA.stroke();
    ctxB.beginPath(); ctxB.moveTo(x, 0); ctxB.lineTo(x, size); ctxB.stroke();
    ctxR.beginPath(); ctxR.moveTo(x, 0); ctxR.lineTo(x, size); ctxR.stroke();
  }
  for (const y of seamYs) {
    ctxA.beginPath(); ctxA.moveTo(0, y); ctxA.lineTo(size, y); ctxA.stroke();
    ctxB.beginPath(); ctxB.moveTo(0, y); ctxB.lineTo(size, y); ctxB.stroke();
    ctxR.beginPath(); ctxR.moveTo(0, y); ctxR.lineTo(size, y); ctxR.stroke();
  }

  // Subtle highlight bevel right beside each major panel seam
  ctxB.strokeStyle = '#a4a4a4';
  ctxB.lineWidth = 1.0;
  for (const y of seamYs) {
    ctxB.beginPath(); ctxB.moveTo(0, y + 2); ctxB.lineTo(size, y + 2); ctxB.stroke();
  }

  // Signature NEODITRONIX Orbital Squadron Livery Stripes (deep cobalt + luminous ice-cyan + crimson accent)
  ctxA.fillStyle = '#1f3354';
  ctxA.fillRect(0, 218, size, 18);
  ctxA.fillStyle = '#4ad0ff';
  ctxA.fillRect(0, 238, size, 5);
  ctxA.fillStyle = '#d45276';
  ctxA.fillRect(0, 212, size, 4);

  // Subtle recessed maintenance hatches & heat louvers near aft section
  ctxA.fillStyle = '#2a3c58';
  ctxB.fillStyle = '#383838';
  for (let k = 0; k < 6; k++) {
    const lx = 44 + k * 78;
    ctxA.fillRect(lx, 356, 36, 16);
    ctxB.fillRect(lx, 356, 36, 16);
    ctxA.fillStyle = '#5ac8ff';
    ctxA.fillRect(lx + 4, 362, 28, 3);
    ctxA.fillStyle = '#2a3c58';
  }

  const albedo = new THREE.CanvasTexture(cA);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;

  const roughness = new THREE.CanvasTexture(cR);
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;

  const bump = new THREE.CanvasTexture(cB);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;

  return { albedo, roughness, bump };
}

/**
 * Generates procedural surface textures for rushing minor planets / dwarf planetoids
 * (variant 0: cratered lunar basalt, 1: icy Europa frost-crack, 2: volcanic ember-fissure, 3: ochre iron dwarf).
 */
export function createPlanetoidSurfaceTexture(variant: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const palettes: Array<[string, string, string, string]> = [
    ['#3c4658', '#56637a', '#262d3a', 'rgba(196, 214, 238, 0.24)'], // Cratered lunar slate
    ['#4f7aa6', '#8ec4ea', '#254266', 'rgba(218, 244, 255, 0.36)'], // Glacial frost planetoid
    ['#3a2c38', '#593b44', '#1d151e', 'rgba(255, 132, 68, 0.42)'],  // Fractured volcanic crust
    ['#685446', '#917460', '#382a22', 'rgba(232, 194, 152, 0.26)'], // Iron-ochre dwarf moon
  ];
  const [baseMid, baseHi, baseLo, accent] = palettes[((variant % palettes.length) + palettes.length) % palettes.length];

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, baseHi);
  grad.addColorStop(0.25, baseMid);
  grad.addColorStop(0.75, baseLo);
  grad.addColorStop(1, baseHi);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Broad tectonic bands / surface mottling
  for (let i = 0; i < 48; i++) {
    const h1 = Math.sin((i + variant * 19) * 37.2 + 1.3) * 43758.5453;
    const h2 = Math.sin((i + variant * 23) * 71.9 + 4.1) * 28461.1234;
    const r1 = h1 - Math.floor(h1);
    const r2 = h2 - Math.floor(h2);
    const cx = r1 * w;
    const cy = r2 * h;
    const rx = 24 + r1 * 88;
    const ry = 8 + r2 * 26;
    ctx.fillStyle = i % 2 === 0 ? accent : 'rgba(10, 14, 24, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, (r2 - 0.5) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp shadowed impact craters with bright ejecta rims
  for (let i = 0; i < 36; i++) {
    const h1 = Math.sin((i + variant * 31) * 19.8 + 0.6) * 43758.5453;
    const h2 = Math.sin((i + variant * 43) * 53.4 + 2.7) * 21983.1234;
    const h3 = Math.sin((i + variant * 59) * 89.1 + 5.3) * 17431.7777;
    const r1 = h1 - Math.floor(h1);
    const r2 = h2 - Math.floor(h2);
    const r3 = h3 - Math.floor(h3);
    const cx = r1 * w;
    const cy = 18 + r2 * (h - 36);
    const rad = 4 + r3 * 22;

    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(8, 10, 18, 0.42)';
    ctx.beginPath();
    ctx.arc(cx + rad * 0.14, cy + rad * 0.14, rad * 0.84, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tectonic icy/volcanic fissure lines on variants 1 & 2
  if (variant % 4 === 1 || variant % 4 === 2) {
    ctx.strokeStyle = variant % 4 === 2 ? 'rgba(255, 138, 64, 0.62)' : 'rgba(190, 238, 255, 0.52)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 14; i++) {
      const y0 = ((i * 23 + variant * 17) % (h - 30)) + 15;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      for (let x = 32; x <= w; x += 32) {
        ctx.lineTo(x, y0 + Math.sin(x * 0.045 + i * 2.1) * 18);
      }
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

// =============================================================================
// TRUE 3D SCULPTED LOFTED AEROSPACE GEOMETRY BUILDERS (ZERO NEGATIVE SCALES!)
// =============================================================================

/**
 * Helper: builds a smooth multi-station lofted closed hull with guaranteed outward normals.
 * Stations run from nose (-Z) to tail (+Z).
 */
function createLoftedFuselageGeometry(): THREE.BufferGeometry {
  // [z, halfWidth, topY, botY, chineY, crownExp, bellyExp]
  const stations: Array<[number, number, number, number, number, number, number]> = [
    [-3.82, 0.008, 0.006, -0.006,  0.00, 1.0, 1.0], // Pitot / needle tip
    [-3.38, 0.11,  0.065, -0.048, -0.01, 0.9, 0.7], // Sharp dark radome nose
    [-2.75, 0.28,  0.145, -0.095, -0.02, 0.85, 0.65], // Forward avionics bay
    [-2.00, 0.50,  0.235, -0.145, -0.03, 0.82, 0.60], // Forward chine shoulder
    [-1.25, 0.72,  0.290, -0.185, -0.03, 0.78, 0.55], // Cockpit sill & strake blend
    [-0.45, 0.92,  0.345, -0.215, -0.02, 0.76, 0.52], // Mid-fuselage lifting body
    [ 0.35, 1.06,  0.375, -0.225, -0.01, 0.78, 0.52], // Main wing-root fairing
    [ 1.15, 1.08,  0.355, -0.210,  0.00, 0.82, 0.56], // Twin reactor spine
    [ 1.85, 0.96,  0.295, -0.175,  0.01, 0.88, 0.62], // Aft engine fairing
    [ 2.28, 0.82,  0.210, -0.135,  0.01, 0.92, 0.68], // Aft bulkhead lip
    [ 2.34, 0.04,  0.030, -0.025,  0.00, 1.0, 1.0],   // Closed aft cap
  ];

  const RING_SEGS = 24;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s < stations.length; s++) {
    const [z, hw, topY, botY, chineY, crownExp, bellyExp] = stations[s];
    const vCoord = s / (stations.length - 1);

    for (let r = 0; r <= RING_SEGS; r++) {
      const u = r / RING_SEGS;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Sharpened lateral stealth chine profile
      const x = Math.sign(cosT) * Math.pow(Math.abs(cosT), 0.92) * hw;
      let y: number;
      if (sinT >= 0) {
        y = chineY + (topY - chineY) * Math.pow(sinT, crownExp);
      } else {
        y = chineY + (botY - chineY) * Math.pow(-sinT, bellyExp);
      }

      positions.push(x, y, z);
      uvs.push(u * 2.0, vCoord * 2.0);
    }
  }

  const stride = RING_SEGS + 1;
  for (let s = 0; s < stations.length - 1; s++) {
    for (let r = 0; r < RING_SEGS; r++) {
      const a = s * stride + r;
      const b = (s + 1) * stride + r;
      const c = (s + 1) * stride + (r + 1);
      const d = s * stride + (r + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a TRUE 3D cambered NACA-style airfoil swept cranked-arrow delta wing
 * for either side (-1 = port, +1 = starboard) with POSITIVE winding & crisp normals!
 */
function createLoftedAirfoilWingGeometry(side: -1 | 1): THREE.BufferGeometry {
  // Spanwise airfoil stations: [absX, leadZ, trailZ, thickness, yCenter]
  const ribs: Array<[number, number, number, number, number]> = [
    [0.68, -1.05, 1.88, 0.165, -0.015], // Blended wing root tucked inside fuselage chine
    [1.38, -0.18, 1.76, 0.125, -0.020], // Inner crank shoulder
    [2.25,  0.56, 1.70, 0.088, -0.032], // Mid-span sleek sweep
    [3.15,  1.16, 1.84, 0.056, -0.052], // Outer wing taper
    [3.82,  1.52, 2.04, 0.034, -0.075], // Razor-sharp swept wingtip
    [3.88,  1.60, 2.02, 0.008, -0.078], // Clean sealed wingtip cap
  ];

  // 12-point closed cambered airfoil cross-section in (chordFrac 0..1, heightFrac)
  const profile: Array<[number, number]> = [
    [0.00,  0.00],  // Leading edge
    [0.08,  0.42],  // Upper leading camber
    [0.24,  0.60],  // Upper max camber
    [0.48,  0.52],  // Upper mid chord
    [0.74,  0.30],  // Upper trailing slope
    [1.00,  0.02],  // Trailing edge top
    [1.00, -0.02],  // Trailing edge bottom
    [0.74, -0.18],  // Lower trailing slope
    [0.48, -0.34],  // Lower mid chord
    [0.24, -0.38],  // Lower max belly
    [0.08, -0.26],  // Lower leading belly
    [0.00,  0.00],  // Close loop
  ];

  const P_LEN = profile.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s < ribs.length; s++) {
    const [absX, leadZ, trailZ, thick, yCenter] = ribs[s];
    const x = side * absX;
    const chord = trailZ - leadZ;
    const uSpan = s / (ribs.length - 1);

    for (let p = 0; p < P_LEN; p++) {
      const [cFrac, hFrac] = profile[p];
      const z = leadZ + chord * cFrac;
      const y = yCenter + thick * hFrac;
      positions.push(x, y, z);
      uvs.push(uSpan * 1.4, cFrac * 1.6);
    }
  }

  for (let s = 0; s < ribs.length - 1; s++) {
    for (let p = 0; p < P_LEN - 1; p++) {
      const a = s * P_LEN + p;
      const b = (s + 1) * P_LEN + p;
      const c = (s + 1) * P_LEN + (p + 1);
      const d = s * P_LEN + (p + 1);
      if (side > 0) {
        // (d - a) x (b - a) = (+Z) x (+X) = +Y (outward on upper surface!)
        indices.push(a, d, b);
        indices.push(b, d, c);
      } else {
        // (b - a) x (d - a) = (-X) x (+Z) = +Y (outward on upper surface!)
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a TRUE 3D lofted swept airfoil surface (for Canards, V-Tails, or Wingtip Winglets)
 * directly in exact ship world coordinates — ZERO broken Euler rotations, ZERO inverted normals!
 */
function createLoftedFinGeometry(
  ribs: Array<{
    x: number;
    y: number;
    leadZ: number;
    trailZ: number;
    thick: number;
    normalAxis: 'y' | 'x';
    normalTilt?: number; // radians tilt of thickness vector
  }>,
  flipWinding: boolean,
): THREE.BufferGeometry {
  const profile: Array<[number, number]> = [
    [0.00,  0.00],
    [0.14,  0.48],
    [0.42,  0.54],
    [0.76,  0.30],
    [1.00,  0.00],
    [0.76, -0.30],
    [0.42, -0.54],
    [0.14, -0.48],
    [0.00,  0.00],
  ];
  const P_LEN = profile.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s < ribs.length; s++) {
    const rib = ribs[s];
    const chord = rib.trailZ - rib.leadZ;
    const uSpan = s / (ribs.length - 1);
    const tilt = rib.normalTilt ?? 0;

    // Unit thickness direction perpendicular to chord (Z)
    const nx = rib.normalAxis === 'x' ? Math.cos(tilt) : Math.sin(tilt);
    const ny = rib.normalAxis === 'x' ? Math.sin(tilt) : Math.cos(tilt);

    for (let p = 0; p < P_LEN; p++) {
      const [cFrac, hFrac] = profile[p];
      const z = rib.leadZ + chord * cFrac;
      const offset = rib.thick * hFrac;
      positions.push(rib.x + nx * offset, rib.y + ny * offset, z);
      uvs.push(uSpan, cFrac);
    }
  }

  for (let s = 0; s < ribs.length - 1; s++) {
    for (let p = 0; p < P_LEN - 1; p++) {
      const a = s * P_LEN + p;
      const b = (s + 1) * P_LEN + p;
      const c = (s + 1) * P_LEN + (p + 1);
      const d = s * P_LEN + (p + 1);
      if (flipWinding) {
        indices.push(a, d, b);
        indices.push(b, d, c);
      } else {
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an organic, craggy, multi-faceted procedural asteroid rock geometry.
 */
export function createSculptedAsteroidGeometry(seed: number, detail = 2): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1.0, detail);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();

  const sx = 0.78 + ((Math.sin(seed * 17.3) * 0.5 + 0.5) * 0.62);
  const sy = 0.58 + ((Math.sin(seed * 29.1 + 1.2) * 0.5 + 0.5) * 0.48);
  const sz = 0.80 + ((Math.sin(seed * 43.7 + 2.4) * 0.5 + 0.5) * 0.58);

  const crater1 = new THREE.Vector3(Math.sin(seed * 3.1), Math.cos(seed * 4.7), Math.sin(seed * 6.3)).normalize();
  const crater2 = new THREE.Vector3(-Math.cos(seed * 5.2), Math.sin(seed * 2.9), -Math.cos(seed * 7.1)).normalize();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const dir = v.clone().normalize();

    const n1 = Math.sin(dir.x * 3.2 + seed * 1.7) * Math.cos(dir.y * 2.9 - seed * 2.3) * Math.sin(dir.z * 3.5 + seed);
    const n2 = Math.sin(dir.x * 7.1 - dir.z * 5.8 + seed * 4.1) * Math.cos(dir.y * 6.4 + seed * 3.2);
    const ridge = 1.0 - Math.abs(Math.sin(dir.x * 4.5 + dir.y * 3.8 + seed * 2.7));

    const d1 = Math.max(0, dir.dot(crater1) - 0.60);
    const d2 = Math.max(0, dir.dot(crater2) - 0.66);
    const craterCarve = (d1 * d1 * 1.55) + (d2 * d2 * 1.30);

    const rad = Math.max(0.42, 0.86 + n1 * 0.24 + n2 * 0.12 + ridge * 0.14 - craterCarve);
    pos.setXYZ(i, dir.x * rad * sx, dir.y * rad * sy, dir.z * rad * sz);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the hero NEODITRONIX Orbital Interceptor ("ASTRA-0") as a precision-engineered,
 * zero-clipping, zero-inverted-normal aerospace starfighter:
 *  - Multi-station lofted lifting-body stealth fuselage
 *  - True 3D cambered NACA airfoil cranked-arrow delta wings (port & starboard properly wound)
 *  - Flush dark-titanium leading-edge thermal guards + properly swept aft wingtip stabilizers
 *  - Flush forward stealth canards + recessed lateral caret intake cowls
 *  - Glossy clearcoat teardrop canopy with visible pilot seat & glowing cyan HUD visor arch
 *  - Properly aft-swept outward-canted twin V-tail stabilizers (zero cockpit clipping!)
 *  - Twin contoured afterburner nacelles with 12 articulated exhaust petals + nozzle-pivoted GLSL Mach-diamond plumes
 *  - Parabolic GLSL atmospheric re-entry plasma bow-shock
 * Local forward = -Z, local aft = +Z.
 */
export function createSculptedStarshipRig(): SculptedStarshipRig {
  const group = new THREE.Group();
  group.name = 'Astra0Interceptor';
  group.rotation.order = 'YXZ';

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const tGeo = <T extends THREE.BufferGeometry>(g: T): T => { geos.push(g); return g; };
  const tMat = <T extends THREE.Material>(m: T): T => { mats.push(m); return m; };
  const tTex = <T extends THREE.Texture>(t: T): T => { texs.push(t); return t; };

  const skinTex = createAerospaceSkinTextures();
  tTex(skinTex.albedo);
  tTex(skinTex.roughness);
  tTex(skinTex.bump);

  // Carefully balanced PBR material hierarchy (distinct roughness/metalness contrast across every part!)
  const matCeramicHull = tMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf4f8ff,
      map: skinTex.albedo,
      roughnessMap: skinTex.roughness,
      bumpMap: skinTex.bump,
      bumpScale: 0.018,
      metalness: 0.44,
      roughness: 0.28,
      clearcoat: 0.55,
      clearcoatRoughness: 0.18,
      fog: false,
    }),
  );
  const matTitaniumSlate = tMat(
    new THREE.MeshStandardMaterial({
      color: 0x354868,
      metalness: 0.82,
      roughness: 0.32,
      fog: false,
    }),
  );
  const matGunmetalNozzle = tMat(
    new THREE.MeshStandardMaterial({
      color: 0x222938,
      metalness: 0.92,
      roughness: 0.24,
      fog: false,
    }),
  );
  const matCarbonThermal = tMat(
    new THREE.MeshStandardMaterial({
      color: 0x151c2a,
      metalness: 0.26,
      roughness: 0.78,
      fog: false,
    }),
  );
  const matCanopyGlass = tMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x091d38,
      emissive: 0x104c84,
      emissiveIntensity: 0.35,
      metalness: 0.18,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.84,
      fog: false,
    }),
  );
  const matCockpitDark = tMat(
    new THREE.MeshStandardMaterial({
      color: 0x0c111c,
      metalness: 0.35,
      roughness: 0.72,
      fog: false,
    }),
  );
  const matCyanGlow = tMat(new THREE.MeshBasicMaterial({ color: 0x6ae4ff, fog: false }));
  const matHotCore = tMat(new THREE.MeshBasicMaterial({ color: 0xe6fbff, fog: false }));
  const matPortBeacon = tMat(new THREE.MeshBasicMaterial({ color: 0xff4b72, fog: false }));
  const matStbdBeacon = tMat(new THREE.MeshBasicMaterial({ color: 0x48f4d4, fog: false }));
  const matEngineRingPort = tMat(new THREE.MeshBasicMaterial({ color: 0xc8f6ff, fog: false }));
  const matEngineRingStbd = tMat(new THREE.MeshBasicMaterial({ color: 0xc8f6ff, fog: false }));

  // 1. Primary Sculpted Lofted Lifting-Body Fuselage
  const fuselageMesh = new THREE.Mesh(tGeo(createLoftedFuselageGeometry()), matCeramicHull);
  group.add(fuselageMesh);

  // 2. Precision Carbon-Titanium Radome Tip & Sensor Pitot Needle (flush with fuselage nose z = -3.82)
  const pitotGeo = tGeo(new THREE.ConeGeometry(0.032, 0.42, 12));
  pitotGeo.rotateX(-Math.PI / 2); // Tip points forward along -Z!
  const pitotMesh = new THREE.Mesh(pitotGeo, matGunmetalNozzle);
  pitotMesh.position.set(0, 0.002, -3.98);
  group.add(pitotMesh);

  // 3. Recessed Thermal Belly Shield Plate (flush beneath fuselage, zero gaps!)
  const bellyRibs = [
    { x: -0.68, y: -0.175, leadZ: 0.25, trailZ: 2.02, thick: 0.055, normalAxis: 'y' as const },
    { x: -0.36, y: -0.195, leadZ: -1.45, trailZ: 2.12, thick: 0.065, normalAxis: 'y' as const },
    { x:  0.00, y: -0.205, leadZ: -2.45, trailZ: 2.16, thick: 0.070, normalAxis: 'y' as const },
    { x:  0.36, y: -0.195, leadZ: -1.45, trailZ: 2.12, thick: 0.065, normalAxis: 'y' as const },
    { x:  0.68, y: -0.175, leadZ: 0.25, trailZ: 2.02, thick: 0.055, normalAxis: 'y' as const },
  ];
  const bellyMesh = new THREE.Mesh(tGeo(createLoftedFinGeometry(bellyRibs, true)), matCarbonThermal);
  group.add(bellyMesh);

  // 4. True 3D Cambered NACA Airfoil Swept Cranked-Arrow Delta Wings (Port & Starboard — POSITIVE scale!)
  const wingPortMesh = new THREE.Mesh(tGeo(createLoftedAirfoilWingGeometry(-1)), matCeramicHull);
  const wingStbdMesh = new THREE.Mesh(tGeo(createLoftedAirfoilWingGeometry(1)), matCeramicHull);
  group.add(wingPortMesh, wingStbdMesh);

  // 5. Flush Dark-Titanium Wing Leading-Edge Armor Strakes, Canted Wingtip Stabilizers & Forward Canards
  const beaconGeo = tGeo(new THREE.CapsuleGeometry(0.024, 0.24, 6, 10));
  beaconGeo.rotateX(Math.PI / 2);

  for (const side of [-1, 1] as const) {
    // Swept forward stealth canard (positive winding, flush into forward chine z = -2.25..-1.25)
    const canardRibs = [
      { x: side * 0.42, y: -0.015, leadZ: -2.22, trailZ: -1.32, thick: 0.055, normalAxis: 'y' as const },
      { x: side * 0.92, y: -0.025, leadZ: -1.78, trailZ: -1.24, thick: 0.036, normalAxis: 'y' as const },
      { x: side * 1.38, y: -0.040, leadZ: -1.46, trailZ: -1.18, thick: 0.014, normalAxis: 'y' as const },
    ];
    const canardMesh = new THREE.Mesh(
      tGeo(createLoftedFinGeometry(canardRibs, side > 0)),
      matTitaniumSlate,
    );
    group.add(canardMesh);

    // Flush canted wingtip stabilizer fin seated DIRECTLY on wingtip chord (x = ±3.82, z = 1.52..2.04)!
    // Sweeps strictly BACKWARD (leadZ: 1.52 -> 1.84, trailZ: 2.04 -> 2.34) and cants outward/upward!
    const tipFinRibs = [
      { x: side * 3.80, y: -0.075, leadZ: 1.52, trailZ: 2.04, thick: 0.044, normalAxis: 'x' as const, normalTilt: side * -0.35 },
      { x: side * 3.94, y:  0.14,  leadZ: 1.72, trailZ: 2.22, thick: 0.030, normalAxis: 'x' as const, normalTilt: side * -0.35 },
      { x: side * 4.08, y:  0.38,  leadZ: 1.94, trailZ: 2.36, thick: 0.014, normalAxis: 'x' as const, normalTilt: side * -0.35 },
    ];
    const tipFinMesh = new THREE.Mesh(
      tGeo(createLoftedFinGeometry(tipFinRibs, false)),
      matTitaniumSlate,
    );
    group.add(tipFinMesh);

    // Flush wingtip navigation strobe integrated directly on the outer tip root
    const beacon = new THREE.Mesh(beaconGeo, side < 0 ? matPortBeacon : matStbdBeacon);
    beacon.position.set(side * 3.84, -0.06, 1.78);
    group.add(beacon);

    // Lateral stealth caret plasma intake cowl hugging the forward-mid fuselage flank
    const intakeRibs = [
      { x: side * 0.72, y: -0.06, leadZ: -0.95, trailZ: 0.85, thick: 0.24, normalAxis: 'y' as const },
      { x: side * 1.04, y: -0.08, leadZ: -0.78, trailZ: 0.72, thick: 0.19, normalAxis: 'y' as const },
      { x: side * 1.12, y: -0.09, leadZ: -0.62, trailZ: 0.56, thick: 0.08, normalAxis: 'y' as const },
    ];
    const intakeMesh = new THREE.Mesh(
      tGeo(createLoftedFinGeometry(intakeRibs, side > 0)),
      matTitaniumSlate,
    );
    group.add(intakeMesh);

    // Glowing recessed intake plasma vent strip inside the caret lip
    const intakeGlowGeo = tGeo(new THREE.BoxGeometry(0.24, 0.055, 0.05));
    const intakeGlow = new THREE.Mesh(intakeGlowGeo, matCyanGlow);
    intakeGlow.position.set(side * 0.90, -0.075, -0.82);
    intakeGlow.rotation.y = side * -0.32;
    group.add(intakeGlow);

    // 6. PROPERLY AFT-SWEPT OUTWARD-CANTED TWIN V-TAIL STABILIZERS!
    // Rooted flush on the aft engine shoulders (z = 0.72..2.18) and sweeping CLEANLY BACKWARD to z = 2.66!
    const vTailRibs = [
      { x: side * 0.66, y: 0.22, leadZ: 0.72, trailZ: 2.16, thick: 0.068, normalAxis: 'x' as const, normalTilt: side * -0.44 },
      { x: side * 0.92, y: 0.64, leadZ: 1.38, trailZ: 2.40, thick: 0.048, normalAxis: 'x' as const, normalTilt: side * -0.44 },
      { x: side * 1.24, y: 1.10, leadZ: 1.98, trailZ: 2.64, thick: 0.022, normalAxis: 'x' as const, normalTilt: side * -0.44 },
    ];
    const vTailMesh = new THREE.Mesh(
      tGeo(createLoftedFinGeometry(vTailRibs, false)),
      matTitaniumSlate,
    );
    group.add(vTailMesh);

    // Subtle cyan aerodynamic trim light on each V-tail tip
    const tailTipLight = new THREE.Mesh(tGeo(new THREE.SphereGeometry(0.032, 10, 8)), matCyanGlow);
    tailTipLight.position.set(side * 1.24, 1.10, 2.34);
    group.add(tailTipLight);
  }

  // 7. Recessed Cockpit Bay + Interior Pilot Headrest & Holo HUD + Glossy Teardrop Canopy
  const cockpitTubGeo = tGeo(new THREE.BoxGeometry(0.36, 0.12, 1.24));
  const cockpitTub = new THREE.Mesh(cockpitTubGeo, matCockpitDark);
  cockpitTub.position.set(0, 0.24, -1.02);
  group.add(cockpitTub);

  const pilotSeatGeo = tGeo(new THREE.BoxGeometry(0.22, 0.22, 0.28));
  const pilotSeat = new THREE.Mesh(pilotSeatGeo, matGunmetalNozzle);
  pilotSeat.position.set(0, 0.34, -0.78);
  pilotSeat.rotation.x = -0.22;
  group.add(pilotSeat);

  const hudArchGeo = tGeo(new THREE.TorusGeometry(0.16, 0.014, 6, 16, Math.PI));
  const hudArch = new THREE.Mesh(hudArchGeo, matCyanGlow);
  hudArch.position.set(0, 0.31, -1.46);
  group.add(hudArch);

  // Sculpted streamlined canopy shell (elongated multi-station dome flush with dorsal deck)
  const canopyGeo = tGeo(new THREE.SphereGeometry(0.38, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.54));
  const canopyMesh = new THREE.Mesh(canopyGeo, matCanopyGlass);
  canopyMesh.scale.set(0.84, 0.72, 2.68);
  canopyMesh.position.set(0, 0.23, -1.02);
  group.add(canopyMesh);

  // Structural canopy titanium frame bow & aft spine fairing seamlessly into reactor ridge
  const canopyBowGeo = tGeo(new THREE.TorusGeometry(0.32, 0.028, 10, 24, Math.PI));
  const canopyBow = new THREE.Mesh(canopyBowGeo, matTitaniumSlate);
  canopyBow.scale.set(0.96, 0.78, 1.0);
  canopyBow.position.set(0, 0.25, -0.58);
  group.add(canopyBow);

  // 7B. SCULPTED MATTE-CARBON & MACHINED-TITANIUM COCKPIT INTERIOR (Cockpit POV Only — Zero Floating Parts!)
  const cockpitInteriorGroup = new THREE.Group();
  cockpitInteriorGroup.name = 'Astra0CockpitInterior';
  cockpitInteriorGroup.visible = false;
  group.add(cockpitInteriorGroup);

  // Authentic aerospace anti-glare matte carbon-charcoal (high roughness so glare never washes out the dash!)
  const matAntiGlareCarbon = tMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b0f17,
      metalness: 0.22,
      roughness: 0.88,
      flatShading: true,
      fog: false,
    }),
  );
  // Machined dark gunmetal-titanium for beveled canopy frame & HUD optical bezel
  const matMachinedFrame = tMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a2232,
      metalness: 0.72,
      roughness: 0.44,
      flatShading: true,
      fog: false,
    }),
  );
  // Subtle anodized titanium trim accent
  const matBezelTrim = tMat(
    new THREE.MeshStandardMaterial({
      color: 0x2c3b52,
      metalness: 0.80,
      roughness: 0.34,
      fog: false,
    }),
  );
  // Recessed dark sapphire optical projector lens seated in glareshield center
  const matHudLens = tMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0a1c2e,
      emissive: 0x245a78,
      emissiveIntensity: 0.42,
      metalness: 0.25,
      roughness: 0.08,
      clearcoat: 1.0,
      fog: false,
    }),
  );
  const matSubtleTick = tMat(
    new THREE.MeshBasicMaterial({
      color: 0x7eb8d6,
      transparent: true,
      opacity: 0.42,
      fog: false,
    }),
  );

  // 1. Wide Sculpted Matte-Carbon Stealth Glareshield Hood & Cockpit Coaming (spans full width so zero hull leaks!)
  // Sculpted trapezoidal stealth dashboard shroud spanning x = -0.58..+0.58, z = -1.58..-1.16
  const hoodShape = new THREE.Shape();
  hoodShape.moveTo(-0.56, -0.06);
  hoodShape.lineTo(-0.42, 0.055);
  hoodShape.lineTo(-0.18, 0.072);
  hoodShape.lineTo(0.18, 0.072);
  hoodShape.lineTo(0.42, 0.055);
  hoodShape.lineTo(0.56, -0.06);
  hoodShape.lineTo(0.56, -0.14);
  hoodShape.lineTo(-0.56, -0.14);
  hoodShape.closePath();

  const hoodExtrudeGeo = tGeo(
    new THREE.ExtrudeGeometry(hoodShape, {
      depth: 0.46,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.012,
      bevelSegments: 2,
    }),
  );
  const glareshieldHood = new THREE.Mesh(hoodExtrudeGeo, matAntiGlareCarbon);
  glareshieldHood.position.set(0, 0.245, -1.56);
  cockpitInteriorGroup.add(glareshieldHood);

  // Machined beveled titanium edge lip hugging the pilot-facing rim of the glareshield
  const lipShape = new THREE.Shape();
  lipShape.moveTo(-0.44, 0.048);
  lipShape.lineTo(-0.18, 0.074);
  lipShape.lineTo(0.18, 0.074);
  lipShape.lineTo(0.44, 0.048);
  lipShape.lineTo(0.42, 0.036);
  lipShape.lineTo(0.17, 0.060);
  lipShape.lineTo(-0.17, 0.060);
  lipShape.lineTo(-0.42, 0.036);
  lipShape.closePath();
  const lipGeo = tGeo(new THREE.ExtrudeGeometry(lipShape, { depth: 0.032, bevelEnabled: false }));
  const glareshieldLip = new THREE.Mesh(lipGeo, matMachinedFrame);
  glareshieldLip.position.set(0, 0.248, -1.115);
  cockpitInteriorGroup.add(glareshieldLip);

  // 2. Recessed Center Optical HUD Projector Housing & Lens (replaces blocky sticks!)
  const hudBaseGeo = tGeo(new THREE.BoxGeometry(0.24, 0.028, 0.14));
  const hudBase = new THREE.Mesh(hudBaseGeo, matMachinedFrame);
  hudBase.position.set(0, 0.324, -1.36);
  cockpitInteriorGroup.add(hudBase);

  const hudLensGeo = tGeo(new THREE.CylinderGeometry(0.052, 0.058, 0.012, 16));
  const hudLens = new THREE.Mesh(hudLensGeo, matHudLens);
  hudLens.position.set(0, 0.336, -1.36);
  cockpitInteriorGroup.add(hudLens);

  // Ultra-slim angled titanium micro-brackets cradling the bottom corners of the combiner glass
  const bracketGeo = tGeo(new THREE.BoxGeometry(0.008, 0.052, 0.016));
  for (const side of [-1, 1] as const) {
    const bracket = new THREE.Mesh(bracketGeo, matBezelTrim);
    bracket.position.set(side * 0.132, 0.348, -1.39);
    bracket.rotation.set(0.24, 0, side * -0.18);
    cockpitInteriorGroup.add(bracket);
  }

  // Subtle recessed peripheral instrument shoulders (left/right angled avionics trims — zero neon glare!)
  const shoulderBezelGeo = tGeo(new THREE.BoxGeometry(0.16, 0.042, 0.022));
  const shoulderTickGeo = tGeo(new THREE.BoxGeometry(0.048, 0.004, 0.004));
  for (const side of [-1, 1] as const) {
    const bezel = new THREE.Mesh(shoulderBezelGeo, matMachinedFrame);
    bezel.position.set(side * 0.27, 0.278, -1.10);
    bezel.rotation.set(-0.22, side * -0.18, side * -0.08);
    cockpitInteriorGroup.add(bezel);

    const tickA = new THREE.Mesh(shoulderTickGeo, matSubtleTick);
    tickA.position.set(side * 0.265, 0.285, -1.086);
    tickA.rotation.set(-0.22, side * -0.18, side * -0.08);
    cockpitInteriorGroup.add(tickA);

    const tickB = new THREE.Mesh(shoulderTickGeo, matSubtleTick);
    tickB.position.set(side * 0.265, 0.272, -1.088);
    tickB.scale.set(0.65, 1, 1);
    tickB.rotation.set(-0.22, side * -0.18, side * -0.08);
    cockpitInteriorGroup.add(tickB);
  }

  // 3. Anchored Faceted Stealth-Titanium Canopy Arch & Continuous Side Sill Rails (ZERO Floating Ends!)
  // Wide peripheral elliptical arch extending cleanly DOWN into the cockpit sills (`arc = 1.18 * PI`)!
  const interiorBowGeo = tGeo(new THREE.TorusGeometry(0.505, 0.0155, 6, 28, Math.PI * 1.18));
  const interiorBow = new THREE.Mesh(interiorBowGeo, matMachinedFrame);
  interiorBow.scale.set(1.16, 0.88, 1.0);
  interiorBow.rotation.z = -Math.PI * 0.09;
  interiorBow.position.set(0, 0.345, -1.42);
  cockpitInteriorGroup.add(interiorBow);

  // Twin sculpted overhead side-canopy rails running cleanly from the arch shoulders back past the pilot's head!
  const railGeo = tGeo(new THREE.CylinderGeometry(0.012, 0.015, 0.78, 6));
  const sillGeo = tGeo(new THREE.BoxGeometry(0.11, 0.085, 0.92));
  const gussetGeo = tGeo(new THREE.BoxGeometry(0.055, 0.048, 0.075));
  for (const side of [-1, 1] as const) {
    // Anchored lateral sill deck sealing left/right lower corners completely
    const sill = new THREE.Mesh(sillGeo, matAntiGlareCarbon);
    sill.position.set(side * 0.54, 0.225, -1.16);
    sill.rotation.y = side * -0.10;
    cockpitInteriorGroup.add(sill);

    // Structural titanium gusset collar where the canopy arch meets the side sill (clean mechanical joint!)
    const gusset = new THREE.Mesh(gussetGeo, matMachinedFrame);
    gusset.position.set(side * 0.56, 0.285, -1.42);
    gusset.rotation.z = side * 0.24;
    cockpitInteriorGroup.add(gusset);

    // Upper angled canopy rail anchored directly onto the arch shoulder (x=±0.52, y=0.55, z=-1.42) sweeping aft
    const rail = new THREE.Mesh(railGeo, matMachinedFrame);
    rail.position.set(side * 0.54, 0.61, -1.08);
    rail.rotation.set(1.42, side * 0.08, side * 0.14);
    cockpitInteriorGroup.add(rail);
  }

  // Subtle dorsal canopy center rib anchoring top apex of bow arch overhead
  const topSpineRibGeo = tGeo(new THREE.BoxGeometry(0.024, 0.018, 0.68));
  const topSpineRib = new THREE.Mesh(topSpineRibGeo, matMachinedFrame);
  topSpineRib.position.set(0, 0.79, -1.08);
  cockpitInteriorGroup.add(topSpineRib);

  // 4. Precision Optical Collimator Combiner Glass Pane (MIL-STD clean boresight & pitch ladder)
  const cockpitHudUniforms = {
    uTime: { value: 0 },
    uPitch: { value: 0 },
    uRoll: { value: 0 },
    uSpeed: { value: 110 },
    uDamage: { value: 0 },
    uReentry: { value: 0 },
  };
  const combinerGeo = tGeo(new THREE.PlaneGeometry(0.31, 0.23));
  const combinerMat = tMat(
    new THREE.ShaderMaterial({
      uniforms: cockpitHudUniforms,
      vertexShader: COCKPIT_COLLIMATOR_VERT,
      fragmentShader: COCKPIT_COLLIMATOR_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );
  const combinerPane = new THREE.Mesh(combinerGeo, combinerMat);
  combinerPane.position.set(0, 0.452, -1.39);
  combinerPane.rotation.x = 0.20;
  combinerPane.renderOrder = 12;
  cockpitInteriorGroup.add(combinerPane);

  // Curved Inner Laminated Canopy Glass Rim Reflection (zero center haze, delicate Fresnel edge sheen!)
  const cockpitGlassUniforms = {
    uTime: { value: 0 },
    uEmber: { value: 0.35 },
    uReentry: { value: 0 },
    uIntensity: { value: 0.45 },
  };
  const innerGlassGeo = tGeo(new THREE.SphereGeometry(0.62, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56));
  const innerGlassMat = tMat(
    new THREE.ShaderMaterial({
      uniforms: cockpitGlassUniforms,
      vertexShader: COCKPIT_CANOPY_INTERIOR_VERT,
      fragmentShader: COCKPIT_CANOPY_INTERIOR_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.BackSide,
      fog: false,
    }),
  );
  const innerGlassMesh = new THREE.Mesh(innerGlassGeo, innerGlassMat);
  innerGlassMesh.scale.set(0.98, 0.82, 1.92);
  innerGlassMesh.position.set(0, 0.28, -1.04);
  innerGlassMesh.renderOrder = 11;
  cockpitInteriorGroup.add(innerGlassMesh);

  // Sculpted tapered dorsal avionics spine running cleanly from behind canopy to aft tail deck
  const spineRibs = [
    { x: -0.24, y: 0.33, leadZ: -0.45, trailZ: 2.02, thick: 0.09, normalAxis: 'y' as const },
    { x:  0.00, y: 0.41, leadZ: -0.58, trailZ: 2.15, thick: 0.14, normalAxis: 'y' as const },
    { x:  0.24, y: 0.33, leadZ: -0.45, trailZ: 2.02, thick: 0.09, normalAxis: 'y' as const },
  ];
  const dorsalSpineMesh = new THREE.Mesh(tGeo(createLoftedFinGeometry(spineRibs, true)), matTitaniumSlate);
  group.add(dorsalSpineMesh);

  // Crisp glowing cyan dorsal reactor strip
  const dorsalGlowGeo = tGeo(new THREE.BoxGeometry(0.036, 0.022, 1.68));
  const dorsalGlow = new THREE.Mesh(dorsalGlowGeo, matCyanGlow);
  dorsalGlow.position.set(0, 0.475, 0.84);
  group.add(dorsalGlow);

  // Emergency crimson dorsal damage strobe (flashes violently once hull takes supernova shock damage!)
  const strobeMat = tMat(new THREE.MeshBasicMaterial({ color: 0xff2644, fog: false }));
  const emergencyStrobe = new THREE.Mesh(tGeo(new THREE.SphereGeometry(0.078, 12, 10)), strobeMat);
  emergencyStrobe.position.set(0, 0.51, -0.05);
  emergencyStrobe.visible = false;
  group.add(emergencyStrobe);

  // 8. Twin Contoured Plasma Afterburner Nacelles, 12 Articulated Exhaust Petals & Nozzle-Pivoted Plumes!
  const nacellePts = [
    new THREE.Vector2(0.16, 0.00),
    new THREE.Vector2(0.32, 0.22),
    new THREE.Vector2(0.35, 1.25),
    new THREE.Vector2(0.30, 1.72),
    new THREE.Vector2(0.24, 1.98),
  ];
  const nacelleGeo = tGeo(new THREE.LatheGeometry(nacellePts, 24));
  const engineRingGeo = tGeo(new THREE.TorusGeometry(0.21, 0.032, 10, 24));
  const turbineCoreGeo = tGeo(new THREE.CircleGeometry(0.19, 20));
  const petalGeo = tGeo(new THREE.BoxGeometry(0.085, 0.024, 0.30));

  // CRITICAL: Pivot ion plumes strictly at z = 0 (nozzle exit) extending aft along +Z!
  // CylinderGeometry height = 5.4 along Y -> rotateX(-PI/2) puts top (r=0.22, vUv.y=1) at -Y -> +Z?
  // Let's verify: rotateX(-PI/2) maps (0, +y, 0) -> (0, 0, +y), and (0, -y, 0) -> (0, 0, -y).
  // Wait: CylinderGeometry(rTop, rBot, h) has rTop (vUv.y = 1) at y = +h/2 and rBot (vUv.y = 0) at y = -h/2!
  // If we rotateX(+PI/2): (0, +h/2, 0) -> (0, 0, +h/2) and (0, -h/2, 0) -> (0, 0, -h/2).
  // We want rTop (nozzle, vUv.y = 1) at z = 0, and rBot (tail tip, vUv.y = 0) at z = +5.4!
  // With rotateX(-PI/2): (0, +y, 0) -> (0, 0, -y) and (0, -y, 0) -> (0, 0, +y)!
  // Let's check exact matrix for Rx(-PI/2): y' = y*0 - z*(-1) = +z, z' = y*(-1) + z*0 = -y!
  // YES! So after rotateX(-PI/2), y = +h/2 (rTop, vUv.y = 1) is at z = -h/2, and y = -h/2 (rBot, vUv.y = 0) is at z = +h/2!
  // Then translate(0, 0, +h/2) places rTop (nozzle, vUv.y = 1) EXACTLY at z = 0, and rBot (tip, vUv.y = 0) at z = +h!
  const outerPlumeGeo = tGeo(new THREE.CylinderGeometry(0.21, 0.012, 5.4, 20, 1, true));
  outerPlumeGeo.rotateX(-Math.PI / 2);
  outerPlumeGeo.translate(0, 0, 2.7); // Nozzle at z = 0, aft tip at z = +5.4!

  const innerCorePlumeGeo = tGeo(new THREE.CylinderGeometry(0.11, 0.008, 2.6, 14, 1, true));
  innerCorePlumeGeo.rotateX(-Math.PI / 2);
  innerCorePlumeGeo.translate(0, 0, 1.3); // Nozzle at z = 0, inner shock tip at z = +2.6!

  const portPlumeUniforms = { uTime: { value: 0 }, uGlow: { value: 1.0 } };
  const stbdPlumeUniforms = { uTime: { value: 0 }, uGlow: { value: 1.0 } };
  const matIonPort = tMat(
    new THREE.ShaderMaterial({
      uniforms: portPlumeUniforms,
      vertexShader: ION_PLUME_VERT,
      fragmentShader: ION_PLUME_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );
  const matIonStbd = tMat(
    new THREE.ShaderMaterial({
      uniforms: stbdPlumeUniforms,
      vertexShader: ION_PLUME_VERT,
      fragmentShader: ION_PLUME_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );

  const trailGroups: THREE.Group[] = [];
  for (const side of [-1, 1] as const) {
    const nx = side * 0.56;
    const ny = 0.01;

    const nacelle = new THREE.Mesh(nacelleGeo, matTitaniumSlate);
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(nx, ny, 0.42);
    group.add(nacelle);

    // 10 articulated gunmetal vectoring nozzle petals around each afterburner exit
    for (let p = 0; p < 10; p++) {
      const ang = (p / 10) * Math.PI * 2;
      const petal = new THREE.Mesh(petalGeo, matGunmetalNozzle);
      petal.position.set(nx + Math.cos(ang) * 0.235, ny + Math.sin(ang) * 0.235, 2.40);
      petal.rotation.z = ang + Math.PI / 2;
      petal.rotation.x = -0.14;
      group.add(petal);
    }

    const exhaustRing = new THREE.Mesh(engineRingGeo, side < 0 ? matEngineRingPort : matEngineRingStbd);
    exhaustRing.position.set(nx, ny, 2.44);
    group.add(exhaustRing);

    const turbineCore = new THREE.Mesh(turbineCoreGeo, matHotCore);
    turbineCore.position.set(nx, ny, 2.40);
    group.add(turbineCore);

    // Nozzle-anchored plume group — scaling Z stretches purely aft from z = 2.44 with ZERO detachment or hull clip!
    const plumeGroup = new THREE.Group();
    plumeGroup.position.set(nx, ny, 2.44);
    const outerPlume = new THREE.Mesh(outerPlumeGeo, side < 0 ? matIonPort : matIonStbd);
    const innerPlume = new THREE.Mesh(innerCorePlumeGeo, side < 0 ? matIonPort : matIonStbd);
    plumeGroup.add(outerPlume, innerPlume);
    group.add(plumeGroup);
    trailGroups.push(plumeGroup);
  }

  // 9. Sculpted Parabolic GLSL Atmospheric Re-Entry Bow-Shock Plasma Shell
  const bowPts = [
    new THREE.Vector2(0.06, 0.0),
    new THREE.Vector2(0.68, 0.36),
    new THREE.Vector2(1.48, 1.24),
    new THREE.Vector2(2.45, 2.60),
    new THREE.Vector2(3.55, 4.35),
    new THREE.Vector2(4.40, 6.20),
  ];
  const reentryGeo = tGeo(new THREE.LatheGeometry(bowPts, 32));
  const reentryUniforms = { uTime: { value: 0 }, uReentry: { value: 0 } };
  const reentryMat = tMat(
    new THREE.ShaderMaterial({
      uniforms: reentryUniforms,
      vertexShader: REENTRY_PLASMA_VERT,
      fragmentShader: REENTRY_PLASMA_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );
  const reentryShield = new THREE.Mesh(reentryGeo, reentryMat);
  reentryShield.rotation.x = Math.PI / 2;
  reentryShield.position.set(0, -0.04, -4.18);
  reentryShield.scale.set(1.16, 1.0, 0.44);
  reentryShield.visible = false;
  group.add(reentryShield);

  // 10. Sleek Wingtip Aerodynamic Ion Contrail Ribbons (anchored at wingtips extending aft along +Z)
  const contrailUniforms = {
    uTime: { value: 0 },
    uIntensity: { value: 0.72 },
    uEmber: { value: 0.35 },
  };
  const contrailMat = tMat(
    new THREE.ShaderMaterial({
      uniforms: contrailUniforms,
      vertexShader: WINGTIP_CONTRAIL_VERT,
      fragmentShader: WINGTIP_CONTRAIL_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );
  // Build crossed ribbon planes (horizontal + vertical) so trails stay crisp from both top-down & broadside angles
  const contrailGeo = tGeo(new THREE.PlaneGeometry(0.16, 7.6, 1, 12));
  contrailGeo.rotateX(Math.PI / 2);
  contrailGeo.translate(0, 0, 3.8); // Pivoted strictly at wingtip z = 0, trailing aft to z = +7.6
  const wingtipTrails: THREE.Mesh[] = [];
  for (const side of [-1, 1] as const) {
    const ribbon = new THREE.Mesh(contrailGeo, contrailMat);
    ribbon.position.set(side * 3.84, -0.06, 1.92);
    const crossRibbon = new THREE.Mesh(contrailGeo, contrailMat);
    crossRibbon.rotation.z = Math.PI * 0.5;
    ribbon.add(crossRibbon);
    group.add(ribbon);
    wingtipTrails.push(ribbon);
  }

  return {
    group,
    portPlumeUniforms,
    stbdPlumeUniforms,
    thrusterTrails: [trailGroups[0], trailGroups[1]],
    wingtipTrails: [wingtipTrails[0], wingtipTrails[1]],
    contrailUniforms,
    matEngineRingPort,
    emergencyStrobe,
    reentryShield,
    reentryUniforms,
    canopyMesh,
    hudArch,
    cockpitInteriorGroup,
    cockpitHudUniforms,
    cockpitGlassUniforms,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const t of texs) t.dispose();
    },
  };
}
