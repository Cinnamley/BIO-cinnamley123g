import { computeActCameraBlocking, computeVolumetricSweep } from './director';
import { clamp, mulberry32 } from './trackCatalog';

export interface Parallax3DDeps {
  signal: AbortSignal;
  getViewport: () => { vw: number; vh: number };
  bioCard3d: HTMLElement;
  btnGyro: HTMLElement;
  btnZero: HTMLElement;
  gateSensText: HTMLElement | null;
}

interface DeviceOrientationEventWithPerm {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

/* ======================================================================
   4-LAYER 3D PARALLAX CAMERA RIG + MOBILE GYROSCOPE (Parallax3D)
   ====================================================================== */
export class Parallax3D {
  enabled = true;
  source: 'mouse' | 'gyro' | 'off' = 'mouse';
  gyroSupported: boolean;
  needsIOSPerm: boolean;
  gyroListening = false;
  hasGyroSample = false;

  calibrated = false;
  baseBeta = 45;
  baseGamma = 0;
  rawBeta = 45;
  rawGamma = 0;

  targetX = 0;
  targetY = 0;
  lastMouseMs = 0;

  px = 0;
  vx = 0;
  py = 0;
  vy = 0;
  rotX = 0;
  vRotX = 0;
  rotY = 0;
  vRotY = 0;
  roll = 0;
  vRoll = 0;

  joltX = 0;
  joltY = 0;

  private deps: Parallax3DDeps;

  constructor(deps: Parallax3DDeps) {
    this.deps = deps;
    const doe = typeof window !== 'undefined'
      ? (window.DeviceOrientationEvent as unknown as DeviceOrientationEventWithPerm | undefined)
      : undefined;
    this.gyroSupported = typeof doe !== 'undefined';
    this.needsIOSPerm = this.gyroSupported && typeof doe?.requestPermission === 'function';

    this._onOrientation = this._onOrientation.bind(this);
    this._onMouseMove = this._onMouseMove.bind(this);
    this._onMouseLeave = this._onMouseLeave.bind(this);
    this._onTouchMove = this._onTouchMove.bind(this);
    this._onTouchEnd = this._onTouchEnd.bind(this);

    const { signal, gateSensText } = deps;
    window.addEventListener('mousemove', this._onMouseMove, { passive: true, signal });
    window.addEventListener('mouseleave', this._onMouseLeave, { passive: true, signal });
    window.addEventListener('pointermove', this._onTouchMove, { passive: true, signal });
    window.addEventListener('pointerup', this._onTouchEnd, { passive: true, signal });
    window.addEventListener('pointercancel', this._onTouchEnd, { passive: true, signal });

    if (this.gyroSupported && !this.needsIOSPerm) {
      this.attachGyroListener();
    }

    window.addEventListener('orientationchange', () => {
      if (this.hasGyroSample) this.calibrated = false;
    }, { signal });

    if (gateSensText) {
      gateSensText.textContent = this.gyroSupported ? 'gyro ready' : '3d mouse';
    }
  }

  getScreenAngle(): number {
    if (window.screen && window.screen.orientation && typeof window.screen.orientation.angle === 'number') {
      return window.screen.orientation.angle;
    }
    const legacy = (window as unknown as { orientation?: number }).orientation;
    return typeof legacy === 'number' ? legacy : 0;
  }

  attachGyroListener() {
    if (this.gyroListening || !this.gyroSupported) return;
    window.addEventListener('deviceorientation', this._onOrientation, { capture: true, signal: this.deps.signal });
    this.gyroListening = true;
  }

  async requestGyroPermission(): Promise<boolean> {
    if (!this.gyroSupported) return false;
    try {
      const doe = window.DeviceOrientationEvent as unknown as DeviceOrientationEventWithPerm;
      if (this.needsIOSPerm && typeof doe.requestPermission === 'function') {
        const res = await doe.requestPermission();
        if (res === 'granted') {
          this.attachGyroListener();
          this.enabled = true;
          this.source = 'gyro';
          this.calibrated = false;
          this.updateUI();
          return true;
        }
        return false;
      } else {
        this.attachGyroListener();
        this.enabled = true;
        this.calibrated = false;
        this.updateUI();
        return true;
      }
    } catch (_) {
      return false;
    }
  }

