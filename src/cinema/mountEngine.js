import {
  computeActCameraBlocking,
  computeAutoHideState,
  computeLetterboxHeight,
  computeRackFocus,
  computeVolumetricSweep,
  lerp,
} from "./director";
import { createCinemaFoleyEngine } from "./foley";
import { nextStageEngineMode, resolveStoryDioramaBeat } from "./storyDiorama";
import { createStoryDioramaStage } from "./storyDioramaStage";
import { createIntroToRuinBgStage } from "./introToRuinBg";
import { mountForLoopShaderStage } from "./forLoopShaderStage";
import {
  classifyStageTouchSwipe,
  getPackReelBadge,
  getReelNumber,
  resolveNextPlaylistTrack,
  stepTrackWithinPack,
} from "./keepsakeAndQuality";
import {
  buildSnapshotFilename,
  composeCinemaSnapshotCanvas,
  triggerCanvasPngDownload,
} from "./cinemaSnapshot";
import { getEpisodeMeta } from "./hudLayoutModel";
import {
  resolvePlaybackStallRecovery,
  shouldSpawnActiveLyricCut,
} from "./lyricSyncHealth";
import {
  applyFreeDragDelta,
  applyFreeZoomDelta,
  createFreeDragOrbitState,
  resetFreeDragOrbit,
  stepFreeDragOrbit,
} from "./orbitalCinemaCraft";
import {
  CUSTOM_RAW_CUES,
  CUSTOM2_RAW_CUES,
  FINALE_RAW_CUES,
  resolveSubliminalCard,
  resolveVnExpression,
} from "./neoStory";
import {
  CUSTOM6_RAW_CUES,
  resolveEdgeOfGroundPhase,
} from "./edgeOfGroundTrack";
import {
  getCodaSubtitleText,
  getSubtitleTranslation,
  tokenizeSpecialSubtitleText,
} from "./subtitleTranslations";
import {
  attachAvatarImageFallback,
  resolveAvatarImageCandidates,
  resolveBannerImageCandidates,
} from "./avatarMedia";
import { createAudioTransientDetector } from "./audioTransientDetector";
import { DOCK_WAVE_POINTS, computeDockWaveSamples } from "./dockWaveMath";
import {
  CAM_MODE_LABELS,
  CAM_MODES_CUSTOM2,
  CAM_MODES_DEFAULT,
  CAROUSEL_ACTS,
  ENGINE_CONFIG as CONFIG,
  FILTER_MODES,
  RAW_CUES,
  REFUSAL_TIERS,
  TRACK_CATALOG,
  TRAIT_ORDER,
  clamp,
  clamp01,
  compileCuts,
  easeInExpo,
  easeInOutCubic,
  easeOutBack,
  easeOutExpo,
  formatMMSS,
} from "./trackCatalog";
import {
  computeHeartForTrack,
  createEcgMeterRenderer,
  createMusicBoxFallback,
} from "./audioSynthHelpers";
import {
  JizuraCameraRig,
  Parallax3D,
  createBackdrop2DRenderer,
} from "./backdrop2dRenderer";
import { createBioShatterController } from "./bioShatterSystem";
import { createLyricClauseRenderer } from "./lyricCanvasRenderer";
import { createLyricGroupLayerClass } from "./lyricGroupLayer";
import { createSpatialAudioRuntime } from "./spatialAudioEngine";
import { createCustom2SfxEngine } from "./custom2SfxEngine";
import { createCustom3SfxEngine } from "./custom3SfxEngine";
import { resolvePianoFlashbackFrame } from "./pianoFlashbackReel";
import {
  computeBioCardSyncState,
  computeScrambleFrame,
  isBioCardFilterMode,
} from "./bioCardSync";

let activeMountCleanup = null;

