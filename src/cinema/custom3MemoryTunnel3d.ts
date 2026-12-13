import * as THREE from 'three';
import { PIANO_FLASHBACK_MEMORIES } from './pianoFlashbackReel';

export interface Custom3TunnelState {
  /** True while the Act V 3D Memory Tunnel or its 02:08 collapse singularity is visible */
  active: boolean;
  /** Smooth 0..1 overall tunnel intensity (0 before 91.43s, surges to 1 at 109.71s+) */
  intensity: number;
  /** Forward Z-axis velocity multiplier (units/sec) */
  velocity: number;
  /** 0..1 radial inward collapse right before the 128.00s dead-stop blackout */
  collapseProgress: number;
  /** 0..1 bright white singularity beam flash peaking at 128.00s and fading by 128.55s */
  singularityFlash: number;
}

export interface TunnelCardPose {
  x: number;
  y: number;
  z: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scale: number;
  opacity: number;
}

export interface Custom3MemoryTunnelHandle {
  group: THREE.Group;
  update: (
    dt: number,
    params: {
      songTimeSec: number;
      timeSec: number;
      active: boolean;
      impact: number;
      gateDim: number;
      accentColorHex: number;
      rimColorHex: number;
      cardScale?: number;
    },
  ) => Custom3TunnelState;
  dispose: () => void;
}