  recalibrate() {
    if (this.hasGyroSample) {
      this.baseBeta = this.rawBeta;
      this.baseGamma = this.rawGamma;
      this.calibrated = true;
    } else {
      this.calibrated = false;
      this.targetX = 0;
      this.targetY = 0;
    }
    this.deps.btnZero.classList.add('calibrated-flash');
    setTimeout(() => this.deps.btnZero.classList.remove('calibrated-flash'), 420);
  }

  async toggleMode() {
    if (this.needsIOSPerm && !this.gyroListening && this.enabled) {
      const granted = await this.requestGyroPermission();
      if (granted) return;
    }
    if (!this.enabled) {
      this.enabled = true;
      this.source = this.hasGyroSample ? 'gyro' : 'mouse';
      this.calibrated = false;
    } else if (this.source === 'gyro') {
      this.source = 'mouse';
    } else {
      this.enabled = false;
      this.targetX = 0;
      this.targetY = 0;
    }
    this.updateUI();
  }

  _onOrientation(e: DeviceOrientationEvent) {
    if (typeof e.beta !== 'number' || typeof e.gamma !== 'number' || isNaN(e.beta) || isNaN(e.gamma)) {
      return;
    }
    this.hasGyroSample = true;
    this.rawBeta = e.beta;
    this.rawGamma = e.gamma;

    if (this.enabled && this.source !== 'gyro') {
      this.source = 'gyro';
      this.updateUI();
    }

    if (!this.calibrated) {
      this.baseBeta = clamp(e.beta, -75, 85);
      this.baseGamma = clamp(e.gamma, -60, 60);
      this.calibrated = true;
    }

    if (!this.enabled || this.source !== 'gyro') return;

    let dGamma = e.gamma - this.baseGamma;
    let dBeta = e.beta - this.baseBeta;
    if (dGamma > 90) dGamma -= 180;
    if (dGamma < -90) dGamma += 180;

    const angle = this.getScreenAngle();
    let sx = dGamma;
    let sy = dBeta;
    if (angle === 90) {
      sx = dBeta;
      sy = -dGamma;
    } else if (angle === -90 || angle === 270) {
      sx = -dBeta;
      sy = dGamma;
    } else if (angle === 180) {
      sx = -dGamma;
      sy = -dBeta;
    }

    this.targetX = clamp(sx / 26, -1, 1);
    this.targetY = clamp(sy / 26, -1, 1);
  }

  _onMouseMove(e: MouseEvent) {
    if (!this.enabled) return;
    if (this.source === 'gyro' && this.hasGyroSample) return;
    this.source = 'mouse';
    this.lastMouseMs = performance.now();
    const { vw, vh } = this.deps.getViewport();
    const nx = ((e.clientX / Math.max(1, vw)) - 0.5) * 2;
    const ny = ((e.clientY / Math.max(1, vh)) - 0.5) * 2;
    this.targetX = clamp(nx, -1, 1);
    this.targetY = clamp(ny, -1, 1);
  }

  _onMouseLeave() {
    if (this.source === 'mouse') {
      this.targetX = 0;
      this.targetY = 0;
    }
  }

  _onTouchMove(e: PointerEvent) {
    if (!this.enabled || e.pointerType !== 'touch') return;
    if (this.source === 'gyro' && this.hasGyroSample) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest && target.closest('.bottom-dock, .transcript-drawer')) return;
    this.source = 'mouse';
    this.lastMouseMs = performance.now();
    const { vw, vh } = this.deps.getViewport();
    const nx = ((e.clientX / Math.max(1, vw)) - 0.5) * 2;
    const ny = ((e.clientY / Math.max(1, vh)) - 0.5) * 2;
    this.targetX = clamp(nx * 1.15, -1, 1);
    this.targetY = clamp(ny * 1.15, -1, 1);
  }

  _onTouchEnd(e: PointerEvent) {
    if (e.pointerType === 'touch' && this.source === 'mouse') {
      this.targetX = 0;
      this.targetY = 0;
    }
  }

  impulseJolt(_intensity?: number) {
    // Disabled: keep card & 2.5D parallax smooth with zero sudden jolt or rotation slam
  }

  private lastCardTransform = '';
  private lastSheenX = '';
  private lastSheenY = '';
  private lastFoilAng = '';