export function mountCinemaEngine(options = {}) {
  if (activeMountCleanup) {
    activeMountCleanup();
    activeMountCleanup = null;
  }
  const stageTheme = 'neo';
  const onPlaybackSnapshot = typeof options?.onPlaybackSnapshot === 'function' ? options.onPlaybackSnapshot : null;
  let disposed = false;
  let masterRafId = 0;
  const engineAbort = new AbortController();
  const { signal } = engineAbort;
  let gateGraceTimer = 0;


            /* ======================================================================
               1-4. COMPILED TRACK CUTS (Catalog, Cues & Math in ./trackCatalog.ts)
               ====================================================================== */
            const CAROUSEL_CUTS = compileCuts(RAW_CUES);
            const FINALE_CUTS = compileCuts(FINALE_RAW_CUES);
            const CUSTOM_CUTS = compileCuts(CUSTOM_RAW_CUES);
            const CUSTOM2_CUTS = compileCuts(CUSTOM2_RAW_CUES);
            const CUSTOM6_CUTS = compileCuts(CUSTOM6_RAW_CUES);
            let activeActs = CAROUSEL_ACTS;
            let activeCuts = CAROUSEL_CUTS;

            function haptic() {
                // Disabled: zero vibration / shake across mobile & desktop
            }

            /* ======================================================================
               5. DOM REFERENCES & CENTRAL STATE
               ====================================================================== */
            const audio           = document.getElementById('audio');
            const entryGate       = document.getElementById('entryGate');
            const gateFontDot     = document.getElementById('gateFontDot');
            const gateFontText    = document.getElementById('gateFontText');
            const gateBufDot      = document.getElementById('gateBufDot');
            const gateBufText     = document.getElementById('gateBufText');
            const gateSensText    = document.getElementById('gateSensText');
            const gateHint        = document.getElementById('gateHint');

            const stage           = document.getElementById('stage');
            const bgCanvas        = document.getElementById('bg-depth-canvas');
            const bgCtx           = bgCanvas.getContext('2d', { alpha: true });
            const backCanvas      = document.getElementById('jizura-back-canvas');
            const backCtx         = backCanvas.getContext('2d', { alpha: true });
            const canvas          = document.getElementById('jizura-canvas');
            const ctx             = canvas.getContext('2d', { alpha: true });

            // Dedicated compact offscreen canvas for Three.js 3D Spatial Lyrics (~2MB vs 2x 33MB full-Retina DOM canvases!)
            const lyric3dCanvas   = document.createElement('canvas');
            const lyric3dCtx      = lyric3dCanvas.getContext('2d', { alpha: true });
            lyric3dCanvas.width   = 960;
            lyric3dCanvas.height  = 540;
            let lyric3dVersion    = 0;
            let lyric3dLastPaintMs = -1;
            let lyric3dLastCount  = -1;
            let lyric3dLastCutIdx = -999;
            let lyric3dWasDirty   = false;
            let domLyricsClearedFor3D = false;
            let backLyricsWereDirty = true;
            let storyFrameVersion = 0;
            let headlessStoryLastMs = -1;
            let headlessStoryAccumDt = 0;
            let headlessStoryLastKey = '';

            // Zero-thrash DOM write caches (eliminates hundreds of redundant 60fps DOM/SVG mutations with identical visuals!)
            let lastScrubPctStr = '';
            let lastScrubAriaNow = '';
            let lastTimeCurStr = '';
            let lastTelDashStr = '';
            let lastHide2dBg = null;
            let lastBioDrained = null;
            let lastBtnStepStruck = null;
            let lastBioClimaxDim = null;
            let lastBioStageTransform = '';
            let lastBioStageOpacity = '';
            let lastCardAuraMs = -1;
            let lastAvatarPulse = '';
            let lastAvatarGlow = '';
            let lastCardAuraBlur = '';
            let lastCardAuraColor = '';
            let lastBannerSeam = '';
            let lastBioThemeKey = '';
            let lastBioFxMode = '';
            let lastBioCardFilterId = '';
            let lastBioEcgRgb = '212, 166, 244';
            const lastBioCssVars = new Map();
            let bioFirstTextSyncDone = false;
            const bioScrambleJobs = new WeakMap();
            let bioWaveTimer = 0;
            let heartTickTimer = 0;
            let svgFiltersNeutral = false;
            let lastVnIsEmpty = null;
            let lastSubHasVn = null;
            let lastVnVisible = null;
            let dockSpecGradWidth = -1;
            let dockSpecGradLilac = null;
            let dockSpecGradRose = null;
            let dockWaveFillLilac = null;
            let dockWaveFillRose = null;
            let dockWaveEchoLilac = null;
            let dockWaveEchoRose = null;

            // Pre-bake 185x185 monochrome silver-halide film grain tile once onto GPU texture (replaces live SVG feTurbulence!)
            (function initPrebakedGrainTile() {
                try {
                    const gTile = document.createElement('canvas');
                    gTile.width = 185;
                    gTile.height = 185;
                    const gCtx = gTile.getContext('2d');
                    if (!gCtx) return;
                    const imgData = gCtx.createImageData(185, 185);
                    const data = imgData.data;
                    let seed = 49297;
                    const nextR = () => {
                        seed = (seed * 16807) % 2147483647;
                        return (seed - 1) / 2147483646;
                    };
                    for (let i = 0; i < data.length; i += 4) {
                        const n = (nextR() + nextR() + nextR()) / 3;
                        const v = Math.max(0, Math.min(255, Math.round(128 + (n - 0.5) * 235)));
                        data[i] = v;
                        data[i + 1] = v;
                        data[i + 2] = v;
                        data[i + 3] = 255;
                    }
                    gCtx.putImageData(imgData, 0, 0);
                    document.documentElement.style.setProperty('--grain-tile-url', `url("${gTile.toDataURL('image/png')}")`);
                } catch {
                    // Safe fallback when offscreen canvas unavailable
                }
            })();

            const actIntertitle   = document.getElementById('actIntertitle');
            const actInterRoman   = document.getElementById('actInterRoman');
            const actInterName    = document.getElementById('actInterName');
            const shutterFlash    = document.getElementById('shutterFlash');
            const crtCut          = document.getElementById('crtCut');
            const reelSwitchOverlay = document.getElementById('reelSwitchOverlay');
            const reelSwitchCode  = document.getElementById('reelSwitchCode');
            const reelSwitchTitle = document.getElementById('reelSwitchTitle');
            let reelSwitchTimer   = 0;
            let autoPlaylistEnabled = options?.initialAutoPlaylist !== false;
            const acrosticEls     = Array.from(document.querySelectorAll('.dc-ac-line[data-trait]'));

            // Inline SVG Filter Elements
            const chromaR         = document.getElementById('chromaR');
            const chromaGB        = document.getElementById('chromaGB');
            const warpTurb        = document.getElementById('warpTurb');
            const warpDisp        = document.getElementById('warpDisp');
            const lightLeakLayer  = document.getElementById('lightLeakLayer');
            const vignetteLayer   = document.getElementById('vignetteLayer');
            const bottomDock      = document.querySelector('.bottom-dock');
            const btnDockMore     = document.getElementById('btnDockMore');
            const btnMute         = document.getElementById('btnMute');
            const volSlider       = document.getElementById('volSlider');
            const cinemaToast     = document.getElementById('cinemaToast');

            // Telemetry
            const telRingFill     = document.getElementById('telRingFill');
            const telText         = document.getElementById('telText');
            const stallPill       = document.getElementById('stallPill');
            const previewTag      = document.getElementById('previewTag');

            // Discord Bio Card
            const bioStage3d      = document.getElementById('bioStage3d');
            const bioCard3d       = document.getElementById('bioCard3d');
            const dcCrackSvg      = document.getElementById('dcCrackSvg');
            const dcShardField    = document.getElementById('dcShardField');
            const bannerImg       = document.getElementById('bannerImg');
            const avatarBox       = document.getElementById('avatarBox');
            const avatarImg       = document.getElementById('avatarImg');
            const bioStatusPill   = document.getElementById('bioStatusPill');
            const bioStatusFoot   = document.getElementById('bioStatusFoot');
            const bioDisplayName  = document.getElementById('bioDisplayName');
            const bioSpin         = document.getElementById('bioSpin');
            const bioWhisper      = document.getElementById('bioWhisper');
            const bioWhisperRow   = bioWhisper.parentElement;
            const avatarWrap      = avatarBox.parentElement;
            const bioTitleLabel   = document.getElementById('bioTitleLabel');
            const spoilerPill     = document.getElementById('spoilerPill');
            const spoilerText     = document.getElementById('spoilerText');
            const bioFooterPrefix = document.getElementById('bioFooterPrefix');
            const heartIco        = document.getElementById('heartIco');
            const heartVal        = document.getElementById('heartVal');
            const heartFill       = document.getElementById('heartFill');
            const ecgCanvas       = document.getElementById('ecgCanvas');
            const ecgCtx          = ecgCanvas ? ecgCanvas.getContext('2d') : null;
            const btnStepDown     = document.getElementById('btnStepDown');
            const refusalMsg      = document.getElementById('refusalMsg');

            // Dock Controls
            const btnPlay         = document.getElementById('btnPlay');
            const scrubBar        = document.getElementById('scrubBar');
            const scrubRail       = document.getElementById('scrubRail');
            const scrubBuf        = document.getElementById('scrubBuf');
            const scrubFill       = document.getElementById('scrubFill');
            const scrubDot        = document.getElementById('scrubDot');
            const timeCur         = document.getElementById('timeCur');
            const timeDur         = document.getElementById('timeDur');
            const btnOffMinus     = document.getElementById('btnOffMinus');
            const offVal          = document.getElementById('offVal');
            const btnOffPlus      = document.getElementById('btnOffPlus');
            const btnFilter       = document.getElementById('btnFilter');
            const btnGyro         = document.getElementById('btnGyro');
            const btnZero         = document.getElementById('btnZero');
            const btnSeed         = document.getElementById('btnSeed');
            const btnToggleText   = document.getElementById('btnToggleText');
            const btnTrackSwitch  = document.getElementById('btnTrackSwitch');
            const btnTranscript   = document.getElementById('btnTranscript');

            // Transcript Drawer
            const drawerBackdrop   = document.getElementById('drawerBackdrop');
            const transcriptDrawer = document.getElementById('transcriptDrawer');
            const transcriptTitle  = document.getElementById('transcriptTitle');
            const transcriptSub    = document.getElementById('transcriptSub');
            const btnDrawerTrackCarousel = document.getElementById('btnDrawerTrackCarousel');
            const btnDrawerTrackHuntress = document.getElementById('btnDrawerTrackHuntress');
            const btnDrawerTrackCustom = document.getElementById('btnDrawerTrackCustom');
            const btnDrawerTrackCustom2 = document.getElementById('btnDrawerTrackCustom2');
            const btnDrawerTrackCustom3 = document.getElementById('btnDrawerTrackCustom3');
            const btnDrawerTrackCustom4 = document.getElementById('btnDrawerTrackCustom4');
            const btnDrawerTrackCustom5 = document.getElementById('btnDrawerTrackCustom5');
            const btnDrawerTrackCustom6 = document.getElementById('btnDrawerTrackCustom6');
            const btnDrawerClose   = document.getElementById('btnDrawerClose');
            const transcriptList   = document.getElementById('transcriptList');

            // Package 1, 2 & 3 Cinematic Core DOM & 3D WebGL Engines
            const letterboxTop     = document.getElementById('cinemaLetterboxTop');
            const letterboxBottom  = document.getElementById('cinemaLetterboxBottom');
            const filmBurnLayer    = document.getElementById('cinemaFilmBurn');
            const storyDioramaRoot = document.getElementById('story-diorama-root');
            const introRuinBgRoot  = document.getElementById('intro-ruin-bg-root');
            const forLoopBgRoot    = document.getElementById('forloop-bg-root');
            const carousel3dRoot   = document.getElementById('carousel-3d-root');
            const btnStage3d       = document.getElementById('btnStage3d');
            const btnCamMode       = document.getElementById('btnCamMode');
            const storyLocEl       = document.getElementById('storyLocationCaption');
            const cinemaSubtitle   = document.getElementById('cinemaSubtitle');
            const cinemaSubText    = document.getElementById('cinemaSubText');
            const neoSubOverlay    = document.getElementById('neoSubliminalOverlay');
            const neoSubImg        = document.getElementById('neoSubliminalImg');
            const neoVnPortrait    = document.getElementById('neoVnPortrait');
            const neoVnImg         = document.getElementById('neoVnImg');
            const neoVnChar        = document.getElementById('neoVnChar');
            const neoVnMood        = document.getElementById('neoVnMood');
            const dockSpecCanvas   = document.getElementById('dockSpectrumCanvas');
            const dockSpecCtx      = dockSpecCanvas ? dockSpecCanvas.getContext('2d', { alpha: true }) : null;
            const foley            = createCinemaFoleyEngine();
            const spatialAudio     = createSpatialAudioRuntime(options?.initialAudioSettings);
            const custom2Sfx       = createCustom2SfxEngine();
            const custom3Sfx       = createCustom3SfxEngine();
            foley.setSfxEnabled(spatialAudio.getSettings().sfxEnabled);
            let storyDiorama = null;
            if (storyDioramaRoot) {
                try {
                    storyDiorama = createStoryDioramaStage(storyDioramaRoot);
                } catch {
                    storyDiorama = null;
                }
            }
            let introRuinBg = null;
            if (introRuinBgRoot) {
                introRuinBgRoot.style.display = 'none';
            }
            function ensureIntroRuinBgMounted() {
                if (introRuinBg) return introRuinBg;
                if (!introRuinBgRoot || disposed) return null;
                try {
                    introRuinBg = createIntroToRuinBgStage(introRuinBgRoot);
                    if (introRuinBg && typeof introRuinBg.setQualityOptions === 'function' && cinemaState.qualityProfile) {
                        introRuinBg.setQualityOptions({
                            maxDpr: cinemaState.qualityProfile.maxDpr,
                            particleScale: cinemaState.qualityProfile.particleScale,
                        });
                    }
                } catch {
                    introRuinBg = null;
                }
                return introRuinBg;
            }
            function disposeIntroRuinBg() {
                if (introRuinBg) {
                    try { introRuinBg.dispose(); } catch (_) {}
                    introRuinBg = null;
                }
                if (introRuinBgRoot) {
                    introRuinBgRoot.style.display = 'none';
                }
            }
            let forLoopBg = null;
            if (forLoopBgRoot) {
                forLoopBgRoot.style.display = 'none';
            }
            function ensureForLoopBgMounted() {
                if (forLoopBg) return forLoopBg;
                if (!forLoopBgRoot || disposed) return null;
                try {
                    forLoopBg = mountForLoopShaderStage(forLoopBgRoot);
                    if (forLoopBg && typeof forLoopBg.setQualityOptions === 'function' && cinemaState.qualityProfile) {
                        forLoopBg.setQualityOptions({
                            maxDpr: cinemaState.qualityProfile.maxDpr,
                        });
                    }
                } catch {
                    forLoopBg = null;
                }
                return forLoopBg;
            }
            function disposeForLoopBg() {
                if (forLoopBg) {
                    try { forLoopBg.dispose(); } catch (_) {}
                    forLoopBg = null;
                }
                if (forLoopBgRoot) {
                    forLoopBgRoot.style.display = 'none';
                }
            }
            // Standalone Three.js 3D Observatory loaded lazily via dynamic import() so default 2.5D demo never downloads Three.js
            let carousel3d = null;
            let neo3dLoadPromise = null;
            function ensureNeo3dMounted() {
                if (carousel3d) return Promise.resolve(carousel3d);
                if (!carousel3dRoot) return Promise.resolve(null);
                if (neo3dLoadPromise) return neo3dLoadPromise;
                neo3dLoadPromise = import('./neoObservatoryScene')
                    .then((mod) => {
                        if (disposed || !carousel3dRoot) return null;
                        if (!carousel3d && typeof mod.createNeoObservatoryScene === 'function') {
                            carousel3d = mod.createNeoObservatoryScene(carousel3dRoot, state.trackId);
                            if (typeof carousel3d.setQualityOptions === 'function' && cinemaState.qualityProfile) {
                                carousel3d.setQualityOptions({
                                    max3dDpr: cinemaState.qualityProfile.max3dDpr ?? 1.5,
                                    enablePostFx3d: cinemaState.qualityProfile.enablePostFx3d !== false,
                                    particleScale: cinemaState.qualityProfile.particleScale ?? 1,
                                    corridorFrameCount: cinemaState.qualityProfile.corridorFrameCount ?? 12,
                                });
                            }
                            carousel3d.resize(state.vw || window.innerWidth, state.vh || window.innerHeight);
                            // Force an immediate fresh 3D lyric canvas paint on the next tick after lazy 3D mount
                            lyric3dLastPaintMs = -1;
                            lyric3dLastCount = -1;
                            lyric3dLastCutIdx = -999;
                            lyric3dWasDirty = false;
                            if (cinemaState.blocking && cinemaState.volumetric) {
                                const passCanvas =
                                    state.trackId === 'custom5' &&
                                    forLoopBg &&
                                    typeof forLoopBg.getCanvas === 'function'
                                        ? forLoopBg.getCanvas()
                                        : shouldUseHeadlessStoryIn3D(state.trackId) &&
                                          storyDiorama &&
                                          typeof storyDiorama.getCanvas === 'function'
                                            ? storyDiorama.getCanvas()
                                            : null;
                                carousel3d.updateState({
                                    act: state.act,
                                    trackId: state.trackId,
                                    filterMode: stage.dataset.filter || 'porcelain',
                                    cameraMode: cinemaState.cameraMode,
                                    timeSec: performance.now() * 0.001,
                                    songTimeSec: state.displayTime || 0,
                                    bass: state.bass || 0,
                                    kickImpulse: state.kickImpulse || 0,
                                    minigunHeat: state.minigunHeat || 0,
                                    playing: state.playing && !state.stalled,
                                    deadProgress: state.deadProgress || 0,
                                    parallaxX: parallax.px,
                                    parallaxY: parallax.py,
                                    isClimaxCut: cinemaState.isClimaxCut,
                                    filmBurnFlash: cinemaState.filmBurnFlash,
                                    windUpFactor: 1,
                                    blocking: cinemaState.blocking,
                                    volumetric: cinemaState.volumetric,
                                    storyCanvas: passCanvas,
                                    storyVersion: storyFrameVersion,
                                    lyricCanvas: lyric3dCanvas,
                                    lyricBackCanvas: null,
                                    hasActiveLyrics: false,
                                    lyricVersion: lyric3dVersion,
                                });
                            }
                        }
                        return carousel3d;
                    })
                    .catch(() => null)
                    .finally(() => {
                        neo3dLoadPromise = null;
                    });
                return neo3dLoadPromise;
            }
            if (carousel3dRoot) {
                carousel3dRoot.style.display = 'none';
            }
            const getActiveCamModes = () => (state.trackId === 'custom2' ? CAM_MODES_CUSTOM2 : CAM_MODES_DEFAULT);
            const dragOrbitState = createFreeDragOrbitState();
            let dragPointerId = null;
            const stageInteract = {
                pointerX: 0.5,
                pointerY: 0.5,
                pointerActive: false,
                inspectHold: false,
                smoothInspectFocus: 0,
                altarHold: false,
                altarSurge: 0,
                altarPulseWave: 0,
                holdTimer: 0,
                activePointerId: null,
                downX: 0,
                downY: 0,
                downMs: 0,
                pointerType: '',
                movedFar: false,
                lastTapMs: 0,
                lastTapX: 0,
                lastTapY: 0,
            };
            const applyAudioPlaybackSpeed = () => {
                if (disposed || !audio) return;
                const s = spatialAudio.getSettings();
                const rate = Number.isFinite(s.playbackSpeed) ? Math.min(2.0, Math.max(0.5, s.playbackSpeed)) : 1.0;
                const keepPitch = s.preservePitch !== false;
                try {
                    audio.defaultPlaybackRate = rate;
                    audio.playbackRate = rate;
                    if ('preservesPitch' in audio) audio.preservesPitch = keepPitch;
                    if ('mozPreservesPitch' in audio) audio.mozPreservesPitch = keepPitch;
                    if ('webkitPreservesPitch' in audio) audio.webkitPreservesPitch = keepPitch;
                } catch (_) {}
            };
            applyAudioPlaybackSpeed();
            let dragLastX = 0;
            let dragLastY = 0;
            let dragLastMs = 0;
            let lastDragOrbitFrame = { yawOffsetRad: 0, pitchOffsetRad: 0, distOffset: 0, active: false };
            const cinemaState = {
                letterboxPx: 42,
                rackCardBlur: 0,
                rackCardScale: 0,
                rackCardDim: 1,
                rackBgBlur: 0.35,
                hoveringCard: false,
                hoveringDock: false,
                intertitleActive: false,
                enteredAtMs: performance.now(),
                lastPointerActivityMs: performance.now(),
                autoHidden: false,
                lastEcgPhase: 0,
                lastCardBlurStr: '',
                filmBurnFlash: 0,
                isClimaxCut: false,
                stageMode: storyDiorama ? 'story' : 'minimal',
                stage3dEnabled: false,
                lastStoryLocText: '',
                camModeIdx: 0,
                cameraMode: 'auto',
                lastSubText: '',
                lastSubCutIdx: -2,
                lastSubMood: '',
                subVisible: false,
                lastCanvasTiltStr: '',
                lastSubCardId: 'none',
                lastVnUrl: '',
                lastVnChar: '',
                lastVnMoodLabel: '',
                lastSubLang: options?.initialSubtitleLang === 'en' ? 'en' : 'vi',
                subtitleLang: options?.initialSubtitleLang === 'en' ? 'en' : 'vi',
                qualityProfile: options?.initialQualityProfile || {
                    preference: 'auto',
                    effective: 'ultra',
                    maxDpr: 1.75,
                    max3dDpr: 1.5,
                    particleScale: 1,
                    enableAtmosphere: true,
                    enableHeavyPostFx: true,
                    enablePostFx3d: true,
                    enableSpectrum: true,
                    enableBackdropBlur: true,
                    enableDecoFiligree: true,
                    corridorFrameCount: 12,
                },
                wavePrimary: new Float32Array(DOCK_WAVE_POINTS),
                waveEcho: new Float32Array(DOCK_WAVE_POINTS),
                waveScratch: new Float32Array(DOCK_WAVE_POINTS),
                lastSnapshotAtMs: 0,
                volumetric: null,
                blocking: null,
                opticalSettings: {
                    intensity: typeof options?.initialOpticalSettings?.intensity === 'number'
                        ? clamp(options.initialOpticalSettings.intensity, 0, 1.25)
                        : 1,
                    enableGlow: options?.initialOpticalSettings?.enableGlow !== false,
                    enableAnalog: options?.initialOpticalSettings?.enableAnalog !== false,
                    halation: typeof options?.initialOpticalSettings?.halation === 'number'
                        ? clamp(options.initialOpticalSettings.halation, 0, 1.2)
                        : 0.55,
                    grain: typeof options?.initialOpticalSettings?.grain === 'number'
                        ? clamp(options.initialOpticalSettings.grain, 0, 1)
                        : 0.35,
                    warmth: typeof options?.initialOpticalSettings?.warmth === 'number'
                        ? clamp(options.initialOpticalSettings.warmth, -1, 1)
                        : 0,
                    fade: typeof options?.initialOpticalSettings?.fade === 'number'
                        ? clamp(options.initialOpticalSettings.fade, 0, 0.6)
                        : 0.12,
                    letterbox: options?.initialOpticalSettings?.letterbox === 'scope' || options?.initialOpticalSettings?.letterbox === 'off'
                        ? options.initialOpticalSettings.letterbox
                        : 'auto',
                    cardFilter: isBioCardFilterMode(options?.initialOpticalSettings?.cardFilter)
                        ? options.initialOpticalSettings.cardFilter
                        : 'sync',
                    bypass: false,
                },
            };
            const reducedMotionMql =
                typeof window !== 'undefined' && typeof window.matchMedia === 'function'
                    ? window.matchMedia('(prefers-reduced-motion: reduce)')
                    : null;
            let cachedPrefersReducedMotion = Boolean(reducedMotionMql?.matches);
            const onReducedMotionChange = (ev) => {
                cachedPrefersReducedMotion = Boolean(ev?.matches);
            };
            if (reducedMotionMql) {
                if (typeof reducedMotionMql.addEventListener === 'function') {
                    reducedMotionMql.addEventListener('change', onReducedMotionChange);
                } else if (typeof reducedMotionMql.addListener === 'function') {
                    reducedMotionMql.addListener(onReducedMotionChange);
                }
            }
            if (storyDiorama && typeof storyDiorama.setQualityOptions === 'function') {
                storyDiorama.setQualityOptions({
                    maxDpr: cinemaState.qualityProfile.maxDpr,
                    particleScale: cinemaState.qualityProfile.particleScale,
                    enableAtmosphere: cinemaState.qualityProfile.enableAtmosphere,
                    enableHeavyPostFx: cinemaState.qualityProfile.enableHeavyPostFx !== false,
                });
            }
            if (introRuinBg && typeof introRuinBg.setQualityOptions === 'function') {
                introRuinBg.setQualityOptions({
                    maxDpr: cinemaState.qualityProfile.maxDpr,
                    particleScale: cinemaState.qualityProfile.particleScale,
                });
            }
            if (forLoopBg && typeof forLoopBg.setQualityOptions === 'function') {
                forLoopBg.setQualityOptions({
                    maxDpr: cinemaState.qualityProfile.maxDpr,
                });
            }


            const state = {
                seed: 852,
                vw: window.innerWidth,
                vh: window.innerHeight,
                dpr: Math.min(window.devicePixelRatio || 1, 2),

                // Entry gate & readiness
                gateOpen: true,
                gateClickable: false,
                fontsReady: false,
                bufferPct: 0,

                // Audio loader & playback state
                trackId: 'carousel',
                candIdx: 0,
                audioLocked: false,
                audioExhausted: false,
                stalled: false,
                stalledSinceMs: 0,
                lastAudioTime: -1,
                wantsPlay: false,
                playing: false,
                virtualClock: 0,
                displayTime: 0,
                duration: CONFIG.defaultDuration,
                syncOffset: CONFIG.baseOffset,
                volume: CONFIG.targetVolume,
                muted: false,
                cinemaMode: false,
                toastTimer: null,
                seeking: false,
                rampRaf: 0,

                // Real-time audio analysis energy (0..1)
                audioCtx: null,
                analyser: null,
                freqData: null,
                sourceConnected: false,
                bass: 0,
                mid: 0,
                treble: 0,
                beatPulse: 0,
                prevBass: 0,
                energy: 0,

                // Act, bio & filter
                act: 1,
                filterIdx: 0,
                effectiveFilter: 'porcelain',
                textHidden: false,
                lastHeart: 100,
                heartZeroVibrated: false,
                wolfHowlFired: false,
                spinDeg: 0,
                spinBoost: 0,

                // JIZURA runtime
                lastCutIdx: -1,
                lastRespawnedCutIdx: -1,
                activeGroups: [],
                refusalStamps: [],
                backRefusalStamps: [],
                refusalCount: 0,
                refusalTimer: null,
                actFlashTimer: null,
                crtCutFired: false,
                deadCrackPlayed: false,
                deadProgress: 0,
                collectedTraits: new Set(),
                activeTrait: null,
                transcriptOpen: false,
                lastFrameMs: performance.now()
            };

            const PREFS_KEY = 'cinnamley_jizura_prefs_v1';
            function loadPrefs() {
                try {
                    const raw = localStorage.getItem(PREFS_KEY);
                    if (!raw) return {};
                    const parsed = JSON.parse(raw);
                    return (parsed && typeof parsed === 'object') ? parsed : {};
                } catch (_) {
                    return {};
                }
            }
            function savePrefs() {
                try {
                    localStorage.setItem(PREFS_KEY, JSON.stringify({
                        syncOffset: state.syncOffset,
                        filterIdx: state.filterIdx,
                        filterMode: FILTER_MODES[state.filterIdx] || 'auto',
                        volume: state.volume,
                        muted: state.muted,
                        parallaxEnabled: parallax ? parallax.enabled : true
                    }));
                } catch (_) {}
            }
            const savedPrefs = loadPrefs();
            if (typeof savedPrefs.syncOffset === 'number' && isFinite(savedPrefs.syncOffset)) {
                state.syncOffset = clamp(Math.round(savedPrefs.syncOffset * 10) / 10, -5.0, 5.0);
            }
            if (typeof savedPrefs.filterMode === 'string') {
                const modeIdx = FILTER_MODES.indexOf(savedPrefs.filterMode);
                if (modeIdx >= 0) state.filterIdx = modeIdx;
            } else if (typeof savedPrefs.filterIdx === 'number' && savedPrefs.filterIdx >= 0 && savedPrefs.filterIdx < FILTER_MODES.length) {
                state.filterIdx = savedPrefs.filterIdx;
            }
            if (typeof savedPrefs.volume === 'number' && isFinite(savedPrefs.volume)) {
                state.volume = clamp(savedPrefs.volume, 0, 1);
            }
            if (typeof savedPrefs.muted === 'boolean') {
                state.muted = savedPrefs.muted;
            }

            /* ======================================================================
               6-11. PARALLAX RIG, 2D BACKDROP, VIRTUAL CAMERA & KINETIC LYRICS
                     (Modularized in ./backdrop2dRenderer, ./lyricCanvasRenderer, ./lyricGroupLayer)
               ====================================================================== */
            const parallax = new Parallax3D({
                signal,
                getViewport: () => state,
                bioCard3d,
                btnGyro,
                btnZero,
                gateSensText,
            });
            if (typeof savedPrefs.parallaxEnabled === 'boolean') {
                parallax.enabled = savedPrefs.parallaxEnabled;
            }
            parallax.updateUI();

            const { renderDeepBackdrop, renderForegroundMotes } = createBackdrop2DRenderer({
                bgCtx,
                bioCard3d,
                getViewport: () => state,
                getParallax: () => parallax,
                getCinemaState: () => cinemaState,
                setVolumetric: (vol) => { cinemaState.volumetric = vol; },
                getAudioVisState: () => state,
            });

            const camera = new JizuraCameraRig({
                getBlocking: (act, bass) => cinemaState.blocking || computeActCameraBlocking({
                    act,
                    timeSec: performance.now() * 0.001,
                    bass,
                    deadProgress: state.deadProgress || 0,
                }),
                getParallaxPx: () => parallax.px,
            });

            const { drawThreeLayerClause, drawBackEchoClause } = createLyricClauseRenderer({
                getDpr: () => state.dpr,
                getParallax: () => parallax,
                is3dLyricPass: () => Boolean(cinemaState.stageMode === 'neo3d' && carousel3d),
            });

            const GroupLayer = createLyricGroupLayerClass({
                measureCtx: ctx,
                hasCinemaSubtitle: () => Boolean(cinemaSubtitle),
                getParallax: () => parallax,
                getBass: () => state.bass,
                isDecoFiligreeEnabled: () => (cinemaState.qualityProfile ? cinemaState.qualityProfile.enableDecoFiligree : true),
                drawThreeLayerClause,
                drawBackEchoClause,
            });

            /* ======================================================================
               12. RESPONSIVE HIGH-DPI CANVAS SIZING
               ====================================================================== */
            function resizeCanvases() {
                const prevAspectPortrait = state.vw > 0 && state.vh > 0 ? state.vw < state.vh : null;
                state.vw = window.innerWidth;
                state.vh = window.innerHeight;
                state.dpr = Math.min(window.devicePixelRatio || 1, 2);
                const nextAspectPortrait = state.vw < state.vh;
                if (prevAspectPortrait !== null && prevAspectPortrait !== nextAspectPortrait && state.activeGroups.length > 0) {
                    state.activeGroups.length = 0;
                    state.lastRespawnedCutIdx = -1;
                    lyric3dLastPaintMs = -1;
                    lyric3dWasDirty = false;
                }

                [bgCanvas, backCanvas, canvas].forEach(c => {
                    c.width = Math.floor(state.vw * state.dpr);
                    c.height = Math.floor(state.vh * state.dpr);
                    c.style.width = `${state.vw}px`;
                    c.style.height = `${state.vh}px`;
                });
                // Cap offscreen 3D lyric texture area to <= 960x540 while preserving exact viewport aspect (zero portrait stretch!)
                const vwSafe = Math.max(1, state.vw);
                const vhSafe = Math.max(1, state.vh);
                const l3dScale = Math.min(
                    1,
                    960 / Math.max(vwSafe, vhSafe),
                    Math.sqrt((960 * 540) / (vwSafe * vhSafe))
                );
                const nextL3dW = Math.max(240, Math.round(vwSafe * l3dScale));
                const nextL3dH = Math.max(240, Math.round(vhSafe * l3dScale));
                if (lyric3dCanvas.width !== nextL3dW || lyric3dCanvas.height !== nextL3dH) {
                    lyric3dCanvas.width = nextL3dW;
                    lyric3dCanvas.height = nextL3dH;
                    lyric3dLastPaintMs = -1;
                    lyric3dVersion++;
                }
                if (carousel3d) {
                    carousel3d.resize(state.vw, state.vh);
                }
            }
            window.addEventListener('resize', resizeCanvases, { signal });
            resizeCanvases();

            /* ======================================================================
               13. LIGHTWEIGHT BANNER & AVATAR MEDIA (GIF / PNG / JPG — ZERO MP4)
               ====================================================================== */
            let videoStaggerTimers = [];
            let cancelAvatarLoader = () => {};
            let cancelBannerLoader = () => {};
            const transientDetector = createAudioTransientDetector();
            (function initSameFolderMedia() {
                const bannerEl = bannerImg && bannerImg.parentElement;
                if (bannerEl) {
                    bannerEl.style.backgroundImage = `url('${CONFIG.bannerGif}'), radial-gradient(rgba(212, 166, 244, 0.07) 1px, transparent 1px), linear-gradient(180deg, #1e162e 0%, #130e1e 100%)`;
                }
                // Lightweight Avatar: GIF -> PNG -> static poster -> monogram (strictly zero MP4 decoding)
                cancelAvatarLoader = attachAvatarImageFallback(
                    avatarImg,
                    avatarBox,
                    resolveAvatarImageCandidates(),
                    (resolvedUrl) => {
                        CONFIG.avatarGif = resolvedUrl;
                    }
                );
                // Lightweight Banner: GIF -> PNG -> static poster (strictly zero MP4 decoding)
                cancelBannerLoader = attachAvatarImageFallback(
                    bannerImg,
                    bannerEl,
                    resolveBannerImageCandidates(),
                    (resolvedUrl) => {
                        CONFIG.bannerGif = resolvedUrl;
                    }
                );
            })();

            /* ======================================================================
               14. PRO-GRADE BYETHOST AUDIO LOADER, BUFFER TELEMETRY, ANALYSER,
                   MECHANICAL WIND-UP/DOWN & MEDIA SESSION API
               ====================================================================== */
            function updateBufferTelemetry() {
                if (!state.audioLocked || !audio.buffered || audio.buffered.length === 0 || !isFinite(audio.duration) || audio.duration <= 0) {
                    return;
                }
                const cur = audio.currentTime || 0;
                let bufEnd = 0;
                for (let i = 0; i < audio.buffered.length; i++) {
                    if (audio.buffered.start(i) <= cur + 0.5 && audio.buffered.end(i) > bufEnd) {
                        bufEnd = audio.buffered.end(i);
                    }
                }
                if (bufEnd === 0) bufEnd = audio.buffered.end(audio.buffered.length - 1);
                const pct = clamp01(bufEnd / audio.duration);
                state.bufferPct = Math.round(pct * 100);
                scrubBuf.style.width = `${(pct * 100).toFixed(2)}%`;

                if (state.gateOpen) {
                    gateBufText.textContent = state.bufferPct >= 98 ? 'ready' : `buffer ${state.bufferPct}%`;
                    if (state.bufferPct >= 15) gateBufDot.classList.add('ready');
                }
            }

            function getActiveTrack() {
                return TRACK_CATALOG[state.trackId] || TRACK_CATALOG.carousel;
            }

            function tryAudioCandidate(idx) {
                if (disposed || state.audioLocked) return;
                const candidates = getActiveTrack().audioFiles;
                if (idx >= candidates.length) {
                    state.audioExhausted = true;
                    previewTag.classList.add('visible');
                    if (state.gateOpen) {
                        gateBufText.textContent = 'ready (music-box)';
                        gateBufDot.classList.add('ready');
                    }
                    return;
                }
                state.candIdx = idx;
                const targetSrc = candidates[idx];
                if (audio.getAttribute('src') === targetSrc && audio.readyState > 0) {
                    lockRealAudio();
                    return;
                }
                audio.src = targetSrc;
                audio.load();
                applyAudioPlaybackSpeed();
            }

            function lockRealAudio() {
                if (!state.audioLocked) {
                    state.audioLocked = true;
                    state.audioExhausted = false;
                    previewTag.classList.remove('visible');
                    stopMusicBox();
                }
                applyAudioPlaybackSpeed();
                if (isFinite(audio.duration) && audio.duration > 0) {
                    state.duration = audio.duration;
                    timeDur.textContent = formatMMSS(state.duration);
                    scrubBar.setAttribute('aria-valuemax', String(Math.round(state.duration)));
                    renderActMarkers();
                }
                updateBufferTelemetry();
                if (state.gateOpen) {
                    gateBufText.textContent = state.bufferPct > 0 ? `ready · ${state.bufferPct}%` : 'ready';
                    gateBufDot.classList.add('ready');
                }
                if (state.wantsPlay && audio.paused) {
                    if (state.virtualClock > 0.2 && state.virtualClock < state.duration - 0.5) {
                        try { audio.currentTime = state.virtualClock; } catch (_) {}
                    }
                    playWithWindUp();
                }
            }

            function initSameOriginAnalyser() {
                // Strictly ONLY on http/https (never on file:// so local preview never mutes!)
                const isHttp = location.protocol === 'http:' || location.protocol === 'https:';
                if (!isHttp || state.sourceConnected || state.audioExhausted) return;
                try {
                    const AudioCtx = window.AudioContext || window.webkitAudioContext;
                    if (!AudioCtx) return;
                    if (!state.audioCtx) state.audioCtx = new AudioCtx();
                    if (state.audioCtx.state === 'suspended') state.audioCtx.resume();

                    const src = state.audioCtx.createMediaElementSource(audio);
                    const analyser = state.audioCtx.createAnalyser();
                    // Ultra-low-latency 300+ BPM transient resolution (512 bins, 0.14 smoothing + time-domain click peak)
                    analyser.fftSize = 512;
                    analyser.smoothingTimeConstant = 0.14;

                    // Route through dynamic cinematic low-pass filter -> 3D Spatial Audio Mastering DSP -> Analyser
                    const { filterNode } = foley.attachToAudioContext(state.audioCtx, src);
                    const musicInput = filterNode || src;
                    if (filterNode) {
                        src.connect(filterNode);
                    }
                    const { sfxInput } = spatialAudio.attachGraph({
                        ctx: state.audioCtx,
                        musicInput,
                        analyser,
                    });
                    if (sfxInput) {
                        foley.setSfxDestination(sfxInput);
                    }

                    state.analyser = analyser;
                    state.freqData = new Uint8Array(analyser.frequencyBinCount);
                    state.timeData = new Uint8Array(analyser.fftSize);
                    state.sourceConnected = true;
                } catch (_) {
                    // Fail gracefully — audio continues natively untouched
                }
            }

            function getEffectiveVolume() {
                return state.muted ? 0 : state.volume;
            }

            function applyVolumeUI() {
                const eff = getEffectiveVolume();
                if (!state.rampRaf) {
                    audio.volume = eff;
                }
                volSlider.value = String(Math.round(state.volume * 100));
                btnMute.textContent = (state.muted || state.volume <= 0.001) ? '✕' : '♪';
                btnMute.classList.toggle('active', state.muted || state.volume <= 0.001);
                updateVinylGain();
            }

            // Subtle procedural vinyl crackle bed for vhs/glitch modes + Act V skip clicks
            const vinyl = {
                inited: false,
                srcNode: null,
                gainNode: null,
                init() {
                    if (this.inited || disposed) return;
                    try {
                        const AudioCtx = window.AudioContext || window.webkitAudioContext;
                        if (!AudioCtx) return;
                        if (!state.audioCtx) state.audioCtx = new AudioCtx();
                        if (state.audioCtx.state === 'suspended') state.audioCtx.resume();

                        const sr = state.audioCtx.sampleRate;
                        const len = sr * 2;
                        const buf = state.audioCtx.createBuffer(1, len, sr);
                        const data = buf.getChannelData(0);
                        for (let i = 0; i < len; i++) {
                            const r = Math.random();
                            // Rare warm crackle pops + faint tape hiss
                            data[i] = r > 0.9992 ? (Math.random() * 2 - 1) * 0.45 : (Math.random() * 2 - 1) * 0.012;
                        }
                        const src = state.audioCtx.createBufferSource();
                        src.buffer = buf;
                        src.loop = true;

                        const hp = state.audioCtx.createBiquadFilter();
                        hp.type = 'bandpass';
                        hp.frequency.value = 1850;
                        hp.Q.value = 0.7;

                        const gain = state.audioCtx.createGain();
                        gain.gain.value = 0.0;

                        src.connect(hp);
                        hp.connect(gain);
                        gain.connect(state.audioCtx.destination);
                        src.start();

                        this.srcNode = src;
                        this.gainNode = gain;
                        this.inited = true;
                    } catch (_) {}
                },
                dispose() {
                    try {
                        if (this.srcNode) {
                            this.srcNode.stop();
                            this.srcNode.disconnect();
                        }
                        if (this.gainNode) {
                            this.gainNode.disconnect();
                        }
                    } catch (_) {}
                    this.srcNode = null;
                    this.gainNode = null;
                    this.inited = false;
                },
                tickSkip() {
                    if (!this.inited || !state.audioCtx || state.muted || state.volume <= 0.01) return;
                    try {
                        const now = state.audioCtx.currentTime;
                        const osc = state.audioCtx.createOscillator();
                        const g = state.audioCtx.createGain();
                        osc.type = 'triangle';
                        osc.frequency.setValueAtTime(1400, now);
                        osc.frequency.exponentialRampToValueAtTime(220, now + 0.025);
                        g.gain.setValueAtTime(0.032 * state.volume, now);
                        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
                        osc.connect(g);
                        g.connect(state.audioCtx.destination);
                        osc.start(now);
                        osc.stop(now + 0.035);
                    } catch (_) {}
                },
                crackPorcelain() {
                    if (!state.audioCtx || state.muted || state.volume <= 0.01) return;
                    try {
                        if (state.audioCtx.state === 'suspended') state.audioCtx.resume();
                        const now = state.audioCtx.currentTime;
                        const freqs = [2480, 3920, 5140, 1760];
                        freqs.forEach((f, idx) => {
                            const osc = state.audioCtx.createOscillator();
                            const g = state.audioCtx.createGain();
                            osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
                            const t0 = now + idx * 0.045;
                            osc.frequency.setValueAtTime(f, t0);
                            osc.frequency.exponentialRampToValueAtTime(f * 0.62, t0 + 0.16);
                            g.gain.setValueAtTime(0.0001, t0);
                            g.gain.exponentialRampToValueAtTime(0.032 * state.volume, t0 + 0.008);
                            g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
                            osc.connect(g);
                            g.connect(state.audioCtx.destination);
                            osc.start(t0);
                            osc.stop(t0 + 0.24);
                        });
                    } catch (_) {}
                }
            };

            function updateVinylGain() {
                if (!vinyl.inited || !vinyl.gainNode || !state.audioCtx) return;
                const analogEnabled = cinemaState.opticalSettings.enableAnalog && cinemaState.opticalSettings.intensity > 0.05;
                const wantVinyl = analogEnabled && state.playing && !state.stalled && !state.muted && (state.effectiveFilter === 'vhs' || state.effectiveFilter === 'glitch');
                const target = wantVinyl ? (state.effectiveFilter === 'glitch' ? 0.085 : 0.055) * state.volume : 0.0;
                try {
                    vinyl.gainNode.gain.setTargetAtTime(target, state.audioCtx.currentTime, 0.12);
                } catch (_) {}
            }

            function cancelAudioRamp() {
                if (state.rampRaf) {
                    cancelAnimationFrame(state.rampRaf);
                    state.rampRaf = 0;
                }
            }

            function playWithWindUp() {
                cancelAudioRamp();
                state.wantsPlay = true;

                if (state.audioLocked) {
                    if (audio.ended || audio.currentTime >= state.duration - 0.15) {
                        audio.currentTime = 0;
                    }
                    applyAudioPlaybackSpeed();
                    audio.volume = 0.0;
                    audio.play().then(() => {
                        applyAudioPlaybackSpeed();
                        state.playing = true;
                        state.stalled = false;
                        stallPill.classList.remove('visible');
                        syncPlayButton();
                        updateMediaSessionState('playing');

                        const startMs = performance.now();
                        const durMs = 240;
                        const step = now => {
                            const p = clamp01((now - startMs) / durMs);
                            audio.volume = p * getEffectiveVolume();
                            if (p < 1 && state.playing) {
                                state.rampRaf = requestAnimationFrame(step);
                            } else {
                                audio.volume = getEffectiveVolume();
                                state.rampRaf = 0;
                            }
                        };
                        state.rampRaf = requestAnimationFrame(step);
                    }).catch(() => {});
                } else if (!state.audioExhausted) {
                    applyAudioPlaybackSpeed();
                    audio.volume = getEffectiveVolume();
                    audio.play().then(() => {
                        applyAudioPlaybackSpeed();
                        state.playing = true;
                        syncPlayButton();
                        updateMediaSessionState('playing');
                    }).catch(() => {
                        state.playing = true;
                        syncPlayButton();
                        if (state.audioExhausted) startMusicBox();
                    });
                } else {
                    if (state.virtualClock >= state.duration - 0.15) state.virtualClock = 0;
                    state.playing = true;
                    syncPlayButton();
                    startMusicBox();
                }
            }

            function pauseWithWindDown() {
                cancelAudioRamp();
                state.wantsPlay = false;

                if (!state.audioLocked) {
                    state.playing = false;
                    stopMusicBox();
                    syncPlayButton();
                    return;
                }

                // Mechanical music-box wind-down: decelerate cleanly from active custom speed & restore speed on pause
                const startVol = audio.volume;
                const startRate = Number.isFinite(audio.playbackRate) && audio.playbackRate > 0 ? audio.playbackRate : 1.0;
                const minWindRate = Math.max(0.42, startRate * 0.56);
                const startMs = performance.now();
                const durMs = 280;

                try {
                    if ('preservesPitch' in audio) audio.preservesPitch = false;
                    if ('mozPreservesPitch' in audio) audio.mozPreservesPitch = false;
                    if ('webkitPreservesPitch' in audio) audio.webkitPreservesPitch = false;
                } catch (_) {}

                state.playing = false;
                syncPlayButton();
                updateMediaSessionState('paused');

                const step = now => {
                    const p = clamp01((now - startMs) / durMs);
                    const ease = easeInOutCubic(p);
                    audio.playbackRate = Math.max(minWindRate, startRate - ease * (startRate - minWindRate));
                    audio.volume = Math.max(0, startVol * (1 - ease));
                    if (p < 1 && !state.wantsPlay) {
                        state.rampRaf = requestAnimationFrame(step);
                    } else {
                        state.rampRaf = 0;
                        if (!state.wantsPlay) {
                            audio.pause();
                            applyAudioPlaybackSpeed();
                            audio.volume = getEffectiveVolume();
                        }
                    }
                };
                state.rampRaf = requestAnimationFrame(step);
            }

            function togglePlay() {
                if (state.playing) pauseWithWindDown();
                else playWithWindUp();
            }

            audio.volume = getEffectiveVolume();
            audio.addEventListener('loadedmetadata', lockRealAudio, { signal });
            audio.addEventListener('canplay', () => {
                lockRealAudio();
                state.stalled = false;
                stallPill.classList.remove('visible');
            }, { signal });
            audio.addEventListener('progress', updateBufferTelemetry, { signal });
            audio.addEventListener('waiting', () => {
                if (state.playing && audio.readyState < 3) {
                    if (!state.stalled) state.stalledSinceMs = performance.now();
                    state.stalled = true;
                    stallPill.classList.add('visible');
                }
            }, { signal });
            audio.addEventListener('stalled', () => {
                if (state.playing && audio.readyState < 3) {
                    if (!state.stalled) state.stalledSinceMs = performance.now();
                    state.stalled = true;
                    stallPill.classList.add('visible');
                }
            }, { signal });
            audio.addEventListener('timeupdate', () => {
                if (!state.audioLocked || audio.seeking) return;
                const cur = audio.currentTime || 0;
                if (state.stalled && Math.abs(cur - state.lastAudioTime) > 0.004) {
                    state.stalled = false;
                    state.stalledSinceMs = 0;
                    stallPill.classList.remove('visible');
                }
            }, { signal });
            audio.addEventListener('seeked', () => {
                if (audio.readyState >= 2) {
                    state.stalled = false;
                    state.stalledSinceMs = 0;
                    stallPill.classList.remove('visible');
                }
                if (state.audioLocked) {
                    state.displayTime = audio.currentTime || 0;
                    state.virtualClock = state.displayTime;
                    state.lastAudioTime = state.displayTime;
                }
            }, { signal });
            audio.addEventListener('playing', () => {
                state.playing = true;
                state.stalled = false;
                stallPill.classList.remove('visible');
                syncPlayButton();
                updateMediaSessionState('playing');
            }, { signal });
            audio.addEventListener('pause', () => {
                if (state.audioLocked && !state.rampRaf) {
                    state.playing = false;
                    state.stalled = false;
                    stallPill.classList.remove('visible');
                    syncPlayButton();
                    updateMediaSessionState('paused');
                }
            }, { signal });
            audio.addEventListener('ended', () => {
                const nextId = resolveNextPlaylistTrack(state.trackId, autoPlaylistEnabled);
                if (nextId) {
                    switchTrack(nextId, { autoPlay: true, fromChapterEnd: true });
                    return;
                }
                state.playing = false;
                state.wantsPlay = false;
                state.stalled = false;
                stallPill.classList.remove('visible');
                syncPlayButton();
                updateMediaSessionState('paused');
            }, { signal });
            audio.addEventListener('error', () => {
                if (!disposed && !state.audioLocked) {
                    tryAudioCandidate(state.candIdx + 1);
                }
            }, { signal });

            /* Media Session API is managed by mediaSessionBridge.ts in CinemaStageShell */
            function setupMediaSession() {}

            function updateMediaSessionState(_playbackState) {}

            /* Delicate Procedural Music-Box Fallback (ONLY if all local audio files fail) */
            const { startMusicBox, stopMusicBox } = createMusicBoxFallback({
                getState: () => state,
                setAudioCtx: (nextCtx) => { state.audioCtx = nextCtx; },
                getEffectiveVolume,
            });

            /* ======================================================================
               15. ENTRY GATE READINESS (document.fonts.ready + 400ms GRACE)
               ====================================================================== */
            if (document.fonts && document.fonts.ready) {
                document.fonts.ready.then(() => {
                    state.fontsReady = true;
                    gateFontDot.classList.add('ready');
                    gateFontText.textContent = 'fonts · ready';
                    if (state.gateClickable) {
                        entryGate.classList.add('is-ready');
                        gateHint.textContent = 'touch anywhere to enter';
                    }
                }).catch(() => {
                    state.fontsReady = true;
                });
            } else {
                state.fontsReady = true;
                gateFontDot.classList.add('ready');
                gateFontText.textContent = 'fonts · ready';
            }

            gateGraceTimer = window.setTimeout(() => {
                if (disposed) return;
                state.gateClickable = true;
                entryGate.classList.add('is-ready');
                gateHint.textContent = 'touch anywhere to enter';
            }, 400);

            function unlockFromEntryGate(isAutoStart = false) {
                const auto = isAutoStart === true;
                if (!state.gateOpen || (!state.gateClickable && !auto)) return;
                state.gateOpen = false;
                entryGate.classList.add('dismissed');
                const enterNow = performance.now();
                cinemaState.enteredAtMs = enterNow;
                cinemaState.lastPointerActivityMs = enterNow;

                // 1) Request iOS 13+ gyroscope permission inside exact user tap handler
                if (!auto && parallax.needsIOSPerm && !parallax.gyroListening) {
                    parallax.requestGyroPermission();
                }

                // 2) Safely attach Same-Origin Web Audio Analyser, foley & subtle vinyl crackle
                if (!auto) {
                    initSameOriginAnalyser();
                    vinyl.init();
                    foley.playWindUpFoley(state.volume, state.muted);
                }

                // 3) Register Media Session metadata & controls
                setupMediaSession();

                // 4) Start playback with mechanical wind-up ramp
                playWithWindUp();
                triggerActIntertitle(state.act || 1);
            }

            entryGate.addEventListener('click', () => unlockFromEntryGate(false), { signal });
            entryGate.addEventListener('keydown', e => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    unlockFromEntryGate(false);
                }
            }, { signal });

            /* ======================================================================
               16. 5 ACT MARKERS, TRACK SWITCHER & TRANSCRIPT DRAWER BUILDERS
               ====================================================================== */
            function renderActMarkers() {
                scrubRail.querySelectorAll('.act-marker').forEach(el => el.remove());
                const dur = Math.max(1, state.duration);
                activeActs.forEach(a => {
                    const pct = clamp01(a.time / dur) * 100;
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = 'act-marker';
                    btn.style.left = `${pct.toFixed(2)}%`;
                    btn.setAttribute('aria-label', `Jump to Act ${a.roman} ${a.name} at ${a.label}`);

                    const tip = document.createElement('span');
                    tip.className = 'act-marker-tip';
                    tip.textContent = `Act ${a.roman} · ${a.name} · ${a.label}`;
                    btn.appendChild(tip);

                    btn.addEventListener('pointerdown', e => e.stopPropagation());
                    btn.addEventListener('click', e => {
                        e.stopPropagation();
                        seekTo(a.time);
                        if (!state.playing) playWithWindUp();
                    });
                    scrubRail.appendChild(btn);
                });
            }
            renderActMarkers();

            const transcriptRowEls = [];
            function syncTrackButtonsUI() {
                const track = getActiveTrack();
                if (btnTrackSwitch) {
                    btnTrackSwitch.textContent = track.dockLabel;
                    btnTrackSwitch.dataset.track = track.id;
                    btnTrackSwitch.classList.toggle('active', track.id !== 'carousel');
                }
                if (transcriptTitle) transcriptTitle.textContent = track.drawerTitle;
                if (transcriptSub) transcriptSub.textContent = track.drawerSub;
                if (btnDrawerTrackCarousel) {
                    const active = track.id === 'carousel';
                    btnDrawerTrackCarousel.classList.toggle('active', active);
                    btnDrawerTrackCarousel.setAttribute('aria-selected', String(active));
                }
                if (btnDrawerTrackHuntress) {
                    const active = track.id === 'huntress';
                    btnDrawerTrackHuntress.classList.toggle('active', active);
                    btnDrawerTrackHuntress.setAttribute('aria-selected', String(active));
                }
                if (btnDrawerTrackCustom) {
                    const active = track.id === 'custom';
                    btnDrawerTrackCustom.classList.toggle('active', active);
                    btnDrawerTrackCustom.setAttribute('aria-selected', String(active));
                }
                if (btnDrawerTrackCustom2) {
                    const active = track.id === 'custom2';
                    btnDrawerTrackCustom2.classList.toggle('active', active);
                    btnDrawerTrackCustom2.setAttribute('aria-selected', String(active));
                }
                if (btnDrawerTrackCustom3) {
                    const active = track.id === 'custom3';
                    btnDrawerTrackCustom3.classList.toggle('active', active);
                    btnDrawerTrackCustom3.setAttribute('aria-selected', String(active));
                }
                if (btnDrawerTrackCustom4) {
                    const active = track.id === 'custom4';
                    btnDrawerTrackCustom4.classList.toggle('active', active);
                    btnDrawerTrackCustom4.setAttribute('aria-selected', String(active));
                }
                if (btnDrawerTrackCustom5) {
                    const active = track.id === 'custom5';
                    btnDrawerTrackCustom5.classList.toggle('active', active);
                    btnDrawerTrackCustom5.setAttribute('aria-selected', String(active));
                }
                if (btnDrawerTrackCustom6) {
                    const active = track.id === 'custom6';
                    btnDrawerTrackCustom6.classList.toggle('active', active);
                    btnDrawerTrackCustom6.setAttribute('aria-selected', String(active));
                }
                if (stage) stage.dataset.track = track.id;
            }

            function buildTranscriptDrawer() {
                transcriptList.innerHTML = '';
                transcriptRowEls.length = 0;
                const frag = document.createDocumentFragment();
                if (activeCuts.length === 0) {
                    const note = document.createElement('div');
                    note.className = 'tr-row en-only';
                    note.style.cursor = 'default';
                    note.style.opacity = '0.72';
                    const instDesc = state.trackId === 'custom4'
                        ? 'Chapter 1 Boss — authentic WebGL shader BG (zero highway)'
                        : state.trackId === 'custom5'
                            ? 'for.loop (log() vs. A-Saph · 165 BPM Hardwave) — full shader & beam stage (zero highway)'
                            : 'Instrumental — Artcore × Breakcore archival visual montage';
                    note.innerHTML = `<span class="tr-time">INST</span><span class="tr-en">${instDesc}</span>`;
                    frag.appendChild(note);
                    activeActs.forEach(actInfo => {
                        const seekSec = typeof actInfo.time === 'number' ? actInfo.time : (actInfo.t || 0);
                        const row = document.createElement('button');
                        row.type = 'button';
                        row.className = 'tr-row en-only';
                        row.innerHTML = `<span class="tr-time">${formatMMSS(seekSec)}</span><span class="tr-en">ACT ${actInfo.roman} · ${actInfo.name}</span>`;
                        row.addEventListener('click', () => {
                            seekTo(seekSec);
                            if (!state.playing) playWithWindUp();
                        });
                        frag.appendChild(row);
                    });
                } else {
                    activeCuts.forEach(cut => {
                        const row = document.createElement('button');
                        row.type = 'button';
                        const isEnOnly = cut.lang === 'en';
                        row.className = `tr-row${isEnOnly ? ' en-only' : ''}${cut.wolfHowl ? ' is-wolf' : ''}`;
                        row.innerHTML = isEnOnly
                            ? `<span class="tr-time">${formatMMSS(cut.t)}</span><span class="tr-en">${cut.en}</span>`
                            : `<span class="tr-time">${formatMMSS(cut.t)}</span><span class="tr-th">${cut.fullThai}</span><span class="tr-en">${cut.en}</span>`;
                        row.addEventListener('click', () => {
                            seekTo(cut.t);
                            if (!state.playing) playWithWindUp();
                        });
                        frag.appendChild(row);
                        transcriptRowEls.push(row);
                    });
                }
                transcriptList.appendChild(frag);
                syncTrackButtonsUI();
            }
            buildTranscriptDrawer();

            function triggerReelSwitchFx(prevTrackId, nextTrackId) {
                if (!reelSwitchOverlay || state.gateOpen) return;
                const fromNum = getReelNumber(prevTrackId);
                const toNum = getReelNumber(nextTrackId);
                const nextMeta = getEpisodeMeta(nextTrackId);
                const packBadge = getPackReelBadge(nextTrackId);
                if (reelSwitchCode) {
                    reelSwitchCode.textContent = `${packBadge} · REEL ${fromNum} → ${toNum} · ${nextMeta.code.toUpperCase()}`;
                }
                if (reelSwitchTitle) {
                    reelSwitchTitle.textContent = nextMeta.title;
                }
                if (reelSwitchTimer) {
                    window.clearTimeout(reelSwitchTimer);
                    reelSwitchTimer = 0;
                }
                reelSwitchOverlay.classList.remove('fire');
                void reelSwitchOverlay.offsetWidth;
                reelSwitchOverlay.classList.add('fire');
                reelSwitchTimer = window.setTimeout(() => {
                    reelSwitchOverlay.classList.remove('fire');
                    reelSwitchTimer = 0;
                }, 620);
                if (typeof foley.playReelSwitchClick === 'function') {
                    foley.playReelSwitchClick(state.volume, state.muted);
                }
            }

            function switchTrack(nextTrackId, opts = {}) {
                if (!TRACK_CATALOG[nextTrackId]) return;
                const prevTrackId = state.trackId;
                const { autoPlay = false, fromChapterEnd = false, silent = false } = opts;
                const wasPlaying = state.playing || state.wantsPlay;
                const shouldPlay = autoPlay || wasPlaying;

                if (!silent && !state.gateOpen && prevTrackId !== nextTrackId) {
                    triggerReelSwitchFx(prevTrackId, nextTrackId);
                }

                if (state.rampRaf) {
                    cancelAnimationFrame(state.rampRaf);
                    state.rampRaf = 0;
                }
                try { audio.pause(); } catch (_) {}
                stopMusicBox();

                state.trackId = nextTrackId;
                const track = getActiveTrack();
                activeActs = track.acts;
                activeCuts = nextTrackId === 'huntress'
                    ? FINALE_CUTS
                    : nextTrackId === 'custom'
                        ? CUSTOM_CUTS
                        : nextTrackId === 'custom2'
                            ? CUSTOM2_CUTS
                            : nextTrackId === 'custom6'
                                ? CUSTOM6_CUTS
                                : (nextTrackId === 'custom3' || nextTrackId === 'custom4' || nextTrackId === 'custom5')
                                    ? []
                                    : CAROUSEL_CUTS;

                state.audioLocked = false;
                state.audioExhausted = false;
                state.candIdx = 0;
                state.stalled = false;
                state.stalledSinceMs = 0;
                state.lastAudioTime = -1;
                state.playing = false;
                state.wantsPlay = Boolean(shouldPlay);
                state.virtualClock = 0;
                state.displayTime = 0;
                state.duration = track.defaultDuration;
                state.act = 1;
                state.lastCutIdx = -1;
                state.lastRespawnedCutIdx = -1;
                state.activeGroups = [];
                lyric3dLastPaintMs = -1;
                lyric3dLastCount = -1;
                lyric3dLastCutIdx = -999;
                lyric3dWasDirty = false;
                lyric3dVersion++;
                headlessStoryLastMs = -1;
                headlessStoryAccumDt = 0;
                storyFrameVersion++;
                state.deadProgress = 0;
                state.deadCrackPlayed = false;
                state.crtCutFired = false;
                if (crtCut) crtCut.classList.remove('fire');
                if (shutterFlash) shutterFlash.classList.remove('fire');
                state.heartZeroVibrated = false;
                state.wolfHowlFired = false;
                cinemaState.lastSubCutIdx = -2;
                cinemaState.lastSubText = '';
                transientDetector.reset();
                resetFreeDragOrbit(dragOrbitState);
                dragPointerId = null;
                if (nextTrackId !== 'custom2' && cinemaState.cameraMode === 'cockpit') {
                    cinemaState.camModeIdx = 0;
                    cinemaState.cameraMode = 'auto';
                    if (btnCamMode) {
                        btnCamMode.textContent = 'cam: auto';
                        btnCamMode.classList.remove('active');
                    }
                }

                scrubBuf.style.width = '0%';
                scrubFill.style.width = '0%';
                scrubDot.style.left = '0%';
                timeCur.textContent = '00:00';
                timeDur.textContent = formatMMSS(state.duration);
                scrubBar.setAttribute('aria-valuemax', String(Math.round(state.duration)));
                scrubBar.setAttribute('aria-valuenow', '0');
                stage.setAttribute('data-act', '1');

                updateDeadShatter(0, performance.now() * 0.001, 0.016);
                renderActMarkers();
                buildTranscriptDrawer();
                setupMediaSession();
                updateBioAndFilters(0, 0, performance.now(), 0.016);
                syncPlayButton();

                tryAudioCandidate(0);

                // Default to 2.5D Story Diorama ('story') unless user manually chose another stage
                const preserveStage = Boolean(opts.preserveStage);
                if (introRuinBg) introRuinBg.resetTimeline();
                if (!preserveStage && !cinemaState.userManualStage && cinemaState.stageMode !== 'story') {
                    applyStageMode('story', true);
                } else {
                    // Re-sync Story Diorama vs Intro to Ruin WebGL BG render mode on every track switch
                    syncStoryDioramaRenderMode(cinemaState.stageMode);
                }

                if (!silent && !state.gateOpen) {
                    const nextMeta = getEpisodeMeta(nextTrackId);
                    showCinemaToast(
                        fromChapterEnd
                            ? `Auto-Pack ${getPackReelBadge(nextTrackId)} · ${nextMeta.code} ${nextMeta.title}`
                            : `${nextMeta.code} · ${nextMeta.title} (${nextMeta.durationLabel})`
                    );
                    triggerActIntertitle(1);
                }
            }

            function setTranscriptOpen(open) {
                state.transcriptOpen = open;
                transcriptDrawer.classList.toggle('open', open);
                drawerBackdrop.classList.toggle('open', open);
                transcriptDrawer.setAttribute('aria-hidden', String(!open));
                btnTranscript.classList.toggle('active', open);
                if (open && state.lastCutIdx >= 0 && transcriptRowEls[state.lastCutIdx]) {
                    transcriptRowEls[state.lastCutIdx].scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
            }

            /* ======================================================================
               17. TIMELINE, SEEK & AUDIO ENERGY ANALYSIS
               ====================================================================== */
            function getAudioTime() {
                return state.audioLocked ? (audio.currentTime || 0) : state.virtualClock;
            }

            function getLyricTime() {
                return state.displayTime - state.syncOffset;
            }

            function syncPlayButton() {
                btnPlay.textContent = state.playing ? '⏸' : '▶';
            }

            function seekTo(sec) {
                const clamped = clamp(sec, 0, state.duration);
                state.virtualClock = clamped;
                state.displayTime = clamped;
                state.stalled = false;
                state.stalledSinceMs = 0;
                state.lastAudioTime = clamped;
                stallPill.classList.remove('visible');
                if (state.audioLocked) {
                    try { audio.currentTime = clamped; } catch (_) {}
                }
                state.activeGroups = [];
                state.lastCutIdx = -1;
                state.lastRespawnedCutIdx = -1;
                lyric3dLastPaintMs = -1;
                lyric3dLastCount = -1;
                lyric3dLastCutIdx = -999;
                lyric3dWasDirty = false;
                lyric3dVersion++;
                headlessStoryLastMs = -1;
                headlessStoryAccumDt = 0;
                storyFrameVersion++;
                transientDetector.reset();
                if (introRuinBg) introRuinBg.resetTimeline();
                syncCutForTime(clamped - state.syncOffset, true);
            }

            function sampleAudioEnergy(nowSec, dt, act) {
                const isLivePlaying = state.playing && !state.stalled;
                let telem = null;
                const ctxRunning = !state.audioCtx || state.audioCtx.state === 'running';
                const audibleOutput = !state.muted && !audio.muted && (audio.volume || 0) > 0.005;
                if (state.analyser && state.freqData && isLivePlaying && ctxRunning && audibleOutput) {
                    state.analyser.getByteFrequencyData(state.freqData);
                    if (state.timeData) {
                        state.analyser.getByteTimeDomainData(state.timeData);
                    }
                    let fftSum = 0;
                    const probeBins = Math.min(64, state.freqData.length);
                    for (let i = 0; i < probeBins; i++) fftSum += state.freqData[i];
                    if (fftSum > 8) {
                        state.silentAnalyserSec = 0;
                        telem = transientDetector.update({
                            nowSec,
                            dt,
                            freqData: state.freqData,
                            timeData: state.timeData,
                            sampleRate: state.audioCtx ? state.audioCtx.sampleRate : 48000,
                            fftSize: state.analyser.fftSize,
                            playing: true,
                        });
                    } else {
                        state.silentAnalyserSec = (state.silentAnalyserSec || 0) + dt;
                        if (state.silentAnalyserSec < 0.35) {
                            telem = transientDetector.update({
                                nowSec,
                                dt,
                                freqData: state.freqData,
                                timeData: state.timeData,
                                sampleRate: state.audioCtx ? state.audioCtx.sampleRate : 48000,
                                fftSize: state.analyser.fftSize,
                                playing: true,
                            });
                        }
                    }
                }
                if (!telem && isLivePlaying) {
                    const tSong = state.displayTime || 0;
                    const isCustomTrack = state.trackId === 'custom';
                    const isCustom2Track = state.trackId === 'custom2';
                    const isCustom3Track = state.trackId === 'custom3';
                    const isCustom4Track = state.trackId === 'custom4';
                    const isCustom5Track = state.trackId === 'custom5';
                    const isCustom6Track = state.trackId === 'custom6';
                    const isCustomExtratone = isCustomTrack && tSong >= 196.8 && tSong < 238.5;
                    const isCustomSpeedcore = isCustomTrack && tSong >= 119.0 && tSong < 152.0;
                    const isCustomAcidArp = isCustomTrack && tSong >= 155.8 && tSong < 174.6;
                    const isCustomSwitch = isCustomTrack && tSong >= 46.2 && tSong < 65.6;
                    const isCustomBreakbeat = isCustomTrack && tSong >= 65.6 && tSong < 87.6;
                    const isCustomBridge =
                        isCustomTrack &&
                        ((tSong >= 152.0 && tSong < 155.8) ||
                            (tSong >= 174.6 && tSong < 176.0) ||
                            tSong >= 290.0);
                    const isCustom2Calm = isCustom2Track && ((tSong >= 52.5 && tSong < 74.2) || tSong >= 163.0);
                    const isCustom2Climax = isCustom2Track && tSong >= 96.2 && tSong < 163.0;
                    const isCustom2Ignition = isCustom2Track && tSong >= 27.5 && tSong < 52.5;
                    const isCustom3Blackout = isCustom3Track && tSong >= 128.0;
                    const isCustom3Brake =
                        isCustom3Track &&
                        ((tSong >= 17.76 && tSong < 18.286) ||
                            (tSong >= 91.16 && tSong < 91.429));
                    const isCustom3Calm =
                        isCustom3Track &&
                        ((tSong >= 27.43 && tSong < 36.57) ||
                            (tSong >= 73.14 && tSong < 86.86) ||
                            isCustom3Brake ||
                            isCustom3Blackout);
                    const isCustom3Glitch = isCustom3Track && tSong >= 54.86 && tSong < 64.0;
                    const isCustom3Climax = isCustom3Track && tSong >= 91.43 && tSong < 128.0;
                    const isCustom4Desat = isCustom4Track && tSong >= 87.771 && tSong <= 112.457;
                    const isCustom4BossDrop = isCustom4Track && ((tSong >= 46.629 && tSong < 87.771) || tSong >= 117.943);
                    const customBpm = isCustomExtratone
                        ? 280 + Math.min(80, ((tSong - 196.8) / 41.7) * 80)
                        : isCustomSpeedcore
                            ? 205 + Math.min(48, ((tSong - 119.0) / 33.0) * 48)
                            : isCustomAcidArp
                                ? 186 + Math.min(28, ((tSong - 155.8) / 18.8) * 28)
                                : isCustomBreakbeat
                                    ? 198
                                    : isCustomSwitch
                                        ? 162
                                        : isCustomBridge
                                            ? 116
                                            : 175;
                    const customIntensity = isCustomExtratone
                        ? 0.98
                        : isCustomSwitch || isCustomSpeedcore || isCustomBreakbeat || (tSong >= 176.0 && tSong < 196.8)
                            ? 0.90
                            : isCustomAcidArp
                                ? 0.78 + Math.min(0.16, ((tSong - 155.8) / 18.8) * 0.16)
                                : (tSong >= 25.8 && tSong < 46.2) || (tSong >= 238.5 && tSong < 280.0)
                                    ? 0.86
                                    : isCustomBridge
                                        ? 0.22
                                        : 0.64;
                    const custom2Bpm = isCustom2Calm ? 116 : 174;
                    const custom2Intensity = isCustom2Calm
                        ? 0.22
                        : isCustom2Climax
                            ? 0.86
                            : isCustom2Ignition
                                ? 0.80
                                : tSong >= 74.2 && tSong < 96.2
                                    ? 0.56
                                    : 0.34;
                    const custom3Bpm = isCustom3Blackout || isCustom3Brake ? 0 : 210;
                    const custom3Intensity = isCustom3Blackout || isCustom3Brake
                        ? 0.0
                        : isCustom3Climax
                            ? (tSong >= 109.71 ? 0.98 : 0.93)
                            : isCustom3Glitch
                                ? 0.82
                                : isCustom3Calm
                                    ? 0.24
                                    : tSong >= 18.29
                                        ? 0.86
                                        : (tSong >= 13.71 ? 0.64 : 0.44);
                    const custom4Bpm = isCustom4Desat ? 87.5 : 175;
                    const custom4Intensity = isCustom4Desat
                        ? 0.24
                        : isCustom4BossDrop
                            ? 0.92
                            : tSong >= 24.686
                                ? 0.76
                                : 0.46;
                    const isCustom5Blackout = isCustom5Track && ((tSong >= 56.5 && tSong < 61.1) || tSong >= 165.8);
                    const isCustom5Climax = isCustom5Track && tSong >= 96.0 && tSong < 154.0;
                    const isCustom5Drop1 = isCustom5Track && tSong >= 26.27 && tSong < 56.5;
                    const custom5Bpm = isCustom5Blackout ? 82.5 : 165;
                    const custom5Intensity = isCustom5Blackout
                        ? 0.18
                        : isCustom5Climax
                            ? 0.94
                            : isCustom5Drop1
                                ? 0.86
                                : tSong >= 92.64 && tSong < 96.0
                                    ? 0.78
                                    : 0.48;
                    const custom6Phase = isCustom6Track ? resolveEdgeOfGroundPhase(tSong) : null;
                    const isCustom6Calm =
                        custom6Phase === 'prelude' ||
                        custom6Phase === 'plastic-moon' ||
                        custom6Phase === 'dawn-bridge' ||
                        custom6Phase === 'coda';
                    const isCustom6Drop =
                        custom6Phase === 'drop1-neuro' ||
                        custom6Phase === 'drop2-neuro' ||
                        custom6Phase === 'drop3-artcore';
                    const custom6Bpm = isCustom6Calm ? 96 : 192;
                    const custom6Intensity = custom6Phase === 'coda'
                        ? 0.24
                        : custom6Phase === 'final-climax'
                            ? 0.96
                            : isCustom6Drop
                                ? 0.92
                                : custom6Phase === 'chorus1' || custom6Phase === 'eternity-chorus'
                                    ? 0.84
                                    : custom6Phase === 'little-fox'
                                        ? 0.68
                                        : isCustom6Calm
                                            ? 0.32
                                            : 0.54;
                    const bpm = isCustomTrack
                        ? customBpm
                        : isCustom2Track
                            ? custom2Bpm
                            : isCustom3Track
                                ? custom3Bpm
                                : isCustom4Track
                                    ? custom4Bpm
                                    : isCustom5Track
                                        ? custom5Bpm
                                        : isCustom6Track
                                            ? custom6Bpm
                                            : (act >= 4 ? 138 : (act === 3 ? 124 : 108));
                    const intensity = isCustomTrack
                        ? customIntensity
                        : isCustom2Track
                            ? custom2Intensity
                            : isCustom3Track
                                ? custom3Intensity
                                : isCustom4Track
                                    ? custom4Intensity
                                    : isCustom5Track
                                        ? custom5Intensity
                                        : isCustom6Track
                                            ? custom6Intensity
                                                : (act === 1 ? 0.32 : (act === 2 ? 0.38 : (act === 3 ? 0.56 : (act === 4 ? 0.78 : 0.68))));
                    telem = transientDetector.updateSynthetic({
                        songTimeSec: state.displayTime || nowSec,
                        dt,
                        bpm,
                        intensity,
                        calmPiano: isCustomBridge || isCustom2Calm || isCustom3Calm || isCustom4Desat || isCustom5Blackout || isCustom6Calm,
                        minigunBurst: isCustomExtratone || (isCustomSpeedcore && tSong >= 139.0) || (isCustom3Climax && tSong >= 109.71) || custom6Phase === 'drop3-artcore',
                        playing: true,
                    });
                } else if (!telem) {
                    telem = transientDetector.update({
                        nowSec,
                        dt,
                        freqData: null,
                        playing: false,
                    });
                }

                state.bass = telem.bass;
                state.mid = telem.mid;
                state.treble = telem.treble;
                state.beatPulse = telem.kickImpulse;
                state.kickImpulse = telem.kickImpulse;
                state.kickFired = telem.kickFired;
                state.kickCount = telem.kickCount;
                state.kickRateHz = telem.kickRateHz;
                state.minigunHeat = telem.minigunHeat;
                state.snareImpulse = telem.snareImpulse;
                state.snareFired = telem.snareFired;
                state.dropImpact = telem.dropImpact;
                state.energy = telem.energy;
            }

            /* ======================================================================
               18. LIVE BIO CORRUPTION & INLINE SVG FILTER MODULATION
               ====================================================================== */
            function computeHeart(t) {
                return computeHeartForTrack(state.trackId, t);
            }

            function triggerActIntertitle(actId) {
                const info = activeActs.find(a => a.id === actId);
                if (!info || state.gateOpen) return;
                actInterRoman.textContent = (state.trackId === 'huntress' && actId === 1)
                    ? 'EPISODE I · FINALE'
                    : (state.trackId === 'custom' && actId === 1)
                        ? 'EPISODE CUSTOM · HYPERTRANCE'
                        : (state.trackId === 'custom2' && actId === 1)
                            ? 'EPISODE CUSTOM 2 · ETHEREAL WINTER'
                            : (state.trackId === 'custom3' && actId === 1)
                                ? 'EPISODE CUSTOM 3 · BINARY DATA'
                                : (state.trackId === 'custom4' && actId === 1)
                                    ? 'EPISODE CUSTOM 4 · INTRO TO RUIN'
                                    : (state.trackId === 'custom5' && actId === 1)
                                        ? 'EPISODE CUSTOM 5 · FOR.LOOP'
                                        : (state.trackId === 'custom6' && actId === 1)
                                            ? 'EPISODE CUSTOM 6 · EDGE OF GROUND'
                                            : `ACT ${info.roman}`;
                actInterName.textContent = info.name;
                actIntertitle.classList.remove('visible');
                void actIntertitle.offsetWidth;
                actIntertitle.classList.add('visible');
                cinemaState.intertitleActive = true;

                // Subtle analog film-burn transition & low resonant chime on Act changes
                cinemaState.filmBurnFlash = 1.0;
                if (filmBurnLayer) {
                    filmBurnLayer.classList.remove('fire');
                    void filmBurnLayer.offsetWidth;
                    filmBurnLayer.classList.add('fire');
                }
                if (actId > 1 && state.playing) {
                    foley.playActTransitionChime(state.volume, state.muted, actId);
                }

                clearTimeout(state.actFlashTimer);
                state.actFlashTimer = setTimeout(() => {
                    actIntertitle.classList.remove('visible');
                    cinemaState.intertitleActive = false;
                }, 2100);
            }

            function fireShutterFlash() {
                if (state.trackId !== 'carousel') return;
                shutterFlash.classList.remove('fire');
                void shutterFlash.offsetWidth;
                shutterFlash.classList.add('fire');
                camera.impulseShake(18);
                parallax.impulseJolt(1.2);
                foley.triggerMufflePulse(0.95, 0.95);
            }

            function fireAbruptCrtCut() {
                if (state.trackId !== 'carousel') return;
                crtCut.classList.remove('fire');
                void crtCut.offsetWidth;
                crtCut.classList.add('fire');
                camera.impulseShake(22);
                haptic(22);
                foley.playCrtPowerOff(state.volume, state.muted);
            }

            // Maps each cue (Chapter 0 Thai or Episode 1 Finale English) to its matching F-E-M-B-O-Y thematic trait
            function resolveAcrosticTrait(cut) {
                if (!cut) return null;
                if (cut.lang === 'en') {
                    const low = (cut.en || '').toLowerCase();
                    if (/nightmare|blood|tear|flesh|wolf/.test(low)) return 'F';
                    if (/alone|model home|lost|night/.test(low)) return 'E';
                    if (/dream|snow|warmth|ember|stars|heart|longed/.test(low)) return 'M';
                    if (/dust|consequence|fallen/.test(low)) return 'B';
                    if (/trusting|desires|faithlessness|child/.test(low)) return 'O';
                    if (/kneel|yours|purpose|held|soften|slowly/.test(low)) return 'Y';
                    return null;
                }
                const txt = cut.fullThai;
                if (/กลัว|เจ็บตัว|ล้ม|ทำร้าย|คุณแม่|ขอร้อง/.test(txt)) return 'F';
                if (/อยู่ไหน|หายไปไหน|ไม่มีใคร|ออกไป/.test(txt)) return 'E';
                if (/รักของแม่|ความสุข|กลับบ้าน|จากมา|บรรเลง|หัวใจ/.test(txt)) return 'M';
                if (/หยุดไม่ได้|มึนหัว|ลงได้ไหม|ลงหน่อย|ช่วยหนู|ลมหายใจ|จางหาย/.test(txt)) return 'B';
                if (/ห้ามใจ|อดีต|แค่ม้าหมุน|เดินลง|อะไรไหม|ใช่ไหม/.test(txt)) return 'O';
                if (/อย่าหยุด|อย่าเพิ่งช้า|หัวเราะ|หมุนไป|ขอโทษ|อย่าลง/.test(txt)) return 'Y';
                return null;
            }

            function updateAcrosticHighlight(trait) {
                if (state.activeTrait === trait) return;
                state.activeTrait = trait;
                for (let i = 0; i < acrosticEls.length; i++) {
                    const el = acrosticEls[i];
                    el.classList.toggle('lit', el.dataset.trait === trait);
                }
            }

            function updateStepDownEscalation(act) {
                if (state.trackId === 'custom') {
                    const tNow = state.displayTime || 0;
                    const label = tNow >= 280.0
                        ? '[ tape-stop outro ✦ ]'
                        : tNow >= 238.5
                            ? '[ hypertrance climax ]'
                            : tNow >= 196.8
                                ? '[ 600 bpm singularity ]'
                                : tNow >= 155.8 && tNow < 176.0
                                    ? '[ 303 acid acceleration ]'
                                    : tNow >= 152.0 && tNow < 155.8
                                        ? '[ cradle of time ]'
                                        : (tNow >= 77.5 && tNow < 87.6)
                                            ? '[ breakbeat fracture ]'
                                            : (tNow >= 46.2 && tNow < 77.5)
                                                ? '[ switch overload ]'
                                                : '[ getting physical ]';
                    if (btnStepDown.textContent !== label) {
                        btnStepDown.textContent = label;
                    }
                    btnStepDown.classList.remove('fractured', 'locked-loop');
                    return 0;
                }
                if (state.trackId === 'custom2') {
                    const tNow = state.displayTime || 0;
                    const label = tNow >= 163.0
                        ? '[ ethereal winter ✦ ]'
                        : tNow >= 96.2
                            ? '[ become one again ]'
                            : tNow >= 74.2
                                ? '[ fading in shade ]'
                                : tNow >= 52.5
                                    ? '[ the stellar sky ]'
                                    : tNow >= 27.5
                                        ? '[ fireworks afar ]'
                                        : '[ orbital drift ]';
                    if (btnStepDown.textContent !== label) {
                        btnStepDown.textContent = label;
                    }
                    btnStepDown.classList.remove('fractured', 'locked-loop');
                    return 0;
                }
                if (state.trackId === 'custom6') {
                    const phase = resolveEdgeOfGroundPhase(state.displayTime || 0);
                    const label = phase === 'coda'
                        ? '[ edge of ground ✦ ]'
                        : phase === 'final-climax'
                            ? '[ nameless cliff ]'
                            : phase === 'dawn-bridge'
                                ? '[ unmelting dawn ]'
                                : phase === 'drop3-artcore'
                                    ? '[ artcore overdrive ]'
                                    : phase === 'eternity-chorus'
                                        ? '[ proof of eternity ]'
                                        : phase === 'plastic-moon'
                                            ? '[ plastic moon ]'
                                            : phase === 'drop1-neuro' || phase === 'drop2-neuro'
                                                ? '[ 192 bpm neurofunk ]'
                                                : phase === 'little-fox'
                                                    ? '[ little fox road ]'
                                                    : phase === 'chorus1'
                                                        ? '[ horizon threshold ]'
                                                        : '[ waking dream ]';
                    if (btnStepDown.textContent !== label) {
                        btnStepDown.textContent = label;
                    }
                    btnStepDown.classList.remove('fractured', 'locked-loop');
                    return 0;
                }
                if (state.trackId === 'custom5') {
                    const tNow = state.displayTime || 0;
                    const label = tNow >= 154.0
                        ? '[ hardwave outro ]'
                        : tNow >= 96.0
                            ? '[ climax · jacket2 ]'
                            : tNow >= 92.64
                                ? '[ state of hardwave ]'
                                : tNow >= 56.5
                                    ? '[ calm beams ]'
                                    : tNow >= 26.27
                                        ? '[ drop 1 · bloom ]'
                                        : '[ for.loop ]';
                    if (btnStepDown.textContent !== label) {
                        btnStepDown.textContent = label;
                    }
                    btnStepDown.classList.remove('fractured', 'locked-loop');
                    return 0;
                }
                if (state.trackId === 'custom4') {
                    const tNow = state.displayTime || 0;
                    const label = tNow >= 117.943
                        ? '[ boss awakened ]'
                        : tNow >= 87.771 && tNow <= 112.457
                            ? '[ hollow monochrome ]'
                            : tNow >= 45.943
                                ? '[ be afraid. ]'
                                : tNow >= 24.686
                                    ? '[ glitch storm ]'
                                    : '[ intro to ruin ]';
                    if (btnStepDown.textContent !== label) {
                        btnStepDown.textContent = label;
                    }
                    btnStepDown.classList.remove('fractured', 'locked-loop');
                    return 0;
                }
                if (state.trackId === 'custom3') {
                    const tNow = state.displayTime || 0;
                    const label = tNow >= 128.0
                        ? '[ ... ]'
                        : tNow >= 91.429
                            ? '[ final life-flash ]'
                            : tNow >= 73.143
                                ? '[ lucid reprise ]'
                                : tNow >= 54.857
                                    ? '[ stuttered tape ]'
                                    : tNow >= 18.286
                                        ? '[ memory storm ]'
                                        : '[ binary flashback ]';
                    if (btnStepDown.textContent !== label) {
                        btnStepDown.textContent = label;
                    }
                    btnStepDown.classList.remove('fractured', 'locked-loop');
                    return 0;
                }
                if (state.trackId === 'huntress') {
                    const label = act >= 5 ? '[ still persist ]' : (act >= 4 ? '[ hold my ember ]' : '[ keep watching ]');
                    if (btnStepDown.textContent !== label) {
                        btnStepDown.textContent = label;
                    }
                    btnStepDown.classList.remove('fractured', 'locked-loop');
                    return 0;
                }
                const tier = Math.max(
                    act >= 5 ? 3 : (act === 4 ? 2 : (act === 3 ? 1 : 0)),
                    state.refusalCount >= 7 ? 3 : (state.refusalCount >= 5 ? 2 : (state.refusalCount >= 3 ? 1 : 0))
                );
                let label = '[ step down ]';
                if (tier === 1) label = "[ don't leave ]";
                else if (tier === 2) label = "[ can't step down ]";
                else if (tier >= 3) label = '[ still spinning ]';

                if (btnStepDown.textContent !== label) {
                    btnStepDown.textContent = label;
                }
                btnStepDown.classList.toggle('fractured', tier === 2);
                btnStepDown.classList.toggle('locked-loop', tier >= 3);
                return tier;
            }

            /* ======================================================================
               18B. DEAD PHASE — 3D PORCELAIN SHATTER & SLOW-MOTION FALL ENGINE
                    (Modularized in ./bioShatterSystem.ts)
               ====================================================================== */
            const {
                deadCam,
                updateDeadShatter,
                dispose: disposeBioShatter,
            } = createBioShatterController({
                stage,
                bioCard3d,
                bioStage3d,
                dcShardField,
                dcCrackSvg,
                bgCanvas,
                backCanvas,
                getState: () => state,
                setDeadProgress: (p) => { state.deadProgress = p; },
                setDeadCrackPlayed: (played) => { state.deadCrackPlayed = played; },
                onCrackImpact: () => {
                    foley.playPorcelainCrack(state.volume, state.muted);
                    foley.triggerMufflePulse(0.85, 0.85);
                    camera.impulseShake(14);
                    parallax.impulseJolt(0.95);
                },
            });

            function updateBioAndFilters(rawTime, lyricTime, nowMs, dt = 0.016) {
                // Keep all narrative milestones, heart curve, shatter, and filters strictly locked to lyricTime
                const t = lyricTime;
                const isCarousel = state.trackId === 'carousel';
                const isFinale = state.trackId === 'huntress';
                const isCustom = state.trackId === 'custom';
                const isCustom2 = state.trackId === 'custom2';
                const isCustom3 = state.trackId === 'custom3';
                const isCustom4 = state.trackId === 'custom4';
                const isCustom5 = state.trackId === 'custom5';
                const isCustom6 = state.trackId === 'custom6';
                let act = 1;
                let statusText = 'having fun';
                let whisper = 'wanna get on a carousel?';
                let isThai = false;
                let autoFilter = 'porcelain';
                let footerPrefix = 'last: sorry · today: never';
                let spCopy = "— can't step down";

                if (isCustom6) {
                    const phase = resolveEdgeOfGroundPhase(t);
                    if (t >= 344.18) act = 5;
                    else if (t >= 230.40) act = 4;
                    else if (t >= 154.50) act = 3;
                    else if (t >= 62.76) act = 2;

                    if (phase === 'coda') {
                        statusText = 'unfading echo';
                        whisper = 'until the day i return to tell you everything';
                        autoFilter = 'porcelain';
                        footerPrefix = 'ep.custom 6 · starlight horizon';
                        spCopy = '— until i return';
                    } else if (phase === 'final-climax') {
                        const isCliff = t >= 421.82;
                        statusText = isCliff ? 'nameless cliff' : 'infinite road';
                        whisper = isCliff
                            ? 'howling atop a nameless cliff · edge of ground'
                            : 'carrying these memories back home · tens of thousands of years';
                        autoFilter = isCliff ? 'kodak2383' : 'cinema';
                        footerPrefix = 'ep.custom 6 · act v · 192 bpm';
                        spCopy = isCliff ? '— edge of ground' : '— infinite road';
                    } else if (phase === 'dawn-bridge') {
                        statusText = 'unmelting snow';
                        whisper = 'beneath a morning sun where snow never melts';
                        autoFilter = 'frost';
                        footerPrefix = 'ep.custom 6 · act v · dawn';
                        spCopy = '— woven earth';
                    } else if (phase === 'drop3-artcore') {
                        statusText = 'astrolabe fracture';
                        whisper = '192 bpm artcore overdrive · star-chart detonation';
                        autoFilter = 'overdrive';
                        footerPrefix = 'ep.custom 6 · act iv · 192 bpm';
                        spCopy = '— artcore overdrive';
                    } else if (phase === 'eternity-chorus') {
                        statusText = t >= 271.68 ? 'proof of eternity' : 'picture book seam';
                        whisper = t >= 271.68
                            ? 'embracing a heart that is truly real'
                            : 'a frayed seam woven inside a miniature garden';
                        autoFilter = 'eterna';
                        footerPrefix = 'ep.custom 6 · act iv';
                        spCopy = '— proof of eternity';
                    } else if (phase === 'plastic-moon') {
                        statusText = 'plastic moon';
                        whisper = 'reflected inside your plastic eyes · i remember';
                        autoFilter = 'nocturne';
                        footerPrefix = 'ep.custom 6 · act iii';
                        spCopy = '— mirrored eyes';
                    } else if (phase === 'drop1-neuro' || phase === 'drop2-neuro') {
                        statusText = phase === 'drop1-neuro' ? 'prism rupture' : 'star-map surge';
                        whisper = '192 bpm neurofunk fracturing the painted horizon';
                        autoFilter = 'cinestill';
                        footerPrefix = 'ep.custom 6 · 192 bpm dnb';
                        spCopy = '— neurofunk drop';
                    } else if (phase === 'little-fox') {
                        statusText = 'little fox';
                        whisper = 'wandering straight ruler-drawn roads · aiming for the sky';
                        autoFilter = 'archival';
                        footerPrefix = 'ep.custom 6 · act iii';
                        spCopy = '— ruler-drawn road';
                    } else if (phase === 'chorus1') {
                        statusText = 'horizon threshold';
                        whisper = 'o stars, do not drift away · sea & earth rim';
                        autoFilter = 'eterna';
                        footerPrefix = 'ep.custom 6 · act ii';
                        spCopy = '— 大地の閾を探して';
                    } else if (phase === 'verse1') {
                        statusText = 'imitation earth';
                        whisper = 'a waking dream that never breaks · righteous circle';
                        autoFilter = 'eterna';
                        footerPrefix = 'ep.custom 6 · act i';
                        spCopy = '— waking dream';
                    } else {
                        statusText = 'star chart prelude';
                        whisper = 'camellia feat. hatsune miku · 192 bpm artcore dnb';
                        autoFilter = 'eterna';
                        footerPrefix = 'ep.custom 6 · camellia feat. miku';
                        spCopy = '— star chart';
                    }
                } else if (isCustom5) {
                    if (t >= 96.0) act = 5;
                    else if (t >= 92.64) act = 4;
                    else if (t >= 56.5) act = 3;
                    else if (t >= 26.27) act = 2;

                    if (t >= 154.0) {
                        statusText = 'shutdown';
                        whisper = 'for.loop outro · hardwave fade';
                        autoFilter = 'cinestill';
                        footerPrefix = 'ep.custom 5 · for.loop · outro';
                        spCopy = '— end of loop';
                    } else if (t >= 96.0) {
                        statusText = 'climax loop';
                        whisper = 'jacket2 floating · double-beat bloom & rgb split';
                        autoFilter = 'cinestill';
                        footerPrefix = 'ep.custom 5 · for.loop · act v';
                        spCopy = '— 165 bpm hardwave';
                    } else if (t >= 92.64) {
                        statusText = 'hardwave';
                        whisper = 'THIS IS A STATE OF HARDWAVE';
                        autoFilter = 'cinestill';
                        footerPrefix = 'ep.custom 5 · for.loop · act iv';
                        spCopy = '— pixelate break';
                    } else if (t >= 56.5) {
                        statusText = 'beam drift';
                        whisper = 'blackout lift · additive light beams & bulge';
                        autoFilter = 'cinestill';
                        footerPrefix = 'ep.custom 5 · for.loop · act iii';
                        spCopy = '— shader stage';
                    } else if (t >= 26.27) {
                        statusText = 'drop 1';
                        whisper = '165 bpm hardwave bloom & radial rgb split';
                        autoFilter = 'cinestill';
                        footerPrefix = 'ep.custom 5 · for.loop · act ii';
                        spCopy = '— log() vs. a-saph';
                    } else {
                        statusText = 'for.loop';
                        whisper = 'log() vs. a-saph · 165 bpm hardwave shader stage';
                        autoFilter = 'cinestill';
                        footerPrefix = 'ep.custom 5 · log() vs. a-saph';
                        spCopy = '— shader stage (no highway)';
                    }
                } else if (isCustom4) {
                    if (t >= 117.943) act = 5;
                    else if (t >= 87.771) act = 4;
                    else if (t >= 45.943) act = 3;
                    else if (t >= 24.686) act = 2;

                    if (t >= 117.943) {
                        statusText = 'boss awakened';
                        whisper = 'chapter 1 boss cg · 175 bpm ruin drop';
                        autoFilter = 'cinema';
                        footerPrefix = 'ep.custom 4 · intro to ruin · act v';
                        spCopy = '— boss cg reveal';
                    } else if (t >= 87.771 && t <= 112.457) {
                        statusText = 'hollow drain';
                        whisper = 'saturation drained into shattered glass';
                        autoFilter = 'mono';
                        footerPrefix = 'ep.custom 4 · intro to ruin · act iv';
                        spCopy = '— monochrome void';
                    } else if (t >= 45.943) {
                        statusText = 'be afraid.';
                        whisper = 'child of man · 50-slice glitch storm';
                        autoFilter = 'cinema';
                        footerPrefix = 'ep.custom 4 · intro to ruin · act iii';
                        spCopy = '— child of man';
                    } else if (t >= 24.686) {
                        statusText = 'glitch onset';
                        whisper = 'radial rgb split & faceted mosaic';
                        autoFilter = 'cinema';
                        footerPrefix = 'ep.custom 4 · intro to ruin · act ii';
                        spCopy = '— 175 bpm shader bg';
                    } else {
                        statusText = 'ch1 boss';
                        whisper = 'golden beams over shattered glass mosaic';
                        autoFilter = 'cinema';
                        footerPrefix = 'ep.custom 4 · a-saph · 175 bpm';
                        spCopy = '— shader bg (no highway)';
                    }
                } else if (isCustom3) {
                    if (t >= 91.429) act = 5;
                    else if (t >= 73.143) act = 4;
                    else if (t >= 54.857) act = 3;
                    else if (t >= 18.286) act = 2;

                    if (t >= 128.0) {
                        statusText = 'end of reel';
                        whisper = 'projection shutter closed';
                        autoFilter = 'mono';
                        footerPrefix = 'ep.custom 3 · binary data · 02:09';
                        spCopy = '— end of reel';
                    } else if (t >= 91.429) {
                        statusText = 'overdrive';
                        whisper = 'maximum velocity breakcore montage';
                        autoFilter = 'overdrive';
                        footerPrefix = 'ep.custom 3 · act v · final overdrive';
                        spCopy = '— artcore × breakcore';
                    } else if (t >= 73.143) {
                        statusText = 'lucid reprise';
                        whisper = 'clean arpeggio reprise into final riser';
                        autoFilter = 'dawn';
                        footerPrefix = 'ep.custom 3 · act iv · euphoric reprise';
                        spCopy = '— archival reel';
                    } else if (t >= 54.857) {
                        statusText = 'glitch stutter';
                        whisper = 'chopped tape stabs & skipping shutter';
                        autoFilter = 'glitch';
                        footerPrefix = 'ep.custom 3 · act iii · stutter breakdown';
                        spCopy = '— tape stutter';
                    } else if (t >= 27.429 && t < 36.571) {
                        statusText = 'liquid strings';
                        whisper = 'soaring strings gliding over liquid dnb';
                        autoFilter = 'dawn';
                        footerPrefix = 'ep.custom 3 · act ii · liquid strings';
                        spCopy = '— soaring strings';
                    } else if (t >= 18.286) {
                        statusText = 'breakcore drop';
                        whisper = 'sliced amen breaks cycling archival frames';
                        autoFilter = 'velvet';
                        footerPrefix = 'ep.custom 3 · act ii · breakcore surge';
                        spCopy = '— breakcore cascade';
                    } else {
                        statusText = 'signal intro';
                        whisper = 'bright arpeggios rising into vinyl brake';
                        autoFilter = 'frost';
                        footerPrefix = 'ep.custom 3 · binary data · non-canon';
                        spCopy = '— artcore × breakcore';
                    }
                } else if (isCustom2) {
                    if (t >= 96.2) act = 5;
                    else if (t >= 74.2) act = 4;
                    else if (t >= 52.5) act = 3;
                    else if (t >= 27.5) act = 2;

                    if (t >= 163.0) {
                        statusText = 'ethereal winter';
                        whisper = 'a vessel drifting past the fading blast';
                        autoFilter = 'frost';
                        footerPrefix = 'ep.custom 2 · winter coda · 03:13';
                        spCopy = '— become one again';
                    } else if (t >= 96.2) {
                        statusText = 'become one';
                        whisper = "if i'm just a memory, why do i breathe?";
                        autoFilter = 'velvet';
                        footerPrefix = 'ep.custom 2 · act v · ethereal winter';
                        spCopy = '— watching from the starship';
                    } else if (t >= 74.2) {
                        statusText = 'fading spring';
                        whisper = 'slowly drift away, end up in a shade';
                        autoFilter = 'dawn';
                        footerPrefix = 'ep.custom 2 · act iv · springtime fades';
                        spCopy = '— not enough to stay';
                    } else if (t >= 52.5) {
                        statusText = 'stellar sky';
                        whisper = 'the sky was too blue in my chest';
                        autoFilter = 'frost';
                        footerPrefix = 'ep.custom 2 · act iii · stellar sky';
                        spCopy = '— the self i tried to hide';
                    } else if (t >= 27.5) {
                        statusText = 'ignition';
                        whisper = 'would you cry as fireworks shine?';
                        autoFilter = 'overdrive';
                        footerPrefix = 'ep.custom 2 · act ii · horizon blast';
                        spCopy = '— distant explosion afar';
                    } else {
                        statusText = 'orbital drift';
                        whisper = 'starship clearing the upper atmosphere';
                        autoFilter = 'lilac';
                        footerPrefix = 'ep.custom 2 · ethereal winter · 03:13';
                        spCopy = '— looking back from afar';
                    }
                } else if (isCustom) {
                    if (t >= 196.8) act = 5;
                    else if (t >= 152.0) act = 4;
                    else if (t >= 87.6) act = 3;
                    else if (t >= 25.8) act = 2;

                    if (t >= 280.0) {
                        statusText = 'tape-stop';
                        whisper = 'turntable slowing down into cosmic silence';
                        autoFilter = 'dawn';
                        footerPrefix = 'ep.custom · outro · 05:06';
                        spCopy = '— more than just hypertrance';
                    } else if (t >= 238.5) {
                        statusText = 'supernova';
                        whisper = "tonight we're getting physical";
                        autoFilter = 'overdrive';
                        footerPrefix = 'ep.custom · act v · supernova';
                        spCopy = "— don't be catchin' feelings";
                    } else if (t >= 196.8) {
                        statusText = '600 bpm';
                        whisper = 'singularity speedcore overload';
                        autoFilter = 'glitch';
                        footerPrefix = 'ep.custom · act v · extratone';
                        spCopy = '— hypertrance singularity';
                    } else if (t >= 176.0) {
                        statusText = 'rawstyle';
                        whisper = 'the stars aligned — siren detonation';
                        autoFilter = 'velvet';
                        footerPrefix = 'ep.custom · act iv · assault';
                        spCopy = '— stars aligning';
                    } else if (t >= 155.8) {
                        statusText = 'acid riser';
                        whisper = '303 acid arpeggio accelerating';
                        autoFilter = 'overdrive';
                        footerPrefix = 'ep.custom · act iv · acid build';
                        spCopy = '— acid acceleration';
                    } else if (t >= 152.0) {
                        statusText = 'cradle of time';
                        whisper = 'a melody composed in the cradle of time';
                        autoFilter = 'frost';
                        footerPrefix = 'ep.custom · act iv · bridge';
                        spCopy = '— cradle of time';
                    } else if (t >= 139.0) {
                        statusText = 'frenchcore';
                        whisper = 'pitched-up climax kicks into crash';
                        autoFilter = 'glitch';
                        footerPrefix = 'ep.custom · act iii · climax';
                        spCopy = '— frenchcore surge';
                    } else if (t >= 119.0) {
                        statusText = 'velocity';
                        whisper = 'cynical euphoria · drop ii';
                        autoFilter = 'overdrive';
                        footerPrefix = 'ep.custom · act iii · drop ii';
                        spCopy = "— 'cuz i'm cynical baby";
                    } else if (t >= 87.6) {
                        statusText = 'euphoria';
                        whisper = "don't be catchin' feelings 'cuz i'm cynical";
                        autoFilter = 'lilac';
                        footerPrefix = 'ep.custom · act iii · verse';
                        spCopy = '— lead the way, hold me';
                    } else if (t >= 77.5) {
                        statusText = 'breakbeat';
                        whisper = 'jungle breakbeat switch fracture';
                        autoFilter = 'glitch';
                        footerPrefix = 'ep.custom · act ii · breakbeat';
                        spCopy = '— jungle breakbeat';
                    } else if (t >= 46.2) {
                        statusText = 'switch!';
                        whisper = 'switch overload · rawstyle drop';
                        autoFilter = 'glitch';
                        footerPrefix = 'ep.custom · act ii · switch!';
                        spCopy = '— switch! getting physical';
                    } else if (t >= 25.8) {
                        statusText = 'hypertrance';
                        whisper = "tonight we're getting physical";
                        autoFilter = 'overdrive';
                        footerPrefix = 'ep.custom · act ii · drop i';
                        spCopy = '— hypertrance surge';
                    } else {
                        statusText = 'physical';
                        whisper = 'lead the way, hold me';
                        autoFilter = 'lilac';
                        footerPrefix = 'ep.custom · hypertrance · 05:06';
                        spCopy = "— getting physical baby";
                    }
                } else if (isFinale) {
                    if (t >= 229.04) act = 5;
                    else if (t >= 176.29) act = 4;
                    else if (t >= 120.50) act = 3;
                    else if (t >= 91.92) act = 2;

                    if (t >= 258.0) {
                        statusText = 'still persist';
                        whisper = 'a waiting room for the stars';
                        autoFilter = 'cinema';
                        footerPrefix = 'ep.1 · reunion · rei';
                        spCopy = '— we still persist';
                    } else if (t >= 229.04) {
                        statusText = 'reunion';
                        whisper = 'dancing with my nightmares';
                        autoFilter = 'velvet';
                        footerPrefix = 'ep.1 · rei · wolf howls';
                        spCopy = '— learning to be held again';
                    } else if (t >= 176.29) {
                        statusText = 'my ember';
                        whisper = 'a waiting room for the stars';
                        autoFilter = 'nocturne';
                        footerPrefix = 'ep.1 · rei · lost and found';
                        spCopy = '— you are my ember';
                    } else if (t >= 120.50) {
                        statusText = 'soft snow';
                        whisper = 'baptized in soft snow';
                        autoFilter = 'dream';
                        footerPrefix = 'ep.1 · rei · soft snow';
                        spCopy = '— congeals in warmth';
                    } else if (t >= 91.92) {
                        statusText = 'nightmares';
                        whisper = 'still alone in a model home';
                        autoFilter = 'vhs';
                        footerPrefix = 'ep.1 · rei · nightmares';
                        spCopy = '— learning to be held again';
                    } else {
                        statusText = 'nocturne';
                        whisper = 'huntress in the night';
                        autoFilter = 'nocturne';
                        footerPrefix = 'ep.1 · rei · nocturne';
                        spCopy = '— i am yours';
                    }

                    // Clean atmospheric Wolf Howl cue at 03:49.04 (no glitch, camera shake, or fracture)
                    if (t >= 229.04 && t < 231.2 && state.playing) {
                        if (!state.wolfHowlFired) {
                            state.wolfHowlFired = true;
                            haptic(10);
                        }
                    } else if (t < 227.0) {
                        state.wolfHowlFired = false;
                    }
                } else {
                    if (t >= 147.88) act = 5;
                    else if (t >= 121.48) act = 4;
                    else if (t >= 80.44) act = 3;
                    else if (t >= 22.28) act = 2;

                    if (t >= 212.00) {
                        statusText = 'awake';
                        whisper = 'eloxsphere · chapter 1';
                        autoFilter = 'cinema';
                    } else if (t >= 208.15) {
                        statusText = 'signal lost';
                        whisper = '1 ≈ 0 · impact...';
                        autoFilter = 'mono';
                    } else if (t >= 172.20) {
                        statusText = 'dead';
                        whisper = 'still spinning...';
                        autoFilter = 'glitch';
                    } else if (t >= 165.72) {
                        statusText = 'fading';
                        whisper = '...still spinning...';
                        autoFilter = 'mono';
                    } else if (t >= 156.02) {
                        statusText = 'fading';
                        whisper = 'breath fading away...';
                        autoFilter = 'mono';
                    } else if (t >= 147.88) {
                        statusText = 'fading';
                        whisper = 'but it keeps spinning...';
                        autoFilter = 'mono';
                    } else if (t >= 121.48) {
                        statusText = "please don't";
                        whisper = "it's just a carousel, right?";
                        autoFilter = 'vhs';
                    } else if (t >= 100.0) {
                        statusText = "can't stop";
                        whisper = t >= 111.76 ? 'i am already dizzy...' : "can't seem to stop...";
                        autoFilter = 'dream';
                    } else if (t >= 80.44) {
                        statusText = 'dizzy';
                        whisper = 'round and round...';
                        autoFilter = 'dream';
                    } else if (t >= 57.12 && t < 61.0) {
                        whisper = 'ไ ด้ ไ ห ม';
                        isThai = true;
                        autoFilter = 'cinema';
                    } else {
                        autoFilter = 'cinema';
                    }

                    if (t >= 212.00) {
                        footerPrefix = 'last: 1 ≈ 0 · today: awake';
                        spCopy = '— we still persist';
                    } else if (t >= 208.15) {
                        footerPrefix = 'last: souta · today: 1 ≈ 0';
                        spCopy = '— entering eloxsphere';
                    } else if (t >= 172.20) {
                        footerPrefix = 'last: sorry · today: still spinning';
                        spCopy = '— still spinning';
                    } else if (t >= 147.88) {
                        footerPrefix = 'last: breath · today: fading';
                        spCopy = '— fading away';
                    } else if (t >= 121.48) {
                        footerPrefix = 'last: mom · today: please';
                        spCopy = "— please don't";
                    } else if (t >= 80.44) {
                        footerPrefix = 'last: dizzy · today: spinning';
                        spCopy = "— can't stop";
                    }
                }

                if (state.act !== act) {
                    state.act = act;
                    stage.setAttribute('data-act', String(act));
                    if (state.playing) triggerActIntertitle(act);
                }

                const drained = isCarousel && t >= 156.02 && t < 212.00;
                if (lastBioDrained !== drained) {
                    lastBioDrained = drained;
                    bioCard3d.classList.toggle('drained', drained);
                }
                updateDeadShatter(t, nowMs * 0.001, dt);

                const prefersReducedMotion = cachedPrefersReducedMotion;

                function setBioCssVar(name, value) {
                    if (lastBioCssVars.get(name) === value) return;
                    lastBioCssVars.set(name, value);
                    bioCard3d.style.setProperty(name, value);
                }

                function triggerBioWavePulse() {
                    if (prefersReducedMotion || !bioCard3d) return;
                    bioCard3d.classList.remove('bio-wave-pulse');
                    void bioCard3d.offsetWidth;
                    bioCard3d.classList.add('bio-wave-pulse');
                    if (bioWaveTimer) clearTimeout(bioWaveTimer);
                    bioWaveTimer = window.setTimeout(() => {
                        bioCard3d.classList.remove('bio-wave-pulse');
                        bioWaveTimer = 0;
                    }, 760);
                }

                function animateBioText(el, nextText, isThaiText = false, durationMs = 300) {
                    if (!el) return;
                    const existing = bioScrambleJobs.get(el);
                    if (existing && existing.target === nextText) return;
                    if (!existing && el.textContent === nextText) return;
                    if (existing && existing.rafId) {
                        cancelAnimationFrame(existing.rafId);
                    }

                    if (!bioFirstTextSyncDone || prefersReducedMotion || isCardHidden) {
                        el.textContent = nextText;
                        bioScrambleJobs.delete(el);
                        return;
                    }

                    el.classList.remove('dc-text-swap');
                    void el.offsetWidth;
                    el.classList.add('dc-text-swap');

                    if (isThaiText) {
                        el.textContent = nextText;
                        const job = { target: nextText, rafId: 0 };
                        bioScrambleJobs.set(el, job);
                        window.setTimeout(() => {
                            el.classList.remove('dc-text-swap');
                            if (bioScrambleJobs.get(el) === job) bioScrambleJobs.delete(el);
                        }, 340);
                        return;
                    }

                    const startMs = performance.now();
                    const seed = (nextText.length * 17 + Math.floor(startMs)) % 97;
                    const job = { target: nextText, rafId: 0 };
                    bioScrambleJobs.set(el, job);

                    const step = (ts) => {
                        if (disposed || bioScrambleJobs.get(el) !== job) return;
                        const p = clamp01((ts - startMs) / Math.max(120, durationMs));
                        el.textContent = computeScrambleFrame(nextText, p, { isThai: false, seed });
                        if (p < 1) {
                            job.rafId = requestAnimationFrame(step);
                        } else {
                            el.textContent = nextText;
                            el.classList.remove('dc-text-swap');
                            bioScrambleJobs.delete(el);
                        }
                    };
                    el.textContent = computeScrambleFrame(nextText, 0, { isThai: false, seed });
                    job.rafId = requestAnimationFrame(step);
                }

                const isCardHidden = document.body.dataset.cardHidden === '1' || state.cinemaMode;

                if (bioStatusPill.dataset.targetText !== statusText) {
                    bioStatusPill.dataset.targetText = statusText;
                    animateBioText(bioStatusPill, statusText, false, 260);
                    animateBioText(bioStatusFoot, statusText, false, 260);
                }

                if (bioFooterPrefix.dataset.targetText !== footerPrefix) {
                    bioFooterPrefix.dataset.targetText = footerPrefix;
                    animateBioText(bioFooterPrefix, footerPrefix, false, 320);
                }
                if (spoilerText.textContent !== spCopy) {
                    spoilerText.textContent = spCopy;
                }

                const assembledWord = getAssembledTitleWord();
                const pctLabel = (isCarousel && act >= 4 && Math.sin(nowMs * 0.019) > 0.94) ? '??%' : '80%+';
                const titleStr = `${assembledWord}? ${pctLabel}`;
                if (bioTitleLabel.textContent !== titleStr) {
                    bioTitleLabel.textContent = titleStr;
                }

                // Live Bio Card Color, Dedicated Optical Filter & Effect Synchronization (30Hz + immediate on theme/act/filter change!)
                const cardOpt = cinemaState.opticalSettings;
                const activeManualFilter = cardOpt.bypass ? 'auto' : (FILTER_MODES[state.filterIdx] || 'auto');
                const resolvedStageFilter = cardOpt.bypass
                    ? 'porcelain'
                    : (activeManualFilter === 'auto' ? autoFilter : activeManualFilter);
                const bioSync = computeBioCardSyncState({
                    trackId: state.trackId,
                    act,
                    songTimeSec: t,
                    bass: state.bass,
                    beatPulse: Math.max(state.bass, state.kickImpulse || 0),
                    filterMode: activeManualFilter,
                    effectiveFilter: resolvedStageFilter,
                    cardFilterMode: cardOpt.cardFilter || 'sync',
                    opticalIntensity: cardOpt.intensity,
                    opticalHalation: cardOpt.halation,
                    opticalGrain: cardOpt.grain,
                    opticalWarmth: cardOpt.warmth,
                    opticalFade: cardOpt.fade,
                    enableGlow: cardOpt.enableGlow,
                    enableAnalog: cardOpt.enableAnalog,
                    bypass: Boolean(cardOpt.bypass),
                    isDrained: drained,
                    isClimaxCut: cinemaState.isClimaxCut,
                });
                lastBioEcgRgb = bioSync.ecgRgb;
                const themeChanged = lastBioThemeKey !== bioSync.themeKey;
                const fxChanged = lastBioFxMode !== bioSync.fxMode;
                const cardFilterChanged = lastBioCardFilterId !== bioSync.cardFilterId;

                const cardUpdateIntervalMs = cinemaState.qualityProfile?.enableBackdropBlur ? 32 : 90;
                if (!isCardHidden && (themeChanged || fxChanged || cardFilterChanged || lastCardAuraMs < 0 || nowMs - lastCardAuraMs >= cardUpdateIntervalMs)) {
                    lastCardAuraMs = nowMs;
                    if (themeChanged) {
                        const hadPrevious = Boolean(lastBioThemeKey);
                        lastBioThemeKey = bioSync.themeKey;
                        bioCard3d.setAttribute('data-bio-theme', bioSync.themeKey);
                        if (hadPrevious) triggerBioWavePulse();
                    }
                    if (fxChanged) {
                        lastBioFxMode = bioSync.fxMode;
                        bioCard3d.setAttribute('data-bio-fx', bioSync.fxMode);
                    }
                    if (cardFilterChanged) {
                        const hadPreviousFilter = Boolean(lastBioCardFilterId);
                        lastBioCardFilterId = bioSync.cardFilterId;
                        bioCard3d.setAttribute('data-card-filter', bioSync.cardFilterId);
                        if (hadPreviousFilter && !themeChanged) triggerBioWavePulse();
                    }

                    const pulseScale = bioSync.avatarPulseScale.toFixed(3);
                    const glowAlpha = bioSync.avatarGlowAlpha.toFixed(2);
                    if (lastAvatarPulse !== pulseScale) {
                        lastAvatarPulse = pulseScale;
                        avatarWrap.style.setProperty('--avatar-pulse', pulseScale);
                    }
                    if (lastAvatarGlow !== glowAlpha) {
                        lastAvatarGlow = glowAlpha;
                        avatarWrap.style.setProperty('--avatar-glow', glowAlpha);
                    }

                    const auraBlur = `${bioSync.auraBlurPx}px`;
                    if (lastCardAuraBlur !== auraBlur) {
                        lastCardAuraBlur = auraBlur;
                        bioCard3d.style.setProperty('--card-aura-blur', auraBlur);
                    }
                    if (lastCardAuraColor !== bioSync.auraColor) {
                        lastCardAuraColor = bioSync.auraColor;
                        bioCard3d.style.setProperty('--card-aura-color', bioSync.auraColor);
                    }
                    if (lastBannerSeam !== bioSync.seamColor) {
                        lastBannerSeam = bioSync.seamColor;
                        bioCard3d.style.setProperty('--banner-seam', bioSync.seamColor);
                    }

                    setBioCssVar('--card-primary', bioSync.primaryHex);
                    setBioCssVar('--card-secondary', bioSync.secondaryHex);
                    setBioCssVar('--card-primary-rgb', bioSync.primaryRgb);
                    setBioCssVar('--card-secondary-rgb', bioSync.secondaryRgb);
                    setBioCssVar('--card-surface-bg', bioSync.surfaceBg);
                    setBioCssVar('--card-border', bioSync.borderColor);
                    setBioCssVar('--card-inner-border', bioSync.innerBorderColor);
                    setBioCssVar('--card-avatar-ring', bioSync.avatarRingColor);
                    setBioCssVar('--card-status-bg', bioSync.statusBg);
                    setBioCssVar('--card-status-border', bioSync.statusBorder);
                    setBioCssVar('--card-status-text', bioSync.statusTextHex);
                    setBioCssVar('--card-whisper-color', bioSync.whisperColor);
                    setBioCssVar('--card-chroma-px', `${bioSync.chromaPx}px`);
                    setBioCssVar('--card-scanline-op', `${bioSync.scanlineOpacity}`);
                    setBioCssVar('--card-shimmer-sec', `${bioSync.shimmerSpeedSec}s`);
                    setBioCssVar('--card-banner-filter', bioSync.bannerFilter);
                    setBioCssVar('--card-beat-glow', `${bioSync.beatGlow}`);
                    setBioCssVar('--card-filter-css', bioSync.cardFilterCss);
                    setBioCssVar('--card-halation-op', `${bioSync.cardHalationOpacity}`);
                    setBioCssVar('--card-halation-rgb', bioSync.cardHalationRgb);
                    setBioCssVar('--card-grain-op', `${bioSync.cardGrainOpacity}`);
                    setBioCssVar('--card-fade-op', `${bioSync.cardFadeOpacity}`);
                    setBioCssVar('--card-temp-tint', bioSync.cardTempTint);
                    setBioCssVar('--card-glass-blur', `${bioSync.cardGlassBlurPx}px`);
                    setBioCssVar('--card-tracking-op', `${bioSync.cardTrackingOpacity}`);
                }

                if (bioWhisper.dataset.targetText !== whisper) {
                    bioWhisper.dataset.targetText = whisper;
                    bioWhisper.classList.toggle('is-thai', isThai);
                    animateBioText(bioWhisper, whisper, isThai, 340);
                }

                bioFirstTextSyncDone = true;

                const stepStruck = isCarousel && t >= 80.44 && t < 212.00;
                if (lastBtnStepStruck !== stepStruck) {
                    lastBtnStepStruck = stepStruck;
                    btnStepDown.classList.toggle('struck', stepStruck);
                }

                const hp = computeHeart(t);
                if (hp !== state.lastHeart) {
                    const prevHp = state.lastHeart;
                    state.lastHeart = hp;
                    heartVal.textContent = `${hp}/100`;
                    heartFill.style.width = `${hp}%`;
                    heartIco.classList.toggle('empty', hp === 0);
                    if (prevHp >= 0 && !prefersReducedMotion && !isCardHidden) {
                        heartVal.classList.remove('dc-heart-tick');
                        void heartVal.offsetWidth;
                        heartVal.classList.add('dc-heart-tick');
                        if (heartTickTimer) clearTimeout(heartTickTimer);
                        heartTickTimer = window.setTimeout(() => {
                            heartVal.classList.remove('dc-heart-tick');
                            heartTickTimer = 0;
                        }, 240);
                    }
                    if (isCarousel && hp === 0 && !state.heartZeroVibrated && state.playing && t < 208.15) {
                        state.heartZeroVibrated = true;
                        haptic(18);
                        fireShutterFlash();
                    } else if (hp > 0 && (!isCarousel || t < 156.02)) {
                        state.heartZeroVibrated = false;
                    }
                }

                updateStepDownEscalation(act);

                // Abrupt vinyl/CRT power-cut on final broken phrase of Chapter 0 ONLY (cuts dead at 03:28.15)
                if (isCarousel && lyricTime >= 208.10 && lyricTime < 209.8 && state.playing) {
                    if (!state.crtCutFired) {
                        state.crtCutFired = true;
                        fireAbruptCrtCut();
                    }
                } else if (!isCarousel || lyricTime < 206.0) {
                    state.crtCutFired = false;
                }

                // Package 1 Optical Rack Focus (Card <-> Jizura Depth-of-Field) & Dynamic Anamorphic Letterbox
                const curCut = state.lastCutIdx >= 0 ? activeCuts[state.lastCutIdx] : null;
                const isClimaxCut = Boolean(curCut && curCut.act >= 3 && curCut.clauses.some(c => c.weight === 3) && lyricTime <= curCut.end);
                cinemaState.isClimaxCut = isClimaxCut;
                cinemaState.filmBurnFlash = Math.max(0, cinemaState.filmBurnFlash - dt * 1.25);
                if (!isCardHidden) {
                    const nextClimaxDim = isClimaxCut && !cinemaState.hoveringCard;
                    if (lastBioClimaxDim !== nextClimaxDim) {
                        lastBioClimaxDim = nextClimaxDim;
                        bioCard3d.classList.toggle('climax-dim', nextClimaxDim);
                    }
                }

                const rackTarget = computeRackFocus({
                    isClimaxCut,
                    isHoveringCard: cinemaState.hoveringCard,
                    act,
                    deadProgress: state.deadProgress || 0,
                    bass: state.bass,
                });
                const rackLerp = Math.min(1, dt * 6.5);
                cinemaState.rackCardBlur  = lerp(cinemaState.rackCardBlur, rackTarget.cardBlurPx, rackLerp);
                cinemaState.rackCardScale = lerp(cinemaState.rackCardScale, rackTarget.cardScaleOffset, rackLerp);
                cinemaState.rackCardDim   = lerp(cinemaState.rackCardDim, rackTarget.cardDimOpacity, rackLerp);
                cinemaState.rackBgBlur    = lerp(cinemaState.rackBgBlur, rackTarget.bgBlurPx, rackLerp);

                if (state.deadProgress <= 0.02 && !isCardHidden) {
                    const cardScale = 1 + cinemaState.rackCardScale;
                    const dollyCardBoost = cinemaState.blocking ? (cinemaState.blocking.dollyZoom - 1) * 0.45 : 0;
                    const finalScale = cardScale + dollyCardBoost;
                    const nextStageTransform = `scale(${finalScale.toFixed(4)})`;
                    if (lastBioStageTransform !== nextStageTransform) {
                        lastBioStageTransform = nextStageTransform;
                        bioStage3d.style.transform = nextStageTransform;
                    }
                    const allowCardRackBlur = cinemaState.qualityProfile?.enableBackdropBlur !== false;
                    const quantizedBlur = allowCardRackBlur && cinemaState.rackCardBlur > 0.18
                        ? Math.round(cinemaState.rackCardBlur * 4) / 4
                        : 0;
                    const nextBlurStr = quantizedBlur > 0 ? `blur(${quantizedBlur.toFixed(2)}px)` : '';
                    if (nextBlurStr !== cinemaState.lastCardBlurStr) {
                        cinemaState.lastCardBlurStr = nextBlurStr;
                        bioStage3d.style.filter = nextBlurStr;
                    }
                    const nextStageOpacity = cinemaState.rackCardDim.toFixed(3);
                    if (lastBioStageOpacity !== nextStageOpacity) {
                        lastBioStageOpacity = nextStageOpacity;
                        bioStage3d.style.opacity = nextStageOpacity;
                    }
                }

                // Dynamic Anamorphic 2.39:1 Letterbox bars (only write root CSS var when rounded px changes!)
                const lbTarget = computeLetterboxHeight({
                    act,
                    deadProgress: state.deadProgress || 0,
                    intertitleActive: cinemaState.intertitleActive,
                    bass: state.bass,
                    viewportHeight: state.vh,
                    viewportWidth: state.vw,
                });
                const opt = cinemaState.opticalSettings;
                const lbMode = opt.letterbox || 'auto';
                const desiredLbPx = lbMode === 'off'
                    ? 0
                    : lbMode === 'scope'
                        ? Math.round(clamp(state.vh * 0.088, 36, 92))
                        : lbTarget.barHeightPx;
                cinemaState.letterboxPx = lerp(cinemaState.letterboxPx, desiredLbPx, Math.min(1, dt * 4.5));
                const lbScale = clamp(cinemaState.letterboxPx / 120, 0, 1);
                if (letterboxTop && letterboxBottom) {
                    const lbScaleStr = lbScale.toFixed(3);
                    if (cinemaState.lastLbScaleStr !== lbScaleStr) {
                        cinemaState.lastLbScaleStr = lbScaleStr;
                        const tf = `scaleY(${lbScaleStr})`;
                        letterboxTop.style.transform = tf;
                        letterboxBottom.style.transform = tf;
                    }
                    const roundedLbPx = Math.round(cinemaState.letterboxPx);
                    if (cinemaState.lastLetterboxIntPx !== roundedLbPx) {
                        cinemaState.lastLetterboxIntPx = roundedLbPx;
                        document.documentElement.style.setProperty('--letterbox-px', `${roundedLbPx}px`);
                    }
                }

                const mode = FILTER_MODES[state.filterIdx];
                const resolvedAuto = autoFilter;
                const eff = opt.bypass ? 'porcelain' : (mode === 'auto' ? resolvedAuto : mode);
                if (state.effectiveFilter !== eff) {
                    state.effectiveFilter = eff;
                    stage.setAttribute('data-filter', eff);
                }
                const analogOff = opt.bypass || !opt.enableAnalog || opt.intensity <= 0.02;
                if (cinemaState.lastAnalogOff !== analogOff) {
                    cinemaState.lastAnalogOff = analogOff;
                    stage.classList.toggle('analog-fx-off', analogOff);
                }

                // Real-time audio-reactive optical vignette & subtle film light-leak modulation
                // Skipped in neo3d mode because Three.js renders GPU vignette/halation natively and DOM overlays are hidden!
                if (cinemaState.stageMode !== 'neo3d') {
                    const sec = nowMs * 0.001;
                    const bass = state.bass;
                    const vigBreath = opt.bypass
                        ? 0
                        : Math.min(0.95, (eff === 'porcelain' ? 0.56 : 0.74) + bass * 0.14);
                    const vigStr = vigBreath.toFixed(2);
                    if (cinemaState.lastVigStr !== vigStr) {
                        cinemaState.lastVigStr = vigStr;
                        vignetteLayer.style.opacity = vigStr;
                    }

                    const leakPaletteKey = `${eff}|${act}`;
                    const leakTickDue = !cinemaState.lastLeakMs || (nowMs - cinemaState.lastLeakMs) >= 66 || cinemaState.lastLeakKey !== leakPaletteKey;
                    if (leakTickDue) {
                        cinemaState.lastLeakMs = nowMs;
                        const leakX = clamp(76 - parallax.px * 22 + Math.sin(sec * 0.36) * 7, 12, 92);
                        const leakY = clamp(22 - parallax.py * 18 + Math.cos(sec * 0.30) * 7, 8, 88);
                        lightLeakLayer.style.setProperty('--leak-x', `${leakX.toFixed(1)}%`);
                        lightLeakLayer.style.setProperty('--leak-y', `${leakY.toFixed(1)}%`);
                        const glowMult = !opt.bypass && opt.enableGlow ? clamp(opt.intensity, 0, 1.25) : 0;
                        let colorA = 'rgba(212, 166, 244, 0.22)';
                        let colorB = 'rgba(241, 234, 248, 0.10)';
                        let leakOp = (0.22 + bass * 0.12) * glowMult;
                        if (eff === 'kodak2383') {
                            colorA = 'rgba(244, 200, 144, 0.22)';
                            colorB = 'rgba(72, 124, 148, 0.12)';
                            leakOp = (0.20 + bass * 0.08) * glowMult;
                        } else if (eff === 'eterna') {
                            colorA = 'rgba(238, 224, 208, 0.20)';
                            colorB = 'rgba(132, 168, 186, 0.10)';
                            leakOp = (0.18 + bass * 0.07) * glowMult;
                        } else if (eff === 'cinestill') {
                            colorA = 'rgba(242, 124, 90, 0.24)';
                            colorB = 'rgba(66, 124, 198, 0.14)';
                            leakOp = (0.22 + bass * 0.10) * glowMult;
                        } else if (eff === 'bleach' || eff === 'archival') {
                            colorA = 'rgba(232, 226, 214, 0.14)';
                            colorB = 'rgba(128, 124, 134, 0.08)';
                            leakOp = (0.14 + bass * 0.06) * glowMult;
                        } else if (eff === 'frost') {
                            colorA = 'rgba(158, 212, 255, 0.26)';
                            colorB = 'rgba(230, 220, 255, 0.14)';
                            leakOp = (0.26 + bass * 0.12) * glowMult;
                        } else if (eff === 'lilac') {
                            colorA = 'rgba(202, 146, 255, 0.28)';
                            colorB = 'rgba(248, 200, 255, 0.16)';
                            leakOp = (0.28 + bass * 0.14) * glowMult;
                        } else if (eff === 'velvet') {
                            colorA = 'rgba(218, 52, 108, 0.30)';
                            colorB = 'rgba(154, 76, 212, 0.20)';
                            leakOp = (0.30 + bass * 0.18) * glowMult;
                        } else if (act === 3) {
                            colorA = 'rgba(164, 186, 246, 0.24)';
                            colorB = 'rgba(212, 130, 186, 0.18)';
                            leakOp = (0.26 + bass * 0.16) * glowMult;
                        } else if (act >= 4) {
                            colorA = 'rgba(212, 82, 118, 0.30)';
                            colorB = 'rgba(242, 196, 141, 0.20)';
                            leakOp = Math.min(0.64, 0.28 + bass * 0.24) * glowMult;
                        }
                        if (cinemaState.lastLeakKey !== leakPaletteKey) {
                            cinemaState.lastLeakKey = leakPaletteKey;
                            lightLeakLayer.style.setProperty('--leak-color-a', colorA);
                            lightLeakLayer.style.setProperty('--leak-color-b', colorB);
                        }
                        lightLeakLayer.style.setProperty('--leak-opacity', leakOp.toFixed(3));
                    }
                }
                updateVinylGain();

                // Keep steady baseline SVG optical filters neutral (only write ONCE on state transition instead of 180 DOM mutations/sec!)
                if (!state.refusalWarpActive) {
                    if (!svgFiltersNeutral) {
                        svgFiltersNeutral = true;
                        warpDisp.setAttribute('scale', '0');
                        chromaR.setAttribute('dx', '0');
                        chromaGB.setAttribute('dx', '0');
                    }
                } else {
                    svgFiltersNeutral = false;
                }
            }

            /* ======================================================================
               19. CUT SCHEDULER, REFUSAL STAMPS & 60FPS MASTER RENDER LOOP
               ====================================================================== */
            function highlightTranscriptRow(idx) {
                for (let i = 0; i < transcriptRowEls.length; i++) {
                    transcriptRowEls[i].classList.toggle('active', i === idx);
                }
                if (state.transcriptOpen && idx >= 0 && transcriptRowEls[idx]) {
                    transcriptRowEls[idx].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
            }

            function syncCutForTime(lyricTime, forceSpawn) {
                let idx = -1;
                for (let i = 0; i < activeCuts.length; i++) {
                    if (lyricTime >= activeCuts[i].t) idx = i;
                    else break;
                }

                if (idx >= 0) {
                    const cut = activeCuts[idx];
                    const cutChanged = idx !== state.lastCutIdx;
                    if (cutChanged || forceSpawn) {
                        state.lastCutIdx = idx;
                        state.lastRespawnedCutIdx = -1;
                        highlightTranscriptRow(idx);
                        updateAcrosticHighlight(resolveAcrosticTrait(cut));
                    }

                    const spawnDecision = shouldSpawnActiveLyricCut({
                        idx,
                        lastCutIdx: cutChanged ? -1 : state.lastCutIdx,
                        lastRespawnedCutIdx: state.lastRespawnedCutIdx,
                        forceSpawn: Boolean(forceSpawn),
                        isInstrumental: false,
                        activeGroupsCount: state.activeGroups.length,
                        lyricTime,
                        cutStart: cut.t,
                        cutEnd: cut.end,
                    });

                    if (spawnDecision.shouldSpawn) {
                        if (spawnDecision.isRecoveryRespawn) {
                            state.lastRespawnedCutIdx = idx;
                        }
                        const group = new GroupLayer(cut, state.seed, state.vw, state.vh);
                        state.activeGroups.push(group);
                        // Keep up to 4 overlapping groups during broken-vinyl skip overprints, 3 otherwise
                        const maxStack = cut.skip ? 4 : 3;
                        while (state.activeGroups.length > maxStack) {
                            state.activeGroups.shift();
                        }
                        lyric3dLastPaintMs = -1;
                        camera.whipTo(
                            group.camTarget.x,
                            group.camTarget.y,
                            group.camTarget.zoom,
                            group.camTarget.rot,
                            group.camTarget.punch
                        );

                        // Subtle haptic pulse + 3D jump-blur on peak Act IV panic cuts & needle-skip click
                        if (!forceSpawn && !spawnDecision.isRecoveryRespawn && state.playing && (cut.act === 4 && cut.clauses.some(c => c.weight === 3))) {
                            haptic(12);
                            if (carousel3d && typeof carousel3d.triggerJumpBlur === 'function') {
                                carousel3d.triggerJumpBlur(0.52);
                            }
                        }
                        if (!forceSpawn && !spawnDecision.isRecoveryRespawn && state.playing && cut.skip) {
                            vinyl.tickSkip();
                            if (state.deadProgress > 0) {
                                deadCam.triggerJump(cut.abrupt ? 1.35 : 0.78);
                            }
                        }
                    }
                } else if (idx === -1 && state.lastCutIdx !== -1) {
                    state.lastCutIdx = -1;
                    state.lastRespawnedCutIdx = -1;
                    highlightTranscriptRow(-1);
                    updateAcrosticHighlight(null);
                    camera.whipTo(0, 0, 1, 0, 0);
                }
            }

            function spawnRefusalStamp(text, isThai, withBackEcho = false) {
                const rx = (Math.random() - 0.5) * Math.min(state.vw * 0.24, 175);
                const ry = (Math.random() - 0.5) * Math.min(state.vh * 0.20, 125);
                const rot = (Math.random() - 0.5) * 0.16;
                state.refusalStamps.push({
                    text,
                    isThai,
                    bornMs: performance.now(),
                    durMs: 1420,
                    x: rx,
                    y: ry,
                    rot
                });
                if (withBackEcho) {
                    state.backRefusalStamps.push({
                        text,
                        isThai,
                        bornMs: performance.now() + 60,
                        durMs: 1650,
                        x: -rx * 0.9,
                        y: ry * 0.85,
                        rot: -rot * 1.15
                    });
                }
            }

            function renderBackRefusalStamps(nowMs) {
                if (state.backRefusalStamps.length === 0) return;
                for (let i = state.backRefusalStamps.length - 1; i >= 0; i--) {
                    const st = state.backRefusalStamps[i];
                    const p = (nowMs - st.bornMs) / st.durMs;
                    if (p < 0) continue;
                    if (p >= 1) {
                        state.backRefusalStamps.splice(i, 1);
                        continue;
                    }
                    const pIn  = easeOutExpo(clamp01(p / 0.22));
                    const pOut = easeInExpo(clamp01((p - 0.68) / 0.32));
                    const alpha = clamp01(p / 0.12) * (1 - pOut) * 0.45;

                    backCtx.save();
                    backCtx.translate(st.x - parallax.px * 38, st.y - pOut * 22 - parallax.py * 28);
                    backCtx.rotate(st.rot);
                    backCtx.scale(1.38 + pIn * 0.22, 1.38 + pIn * 0.22);
                    backCtx.globalAlpha = alpha;
                    backCtx.font = st.isThai
                        ? '700 28px "Noto Serif Thai", serif'
                        : 'italic 600 30px "Cormorant Garamond", Georgia, serif';
                    backCtx.textAlign = 'center';
                    backCtx.textBaseline = 'middle';
                    backCtx.lineWidth = 1.2;
                    backCtx.strokeStyle = '#a8323e';
                    backCtx.strokeText(st.text, 0, 0);
                    backCtx.restore();
                }
            }

            /* Real-time ECG P-QRS-T Heartbeat Monitor inside the Bio Card */
            let ecgAccumDt = 0;
            const { renderEcgMeter } = createEcgMeterRenderer({
                ecgCanvas,
                ecgCtx,
                getPlaybackState: () => state,
                onHeartbeatThump: (vol, muted, intensity) => foley.playHeartbeatThump(vol, muted, intensity),
            });

            function renderRefusalStamps(nowMs, targetCtx = ctx) {
                if (state.refusalStamps.length === 0) return;
                for (let i = state.refusalStamps.length - 1; i >= 0; i--) {
                    const st = state.refusalStamps[i];
                    const p = (nowMs - st.bornMs) / st.durMs;
                    if (p >= 1) {
                        state.refusalStamps.splice(i, 1);
                        continue;
                    }
                    const pIn  = easeOutBack(clamp01(p / 0.18));
                    const pOut = easeInExpo(clamp01((p - 0.72) / 0.28));
                    const alpha = clamp01(p / 0.1) * (1 - pOut);

                    targetCtx.save();
                    targetCtx.translate(st.x + parallax.px * 48, st.y - pOut * 16 + parallax.py * 36);
                    targetCtx.rotate(st.rot);
                    targetCtx.scale(0.88 + pIn * 0.12, 0.88 + pIn * 0.12);
                    targetCtx.globalAlpha = alpha;
                    targetCtx.font = st.isThai
                        ? '700 22px "Noto Serif Thai", serif'
                        : 'italic 600 23px "Cormorant Garamond", Georgia, serif';
                    targetCtx.textAlign = 'center';
                    targetCtx.textBaseline = 'middle';
                    targetCtx.fillStyle = '#d45276';
                    targetCtx.fillText(st.text, -2.0 - parallax.px * 4, 1.2 - parallax.py * 3);
                    targetCtx.fillStyle = 'rgba(159, 192, 234, 0.50)';
                    targetCtx.fillText(st.text, 2.0 + parallax.px * 4, -1.2 + parallax.py * 3);
                    targetCtx.fillStyle = '#faf6ff';
                    targetCtx.fillText(st.text, 0, 0);
                    targetCtx.restore();
                }
            }

            function frame(nowMs) {
                if (disposed) return;
                if (document.hidden) {
                    masterRafId = 0;
                    return;
                }
                masterRafId = requestAnimationFrame(frame);

                const dt = Math.min(0.06, Math.max(0.001, (nowMs - state.lastFrameMs) / 1000));
                state.lastFrameMs = nowMs;

                // Update 5-Act Director Camera Blocking once per frame
                cinemaState.blocking = computeActCameraBlocking({
                    act: state.act,
                    timeSec: nowMs * 0.001,
                    bass: state.bass,
                    deadProgress: state.deadProgress || 0,
                });

                // Cinema Auto-Hide HUD check
                const shouldHideHud = computeAutoHideState({
                    idleMs: nowMs - cinemaState.lastPointerActivityMs,
                    sinceEnterMs: nowMs - cinemaState.enteredAtMs,
                    playing: state.playing,
                    gateOpen: state.gateOpen,
                    transcriptOpen: state.transcriptOpen || document.body.dataset.archiveOpen === '1' || document.body.dataset.filterStudioOpen === '1',
                    hoveringDock: cinemaState.hoveringDock,
                    manualCinemaMode: state.cinemaMode,
                });
                if (shouldHideHud !== cinemaState.autoHidden) {
                    cinemaState.autoHidden = shouldHideHud;
                    document.body.classList.toggle('hud-auto-hidden', shouldHideHud && !state.cinemaMode);
                }
                document.body.dataset.state = state.gateOpen ? 'gate' : (state.playing ? 'playing' : 'paused');

                // Self-heal sticky stall state whenever audio buffers future frames, advances currentTime,
                // or plays progressive MP3 frames at readyState === 2 (prevents Ep.Custom 2 lyric freezes!)
                if (state.audioLocked) {
                    const liveAudioT = audio.currentTime || 0;
                    const stallCheck = resolvePlaybackStallRecovery({
                        stalled: state.stalled,
                        audioLocked: state.audioLocked,
                        seeking: audio.seeking,
                        paused: audio.paused,
                        readyState: audio.readyState,
                        currentTime: liveAudioT,
                        lastAudioTime: state.lastAudioTime,
                        stalledElapsedMs: state.stalledSinceMs > 0 ? Math.max(0, nowMs - state.stalledSinceMs) : 0,
                    });
                    if (stallCheck.shouldClearStall) {
                        state.stalled = false;
                        state.stalledSinceMs = 0;
                        stallPill.classList.remove('visible');
                    }
                    if (!audio.seeking && stallCheck.audioAdvanced) {
                        state.lastAudioTime = liveAudioT;
                    }
                }

                // Smooth stall-protected timeline clock
                if (state.playing && !state.stalled) {
                    if (state.audioLocked) {
                        if (!audio.seeking) {
                            state.displayTime = audio.currentTime || 0;
                        }
                    } else {
                        const fallbackRate = spatialAudio.getSettings().playbackSpeed || 1.0;
                        state.virtualClock += dt * fallbackRate;
                        if (state.virtualClock >= state.duration) {
                            const nextId = resolveNextPlaylistTrack(state.trackId, autoPlaylistEnabled);
                            if (nextId) {
                                switchTrack(nextId, { autoPlay: true, fromChapterEnd: true });
                                return;
                            }
                            state.virtualClock = state.duration;
                            state.playing = false;
                            stopMusicBox();
                            syncPlayButton();
                        }
                        state.displayTime = state.virtualClock;
                    }
                } else if (!state.stalled && state.audioLocked && !audio.seeking) {
                    state.displayTime = audio.currentTime || 0;
                }

                const rawTime = state.displayTime;
                const lyricTime = rawTime - state.syncOffset;
                const progress = state.duration > 0 ? clamp01(rawTime / state.duration) : 0;

                // 300 BPM Audio transient & energy sampling
                sampleAudioEnergy(nowMs * 0.001, dt, state.act);

                // Dock timeline UI + corner ring (dirty-checked & skipped while dock is hidden!)
                const isDockHidden = state.cinemaMode || cinemaState.autoHidden || state.gateOpen;
                if (state.seeking) {
                    lastScrubPctStr = '';
                    lastTimeCurStr = '';
                } else if (!isDockHidden) {
                    const pctStr = `${(progress * 100).toFixed(2)}%`;
                    if (lastScrubPctStr !== pctStr) {
                        lastScrubPctStr = pctStr;
                        scrubFill.style.width = pctStr;
                        scrubDot.style.left = pctStr;
                    }
                    const ariaNow = String(Math.round(rawTime));
                    if (lastScrubAriaNow !== ariaNow) {
                        lastScrubAriaNow = ariaNow;
                        scrubBar.setAttribute('aria-valuenow', ariaNow);
                    }
                    const curFmt = formatMMSS(rawTime);
                    if (lastTimeCurStr !== curFmt) {
                        lastTimeCurStr = curFmt;
                        timeCur.textContent = curFmt;
                    }
                }

                if (telRingFill && !isDockHidden) {
                    const dashStr = (37.7 * (1 - progress)).toFixed(2);
                    if (lastTelDashStr !== dashStr) {
                        lastTelDashStr = dashStr;
                        telRingFill.style.strokeDashoffset = dashStr;
                    }
                }
                const cutDisplay = String(Math.max(0, state.lastCutIdx + 1)).padStart(2, '0');
                const trackTag = state.trackId === 'huntress'
                    ? 'EP1'
                    : state.trackId === 'custom'
                        ? 'CUSTOM'
                        : state.trackId === 'custom2'
                            ? 'CUSTOM2'
                            : state.trackId === 'custom3'
                                ? 'CUSTOM3'
                                : state.trackId === 'custom4'
                                    ? 'RUIN'
                                    : state.trackId === 'custom5'
                                        ? 'FORLOOP'
                                        : state.trackId === 'custom6'
                                            ? 'EDGE'
                                            : 'CH0';
                const telStr = `${trackTag} · CUT ${cutDisplay} · ${parallax.getLabel()}`;
                if (telText && telText.textContent !== telStr) telText.textContent = telStr;

                // Spin bio carousel glyph & paint ECG meter ONLY while Bio Card is visible
                const isBioCardHidden = document.body.dataset.cardHidden === '1' || state.cinemaMode;
                if (!isBioCardHidden) {
                    if (state.playing && !state.stalled) {
                        let spinSpeed = 38;
                        if (state.trackId === 'custom') {
                            const isHyperPeak = (lyricTime >= 46.2 && lyricTime < 87.6) || (lyricTime >= 155.8 && lyricTime < 280.0);
                            const isBridgeCalm = (lyricTime >= 152.0 && lyricTime < 155.8) || lyricTime >= 290.0;
                            spinSpeed = isBridgeCalm ? 26 : (isHyperPeak ? 168 : 96);
                        } else if (state.trackId === 'custom2') {
                            const isOrbitalCalm = (lyricTime >= 52.5 && lyricTime < 74.2) || lyricTime >= 163.0;
                            const isOrbitalPeak = (lyricTime >= 27.5 && lyricTime < 52.5) || (lyricTime >= 96.2 && lyricTime < 163.0);
                            spinSpeed = isOrbitalCalm ? 24 : (isOrbitalPeak ? 92 : 48);
                        } else if (state.trackId === 'custom3') {
                            spinSpeed = lyricTime >= 128.0
                                ? 0
                                : lyricTime >= 91.429
                                    ? 148
                                    : lyricTime >= 54.857 && lyricTime < 64.0
                                        ? -88
                                        : lyricTime >= 27.429 && lyricTime < 36.571
                                            ? 34
                                            : lyricTime >= 18.286
                                                ? 104
                                                : 46;
                        } else if (state.trackId === 'custom4') {
                            spinSpeed = lyricTime >= 87.771 && lyricTime <= 112.457
                                ? 18
                                : lyricTime >= 117.943
                                    ? 156
                                    : lyricTime >= 46.629
                                        ? 124
                                        : 68;
                        } else if (state.trackId === 'custom5') {
                            spinSpeed = (lyricTime >= 56.5 && lyricTime < 61.1) || lyricTime >= 165.8
                                ? 14
                                : lyricTime >= 96.0 && lyricTime < 154.0
                                    ? 152
                                    : lyricTime >= 26.27 && lyricTime < 56.5
                                        ? 122
                                        : 64;
                        } else if (state.trackId === 'custom6') {
                            const phase = resolveEdgeOfGroundPhase(lyricTime);
                            spinSpeed = phase === 'coda' || phase === 'plastic-moon' || phase === 'dawn-bridge'
                                ? 24
                                : phase === 'drop3-artcore' || phase === 'final-climax'
                                    ? 162
                                    : phase === 'drop1-neuro' || phase === 'drop2-neuro'
                                        ? 138
                                        : phase === 'chorus1' || phase === 'eternity-chorus'
                                            ? 108
                                            : 56;
                        } else if (state.act === 2) spinSpeed = 48;
                        else if (state.act === 3) spinSpeed = 88;
                        else if (state.act === 4) spinSpeed = 148;
                        else if (state.act === 5) spinSpeed = state.trackId === 'carousel' ? (((rawTime * 2.1) % 1 < 0.72) ? 95 : -118) : 62;
                        state.spinDeg = (state.spinDeg + (spinSpeed + state.spinBoost) * dt) % 360;
                        bioSpin.style.transform = `rotate(${state.spinDeg.toFixed(1)}deg)`;
                    } else if (state.spinBoost > 1) {
                        state.spinDeg = (state.spinDeg + state.spinBoost * dt) % 360;
                        bioSpin.style.transform = `rotate(${state.spinDeg.toFixed(1)}deg)`;
                    }
                }
                state.spinBoost *= Math.pow(0.08, dt);

                // Update synchronized 3D & filter systems
                parallax.update(dt, nowMs, isBioCardHidden);
                updateBioAndFilters(rawTime, lyricTime, nowMs, dt);
                if (!isBioCardHidden) {
                    const isUltraCard = cinemaState.qualityProfile?.enableBackdropBlur !== false;
                    if (isUltraCard) {
                        renderEcgMeter(dt, state.lastHeart, state.act, state.bass, lastBioEcgRgb);
                    } else {
                        ecgAccumDt += dt;
                        if (ecgAccumDt >= 0.048) {
                            renderEcgMeter(ecgAccumDt, state.lastHeart, state.act, state.bass, lastBioEcgRgb);
                            ecgAccumDt = 0;
                        }
                    }
                }
                if (!state.stalled) {
                    syncCutForTime(lyricTime, false);
                }
                camera.update(dt, state.act, state.playing && !state.stalled, state.bass);

                // Plane 0: Deep backdrop (ONLY for minimal 2D backdrop — hidden in Story and ALL 3D worlds so real art & 3D stages own the viewport!)
                const hide2dBg = cinemaState.stageMode === 'story' || cinemaState.stageMode === 'neo3d';
                if (bgCanvas && lastHide2dBg !== hide2dBg) {
                    lastHide2dBg = hide2dBg;
                    bgCanvas.style.opacity = hide2dBg ? '0' : '1';
                    bgCanvas.style.display = hide2dBg ? 'none' : '';
                }
                if (!hide2dBg) {
                    renderDeepBackdrop(nowMs * 0.001, state.act, state.bass);
                } else if (cinemaState.blocking) {
                    cinemaState.volumetric = computeVolumetricSweep({
                        timeSec: cinemaState.blocking.steppedTimeSec,
                        act: state.act,
                        bass: state.bass,
                    });
                }

                // Dedicated WebGL Intro to Ruin BG Stage (Ep.Custom 4 — strictly in 2.5D story mode; 3D mode uses native Three.js 3D Ruin Map!)
                const useIntroRuinBg =
                    Boolean(introRuinBg) &&
                    state.trackId === 'custom4' &&
                    cinemaState.stageMode === 'story';
                if (useIntroRuinBg) {
                    try {
                        introRuinBg.update({
                            dt,
                            songTimeSec: lyricTime,
                            playing: state.playing && !state.stalled,
                            parallaxX: parallax.px,
                            parallaxY: parallax.py,
                        });
                        storyFrameVersion++;
                        const ruinBeat = resolveStoryDioramaBeat('custom4', lyricTime);
                        if (ruinBeat) {
                            const locDisplay = `${ruinBeat.beat.chapterTag} · ${ruinBeat.beat.locationLabel}`;
                            if (storyLocEl && cinemaState.lastStoryLocText !== locDisplay) {
                                cinemaState.lastStoryLocText = locDisplay;
                                storyLocEl.textContent = locDisplay;
                            }
                            const ruinTel = `SHADER BG · ${trackTag} · ${ruinBeat.beat.locationLabel.toUpperCase()}`;
                            if (telText && telText.textContent !== ruinTel) telText.textContent = ruinTel;
                        }
                    } catch (_) {
                        // Keep master cinema loop resilient if a single WebGL BG frame throws
                    }
                }

                // Dedicated WebGL1 for.loop Shader Stage (Ep.Custom 5 — runs visible in 2.5D Story mode & headlessly for 3D Spatial Theater!)
                const useForLoopBg =
                    Boolean(forLoopBg) &&
                    state.trackId === 'custom5' &&
                    (cinemaState.stageMode === 'story' || cinemaState.stageMode === 'neo3d');
                if (useForLoopBg) {
                    const isHeadlessForLoop = cinemaState.stageMode === 'neo3d';
                    let shouldRenderForLoop = true;
                    let forLoopStepDt = dt;
                    if (isHeadlessForLoop) {
                        headlessStoryAccumDt = Math.min(0.1, headlessStoryAccumDt + dt);
                        if (headlessStoryLastMs >= 0 && (nowMs - headlessStoryLastMs) < 36) {
                            shouldRenderForLoop = false;
                        } else {
                            headlessStoryLastMs = nowMs;
                            forLoopStepDt = headlessStoryAccumDt;
                            headlessStoryAccumDt = 0;
                        }
                    } else {
                        headlessStoryLastMs = -1;
                        headlessStoryAccumDt = 0;
                    }
                    if (shouldRenderForLoop) {
                        try {
                            forLoopBg.update({
                                dt: forLoopStepDt,
                                songTimeSec: lyricTime,
                                playing: state.playing && !state.stalled,
                                parallaxX: parallax.px,
                                parallaxY: parallax.py,
                                bypass: Boolean(cinemaState.opticalSettings.bypass),
                            });
                            storyFrameVersion++;
                            const flBeat = resolveStoryDioramaBeat('custom5', lyricTime);
                            if (flBeat) {
                                const locDisplay = `${flBeat.beat.chapterTag} · ${flBeat.beat.locationLabel}`;
                                if (storyLocEl && cinemaState.lastStoryLocText !== locDisplay) {
                                    cinemaState.lastStoryLocText = locDisplay;
                                    storyLocEl.textContent = locDisplay;
                                }
                                const flTel = isHeadlessForLoop
                                    ? `3D SPATIAL SHADER · ${trackTag} · ${flBeat.beat.locationLabel.toUpperCase()}`
                                    : `SHADER STAGE · ${trackTag} · ${flBeat.beat.locationLabel.toUpperCase()}`;
                                if (telText && telText.textContent !== flTel) telText.textContent = flTel;
                            }
                        } catch (_) {
                            // Keep master cinema loop resilient if a single WebGL frame throws
                        }
                    }
                }

                // Default Stage: Authentic NEODITRONIX 2.5D Multi-Layer Story Diorama
                // Also runs headlessly in 3D mode for Ch.0 / Ep.1 / Ep.Custom / Ep.Custom 3 so the live 2.5D canvas
                // (with 100% of its 2.5D configuration, optical filters & beat layers) projects into the 3D Sanctuary!
                const useHeadlessStoryIn3D =
                    cinemaState.stageMode === 'neo3d' && shouldUseHeadlessStoryIn3D(state.trackId);
                if (!useIntroRuinBg && !useForLoopBg && storyDiorama && (cinemaState.stageMode === 'story' || useHeadlessStoryIn3D)) {
                    let shouldRenderStory = true;
                    let storyStepDt = dt;
                    if (useHeadlessStoryIn3D) {
                        headlessStoryAccumDt = Math.min(0.08, headlessStoryAccumDt + dt);
                        const storyKey = `${state.trackId}|${state.act}|${state.filterIdx}|${cinemaState.opticalSettings.bypass ? 1 : 0}`;
                        const keyChanged = storyKey !== headlessStoryLastKey;
                        // Pace headless 2.5D TV canvas & WebGL texImage2D feed to ~30Hz while Three.js renders at full 60-144 FPS!
                        if (headlessStoryLastMs >= 0 && !keyChanged && (nowMs - headlessStoryLastMs) < 32) {
                            shouldRenderStory = false;
                        } else {
                            headlessStoryLastMs = nowMs;
                            headlessStoryLastKey = storyKey;
                            storyStepDt = headlessStoryAccumDt;
                            headlessStoryAccumDt = 0;
                        }
                    } else {
                        headlessStoryLastMs = -1;
                        headlessStoryAccumDt = 0;
                    }
                    if (shouldRenderStory) {
                    try {
                        storyDiorama.update({
                            dt: storyStepDt,
                            timeSec: nowMs * 0.001,
                            songTimeSec: lyricTime,
                            trackId: state.trackId,
                            act: state.act,
                            playing: state.playing && !state.stalled,
                            bass: state.bass,
                            mid: state.mid,
                            treble: state.treble,
                            beatPulse: state.beatPulse,
                            kickImpulse: state.kickImpulse || 0,
                            kickFired: Boolean(state.kickFired),
                            kickCount: state.kickCount || 0,
                            kickRateHz: state.kickRateHz || 0,
                            minigunHeat: state.minigunHeat || 0,
                            snareImpulse: state.snareImpulse || 0,
                            snareFired: Boolean(state.snareFired),
                            dropImpact: state.dropImpact || 0,
                            deadProgress: state.deadProgress || 0,
                            parallaxX: parallax.px,
                            parallaxY: parallax.py,
                            cardHidden: isBioCardHidden,
                            isClimaxCut: cinemaState.isClimaxCut,
                            filterMode: FILTER_MODES[state.filterIdx] || 'auto',
                            filterIntensity: cinemaState.opticalSettings.intensity,
                            enableOpticalGlow: cinemaState.opticalSettings.enableGlow,
                            enableAnalogFx: cinemaState.opticalSettings.enableAnalog,
                            halation: cinemaState.opticalSettings.halation,
                            grain: cinemaState.opticalSettings.grain,
                            warmth: cinemaState.opticalSettings.warmth,
                            fade: cinemaState.opticalSettings.fade,
                            bypass: Boolean(cinemaState.opticalSettings.bypass),
                            pointerX: stageInteract.pointerX,
                            pointerY: stageInteract.pointerY,
                            pointerActive: stageInteract.pointerActive,
                            inspectHold: state.trackId === 'custom3' && stageInteract.inspectHold,
                            timeData: state.analyser && state.timeData ? state.timeData : null,
                        });
                        storyFrameVersion++;
                        const loc = storyDiorama.getCurrentLocation();
                        const locDisplay = `${loc.chapterTag} · ${loc.locationLabel}`;
                        if (storyLocEl && cinemaState.lastStoryLocText !== locDisplay) {
                            cinemaState.lastStoryLocText = locDisplay;
                            storyLocEl.textContent = locDisplay;
                        }
                        const storyTel = useHeadlessStoryIn3D
                            ? `3D SPATIAL 2.5D · ${trackTag} · ${loc.locationLabel.toUpperCase()}`
                            : `2.5D DEMO · ${trackTag} · ${loc.locationLabel.toUpperCase()}`;
                        if (telText && telText.textContent !== storyTel) telText.textContent = storyTel;
                    } catch (_) {
                        // Keep master cinema loop resilient if a single 2.5D frame throws
                    }
                    }
                }

                // Paint the offscreen 3D spatial lyric canvas BEFORE Three.js updateState() so
                // hasActiveLyrics & lyricVersion are 100% synchronous on frame 0 of every cue!
                const in3dLyricsMode = Boolean(carousel3d && cinemaState.stageMode === 'neo3d');
                if (in3dLyricsMode) {
                    if (!domLyricsClearedFor3D) {
                        domLyricsClearedFor3D = true;
                        backCtx.setTransform(1, 0, 0, 1, 0, 0);
                        backCtx.clearRect(0, 0, backCanvas.width, backCanvas.height);
                        ctx.setTransform(1, 0, 0, 1, 0, 0);
                        ctx.clearRect(0, 0, canvas.width, canvas.height);
                    }

                    const hasActive3dLyrics = Boolean(
                        !state.textHidden &&
                        (state.activeGroups.length > 0 || state.refusalStamps.length > 0)
                    );

                    if (hasActive3dLyrics) {
                        const groupCountChanged = state.activeGroups.length !== lyric3dLastCount;
                        const cutChanged = state.lastCutIdx !== lyric3dLastCutIdx;
                        const paintIntervalMs = 32; // Crisp ~30Hz texture repaint while Three.js renders at 60-144 FPS
                        if (
                            lyric3dLastPaintMs < 0 ||
                            !lyric3dWasDirty ||
                            groupCountChanged ||
                            cutChanged ||
                            (nowMs - lyric3dLastPaintMs) >= paintIntervalMs
                        ) {
                            lyric3dLastPaintMs = nowMs;
                            lyric3dLastCutIdx = state.lastCutIdx;

                            const sx = lyric3dCanvas.width / Math.max(1, state.vw);
                            const sy = lyric3dCanvas.height / Math.max(1, state.vh);
                            lyric3dCtx.setTransform(sx, 0, 0, sy, 0, 0);
                            lyric3dCtx.clearRect(0, 0, state.vw, state.vh);

                            const cam = camera.getTransform(state.act, state.bass);
                            lyric3dCtx.save();
                            // Crisp cosmic drop-shadow keeps 3D lyrics legible even over bright supernova flares
                            lyric3dCtx.shadowColor = 'rgba(5, 8, 22, 0.88)';
                            lyric3dCtx.shadowBlur = 14;
                            lyric3dCtx.shadowOffsetX = 0;
                            lyric3dCtx.shadowOffsetY = 2;
                            lyric3dCtx.translate(state.vw * 0.5, state.vh * 0.5);
                            lyric3dCtx.scale(cam.zoom, cam.zoom);
                            lyric3dCtx.rotate(cam.rot);
                            lyric3dCtx.translate(-cam.x, -cam.y);

                            const totalG = state.activeGroups.length;
                            for (let i = totalG - 1; i >= 0; i--) {
                                const grp = state.activeGroups[i];
                                const ghostFade = (grp.cut.skip && i < totalG - 1) ? 0.34 : 1.0;
                                const alive = grp.render(lyric3dCtx, lyricTime, state.act, state.bass, ghostFade);
                                if (!alive) {
                                    state.activeGroups.splice(i, 1);
                                }
                            }

                            renderRefusalStamps(nowMs, lyric3dCtx);
                            lyric3dCtx.restore();

                            lyric3dLastCount = state.activeGroups.length;
                            lyric3dWasDirty = state.activeGroups.length > 0 || state.refusalStamps.length > 0;
                            lyric3dVersion++;
                        }
                    } else if (lyric3dWasDirty) {
                        lyric3dCtx.setTransform(1, 0, 0, 1, 0, 0);
                        lyric3dCtx.clearRect(0, 0, lyric3dCanvas.width, lyric3dCanvas.height);
                        lyric3dWasDirty = false;
                        lyric3dLastCount = 0;
                        lyric3dLastPaintMs = -1;
                        lyric3dVersion++;
                    }
                }

                // Standalone Modular Three.js 3D Observatory, Spatial 2.5D-Canvas Sanctuary & Ep.Custom 2 Orbital
                if (carousel3d && cinemaState.stageMode === 'neo3d' && cinemaState.blocking && cinemaState.volumetric) {
                    try {
                        const activeFilter = stage.dataset.filter || 'porcelain';
                        const storyCanvasFor3D =
                            useForLoopBg && forLoopBg && typeof forLoopBg.getCanvas === 'function'
                                ? forLoopBg.getCanvas()
                                : useHeadlessStoryIn3D && storyDiorama && typeof storyDiorama.getCanvas === 'function'
                                    ? storyDiorama.getCanvas()
                                    : null;
                        const hasActiveLyricsNow = Boolean(
                            !state.textHidden &&
                            (state.activeGroups.length > 0 || state.refusalStamps.length > 0)
                        );
                        const supportsFreeOrbit =
                            state.trackId === 'custom2' ||
                            state.trackId === 'custom4';
                        lastDragOrbitFrame = supportsFreeOrbit
                            ? stepFreeDragOrbit(dragOrbitState, dt)
                            : { yawOffsetRad: 0, pitchOffsetRad: 0, distOffset: 0, active: false };
                        stageInteract.smoothInspectFocus = lerp(
                            stageInteract.smoothInspectFocus,
                            (state.trackId === 'custom3' && stageInteract.inspectHold) ? 1 : 0,
                            1 - Math.exp(-dt * 8.5),
                        );
                        if (state.trackId === 'custom4') {
                            const surgeTarget = stageInteract.altarHold ? 0.96 : 0;
                            const surgeRate = stageInteract.altarHold ? 7.5 : 2.8;
                            stageInteract.altarSurge = lerp(
                                stageInteract.altarSurge,
                                surgeTarget,
                                1 - Math.exp(-dt * surgeRate),
                            );
                            if (stageInteract.altarPulseWave > 0) {
                                stageInteract.altarPulseWave += dt * 1.18;
                                if (stageInteract.altarPulseWave >= 1) {
                                    stageInteract.altarPulseWave = stageInteract.altarHold ? 0.01 : 0;
                                }
                            } else if (stageInteract.altarHold) {
                                stageInteract.altarPulseWave = 0.01;
                            }
                        } else {
                            stageInteract.altarSurge = 0;
                            stageInteract.altarPulseWave = 0;
                        }
                        const effectiveStoryVersion =
                            useForLoopBg && forLoopBg && typeof forLoopBg.getFrameVersion === 'function'
                                ? storyFrameVersion + forLoopBg.getFrameVersion()
                                : storyFrameVersion;
                        carousel3d.updateState({
                            act: state.act,
                            trackId: state.trackId,
                            filterMode: activeFilter,
                            storyFilterMode: FILTER_MODES[state.filterIdx] || 'auto',
                            filterIntensity: cinemaState.opticalSettings.intensity,
                            enableOpticalGlow: cinemaState.opticalSettings.enableGlow,
                            enableAnalogFx: cinemaState.opticalSettings.enableAnalog,
                            halation: cinemaState.opticalSettings.halation,
                            grain: cinemaState.opticalSettings.grain,
                            warmth: cinemaState.opticalSettings.warmth,
                            fade: cinemaState.opticalSettings.fade,
                            bypass: Boolean(cinemaState.opticalSettings.bypass),
                            cameraMode: cinemaState.cameraMode,
                            timeSec: nowMs * 0.001,
                            songTimeSec: lyricTime,
                            bass: state.bass,
                            mid: state.mid || 0,
                            treble: state.treble || 0,
                            beatPulse: state.beatPulse || 0,
                            kickImpulse: state.kickImpulse || 0,
                            kickFired: Boolean(state.kickFired),
                            kickCount: state.kickCount || 0,
                            snareImpulse: state.snareImpulse || 0,
                            snareFired: Boolean(state.snareFired),
                            dropImpact: state.dropImpact || 0,
                            minigunHeat: state.minigunHeat || 0,
                            playing: state.playing && !state.stalled,
                            deadProgress: state.deadProgress || 0,
                            parallaxX: parallax.px,
                            parallaxY: parallax.py,
                            isClimaxCut: cinemaState.isClimaxCut,
                            filmBurnFlash: cinemaState.filmBurnFlash,
                            windUpFactor: state.playing ? (audio.playbackRate || 1) : 0.16,
                            blocking: cinemaState.blocking,
                            volumetric: cinemaState.volumetric,
                            storyCanvas: storyCanvasFor3D,
                            storyVersion: effectiveStoryVersion,
                            lyricCanvas: lyric3dCanvas,
                            lyricBackCanvas: null,
                            hasActiveLyrics: hasActiveLyricsNow && lyric3dWasDirty,
                            lyricVersion: lyric3dVersion,
                            dragOrbit: supportsFreeOrbit ? lastDragOrbitFrame : null,
                            inspectFocus: state.trackId === 'custom3' ? stageInteract.smoothInspectFocus : 0,
                            pointerX: stageInteract.pointerX,
                            pointerActive: state.trackId === 'custom3' && stageInteract.pointerActive,
                            altarSurge: state.trackId === 'custom4' ? stageInteract.altarSurge : 0,
                            altarPulseWave: state.trackId === 'custom4' ? stageInteract.altarPulseWave : 0,
                        });

                        if (state.trackId === 'custom4') {
                            const ruinBeat = resolveStoryDioramaBeat('custom4', lyricTime);
                            if (ruinBeat) {
                                const locDisplay = `${ruinBeat.beat.chapterTag} · ${ruinBeat.beat.locationLabel}`;
                                if (storyLocEl && cinemaState.lastStoryLocText !== locDisplay) {
                                    cinemaState.lastStoryLocText = locDisplay;
                                    storyLocEl.textContent = locDisplay;
                                }
                                const ruinTel = `3D RUIN SANCTUARY · ${trackTag} · ${ruinBeat.beat.locationLabel.toUpperCase()}`;
                                if (telText && telText.textContent !== ruinTel) telText.textContent = ruinTel;
                            }
                        } else if (state.trackId === 'custom2') {
                            const c2Beat = resolveStoryDioramaBeat('custom2', lyricTime);
                            const orbLoc = c2Beat
                                ? `${c2Beat.beat.chapterTag} · ${c2Beat.beat.locationLabel}`
                                : 'EP.CUSTOM 2 · SUPERNOVA & STARSHIP';
                            const orbTel = c2Beat
                                ? `3D ORBITAL · ${c2Beat.beat.locationLabel.toUpperCase()}`
                                : '3D ORBITAL · EP.CUSTOM 2 · ETHEREAL WINTER';
                            if (telText && telText.textContent !== orbTel) telText.textContent = orbTel;
                            if (storyLocEl && cinemaState.lastStoryLocText !== orbLoc) {
                                cinemaState.lastStoryLocText = orbLoc;
                                storyLocEl.textContent = orbLoc;
                            }
                        }

                        // Hide flat 2D DOM Jizura canvases while Three.js projects them in true 3D perspective space!
                        if (cinemaState.lastCanvasTiltStr !== 'in-world-3d') {
                            cinemaState.lastCanvasTiltStr = 'in-world-3d';
                            canvas.style.opacity = '0';
                            backCanvas.style.opacity = '0';
                            canvas.style.transform = '';
                            backCanvas.style.transform = '';
                        }
                    } catch (_) {
                        // Keep master cinema loop resilient if a single 3D telemetry frame throws
                    }
                } else if (cinemaState.lastCanvasTiltStr !== '') {
                    cinemaState.lastCanvasTiltStr = '';
                    canvas.style.opacity = '';
                    backCanvas.style.opacity = '';
                    canvas.style.transform = '';
                    backCanvas.style.transform = '';
                }

                // 3D Spatial Audio Head Tracking & Ep.Custom 2 Procedural Orbital SFX
                spatialAudio.updateSpatialTracking({
                    parallaxX: parallax.px,
                    parallaxY: parallax.py,
                    dragYawRad: lastDragOrbitFrame ? lastDragOrbitFrame.yawOffsetRad : 0,
                    dragPitchRad: lastDragOrbitFrame ? lastDragOrbitFrame.pitchOffsetRad : 0,
                    timeSec: nowMs * 0.001,
                });
                const audioSettingsNow = spatialAudio.getSettings();
                custom2Sfx.update({
                    ctx: state.audioCtx,
                    destination: state.audioCtx ? spatialAudio.getSfxDestination(state.audioCtx) : null,
                    active: state.trackId === 'custom2' && !state.gateOpen,
                    playing: Boolean(state.playing && !state.stalled),
                    songTimeSec: lyricTime,
                    bass: state.bass,
                    volume: state.volume,
                    muted: state.muted,
                    sfxEnabled: audioSettingsNow.sfxEnabled,
                    isCockpitPov: cinemaState.cameraMode === 'cockpit',
                });
                const c3FbForSfx =
                    state.trackId === 'custom3' && !state.gateOpen
                        ? resolvePianoFlashbackFrame(lyricTime, state.bass)
                        : null;
                custom3Sfx.update({
                    ctx: state.audioCtx,
                    destination: state.audioCtx ? spatialAudio.getSfxDestination(state.audioCtx) : null,
                    active: state.trackId === 'custom3' && !state.gateOpen,
                    playing: Boolean(state.playing && !state.stalled),
                    songTimeSec: lyricTime,
                    noteIndex: c3FbForSfx ? c3FbForSfx.noteIndex : 0,
                    phase: c3FbForSfx ? c3FbForSfx.phase : 'arpeggio',
                    volume: state.volume,
                    muted: state.muted,
                    sfxEnabled: audioSettingsNow.sfxEnabled,
                    playbackSpeed: audioSettingsNow.playbackSpeed,
                });

                // Package 3: Dedicated Cinema Subtitle Safe-Zone Bar with animated cue reveals & Act mood
                const isFinaleTrack = state.trackId === 'huntress';
                const isCustomTrack = state.trackId === 'custom';
                const isCustom2Track = state.trackId === 'custom2';
                const isCustom3Track = state.trackId === 'custom3';
                const isCustom4Track = state.trackId === 'custom4';
                const isCustom5Track = state.trackId === 'custom5';
                const isCustom6Track = state.trackId === 'custom6';
                const custom6SubPhase = isCustom6Track ? resolveEdgeOfGroundPhase(lyricTime) : null;
                const subMood = (isCustom3Track || isCustom4Track || isCustom5Track)
                    ? 'calm'
                    : isCustom6Track
                    ? (custom6SubPhase === 'coda' || custom6SubPhase === 'dawn-bridge'
                        ? 'epilogue'
                        : custom6SubPhase === 'drop1-neuro' || custom6SubPhase === 'drop2-neuro' || custom6SubPhase === 'drop3-artcore'
                            ? 'dizzy'
                            : custom6SubPhase === 'chorus1' || custom6SubPhase === 'eternity-chorus' || custom6SubPhase === 'final-climax'
                                ? 'plea'
                                : 'calm')
                    : isCustom2Track
                    ? (lyricTime >= 163.0
                        ? 'epilogue'
                        : lyricTime >= 52.5 && lyricTime < 74.2
                            ? 'calm'
                            : (lyricTime >= 27.5 && lyricTime < 52.5) || (lyricTime >= 96.2 && lyricTime < 163.0)
                                ? 'plea'
                                : 'calm')
                    : isCustomTrack
                    ? (lyricTime >= 290.0
                        ? 'epilogue'
                        : (lyricTime >= 152.0 && lyricTime < 155.8) || (lyricTime >= 174.6 && lyricTime < 176.0)
                            ? 'calm'
                            : (lyricTime >= 46.2 && lyricTime < 87.6) || (lyricTime >= 139.0 && lyricTime < 152.0) || (lyricTime >= 176.0 && lyricTime < 238.5)
                                ? 'plea'
                                : 'dizzy')
                    : isFinaleTrack
                        ? (lyricTime >= 176.29 && lyricTime < 229.04
                            ? 'epilogue'
                            : lyricTime >= 258.0
                                ? 'epilogue'
                                : (state.act === 2 || state.act === 5)
                                    ? 'plea'
                                    : state.act === 3
                                        ? 'dizzy'
                                        : 'calm')
                        : (lyricTime >= 212.00
                            ? 'epilogue'
                            : lyricTime >= 172.20
                                ? 'broken'
                                : state.act === 4
                                    ? 'plea'
                                    : state.act === 3
                                        ? 'dizzy'
                                        : 'calm');

                let cueTriggeredNow = false;
                if (cinemaSubtitle && cinemaSubText) {
                    const activeCut = state.lastCutIdx >= 0 ? activeCuts[state.lastCutIdx] : null;
                    const isCarouselCoda = state.trackId === 'carousel' && stageTheme === 'neo' && lyricTime >= 212.15 && lyricTime <= 219.2;
                    const isFinaleCoda = isFinaleTrack && lyricTime >= 258.0 && lyricTime <= 288.6;
                    const isCustomCoda = isCustomTrack && lyricTime >= 285.0 && lyricTime <= 305.5;
                    const isCustom2Coda = isCustom2Track && lyricTime >= 163.0 && lyricTime <= 192.5;
                    const isCustom6Coda = isCustom6Track && lyricTime >= 455.0 && lyricTime <= 502.4;
                    const isEpilogueCoda = isCarouselCoda || isFinaleCoda || isCustomCoda || isCustom2Coda || isCustom6Coda;
                    const subLang = cinemaState.subtitleLang || 'vi';
                    const nextSubText = isEpilogueCoda
                        ? getCodaSubtitleText(state.trackId, subLang)
                        : (activeCut && activeCut.en
                            ? getSubtitleTranslation(state.trackId, activeCut.idx, activeCut.en, subLang)
                            : '');
                    const nextCutKey = isCustom6Coda ? 5999 : isCustom2Coda ? 4999 : isCustomCoda ? 3999 : isFinaleCoda ? 1999 : isCarouselCoda ? 999 : (activeCut ? activeCut.idx : -1);
                    const shouldShowSub = Boolean(
                        !state.gateOpen &&
                        !state.textHidden &&
                        !isCustom3Track &&
                        (isEpilogueCoda || (
                            activeCut &&
                            activeCut.en &&
                            lyricTime >= activeCut.t - 0.05 &&
                            lyricTime <= activeCut.end + 0.35
                        ))
                    );

                    if (cinemaState.lastSubMood !== subMood) {
                        cinemaState.lastSubMood = subMood;
                        cinemaSubtitle.dataset.mood = subMood;
                    }

                    if (
                        shouldShowSub &&
                        (cinemaState.lastSubCutIdx !== nextCutKey ||
                            cinemaState.lastSubText !== nextSubText ||
                            cinemaState.lastSubLang !== subLang)
                    ) {
                        cinemaState.lastSubCutIdx = nextCutKey;
                        cinemaState.lastSubText = nextSubText;
                        cinemaState.lastSubLang = subLang;
                        renderSubtitleTokens(nextSubText);
                        cueTriggeredNow = true;
                    }
                    if (shouldShowSub !== cinemaState.subVisible) {
                        cinemaState.subVisible = shouldShowSub;
                        cinemaSubtitle.classList.toggle('visible', shouldShowSub);
                    }
                }

                // NEODITRONIX Subliminal Title Cards (HUMAN #1 SOUTA / HUMAN #2 LUCIA) & Boxless Editorial VN Portrait
                if (stageTheme === 'neo') {
                    if (neoSubOverlay && neoSubImg) {
                        const subCard = resolveSubliminalCard({
                            lyricTime,
                            act: state.act,
                            deadProgress: state.deadProgress || 0,
                            gateOpen: state.gateOpen,
                            trackId: state.trackId,
                        });
                        if (subCard.active) {
                            if (cinemaState.lastSubCardId !== subCard.cardId) {
                                cinemaState.lastSubCardId = subCard.cardId;
                                neoSubImg.src = subCard.imageUrl;
                                neoSubImg.alt = subCard.title;
                                neoSubOverlay.dataset.card = subCard.cardId;
                            }
                            neoSubOverlay.style.opacity = String(subCard.opacity);
                            neoSubOverlay.classList.add('active');
                        } else if (cinemaState.lastSubCardId !== 'none' || neoSubOverlay.classList.contains('active')) {
                            cinemaState.lastSubCardId = 'none';
                            neoSubOverlay.dataset.card = 'none';
                            neoSubOverlay.style.opacity = '0';
                            neoSubOverlay.classList.remove('active');
                        }
                    }

                    if (neoVnPortrait && neoVnImg && neoVnChar) {
                        const showVn = !state.gateOpen && !state.textHidden && state.trackId !== 'custom3' && state.trackId !== 'custom4' && state.trackId !== 'custom5';
                        let hasPortrait = true;
                        if (showVn) {
                            const expr = resolveVnExpression({
                                act: state.act,
                                lyricTime,
                                deadProgress: state.deadProgress || 0,
                                trackId: state.trackId,
                            });
                            hasPortrait = Boolean(expr.imageUrl);
                            if (neoVnPortrait.dataset.mood !== subMood) {
                                neoVnPortrait.dataset.mood = subMood;
                            }
                            if (neoVnMood && cinemaState.lastVnMoodLabel !== expr.moodLabel) {
                                cinemaState.lastVnMoodLabel = expr.moodLabel;
                                neoVnMood.textContent = expr.moodLabel;
                            }
                            if (neoVnPortrait.dataset.tone !== expr.accentTone) {
                                neoVnPortrait.dataset.tone = expr.accentTone;
                            }
                            if (lastVnIsEmpty !== !hasPortrait) {
                                lastVnIsEmpty = !hasPortrait;
                                neoVnPortrait.classList.toggle('is-empty', !hasPortrait);
                            }
                            if (cinemaSubtitle && lastSubHasVn !== hasPortrait) {
                                lastSubHasVn = hasPortrait;
                                cinemaSubtitle.classList.toggle('has-vn-portrait', hasPortrait);
                            }
                            if (cinemaState.lastVnUrl !== expr.imageUrl || cinemaState.lastVnChar !== expr.character) {
                                cinemaState.lastVnUrl = expr.imageUrl;
                                cinemaState.lastVnChar = expr.character;
                                if (hasPortrait) {
                                    neoVnImg.src = expr.imageUrl;
                                    neoVnImg.alt = expr.character;
                                } else {
                                    neoVnImg.removeAttribute('src');
                                    neoVnImg.alt = '';
                                }
                                neoVnChar.textContent = expr.character;
                                if (cinemaState.vnAnimTimer) clearTimeout(cinemaState.vnAnimTimer);
                                neoVnPortrait.classList.remove('is-swapping', 'is-speaking');
                                if (hasPortrait) {
                                    void neoVnPortrait.offsetWidth;
                                    neoVnPortrait.classList.add('is-swapping');
                                    cinemaState.vnAnimTimer = window.setTimeout(() => {
                                        neoVnPortrait.classList.remove('is-swapping', 'is-speaking');
                                    }, 540);
                                }
                            } else if (cueTriggeredNow && hasPortrait) {
                                if (cinemaState.vnAnimTimer) clearTimeout(cinemaState.vnAnimTimer);
                                neoVnPortrait.classList.remove('is-speaking', 'is-swapping');
                                void neoVnPortrait.offsetWidth;
                                neoVnPortrait.classList.add('is-speaking');
                                cinemaState.vnAnimTimer = window.setTimeout(() => {
                                    neoVnPortrait.classList.remove('is-speaking', 'is-swapping');
                                }, 420);
                            }
                        }
                        const vnVis = Boolean(showVn && hasPortrait);
                        if (lastVnVisible !== vnVis) {
                            lastVnVisible = vnVis;
                            neoVnPortrait.classList.toggle('visible', vnVis);
                        }
                    }
                }

                // Silky Dual-Strand Harmonic Wave Ribbon along top of Bottom Dock (cached gradients + zero-GC + skip while dock is hidden!)
                if (dockSpecCanvas && dockSpecCtx && !isDockHidden) {
                    const specOn = Boolean(cinemaState.qualityProfile?.enableSpectrum) && !state.gateOpen;
                    const sw = dockSpecCanvas.width;
                    const sh = dockSpecCanvas.height;
                    dockSpecCtx.clearRect(0, 0, sw, sh);
                    if (specOn) {
                        const isRoseAct = state.act >= 4;
                        if (dockSpecGradWidth !== sw || !dockSpecGradLilac || !dockSpecGradRose) {
                            dockSpecGradWidth = sw;

                            dockSpecGradLilac = dockSpecCtx.createLinearGradient(0, 0, sw, 0);
                            dockSpecGradLilac.addColorStop(0.0, 'rgba(212, 166, 244, 0)');
                            dockSpecGradLilac.addColorStop(0.18, 'rgba(212, 166, 244, 0.56)');
                            dockSpecGradLilac.addColorStop(0.50, 'rgba(250, 246, 255, 0.92)');
                            dockSpecGradLilac.addColorStop(0.82, 'rgba(212, 166, 244, 0.56)');
                            dockSpecGradLilac.addColorStop(1.0, 'rgba(212, 166, 244, 0)');

                            dockSpecGradRose = dockSpecCtx.createLinearGradient(0, 0, sw, 0);
                            dockSpecGradRose.addColorStop(0.0, 'rgba(212, 82, 118, 0)');
                            dockSpecGradRose.addColorStop(0.18, 'rgba(224, 98, 134, 0.62)');
                            dockSpecGradRose.addColorStop(0.50, 'rgba(255, 242, 246, 0.92)');
                            dockSpecGradRose.addColorStop(0.82, 'rgba(224, 98, 134, 0.62)');
                            dockSpecGradRose.addColorStop(1.0, 'rgba(212, 82, 118, 0)');

                            dockWaveEchoLilac = dockSpecCtx.createLinearGradient(0, 0, sw, 0);
                            dockWaveEchoLilac.addColorStop(0.0, 'rgba(184, 150, 232, 0)');
                            dockWaveEchoLilac.addColorStop(0.24, 'rgba(184, 150, 232, 0.32)');
                            dockWaveEchoLilac.addColorStop(0.50, 'rgba(232, 212, 252, 0.44)');
                            dockWaveEchoLilac.addColorStop(0.76, 'rgba(184, 150, 232, 0.32)');
                            dockWaveEchoLilac.addColorStop(1.0, 'rgba(184, 150, 232, 0)');

                            dockWaveEchoRose = dockSpecCtx.createLinearGradient(0, 0, sw, 0);
                            dockWaveEchoRose.addColorStop(0.0, 'rgba(212, 82, 118, 0)');
                            dockWaveEchoRose.addColorStop(0.24, 'rgba(212, 82, 118, 0.34)');
                            dockWaveEchoRose.addColorStop(0.50, 'rgba(252, 206, 220, 0.44)');
                            dockWaveEchoRose.addColorStop(0.76, 'rgba(212, 82, 118, 0.34)');
                            dockWaveEchoRose.addColorStop(1.0, 'rgba(212, 82, 118, 0)');

                            dockWaveFillLilac = dockSpecCtx.createLinearGradient(0, 0, sw, 0);
                            dockWaveFillLilac.addColorStop(0.0, 'rgba(212, 166, 244, 0)');
                            dockWaveFillLilac.addColorStop(0.22, 'rgba(212, 166, 244, 0.11)');
                            dockWaveFillLilac.addColorStop(0.50, 'rgba(244, 234, 255, 0.18)');
                            dockWaveFillLilac.addColorStop(0.78, 'rgba(212, 166, 244, 0.11)');
                            dockWaveFillLilac.addColorStop(1.0, 'rgba(212, 166, 244, 0)');

                            dockWaveFillRose = dockSpecCtx.createLinearGradient(0, 0, sw, 0);
                            dockWaveFillRose.addColorStop(0.0, 'rgba(212, 82, 118, 0)');
                            dockWaveFillRose.addColorStop(0.22, 'rgba(212, 82, 118, 0.13)');
                            dockWaveFillRose.addColorStop(0.50, 'rgba(255, 224, 234, 0.18)');
                            dockWaveFillRose.addColorStop(0.78, 'rgba(212, 82, 118, 0.13)');
                            dockWaveFillRose.addColorStop(1.0, 'rgba(212, 82, 118, 0)');
                        }

                        computeDockWaveSamples({
                            outPrimary: cinemaState.wavePrimary,
                            outEcho: cinemaState.waveEcho,
                            scratch: cinemaState.waveScratch,
                            timeData: state.analyser && state.timeData ? state.timeData : null,
                            bass: state.bass || 0,
                            mid: state.mid || 0,
                            high: state.treble || 0,
                            playing: Boolean(state.playing),
                            stalled: Boolean(state.stalled),
                            timeSec: nowMs * 0.001,
                            dt,
                        });

                        const pts = cinemaState.wavePrimary;
                        const echoPts = cinemaState.waveEcho;
                        const nPts = pts.length;
                        const stepX = sw / (nPts - 1);
                        const baseY = sh * 0.56;
                        const maxAmp = sh * 0.39;

                        const traceSilkWave = (arr) => {
                            dockSpecCtx.beginPath();
                            dockSpecCtx.moveTo(0, baseY);
                            for (let i = 1; i < nPts - 1; i++) {
                                const xi = i * stepX;
                                const yi = baseY - arr[i] * maxAmp;
                                const xNext = (i + 1) * stepX;
                                const yNext = baseY - arr[i + 1] * maxAmp;
                                dockSpecCtx.quadraticCurveTo(xi, yi, (xi + xNext) * 0.5, (yi + yNext) * 0.5);
                            }
                            dockSpecCtx.lineTo(sw, baseY);
                        };

                        dockSpecCtx.lineCap = 'round';
                        dockSpecCtx.lineJoin = 'round';

                        // 1. Soft translucent luminous wash below primary silk wave
                        traceSilkWave(pts);
                        dockSpecCtx.lineTo(sw, sh);
                        dockSpecCtx.lineTo(0, sh);
                        dockSpecCtx.closePath();
                        dockSpecCtx.fillStyle = isRoseAct ? dockWaveFillRose : dockWaveFillLilac;
                        dockSpecCtx.fill();

                        // 2. Delicate harmonic echo strand
                        traceSilkWave(echoPts);
                        dockSpecCtx.lineWidth = 1.15;
                        dockSpecCtx.strokeStyle = isRoseAct ? dockWaveEchoRose : dockWaveEchoLilac;
                        dockSpecCtx.stroke();

                        // 3. Crisp primary silk wave
                        traceSilkWave(pts);
                        dockSpecCtx.lineWidth = 2.0;
                        dockSpecCtx.strokeStyle = isRoseAct ? dockSpecGradRose : dockSpecGradLilac;
                        dockSpecCtx.stroke();
                    }
                }

                // Throttled playback telemetry for React interactive companions (~6Hz max)
                if (onPlaybackSnapshot && nowMs - cinemaState.lastSnapshotAtMs >= 165) {
                    cinemaState.lastSnapshotAtMs = nowMs;
                    const resolvedBeat = resolveStoryDioramaBeat(state.trackId, lyricTime);
                    const locMeta =
                        !useIntroRuinBg &&
                        !useForLoopBg &&
                        (cinemaState.stageMode === 'story' || useHeadlessStoryIn3D) &&
                        storyDiorama &&
                        typeof storyDiorama.getCurrentLocation === 'function'
                            ? storyDiorama.getCurrentLocation()
                            : resolvedBeat
                              ? { beatId: resolvedBeat.beat.id, locationLabel: resolvedBeat.beat.locationLabel, chapterTag: resolvedBeat.beat.chapterTag }
                              : { beatId: 'ch0-bedroom', locationLabel: 'Shiro’s Bedroom', chapterTag: 'Ch.0 · Drifting Vessel' };
                    onPlaybackSnapshot({
                        playing: Boolean(state.playing && !state.stalled),
                        act: state.act,
                        trackId: state.trackId,
                        lyricTime,
                        durationSec: state.duration || 180,
                        deadProgress: state.deadProgress || 0,
                        transcriptOpen: Boolean(state.transcriptOpen),
                        gateOpen: Boolean(state.gateOpen),
                        beatId: locMeta.beatId,
                        locationLabel: locMeta.locationLabel,
                        chapterTag: locMeta.chapterTag,
                        bass: Number(state.bass.toFixed(3)),
                        filterMode: FILTER_MODES[state.filterIdx] || 'auto',
                        effectiveFilter: state.effectiveFilter || 'cinema',
                        stageMode: cinemaState.stageMode,
                        cameraMode: cinemaState.cameraMode,
                    });
                }

                // Plane 0.5 (Behind Card) & Plane 2-3 (In Front of Card): 2D/2.5D DOM JIZURA Canvases
                // (When in3dLyricsMode is active, 3D lyrics were already painted synchronously before carousel3d.updateState!)
                if (!in3dLyricsMode) {
                    domLyricsClearedFor3D = false;
                    const hasBackDrawables = !state.textHidden && (state.activeGroups.length > 0 || state.backRefusalStamps.length > 0);
                    if (hasBackDrawables || backLyricsWereDirty) {
                        backCtx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
                        backCtx.clearRect(0, 0, state.vw, state.vh);
                        backLyricsWereDirty = hasBackDrawables;
                    }

                    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
                    ctx.clearRect(0, 0, state.vw, state.vh);

                    if (!state.textHidden) {
                        const cam = camera.getTransform(state.act, state.bass);
                        const totalG = state.activeGroups.length;

                        // Back plane behind bio card (skip transform/save/restore when empty)
                        if (hasBackDrawables) {
                            backCtx.save();
                            backCtx.translate(state.vw * 0.5, state.vh * 0.5);
                            backCtx.scale(cam.zoom * 0.985, cam.zoom * 0.985);
                            backCtx.rotate(cam.rot * 0.72);
                            backCtx.translate(-cam.x * 0.72, -cam.y * 0.72);

                            for (let i = 0; i < totalG; i++) {
                                const grp = state.activeGroups[i];
                                const isGhostVinyl = Boolean(grp.cut.skip && i < totalG - 1);
                                grp.renderBack(backCtx, lyricTime, state.act, state.bass, isGhostVinyl);
                            }
                            renderBackRefusalStamps(nowMs);
                            backCtx.restore();
                        }

                        // Foreground plane in front of bio card
                        if (totalG > 0 || state.refusalStamps.length > 0) {
                            ctx.save();
                            ctx.translate(state.vw * 0.5, state.vh * 0.5);
                            ctx.scale(cam.zoom, cam.zoom);
                            ctx.rotate(cam.rot);
                            ctx.translate(-cam.x, -cam.y);

                            for (let i = totalG - 1; i >= 0; i--) {
                                const grp = state.activeGroups[i];
                                // Previous overlapping vinyl-skip cuts fade slightly as ghosts behind newest stamp
                                const ghostFade = (grp.cut.skip && i < totalG - 1) ? 0.34 : 1.0;
                                const alive = grp.render(ctx, lyricTime, state.act, state.bass, ghostFade);
                                if (!alive) {
                                    state.activeGroups.splice(i, 1);
                                }
                            }

                            renderRefusalStamps(nowMs, ctx);
                            ctx.restore();
                        }
                    }

                    // Plane 3: Foreground 3D bokeh / static sparks
                    renderForegroundMotes(ctx, nowMs * 0.001, state.act, state.bass);
                }
            }
            if (!document.hidden) {
                masterRafId = requestAnimationFrame(frame);
            }
            document.addEventListener('visibilitychange', () => {
                if (disposed) return;
                if (document.hidden) {
                    if (masterRafId) {
                        cancelAnimationFrame(masterRafId);
                        masterRafId = 0;
                    }
                } else if (!masterRafId) {
                    state.lastFrameMs = performance.now();
                    masterRafId = requestAnimationFrame(frame);
                }
            }, { signal });

            /* ======================================================================
               20. INTERACTIVE CONTROLS, BIO REFUSAL & KEYBOARD SHORTCUTS
               ====================================================================== */
            function toggleSpoiler() {
                const open = spoilerPill.classList.toggle('revealed');
                spoilerPill.setAttribute('aria-pressed', String(open));
            }
            spoilerPill.addEventListener('click', toggleSpoiler);
            spoilerPill.addEventListener('keydown', e => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggleSpoiler();
                }
            });


            // Subtle bounded evasion dodge on hover in Act III+ or after 3 clicks
            btnStepDown.addEventListener('pointerenter', () => {
                const tier = updateStepDownEscalation(state.act);
                if (tier >= 1 && tier < 3) {
                    const dx = (Math.random() > 0.5 ? 1 : -1) * (6 + Math.random() * 6);
                    const dy = (Math.random() - 0.5) * 6;
                    btnStepDown.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
                }
            });
            btnStepDown.addEventListener('pointerleave', () => {
                btnStepDown.style.transform = '';
            });

            btnStepDown.addEventListener('click', () => {
                const tier = updateStepDownEscalation(state.act);
                const pool = REFUSAL_TIERS[Math.min(tier, REFUSAL_TIERS.length - 1)];
                const pick = pool[state.refusalCount % pool.length];
                state.refusalCount++;
                const nextTier = updateStepDownEscalation(state.act);

                bioCard3d.classList.remove('refuse-jolt');
                void bioCard3d.offsetWidth;
                bioCard3d.classList.add('refuse-jolt', 'crimson-glint');

                btnStepDown.style.transform = '';
                btnStepDown.classList.add('refused');
                refusalMsg.textContent = pick.text;
                refusalMsg.classList.toggle('is-thai', pick.th);
                refusalMsg.classList.add('visible');

                const shakeAmt = 12 + nextTier * 4;
                camera.impulseShake(shakeAmt);
                parallax.impulseJolt(0.95 + nextTier * 0.22);
                foley.triggerMufflePulse(0.65 + nextTier * 0.12, 0.65);
                if (carousel3d) {
                    carousel3d.triggerFractureImpulse(0.55 + nextTier * 0.14);
                }
                spawnRefusalStamp(pick.text, pick.th, nextTier >= 2);
                if (nextTier >= 3) {
                    // Brief genuine SVG feDisplacementMap + chromatic channel pulse (zero fake 2px bar)
                    state.refusalWarpActive = true;
                    warpDisp.setAttribute('scale', '9');
                    chromaR.setAttribute('dx', '2.5');
                    chromaGB.setAttribute('dx', '-2.5');
                    clearTimeout(state.refusalWarpTimer);
                    state.refusalWarpTimer = setTimeout(() => {
                        state.refusalWarpActive = false;
                        warpDisp.setAttribute('scale', '0');
                        chromaR.setAttribute('dx', '0');
                        chromaGB.setAttribute('dx', '0');
                    }, 220);
                }
                haptic(14 + nextTier * 4);

                clearTimeout(state.refusalTimer);
                state.refusalTimer = setTimeout(() => {
                    bioCard3d.classList.remove('crimson-glint');
                    btnStepDown.classList.remove('refused');
                    refusalMsg.classList.remove('visible');
                }, 1550);

                if (!state.playing && getAudioTime() < state.duration - 1.5) {
                    playWithWindUp();
                }
            });

            function getAssembledTitleWord() {
                let out = '';
                for (let i = 0; i < TRAIT_ORDER.length; i++) {
                    const key = TRAIT_ORDER[i];
                    if (state.collectedTraits.has(key)) {
                        out += out.length === 0 ? key : key.toLowerCase();
                    }
                }
                return out;
            }

            // Interactive F-E-M-B-O-Y hover pulse & click-to-assemble letters before "?"
            acrosticEls.forEach(el => {
                el.addEventListener('pointerenter', () => el.classList.add('lit'));
                el.addEventListener('pointerleave', () => {
                    if (state.activeTrait !== el.dataset.trait) el.classList.remove('lit');
                });
                const launchFlyGlyph = (sourceEl, letter) => {
                    const fromRect = sourceEl.getBoundingClientRect();
                    const toRect = bioTitleLabel.getBoundingClientRect();
                    const glyph = document.createElement('span');
                    glyph.className = 'dc-fly-glyph';
                    glyph.textContent = letter;
                    glyph.style.left = `${fromRect.left + 22}px`;
                    glyph.style.top = `${fromRect.top + fromRect.height * 0.5}px`;
                    document.body.appendChild(glyph);

                    const dx = (toRect.left + toRect.width * 0.35) - (fromRect.left + 22);
                    const dy = (toRect.top + toRect.height * 0.5) - (fromRect.top + fromRect.height * 0.5);
                    requestAnimationFrame(() => {
                        glyph.style.transform = `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px)) scale(0.82)`;
                        glyph.style.opacity = '0';
                    });
                    setTimeout(() => glyph.remove(), 520);
                };

                const collectTraitLetter = () => {
                    const trait = el.dataset.trait;
                    if (!trait) return;
                    const isNew = !state.collectedTraits.has(trait);
                    if (isNew) {
                        state.collectedTraits.add(trait);
                        el.classList.add('collected');
                    }
                    const displayChar = trait === 'F' ? 'F' : trait.toLowerCase();
                    launchFlyGlyph(el, displayChar);

                    bioTitleLabel.textContent = `${getAssembledTitleWord()}? 80%+`;
                    bioTitleLabel.classList.remove('dc-title-pulse');
                    void bioTitleLabel.offsetWidth;
                    bioTitleLabel.classList.add('dc-title-pulse');

                    if (isNew && state.collectedTraits.size === TRAIT_ORDER.length) {
                        bioCard3d.classList.remove('assemble-complete');
                        void bioCard3d.offsetWidth;
                        bioCard3d.classList.add('assemble-complete');
                        setTimeout(() => bioCard3d.classList.remove('assemble-complete'), 1000);
                    }
                    parallax.impulseJolt(0.45);
                    haptic(10);
                };
                el.addEventListener('click', collectTraitLetter);
                el.addEventListener('keydown', e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        collectTraitLetter();
                    }
                });
            });

            // Interactive avatar tactile porcelain glint
            avatarBox.addEventListener('click', () => {
                avatarBox.classList.remove('tap-spin');
                void avatarBox.offsetWidth;
                avatarBox.classList.add('tap-spin');
                setTimeout(() => avatarBox.classList.remove('tap-spin'), 340);
                parallax.impulseJolt(0.65);
                state.spinBoost = Math.min(720, state.spinBoost + 320);
                haptic(10);
            });

            // Interactive display name shimmer & acrostic ripple on click
            if (bioDisplayName) {
                bioDisplayName.addEventListener('click', () => {
                    bioDisplayName.classList.remove('dc-name-pulse');
                    void bioDisplayName.offsetWidth;
                    bioDisplayName.classList.add('dc-name-pulse');
                    window.setTimeout(() => bioDisplayName.classList.remove('dc-name-pulse'), 540);
                    bioCard3d.classList.remove('bio-wave-pulse');
                    void bioCard3d.offsetWidth;
                    bioCard3d.classList.add('bio-wave-pulse');
                    window.setTimeout(() => bioCard3d.classList.remove('bio-wave-pulse'), 760);
                    haptic(8);
                });
            }

            // Interactive whisper line — click to wind the carousel glyph & replay kinetic text decode
            bioWhisperRow.addEventListener('click', () => {
                state.spinBoost = Math.min(820, state.spinBoost + 420);
                parallax.impulseJolt(0.45);
                const curWhisper = bioWhisper.dataset.targetText || bioWhisper.textContent || '';
                if (curWhisper) {
                    bioWhisper.dataset.targetText = '';
                    bioWhisper.classList.remove('dc-text-swap');
                    void bioWhisper.offsetWidth;
                    bioWhisper.classList.add('dc-text-swap');
                }
                haptic(8);
            });

            btnPlay.addEventListener('click', togglePlay);

            // Draggable / Clickable Seek Bar
            function seekFromClientX(clientX) {
                const rect = scrubBar.getBoundingClientRect();
                const ratio = clamp01((clientX - rect.left) / rect.width);
                seekTo(ratio * state.duration);
            }

            scrubBar.addEventListener('pointerdown', e => {
                state.seeking = true;
                scrubBar.setPointerCapture(e.pointerId);
                seekFromClientX(e.clientX);
            });
            scrubBar.addEventListener('pointermove', e => {
                if (!state.seeking) return;
                seekFromClientX(e.clientX);
            });
            scrubBar.addEventListener('pointerup', e => {
                if (!state.seeking) return;
                state.seeking = false;
                try { scrubBar.releasePointerCapture(e.pointerId); } catch (_) {}
            });
            scrubBar.addEventListener('pointercancel', () => {
                state.seeking = false;
            });

            // Filter Mode Selection & Keyboard Cycle (ArrowUp / ArrowDown; click opens Optical Filter Studio)
            function applyFilterMode(modeName, announce = false) {
                const idx = FILTER_MODES.indexOf(modeName);
                if (idx < 0) return;
                state.filterIdx = idx;
                if (btnFilter && btnFilter.dataset.reactManaged !== '1') {
                    btnFilter.textContent = `fx: ${FILTER_MODES[state.filterIdx]}`;
                }
                updateBioAndFilters(state.displayTime, getLyricTime(), performance.now());
                savePrefs();
                cinemaState.lastSnapshotAtMs = 0;
                if (announce) {
                    showCinemaToast(`optical filter · ${FILTER_MODES[state.filterIdx]}`);
                }
            }
            function cycleFilter(dir = 1) {
                const nextIdx = (state.filterIdx + dir + FILTER_MODES.length) % FILTER_MODES.length;
                applyFilterMode(FILTER_MODES[nextIdx], true);
            }

            // Volume & Mute Controls
            function toggleMute() {
                state.muted = !state.muted;
                applyVolumeUI();
                savePrefs();
            }
            btnMute.addEventListener('click', toggleMute);
            volSlider.addEventListener('input', () => {
                state.volume = clamp(Number(volSlider.value) / 100, 0, 1);
                if (state.volume > 0 && state.muted) state.muted = false;
                applyVolumeUI();
                savePrefs();
            });

            // Mobile Dock Secondary Drawer Toggle
            if (btnDockMore) {
                btnDockMore.addEventListener('click', () => {
                    const open = bottomDock.classList.toggle('mobile-expanded');
                    btnDockMore.classList.toggle('active', open);
                    btnDockMore.setAttribute('aria-expanded', String(open));
                });
            }

            // Cinema Mode (Double-click / double-tap empty stage or press H to toggle HUD)
            function showCinemaToast(msg) {
                cinemaToast.textContent = msg;
                cinemaToast.classList.add('visible');
                clearTimeout(state.toastTimer);
                state.toastTimer = setTimeout(() => cinemaToast.classList.remove('visible'), 1600);
            }

            function toggleCinemaMode() {
                state.cinemaMode = !state.cinemaMode;
                document.body.classList.toggle('cinema-mode', state.cinemaMode);
                showCinemaToast(state.cinemaMode ? 'cinema mode · double-tap or H to restore hud' : 'hud restored');
            }

            let lastTouchDoubleTapMs = 0;
            stage.addEventListener('dblclick', e => {
                if (state.gateOpen) return;
                if (performance.now() - lastTouchDoubleTapMs < 460) return;
                if (e.target && e.target.closest && e.target.closest('.bio-card-3d, .bottom-dock, .cinema-top-bar, .cinema-popover, .filter-studio-popover, .transcript-drawer')) return;
                toggleCinemaMode();
            });

            // 3D Parallax / Gyroscope Toggle & Recenter
            btnGyro.addEventListener('click', async () => {
                await parallax.toggleMode();
                savePrefs();
            });
            btnZero.addEventListener('click', () => parallax.recalibrate());

            // Re-seed JIZURA Layouts Live
            function rerollSeed() {
                state.seed = Math.floor(100 + Math.random() * 8999);
                state.activeGroups = [];
                state.lastCutIdx = -1;
                syncCutForTime(getLyricTime(), true);
                camera.impulseShake(5);
            }
            btnSeed.addEventListener('click', rerollSeed);

            // Toggle JIZURA Text Visibility
            function toggleTextOverlay() {
                state.textHidden = !state.textHidden;
                document.body.classList.toggle('text-hidden', state.textHidden);
                canvas.classList.toggle('hidden-overlay', state.textHidden);
                backCanvas.classList.toggle('hidden-overlay', state.textHidden);
                btnToggleText.classList.toggle('active', state.textHidden);
                btnToggleText.setAttribute('aria-pressed', String(state.textHidden));
            }
            btnToggleText.addEventListener('click', toggleTextOverlay);

            // Chapter / Track Switcher — stays strictly within the active pack (Story Pack or Custom Pack)
            const onToggleTrackClick = () => {
                const nextId = stepTrackWithinPack(state.trackId, 1);
                switchTrack(nextId, { autoPlay: !state.gateOpen });
            };
            const onSelectCarouselTrack = () => {
                if (state.trackId !== 'carousel') switchTrack('carousel', { autoPlay: state.playing });
            };
            const onSelectHuntressTrack = () => {
                if (state.trackId !== 'huntress') switchTrack('huntress', { autoPlay: state.playing });
            };
            const onSelectCustomTrack = () => {
                if (state.trackId !== 'custom') switchTrack('custom', { autoPlay: state.playing });
            };
            const onSelectCustom2Track = () => {
                if (state.trackId !== 'custom2') switchTrack('custom2', { autoPlay: state.playing });
            };
            const onSelectCustom3Track = () => {
                if (state.trackId !== 'custom3') switchTrack('custom3', { autoPlay: state.playing });
            };
            const onSelectCustom4Track = () => {
                if (state.trackId !== 'custom4') switchTrack('custom4', { autoPlay: state.playing });
            };
            const onSelectCustom5Track = () => {
                if (state.trackId !== 'custom5') switchTrack('custom5', { autoPlay: state.playing });
            };
            const onSelectCustom6Track = () => {
                if (state.trackId !== 'custom6') switchTrack('custom6', { autoPlay: state.playing });
            };
            if (btnTrackSwitch) btnTrackSwitch.addEventListener('click', onToggleTrackClick);
            if (btnDrawerTrackCarousel) btnDrawerTrackCarousel.addEventListener('click', onSelectCarouselTrack);
            if (btnDrawerTrackHuntress) btnDrawerTrackHuntress.addEventListener('click', onSelectHuntressTrack);
            if (btnDrawerTrackCustom) btnDrawerTrackCustom.addEventListener('click', onSelectCustomTrack);
            if (btnDrawerTrackCustom2) btnDrawerTrackCustom2.addEventListener('click', onSelectCustom2Track);
            if (btnDrawerTrackCustom3) btnDrawerTrackCustom3.addEventListener('click', onSelectCustom3Track);
            if (btnDrawerTrackCustom4) btnDrawerTrackCustom4.addEventListener('click', onSelectCustom4Track);
            if (btnDrawerTrackCustom5) btnDrawerTrackCustom5.addEventListener('click', onSelectCustom5Track);
            if (btnDrawerTrackCustom6) btnDrawerTrackCustom6.addEventListener('click', onSelectCustom6Track);

            // Transcript Slide-Over Drawer
            btnTranscript.addEventListener('click', () => setTranscriptOpen(!state.transcriptOpen));
            btnDrawerClose.addEventListener('click', () => setTranscriptOpen(false));
            drawerBackdrop.addEventListener('click', () => setTranscriptOpen(false));

            // Fine Sync Offset (±0.1s; click value to reset to 0.0s)
            function renderOffset() {
                const sign = state.syncOffset > 0.001 ? '+' : '';
                offVal.textContent = `${sign}${state.syncOffset.toFixed(1)}s`;
                state.activeGroups = [];
                state.lastCutIdx = -1;
                syncCutForTime(getLyricTime(), true);
            }
            btnOffMinus.addEventListener('click', () => {
                state.syncOffset = Math.max(-5.0, Math.round((state.syncOffset - 0.1) * 10) / 10);
                renderOffset();
                savePrefs();
            });
            btnOffPlus.addEventListener('click', () => {
                state.syncOffset = Math.min(5.0, Math.round((state.syncOffset + 0.1) * 10) / 10);
                renderOffset();
                savePrefs();
            });
            offVal.addEventListener('click', () => {
                state.syncOffset = CONFIG.baseOffset;
                renderOffset();
                savePrefs();
            });

            // Keyboard Shortcuts
            window.addEventListener('keydown', e => {
                if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
                if (state.gateOpen) return;
                if (e.code === 'Space') {
                    e.preventDefault();
                    togglePlay();
                } else if (e.code === 'ArrowRight') {
                    e.preventDefault();
                    seekTo(getAudioTime() + 5);
                } else if (e.code === 'ArrowLeft') {
                    e.preventDefault();
                    seekTo(getAudioTime() - 5);
                } else if (e.code === 'ArrowUp') {
                    e.preventDefault();
                    cycleFilter(1);
                } else if (e.code === 'ArrowDown') {
                    e.preventDefault();
                    cycleFilter(-1);
                } else if (e.code === 'KeyR') {
                    e.preventDefault();
                    rerollSeed();
                } else if (e.code === 'KeyT') {
                    if (e.repeat) return;
                    e.preventDefault();
                    toggleTextOverlay();
                } else if (e.code === 'KeyH') {
                    if (e.repeat) return;
                    e.preventDefault();
                    toggleCinemaMode();
                } else if (e.code === 'KeyM') {
                    e.preventDefault();
                    toggleMute();
                } else if (e.code === 'KeyC') {
                    e.preventDefault();
                    toggleStage3d();
                } else if (e.code === 'KeyV') {
                    e.preventDefault();
                    cycleCameraMode();
                } else if (e.code === 'KeyN') {
                    if (e.repeat) return;
                    e.preventDefault();
                    const nextId = resolveNextPlaylistTrack(state.trackId, true);
                    if (nextId) switchTrack(nextId, { autoPlay: state.playing });
                } else if (e.code === 'KeyP') {
                    if (e.repeat) return;
                    e.preventDefault();
                    void captureCinemaSnapshot('16:9', !state.textHidden);
                } else if (e.code === 'Escape' && state.transcriptOpen) {
                    setTranscriptOpen(false);
                }
            }, { signal });

            function shouldUseHeadlessStoryIn3D(trackId) {
                return (
                    trackId === 'carousel' ||
                    trackId === 'huntress' ||
                    trackId === 'custom' ||
                    trackId === 'custom3' ||
                    trackId === 'custom6'
                );
            }

            function syncStoryDioramaRenderMode(stageMode) {
                const wantsCustom4ShaderBg = state.trackId === 'custom4' && stageMode === 'story';
                if (wantsCustom4ShaderBg) {
                    const ruinStage = ensureIntroRuinBgMounted();
                    if (ruinStage) ruinStage.setRenderMode('visible');
                } else {
                    // Release secondary WebGL1 context completely whenever leaving custom4 2.5D story mode
                    // so Three.js neo3d owns the GPU with zero competing preserveDrawingBuffer WebGL contexts!
                    disposeIntroRuinBg();
                }
                const wantsForLoopShaderStage =
                    state.trackId === 'custom5' && (stageMode === 'story' || stageMode === 'neo3d');
                if (wantsForLoopShaderStage) {
                    const flStage = ensureForLoopBgMounted();
                    if (flStage) flStage.setRenderMode(stageMode === 'story' ? 'visible' : 'headless');
                } else {
                    disposeForLoopBg();
                }
                if (!storyDiorama) return;
                const mode = (state.trackId === 'custom4' || state.trackId === 'custom5')
                    ? 'off'
                    : stageMode === 'story'
                        ? 'visible'
                        : stageMode === 'neo3d' && shouldUseHeadlessStoryIn3D(state.trackId)
                            ? 'headless'
                            : 'off';
                if (typeof storyDiorama.setRenderMode === 'function') {
                    storyDiorama.setRenderMode(mode);
                } else {
                    storyDiorama.setEnabled(mode === 'visible');
                }
            }

            function applyStageMode(nextMode, silent = false) {
                cinemaState.stageMode = nextMode;
                cinemaState.stage3dEnabled = nextMode === 'neo3d';
                stage.setAttribute('data-stage-mode', nextMode);
                document.body.dataset.stageMode = nextMode;

                // Reset 3D lyric repaint cache & allow instant mid-cue recovery when switching stages
                lyric3dLastPaintMs = -1;
                lyric3dLastCount = -1;
                lyric3dLastCutIdx = -999;
                lyric3dWasDirty = false;
                lyric3dVersion++;
                headlessStoryLastMs = -1;
                headlessStoryAccumDt = 0;
                storyFrameVersion++;
                state.lastRespawnedCutIdx = -1;

                syncStoryDioramaRenderMode(nextMode);
                if (nextMode === 'neo3d') {
                    if (state.trackId === 'custom2' && storyLocEl) {
                        cinemaState.lastStoryLocText = 'EP.CUSTOM 2 · ORBITAL EXPLOSION & SPACESHIP';
                        storyLocEl.textContent = 'EP.CUSTOM 2 · ORBITAL EXPLOSION & SPACESHIP';
                    }
                    if (carousel3dRoot) carousel3dRoot.style.display = '';
                    if (carousel3d) {
                        carousel3d.setEnabled(true);
                        syncCutForTime(getLyricTime(), false);
                    } else {
                        if (!silent) {
                            showCinemaToast('Loading NEODITRONIX 3D Observatory...');
                        }
                        ensureNeo3dMounted().then((obs) => {
                            if (!obs || disposed) return;
                            const stillActive = cinemaState.stageMode === 'neo3d';
                            obs.setEnabled(stillActive);
                            if (carousel3dRoot) carousel3dRoot.style.display = stillActive ? '' : 'none';
                            if (stillActive) {
                                lyric3dLastPaintMs = -1;
                                state.lastRespawnedCutIdx = -1;
                                syncCutForTime(getLyricTime(), false);
                            }
                            if (stillActive && !silent) {
                                showCinemaToast('NEODITRONIX Observatory 3D · ON');
                            }
                        });
                    }
                } else {
                    if (carousel3d) carousel3d.setEnabled(false);
                    if (carousel3dRoot) carousel3dRoot.style.display = 'none';
                }
                syncCutForTime(getLyricTime(), false);

                if (btnStage3d) {
                    btnStage3d.textContent =
                        nextMode === 'story'
                            ? 'stage: 2.5D demo'
                            : nextMode === 'neo3d'
                                ? 'stage: neo 3d'
                                : 'stage: 2d';
                    btnStage3d.classList.toggle('active', nextMode !== 'minimal');
                    btnStage3d.setAttribute('aria-pressed', String(nextMode !== 'minimal'));
                }
                if (btnCamMode) {
                    btnCamMode.style.display = nextMode === 'neo3d' ? '' : 'none';
                }
                cinemaState.lastSnapshotAtMs = 0;
                if (!silent && (nextMode !== 'neo3d' || carousel3d)) {
                    showCinemaToast(
                        nextMode === 'story'
                            ? 'NEODITRONIX 2.5D Story · ON'
                            : nextMode === 'neo3d'
                                ? 'NEODITRONIX Observatory 3D · ON'
                                : 'Minimal 2D Backdrop · ON'
                    );
                }
            }

            function toggleStage3d() {
                cinemaState.userManualStage = true;
                const nextMode = nextStageEngineMode(cinemaState.stageMode);
                applyStageMode(nextMode, false);
            }
            if (btnStage3d) {
                btnStage3d.addEventListener('click', toggleStage3d);
            }

            function applyCameraMode(mode, silent = false) {
                const modes = getActiveCamModes();
                const idx = modes.indexOf(mode);
                const resolvedIdx = idx >= 0 ? idx : 0;
                const resolvedMode = modes[resolvedIdx];
                cinemaState.camModeIdx = resolvedIdx;
                cinemaState.cameraMode = resolvedMode;
                const isStandalone3dTrack =
                    state.trackId === 'custom2' ||
                    state.trackId === 'custom4';
                if (!isStandalone3dTrack && carousel3d && typeof carousel3d.triggerJumpBlur === 'function') {
                    carousel3d.triggerJumpBlur(0.68);
                }
                if (btnCamMode) {
                    btnCamMode.textContent = `cam: ${resolvedMode}`;
                    btnCamMode.classList.toggle('active', resolvedMode !== 'auto');
                }
                cinemaState.lastSnapshotAtMs = 0;
                if (!silent) {
                    showCinemaToast(`Camera · ${CAM_MODE_LABELS[resolvedMode]}`);
                }
            }

            function cycleCameraMode() {
                const modes = getActiveCamModes();
                const curIdx = modes.indexOf(cinemaState.cameraMode);
                const nextIdx = (curIdx + 1) % modes.length;
                applyCameraMode(modes[nextIdx], false);
            }
            if (btnCamMode) {
                btnCamMode.addEventListener('click', cycleCameraMode);
            }

            // Free-Drag 360° Interactive Orbit + Gentle Wheel Zoom on standalone 3D worlds (Ep.Custom 2 & 4)
            const isUiInteractiveTarget = (el) => {
                if (!el || typeof el.closest !== 'function') return false;
                return Boolean(
                    el.closest(
                        '.card, #bioCard3d, #bottomDock, .bottom-dock, #cinemaTopBar, .cinema-top-bar, .cinema-popover, .filter-studio-popover, #dock, .dock, .drawer, .modal, #entryGate, #scrubBar, button, a, input, select, textarea, [role="button"], [role="slider"], [role="dialog"], [role="menu"]'
                    )
                );
            };
            const canFreeOrbitNow = () =>
                (state.trackId === 'custom2' ||
                    state.trackId === 'custom4') &&
                cinemaState.stageMode === 'neo3d' &&
                !state.gateActive;

            const onOrbitPointerDown = (e) => {
                if (!canFreeOrbitNow()) return;
                if (e.button !== undefined && e.button !== 0) return;
                if (isUiInteractiveTarget(e.target)) return;
                dragPointerId = e.pointerId ?? 1;
                dragLastX = e.clientX;
                dragLastY = e.clientY;
                dragLastMs = performance.now();
                dragOrbitState.isDragging = true;
                dragOrbitState.idleSec = 0;
                stage.style.cursor = 'grabbing';
            };
            const onOrbitPointerMove = (e) => {
                if (dragPointerId === null) return;
                if (e.pointerId !== undefined && e.pointerId !== dragPointerId) return;
                if (!canFreeOrbitNow()) {
                    dragPointerId = null;
                    dragOrbitState.isDragging = false;
                    stage.style.cursor = '';
                    return;
                }
                const now = performance.now();
                const dtSec = Math.max(0.004, Math.min(0.05, (now - dragLastMs) * 0.001));
                const dx = e.clientX - dragLastX;
                const dy = e.clientY - dragLastY;
                dragLastX = e.clientX;
                dragLastY = e.clientY;
                dragLastMs = now;
                applyFreeDragDelta(
                    dragOrbitState,
                    dx,
                    dy,
                    state.vw || window.innerWidth,
                    state.vh || window.innerHeight,
                    dtSec
                );
            };
            const onOrbitPointerUp = (e) => {
                if (dragPointerId === null) return;
                if (e && e.pointerId !== undefined && e.pointerId !== dragPointerId) return;
                dragPointerId = null;
                dragOrbitState.isDragging = false;
                stage.style.cursor = '';
            };
            const onOrbitWheel = (e) => {
                if (!canFreeOrbitNow()) return;
                if (isUiInteractiveTarget(e.target)) return;
                applyFreeZoomDelta(dragOrbitState, e.deltaY);
            };
            window.addEventListener('pointerdown', onOrbitPointerDown, { passive: true });
            window.addEventListener('pointermove', onOrbitPointerMove, { passive: true });
            window.addEventListener('pointerup', onOrbitPointerUp, { passive: true });
            window.addEventListener('pointercancel', onOrbitPointerUp, { passive: true });
            window.addEventListener('wheel', onOrbitWheel, { passive: true });

            // Upgrade #3 (Ep.Custom 3 interactive piano ribbon & Hold-to-Inspect) + Upgrade #5 (Mobile Swipe & Touch Double-Tap)
            const clearInspectHold = () => {
                if (stageInteract.holdTimer) {
                    clearTimeout(stageInteract.holdTimer);
                    stageInteract.holdTimer = 0;
                }
                stageInteract.inspectHold = false;
                stageInteract.altarHold = false;
                stageInteract.activePointerId = null;
            };
            const hasBlockingModalOpen = () =>
                state.gateOpen ||
                state.transcriptOpen ||
                document.body.dataset.archiveOpen === '1' ||
                document.body.dataset.filterStudioOpen === '1';

            const onStageInteractMove = (e) => {
                const vw = Math.max(1, state.vw || window.innerWidth);
                const vh = Math.max(1, state.vh || window.innerHeight);
                stageInteract.pointerX = clamp01(e.clientX / vw);
                stageInteract.pointerY = clamp01(e.clientY / vh);
                stageInteract.pointerActive = !state.gateOpen && !isUiInteractiveTarget(e.target);

                if (stageInteract.activePointerId !== null && e.pointerId === stageInteract.activePointerId) {
                    const dist = Math.hypot(e.clientX - stageInteract.downX, e.clientY - stageInteract.downY);
                    if (dist > 18) {
                        stageInteract.movedFar = true;
                        if (stageInteract.holdTimer) {
                            clearTimeout(stageInteract.holdTimer);
                            stageInteract.holdTimer = 0;
                        }
                    }
                }
            };
            const onStageInteractLeave = () => {
                stageInteract.pointerActive = false;
            };
            const onStageInteractDown = (e) => {
                if (hasBlockingModalOpen()) return;
                if (e.button !== undefined && e.button !== 0) return;
                if (isUiInteractiveTarget(e.target)) return;
                if (stageInteract.activePointerId !== null) return;

                const vw = Math.max(1, state.vw || window.innerWidth);
                const vh = Math.max(1, state.vh || window.innerHeight);
                stageInteract.pointerX = clamp01(e.clientX / vw);
                stageInteract.pointerY = clamp01(e.clientY / vh);
                stageInteract.pointerActive = true;
                stageInteract.activePointerId = e.pointerId ?? 1;
                stageInteract.downX = e.clientX;
                stageInteract.downY = e.clientY;
                stageInteract.downMs = performance.now();
                stageInteract.pointerType = e.pointerType || 'mouse';
                stageInteract.movedFar = false;

                if (state.trackId === 'custom3') {
                    if (stageInteract.holdTimer) clearTimeout(stageInteract.holdTimer);
                    stageInteract.holdTimer = window.setTimeout(() => {
                        stageInteract.holdTimer = 0;
                        if (stageInteract.activePointerId !== null && !stageInteract.movedFar && state.trackId === 'custom3') {
                            stageInteract.inspectHold = true;
                        }
                    }, 165);
                } else if (state.trackId === 'custom4' && cinemaState.stageMode === 'neo3d') {
                    if (stageInteract.holdTimer) clearTimeout(stageInteract.holdTimer);
                    stageInteract.holdTimer = window.setTimeout(() => {
                        stageInteract.holdTimer = 0;
                        if (
                            stageInteract.activePointerId !== null &&
                            !stageInteract.movedFar &&
                            state.trackId === 'custom4' &&
                            cinemaState.stageMode === 'neo3d'
                        ) {
                            stageInteract.altarHold = true;
                            stageInteract.altarSurge = Math.max(stageInteract.altarSurge, 0.88);
                            stageInteract.altarPulseWave = 0.01;
                        }
                    }, 165);
                }
            };
            const onStageInteractUp = (e) => {
                if (stageInteract.activePointerId === null) return;
                if (e && e.pointerId !== undefined && e.pointerId !== stageInteract.activePointerId) return;

                const wasHolding = stageInteract.inspectHold || stageInteract.altarHold;
                const pType = stageInteract.pointerType;
                const dx = (e?.clientX ?? stageInteract.downX) - stageInteract.downX;
                const dy = (e?.clientY ?? stageInteract.downY) - stageInteract.downY;
                const elapsedMs = performance.now() - stageInteract.downMs;
                const movedFar = stageInteract.movedFar;
                clearInspectHold();

                if (wasHolding || hasBlockingModalOpen()) return;

                // Ep.Custom 4 3D Ruin Sanctuary: quick tap/click fires Boss Altar lightning surge & shockwave ring!
                if (
                    state.trackId === 'custom4' &&
                    cinemaState.stageMode === 'neo3d' &&
                    !movedFar &&
                    elapsedMs < 320
                ) {
                    stageInteract.altarSurge = 1.0;
                    stageInteract.altarPulseWave = 0.01;
                }

                // Mobile touch gestures: horizontal swipe switches episode; double-tap toggles Cinema Mode
                if (pType === 'touch') {
                    if (!canFreeOrbitNow()) {
                        const swipeDir = classifyStageTouchSwipe(dx, dy, elapsedMs);
                        if (swipeDir) {
                            stageInteract.lastTapMs = 0;
                            const nextTrackId = stepTrackWithinPack(state.trackId, swipeDir === 'next' ? 1 : -1);
                            switchTrack(nextTrackId, { autoPlay: state.playing, silent: false });
                            return;
                        }
                    }

                    // Touch double-tap detection on open stage
                    if (!movedFar && elapsedMs < 260) {
                        const now = performance.now();
                        const tapDist = Math.hypot(
                            (e?.clientX ?? 0) - stageInteract.lastTapX,
                            (e?.clientY ?? 0) - stageInteract.lastTapY,
                        );
                        if (now - stageInteract.lastTapMs <= 310 && tapDist <= 34) {
                            stageInteract.lastTapMs = 0;
                            lastTouchDoubleTapMs = now;
                            toggleCinemaMode();
                        } else {
                            stageInteract.lastTapMs = now;
                            stageInteract.lastTapX = e?.clientX ?? 0;
                            stageInteract.lastTapY = e?.clientY ?? 0;
                        }
                    }
                }
            };
            window.addEventListener('pointermove', onStageInteractMove, { passive: true });
            window.addEventListener('pointerdown', onStageInteractDown, { passive: true });
            window.addEventListener('pointerup', onStageInteractUp, { passive: true });
            window.addEventListener('pointercancel', clearInspectHold, { passive: true });
            window.addEventListener('blur', clearInspectHold);
            document.addEventListener('pointerleave', onStageInteractLeave);

            // Hover-to-Rack-Focus on Bio Card + Auto-Hide HUD activity listeners
            const markPointerActive = () => {
                cinemaState.lastPointerActivityMs = performance.now();
                if (cinemaState.autoHidden) {
                    cinemaState.autoHidden = false;
                    document.body.classList.remove('hud-auto-hidden');
                }
            };
            const onCardEnter = () => { cinemaState.hoveringCard = true; markPointerActive(); };
            const onCardLeave = () => { cinemaState.hoveringCard = false; };
            const onDockEnter = () => { cinemaState.hoveringDock = true; markPointerActive(); };
            const onDockLeave = () => { cinemaState.hoveringDock = false; };

            const cinemaTopBar = document.getElementById('cinemaTopBar');
            bioCard3d.addEventListener('pointerenter', onCardEnter);
            bioCard3d.addEventListener('pointerleave', onCardLeave);
            bottomDock.addEventListener('pointerenter', onDockEnter);
            bottomDock.addEventListener('pointerleave', onDockLeave);
            if (cinemaTopBar) {
                cinemaTopBar.addEventListener('pointerenter', onDockEnter);
                cinemaTopBar.addEventListener('pointerleave', onDockLeave);
            }
            window.addEventListener('pointermove', markPointerActive, { passive: true });
            window.addEventListener('pointerdown', markPointerActive, { passive: true });
            window.addEventListener('keydown', markPointerActive, { passive: true });

            // Initial UI paint
            timeDur.textContent = formatMMSS(state.duration);
            if (btnFilter && btnFilter.dataset.reactManaged !== '1') {
                btnFilter.textContent = `fx: ${FILTER_MODES[state.filterIdx]}`;
            }
            applyStageMode(cinemaState.stageMode, true);
            applyVolumeUI();
            renderOffset();
            updateBioAndFilters(0, 0, performance.now());

            // Support ?track=huntress|custom|custom2|custom3|custom4|custom5|custom6, ?stage=neo3d|story|minimal, ?cam=auto|wide|low|orbit|close|cockpit, ?t=<sec>, & ?autostart=1
            const urlParams = new URLSearchParams(window.location.search);
            const requestedStage = urlParams.get('stage');
            const hasExplicitStage =
                requestedStage === 'neo3d' || requestedStage === 'story' || requestedStage === 'minimal';
            if (hasExplicitStage) {
                cinemaState.userManualStage = true;
                applyStageMode(requestedStage, true);
            }
            const requestedTrack = urlParams.get('track');
            if (
                requestedTrack === 'huntress' ||
                requestedTrack === 'custom' ||
                requestedTrack === 'custom2' ||
                requestedTrack === 'custom3' ||
                requestedTrack === 'custom4' ||
                requestedTrack === 'custom5' ||
                requestedTrack === 'custom6'
            ) {
                switchTrack(requestedTrack, {
                    autoPlay: false,
                    silent: true,
                    preserveStage: hasExplicitStage,
                });
            } else {
                tryAudioCandidate(0);
            }
            const requestedCam = urlParams.get('cam');
            if (requestedCam && getActiveCamModes().includes(requestedCam)) {
                applyCameraMode(requestedCam, true);
            }
            const requestedTimeSec = parseFloat(urlParams.get('t') || '');
            if (urlParams.get('autostart') === '1') {
                state.gateClickable = true;
                unlockFromEntryGate(true);
            }
            if (Number.isFinite(requestedTimeSec) && requestedTimeSec > 0) {
                seekTo(requestedTimeSec);
            }

            const cleanup = () => {
                disposed = true;
                engineAbort.abort();
                cancelAudioRamp();
                stopMusicBox();
                vinyl.dispose();
                cancelAvatarLoader();
                cancelBannerLoader();
                if (masterRafId) {
                    cancelAnimationFrame(masterRafId);
                    masterRafId = 0;
                }
                if (gateGraceTimer) {
                    clearTimeout(gateGraceTimer);
                    gateGraceTimer = 0;
                }
                if (state.toastTimer) {
                    clearTimeout(state.toastTimer);
                    state.toastTimer = null;
                }
                if (state.refusalTimer) {
                    clearTimeout(state.refusalTimer);
                    state.refusalTimer = null;
                }
                if (state.actFlashTimer) {
                    clearTimeout(state.actFlashTimer);
                    state.actFlashTimer = null;
                }
                if (cinemaState.vnAnimTimer) {
                    clearTimeout(cinemaState.vnAnimTimer);
                    cinemaState.vnAnimTimer = 0;
                }
                if (storyDiorama) {
                    storyDiorama.dispose();
                    storyDiorama = null;
                }
                disposeIntroRuinBg();
                disposeForLoopBg();
                if (carousel3d) {
                    carousel3d.dispose();
                    carousel3d = null;
                }
                delete document.body.dataset.stageMode;
                disposeBioShatter();
                custom2Sfx.dispose();
                custom3Sfx.dispose();
                spatialAudio.dispose();
                if (btnTrackSwitch) btnTrackSwitch.removeEventListener('click', onToggleTrackClick);
                if (btnDrawerTrackCarousel) btnDrawerTrackCarousel.removeEventListener('click', onSelectCarouselTrack);
                if (btnDrawerTrackHuntress) btnDrawerTrackHuntress.removeEventListener('click', onSelectHuntressTrack);
                if (btnDrawerTrackCustom) btnDrawerTrackCustom.removeEventListener('click', onSelectCustomTrack);
                if (btnDrawerTrackCustom2) btnDrawerTrackCustom2.removeEventListener('click', onSelectCustom2Track);
                if (btnDrawerTrackCustom3) btnDrawerTrackCustom3.removeEventListener('click', onSelectCustom3Track);
                if (btnDrawerTrackCustom4) btnDrawerTrackCustom4.removeEventListener('click', onSelectCustom4Track);
                if (btnDrawerTrackCustom5) btnDrawerTrackCustom5.removeEventListener('click', onSelectCustom5Track);
                if (btnDrawerTrackCustom6) btnDrawerTrackCustom6.removeEventListener('click', onSelectCustom6Track);
                if (btnStage3d) btnStage3d.removeEventListener('click', toggleStage3d);
                if (btnCamMode) btnCamMode.removeEventListener('click', cycleCameraMode);
                document.body.classList.remove('text-hidden');
                bioCard3d.removeEventListener('pointerenter', onCardEnter);
                bioCard3d.removeEventListener('pointerleave', onCardLeave);
                bottomDock.removeEventListener('pointerenter', onDockEnter);
                bottomDock.removeEventListener('pointerleave', onDockLeave);
                if (cinemaTopBar) {
                    cinemaTopBar.removeEventListener('pointerenter', onDockEnter);
                    cinemaTopBar.removeEventListener('pointerleave', onDockLeave);
                }
                window.removeEventListener('pointermove', markPointerActive);
                window.removeEventListener('pointerdown', markPointerActive);
                window.removeEventListener('keydown', markPointerActive);
                window.removeEventListener('pointerdown', onOrbitPointerDown);
                window.removeEventListener('pointermove', onOrbitPointerMove);
                window.removeEventListener('pointerup', onOrbitPointerUp);
                window.removeEventListener('pointercancel', onOrbitPointerUp);
                window.removeEventListener('wheel', onOrbitWheel);
                clearInspectHold();
                window.removeEventListener('pointermove', onStageInteractMove);
                window.removeEventListener('pointerdown', onStageInteractDown);
                window.removeEventListener('pointerup', onStageInteractUp);
                window.removeEventListener('pointercancel', clearInspectHold);
                window.removeEventListener('blur', clearInspectHold);
                document.removeEventListener('pointerleave', onStageInteractLeave);
                stage.style.cursor = '';
                videoStaggerTimers.forEach((id) => window.clearTimeout(id));
                videoStaggerTimers = [];
                try {
                    audio.pause();
                    audio.removeAttribute('src');
                    audio.load();
                } catch (_) {}
                if (reducedMotionMql) {
                    if (typeof reducedMotionMql.removeEventListener === 'function') {
                        reducedMotionMql.removeEventListener('change', onReducedMotionChange);
                    } else if (typeof reducedMotionMql.removeListener === 'function') {
                        reducedMotionMql.removeListener(onReducedMotionChange);
                    }
                }
                try {
                    if (state.audioCtx && state.audioCtx.state !== 'closed') {
                        state.audioCtx.close().catch(() => {});
                    }
                    state.audioCtx = null;
                } catch (_) {}
            };
            const setQualityProfile = (nextProfile) => {
                if (!nextProfile || disposed) return;
                cinemaState.qualityProfile = nextProfile;
                state.dpr = Math.min(window.devicePixelRatio || 1, nextProfile.maxDpr || 1.75);
                resizeCanvases();
                if (storyDiorama && typeof storyDiorama.setQualityOptions === 'function') {
                    storyDiorama.setQualityOptions({
                        maxDpr: nextProfile.maxDpr,
                        particleScale: nextProfile.particleScale,
                        enableAtmosphere: nextProfile.enableAtmosphere,
                        enableHeavyPostFx: nextProfile.enableHeavyPostFx !== false,
                    });
                }
                if (introRuinBg && typeof introRuinBg.setQualityOptions === 'function') {
                    introRuinBg.setQualityOptions({
                        maxDpr: nextProfile.maxDpr,
                        particleScale: nextProfile.particleScale,
                    });
                }
                if (forLoopBg && typeof forLoopBg.setQualityOptions === 'function') {
                    forLoopBg.setQualityOptions({
                        maxDpr: nextProfile.maxDpr,
                    });
                }
                if (carousel3d && typeof carousel3d.setQualityOptions === 'function') {
                    carousel3d.setQualityOptions({
                        max3dDpr: nextProfile.max3dDpr ?? 1.5,
                        enablePostFx3d: nextProfile.enablePostFx3d !== false,
                        particleScale: nextProfile.particleScale ?? 1,
                        corridorFrameCount: nextProfile.corridorFrameCount ?? 12,
                    });
                }
            };

            function renderSubtitleTokens(nextSubText) {
                if (!cinemaSubText || !cinemaSubtitle) return;
                // Safely render tokenized subtitle with animated special words ("tôi", etc.) — zero innerHTML
                cinemaSubText.textContent = '';
                const tokens = tokenizeSpecialSubtitleText(nextSubText);
                let specialIdx = 0;
                for (let ti = 0; ti < tokens.length; ti++) {
                    const tok = tokens[ti];
                    if (tok.special !== 'none') {
                        const span = document.createElement('span');
                        span.className = 'sub-word-special';
                        span.dataset.kind = tok.special;
                        span.style.setProperty('--word-delay', `${Math.min(0.45, specialIdx * 0.09).toFixed(2)}s`);
                        span.textContent = tok.text;
                        cinemaSubText.appendChild(span);
                        specialIdx++;
                    } else {
                        cinemaSubText.appendChild(document.createTextNode(tok.text));
                    }
                }
                cinemaSubtitle.classList.remove('is-entering');
                void cinemaSubtitle.offsetWidth;
                cinemaSubtitle.classList.add('is-entering');
            }

            const setSubtitleLang = (nextLang) => {
                if (disposed) return;
                const resolvedLang = nextLang === 'en' ? 'en' : 'vi';
                cinemaState.subtitleLang = resolvedLang;
                cinemaState.lastSubLang = '';

                // Immediately re-render current active subtitle so VI <-> EN toggles in 0ms
                if (cinemaSubtitle && cinemaSubText && cinemaState.subVisible) {
                    const isFinale = state.trackId === 'huntress';
                    const isCustom = state.trackId === 'custom';
                    const isCustom2 = state.trackId === 'custom2';
                    const isCustom6 = state.trackId === 'custom6';
                    const lyricTime = (state.displayTime || 0) - state.syncOffset;
                    const isCoda = (state.trackId === 'carousel' && stageTheme === 'neo' && lyricTime >= 212.15 && lyricTime <= 219.2)
                        || (isFinale && lyricTime >= 258.0 && lyricTime <= 288.6)
                        || (isCustom && lyricTime >= 285.0 && lyricTime <= 305.5)
                        || (isCustom2 && lyricTime >= 163.0 && lyricTime <= 192.5)
                        || (isCustom6 && lyricTime >= 455.0 && lyricTime <= 502.4);
                    const activeCut = state.lastCutIdx >= 0 ? activeCuts[state.lastCutIdx] : null;
                    const nextSubText = isCoda
                        ? getCodaSubtitleText(state.trackId, resolvedLang)
                        : (activeCut && activeCut.en
                            ? getSubtitleTranslation(state.trackId, activeCut.idx, activeCut.en, resolvedLang)
                            : '');
                    if (nextSubText) {
                        cinemaState.lastSubText = nextSubText;
                        cinemaState.lastSubLang = resolvedLang;
                        renderSubtitleTokens(nextSubText);
                    }
                }
            };

            const setFilterMode = (nextMode) => {
                if (disposed || typeof nextMode !== 'string') return;
                applyFilterMode(nextMode, false);
            };

            const setOpticalSettings = (nextSettings) => {
                if (disposed || !nextSettings || typeof nextSettings !== 'object') return;
                cinemaState.opticalSettings = {
                    intensity: typeof nextSettings.intensity === 'number'
                        ? clamp(nextSettings.intensity, 0, 1.25)
                        : 1,
                    enableGlow: nextSettings.enableGlow !== false,
                    enableAnalog: nextSettings.enableAnalog !== false,
                    halation: typeof nextSettings.halation === 'number'
                        ? clamp(nextSettings.halation, 0, 1.2)
                        : 0.55,
                    grain: typeof nextSettings.grain === 'number'
                        ? clamp(nextSettings.grain, 0, 1)
                        : 0.35,
                    warmth: typeof nextSettings.warmth === 'number'
                        ? clamp(nextSettings.warmth, -1, 1)
                        : 0,
                    fade: typeof nextSettings.fade === 'number'
                        ? clamp(nextSettings.fade, 0, 0.6)
                        : 0.12,
                    letterbox: nextSettings.letterbox === 'scope' || nextSettings.letterbox === 'off'
                        ? nextSettings.letterbox
                        : 'auto',
                    cardFilter: isBioCardFilterMode(nextSettings.cardFilter)
                        ? nextSettings.cardFilter
                        : (cinemaState.opticalSettings.cardFilter || 'sync'),
                    bypass: Boolean(nextSettings.bypass),
                };
                updateBioAndFilters(state.displayTime, getLyricTime(), performance.now());
            };

            const setAudioSettings = (nextSettings) => {
                if (disposed || !nextSettings || typeof nextSettings !== 'object') return;
                spatialAudio.setSettings(nextSettings);
                const resolved = spatialAudio.getSettings();
                foley.setSfxEnabled(resolved.sfxEnabled);
                applyAudioPlaybackSpeed();
            };

            const testSpatialAudio = () => {
                if (disposed) return;
                try {
                    const AudioCtx = window.AudioContext || window.webkitAudioContext;
                    if (!state.audioCtx && AudioCtx) {
                        state.audioCtx = new AudioCtx();
                    }
                    if (state.audioCtx && state.audioCtx.state === 'suspended') {
                        state.audioCtx.resume().catch(() => {});
                    }
                    const vol = Math.max(0.45, state.volume || 0.85);
                    spatialAudio.playSpatialTestSweep(vol, state.muted);
                    if (state.trackId === 'custom2' && state.audioCtx && spatialAudio.getSettings().sfxEnabled && !state.muted) {
                        const dest = spatialAudio.getSfxDestination(state.audioCtx);
                        custom2Sfx.triggerCuePreview(state.audioCtx, dest, 'broadside-whoosh', vol * 0.9);
                    } else if (state.trackId === 'custom3' && state.audioCtx && spatialAudio.getSettings().sfxEnabled && !state.muted) {
                        const dest = spatialAudio.getSfxDestination(state.audioCtx);
                        custom3Sfx.triggerPreview(state.audioCtx, dest, 'vinyl-brake', vol * 0.9);
                    }
                } catch (_) {}
            };

            const seekToTime = (sec) => {
                if (disposed || typeof sec !== 'number' || !Number.isFinite(sec)) return;
                seekTo(sec);
                cinemaState.lastSnapshotAtMs = 0;
            };

            const switchTrackById = (trackId, opts = {}) => {
                if (disposed) return;
                if (TRACK_CATALOG[trackId]) {
                    const autoPlay = typeof opts?.autoPlay === 'boolean' ? opts.autoPlay : state.playing;
                    if (autoPlay && state.gateOpen) {
                        dismissEntryGate();
                    }
                    switchTrack(trackId, { autoPlay, silent: Boolean(opts?.silent) });
                    cinemaState.lastSnapshotAtMs = 0;
                }
            };

            const setStageMode = (mode) => {
                if (disposed) return;
                if (mode === 'story' || mode === 'neo3d' || mode === 'minimal') {
                    cinemaState.userManualStage = true;
                    applyStageMode(mode, false);
                }
            };

            const setCameraMode = (mode) => {
                if (disposed) return;
                if (typeof mode === 'string' && getActiveCamModes().includes(mode)) {
                    applyCameraMode(mode, false);
                }
            };

            const setAutoPlaylist = (enabled) => {
                autoPlaylistEnabled = Boolean(enabled);
            };

            const nextReel = () => {
                if (disposed) return;
                const nextId = resolveNextPlaylistTrack(state.trackId, true);
                if (nextId) {
                    switchTrack(nextId, { autoPlay: state.playing || !state.gateOpen });
                    cinemaState.lastSnapshotAtMs = 0;
                }
            };

            function buildSnapshotMetadata() {
                const lyricTime = Math.max(0, getLyricTime());
                const epMeta = getEpisodeMeta(state.trackId);
                const resolvedBeat = resolveStoryDioramaBeat(state.trackId, lyricTime);
                const loc =
                    cinemaState.stageMode === 'story' &&
                    storyDiorama &&
                    typeof storyDiorama.getCurrentLocation === 'function'
                        ? storyDiorama.getCurrentLocation()
                        : resolvedBeat
                            ? {
                                locationLabel: resolvedBeat.beat.locationLabel,
                                chapterTag: resolvedBeat.beat.chapterTag,
                            }
                            : {
                                locationLabel: epMeta.subtitle,
                                chapterTag: epMeta.code,
                            };
                return {
                    trackId: state.trackId,
                    episodeCode: epMeta.code,
                    episodeTitle: epMeta.title,
                    chapterTag: loc.chapterTag,
                    locationLabel: loc.locationLabel,
                    timeSec: lyricTime,
                    filterLabel: FILTER_MODES[state.filterIdx] || 'auto',
                };
            }

            function resolvePrimaryStageCanvas() {
                if (cinemaState.stageMode === 'neo3d' && carousel3d && typeof carousel3d.captureFrameCanvas === 'function') {
                    const glCanvas = carousel3d.captureFrameCanvas();
                    if (glCanvas && glCanvas.width > 0 && glCanvas.height > 0) {
                        return glCanvas;
                    }
                }
                if (state.trackId === 'custom4' && cinemaState.stageMode === 'story' && introRuinBg && typeof introRuinBg.captureCanvas === 'function') {
                    const ruinCanvas = introRuinBg.captureCanvas();
                    if (ruinCanvas && ruinCanvas.width > 0 && ruinCanvas.height > 0) {
                        return ruinCanvas;
                    }
                }
                if (state.trackId === 'custom5' && cinemaState.stageMode === 'story' && forLoopBg && typeof forLoopBg.captureCanvas === 'function') {
                    const flCanvas = forLoopBg.captureCanvas();
                    if (flCanvas && flCanvas.width > 0 && flCanvas.height > 0) {
                        return flCanvas;
                    }
                }
                if (storyDiorama && typeof storyDiorama.getCanvas === 'function') {
                    const storyCanvas = storyDiorama.getCanvas();
                    if (storyCanvas && storyCanvas.width > 0 && storyCanvas.height > 0) {
                        return storyCanvas;
                    }
                }
                return bgCanvas;
            }

            const getSnapshotPreviewDataUrl = (format = '16:9', includeLyrics = true) => {
                if (disposed) return null;
                try {
                    const stageCanvas = resolvePrimaryStageCanvas();
                    if (!stageCanvas) return null;
                    const wantLyrics = Boolean(includeLyrics) && !state.textHidden && cinemaState.stageMode !== 'neo3d';
                    const outCanvas = composeCinemaSnapshotCanvas({
                        stageCanvas,
                        lyricCanvas: wantLyrics ? canvas : null,
                        lyricBackCanvas: wantLyrics ? backCanvas : null,
                        includeLyrics: wantLyrics,
                        format,
                        meta: buildSnapshotMetadata(),
                        scale: 0.28,
                    });
                    return outCanvas.toDataURL('image/jpeg', 0.84);
                } catch {
                    return null;
                }
            };

            const captureCinemaSnapshot = async (format = '16:9', includeLyrics = true) => {
                if (disposed) return false;
                try {
                    const stageCanvas = resolvePrimaryStageCanvas();
                    if (!stageCanvas) return false;
                    const meta = buildSnapshotMetadata();
                    const wantLyrics = Boolean(includeLyrics) && !state.textHidden && cinemaState.stageMode !== 'neo3d';
                    const outCanvas = composeCinemaSnapshotCanvas({
                        stageCanvas,
                        lyricCanvas: wantLyrics ? canvas : null,
                        lyricBackCanvas: wantLyrics ? backCanvas : null,
                        includeLyrics: wantLyrics,
                        format,
                        meta,
                        scale: 1,
                    });
                    const filename = buildSnapshotFilename(state.trackId, meta.timeSec, format);
                    if (typeof foley.playCameraShutter === 'function') {
                        foley.playCameraShutter(state.volume, state.muted);
                    }
                    const ok = await triggerCanvasPngDownload(outCanvas, filename);
                    if (ok && !state.gateOpen) {
                        const fmtLabel = format === 'polaroid' ? 'Polaroid Print' : `${format} Poster`;
                        showCinemaToast(`Snapshot saved · ${fmtLabel}`);
                    }
                    return ok;
                } catch {
                    return false;
                }
            };

            activeMountCleanup = () => {
                if (reelSwitchTimer) {
                    window.clearTimeout(reelSwitchTimer);
                    reelSwitchTimer = 0;
                }
                cleanup();
            };
            const setPlaying = (wantPlay) => {
                if (disposed) return;
                if (wantPlay && !state.playing) {
                    playWithWindUp();
                } else if (!wantPlay && state.playing) {
                    pauseWithWindDown();
                }
            };

            return {
                dispose: activeMountCleanup,
                setQualityProfile,
                setSubtitleLang,
                setFilterMode,
                setOpticalSettings,
                setAudioSettings,
                setAutoPlaylist,
                nextReel,
                captureCinemaSnapshot,
                getSnapshotPreviewDataUrl,
                testSpatialAudio,
                seekToTime,
                setPlaying,
                switchTrackById,
                setStageMode,
                setCameraMode,
            };
}
