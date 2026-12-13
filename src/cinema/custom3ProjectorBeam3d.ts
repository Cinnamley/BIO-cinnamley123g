import * as THREE from 'three';

export interface ProjectorBeamEnvelope {
  active: boolean;
  /** 0..1 luminous beam opacity (blinks cleanly dark on Stutter chops & dead-stop blackout) */
  beamOpacity: number;
  /** 0..1 dust mote visibility inside the light frustum */
  dustOpacity: number;
  /** 0..1 obsidian floor bounce light under Act V tunnel flanks */
  floorBounceOpacity: number;
}

export interface Custom3ProjectorBeamHandle {
  group: THREE.Group;
  update: (
    dt: number,
    params: {
      active: boolean;
      songTimeSec: number;
      timeSec: number;
      bass: number;
      impact: number;
      overdrive: number;
      gateDim: number;
      accentColorHex: number;
      rimColorHex: number;
      particleScale?: number;
    },
  ) => ProjectorBeamEnvelope;
  dispose: () => void;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

/**
 * Pure volumetric 35mm cinema projector beam envelope for Ep.Custom 3 in 3D Stage:
 * - Warm, restrained atmospheric beam in calm Acts I & IV
 * - Crisp energized light shaft on Drops & Act V Overdrive
 * - Genuine shutter blackout on the 12 exact Stutter-Gate chops (`gateDim`) and 02:08.00 dead-stop!
 */
export function computeProjectorBeamEnvelope(params: {
  active: boolean;
  songTimeSec: number;
  timeSec: number;
  bass: number;
  impact: number;
  overdrive: number;
  gateDim: number;
}): ProjectorBeamEnvelope {
  if (!params.active) {
    return { active: false, beamOpacity: 0, dustOpacity: 0, floorBounceOpacity: 0 };
  }
  const t = Math.max(0, Number.isFinite(params.songTimeSec) ? params.songTimeSec : 0);
  // Dead-stop 02:08.00 projector lamp shutoff
  if (t >= 128.0) {
    const afterGlow = Math.exp(-(t - 128.0) * 9.5) * 0.25;
    if (afterGlow <= 0.008) {
      return { active: false, beamOpacity: 0, dustOpacity: 0, floorBounceOpacity: 0 };
    }
    return {
      active: true,
      beamOpacity: afterGlow,
      dustOpacity: afterGlow * 0.4,
      floorBounceOpacity: 0,
    };
  }

  const gateOpen = 1 - clamp(params.gateDim, 0, 1) * 0.94;
  // Subtle organic 24fps mechanical projector shutter micro-flicker (~4%)
  const flicker24 = 0.96 + 0.04 * Math.sin(Math.floor(params.timeSec * 24) * 1.9);
  const energy = clamp(
    0.26 + clamp(params.bass, 0, 1) * 0.22 + clamp(params.impact, 0, 1) * 0.28 + clamp(params.overdrive, 0, 1) * 0.22,
    0.16,
    0.96,
  );

  const beamOpacity = clamp(energy * gateOpen * flicker24 * 0.34, 0, 0.38);
  const dustOpacity = clamp((0.35 + energy * 0.55) * gateOpen, 0, 0.85);
  const floorBounceOpacity =
    t >= 91.38 ? clamp((0.18 + clamp(params.overdrive, 0, 1) * 0.24 + clamp(params.impact, 0, 1) * 0.14) * gateOpen, 0, 0.46) : 0;

  return {
    active: beamOpacity > 0.004 || dustOpacity > 0.01,
    beamOpacity,
    dustOpacity,
    floorBounceOpacity,
  };
}

const BEAM_VERT = /* glsl */ `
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

const BEAM_FRAG = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewDir;

  void main() {
    if (uOpacity < 0.002) discard;
    // Hollow-core cinema shaft: soft luminous grazing edges framing the room, zero milky haze across center artwork!
    float ndotv = abs(dot(normalize(vNormalV), normalize(vViewDir)));
    float grazingRim = pow(clamp(1.0 - ndotv, 0.0, 1.0), 1.45) * smoothstep(0.02, 0.26, ndotv);
    float softBody = pow(clamp(ndotv, 0.0, 1.0), 1.8) * 0.12;
    float edgeProfile = grazingRim * 0.82 + softBody;

    // vUv.y = 1 near projector aperture behind viewer, 0 near curved cinema screen
    float lenFade = smoothstep(0.08, 0.36, vUv.y) * smoothstep(1.0, 0.72, vUv.y);

    // Subtle organic projector lens dust striations
    float rayNoise = 0.86 + 0.14 * sin(vUv.x * 37.699 + uTime * 0.55) * cos(vUv.y * 9.0 - uTime * 0.35);

    vec3 col = mix(uColorB, uColorA, smoothstep(0.18, 0.88, vUv.y));
    float alpha = edgeProfile * lenFade * rayNoise * uOpacity * 0.30;
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

/**
 * Three.js Volumetric 35mm Projector Beam + Illuminated Film-Dust Motes + Flank Floor Bounce
 * mounted inside the Spatial 3D Theater exclusively for Ep.Custom 3 ("Binary Data").
 */
export function createCustom3ProjectorBeam3D(): Custom3ProjectorBeamHandle {
  const group = new THREE.Group();
  group.name = 'Custom3ProjectorBeam3D';
  group.visible = false;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const tGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const tMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // 1) Volumetric 35mm Projector Cone extending from rear aperture (z = 11.4, y = 1.95) to curved screen (z = -0.8, y = 0.15)
  const beamLen = 12.4;
  const coneGeo = tGeo(new THREE.CylinderGeometry(0.45, 5.4, beamLen, 36, 1, true));
  const beamUniforms = {
    uColorA: { value: new THREE.Color(0xf6ecff) },
    uColorB: { value: new THREE.Color(0x98f2ff) },
    uOpacity: { value: 0 },
    uTime: { value: 0 },
  };
  const beamMat = tMat(
    new THREE.ShaderMaterial({
      uniforms: beamUniforms,
      vertexShader: BEAM_VERT,
      fragmentShader: BEAM_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      toneMapped: true,
      fog: false,
    }),
  );
  const beamMesh = new THREE.Mesh(coneGeo, beamMat);
  // Orient cylinder Y axis toward -Z (from aperture behind camera onto curved screen)
  beamMesh.position.set(0, 1.05, 5.3);
  beamMesh.rotation.x = Math.PI * 0.5 + 0.14;
  beamMesh.scale.set(1.22, 1.0, 0.72);
  beamMesh.renderOrder = 3;
  group.add(beamMesh);

  // 2) 96 Illuminated 35mm Film-Dust Motes floating strictly inside the projector beam frustum
  const DUST_COUNT = 96;
  const dustGeo = tGeo(new THREE.CircleGeometry(0.024, 8));
  const dustMat = tMat(
    new THREE.MeshBasicMaterial({
      color: 0xe6dff2,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: true,
      fog: false,
      side: THREE.DoubleSide,
    }),
  );
  const dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, DUST_COUNT);
  dustMesh.frustumCulled = false;
  dustMesh.renderOrder = 4;
  group.add(dustMesh);

  interface DustSeed {
    zFrac: number;
    angle: number;
    radFrac: number;
    driftY: number;
    speed: number;
    phase: number;
    scale: number;
  }
  const dustSeeds: DustSeed[] = [];
  for (let i = 0; i < DUST_COUNT; i++) {
    const s1 = ((i * 73.13) % 100) / 100;
    const s2 = ((i * 41.79) % 100) / 100;
    const s3 = ((i * 19.37) % 100) / 100;
    dustSeeds.push({
      zFrac: 0.08 + s1 * 0.84,
      angle: s2 * Math.PI * 2,
      radFrac: 0.18 + Math.sqrt(s3) * 0.78,
      driftY: (s2 - 0.5) * 0.25,
      speed: 0.12 + s3 * 0.26,
      phase: i * 1.618,
      scale: 0.55 + s1 * 0.95,
    });
  }

  // 3) Subtle bilateral obsidian floor light-bounce pools beneath the Act V 3D Memory Tunnel flanks
  const bounceGeo = tGeo(new THREE.PlaneGeometry(3.4, 6.2));
  const leftBounceMat = tMat(
    new THREE.MeshBasicMaterial({
      color: 0xff7ad9,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: true,
      fog: false,
    }),
  );
  const rightBounceMat = tMat(
    new THREE.MeshBasicMaterial({
      color: 0x98f2ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: true,
      fog: false,
    }),
  );
  const leftBounce = new THREE.Mesh(bounceGeo, leftBounceMat);
  leftBounce.rotation.x = -Math.PI * 0.5;
  leftBounce.position.set(-4.1, -3.48, 1.8);
  leftBounce.renderOrder = 2;

  const rightBounce = new THREE.Mesh(bounceGeo, rightBounceMat);
  rightBounce.rotation.x = -Math.PI * 0.5;
  rightBounce.position.set(4.1, -3.48, 1.8);
  rightBounce.renderOrder = 2;
  group.add(leftBounce, rightBounce);

  // 4) Sculpted 3D Metallic 35mm Optical Aperture & Sprocket Halo framing behind the curved screen (zero center obstruction)
  const apertureGroup = new THREE.Group();
  apertureGroup.position.set(0, 0.22, -2.55);
  apertureGroup.scale.set(1.48, 0.92, 1);

  const outerRingGeo = tGeo(new THREE.TorusGeometry(4.32, 0.028, 12, 96));
  const innerRingGeo = tGeo(new THREE.TorusGeometry(4.06, 0.015, 10, 96));
  const outerRingMat = tMat(
    new THREE.MeshBasicMaterial({
      color: 0xe6d4b5,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: true,
      fog: false,
    }),
  );
  const innerRingMat = tMat(
    new THREE.MeshBasicMaterial({
      color: 0x98f2ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: true,
      fog: false,
    }),
  );
  const outerRingMesh = new THREE.Mesh(outerRingGeo, outerRingMat);
  const innerRingMesh = new THREE.Mesh(innerRingGeo, innerRingMat);
  outerRingMesh.renderOrder = 1;
  innerRingMesh.renderOrder = 1;
  apertureGroup.add(outerRingMesh, innerRingMesh);

  // 32 precision 35mm sprocket registration teeth spaced cleanly around the elliptical halo
  const TOOTH_COUNT = 32;
  const toothGeo = tGeo(new THREE.PlaneGeometry(0.085, 0.16));
  const toothMat = tMat(
    new THREE.MeshBasicMaterial({
      color: 0xf4ead6,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: true,
      fog: false,
      side: THREE.DoubleSide,
    }),
  );
  const teethMesh = new THREE.InstancedMesh(toothGeo, toothMat, TOOTH_COUNT);
  teethMesh.renderOrder = 1;
  const _toothDummy = new THREE.Object3D();
  for (let i = 0; i < TOOTH_COUNT; i++) {
    const theta = (i / TOOTH_COUNT) * Math.PI * 2;
    const r = 4.19;
    _toothDummy.position.set(Math.cos(theta) * r, Math.sin(theta) * r, 0);
    _toothDummy.rotation.set(0, 0, theta + Math.PI * 0.5);
    _toothDummy.scale.set(1, i % 4 === 0 ? 1.45 : 0.85, 1);
    _toothDummy.updateMatrix();
    teethMesh.setMatrixAt(i, _toothDummy.matrix);
  }
  teethMesh.instanceMatrix.needsUpdate = true;
  apertureGroup.add(teethMesh);
  group.add(apertureGroup);

  // 5) Subtle 210 BPM Floor Optical Scanline Rail sweeping beneath the curved screen
  const floorRailGeo = tGeo(new THREE.PlaneGeometry(9.6, 0.055));
  const floorRailMat = tMat(
    new THREE.MeshBasicMaterial({
      color: 0xf5ead8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: true,
      fog: false,
    }),
  );
  const floorRail = new THREE.Mesh(floorRailGeo, floorRailMat);
  floorRail.rotation.x = -Math.PI * 0.5;
  floorRail.position.set(0, -3.46, 0.6);
  floorRail.renderOrder = 2;
  group.add(floorRail);

  const _dummy = new THREE.Object3D();
  const _cAccent = new THREE.Color(0xff7ad9);
  const _cRim = new THREE.Color(0x98f2ff);
  const _cIvory = new THREE.Color(0xf7f1e6);

  const update = (
    dt: number,
    params: {
      active: boolean;
      songTimeSec: number;
      timeSec: number;
      bass: number;
      impact: number;
      overdrive: number;
      gateDim: number;
      accentColorHex: number;
      rimColorHex: number;
      particleScale?: number;
    },
  ): ProjectorBeamEnvelope => {
    const env = computeProjectorBeamEnvelope({
      active: params.active,
      songTimeSec: params.songTimeSec,
      timeSec: params.timeSec,
      bass: params.bass,
      impact: params.impact,
      overdrive: params.overdrive,
      gateDim: params.gateDim,
    });

    group.visible = env.active;
    if (!env.active) return env;

    _cAccent.setHex(params.accentColorHex);
    _cRim.setHex(params.rimColorHex);

    // Blend warm 35mm tungsten-ivory beam core with subtle Act color temperature
    beamUniforms.uColorA.value.lerp(_cIvory.clone().lerp(_cAccent, 0.34), Math.min(1, dt * 4.5));
    beamUniforms.uColorB.value.lerp(_cRim.clone().lerp(_cAccent, 0.42), Math.min(1, dt * 4.5));
    beamUniforms.uOpacity.value = env.beamOpacity;
    beamUniforms.uTime.value = params.timeSec;

    // Update illuminated dust motes drifting inside projector light cone
    const count = Math.max(16, Math.round(DUST_COUNT * clamp(params.particleScale ?? 1, 0.25, 1)));
    dustMesh.count = count;
    dustMat.opacity = env.dustOpacity * 0.22;
    dustMat.color.copy(_cIvory).lerp(_cRim, 0.25);

    const t = params.timeSec;
    for (let i = 0; i < count; i++) {
      const s = dustSeeds[i];
      const z = -0.5 + s.zFrac * 6.6; // stay comfortably ahead of camera lens (camera sits at z ~ 8.15)
      const frustumRadius = 0.65 + (1 - s.zFrac) * 4.2;
      const a = s.angle + t * s.speed * 0.35;
      const x = Math.cos(a) * frustumRadius * s.radFrac * 1.15;
      const y = 0.45 + s.zFrac * 1.2 + Math.sin(a) * frustumRadius * s.radFrac * 0.58 + Math.sin(t * 0.6 + s.phase) * 0.22;
      _dummy.position.set(x, y, z);
      _dummy.rotation.set(0, 0, t * 0.4 + s.phase);
      const twinkle = 0.65 + 0.35 * Math.sin(t * 3.1 + s.phase * 2.3);
      _dummy.scale.setScalar(s.scale * twinkle);
      _dummy.updateMatrix();
      dustMesh.setMatrixAt(i, _dummy.matrix);
    }
    dustMesh.instanceMatrix.needsUpdate = true;

    // Bilateral Act V floor bounce reflection glow
    const showBounce = env.floorBounceOpacity > 0.008;
    leftBounce.visible = showBounce;
    rightBounce.visible = showBounce;
    if (showBounce) {
      leftBounceMat.color.copy(_cAccent);
      rightBounceMat.color.copy(_cRim);
      leftBounceMat.opacity = env.floorBounceOpacity * 0.16;
      rightBounceMat.opacity = env.floorBounceOpacity * 0.16;
    }

    // Rotate 35mm optical aperture halo & sprocket ring at steady mechanical cadence
    const spinRate = 0.14 + clamp(params.overdrive, 0, 1) * 0.22;
    apertureGroup.rotation.z = params.songTimeSec * spinRate;
    const haloEnergy = clamp(env.beamOpacity * 0.95 + clamp(params.impact, 0, 1) * 0.12, 0, 0.42);
    outerRingMat.color.copy(_cIvory).lerp(_cAccent, 0.32);
    innerRingMat.color.copy(_cRim).lerp(_cIvory, 0.38);
    toothMat.color.copy(_cIvory).lerp(_cAccent, 0.24);
    outerRingMat.opacity = haloEnergy * 0.30;
    innerRingMat.opacity = haloEnergy * 0.22;
    toothMat.opacity = haloEnergy * 0.34;

    // 210 BPM half-bar floor optical scanline pulse sweeping gracefully across obsidian floor
    const beatPhase = (params.songTimeSec * (210 / 120)) % 1; // 1.75 Hz half-bar cadence
    floorRail.position.z = -0.35 + beatPhase * 4.8;
    floorRailMat.color.copy(_cIvory).lerp(_cRim, 0.42);
    floorRailMat.opacity = clamp(
      Math.sin(beatPhase * Math.PI) * (env.beamOpacity * 0.45 + clamp(params.bass, 0, 1) * 0.08),
      0,
      0.16,
    );

    return env;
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