  update(dt: number, nowMs: number, skipCardDom = false) {
    // Gentle ambient carousel drift on desktop when mouse is idle
    let idleX = 0;
    let idleY = 0;
    if (this.enabled && this.source === 'mouse' && (nowMs - this.lastMouseMs > 2800)) {
      const s = nowMs * 0.00055;
      idleX = Math.sin(s) * 0.20;
      idleY = Math.cos(s * 0.78) * 0.14;
    }

    const tx = this.enabled ? clamp(this.targetX + idleX + this.joltX, -1.35, 1.35) : 0;
    const ty = this.enabled ? clamp(this.targetY + idleY + this.joltY, -1.35, 1.35) : 0;

    this.joltX *= Math.pow(0.002, dt);
    this.joltY *= Math.pow(0.002, dt);

    const k = 42;
    const c = 2 * Math.sqrt(k) * 0.96;

    const step = (val: number, vel: number, goal: number): [number, number] => {
      const acc = (goal - val) * k - vel * c;
      const nv = vel + acc * dt;
      return [val + nv * dt, nv];
    };

    const maxDeg = this.source === 'gyro' ? 12.5 : 10.2;
    [this.px, this.vx] = step(this.px, this.vx, tx);
    [this.py, this.vy] = step(this.py, this.vy, ty);
    [this.rotY, this.vRotY] = step(this.rotY, this.vRotY, tx * maxDeg);
    [this.rotX, this.vRotX] = step(this.rotX, this.vRotX, -ty * maxDeg);
    [this.roll, this.vRoll] = step(this.roll, this.vRoll, tx * 2.0);

    if (skipCardDom) return;

    const cardTx = this.px * 12;
    const cardTy = this.py * 9;
    const nextTransform =
      `translate3d(${cardTx.toFixed(2)}px, ${cardTy.toFixed(2)}px, 0px) ` +
      `rotateX(${this.rotX.toFixed(2)}deg) rotateY(${this.rotY.toFixed(2)}deg) rotateZ(${this.roll.toFixed(2)}deg)`;
    if (this.lastCardTransform !== nextTransform) {
      this.lastCardTransform = nextTransform;
      this.deps.bioCard3d.style.transform = nextTransform;
    }

    const sheenX = `${(50 - this.px * 34).toFixed(1)}%`;
    const sheenY = `${(36 - this.py * 28).toFixed(1)}%`;
    const foilAng = `${(this.px * 28 - this.py * 16).toFixed(1)}deg`;
    if (this.lastSheenX !== sheenX) {
      this.lastSheenX = sheenX;
      this.deps.bioCard3d.style.setProperty('--sheen-x', sheenX);
    }
    if (this.lastSheenY !== sheenY) {
      this.lastSheenY = sheenY;
      this.deps.bioCard3d.style.setProperty('--sheen-y', sheenY);
    }
    if (this.lastFoilAng !== foilAng) {
      this.lastFoilAng = foilAng;
      this.deps.bioCard3d.style.setProperty('--foil-ang', foilAng);
    }
  }

  getLabel(): string {
    if (!this.enabled) return '3D OFF';
    return this.source === 'gyro' ? '3D GYRO' : '3D MOUSE';
  }

  updateUI() {
    const { btnGyro } = this.deps;
    if (!this.enabled) {
      btnGyro.textContent = '3d: off';
      btnGyro.classList.remove('active');
    } else if (this.source === 'gyro') {
      btnGyro.textContent = '3d: gyro';
      btnGyro.classList.add('active');
    } else {
      btnGyro.textContent = '3d: mouse';
      btnGyro.classList.remove('active');
    }
  }
}

/* ======================================================================
   JIZURA VIRTUAL CAMERA SPRING RIG (AUDIO-REACTIVE + WHIP-PAN)
   ====================================================================== */
export interface JizuraCameraDeps {
  getBlocking: (act: number, bass: number) => { dollyZoom: number };
  getParallaxPx: () => number;
}

export class JizuraCameraRig {
  x = 0;
  y = 0;
  zoom = 1;
  rot = 0;
  vx = 0;
  vy = 0;
  vZoom = 0;
  vRot = 0;
  tx = 0;
  ty = 0;
  tZoom = 1;
  tRot = 0;
  shake = 0;
  driftPhase = 0;

