import * as THREE from 'three';
import {
  computeIntroToRuin3DState,
  fillAltarLightningPositions,
  ruinGroundHeightAt,
  type IntroToRuin3DState,
} from './introToRuin3dMath';

export interface IntroToRuin3DUpdateInput {
  timeSec: number;
  songTimeSec: number;
  bass: number;
  playing: boolean;
  particleScale: number;
  /** Interactive click/hold Boss Altar energy surge (0..1) */
  altarSurge?: number;
  /** Interactive shockwave ring expansion lifecycle (0..1; 0 = inactive) */
  surgePulseWave?: number;
}

export interface IntroToRuin3DSceneController {
  group: THREE.Group;
  update: (dt: number, input: IntroToRuin3DUpdateInput) => IntroToRuin3DState;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Procedural cracked volcanic obsidian & gilded mortar tile texture (SRGBColorSpace) */
function createObsidianGoldFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#151216';
  ctx.fillRect(0, 0, size, size);

  const rand = seededRand(404175);
  // Subtle stone grain variation
  for (let i = 0; i < 900; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 5;
    const lum = 18 + Math.floor(rand() * 24);
    ctx.fillStyle = `rgba(${lum + 5}, ${lum + 2}, ${lum}, 0.32)`;
    ctx.fillRect(x, y, r, r);
  }

