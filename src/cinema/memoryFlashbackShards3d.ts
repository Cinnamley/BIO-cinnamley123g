import * as THREE from 'three';

export type FlashbackLayoutMode = 'theater' | 'orbital';

export interface FlashbackWindowState {
  /** Whether a memory flashback wave is currently visible */
  active: boolean;
  /** Smooth 0..1 opacity envelope (0 outside wave, smoothly fades in & back out) */
  opacity: number;
  /** Progress 0..1 within the current flashback wave (drives gentle drift & tumble) */
  waveProgress: number;
  /** Monotonic flashback wave index (selects which curated story CGs appear) */
  waveIndex: number;
}

export interface MemoryFlashbackShardsHandle {
  group: THREE.Group;
  update: (
    dt: number,
    params: {
      songTimeSec: number;
      timeSec: number;
      bass: number;
      active: boolean;
      accentHex?: number;
      anchorX?: number;
      anchorY?: number;
      anchorZ?: number;
      groundSkyMode?: boolean;
    },
  ) => FlashbackWindowState;
  dispose: () => void;
}

export const MEMORY_FLASHBACK_CG_URLS: readonly string[] = [
  './media/neo/cg-ep0-okaan-sky.webp',
  './media/neo/cg-snowwhite.webp',
  './media/neo/cg-op-pray.webp',
  './media/neo/cg-ep0-lilium.webp',
  './media/neo/cg-ep0-haryn.webp',
  './media/neo/cg-ep0-preend.webp',
  './media/neo/cg-okaan-remember.webp',
  './media/neo/cg-grave.webp',
  './media/neo/cg-piano-okaan.webp',
  './media/neo/cg-rei2.webp',
] as const;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / Math.max(0.0001, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Pure intermittent ("lâu lâu") & Chill-Gated 3D memory flashback scheduler:
 * - `theater` (Ep.Custom): Keeps the 3D scene clean ~50% of the time, fading in a gentle wave
 *   every ~14.8s for ~7.8s before dissolving away.
 * - `orbital` (Ep.Custom 2): STRICTLY CHILL-ONLY (zero spam during intense supernova action!).
 *   Blooms an abundant constellation of floating 3D memory frames & shattered crystal shards ONLY
 *   during the two calm ethereal breaks:
 *     1) Act III "The Stellar Sky" chill break (52.26s .. 74.0s)
 *     2) Act V "Ethereal Winter Coda" snowy sky outro (162.5s .. 192.5s)
 */
export function computeFlashbackWindowState(
  songTimeSec: number,
  mode: FlashbackLayoutMode,
): FlashbackWindowState {
  const t = Math.max(0, Number.isFinite(songTimeSec) ? songTimeSec : 0);

  if (mode === 'orbital') {
    const chillWindows: ReadonlyArray<{ start: number; end: number; waveIndex: number }> = [
      { start: 52.26, end: 74.0, waveIndex: 0 },
      { start: 162.5, end: 192.5, waveIndex: 1 },
    ];
    for (const w of chillWindows) {
      if (t >= w.start && t <= w.end) {
        const waveProgress = clamp((t - w.start) / (w.end - w.start), 0, 1);
        const fadeIn = smoothstep(0.0, 0.14, waveProgress);
        const fadeOut = 1.0 - smoothstep(0.84, 1.0, waveProgress);
        const opacity = clamp(fadeIn * fadeOut, 0, 1);
        return {
          active: opacity > 0.005,
          opacity,
          waveProgress,
          waveIndex: w.waveIndex,
        };
      }
    }
    return { active: false, opacity: 0, waveProgress: 0, waveIndex: 0 };
  }

  // Theater mode (Ep.Custom): intermittent waves with clear rest intervals
  const leadIn = 4.5;
  if (t < leadIn) {
    return { active: false, opacity: 0, waveProgress: 0, waveIndex: 0 };
  }
  const periodSec = 14.8;
  const durationSec = 7.8;
  const elapsed = t - leadIn;
  const waveIndex = Math.floor(elapsed / periodSec);
  const localT = elapsed % periodSec;

  if (localT >= durationSec) {
    return { active: false, opacity: 0, waveProgress: 0, waveIndex };
  }

  const waveProgress = clamp(localT / durationSec, 0, 1);
  const fadeIn = smoothstep(0.0, 0.22, waveProgress);
  const fadeOut = 1.0 - smoothstep(0.76, 1.0, waveProgress);
  const opacity = clamp(fadeIn * fadeOut, 0, 1);

  return {
    active: opacity > 0.005,
    opacity,
    waveProgress,
    waveIndex,
  };
}