const TUNNEL_CARD_COUNT = 18;
const TUNNEL_Z_FAR = -0.85;
const TUNNEL_Z_NEAR = 5.65;
const TUNNEL_Z_SPAN = TUNNEL_Z_NEAR - TUNNEL_Z_FAR;

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / Math.max(0.0001, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Pure Act V 3D Memory Tunnel envelope solver locked to Binary Data's exact 210 BPM structure:
 * - Dormant before 91.43s (Acts I-IV stay cleanly focused on the curved Spatial Theater)
 * - 91.43s..109.71s (Overdrive I): bilateral 35mm cards glide past camera flanks
 * - 109.71s..127.42s (Max Velocity): high-velocity tunnel rush
 * - 127.42s..128.00s (Pre-Blackout Collapse): all cards pull radially into the center screen axis
 * - 128.00s..128.58s (Singularity Afterimage): crisp white horizontal core line collapsing to pure void
 */
export function computeCustom3TunnelState(songTimeSec: number): Custom3TunnelState {
  const t = Math.max(0, Number.isFinite(songTimeSec) ? songTimeSec : 0);
  if (t < 91.38 || t > 128.62) {
    return {
      active: false,
      intensity: 0,
      velocity: 0,
      collapseProgress: 0,
      singularityFlash: 0,
    };
  }

  // Smooth entrance at exact Bar 80 (91.43s), brief euphoric dip during 100.57..105.14s chord lift
  const enterFade = smoothstep(91.38, 92.35, t);
  const maxVelRamp = smoothstep(109.55, 110.4, t);
  const chordDip =
    t >= 100.4 && t <= 105.4
      ? 1 - 0.34 * Math.sin(clamp((t - 100.4) / 5.0, 0, 1) * Math.PI)
      : 1;

  // Radial collapse pulls the whole tunnel inward into a singularity right on the 128.00s dead-stop
  const collapseProgress = smoothstep(127.38, 128.0, t);
  const cardsFadeOut = t >= 128.0 ? 1 - smoothstep(128.0, 128.14, t) : 1;

  const intensity = clamp(enterFade * (0.62 + maxVelRamp * 0.38) * chordDip * cardsFadeOut, 0, 1);
  const velocity = (2.8 + maxVelRamp * 3.1) * chordDip * (1 - collapseProgress * 0.45);

  let singularityFlash = 0;
  if (t >= 127.78 && t <= 128.58) {
    if (t < 128.0) {
      singularityFlash = smoothstep(127.78, 128.0, t) * 0.92;
    } else {
      singularityFlash = Math.exp(-(t - 128.0) * 6.2);
    }
  }

  return {
    active: intensity > 0.004 || singularityFlash > 0.008,
    intensity,
    velocity,
    collapseProgress,
    singularityFlash: clamp(singularityFlash, 0, 1),
  };
}

/**
 * Pure deterministic bilateral tunnel pose for slot `index` (0..17).
 * Emerges cleanly in front of the curved cinema screen wings (`z = -0.85 -> +5.65`)
 * along left & right flanks (`|x| ~ 3.6..4.9`) so cards rush visibly past both sides without
 * obscuring the center screen, then converge radially onto `(0, 0.24, -0.75)` at `collapseProgress -> 1`.
 */
export function computeTunnelCardPose(
  slotIndex: number,
  scrollOffset: number,
  collapseProgress: number,
  impact: number,
  timeSec: number,
): TunnelCardPose {
  const safeIdx = Math.max(0, Math.floor(slotIndex));
  const frac = (((safeIdx / TUNNEL_CARD_COUNT) + scrollOffset) % 1 + 1) % 1;
  const zRaw = TUNNEL_Z_FAR + frac * TUNNEL_Z_SPAN;

  // Distribute symmetrically along left/right flanks inside the 45.5° camera frustum while clearing center screen
  const side = safeIdx % 2 === 0 ? -1 : 1;
  const ringAngle = (safeIdx * 2.399963) % (Math.PI * 2);
  const baseRadiusX = 3.72 + (safeIdx % 3) * 0.48;
  const baseRadiusY = 1.62 + ((safeIdx * 7) % 4) * 0.32;

  const xRaw = side * (baseRadiusX + Math.sin(ringAngle + timeSec * 0.45) * 0.28);
  const yRaw = 0.24 + Math.cos(ringAngle + timeSec * 0.35) * baseRadiusY;

  const col = clamp(collapseProgress, 0, 1);
  const colEase = col * col * (3 - 2 * col);
  const x = xRaw * (1 - colEase);
  const y = 0.24 + (yRaw - 0.24) * (1 - colEase);
  const z = zRaw + (-0.75 - zRaw) * colEase * 0.88;

  // Inward cant toward viewer so each card's +Z face showcases its 35mm memory artwork cleanly
  const rotY = -side * (0.44 + Math.sin(safeIdx * 1.7 + timeSec * 0.5) * 0.08) * (1 - colEase);
  const rotX = ((yRaw - 0.24) * -0.055) * (1 - colEase);
  const rotZ = (side * 0.07 * Math.cos(safeIdx * 1.3 + timeSec * 0.7)) * (1 - colEase);

  // Smooth fade-in emerging from screen horizon and fade-out right before passing camera lens
  const farFade = smoothstep(0.0, 0.14, frac);
  const nearFade = 1 - smoothstep(0.82, 1.0, frac);
  const scale = (0.82 + (safeIdx % 4) * 0.09 + clamp(impact, 0, 1) * 0.10) * (1 - colEase * 0.72);
  const opacity = clamp(farFade * nearFade * (1 - colEase * 0.35), 0, 1);

  return { x, y, z, rotX, rotY, rotZ, scale, opacity };
}

/**
 * Three.js Act V 3D Memory Tunnel for Ep.Custom 3 ("Binary Data"):
 * 18 pooled 35mm framed archival photo cards rushing bilaterally past the camera during Act V Overdrive
 * (01:31.43 -> 02:08.00), collapsing radially into a crisp white singularity beam at the 02:08.00 blackout.
 * Lazy-loads textures ONLY when Ep.Custom 3 approaches Act V (zero overhead on other tracks).
 */
export function createCustom3MemoryTunnel3D(
  loadTexture: (url: string) => THREE.Texture,
): Custom3MemoryTunnelHandle {
  const group = new THREE.Group();
  group.name = 'Custom3MemoryTunnel3D';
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

  const CARD_W = 1.82;
  const CARD_H = 1.06;
  const frameGeo = tGeo(new THREE.PlaneGeometry(CARD_W + 0.14, CARD_H + 0.22));
  const photoGeo = tGeo(new THREE.PlaneGeometry(CARD_W, CARD_H));
  const rimGeo = tGeo(new THREE.EdgesGeometry(new THREE.PlaneGeometry(CARD_W + 0.14, CARD_H + 0.22)));

  interface TunnelSlot {
    root: THREE.Group;
    frameMat: THREE.MeshBasicMaterial;
    photoMat: THREE.MeshBasicMaterial;
    rimMat: THREE.LineBasicMaterial;
    memoryUrl: string;
    pendingTex: THREE.Texture | null;
    texReady: boolean;
  }

  const slots: TunnelSlot[] = [];
  for (let i = 0; i < TUNNEL_CARD_COUNT; i++) {
    const memIdx = (i * 5 + 3) % PIANO_FLASHBACK_MEMORIES.length;
    const memoryUrl = PIANO_FLASHBACK_MEMORIES[memIdx];

    const root = new THREE.Group();
    const frameMat = tMat(
      new THREE.MeshBasicMaterial({
        color: 0x1a132c,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        toneMapped: false,
        fog: false,
        depthWrite: false,
      }),
    );
    const frameMesh = new THREE.Mesh(frameGeo, frameMat);
    frameMesh.position.y = -0.035;
    frameMesh.renderOrder = 4;

    const photoMat = tMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        toneMapped: false,
        fog: false,
        depthWrite: false,
      }),
    );
    const photoMesh = new THREE.Mesh(photoGeo, photoMat);
    photoMesh.position.z = 0.016;
    photoMesh.renderOrder = 5;

    const rimMat = tMat(
      new THREE.LineBasicMaterial({
        color: 0xff7ad9,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        fog: false,
        depthWrite: false,
      }),
    );
    const rimLine = new THREE.LineSegments(rimGeo, rimMat);
    rimLine.position.set(0, -0.035, 0.022);
    rimLine.renderOrder = 6;

    root.add(frameMesh, photoMesh, rimLine);
    group.add(root);
    slots.push({
      root,
      frameMat,
      photoMat,
      rimMat,
      memoryUrl,
      pendingTex: null,
      texReady: false,
    });
  }

  // Center singularity light-beam for the 02:08.00 dead-stop blackout collapse
  const beamGeo = tGeo(new THREE.PlaneGeometry(11.8, 0.16));
  const beamMat = tMat(
    new THREE.MeshBasicMaterial({
      color: 0xfaf6ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    }),
  );
  const singularityBeam = new THREE.Mesh(beamGeo, beamMat);
  singularityBeam.position.set(0, 0.24, -0.72);
  singularityBeam.renderOrder = 9;
  singularityBeam.visible = false;
  group.add(singularityBeam);

  let texturesQueued = false;
  let scrollAccumulator = 0;
  let lastSongT = -1;
  const _cAccent = new THREE.Color(0xff7ad9);
  const _cRim = new THREE.Color(0x98f2ff);
  const _cFallbackTint = new THREE.Color(0x3a2658);

  const ensureTextures = () => {
    if (texturesQueued) return;
    texturesQueued = true;
    for (const s of slots) {
      const tex = loadTexture(s.memoryUrl);
      tex.colorSpace = THREE.SRGBColorSpace;
      s.pendingTex = tex;
    }
  };

  const update = (
    dt: number,
    params: {
      songTimeSec: number;
      timeSec: number;
      active: boolean;
      impact: number;
      gateDim: number;
      accentColorHex: number;
      rimColorHex: number;
      cardScale?: number;
    },
  ): Custom3TunnelState => {
    if (!params.active) {
      group.visible = false;
      singularityBeam.visible = false;
      lastSongT = -1;
      return {
        active: false,
        intensity: 0,
        velocity: 0,
        collapseProgress: 0,
        singularityFlash: 0,
      };
    }

    // Pre-warm textures softly 2 seconds before Act V starts so frame 0 at 91.43s is instant
    if (params.songTimeSec >= 89.2 && params.songTimeSec <= 128.6) {
      ensureTextures();
    }

    const st = computeCustom3TunnelState(params.songTimeSec);
    group.visible = st.active;
    if (!st.active) {
      singularityBeam.visible = false;
      lastSongT = params.songTimeSec;
      return st;
    }

    // Handle seeks deterministically so tunnel phase stays musical when scrubbing
    if (lastSongT < 0 || Math.abs(params.songTimeSec - lastSongT) > 1.2) {
      scrollAccumulator = ((params.songTimeSec - 91.43) * 0.22) % 1;
    } else {
      scrollAccumulator = (scrollAccumulator + (dt * st.velocity) / TUNNEL_Z_SPAN) % 1;
    }
    lastSongT = params.songTimeSec;

    _cAccent.setHex(params.accentColorHex);
    _cRim.setHex(params.rimColorHex);
    const gateMult = 1 - clamp(params.gateDim, 0, 1) * 0.85;
    const scaleBoost = clamp(params.cardScale ?? 1, 0.5, 1.35);

    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      // Bind map ONLY once image has decoded so WebGL never samples an uninitialized 1x1 black placeholder
      if (!slot.texReady && slot.pendingTex) {
        const img = slot.pendingTex.image as { naturalWidth?: number; width?: number } | undefined;
        if (img && (img.naturalWidth || img.width)) {
          slot.photoMat.map = slot.pendingTex;
          slot.photoMat.color.setHex(0xffffff);
          slot.photoMat.needsUpdate = true;
          slot.texReady = true;
        }
      }

      const pose = computeTunnelCardPose(
        i,
        scrollAccumulator,
        st.collapseProgress,
        params.impact,
        params.timeSec,
      );
      const visAlpha = pose.opacity * st.intensity * gateMult;
      slot.root.visible = visAlpha > 0.01;
      if (!slot.root.visible) continue;

      slot.root.position.set(pose.x, pose.y, pose.z);
      slot.root.rotation.set(pose.rotX, pose.rotY, pose.rotZ);
      slot.root.scale.setScalar(pose.scale * scaleBoost);

      slot.frameMat.opacity = clamp(visAlpha * 0.82, 0, 0.86);
      if (slot.texReady) {
        slot.photoMat.opacity = clamp(visAlpha * 0.96, 0, 0.98);
      } else {
        slot.photoMat.color.copy(_cFallbackTint).lerp(i % 2 === 0 ? _cAccent : _cRim, 0.35);
        slot.photoMat.opacity = clamp(visAlpha * 0.42, 0, 0.5);
      }
      slot.rimMat.color.copy(i % 2 === 0 ? _cAccent : _cRim);
      slot.rimMat.opacity = clamp(visAlpha * (0.68 + params.impact * 0.32), 0, 0.98);
    }

    // Singularity horizontal light beam at 127.78..128.58s
    if (st.singularityFlash > 0.01) {
      singularityBeam.visible = true;
      const postAge = Math.max(0, params.songTimeSec - 128.0);
      const widthScale = params.songTimeSec < 128.0
        ? 0.25 + st.collapseProgress * 0.85
        : Math.max(0.03, Math.exp(-postAge * 3.2));
      const heightScale = params.songTimeSec < 128.0
        ? 0.65 + st.singularityFlash * 1.4
        : Math.max(0.18, Math.exp(-postAge * 5.0) * 1.8);
      singularityBeam.scale.set(widthScale, heightScale, 1);
      beamMat.opacity = clamp(st.singularityFlash * 0.95, 0, 1);
    } else {
      singularityBeam.visible = false;
    }

    return st;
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