  // Carved temple flagstones
  ctx.strokeStyle = 'rgba(218, 174, 96, 0.24)';
  ctx.lineWidth = 2;
  const step = 128;
  for (let y = 0; y <= size; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }
  for (let row = 0; row < 4; row++) {
    const offset = (row % 2) * 64;
    for (let x = offset; x <= size; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, row * step);
      ctx.lineTo(x, (row + 1) * step);
      ctx.stroke();
    }
  }

  // Hairline kintsugi gold fissure veins
  ctx.strokeStyle = 'rgba(255, 206, 118, 0.32)';
  ctx.lineWidth = 1.2;
  for (let k = 0; k < 14; k++) {
    let cx = rand() * size;
    let cy = rand() * size;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let seg = 0; seg < 6; seg++) {
      cx += (rand() - 0.5) * 44;
      cy += (rand() - 0.5) * 44;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/** Procedural fluted weathered stone column texture */
function createBasaltPillarTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#242026';
  ctx.fillRect(0, 0, w, h);

  // Vertical architectural fluting channels
  for (let i = 0; i < 16; i++) {
    const x = (i / 16) * w;
    const g = ctx.createLinearGradient(x, 0, x + w / 16, 0);
    g.addColorStop(0.0, '#17141a');
    g.addColorStop(0.35, '#342e35');
    g.addColorStop(0.55, '#2b252c');
    g.addColorStop(1.0, '#141117');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w / 16 + 1, h);
  }

  // Horizontal weathering bands & subtle gilt inscriptions
  const rand = seededRand(99175);
  for (let i = 0; i < 8; i++) {
    const y = 40 + i * 56;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(226, 178, 96, 0.28)' : 'rgba(10, 8, 12, 0.42)';
    ctx.fillRect(0, y, w, i % 3 === 0 ? 3 : 5);
  }
  for (let i = 0; i < 360; i++) {
    const lum = 20 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgba(${lum}, ${lum - 2}, ${lum + 2}, 0.24)`;
    ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 4, 2 + rand() * 3);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/** Procedural gilded sanctuary rune ring decal for the Boss Altar floor */
function createSanctuarySigilTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size * 0.5;

  ctx.clearRect(0, 0, size, size);
  ctx.translate(half, half);

  const glow = ctx.createRadialGradient(0, 0, 20, 0, 0, 236);
  glow.addColorStop(0.0, 'rgba(255, 210, 126, 0.24)');
  glow.addColorStop(0.55, 'rgba(218, 146, 62, 0.10)');
  glow.addColorStop(1.0, 'rgba(218, 146, 62, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 236, 0, Math.PI * 2);
  ctx.fill();

  const drawRing = (r: number, lw: number, alpha: number) => {
    ctx.strokeStyle = `rgba(255, 214, 136, ${alpha})`;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  };

  drawRing(226, 3.5, 0.85);
  drawRing(202, 1.5, 0.55);
  drawRing(156, 2.5, 0.72);
  drawRing(104, 1.5, 0.45);

  // 12 sacred astronomical ticks & inner 8-point geometry
  ctx.strokeStyle = 'rgba(255, 224, 158, 0.78)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r0 = i % 2 === 0 ? 156 : 194;
    const r1 = 226;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }

  for (let k = 0; k < 2; k++) {
    ctx.save();
    ctx.rotate((k * Math.PI) / 4);
    ctx.strokeStyle = 'rgba(255, 204, 118, 0.55)';
    ctx.lineWidth = 2;
    const s = 110;
    ctx.strokeRect(-s, -s, s * 2, s * 2);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/** Crisp 3D cut-in inscription plate for the 45.94s..46.63s "BE AFRAID. / CHILD OF MAN." drop */
function createChildOfManBannerTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 384;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(8, 6, 9, 0.78)';
  ctx.fillRect(24, 24, w - 48, h - 48);

  ctx.strokeStyle = 'rgba(255, 206, 120, 0.85)';
  ctx.lineWidth = 4;
  ctx.strokeRect(32, 32, w - 64, h - 64);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(255, 168, 72, 0.85)';
  ctx.shadowBlur = 22;

  ctx.fillStyle = '#fff5e2';
  ctx.font = '700 84px "PixelCraftBold", "Cinzel", Georgia, serif';
  ctx.fillText('BE AFRAID.', w * 0.5, h * 0.39);

  ctx.fillStyle = '#ffd080';
  ctx.font = '700 66px "PixelCraftBold", "Cinzel", Georgia, serif';
  ctx.fillText('CHILD OF MAN.', w * 0.5, h * 0.69);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the standalone native Three.js 3D Ruin Sanctuary Map for Ep.Custom 4 ("Intro to Ruin").
 * Replaces the buggy secondary-WebGL-to-theater texture copy with real 3D temple architecture,
 * volcanic canyon terrain, Boss Altar monolith, rotating eclipse rings, and golden light beams.
 */
export function createIntroToRuin3DScene(
  isSoftwareGl: boolean,
  loadTexture: (url: string, onReady?: (tex: THREE.Texture) => void) => THREE.Texture,
  maxAnisotropy: number,
): IntroToRuin3DSceneController {
  const group = new THREE.Group();
  group.name = 'IntroToRuin3DSanctuary';
  group.visible = false;

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTexs: THREE.Texture[] = [];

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

  // Safe 1x1 fallback textures so WebGL never samples an unloaded image on frame 0
  const fallbackDarkTex = trackTex(
    new THREE.DataTexture(new Uint8Array([38, 24, 22, 255]), 1, 1, THREE.RGBAFormat),
  );
  fallbackDarkTex.colorSpace = THREE.SRGBColorSpace;
  fallbackDarkTex.needsUpdate = true;

  const fallbackBeamTex = trackTex(
    new THREE.DataTexture(new Uint8Array([255, 214, 132, 180]), 1, 1, THREE.RGBAFormat),
  );
  fallbackBeamTex.colorSpace = THREE.SRGBColorSpace;
  fallbackBeamTex.needsUpdate = true;

  // Textures (procedural + lazy high-priority local assets in /public/media/introtoruin/)
  const floorTex = trackTex(createObsidianGoldFloorTexture(maxAnisotropy));
  const pillarTex = trackTex(createBasaltPillarTexture(maxAnisotropy));
  const sigilTex = trackTex(createSanctuarySigilTexture(maxAnisotropy));
  const childOfManTex = trackTex(createChildOfManBannerTexture(maxAnisotropy));

  let ruinTexturesRequested = false;

  // Shared PBR Materials with deliberate roughness/metalness contrast (>= 0.25 spread)
  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a2328,
      map: floorTex,
      roughness: 0.88,
      metalness: 0.14,
      envMapIntensity: 0.75,
    }),
  );
  const obsidianMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a1720,
      roughness: 0.42,
      metalness: 0.58,
      envMapIntensity: 1.15,
    }),
  );
  const basaltStoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b333a,
      map: pillarTex,
      roughness: 0.84,
      metalness: 0.10,
      envMapIntensity: 0.72,
    }),
  );
  const antiqueGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdcb064,
      roughness: 0.24,
      metalness: 0.90,
      emissive: new THREE.Color(0x3a2308),
      emissiveIntensity: 0.35,
      envMapIntensity: 1.45,
    }),
  );
  const emissiveGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe4aa,
      emissive: new THREE.Color(0xffb84d),
      emissiveIntensity: 1.55,
      roughness: 0.22,
      metalness: 0.25,
    }),
  );
  const cragRockMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2f282d,
      roughness: 0.92,
      metalness: 0.08,
      flatShading: true,
    }),
  );

  // =========================================================================
  // 1) VOLCANIC ECLIPSE SKY DOME (smoothly desaturates in Act IV Monochrome)
  // =========================================================================
  const skyUniforms = {
    uTime: { value: 0 },
    uMonochrome: { value: 0 },
    uFlash: { value: 0 },
    uBossAwake: { value: 0 },
  };
  const skyMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vWorldDir;
        uniform float uTime;
        uniform float uMonochrome;
        uniform float uFlash;
        uniform float uBossAwake;

        void main() {
          vec3 dir = normalize(vWorldDir);
          float elev = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);

          vec3 zenithWarm = vec3(0.035, 0.024, 0.042);
          vec3 horizonWarm = vec3(0.24, 0.11, 0.065) + vec3(0.10, 0.055, 0.015) * uBossAwake;
          vec3 skyCol = mix(horizonWarm, zenithWarm, smoothstep(0.42, 0.92, elev));

          // Distant volcanic ash ribbons
          float band = sin(dir.x * 7.5 + uTime * 0.14) * cos(dir.z * 6.0 - uTime * 0.11);
          float cloud = smoothstep(0.45, 0.68, elev) * (1.0 - smoothstep(0.68, 0.92, elev));
          skyCol += vec3(0.14, 0.075, 0.045) * max(0.0, band) * cloud * 0.45;

          // Sacred Eclipse Sun behind the Boss Altar (-Z, elevated)
          vec3 sunDir = normalize(vec3(0.0, 0.34, -1.0));
          float sunDot = max(0.0, dot(dir, sunDir));
          float corona = pow(sunDot, 22.0) * (0.55 + uBossAwake * 0.55 + uFlash * 0.45);
          float ringDist = abs(acos(clamp(sunDot, -1.0, 1.0)) - 0.13);
          float eclipseRing = smoothstep(0.022, 0.003, ringDist) * (0.85 + uBossAwake * 0.65);
          float darkCore = smoothstep(0.125, 0.105, acos(clamp(sunDot, -1.0, 1.0)));

          vec3 goldHalo = vec3(1.0, 0.72, 0.34);
          skyCol += goldHalo * (corona + eclipseRing);
          skyCol = mix(skyCol, vec3(0.015, 0.012, 0.018), darkCore * 0.92);

          // Act IV Hollow Monochrome desaturation
          float luma = dot(skyCol, vec3(0.299, 0.587, 0.114));
          vec3 monoCol = vec3(luma * 1.06, luma * 1.08, luma * 1.14);
          vec3 finalCol = mix(skyCol, monoCol, uMonochrome);
          finalCol += vec3(0.16, 0.13, 0.10) * uFlash;

          gl_FragColor = vec4(finalCol, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  const skyDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(92, 32, 20)), skyMat);
  group.add(skyDome);

  // =========================================================================
  // 2) CONTINUOUS SCULPTED VOLCANIC CANYON TERRAIN (NO BOXED VOID WALLS)
  // =========================================================================
  const terrainGeo = trackGeo(new THREE.PlaneGeometry(144, 144, 72, 72));
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    tPos.setY(i, ruinGroundHeightAt(x, z));
  }
  terrainGeo.computeVertexNormals();
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = !isSoftwareGl;
  group.add(terrainMesh);

  // =========================================================================
  // 3) CEREMONIAL CAUSEWAY & INLAID GOLD CHANNELS (OFFSET >= 0.04 IN Y)
  // =========================================================================
  const causewayGroup = new THREE.Group();
  const causewayDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.8, 0.34, 42.0)), obsidianMat);
  causewayDeck.position.set(0, 0.17, 6.0);
  causewayGroup.add(causewayDeck);

  // Brass curb rails & glowing inlaid energy channels flanking the avenue
  for (const side of [-1, 1]) {
    const curb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.46, 42.2)), antiqueGoldMat);
    curb.position.set(side * 5.25, 0.23, 6.0);
    causewayGroup.add(curb);

    const channel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.06, 40.5)), emissiveGoldMat);
    channel.position.set(side * 3.85, 0.36, 6.0);
    causewayGroup.add(channel);
  }

  // Ceremonial stone steps leading onto the Central Boss Plaza
  for (let s = 0; s < 3; s++) {
    const stepMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(12.2 - s * 0.9, 0.28, 2.2)),
      s === 1 ? antiqueGoldMat : obsidianMat,
    );
    stepMesh.position.set(0, 0.24 + s * 0.22, -3.2 - s * 1.45);
    causewayGroup.add(stepMesh);
  }
  group.add(causewayGroup);

  // =========================================================================
  // 4) 12 COMPOSITE MULTI-PART SHATTERED COLONNADE PILLARS (5 PARTS EACH)
  // =========================================================================
  interface FloatingCapRig {
    mesh: THREE.Mesh;
    baseY: number;
    phase: number;
  }
  const floatingCaps: FloatingCapRig[] = [];

  const plinthGeo = trackGeo(new THREE.BoxGeometry(2.1, 0.72, 2.1));
  const collarGeo = trackGeo(new THREE.CylinderGeometry(0.86, 0.94, 0.34, 8));
  const capitalGeo = trackGeo(new THREE.BoxGeometry(1.75, 0.56, 1.75));
  const pillarRand = seededRand(17504);

  const pillarZCoords = [20, 12.5, 5.0, -2.5, -10.5, -18.5];
  for (let row = 0; row < pillarZCoords.length; row++) {
    const pz = pillarZCoords[row];
    for (const side of [-1, 1]) {
      const px = side * (row >= 4 ? 9.6 : 7.4);
      const groundY = ruinGroundHeightAt(px, pz);
      const pillarGroup = new THREE.Group();
      pillarGroup.position.set(px, groundY, pz);

      const isBroken = (row + (side > 0 ? 1 : 0)) % 2 === 1;
      const shaftH = isBroken ? 4.4 + pillarRand() * 2.8 : 7.8 + pillarRand() * 2.2;

      // Part 1: Stepped stone plinth (grounded flush at y = 0)
      const plinth = new THREE.Mesh(plinthGeo, obsidianMat);
      plinth.position.y = 0.36;
      pillarGroup.add(plinth);

      // Part 2: Lower bronze collar ring
      const lowerCollar = new THREE.Mesh(collarGeo, antiqueGoldMat);
      lowerCollar.position.y = 0.88;
      pillarGroup.add(lowerCollar);

      // Part 3: Fluted octagonal weathered basalt shaft
      const shaftGeo = trackGeo(new THREE.CylinderGeometry(0.68, 0.78, shaftH, 8));
      const shaft = new THREE.Mesh(shaftGeo, basaltStoneMat);
      shaft.position.y = 0.95 + shaftH * 0.5;
      pillarGroup.add(shaft);

      // Part 4: Upper gilded rune collar
      const upperCollar = new THREE.Mesh(collarGeo, antiqueGoldMat);
      upperCollar.position.y = 0.95 + shaftH - 0.25;
      pillarGroup.add(upperCollar);

      // Part 5: Crown or levitating fractured stone capital
      const cap = new THREE.Mesh(capitalGeo, isBroken ? basaltStoneMat : obsidianMat);
      const capBaseY = 0.95 + shaftH + (isBroken ? 1.15 + pillarRand() * 0.65 : 0.28);
      cap.position.y = capBaseY;
      if (isBroken) {
        cap.rotation.set(
          (pillarRand() - 0.5) * 0.38,
          pillarRand() * Math.PI,
          (pillarRand() - 0.5) * 0.38,
        );
        floatingCaps.push({ mesh: cap, baseY: capBaseY, phase: row * 1.17 + side * 0.7 });
      }
      pillarGroup.add(cap);

      group.add(pillarGroup);
    }
  }

  // =========================================================================
  // 5) HERO CENTERPIECE: MONUMENTAL BOSS SANCTUARY ALTAR & ECLIPSE RINGS
  // =========================================================================
  const altarGroup = new THREE.Group();
  altarGroup.position.set(0, 0, -12.0);
  group.add(altarGroup);

  // 3-tier octagonal sanctuary dais
  const dais1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(10.8, 11.6, 0.52, 8)), obsidianMat);
  dais1.position.y = 0.26;
  altarGroup.add(dais1);

  const dais2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(8.2, 8.8, 0.44, 8)), basaltStoneMat);
  dais2.position.y = 0.74;
  altarGroup.add(dais2);

  const daisRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(8.35, 0.12, 10, 48)), antiqueGoldMat);
  daisRim.rotation.x = Math.PI / 2;
  daisRim.position.y = 0.98;
  altarGroup.add(daisRim);

  // Glowing inlaid sacred sigil plane on top of the dais (polygonOffset avoids Z-fighting)
  const sigilMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: sigilTex,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const sigilPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(15.2, 15.2)), sigilMat);
  sigilPlane.rotation.x = -Math.PI / 2;
  sigilPlane.position.y = 1.01;
  altarGroup.add(sigilPlane);

  // Twin sweeping beveled obsidian-gold sanctuary obelisk horns flanking the altar stele
  const hornShape = new THREE.Shape();
  hornShape.moveTo(0, 0);
  hornShape.lineTo(1.55, 0);
  hornShape.quadraticCurveTo(1.85, 5.2, 0.55, 11.4);
  hornShape.lineTo(-0.35, 11.8);
  hornShape.quadraticCurveTo(0.45, 5.4, 0, 0);
  const hornGeo = trackGeo(
    new THREE.ExtrudeGeometry(hornShape, {
      depth: 0.95,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.12,
      bevelSegments: 2,
    }),
  );
  hornGeo.translate(-0.6, 0, -0.475);

  for (const side of [-1, 1]) {
    const hornRig = new THREE.Group();
    hornRig.position.set(side * 5.2, 0.96, -0.9);
    hornRig.scale.x = side;
    const hornMesh = new THREE.Mesh(hornGeo, obsidianMat);
    hornRig.add(hornMesh);

    const hornTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 9.6, 0.22)), emissiveGoldMat);
    hornTrim.position.set(0.32, 5.4, 0.54);
    hornTrim.rotation.z = 0.08;
    hornRig.add(hornTrim);
    altarGroup.add(hornRig);
  }

  // Central Framed Sanctuary Relief Monolith (ch1boss.png -> boss.jpg in Act V!)
  const steleFrame = new THREE.Group();
  steleFrame.position.set(0, 5.35, -0.5);
  altarGroup.add(steleFrame);

  const steleBacking = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.1, 4.95, 0.55)), obsidianMat);
  steleBacking.position.z = -0.32;
  steleFrame.add(steleBacking);

  // Gilded architectural bevel trim around the relief
  const topBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.5, 0.26, 0.72)), antiqueGoldMat);
  topBar.position.set(0, 2.55, -0.18);
  steleFrame.add(topBar);
  const botBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.5, 0.30, 0.78)), antiqueGoldMat);
  botBar.position.set(0, -2.55, -0.18);
  steleFrame.add(botBar);
  for (const side of [-1, 1]) {
    const sideBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 5.3, 0.72)), antiqueGoldMat);
    sideBar.position.set(side * 4.12, 0, -0.18);
    steleFrame.add(sideBar);
  }

  // Custom single-draw-call shader blending ch1boss -> boss.jpg + Act IV monochrome + K6 flash!
  const reliefUniforms = {
    uTexBase: { value: fallbackDarkTex as THREE.Texture },
    uTexBoss: { value: fallbackDarkTex as THREE.Texture },
    uBossMix: { value: 0 },
    uMonochrome: { value: 0 },
    uFlash: { value: 0 },
    uGlitch: { value: 0 },
    uTime: { value: 0 },
  };
  const reliefMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: reliefUniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D uTexBase;
        uniform sampler2D uTexBoss;
        uniform float uBossMix;
        uniform float uMonochrome;
        uniform float uFlash;
        uniform float uGlitch;
        uniform float uTime;

        void main() {
          vec2 uv = vUv;
          // Subtle beat-snapped horizontal glitch slice offset on M6 triggers
          float slice = floor(uv.y * 28.0);
          float n = fract(sin(slice * 127.1 + floor(uTime * 24.0) * 311.7) * 43758.5453);
          uv.x += (n - 0.5) * uGlitch * 0.045;

          float split = uGlitch * 0.008 + uFlash * 0.006;
          vec3 baseCol = vec3(
            texture2D(uTexBase, uv + vec2(split, 0.0)).r,
            texture2D(uTexBase, uv).g,
            texture2D(uTexBase, uv - vec2(split, 0.0)).b
          );
          vec3 bossCol = vec3(
            texture2D(uTexBoss, uv + vec2(split, 0.0)).r,
            texture2D(uTexBoss, uv).g,
            texture2D(uTexBoss, uv - vec2(split, 0.0)).b
          );

          vec3 col = mix(baseCol, bossCol, uBossMix);
          float luma = dot(col, vec3(0.299, 0.587, 0.114));
          col = mix(col, vec3(luma), uMonochrome);
          col *= (1.06 + uFlash * 0.42);

          // Soft engraved edge vignette inside the bronze frame
          vec2 edge = abs(vUv - 0.5) * 2.0;
          float vig = 1.0 - smoothstep(0.84, 1.02, max(edge.x, edge.y)) * 0.45;
          gl_FragColor = vec4(col * vig, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  const reliefMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.65, 4.52)), reliefMat);
  reliefMesh.position.z = 0.02;
  steleFrame.add(reliefMesh);

  // 3 Concentric Rotating Sacred Eclipse Astrolabe Rings behind the Altar
  const eclipseRig = new THREE.Group();
  eclipseRig.position.set(0, 6.4, -2.4);
  altarGroup.add(eclipseRig);

  const ringOuter = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(6.8, 0.13, 12, 64)), antiqueGoldMat);
  const ringMid = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(5.3, 0.10, 12, 56)), emissiveGoldMat);
  const ringInner = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(3.8, 0.08, 10, 48)), antiqueGoldMat);
  eclipseRig.add(ringOuter, ringMid, ringInner);

  // Interactive Boss Altar Sanctuary Lightning Arcs (6 bolts x 10 segments, zero-GC in-place buffer)
  const LIGHTNING_BOLTS = 6;
  const LIGHTNING_SEGS = 10;
  const lightningPositions = new Float32Array(LIGHTNING_BOLTS * LIGHTNING_SEGS * 2 * 3);
  const lightningGeo = trackGeo(new THREE.BufferGeometry());
  const lightningPosAttr = new THREE.BufferAttribute(lightningPositions, 3);
  lightningGeo.setAttribute('position', lightningPosAttr);
  const lightningMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0xffe6a8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const lightningSegments = new THREE.LineSegments(lightningGeo, lightningMat);
  lightningSegments.frustumCulled = false;
  lightningSegments.visible = false;
  altarGroup.add(lightningSegments);

  // Expanding Interactive Shockwave Rune Ring rippling across the Sanctuary Dais on click/surge
  const shockRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffd98a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const shockRingMesh = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.86, 1.0, 64)), shockRingMat);
  shockRingMesh.rotation.x = -Math.PI / 2;
  shockRingMesh.position.y = 1.08;
  shockRingMesh.visible = false;
  altarGroup.add(shockRingMesh);

  // Floating 3D "BE AFRAID. / CHILD OF MAN." cut-in banner (visible ONLY at 45.94s..46.63s)
  const childOfManMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: childOfManTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const childOfManBanner = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(9.6, 3.6)), childOfManMat);
  childOfManBanner.position.set(0, 5.2, -5.6);
  childOfManBanner.visible = false;
  group.add(childOfManBanner);

  // =========================================================================
  // 6) INSTANCED BASALT CANYON CRAGS (48) & LEVITATING RUIN SHARDS (56)
  // =========================================================================
  const CRAG_COUNT = 48;
  const cragGeo = trackGeo(new THREE.DodecahedronGeometry(1.4, 0));
  const cragsInstanced = new THREE.InstancedMesh(cragGeo, cragRockMat, CRAG_COUNT);
  const cragRand = seededRand(88712);
  const _dummy = new THREE.Object3D();
  const _tmpColor = new THREE.Color();

  for (let i = 0; i < CRAG_COUNT; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (12.5 + cragRand() * 28.0);
    const z = -34.0 + cragRand() * 64.0;
    const gy = ruinGroundHeightAt(x, z);
    const sx = 0.85 + cragRand() * 2.2;
    const sy = 0.9 + cragRand() * 3.1;
    const sz = 0.85 + cragRand() * 2.2;
    _dummy.position.set(x, gy + sy * 0.42, z);
    _dummy.rotation.set(cragRand() * 0.5, cragRand() * Math.PI * 2, cragRand() * 0.5);
    _dummy.scale.set(sx, sy, sz);
    _dummy.updateMatrix();
    cragsInstanced.setMatrixAt(i, _dummy.matrix);

    const shade = 0.78 + cragRand() * 0.36;
    _tmpColor.setRGB(shade, shade * 0.94, shade * 0.92);
    cragsInstanced.setColorAt(i, _tmpColor);
  }
  cragsInstanced.instanceMatrix.needsUpdate = true;
  if (cragsInstanced.instanceColor) cragsInstanced.instanceColor.needsUpdate = true;
  cragsInstanced.computeBoundingSphere();
  group.add(cragsInstanced);

  const SHARD_COUNT = 56;
  const shardGeo = trackGeo(new THREE.OctahedronGeometry(0.42, 0));
  const shardMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x262028,
      emissive: new THREE.Color(0xc88d3e),
      emissiveIntensity: 0.45,
      roughness: 0.36,
      metalness: 0.72,
      flatShading: true,
    }),
  );
  const shardsInstanced = new THREE.InstancedMesh(shardGeo, shardMat, SHARD_COUNT);
  shardsInstanced.frustumCulled = false;

  interface ShardOrbitMeta {
    angle: number;
    radius: number;
    baseY: number;
    speed: number;
    scale: number;
    bobPhase: number;
  }
  const shardMetas: ShardOrbitMeta[] = [];
  const shardRand = seededRand(51753);
  for (let i = 0; i < SHARD_COUNT; i++) {
    shardMetas.push({
      angle: shardRand() * Math.PI * 2,
      radius: 7.2 + shardRand() * 14.5,
      baseY: 2.2 + shardRand() * 11.5,
      speed: (0.08 + shardRand() * 0.16) * (i % 2 === 0 ? 1 : -1),
      scale: 0.55 + shardRand() * 1.25,
      bobPhase: shardRand() * Math.PI * 2,
    });
  }
  group.add(shardsInstanced);

  // =========================================================================
  // 7) ASCENDING GOLDEN LIGHT BEAMS (24) & FLOATING EMBER ASH MOTES (220)
  // =========================================================================
  const BEAM_COUNT = 24;
  const beamGeo = trackGeo(new THREE.PlaneGeometry(1.15, 22.0));
  const beamMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: fallbackBeamTex,
      color: 0xffd082,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const beamsInstanced = new THREE.InstancedMesh(beamGeo, beamMat, BEAM_COUNT);
  beamsInstanced.frustumCulled = false;

  interface BeamMeta {
    x: number;
    z: number;
    baseY: number;
    speed: number;
    phase: number;
    scaleX: number;
    rotY: number;
  }
  const beamMetas: BeamMeta[] = [];
  const beamRand = seededRand(61750);
  for (let i = 0; i < BEAM_COUNT; i++) {
    const a = (i / BEAM_COUNT) * Math.PI * 2;
    const r = 9.5 + beamRand() * 13.5;
    beamMetas.push({
      x: Math.cos(a) * r,
      z: -12.0 + Math.sin(a) * r,
      baseY: 4.5 + beamRand() * 6.5,
      speed: 2.4 + beamRand() * 3.8,
      phase: beamRand() * 20,
      scaleX: 0.65 + beamRand() * 1.15,
      rotY: a + Math.PI * 0.5,
    });
  }
  group.add(beamsInstanced);

  const EMBER_COUNT = 220;
  const emberPositions = new Float32Array(EMBER_COUNT * 3);
  const emberSpeeds = new Float32Array(EMBER_COUNT);
  const emberRand = seededRand(22175);
  for (let i = 0; i < EMBER_COUNT; i++) {
    emberPositions[i * 3] = (emberRand() - 0.5) * 44;
    emberPositions[i * 3 + 1] = emberRand() * 18;
    emberPositions[i * 3 + 2] = -26 + emberRand() * 52;
    emberSpeeds[i] = 0.75 + emberRand() * 1.65;
  }
  const emberGeo = trackGeo(new THREE.BufferGeometry());
  const emberPosAttr = new THREE.BufferAttribute(emberPositions, 3);
  emberGeo.setAttribute('position', emberPosAttr);
  const emberMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xffcf7a,
      size: 0.22,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    }),
  );
  const emberPoints = new THREE.Points(emberGeo, emberMat);
  emberPoints.frustumCulled = false;
  group.add(emberPoints);

  // =========================================================================
  // 8) SANCTUARY LIGHTING RIG (WARM GOLD KEY + PULSING ALTAR + COOL FILL)
  // =========================================================================
  const ruinHemi = new THREE.HemisphereLight(0x8894b8, 0x261610, 0.95);
  group.add(ruinHemi);

  const ruinKey = new THREE.DirectionalLight(0xffcb88, 2.0);
  ruinKey.position.set(12, 22, 14);
  group.add(ruinKey);

  const altarLight = new THREE.PointLight(0xffaa44, 16.0, 44, 1.35);
  altarLight.position.set(0, 6.5, -8.5);
  group.add(altarLight);

  // Zero-GC animation state
  let ringAngle = 0;
  let shardClock = 0;
  const _warmGoldCol = new THREE.Color(0xffb84d);
  const _monoAshCol = new THREE.Color(0xc8d2de);
  const _whiteCol = new THREE.Color(0xffffff);
  const _workCol = new THREE.Color();

  return {
    group,
    update(dt: number, input: IntroToRuin3DUpdateInput): IntroToRuin3DState {
      if (!ruinTexturesRequested) {
        ruinTexturesRequested = true;
        loadTexture('./media/introtoruin/ch1boss.png', (tex) => {
          reliefUniforms.uTexBase.value = tex;
        });
        loadTexture('./media/introtoruin/boss.jpg', (tex) => {
          reliefUniforms.uTexBoss.value = tex;
        });
        loadTexture('./media/introtoruin/golden.png', (tex) => {
          beamMat.map = tex;
          beamMat.needsUpdate = true;
        });
      }

      const safeDt = Math.min(0.05, Math.max(0.001, dt));
      const altarSurge = Math.min(1, Math.max(0, input.altarSurge ?? 0));
      const surgeWave = Math.min(1, Math.max(0, input.surgePulseWave ?? 0));
      const st = computeIntroToRuin3DState({
        songTimeSec: input.songTimeSec,
        bass: input.bass,
        playing: input.playing,
        altarSurge,
      });

      ringAngle += safeDt * st.ringSpinSpeed;
      shardClock += safeDt * st.emberSpeed;

      // 1. Update Sky Dome & Boss Relief Monolith shaders
      skyUniforms.uTime.value = input.timeSec;
      skyUniforms.uMonochrome.value = st.monochromeFactor;
      skyUniforms.uFlash.value = st.flashImpulse;
      skyUniforms.uBossAwake.value = st.bossAwakening;

      reliefUniforms.uBossMix.value = st.bossAwakening;
      reliefUniforms.uMonochrome.value = st.monochromeFactor;
      reliefUniforms.uFlash.value = st.flashImpulse;
      reliefUniforms.uGlitch.value = st.glitchPulse;
      reliefUniforms.uTime.value = input.timeSec;

      // 2. Rotate Sacred Eclipse Rings
      ringOuter.rotation.z = ringAngle * 0.42;
      ringOuter.rotation.x = Math.sin(ringAngle * 0.25) * 0.22;
      ringMid.rotation.z = -ringAngle * 0.68;
      ringMid.rotation.y = Math.cos(ringAngle * 0.31) * 0.34;
      ringInner.rotation.z = ringAngle * 1.05;
      ringInner.rotation.x = Math.cos(ringAngle * 0.4) * 0.28;

      const haloScale =
        1 + input.bass * 0.07 + st.flashImpulse * 0.10 + st.bossAwakening * 0.12 + altarSurge * 0.16;
      eclipseRig.scale.setScalar(haloScale);

      // 2b. Interactive Sanctuary Lightning Arcs & Shockwave Rune Ring
      const lightningStrength = Math.max(altarSurge, st.flashImpulse > 0.52 ? (st.flashImpulse - 0.45) * 1.25 : 0);
      if (lightningStrength > 0.04) {
        lightningSegments.visible = true;
        fillAltarLightningPositions(
          lightningPositions,
          LIGHTNING_BOLTS,
          LIGHTNING_SEGS,
          input.timeSec,
          lightningStrength,
        );
        lightningPosAttr.needsUpdate = true;
        _workCol.copy(_warmGoldCol).lerp(_monoAshCol, st.monochromeFactor);
        lightningMat.color.copy(_workCol).lerp(_whiteCol, 0.45);
        lightningMat.opacity = Math.min(0.95, 0.28 + lightningStrength * 0.72);
      } else {
        lightningSegments.visible = false;
      }

      if (surgeWave > 0.005 && surgeWave < 0.995) {
        shockRingMesh.visible = true;
        const eased = 1 - Math.pow(1 - surgeWave, 2.2);
        const radius = 2.4 + eased * 18.5;
        shockRingMesh.scale.set(radius, radius, 1);
        shockRingMesh.rotation.z = ringAngle * 0.6;
        _workCol.copy(_warmGoldCol).lerp(_monoAshCol, st.monochromeFactor);
        shockRingMat.color.copy(_workCol);
        shockRingMat.opacity = (1 - surgeWave) * 0.82;
      } else {
        shockRingMesh.visible = false;
      }

      // 3. Rotate Sanctuary Sigil & levitate broken pillar capitals
      sigilPlane.rotation.z = ringAngle * 0.18;
      sigilMat.opacity = Math.min(1, 0.52 + st.beamIntensity * 0.32 + altarSurge * 0.26);

      for (let i = 0; i < floatingCaps.length; i++) {
        const cap = floatingCaps[i];
        cap.mesh.position.y = cap.baseY + Math.sin(input.timeSec * 1.45 + cap.phase) * (0.28 + altarSurge * 0.24);
        cap.mesh.rotation.y += safeDt * (0.22 + altarSurge * 0.85);
      }

      // 4. "BE AFRAID. / CHILD OF MAN." 3D cut-in banner
      childOfManBanner.visible = st.showChildOfMan;
      if (st.showChildOfMan) {
        childOfManMat.opacity = 0.96;
        const pulse = 1 + Math.sin(input.timeSec * 36) * 0.03;
        childOfManBanner.scale.setScalar(pulse);
      }

      // 5. Update Instanced Levitating Ruin Shards
      const shardCountActive = Math.max(16, Math.round(SHARD_COUNT * Math.min(1, input.particleScale)));
      shardsInstanced.count = shardCountActive;
      for (let i = 0; i < shardCountActive; i++) {
        const m = shardMetas[i];
        const a = m.angle + shardClock * m.speed;
        const rad = m.radius + st.flashImpulse * 1.15 + altarSurge * 1.45;
        const y = m.baseY + Math.sin(shardClock * 1.2 + m.bobPhase) * 0.85 + altarSurge * 0.55;
        _dummy.position.set(Math.cos(a) * rad, y, -12.0 + Math.sin(a) * rad);
        _dummy.rotation.set(a * 0.9, shardClock * 0.7 + m.bobPhase, a * 0.5);
        _dummy.scale.setScalar(m.scale * (1 + input.bass * 0.18 + altarSurge * 0.24));
        _dummy.updateMatrix();
        shardsInstanced.setMatrixAt(i, _dummy.matrix);
      }
      shardsInstanced.instanceMatrix.needsUpdate = true;

      // 6. Update Ascending Golden Light Beams
      const activeBeams = Math.max(8, Math.round(BEAM_COUNT * Math.min(1, input.particleScale)));
      beamsInstanced.count = activeBeams;
      beamMat.opacity = Math.min(0.78, 0.14 + st.beamIntensity * 0.34);
      _workCol.copy(_warmGoldCol).lerp(_monoAshCol, st.monochromeFactor);
      beamMat.color.copy(_workCol);

      for (let i = 0; i < activeBeams; i++) {
        const b = beamMetas[i];
        const cycleY = ((input.timeSec * b.speed + b.phase) % 24) - 2;
        _dummy.position.set(b.x, b.baseY + cycleY * 0.45, b.z);
        _dummy.rotation.set(0, b.rotY, 0);
        _dummy.scale.set(b.scaleX, 0.75 + st.beamIntensity * 0.55, 1);
        _dummy.updateMatrix();
        beamsInstanced.setMatrixAt(i, _dummy.matrix);
      }
      beamsInstanced.instanceMatrix.needsUpdate = true;

      // 7. Update Floating Ember / Ash Particles
      for (let i = 0; i < EMBER_COUNT; i++) {
        let ey = emberPositions[i * 3 + 1] + safeDt * emberSpeeds[i] * st.emberSpeed * 1.65;
        if (ey > 19.0) ey = 0.2;
        emberPositions[i * 3 + 1] = ey;
        emberPositions[i * 3] += Math.sin(input.timeSec * 0.8 + i) * safeDt * 0.22;
      }
      emberPosAttr.needsUpdate = true;
      emberMat.color.copy(_workCol);
      emberMat.opacity = Math.min(0.92, 0.45 + st.beamIntensity * 0.30);

      // 8. Dynamic Sanctuary Lighting & Emissive Gold Energy
      emissiveGoldMat.emissive.copy(_workCol);
      emissiveGoldMat.emissiveIntensity = 1.15 + input.bass * 1.1 + st.flashImpulse * 1.4 + altarSurge * 1.35;
      shardMat.emissive.copy(_workCol);
      shardMat.emissiveIntensity = 0.35 + st.beamIntensity * 0.45;

      altarLight.color.copy(_workCol);
      altarLight.intensity =
        15.0 + input.bass * 12.0 + st.flashImpulse * 14.0 + st.bossAwakening * 8.0 + altarSurge * 18.0;
      ruinKey.color.copy(_warmGoldCol).lerp(_monoAshCol, st.monochromeFactor * 0.85);
      ruinKey.intensity = 2.2 + st.flashImpulse * 0.95 + altarSurge * 0.85;

      return st;
    },
    dispose() {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableTexs.forEach((t) => t.dispose());
    },
  };
}