const HOLO_MEMORY_VERT = /* glsl */ `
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

const HOLO_MEMORY_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uHasMap;
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uEdgeTint;
  uniform float uIsShard;
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewPos;

  void main() {
    if (uOpacity < 0.004) discard;
    vec3 texCol = uHasMap > 0.5
      ? texture2D(uMap, clamp(vUv, 0.005, 0.995)).rgb
      : mix(vec3(0.14, 0.24, 0.44), uEdgeTint, 0.42);

    // Subtle luminous holographic scanline + crystal glass Fresnel rim
    float ndotv = abs(dot(normalize(vNormalV), normalize(vViewPos)));
    float fresnel = pow(1.0 - ndotv, 2.1);
    float scan = 0.94 + 0.06 * sin(vUv.y * 120.0 + uTime * 3.8);

    // Soft glass bevel edge glow around panel perimeter
    vec2 edgeD = min(vUv, 1.0 - vUv);
    float border = 1.0 - smoothstep(0.0, 0.065, min(edgeD.x, edgeD.y));
    float vignette = smoothstep(0.0, 0.12, edgeD.x) * smoothstep(0.0, 0.12, edgeD.y);

    vec3 col = texCol * scan * (0.94 + 0.14 * vignette);
    col += uEdgeTint * (fresnel * 0.55 + border * (uIsShard > 0.5 ? 0.62 : 0.34));

    float baseAlpha = uIsShard > 0.5 ? 0.80 : 0.88;
    float alpha = clamp(uOpacity * (baseAlpha + border * 0.12), 0.0, 0.94);
    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * Builds an angular, crystalline beveled 3D glass shard polygon with clean UVs
 * cropped to an interesting region of the flashback memory CG.
 */
function createCrystalShardGeometry(variant: number): THREE.BufferGeometry {
  const shapes: Array<Array<[number, number]>> = [
    [[-0.62, -0.34], [0.58, -0.46], [0.74, 0.18], [-0.14, 0.52], [-0.72, 0.16]],
    [[-0.54, -0.42], [0.68, -0.20], [0.36, 0.50], [-0.48, 0.38]],
    [[-0.70, -0.18], [0.46, -0.48], [0.64, 0.34], [-0.28, 0.46]],
    [[-0.46, -0.52], [0.56, -0.26], [0.50, 0.42], [-0.60, 0.24]],
  ];
  const pts = shapes[((variant % shapes.length) + shapes.length) % shapes.length];
  const depth = 0.036;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // UV crop window per shard so each fragment reveals a crisp slice of the flashback CG
  const cropU0 = 0.14 + (variant % 3) * 0.16;
  const cropV0 = 0.14 + ((variant + 1) % 3) * 0.14;
  const cropW = 0.54;
  const cropH = 0.56;

  // Center vertex (front & back) for clean fan triangulation
  const n = pts.length;
  const pushFace = (zSign: number) => {
    const baseIdx = positions.length / 3;
    positions.push(0, 0, zSign * depth * 0.5);
    uvs.push(cropU0 + cropW * 0.5, cropV0 + cropH * 0.5);
    for (let i = 0; i < n; i++) {
      const [px, py] = pts[i];
      positions.push(px, py, zSign * depth * 0.5);
      uvs.push(
        clamp(cropU0 + (px + 0.75) / 1.5 * cropW, 0.02, 0.98),
        clamp(cropV0 + (py + 0.55) / 1.1 * cropH, 0.02, 0.98),
      );
    }
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      if (zSign > 0) {
        indices.push(baseIdx, baseIdx + 1 + i, baseIdx + 1 + next);
      } else {
        indices.push(baseIdx, baseIdx + 1 + next, baseIdx + 1 + i);
      }
    }
  };

  pushFace(1);
  pushFace(-1);

  // Side crystal rim bevel strip
  const rimBase = positions.length / 3;
  for (let i = 0; i < n; i++) {
    const [px, py] = pts[i];
    positions.push(px, py, depth * 0.5);
    uvs.push(0.02, 0.02);
    positions.push(px, py, -depth * 0.5);
    uvs.push(0.98, 0.02);
  }
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    const f0 = rimBase + i * 2;
    const b0 = rimBase + i * 2 + 1;
    const f1 = rimBase + next * 2;
    const b1 = rimBase + next * 2 + 1;
    indices.push(f0, b0, f1);
    indices.push(b0, b1, f1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a composite 3D Floating Memory Flashback System:
 *  - 2 Sculpted Beveled 3D Memory Frames (4-rail metallic bezel + holographic corner brackets + glowing CG panel)
 *  - 6 Angular Shattered 3D Crystal Glass Memory Shards tumbling gently in zero-gravity
 * Designed for Ep.Custom ("MORE THAN JUST HYPERTRANCE") & Ep.Custom 2 ("Ethereal Winter") in 3D space.
 */
export function createMemoryFlashbackShards3D(
  loadTexture: (url: string) => THREE.Texture,
  layout: FlashbackLayoutMode,
): MemoryFlashbackShardsHandle {
  const group = new THREE.Group();
  group.name = `MemoryFlashbackShards3D_${layout}`;
  group.visible = false;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const tGeo = <T extends THREE.BufferGeometry>(g: T): T => { geos.push(g); return g; };
  const tMat = <T extends THREE.Material>(m: T): T => { mats.push(m); return m; };

  const frameBezelMat = tMat(
    new THREE.MeshStandardMaterial({
      color: 0x3a4d6d,
      metalness: 0.86,
      roughness: 0.24,
      transparent: true,
      opacity: 0,
      fog: false,
    }),
  );
  const bracketGlowMat = tMat(
    new THREE.MeshBasicMaterial({
      color: 0x7ae2ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );

  interface HoloPlateSlot {
    root: THREE.Group;
    uniforms: {
      uMap: { value: THREE.Texture | null };
      uHasMap: { value: number };
      uTime: { value: number };
      uOpacity: { value: number };
      uEdgeTint: { value: THREE.Color };
      uIsShard: { value: number };
    };
    isHeroFrame: boolean;
    side: -1 | 1;
    slotIdx: number;
    baseScale: number;
    driftSpeedY: number;
    driftSpeedZ: number;
    spinX: number;
    spinY: number;
    spinZ: number;
    phase: number;
  }

  const slots: HoloPlateSlot[] = [];

  // Shared 3D frame geometries for Hero Memory Frames (16:9 aspect)
  // Orbital chill constellations spawn 4 rich frames + 18 shattered crystal shards (22 total!)
  // Theater intermittent waves spawn 2 frames + 6 shards (8 total)
  const HERO_FRAME_COUNT = layout === 'orbital' ? 4 : 2;
  const SHARD_TOTAL = layout === 'orbital' ? 18 : 6;

  const heroW = layout === 'orbital' ? 3.35 : 2.35;
  const heroH = heroW * (9 / 16);
  const railThick = 0.055;
  const railDepth = 0.075;
  const panelGeo = tGeo(new THREE.PlaneGeometry(heroW, heroH));
  const hRailGeo = tGeo(new THREE.BoxGeometry(heroW + railThick * 2.2, railThick, railDepth));
  const vRailGeo = tGeo(new THREE.BoxGeometry(railThick, heroH, railDepth));
  const cornerHGeo = tGeo(new THREE.BoxGeometry(0.32, 0.028, 0.092));
  const cornerVGeo = tGeo(new THREE.BoxGeometry(0.028, 0.24, 0.092));

  // Build Hero Sculpted 3D Memory Frames
  for (let i = 0; i < HERO_FRAME_COUNT; i++) {
    const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
    const root = new THREE.Group();
    const uniforms = {
      uMap: { value: null as THREE.Texture | null },
      uHasMap: { value: 0 },
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uEdgeTint: { value: new THREE.Color(0x78e2ff) },
      uIsShard: { value: 0 },
    };
    const mat = tMat(
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: HOLO_MEMORY_VERT,
        fragmentShader: HOLO_MEMORY_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      }),
    );

    const screen = new THREE.Mesh(panelGeo, mat);
    root.add(screen);

    // 4-rail chamfered metallic bezel framing the floating 3D memory portrait
    const topRail = new THREE.Mesh(hRailGeo, frameBezelMat);
    topRail.position.y = heroH * 0.5 + railThick * 0.5;
    const botRail = new THREE.Mesh(hRailGeo, frameBezelMat);
    botRail.position.y = -(heroH * 0.5 + railThick * 0.5);
    const leftRail = new THREE.Mesh(vRailGeo, frameBezelMat);
    leftRail.position.x = -(heroW * 0.5 + railThick * 0.5);
    const rightRail = new THREE.Mesh(vRailGeo, frameBezelMat);
    rightRail.position.x = heroW * 0.5 + railThick * 0.5;
    root.add(topRail, botRail, leftRail, rightRail);

    // Luminous holographic corner L-brackets
    for (const sx of [-1, 1] as const) {
      for (const sy of [-1, 1] as const) {
        const ch = new THREE.Mesh(cornerHGeo, bracketGlowMat);
        ch.position.set(sx * (heroW * 0.5 - 0.08), sy * (heroH * 0.5 + 0.045), 0.015);
        const cv = new THREE.Mesh(cornerVGeo, bracketGlowMat);
        cv.position.set(sx * (heroW * 0.5 + 0.045), sy * (heroH * 0.5 - 0.05), 0.015);
        root.add(ch, cv);
      }
    }

    group.add(root);
    slots.push({
      root,
      uniforms,
      isHeroFrame: true,
      side,
      slotIdx: i,
      baseScale: i < 2 ? 1.0 : 0.84,
      driftSpeedY: 0.36 + (i % 3) * 0.14,
      driftSpeedZ: layout === 'orbital' ? 2.1 + (i % 2) * 0.65 : 0.75,
      spinX: 0.05,
      spinY: side * -0.07,
      spinZ: side * 0.04,
      phase: i * 1.75,
    });
  }

  // Build Shattered 3D Crystal Glass Memory Shards tumbling gently in zero-gravity
  const shardGeos = [0, 1, 2, 3].map((v) => tGeo(createCrystalShardGeometry(v)));
  for (let i = 0; i < SHARD_TOTAL; i++) {
    const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
    const root = new THREE.Group();
    const uniforms = {
      uMap: { value: null as THREE.Texture | null },
      uHasMap: { value: 0 },
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uEdgeTint: { value: new THREE.Color(0x88d8ff) },
      uIsShard: { value: 1 },
    };
    const mat = tMat(
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: HOLO_MEMORY_VERT,
        fragmentShader: HOLO_MEMORY_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      }),
    );

    const shardMesh = new THREE.Mesh(shardGeos[i % shardGeos.length], mat);
    root.add(shardMesh);
    group.add(root);

    slots.push({
      root,
      uniforms,
      isHeroFrame: false,
      side,
      slotIdx: i,
      baseScale: (layout === 'orbital' ? 0.92 : 0.72) + (i % 4) * 0.24,
      driftSpeedY: 0.45 + (i % 4) * 0.18,
      driftSpeedZ: layout === 'orbital' ? 2.6 + (i % 3) * 0.75 : 1.05,
      spinX: (i % 2 === 0 ? 1 : -1) * (0.20 + (i % 3) * 0.10),
      spinY: side * (0.26 + (i % 3) * 0.12),
      spinZ: (i % 3 === 0 ? -1 : 1) * 0.18,
      phase: 0.55 + i * 0.97,
    });
  }

  let loadedWaveIndex = -1;
  const _tint = new THREE.Color(0x78e2ff);

  const update = (
    _dt: number,
    params: {
      songTimeSec: number;
      timeSec: number;
      bass: number;
      active: boolean;
      accentHex?: number;
      anchorX?: number;
      anchorY?: number;
      anchorZ?: number;
      groundSkyMode?: boolean;
    },
  ): FlashbackWindowState => {
    if (!params.active) {
      group.visible = false;
      return { active: false, opacity: 0, waveProgress: 0, waveIndex: 0 };
    }

    const win = computeFlashbackWindowState(params.songTimeSec, layout);
    group.visible = win.active;
    if (!win.active) {
      return win;
    }

    // Bind fresh curated story memory textures across all 10 unique CGs whenever a chill wave begins
    if (win.waveIndex !== loadedWaveIndex) {
      loadedWaveIndex = win.waveIndex;
      const count = MEMORY_FLASHBACK_CG_URLS.length;
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        const urlIdx = (win.waveIndex * 3 + i) % count;
        const tex = loadTexture(MEMORY_FLASHBACK_CG_URLS[urlIdx]);
        s.uniforms.uMap.value = tex;
      }
    }

    _tint.setHex(params.accentHex ?? 0x78e2ff);
    frameBezelMat.opacity = win.opacity * 0.88;
    bracketGlowMat.color.copy(_tint);
    bracketGlowMat.opacity = win.opacity * (0.72 + params.bass * 0.24);

    const t = params.timeSec;
    const p = win.waveProgress;
    const ax = params.anchorX ?? 0;
    const ay = params.anchorY ?? 0;
    const az = params.anchorZ ?? 0;

    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      const tex = s.uniforms.uMap.value;
      const img = tex?.image as { naturalWidth?: number; width?: number } | undefined;
      s.uniforms.uHasMap.value = img && (img.naturalWidth || img.width) ? 1.0 : 0.0;
      s.uniforms.uTime.value = t;
      s.uniforms.uEdgeTint.value.copy(_tint);

      // Stagger bloom gently across the whole constellation so shards materialize like snowfall memories
      const stagger = s.isHeroFrame ? (s.slotIdx % 4) * 0.045 : 0.03 + (s.slotIdx % 6) * 0.035;
      const localFade =
        smoothstep(stagger, stagger + 0.16, p) *
        (1.0 - smoothstep(0.80 - stagger * 0.30, 1.0, p));
      s.uniforms.uOpacity.value = clamp(localFade * (s.isHeroFrame ? 0.92 : 0.84), 0, 0.94);

      if (layout === 'orbital') {
        if (params.groundSkyMode) {
          // Chill Outro (Cut 8, 162.5..192.5s): grand galaxy of 22 glowing memory frames & crystal shards across the aurora sky!
          const tier = s.slotIdx % 4;
          const arcSpan = s.isHeroFrame
            ? s.side * (7.2 + Math.floor(s.slotIdx / 2) * 7.8)
            : s.side * (3.2 + (s.slotIdx % 9) * 2.45);
          const skyH = s.isHeroFrame
            ? 12.2 + (s.slotIdx % 2) * 4.4
            : 8.6 + tier * 3.1 + Math.sin(s.phase) * 1.4;
          const skyZ = s.isHeroFrame
            ? -23.5 - Math.floor(s.slotIdx / 2) * 5.8
            : -19.5 - (s.slotIdx % 5) * 4.4 + p * 3.2;
          const driftY = (p - 0.5) * 2.8 + Math.sin(t * 0.55 + s.phase) * 0.55;
          s.root.position.set(
            arcSpan + Math.sin(t * 0.30 + s.phase) * 1.15,
            skyH + driftY,
            skyZ,
          );
          s.root.rotation.set(
            0.22 + Math.sin(t * 0.42 + s.phase) * (s.isHeroFrame ? 0.08 : 0.30),
            s.side * -0.22 + (s.isHeroFrame ? Math.sin(t * 0.28 + s.phase) * 0.14 : t * s.spinY),
            s.isHeroFrame ? s.side * 0.06 : t * s.spinZ,
          );
          s.root.scale.setScalar(s.baseScale * (s.isHeroFrame ? 1.42 : 1.32) * (0.86 + localFade * 0.18));
        } else {
          // Chill Break 1 ("The Stellar Sky", 52.26..74.0s): lush wide orbital constellation of 22 shards drifting around ASTRA-0!
          const ringAngle = s.isHeroFrame
            ? (s.slotIdx * Math.PI * 0.5 + 0.42)
            : (s.slotIdx / Math.max(1, SHARD_TOTAL)) * Math.PI * 2 + 0.25;
          const orbitRad = s.isHeroFrame
            ? 7.2 + Math.floor(s.slotIdx / 2) * 3.0
            : 5.8 + (s.slotIdx % 4) * 2.65;
          const swirlAngle = ringAngle + (p - 0.5) * 0.45 + Math.sin(t * 0.22 + s.phase) * 0.12;
          const posX = ax + Math.cos(swirlAngle) * orbitRad * 1.24;
          const posY = ay + Math.sin(swirlAngle) * orbitRad * 0.60 + (s.isHeroFrame ? 0.95 : 0.45) + (p - 0.5) * s.driftSpeedY;
          const posZ = az - 1.8 - (s.slotIdx % 5) * 2.8 - (p - 0.45) * s.driftSpeedZ * 1.65;
          s.root.position.set(posX, posY, posZ);
          s.root.rotation.set(
            Math.sin(t * 0.48 + s.phase) * (s.isHeroFrame ? 0.10 : 0.42),
            s.side * -0.34 + (s.isHeroFrame ? Math.sin(t * 0.34 + s.phase) * 0.15 : t * s.spinY),
            s.isHeroFrame ? s.side * 0.07 + Math.sin(t * 0.40 + s.phase) * 0.06 : t * s.spinZ,
          );
          s.root.scale.setScalar(s.baseScale * (0.86 + localFade * 0.18));
        }
      } else {
        // Theater layout (Ep.Custom 3D spatial sanctuary): floating gracefully on left/right wings & foreground depth!
        const flankX = s.isHeroFrame
          ? s.side * (4.95 + s.slotIdx * 0.35)
          : s.side * (3.4 + (s.slotIdx % 3) * 1.65);
        const flankY = s.isHeroFrame
          ? (s.slotIdx === 0 ? 1.25 : -0.75)
          : -1.6 + (s.slotIdx % 3) * 1.55;
        const zDepth = s.isHeroFrame
          ? 0.85 - s.slotIdx * 0.65
          : 1.65 - (s.slotIdx % 3) * 0.95;
        s.root.position.set(
          flankX + Math.sin(t * 0.55 + s.phase) * 0.32,
          flankY + (p - 0.5) * s.driftSpeedY * 1.35 + Math.cos(t * 0.48 + s.phase) * 0.18,
          zDepth + (p - 0.5) * s.driftSpeedZ,
        );
        s.root.rotation.set(
          Math.sin(t * 0.52 + s.phase) * (s.isHeroFrame ? 0.08 : 0.38),
          s.side * -0.44 + (s.isHeroFrame ? Math.sin(t * 0.34 + s.phase) * 0.12 : t * s.spinY),
          s.isHeroFrame ? s.side * 0.06 + Math.cos(t * 0.44 + s.phase) * 0.05 : t * s.spinZ,
        );
        s.root.scale.setScalar(s.baseScale * (0.86 + localFade * 0.18));
      }
    }

    return win;
  };

  return {
    group,
    update,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