  private deps: JizuraCameraDeps;

  constructor(deps: JizuraCameraDeps) {
    this.deps = deps;
  }

  whipTo(tx: number, ty: number, tZoom: number, tRot: number) {
    this.tx = tx;
    this.ty = ty;
    this.tZoom = tZoom;
    this.tRot = tRot;
  }

  impulseShake(_amount?: number) {
    // Disabled: zero camera shake
    this.shake = 0;
  }

  update(dt: number, act: number, activeMotion: boolean, bass: number) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const stiffness = act >= 4 ? 14 : 11;
    const damping = 2 * Math.sqrt(stiffness) * 1.06;

    const stepSpring = (val: number, vel: number, target: number): [number, number] => {
      const acc = (target - val) * stiffness - vel * damping;
      const nv = vel + acc * safeDt;
      return [val + nv * safeDt, nv];
    };

    [this.x, this.vx] = stepSpring(this.x, this.vx, this.tx);
    [this.y, this.vy] = stepSpring(this.y, this.vy, this.ty);
    [this.zoom, this.vZoom] = stepSpring(this.zoom, this.vZoom, this.tZoom + bass * 0.008);
    [this.rot, this.vRot] = stepSpring(this.rot, this.vRot, this.tRot);

    if (activeMotion) {
      const speed = act === 3 ? 0.56 : (act >= 4 ? 0.68 : 0.42);
      this.driftPhase += safeDt * speed;
    }
    this.shake = 0;
  }

  getTransform(act: number, bass: number) {
    const blocking = this.deps.getBlocking(act, bass);
    const driftAmt = act === 3 ? 4.2 : (act >= 4 ? 3.4 : 2.6);
    const dx = Math.sin(this.driftPhase * 0.62) * driftAmt;
    const dy = Math.cos(this.driftPhase * 0.48) * driftAmt * 0.6;

    return {
      x: this.x + dx,
      y: this.y + dy,
      zoom: this.zoom * (1 + (blocking.dollyZoom - 1) * 0.35),
      rot: this.rot + this.deps.getParallaxPx() * 0.012,
    };
  }
}

/* ======================================================================
   PLANE 0 DEEP BACKDROP & PLANE 3 FOREGROUND BOKEH RENDERER
   ====================================================================== */
export interface Backdrop2DRendererDeps {
  bgCtx: CanvasRenderingContext2D;
  bioCard3d: HTMLElement | null;
  getViewport: () => { vw: number; vh: number; dpr: number };
  getParallax: () => { px: number; py: number };
  getCinemaState: () => {
    blocking: ReturnType<typeof computeActCameraBlocking> | null;
    stageMode: string;
  };
  setVolumetric: (vol: ReturnType<typeof computeVolumetricSweep>) => void;
  getAudioVisState: () => {
    deadProgress: number;
    analyser: AnalyserNode | null;
    freqData: Uint8Array | null;
    playing: boolean;
    stalled: boolean;
  };
}

export function createBackdrop2DRenderer(deps: Backdrop2DRendererDeps) {
  const bgRng = mulberry32(73109);
  const DUST_MOTES = Array.from({ length: 44 }, () => ({
    x: bgRng(),
    y: bgRng(),
    r: 0.65 + bgRng() * 1.4,
    depth: 0.55 + bgRng() * 0.9,
    vy: 0.0038 + bgRng() * 0.0085,
    phase: bgRng() * Math.PI * 2,
    crimson: bgRng() < 0.16,
  }));

  const fgRng = mulberry32(99417);
  const FG_MOTES = Array.from({ length: 22 }, () => ({
    x: fgRng(),
    y: fgRng(),
    r: 1.1 + fgRng() * 2.2,
    depth: 0.75 + fgRng() * 0.85,
    vy: 0.006 + fgRng() * 0.011,
    phase: fgRng() * Math.PI * 2,
    spark: fgRng() < 0.28,
  }));

  function renderDeepBackdrop(nowSec: number, act: number, bass: number) {
    const { bgCtx, bioCard3d } = deps;
    const { vw: w, vh: h, dpr } = deps.getViewport();
    const parallax = deps.getParallax();
    const cinemaState = deps.getCinemaState();
    const audioVis = deps.getAudioVisState();

    bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bgCtx.clearRect(0, 0, w, h);

    const safeAct = clamp(Math.round(act), 1, 5) as 1 | 2 | 3 | 4 | 5;
    const blocking = cinemaState.blocking || computeActCameraBlocking({
      act: safeAct,
      timeSec: nowSec,
      bass,
      deadProgress: audioVis.deadProgress || 0,
    });
    const vol = computeVolumetricSweep({ timeSec: blocking.steppedTimeSec, act: safeAct, bass });
    deps.setVolumetric(vol);

    // Synchronize Bio Card porcelain sheen & volumetric glint with sweeping beam
    if (bioCard3d) {
      const blendedSheenX = clamp(vol.cardSheenX * 0.62 + (50 + parallax.px * 32) * 0.38, 8, 92);
      const blendedSheenY = clamp(vol.cardSheenY * 0.62 + (35 + parallax.py * 28) * 0.38, 8, 82);
      bioCard3d.style.setProperty('--sheen-x', `${blendedSheenX.toFixed(1)}%`);
      bioCard3d.style.setProperty('--sheen-y', `${blendedSheenY.toFixed(1)}%`);
      bioCard3d.style.setProperty('--volumetric-glint', vol.cardGlintBoost.toFixed(3));
    }

    // In Story mode, the 2.5D Story Diorama owns the canvas;
    // skip the legacy minimal-mode radar compass & radial spoke overlay completely.
    if (cinemaState.stageMode === 'story') {
      return;
    }

    // Atmospheric Color-Temperature Depth Haze (Act I-II brass -> Act III slate -> Act IV-V crimson)
    const [pr, pg, pb] = vol.primaryRgb;
    const [sr, sg, sb] = vol.secondaryRgb;
    const hazeGrad = bgCtx.createRadialGradient(
      w * vol.beamCenterXNorm, h * 0.36, 10,
      w * 0.5, h * 0.5, Math.max(w, h) * 0.72,
    );
    hazeGrad.addColorStop(0, `rgba(${pr}, ${pg}, ${pb}, ${vol.hazeOpacity})`);
    hazeGrad.addColorStop(0.52, `rgba(${sr}, ${sg}, ${sb}, ${(vol.hazeOpacity * 0.28).toFixed(3)})`);
    hazeGrad.addColorStop(1, 'rgba(8, 8, 10, 0)');
    bgCtx.fillStyle = hazeGrad;
    bgCtx.fillRect(0, 0, w, h);

    // Sweeping Volumetric Carousel Spotlight Shafts (feathered zero-edge radial beams)
    const originX = w * (0.5 + Math.sin(vol.beamAngleRad * 0.55) * 0.14) - parallax.px * 26;
    const originY = -h * 0.12;
    const targetX = w * vol.beamCenterXNorm - parallax.px * 38;
    const targetY = h * 1.12;
    const beamDx = targetX - originX;
    const beamDy = targetY - originY;
    const beamLen = Math.hypot(beamDx, beamDy);
    const beamRot = Math.atan2(beamDy, beamDx) - Math.PI * 0.5;
    const spreadW = Math.min(w * 0.34, 360) * (1 + bass * 0.12);

    const drawSoftShaft = (centerY: number, rx: number, ry: number, rgb: [number, number, number], peakAlpha: number) => {
      bgCtx.save();
      bgCtx.translate(0, centerY);
      bgCtx.scale(rx, ry);
      const g = bgCtx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${peakAlpha.toFixed(3)})`);
      g.addColorStop(0.32, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(peakAlpha * 0.52).toFixed(3)})`);
      g.addColorStop(0.68, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(peakAlpha * 0.12).toFixed(3)})`);
      g.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
      bgCtx.fillStyle = g;
      bgCtx.beginPath();
      bgCtx.arc(0, 0, 1, 0, Math.PI * 2);
      bgCtx.fill();
      bgCtx.restore();
    };

    bgCtx.save();
    bgCtx.globalCompositeOperation = 'screen';
    bgCtx.translate(originX, originY);
    bgCtx.rotate(beamRot);
    // 1) Wide atmospheric haze shaft
    drawSoftShaft(beamLen * 0.50, spreadW * 0.96, beamLen * 0.56, [pr, pg, pb], vol.beamOpacity * 0.62);
    // 2) Inner feathered projector core
    drawSoftShaft(beamLen * 0.38, spreadW * 0.44, beamLen * 0.44, [sr, sg, sb], vol.beamOpacity * 0.58);
    // 3) Overhead carousel lamp bloom
    drawSoftShaft(beamLen * 0.14, spreadW * 0.24, beamLen * 0.22, [sr, sg, sb], vol.beamOpacity * 0.55);
    bgCtx.restore();

    const invX = -parallax.px * 36;
    const invY = -parallax.py * 26;
    const invRot = -parallax.px * 0.018;

    const cx = w * 0.5 + invX;
    const cy = h * 0.5 + invY;
    const baseR = Math.min(w, h) * 0.44 * (1 + bass * 0.018);
    const spinSpeed = act === 1 ? 0.042 : (act === 2 ? 0.068 : (act === 3 ? 0.11 : (act === 4 ? 0.15 : 0.12)));
    const theta = nowSec * spinSpeed;

    const isPanic = act === 4 || act === 5;
    const ringStroke = isPanic
      ? `rgba(212, 82, 118, ${(0.16 + bass * 0.12).toFixed(3)})`
      : `rgba(212, 166, 244, ${(0.11 + bass * 0.08).toFixed(3)})`;
    const tickStroke = isPanic
      ? `rgba(229, 138, 184, ${(0.22 + bass * 0.12).toFixed(3)})`
      : `rgba(241, 234, 248, ${(0.12 + bass * 0.08).toFixed(3)})`;

    bgCtx.save();
    bgCtx.translate(cx, cy);
    bgCtx.rotate(invRot);

    // Outer dashed carousel meridian ring + compass degree ticks
    bgCtx.save();
    bgCtx.rotate(theta);
    bgCtx.strokeStyle = ringStroke;
    bgCtx.lineWidth = 0.85;
    bgCtx.setLineDash([3, 10]);
    bgCtx.beginPath();
    bgCtx.arc(0, 0, baseR * 1.08, 0, Math.PI * 2);
    bgCtx.stroke();

    bgCtx.setLineDash([]);
    bgCtx.strokeStyle = tickStroke;
    const tickCount = 36;
    for (let i = 0; i < tickCount; i++) {
      const a = (i / tickCount) * Math.PI * 2;
      const major = i % 9 === 0;
      const r1 = baseR * (major ? 1.01 : 1.055);
      const r2 = baseR * 1.11;
      bgCtx.beginPath();
      bgCtx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
      bgCtx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
      bgCtx.stroke();
    }
    bgCtx.restore();

    // Counter-rotating elliptical carousel arc
    bgCtx.save();
    bgCtx.rotate(-theta * 1.32 + parallax.py * 0.11);
    bgCtx.scale(1, 0.62);
    bgCtx.strokeStyle = isPanic ? 'rgba(168, 50, 62, 0.11)' : 'rgba(230, 225, 214, 0.06)';
    bgCtx.lineWidth = 0.9;
    bgCtx.beginPath();
    bgCtx.arc(0, 0, baseR * 0.82, 0.18, Math.PI * 1.36);
    bgCtx.stroke();
    bgCtx.beginPath();
    bgCtx.arc(0, 0, baseR * 0.82, Math.PI * 1.56, Math.PI * 2.02);
    bgCtx.stroke();
    bgCtx.restore();

    // Delicate center crosshairs
    bgCtx.strokeStyle = 'rgba(230, 225, 214, 0.032)';
    bgCtx.lineWidth = 0.75;
    bgCtx.beginPath();
    bgCtx.moveTo(-baseR * 1.32, 0);
    bgCtx.lineTo(baseR * 1.32, 0);
    bgCtx.moveTo(0, -baseR * 1.12);
    bgCtx.lineTo(0, baseR * 1.12);
    bgCtx.stroke();

    // Minimalist Porcelain Music-Box Radial Audio Visualizer (48 harmonic spokes)
    const spokeCount = 48;
    const vizR = baseR * 0.72;
    bgCtx.save();
    bgCtx.rotate(theta * 0.65);
    for (let s = 0; s < spokeCount; s++) {
      const ang = (s / spokeCount) * Math.PI * 2;
      let amp = 0;
      if (audioVis.analyser && audioVis.freqData && audioVis.playing && !audioVis.stalled) {
        const bin = 2 + Math.floor((s / spokeCount) * 44);
        amp = (audioVis.freqData[bin] || 0) / 255;
      } else if (audioVis.playing && !audioVis.stalled) {
        const wave = 0.5 + 0.5 * Math.sin(nowSec * 3.8 + s * 0.55) * Math.cos(nowSec * 1.7 - s * 0.25);
        amp = wave * (0.28 + bass * 0.65);
      } else {
        amp = 0.06 + 0.04 * Math.sin(nowSec * 1.2 + s * 0.4);
      }
      const len = 3 + amp * (isPanic ? 28 : 19);
      const rIn = vizR;
      const rOut = vizR + len;
      bgCtx.strokeStyle = isPanic
        ? `rgba(168, 50, 62, ${(0.18 + amp * 0.52).toFixed(3)})`
        : `rgba(191, 167, 122, ${(0.12 + amp * 0.38).toFixed(3)})`;
      bgCtx.lineWidth = amp > 0.55 ? 1.35 : 0.85;
      bgCtx.beginPath();
      bgCtx.moveTo(Math.cos(ang) * rIn, Math.sin(ang) * rIn);
      bgCtx.lineTo(Math.cos(ang) * rOut, Math.sin(ang) * rOut);
      bgCtx.stroke();
    }
    bgCtx.restore();
    bgCtx.restore();

    // Drifting antique dust motes
    for (let i = 0; i < DUST_MOTES.length; i++) {
      const m = DUST_MOTES[i];
      const my = ((m.y - nowSec * m.vy) % 1 + 1) % 1;
      const mx = m.x * w + invX * m.depth * 1.25 + Math.sin(nowSec * 0.42 + m.phase) * 9;
      const py = my * h + invY * m.depth * 1.25;
      const twinkle = 0.25 + 0.48 * (0.5 + 0.5 * Math.sin(nowSec * 1.3 + m.phase));
      bgCtx.fillStyle = (m.crimson && isPanic)
        ? `rgba(168, 50, 62, ${(twinkle * 0.54).toFixed(3)})`
        : `rgba(230, 225, 214, ${(twinkle * 0.24).toFixed(3)})`;
      bgCtx.beginPath();
      bgCtx.arc(mx, py, m.r, 0, Math.PI * 2);
      bgCtx.fill();
    }
  }

  function renderForegroundMotes(mainCtx: CanvasRenderingContext2D, nowSec: number, act: number, bass: number) {
    const { vw: w, vh: h } = deps.getViewport();
    const parallax = deps.getParallax();
    const isPanic = act >= 4;
    const fgX = parallax.px * 64;
    const fgY = parallax.py * 48;

    mainCtx.save();
    for (let i = 0; i < FG_MOTES.length; i++) {
      const m = FG_MOTES[i];
      const my = ((m.y - nowSec * m.vy) % 1 + 1) % 1;
      const mx = m.x * w + fgX * m.depth + Math.sin(nowSec * 0.65 + m.phase) * 12;
      const py = my * h + fgY * m.depth;
      const pulse = 0.22 + 0.52 * (0.5 + 0.5 * Math.sin(nowSec * 1.9 + m.phase));
      const rad = m.r * (1 + bass * 0.35);

      const useCrimson = isPanic && m.spark;
      const grad = mainCtx.createRadialGradient(mx, py, 0, mx, py, rad * 2.6);
      if (useCrimson) {
        grad.addColorStop(0, `rgba(218, 72, 86, ${(pulse * 0.58).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(168, 50, 62, 0)');
      } else {
        grad.addColorStop(0, `rgba(244, 240, 232, ${(pulse * 0.30).toFixed(3)})`);
        grad.addColorStop(0.5, `rgba(191, 167, 122, ${(pulse * 0.14).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(191, 167, 122, 0)');
      }
      mainCtx.fillStyle = grad;
      mainCtx.beginPath();
      mainCtx.arc(mx, py, rad * 2.6, 0, Math.PI * 2);
      mainCtx.fill();
    }
    mainCtx.restore();
  }

  return { renderDeepBackdrop, renderForegroundMotes };
}
