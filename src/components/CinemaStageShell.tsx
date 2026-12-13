import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  QUALITY_PRESET_OPTIONS,
  buildQualityProfile,
  detectBrowserQualityEnvironment,
  getPlaylistOrderForPack,
  loadAutoPlaylistEnabled,
  loadOpticalSettings,
  loadPinnedChibiId,
  loadQualityPreference,
  loadSubtitleLang,
  saveAutoPlaylistEnabled,
  saveOpticalSettings,
  savePinnedChibiId,
  saveQualityPreference,
  saveSubtitleLang,
  type QualityEnvironment,
  type QualityPreference,
  type SubtitleLang,
} from '../cinema/keepsakeAndQuality';
import {
  getTimelineSceneTicks,
  resolveTimelineHoverPreview,
  type TimelineHoverPreview,
} from '../cinema/timelineScrubber';
import type { SnapshotFormat } from '../cinema/cinemaSnapshot';
import {
  mountCinemaEngine,
  type CinemaEngineHandle,
  type CinemaPlaybackSnapshot,
} from '../cinema/mountEngine';
import { NEO_ARCHIVE_STICKERS } from '../cinema/neoStory';
import {
  getStoryBeatsForTrack,
  type StoryFilterMode,
  type StoryOpticalSettings,
} from '../cinema/storyDiorama';
import { MiniPixelCompanion } from './MiniPixelCompanion';
import { NeoArchiveDrawer } from './NeoArchiveDrawer';
import { OpticalFilterPopover } from './OpticalFilterPopover';
import { SpatialAudioPopover } from './SpatialAudioPopover';
import { AudioSpeedPopover } from './AudioSpeedPopover';
import { EpisodeStoryTreePopover } from './EpisodeStoryTreePopover';
import { CinemaSnapshotPopover } from './CinemaSnapshotPopover';
import { ReviewsDrawer } from './ReviewsDrawer';
import { PWAInstallButton } from './PWAInstallButton';
import { OfflineIndicator } from './OfflineIndicator';
import {
  bindBrowserMediaSessionActions,
  resolveAdjacentEpisodeId,
  syncBrowserMediaSession,
} from '../cinema/mediaSessionBridge';
import {
  evaluateDoubleTapEdgeSeek,
  evaluateSheetDismissDrag,
  evaluateStageHorizontalSwipe,
} from '../cinema/mobileGestures';
import {
  formatPlaybackSpeed,
  loadSpatialAudioSettings,
  saveSpatialAudioSettings,
  type SpatialAudioSettings,
} from '../cinema/spatialAudioEngine';
import {
  EPISODE_PACKS,
  formatAudioTriggerLabel,
  formatCameraTriggerLabel,
  formatFilterTriggerLabel,
  getCameraModesForTrack,
  getEpisodeMeta,
  getTrackPackId,
  STAGE_MODE_OPTIONS,
  toggleHudPopover,
  type EpisodePackId,
  type HudPopoverId,
  type StageEngineMode,
} from '../cinema/hudLayoutModel';

function formatSceneClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

const INITIAL_SNAPSHOT: CinemaPlaybackSnapshot = {
  playing: false,
  act: 1,
  trackId: 'carousel',
  lyricTime: 0,
  durationSec: 219,
  deadProgress: 0,
  transcriptOpen: false,
  gateOpen: true,
  beatId: 'ch0-bedroom',
  locationLabel: 'Shiro’s Bedroom',
  chapterTag: 'Ch.0 · Drifting Vessel',
  bass: 0,
  filterMode: 'auto',
  effectiveFilter: 'cinema',
  stageMode: 'story',
  cameraMode: 'auto',
};

const VALID_CHIBI_IDS = NEO_ARCHIVE_STICKERS.map((s) => s.id);

export function CinemaStageShell() {
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [reviewsOpen, setReviewsOpen] = useState(false);
  const [reviewsCount, setReviewsCount] = useState<number | null>(null);
  const [activePopover, setActivePopover] = useState<HudPopoverId>('none');
  const [mobileBioExpanded, setMobileBioExpanded] = useState(false);
  const [stageSwipePreview, setStageSwipePreview] = useState<{
    direction: 'prev' | 'next';
    code: string;
    title: string;
    progress: number;
    ready: boolean;
  } | null>(null);
  const [edgeSeekFlash, setEdgeSeekFlash] = useState<{
    side: 'left' | 'right';
    label: string;
  } | null>(null);
  const edgeSeekTimerRef = useRef<number | null>(null);
  const cameraMenuRef = useRef<HTMLDivElement | null>(null);
  const prefsPopoverRef = useRef<HTMLDivElement | null>(null);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [hasOpenedBackFace, setHasOpenedBackFace] = useState(false);
  const [copiedHandle, setCopiedHandle] = useState(false);
  const [copiedMoment, setCopiedMoment] = useState(false);
  const [pinnedChibiId, setPinnedChibiId] = useState<string | null>(() =>
    loadPinnedChibiId(VALID_CHIBI_IDS),
  );
  const [subLang, setSubLang] = useState<SubtitleLang>(() => loadSubtitleLang());
  const [opticalSettings, setOpticalSettings] = useState<StoryOpticalSettings>(() =>
    loadOpticalSettings(),
  );
  const [audioSettings, setAudioSettings] = useState<SpatialAudioSettings>(() =>
    loadSpatialAudioSettings(),
  );
  const [qualityPref, setQualityPref] = useState<QualityPreference>(() =>
    loadQualityPreference(),
  );
  const [qualityEnv, setQualityEnv] = useState<QualityEnvironment>(() =>
    detectBrowserQualityEnvironment(),
  );
  const [autoPlaylist, setAutoPlaylist] = useState<boolean>(() => loadAutoPlaylistEnabled());
  const [scrubPreview, setScrubPreview] = useState<TimelineHoverPreview | null>(null);
  const [cardHidden, setCardHidden] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('hideCard') === '1';
  });
  const [snapshot, setSnapshot] = useState<CinemaPlaybackSnapshot>(INITIAL_SNAPSHOT);
  const [drawerPack, setDrawerPack] = useState<EpisodePackId>(() =>
    getTrackPackId(INITIAL_SNAPSHOT.trackId),
  );
  const engineHandleRef = useRef<CinemaEngineHandle | null>(null);

  useEffect(() => {
    setDrawerPack(getTrackPackId(snapshot.trackId));
  }, [snapshot.trackId]);

  const qualityProfile = useMemo(
    () => buildQualityProfile(qualityPref, qualityEnv),
    [qualityPref, qualityEnv],
  );

  const pinnedChibi = useMemo(
    () => NEO_ARCHIVE_STICKERS.find((s) => s.id === pinnedChibiId) ?? null,
    [pinnedChibiId],
  );

  const activeTrackBeats = useMemo(
    () => getStoryBeatsForTrack(snapshot.trackId),
    [snapshot.trackId],
  );

  const activeEpisodeMeta = useMemo(
    () => getEpisodeMeta(snapshot.trackId),
    [snapshot.trackId],
  );

  const activeCameraOptions = useMemo(
    () => getCameraModesForTrack(snapshot.trackId),
    [snapshot.trackId],
  );

  const timelineSceneTicks = useMemo(
    () => getTimelineSceneTicks(snapshot.trackId, snapshot.durationSec),
    [snapshot.trackId, snapshot.durationSec],
  );

  const filterPopoverOpen = activePopover === 'filter';
  const audioPopoverOpen = activePopover === 'audio';
  const speedPopoverOpen = activePopover === 'speed';
  const episodesPopoverOpen = activePopover === 'episodes';
  const cameraPopoverOpen = activePopover === 'camera';
  const snapshotPopoverOpen = activePopover === 'snapshot';
  const prefsPopoverOpen = activePopover === 'prefs';

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => {
      setQualityEnv(detectBrowserQualityEnvironment());
    };
    mq.addEventListener?.('change', onChange);
    return () => {
      mq.removeEventListener?.('change', onChange);
    };
  }, []);

  useEffect(() => {
    document.body.dataset.quality = qualityProfile.effective;
    document.body.dataset.qualityPref = qualityProfile.preference;
    document.body.classList.toggle('quality-lite', qualityProfile.effective === 'lite');
    document.body.classList.toggle('quality-no-blur', !qualityProfile.enableBackdropBlur);
    engineHandleRef.current?.setQualityProfile(qualityProfile);
  }, [qualityProfile]);

  useEffect(() => {
    document.body.dataset.subLang = subLang;
    engineHandleRef.current?.setSubtitleLang(subLang);
  }, [subLang]);

  useEffect(() => {
    engineHandleRef.current?.setOpticalSettings(opticalSettings);
  }, [opticalSettings]);

  useEffect(() => {
    engineHandleRef.current?.setAudioSettings(audioSettings);
  }, [audioSettings]);

  useEffect(() => {
    engineHandleRef.current?.setAutoPlaylist(autoPlaylist);
  }, [autoPlaylist]);

  useEffect(() => {
    document.body.dataset.archiveOpen = archiveOpen ? '1' : '0';
  }, [archiveOpen]);

  useEffect(() => {
    if (cardFlipped && !hasOpenedBackFace) {
      setHasOpenedBackFace(true);
    }
  }, [cardFlipped, hasOpenedBackFace]);

  useEffect(() => {
    document.body.dataset.filterStudioOpen = activePopover !== 'none' ? '1' : '0';
    return () => {
      delete document.body.dataset.filterStudioOpen;
    };
  }, [activePopover]);

  useEffect(() => {
    if (activePopover !== 'camera' && activePopover !== 'prefs') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setActivePopover('none');
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (activePopover === 'camera') {
        if (cameraMenuRef.current?.contains(target)) return;
        if (target.closest('#btnCameraMenu')) return;
        setActivePopover('none');
      } else if (activePopover === 'prefs') {
        if (prefsPopoverRef.current?.contains(target)) return;
        if (target.closest('#btnStudioPrefs')) return;
        setActivePopover('none');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, [activePopover]);

  useEffect(() => {
    document.body.dataset.cardHidden = cardHidden ? '1' : '0';
    document.body.classList.toggle('card-hidden', cardHidden);
    return () => {
      document.body.classList.remove('card-hidden');
      delete document.body.dataset.cardHidden;
    };
  }, [cardHidden]);

  useEffect(() => {
    document.body.dataset.edition = 'neo-full';
    const handle = mountCinemaEngine({
      initialQualityProfile: qualityProfile,
      initialSubtitleLang: subLang,
      initialOpticalSettings: opticalSettings,
      initialAudioSettings: audioSettings,
      initialAutoPlaylist: autoPlaylist,
      onPlaybackSnapshot: (next) => {
        setSnapshot((prev) => {
          if (
            prev.playing === next.playing &&
            prev.act === next.act &&
            prev.trackId === next.trackId &&
            prev.durationSec === next.durationSec &&
            prev.transcriptOpen === next.transcriptOpen &&
            prev.gateOpen === next.gateOpen &&
            prev.beatId === next.beatId &&
            prev.locationLabel === next.locationLabel &&
            prev.filterMode === next.filterMode &&
            prev.effectiveFilter === next.effectiveFilter &&
            prev.stageMode === next.stageMode &&
            prev.cameraMode === next.cameraMode &&
            Math.floor(prev.lyricTime) === Math.floor(next.lyricTime) &&
            Math.abs((prev.bass ?? 0) - (next.bass ?? 0)) < 0.08
          ) {
            return prev;
          }
          return next;
        });
      },
    });
    engineHandleRef.current = handle;
    return () => {
      engineHandleRef.current = null;
      handle.dispose();
    };
    // Mount engine once on boot; reactive updates flow through handle setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const latestGestureStateRef = useRef({
    snapshot,
    audioSettings,
    autoPlaylist,
    activePopover,
    archiveOpen,
    reviewsOpen,
  });
  latestGestureStateRef.current = {
    snapshot,
    audioSettings,
    autoPlaylist,
    activePopover,
    archiveOpen,
    reviewsOpen,
  };

  // Lock-screen / headphone / notification-shade Media Session controls
  useEffect(() => {
    return bindBrowserMediaSessionActions({
      onPlay: () => {
        engineHandleRef.current?.setPlaying(true);
      },
      onPause: () => {
        engineHandleRef.current?.setPlaying(false);
      },
      onPreviousTrack: () => {
        const cur = latestGestureStateRef.current;
        const prevId = resolveAdjacentEpisodeId(cur.snapshot.trackId, -1, false);
        engineHandleRef.current?.switchTrackById(prevId);
        setSnapshot((prev) => ({ ...prev, trackId: prevId }));
      },
      onNextTrack: () => {
        const cur = latestGestureStateRef.current;
        const nextId = resolveAdjacentEpisodeId(cur.snapshot.trackId, 1, false);
        engineHandleRef.current?.switchTrackById(nextId);
        setSnapshot((prev) => ({ ...prev, trackId: nextId }));
      },
      onSeekTo: (sec) => {
        engineHandleRef.current?.seekToTime(sec);
      },
      onSeekRelative: (deltaSec) => {
        const cur = latestGestureStateRef.current.snapshot;
        const target = Math.max(0, Math.min(cur.durationSec || 0, (cur.lyricTime || 0) + deltaSec));
        engineHandleRef.current?.seekToTime(target);
      },
    });
  }, []);

  const lyricFloorSec = Math.floor(snapshot.lyricTime || 0);
  useEffect(() => {
    syncBrowserMediaSession({
      trackId: snapshot.trackId,
      locationLabel: snapshot.locationLabel,
      playing: snapshot.playing,
      durationSec: snapshot.durationSec,
      positionSec: lyricFloorSec,
      playbackRate: audioSettings.playbackSpeed ?? 1,
    });
  }, [
    snapshot.trackId,
    snapshot.locationLabel,
    snapshot.playing,
    snapshot.durationSec,
    lyricFloorSec,
    audioSettings.playbackSpeed,
  ]);

  // Mobile bottom-sheet swipe-down-to-dismiss gesture (drag handle or scrolled-to-top header)
  useEffect(() => {
    if (activePopover === 'none' || activePopover === 'camera') return;
    const POPOVER_ELEMENT_IDS: Partial<Record<HudPopoverId, string>> = {
      filter: 'opticalFilterStudio',
      audio: 'spatialAudioStudio',
      speed: 'audioSpeedStudio',
      snapshot: 'cinemaSnapshotPopover',
      prefs: 'cinemaPrefsPopover',
      episodes: 'episodeStoryTreePopover',
    };
    const targetId = POPOVER_ELEMENT_IDS[activePopover];
    if (!targetId) return;
    const sheetEl = document.getElementById(targetId);
    if (!sheetEl) return;

    let dragging = false;
    let startY = 0;
    let startX = 0;
    let startTime = 0;
    let lastDeltaY = 0;

    const resetSheetTransform = (animate: boolean) => {
      sheetEl.style.transition = animate
        ? 'translate 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease'
        : '';
      sheetEl.style.translate = '';
      sheetEl.style.opacity = '';
      if (animate) {
        window.setTimeout(() => {
          sheetEl.style.transition = '';
        }, 240);
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (window.innerWidth > 680 || e.touches.length !== 1) return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest('input, select, textarea')) return;
      const touch = e.touches[0];
      const rect = sheetEl.getBoundingClientRect();
      const inTopDragBand = touch.clientY - rect.top <= 56;
      const atScrollTop = sheetEl.scrollTop <= 2;
      if (!inTopDragBand && !atScrollTop) return;
      dragging = true;
      startY = touch.clientY;
      startX = touch.clientX;
      startTime = performance.now();
      lastDeltaY = 0;
      sheetEl.style.transition = 'none';
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!dragging || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dy = touch.clientY - startY;
      const dx = Math.abs(touch.clientX - startX);
      if (dy <= 0) {
        lastDeltaY = 0;
        sheetEl.style.translate = '';
        sheetEl.style.opacity = '';
        return;
      }
      if (dy < 8 && dx > dy) {
        dragging = false;
        resetSheetTransform(false);
        return;
      }
      if (sheetEl.scrollTop > 2) {
        dragging = false;
        resetSheetTransform(false);
        return;
      }
      lastDeltaY = dy;
      const decision = evaluateSheetDismissDrag(dy, performance.now() - startTime);
      sheetEl.style.translate = `0px ${decision.offsetY}px`;
      sheetEl.style.opacity = String(Math.max(0.68, 1 - decision.progress * 0.26));
      if (dy > 10 && e.cancelable) {
        e.preventDefault();
      }
    };

    const onTouchEnd = () => {
      if (!dragging) return;
      dragging = false;
      const decision = evaluateSheetDismissDrag(lastDeltaY, performance.now() - startTime);
      if (decision.shouldDismiss) {
        resetSheetTransform(false);
        setActivePopover('none');
      } else {
        resetSheetTransform(true);
      }
    };

    sheetEl.addEventListener('touchstart', onTouchStart, { passive: true });
    sheetEl.addEventListener('touchmove', onTouchMove, { passive: false });
    sheetEl.addEventListener('touchend', onTouchEnd, { passive: true });
    sheetEl.addEventListener('touchcancel', onTouchEnd, { passive: true });
    return () => {
      sheetEl.removeEventListener('touchstart', onTouchStart);
      sheetEl.removeEventListener('touchmove', onTouchMove);
      sheetEl.removeEventListener('touchend', onTouchEnd);
      sheetEl.removeEventListener('touchcancel', onTouchEnd);
      resetSheetTransform(false);
    };
  }, [activePopover]);

  // Mobile stage gestures: horizontal swipe to switch episodes (non-3D modes) + double-tap edge ±10s seek
  useEffect(() => {
    const stageEl = document.getElementById('stage');
    if (!stageEl) return;

    let tracking = false;
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let lastX = 0;
    let lastY = 0;
    let lastTapTime = 0;
    let lastTapX = 0;
    let lastTapY = 0;

    const INTERACTIVE_EXCLUDE =
      '#bioCard3d, .bottom-dock, .cinema-top-bar, .cinema-popover, .filter-studio-popover, .transcript-drawer, .neo-archive-drawer, .reviews-drawer, button, a, input, select, textarea';

    const canAcceptStageGesture = (target: EventTarget | null): boolean => {
      if (window.innerWidth > 900) return false;
      const state = latestGestureStateRef.current;
      if (
        state.snapshot.gateOpen ||
        state.activePopover !== 'none' ||
        state.archiveOpen ||
        state.reviewsOpen ||
        state.snapshot.transcriptOpen
      ) {
        return false;
      }
      const el = target as HTMLElement | null;
      if (el && el.closest(INTERACTIVE_EXCLUDE)) return false;
      return true;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        tracking = false;
        setStageSwipePreview(null);
        return;
      }
      if (!canAcceptStageGesture(e.target)) {
        tracking = false;
        return;
      }
      const touch = e.touches[0];
      tracking = true;
      startX = touch.clientX;
      startY = touch.clientY;
      lastX = touch.clientX;
      lastY = touch.clientY;
      startTime = performance.now();
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!tracking || e.touches.length !== 1) return;
      const touch = e.touches[0];
      lastX = touch.clientX;
      lastY = touch.clientY;
      const state = latestGestureStateRef.current;
      // Preserve Three.js 3D orbit touch drag when in 3D Stage mode
      if (state.snapshot.stageMode === 'neo3d') return;
      const decision = evaluateStageHorizontalSwipe(
        lastX - startX,
        lastY - startY,
        performance.now() - startTime,
      );
      if (!decision.lockedHorizontal || !decision.direction) {
        setStageSwipePreview((prev) => (prev ? null : prev));
        return;
      }
      const targetId = resolveAdjacentEpisodeId(
        state.snapshot.trackId,
        decision.direction === 'next' ? 1 : -1,
        false,
      );
      const targetMeta = getEpisodeMeta(targetId);
      setStageSwipePreview({
        direction: decision.direction,
        code: targetMeta.code,
        title: targetMeta.title,
        progress: decision.progress,
        ready: decision.shouldCommit,
      });
    };

    const onTouchEnd = () => {
      if (!tracking) return;
      tracking = false;
      const now = performance.now();
      const dx = lastX - startX;
      const dy = lastY - startY;
      const elapsed = now - startTime;
      const state = latestGestureStateRef.current;

      setStageSwipePreview(null);

      // 1. Check horizontal episode swipe commit (only outside 3D orbit mode)
      if (state.snapshot.stageMode !== 'neo3d') {
        const swipe = evaluateStageHorizontalSwipe(dx, dy, elapsed);
        if (swipe.lockedHorizontal && swipe.shouldCommit && swipe.direction) {
          const targetId = resolveAdjacentEpisodeId(
            state.snapshot.trackId,
            swipe.direction === 'next' ? 1 : -1,
            false,
          );
          engineHandleRef.current?.switchTrackById(targetId);
          setSnapshot((prev) => ({ ...prev, trackId: targetId }));
          lastTapTime = 0;
          return;
        }
      }

      // 2. Check double-tap on left/right third of stage for ±10s seek
      if (Math.abs(dx) < 14 && Math.abs(dy) < 14 && elapsed < 260) {
        const seek = evaluateDoubleTapEdgeSeek({
          lastTapTimeMs: lastTapTime,
          lastTapX,
          lastTapY,
          nowMs: now,
          tapX: lastX,
          tapY: lastY,
          viewportWidth: window.innerWidth,
          seekSeconds: 10,
        });
        if (seek.triggered && seek.side) {
          const dur = state.snapshot.durationSec || 0;
          const nextTime = Math.max(0, Math.min(dur, (state.snapshot.lyricTime || 0) + seek.deltaSec));
          engineHandleRef.current?.seekToTime(nextTime);
          setEdgeSeekFlash({
            side: seek.side,
            label: seek.deltaSec < 0 ? '« 10s' : '10s »',
          });
          if (edgeSeekTimerRef.current !== null) {
            window.clearTimeout(edgeSeekTimerRef.current);
          }
          edgeSeekTimerRef.current = window.setTimeout(() => {
            setEdgeSeekFlash(null);
            edgeSeekTimerRef.current = null;
          }, 680);
          lastTapTime = 0;
        } else {
          lastTapTime = now;
          lastTapX = lastX;
          lastTapY = lastY;
        }
      }
    };

    const onTouchCancel = () => {
      tracking = false;
      setStageSwipePreview(null);
    };

    stageEl.addEventListener('touchstart', onTouchStart, { passive: true });
    stageEl.addEventListener('touchmove', onTouchMove, { passive: true });
    stageEl.addEventListener('touchend', onTouchEnd, { passive: true });
    stageEl.addEventListener('touchcancel', onTouchCancel, { passive: true });
    return () => {
      stageEl.removeEventListener('touchstart', onTouchStart);
      stageEl.removeEventListener('touchmove', onTouchMove);
      stageEl.removeEventListener('touchend', onTouchEnd);
      stageEl.removeEventListener('touchcancel', onTouchCancel);
      if (edgeSeekTimerRef.current !== null) {
        window.clearTimeout(edgeSeekTimerRef.current);
      }
    };
  }, []);

  const handleSelectFilterMode = (mode: StoryFilterMode) => {
    engineHandleRef.current?.setFilterMode(mode);
    setSnapshot((prev) => ({
      ...prev,
      filterMode: mode,
      effectiveFilter: mode === 'auto' ? prev.effectiveFilter : mode,
    }));
  };

  const handleChangeOpticalSettings = (next: StoryOpticalSettings) => {
    setOpticalSettings(next);
    saveOpticalSettings(next);
  };

  const handleChangeAudioSettings = (
    nextOrUpdater: SpatialAudioSettings | ((prev: SpatialAudioSettings) => SpatialAudioSettings),
  ) => {
    setAudioSettings((prev) => {
      const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
      if (!next.bypass) {
        saveSpatialAudioSettings(next);
      }
      return next;
    });
  };

  const handleTestSpatialAudio = () => {
    engineHandleRef.current?.testSpatialAudio();
  };

  const handleJumpToScene = (startSec: number) => {
    engineHandleRef.current?.seekToTime(startSec + 0.15);
  };

  const handleSelectEpisode = (trackId: typeof snapshot.trackId) => {
    engineHandleRef.current?.switchTrackById(trackId);
    setSnapshot((prev) => ({
      ...prev,
      trackId,
    }));
  };

  const handleSelectStageMode = (mode: StageEngineMode) => {
    if (mode !== 'neo3d' && activePopover === 'camera') {
      setActivePopover('none');
    }
    engineHandleRef.current?.setStageMode(mode);
    setSnapshot((prev) => ({
      ...prev,
      stageMode: mode,
    }));
  };

  const handleSelectCameraMode = (mode: string) => {
    engineHandleRef.current?.setCameraMode(mode);
    setSnapshot((prev) => ({
      ...prev,
      cameraMode: mode,
    }));
    setActivePopover('none');
  };

  const handlePinChibi = (id: string | null) => {
    setPinnedChibiId(id);
    savePinnedChibiId(id);
  };

  const handleSelectQuality = (next: QualityPreference) => {
    setQualityPref(next);
    saveQualityPreference(next);
  };

  const handleToggleSubLang = () => {
    const next: SubtitleLang = subLang === 'vi' ? 'en' : 'vi';
    setSubLang(next);
    saveSubtitleLang(next);
  };

  const handleToggleAutoPlaylist = () => {
    setAutoPlaylist((prev) => {
      const next = !prev;
      saveAutoPlaylistEnabled(next);
      return next;
    });
  };

  const handleNextReel = () => {
    engineHandleRef.current?.nextReel();
  };

  const handleRequestSnapshotPreview = useCallback(
    (format: SnapshotFormat, includeLyrics: boolean) =>
      engineHandleRef.current?.getSnapshotPreviewDataUrl(format, includeLyrics) ?? null,
    [],
  );

  const handleDownloadSnapshot = useCallback(
    (format: SnapshotFormat, includeLyrics: boolean) =>
      engineHandleRef.current?.captureCinemaSnapshot(format, includeLyrics) ?? Promise.resolve(false),
    [],
  );

  const updateScrubPreviewFromClientX = (clientX: number, rect: DOMRect) => {
    if (rect.width <= 0) return;
    const ratio = (clientX - rect.left) / rect.width;
    setScrubPreview(
      resolveTimelineHoverPreview(snapshot.trackId, ratio, snapshot.durationSec),
    );
  };

  const handleCopyHandle = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText('@cinnamley');
      }
    } catch {
      // Ignore clipboard permission errors inside restricted iframes
    }
    setCopiedHandle(true);
    window.setTimeout(() => setCopiedHandle(false), 1800);
  };

  const handleShareMoment = async () => {
    const sec = Math.max(0, Math.floor(snapshot.lyricTime || 0));
    const url = new URL(window.location.href);
    url.searchParams.set('track', snapshot.trackId);
    if (sec > 0) {
      url.searchParams.set('t', String(sec));
    } else {
      url.searchParams.delete('t');
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url.toString());
      }
    } catch {
      // Ignore clipboard permission errors inside restricted iframes
    }
    setCopiedMoment(true);
    window.setTimeout(() => setCopiedMoment(false), 1800);
  };

  return (
    <>
      {/* Inline SVG Optical Filter Definitions */}
      <svg className="svg-defs" aria-hidden="true">
        <defs>
          <filter
            id="fx-chromatic"
            x="-6%"
            y="-6%"
            width="112%"
            height="112%"
            colorInterpolationFilters="sRGB"
          >
            <feColorMatrix
              in="SourceGraphic"
              type="matrix"
              values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
              result="rChan"
            />
            <feOffset id="chromaR" in="rChan" dx="1.4" dy="0" result="rShift" />
            <feColorMatrix
              in="SourceGraphic"
              type="matrix"
              values="0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0"
              result="gbChan"
            />
            <feOffset id="chromaGB" in="gbChan" dx="-1.4" dy="0" result="gbShift" />
            <feBlend in="rShift" in2="gbShift" mode="screen" />
          </filter>

          <filter
            id="fx-warp"
            x="-5%"
            y="-5%"
            width="110%"
            height="110%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              id="warpTurb"
              type="fractalNoise"
              baseFrequency="0.009 0.028"
              numOctaves="1"
              seed="11"
              result="noise"
            />
            <feDisplacementMap
              id="warpDisp"
              in="SourceGraphic"
              in2="noise"
              scale="0"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>

          <filter
            id="fx-halation"
            x="-6%"
            y="-6%"
            width="112%"
            height="112%"
            colorInterpolationFilters="sRGB"
          >
            <feColorMatrix
              in="SourceGraphic"
              type="matrix"
              values="0.34 0 0 0 0  0 0.29 0 0 0  0 0 0.22 0 0  0 0 0 1 0"
              result="hiExtract"
            />
            <feGaussianBlur in="hiExtract" stdDeviation="3.4" result="bloom" />
            <feComposite
              in="SourceGraphic"
              in2="bloom"
              operator="arithmetic"
              k1="0"
              k2="1"
              k3="0.56"
              k4="0"
            />
          </filter>

          {/* 35mm Cinema Film Stock Color-Matrix LUTs (Genuine Split-Tone + S-Curve Roll-Off) */}
          <filter id="film-lut-kodak2383" colorInterpolationFilters="sRGB">
            <feColorMatrix
              type="matrix"
              values="1.06 0.04 -0.02 0 0.010  0.01 1.02 0.01 0 0.004  -0.04 0.04 0.96 0 0.022  0 0 0 1 0"
              result="kMat"
            />
            <feComponentTransfer in="kMat">
              <feFuncR type="table" tableValues="0.018 0.14 0.34 0.54 0.75 0.91 0.985" />
              <feFuncG type="table" tableValues="0.020 0.145 0.345 0.54 0.74 0.90 0.98" />
              <feFuncB type="table" tableValues="0.030 0.155 0.34 0.525 0.715 0.875 0.96" />
            </feComponentTransfer>
          </filter>

          <filter id="film-lut-eterna" colorInterpolationFilters="sRGB">
            <feColorMatrix
              type="matrix"
              values="0.98 0.04 0.01 0 0.014  0.02 1.00 0.03 0 0.016  0.01 0.04 0.98 0 0.022  0 0 0 1 0"
              result="eMat"
            />
            <feComponentTransfer in="eMat">
              <feFuncR type="table" tableValues="0.036 0.175 0.365 0.545 0.72 0.87 0.96" />
              <feFuncG type="table" tableValues="0.038 0.180 0.368 0.545 0.72 0.868 0.958" />
              <feFuncB type="table" tableValues="0.044 0.186 0.372 0.542 0.71 0.860 0.952" />
            </feComponentTransfer>
          </filter>

          <filter id="film-lut-cinestill" colorInterpolationFilters="sRGB">
            <feColorMatrix
              type="matrix"
              values="1.03 -0.02 -0.02 0 0.006  -0.01 1.01 0.03 0 0.010  -0.02 0.06 1.08 0 0.028  0 0 0 1 0"
              result="cMat"
            />
            <feComponentTransfer in="cMat">
              <feFuncR type="table" tableValues="0.016 0.13 0.33 0.535 0.755 0.92 0.99" />
              <feFuncG type="table" tableValues="0.022 0.14 0.335 0.53 0.735 0.90 0.98" />
              <feFuncB type="table" tableValues="0.036 0.165 0.355 0.54 0.73 0.89 0.975" />
            </feComponentTransfer>
          </filter>

          <filter id="film-lut-bleach" colorInterpolationFilters="sRGB">
            <feColorMatrix
              type="matrix"
              values="0.72 0.24 0.06 0 -0.008  0.14 0.78 0.08 0 -0.008  0.12 0.24 0.68 0 0.006  0 0 0 1 0"
              result="bMat"
            />
            <feComponentTransfer in="bMat">
              <feFuncR type="table" tableValues="0.012 0.105 0.305 0.525 0.76 0.93 0.99" />
              <feFuncG type="table" tableValues="0.012 0.108 0.308 0.525 0.758 0.928 0.99" />
              <feFuncB type="table" tableValues="0.018 0.118 0.315 0.528 0.752 0.92 0.985" />
            </feComponentTransfer>
          </filter>

          <filter id="film-lut-archival" colorInterpolationFilters="sRGB">
            <feColorMatrix
              type="matrix"
              values="0.33 0.61 0.11 0 0.018  0.30 0.58 0.10 0 0.014  0.27 0.52 0.12 0 0.008  0 0 0 1 0"
              result="aMat"
            />
            <feComponentTransfer in="aMat">
              <feFuncR type="table" tableValues="0.032 0.165 0.365 0.565 0.755 0.905 0.975" />
              <feFuncG type="table" tableValues="0.030 0.160 0.360 0.558 0.748 0.898 0.968" />
              <feFuncB type="table" tableValues="0.028 0.152 0.348 0.544 0.732 0.884 0.955" />
            </feComponentTransfer>
          </filter>
        </defs>
      </svg>

      {/* Minimalist 1-Tap Entry Gate */}
      <div
        id="entryGate"
        role="button"
        tabIndex={0}
        aria-label="Touch anywhere to enter the NEODITRONIX memory orbit"
      >
        <div className="gate-emblem" aria-hidden="true">
          <svg className="gate-ring" viewBox="0 0 120 120">
            <circle
              cx="60"
              cy="60"
              r="54"
              fill="none"
              stroke="rgba(212, 166, 244, 0.38)"
              strokeWidth="0.9"
              strokeDasharray="3 7"
            />
            <line x1="60" y1="2" x2="60" y2="10" stroke="#f1eaf8" strokeWidth="1" />
            <line x1="60" y1="110" x2="60" y2="118" stroke="#f1eaf8" strokeWidth="1" />
            <line x1="2" y1="60" x2="10" y2="60" stroke="rgba(241,234,248,0.48)" strokeWidth="0.8" />
            <line
              x1="110"
              y1="60"
              x2="118"
              y2="60"
              stroke="rgba(241,234,248,0.48)"
              strokeWidth="0.8"
            />
          </svg>
          <svg className="gate-ring-inner" viewBox="0 0 100 100">
            <circle
              cx="50"
              cy="50"
              r="44"
              fill="none"
              stroke="rgba(241, 234, 248, 0.18)"
              strokeWidth="0.8"
            />
            <circle cx="50" cy="6" r="2.2" fill="#d45276" />
          </svg>
          <span className="gate-center-glyph">✦</span>
        </div>

        <div className="gate-copy">
          <div className="gate-thai">ลองมาเล่นม้าหมุนกับเราไหม</div>
          <div className="gate-en">neoditronix · 2.5D demo · full memory archive</div>
          <div className="gate-telemetry">
            <span>
              <span className="gate-dot" id="gateFontDot" />
              <span id="gateFontText">fonts · loading</span>
            </span>
            <span>·</span>
            <span>
              <span className="gate-dot" id="gateBufDot" />
              <span id="gateBufText">buffer 0%</span>
            </span>
            <span>·</span>
            <span>
              <span className="gate-dot ready" />
              <span id="gateSensText">sensors</span>
            </span>
          </div>
          <div className="gate-hint" id="gateHint">
            aligning memory constellations...
          </div>
        </div>
      </div>

      {/* Master Filtered Viewport Stage */}
      <main id="stage" data-filter="porcelain" data-act="1" data-edition="neo-full">
        {/* Default Stage: Authentic NEODITRONIX 2.5D Multi-Layer Story Diorama */}
        <div id="story-diorama-root" className="story-diorama-root" aria-hidden="true" />

        {/* Dedicated Authentic WebGL Shader BG for Ep.Custom 4 (Intro to Ruin · Zero Highway) */}
        <div id="intro-ruin-bg-root" className="intro-ruin-bg-root" aria-hidden="true" />

        {/* Dedicated Authentic WebGL1 Shader Stage for Ep.Custom 5 (for.loop · Zero Highway) */}
        <div id="forloop-bg-root" className="intro-ruin-bg-root" aria-hidden="true" />

        {/* Standalone Modular Three.js 3D Observatory (lazy-mounted when user switches to stage: neo 3d) */}
        <div id="carousel-3d-root" className="carousel-3d-root" aria-hidden="true" />

        {/* PLANE 0: Deep Backdrop 3D Parallax & Volumetric Spotlight Canvas */}
        <canvas id="bg-depth-canvas" aria-hidden="true" />

        {/* Quiet unobstructed Cinema Location Caption when Discord Card is hidden */}

        {/* Unboxed cinema location caption shown during unobstructed Story Diorama viewing */}
        <div
          className={`story-location-caption${cardHidden && !snapshot.gateOpen ? ' visible' : ''}`}
          id="storyLocationCaption"
          aria-live="polite"
        >
          Ch.0 · Drifting Vessel · Shiro’s Bedroom
        </div>

        {/* Subtle Preview Synth Tag (Shown ONLY when all local audio candidates fail) */}
        <div className="preview-tag" id="previewTag" aria-hidden="true">
          preview: music-box
        </div>

        {/* PLANE 0.5: Mid-Back 3D Sandwich JIZURA Canvas (Behind Card, z-index: 5) */}
        <canvas id="jizura-back-canvas" aria-hidden="true" />

        {/* PLANE 1: Centered 3D Parallax Discord Bio Profile Card (z-index: 10) */}
        <div
          className={`bio-stage-3d${cardHidden ? ' is-card-hidden' : ''}`}
          id="bioStage3d"
        >
          <article
            className={`bio-card-3d${mobileBioExpanded ? ' mobile-bio-expanded' : ''}${cardFlipped ? ' is-flipped' : ''}`}
            id="bioCard3d"
            aria-label="Discord Profile Card"
          >
            <div className="dc-shadow-plate" aria-hidden="true" />

            <div className="dc-flip-inner">
              {/* FRONT FACE */}
              <div className="dc-face dc-front-face" aria-hidden={cardFlipped}>
                <div className="dc-surface-bg" aria-hidden="true" />
                <div className="dc-top-beam" aria-hidden="true" />
                <div className="dc-fx-halation" aria-hidden="true" />
                <div className="dc-fx-grain" aria-hidden="true" />
                <div className="dc-fx-optical-sweep" aria-hidden="true" />
                <div className="dc-fx-scanlines" aria-hidden="true" />

                {/* Porcelain Fracture Veins */}
                <svg
                  className="dc-crack-svg"
                  id="dcCrackSvg"
                  viewBox="0 0 380 460"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path className="dc-crack-path" d="M 188 145 L 154 112 L 116 98 L 62 66 L 14 28" />
                  <path className="dc-crack-path" d="M 188 145 L 232 122 L 284 90 L 348 52 L 376 24" />
                  <path
                    className="dc-crack-path"
                    d="M 188 145 L 204 206 L 178 264 L 212 332 L 194 404 L 218 456"
                  />
                  <path className="dc-crack-path" d="M 154 112 L 122 172 L 68 208 L 8 238" />
                  <path className="dc-crack-path" d="M 204 206 L 268 228 L 326 266 L 378 292" />
                  <path className="dc-crack-path" d="M 178 264 L 114 298 L 56 352 L 12 418" />
                  <path className="dc-crack-sub" d="M 232 122 L 246 174 L 308 164 L 374 176" />
                  <path className="dc-crack-sub" d="M 122 172 L 146 232 L 96 262" />
                  <path className="dc-crack-sub" d="M 212 332 L 278 346 L 346 392 L 376 436" />
                  <path className="dc-crack-sub" d="M 114 298 L 138 378 L 106 452" />
                </svg>

                <div className="dc-shard-field" id="dcShardField" aria-hidden="true" />

                {/* Unboxed floating Pinned Chibi Keepsake Sticker */}
                {pinnedChibi ? (
                  <button
                    type="button"
                    className="dc-pinned-chibi"
                    data-testid="bio-pinned-chibi"
                    onClick={() => setCardFlipped(true)}
                    title={`Pinned keepsake: ${pinnedChibi.label} — flip card to customize`}
                    aria-label={`Pinned keepsake ${pinnedChibi.label}. Flip card to customize.`}
                  >
                    <img
                      src={pinnedChibi.imageUrl}
                      alt={pinnedChibi.label}
                      className="dc-pinned-chibi-img"
                      decoding="async"
                      referrerPolicy="no-referrer"
                    />
                  </button>
                ) : null}

                {/* Banner (z = +8px, lightweight GIF/PNG/JPG fallback — zero MP4) */}
                <div className="dc-banner">
                  <img
                    id="bannerImg"
                    className="dc-banner-img"
                    alt="Cinnamley123g profile banner"
                    decoding="async"
                    referrerPolicy="no-referrer"
                  />
                </div>

                {/* Body with elevated Z-relief layers */}
                <div className="dc-body">
                  <div className="dc-avatar-row">
                    <div className="dc-avatar-wrap">
                      <div className="dc-avatar" id="avatarBox">
                        <span className="dc-monogram" aria-hidden="true">
                          C.
                        </span>
                        <img
                          id="avatarImg"
                          className="dc-avatar-img"
                          alt="Cinnamley123g avatar"
                          decoding="async"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <span className="dc-presence" aria-hidden="true" />
                    </div>

                    <div className="dc-header-actions">
                      <span className="dc-status-pill">
                        <span className="dc-status-dot-mini" aria-hidden="true" />
                        <span id="bioStatusPill">having fun</span>
                      </span>
                      <button
                        type="button"
                        className="dc-flip-btn"
                        data-testid="btn-card-flip"
                        aria-pressed={cardFlipped}
                        title="Flip to Porcelain Keepsake Back-Face"
                        onClick={() => setCardFlipped(true)}
                      >
                        ✦ back
                      </button>
                      <button
                        type="button"
                        className="dc-mobile-toggle"
                        id="btnMobileBioToggle"
                        aria-expanded={mobileBioExpanded}
                        aria-controls="dcBioSection"
                        onClick={() => setMobileBioExpanded((prev) => !prev)}
                      >
                        {mobileBioExpanded ? 'less ▴' : 'more ▾'}
                      </button>
                    </div>
                  </div>

                  <div className="dc-identity">
                    <h1
                      className="dc-name"
                      id="bioDisplayName"
                      data-text="Cinnamley123g"
                      aria-label="Cinnamley123g"
                    >
                      Cinnamley123g
                    </h1>
                    <div className="dc-handle">@cinnamley</div>
                  </div>

                  <section className="dc-bio" id="dcBioSection" aria-label="Discord Bio">
                    <div className="dc-whisper">
                      <span className="dc-spin" id="bioSpin" aria-hidden="true">
                        ↻
                      </span>
                      <span className="dc-whisper-text" id="bioWhisper">
                        wanna get on a carousel?
                      </span>
                    </div>

                    <div className="dc-core-block">
                      <div className="dc-title-row">
                        <strong id="bioTitleLabel">? 80%+</strong>
                        <span
                          className="dc-spoiler"
                          id="spoilerPill"
                          role="button"
                          tabIndex={0}
                          aria-pressed="false"
                          title="Reveal spoiler"
                        >
                          <span id="spoilerText">— can&apos;t step down</span>
                        </span>
                      </div>

                      <div className="dc-acrostic" id="dcAcrostic" aria-label="F-E-M-B-O-Y">
                        <div className="dc-ac-line" data-trait="F" role="button" tabIndex={0}>
                          <span className="dc-ac-main">
                            <span className="dc-ac-rail">╭</span>
                            <span>
                              <span className="dc-ac-init">F</span>ear
                            </span>
                          </span>
                        </div>
                        <div className="dc-ac-line" data-trait="E" role="button" tabIndex={0}>
                          <span className="dc-ac-main">
                            <span className="dc-ac-rail">│</span>
                            <span>
                              <span className="dc-ac-init">E</span>strangement
                            </span>
                          </span>
                        </div>
                        <div className="dc-ac-line" data-trait="M" role="button" tabIndex={0}>
                          <span className="dc-ac-main">
                            <span className="dc-ac-rail">│</span>
                            <span>
                              <span className="dc-ac-init">M</span>elancholia
                            </span>
                          </span>
                        </div>
                        <div className="dc-ac-line" data-trait="B" role="button" tabIndex={0}>
                          <span className="dc-ac-main">
                            <span className="dc-ac-rail">│</span>
                            <span>
                              <span className="dc-ac-init">B</span>urnout
                            </span>
                          </span>
                        </div>
                        <div className="dc-ac-line" data-trait="O" role="button" tabIndex={0}>
                          <span className="dc-ac-main">
                            <span className="dc-ac-rail">│</span>
                            <span>
                              <span className="dc-ac-init">O</span>verthinking
                            </span>
                          </span>
                        </div>
                        <div className="dc-ac-line" data-trait="Y" role="button" tabIndex={0}>
                          <span className="dc-ac-main">
                            <span className="dc-ac-rail">╰</span>
                            <span>
                              <span className="dc-ac-init">Y</span>ielding
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="dc-vitals">
                      <div className="dc-heart-row">
                        <span className="dc-heart-readout">
                          <span className="dc-heart-ico" id="heartIco">
                            ♡
                          </span>
                          <span id="heartVal">100/100</span>
                        </span>
                        <div className="dc-heart-meter" aria-hidden="true">
                          <canvas id="ecgCanvas" width={220} height={44} />
                          <div className="dc-heart-fill" id="heartFill" />
                        </div>
                        <button type="button" className="dc-step-btn" id="btnStepDown">
                          [ step down ]
                        </button>
                      </div>

                      <div className="dc-meta-row">
                        <span id="bioFooterLine">
                          <span id="bioFooterPrefix">last: sorry · today: never</span> ·{' '}
                          <span className="dc-meta-status" id="bioStatusFoot">
                            having fun
                          </span>
                        </span>
                        <span className="dc-refusal-msg" id="refusalMsg" />
                      </div>
                    </div>
                  </section>

                  <nav className="dc-links" aria-label="Social Links">
                    <a
                      className="dc-link"
                      href="https://www.youtube.com/@cinnamley123g"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2C0 8.1 0 12 0 12s0 3.9.5 5.8a3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1C24 15.9 24 12 24 12s0-3.9-.5-5.8zM9.7 15.5V8.5l6.3 3.5-6.3 3.5z" />
                      </svg>
                      <span>YouTube</span>
                    </a>
                    <a
                      className="dc-link"
                      href="https://discord.gg/G4YkdVwwcQ"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M20.3 4.4A19.7 19.7 0 0 0 15.4 3c-.2.4-.5.9-.6 1.3a18.3 18.3 0 0 0-5.5 0C9.1 3.9 8.8 3.4 8.6 3A19.6 19.6 0 0 0 3.7 4.4C.5 9.2-.3 13.9.1 18.5a19.8 19.8 0 0 0 6 3c.5-.7.9-1.4 1.3-2.2-.7-.3-1.4-.6-2-1 .2-.1.3-.2.5-.3a14.1 14.1 0 0 0 12.1 0l.5.3c-.7.4-1.3.7-2 1 .4.8.8 1.5 1.3 2.2a19.7 19.7 0 0 0 6-3c.5-5.2-.8-9.8-3.5-14.1zM8.1 15.6c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4c1.2 0 2.1 1.1 2.1 2.4s-.9 2.4-2.1 2.4zm7.8 0c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4c1.2 0 2.1 1.1 2.1 2.4s-.9 2.4-2.1 2.4z" />
                      </svg>
                      <span>Discord</span>
                    </a>
                    <a
                      className="dc-link"
                      href="https://roblox.com/users/2471958643/profile"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M5.16 0L0 18.84 18.84 24 24 5.16 5.16 0zm8.49 14.37l-4.02-1.1 1.1-4.02 4.02 1.1-1.1 4.02z" />
                      </svg>
                      <span>Roblox</span>
                    </a>
                  </nav>
                </div>
              </div>

              {/* BACK FACE — PORCELAIN KEEPSAKE PLATE */}
              <div
                className="dc-face dc-back-face"
                data-testid="bio-card-back"
                aria-hidden={!cardFlipped}
              >
                <div className="dc-back-head">
                  <div>
                    <div className="dc-back-kicker">porcelain keepsake · observatory</div>
                    <div className="dc-back-title">Cinnamley123g</div>
                  </div>
                  <button
                    type="button"
                    className="dc-flip-btn"
                    data-testid="btn-card-flip-front"
                    onClick={() => setCardFlipped(false)}
                  >
                    ↺ front
                  </button>
                </div>

                <div className="dc-back-now">
                  <span className="dc-back-label">now viewing</span>
                  <div className="dc-back-scene">
                    {snapshot.chapterTag ?? 'CH0 · DRIFTING VESSEL'} —{' '}
                    {snapshot.locationLabel ?? 'Shiro’s Bedroom'}
                  </div>
                  <div className="dc-back-track">
                    {snapshot.trackId === 'huntress'
                      ? 'Ep.1 Finale · Huntress (Rei)'
                      : snapshot.trackId === 'custom'
                        ? 'Ep.Custom · MORE THAN JUST HYPERTRANCE'
                        : snapshot.trackId === 'custom2'
                          ? 'Ep.Custom 2 · Ethereal Winter (Orbital)'
                          : snapshot.trackId === 'custom3'
                            ? 'Ep.Custom 3 · Binary Data (Artcore × Breakcore)'
                            : snapshot.trackId === 'custom4'
                              ? 'Ep.Custom 4 · Intro to Ruin (Boss Shader BG)'
                              : snapshot.trackId === 'custom5'
                                ? 'Ep.Custom 5 · for.loop (Hardwave Shader Stage)'
                                : snapshot.trackId === 'custom6'
                                  ? 'Ep.Custom 6 · Looking for Edge of Ground (Camellia)'
                                  : 'Ch.0 · Merry Go Round (Shiro)'}
                  </div>
                </div>

                <div className="dc-back-keepsake-section">
                  <div className="dc-back-keepsake-row">
                    <span className="dc-back-label">
                      pinned chibi{pinnedChibi ? ` · ${pinnedChibi.label}` : ' · none'}
                    </span>
                    {pinnedChibi ? (
                      <button
                        type="button"
                        className="dc-back-clear"
                        onClick={() => handlePinChibi(null)}
                      >
                        clear
                      </button>
                    ) : null}
                  </div>

                  <div className="dc-back-chibi-grid">
                    {hasOpenedBackFace
                      ? NEO_ARCHIVE_STICKERS.map((sticker) => {
                          const isPinned = sticker.id === pinnedChibiId;
                          return (
                            <button
                              key={sticker.id}
                              type="button"
                              className={`dc-back-chibi-item${isPinned ? ' pinned' : ''}`}
                              data-testid={`back-chibi-${sticker.id}`}
                              aria-pressed={isPinned}
                              onClick={() => handlePinChibi(isPinned ? null : sticker.id)}
                              title={sticker.label}
                            >
                              <img
                                src={sticker.imageUrl}
                                alt={sticker.label}
                                className="dc-back-chibi-thumb"
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                              />
                            </button>
                          );
                        })
                      : null}
                  </div>
                </div>

                <div className="dc-back-actions">
                  <button
                    type="button"
                    className="dc-back-btn"
                    data-testid="btn-copy-handle"
                    onClick={() => void handleCopyHandle()}
                  >
                    {copiedHandle ? 'copied @cinnamley ✓' : 'copy @cinnamley'}
                  </button>
                  <button
                    type="button"
                    className="dc-back-btn"
                    data-testid="btn-share-moment"
                    onClick={() => void handleShareMoment()}
                  >
                    {copiedMoment
                      ? 'copied moment ✓'
                      : `share · ${formatSceneClock(snapshot.lyricTime || 0)}`}
                  </button>
                  <button
                    type="button"
                    className="dc-back-btn"
                    id="btnBackFilterStudio"
                    onClick={() => {
                      setCardFlipped(false);
                      setActivePopover('filter');
                    }}
                  >
                    {formatFilterTriggerLabel(snapshot.filterMode)}
                  </button>
                  <button
                    type="button"
                    className="dc-back-btn"
                    onClick={() => {
                      setCardFlipped(false);
                      setArchiveOpen(true);
                    }}
                  >
                    [ open archive ]
                  </button>
                </div>
              </div>
            </div>
          </article>
        </div>

        {/* PLANE 2 & 3: Full-Bleed Transparent JIZURA Kinetic Canvas Overlay */}
        <canvas id="jizura-canvas" aria-hidden="true" />

        {/* NEODITRONIX Subliminal Title Card Intertitle Overlay (HUMAN #1 SOUTA / HUMAN #2 LUCIA) */}
        <div
          className="neo-subliminal-overlay"
          id="neoSubliminalOverlay"
          data-testid="neo-subliminal"
          data-card="none"
          aria-hidden="true"
        >
          <img
            id="neoSubliminalImg"
            className="neo-subliminal-img"
            alt=""
            decoding="async"
            referrerPolicy="no-referrer"
          />
        </div>

        {/* Boxless Editorial Cinema Subtitle & Feathered Character Attribution */}
        <div
          className="cinema-subtitle has-vn-portrait"
          id="cinemaSubtitle"
          data-testid="cinema-subtitle"
          data-lang={subLang}
          aria-live="polite"
          aria-atomic="true"
        >
          <div
            className="neo-vn-portrait"
            id="neoVnPortrait"
            data-testid="neo-vn-portrait"
            data-tone="warm"
          >
            <div className="neo-vn-avatar-halo">
              <img
                id="neoVnImg"
                className="neo-vn-img"
                alt="Shiro — memory invitation"
                decoding="async"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>

          <div className="cinema-sub-stack">
            <div className="cinema-sub-attribution">
              <span className="neo-vn-char" id="neoVnChar">
                Shiro
              </span>
              <span className="cinema-sub-sep" aria-hidden="true">
                —
              </span>
              <span className="neo-vn-mood" id="neoVnMood">
                chapter 0 · awakening
              </span>
            </div>
            <span className="cinema-sub-hairline" aria-hidden="true" />
            <p className="cinema-sub-text" id="cinemaSubText" />
          </div>
        </div>

        {/* Atmospheric Vignette, Scanlines, VHS Tear, Film Burn & Film Grain */}
        <div className="light-leak-layer" id="lightLeakLayer" aria-hidden="true" />
        <div className="cinema-film-burn" id="cinemaFilmBurn" aria-hidden="true" />
        <div className="vignette-layer" id="vignetteLayer" aria-hidden="true" />
        <div className="scanlines-layer" aria-hidden="true" />

        {/* Cinematic 5-Act Intertitle, Heart-Zero Shutter & Abrupt Ending CRT Cut */}
        <div className="act-intertitle" id="actIntertitle" aria-hidden="true">
          <span className="act-intertitle-rule" />
          <span className="act-intertitle-roman" id="actInterRoman">
            ACT I
          </span>
          <span className="act-intertitle-name" id="actInterName">
            Invitation
          </span>
          <span className="act-intertitle-rule" />
        </div>
        <div className="shutter-flash" id="shutterFlash" aria-hidden="true" />
        {/* 35mm Reel Switch Film-Gate Splice Overlay */}
        <div className="reel-switch-overlay" id="reelSwitchOverlay" aria-hidden="true">
          <div className="reel-sprockets reel-sprockets-left" />
          <div className="reel-sprockets reel-sprockets-right" />
          <div className="reel-splice-burn" />
          <div className="reel-switch-slate">
            <span className="reel-switch-code" id="reelSwitchCode">
              REEL 01 → REEL 02
            </span>
            <span className="reel-switch-title" id="reelSwitchTitle">
              Huntress
            </span>
          </div>
        </div>
        <div className="crt-cut" id="crtCut" aria-hidden="true">
          <div className="crt-cut-line" />
        </div>
        <div className="grain-layer" aria-hidden="true" />
      </main>

      {/* Dynamic Anamorphic 2.39:1 Letterbox Bars */}
      <div
        className="cinema-letterbox cinema-letterbox-top"
        id="cinemaLetterboxTop"
        data-testid="letterbox-top"
        aria-hidden="true"
      />
      <div
        className="cinema-letterbox cinema-letterbox-bottom"
        id="cinemaLetterboxBottom"
        data-testid="letterbox-bottom"
        aria-hidden="true"
      />

      {/* Top Editorial Theater Header — Episode & Story Tree, Stage Switcher, Workspace */}
      <header
        className={`cinema-top-bar${snapshot.gateOpen ? ' is-gate-open' : ''}`}
        id="cinemaTopBar"
        aria-label="Episode, Stage View and Workspace Navigation"
      >
        <div className="top-bar-left">
          <button
            type="button"
            className={`top-episode-trigger${episodesPopoverOpen ? ' active' : ''}`}
            id="btnEpisodeTree"
            aria-expanded={episodesPopoverOpen}
            aria-controls="episodeStoryTreePopover"
            onClick={() => setActivePopover((prev) => toggleHudPopover(prev, 'episodes'))}
            title="Open Episode Guide & Story Scene Tree"
          >
            <svg className="tel-ring top-ep-ring" viewBox="0 0 16 16" aria-hidden="true">
              <circle className="tel-ring-track" cx="8" cy="8" r="6" />
              <circle className="tel-ring-fill" id="telRingFill" cx="8" cy="8" r="6" />
            </svg>
            <span className="top-ep-code">
              <span className="hud-label-full">{activeEpisodeMeta.code}</span>
              <span className="hud-label-short">{activeEpisodeMeta.shortCode}</span>
            </span>
            <span className="top-ep-title">{activeEpisodeMeta.title}</span>
            <span className="top-ep-sep" aria-hidden="true">
              ·
            </span>
            <span className="top-ep-scene">{snapshot.locationLabel}</span>
            <span className="top-ep-caret" aria-hidden="true">
              ▾
            </span>
          </button>

          <span className="stall-pill" id="stallPill" aria-live="polite">
            <span className="stall-dot" />
            buffering
          </span>
        </div>

        <div className="top-bar-center">
          <div
            className="stage-segmented"
            role="tablist"
            aria-label="Stage View Mode"
            data-stage-mode={snapshot.stageMode}
          >
            {STAGE_MODE_OPTIONS.map((opt) => {
              const isSelected = snapshot.stageMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  data-stage-option={opt.id}
                  className={`stage-seg-btn${isSelected ? ' active' : ''}`}
                  onClick={() => handleSelectStageMode(opt.id)}
                  title={`${opt.hint} (C to cycle)`}
                >
                  <span className="stage-seg-full">{opt.label}</span>
                  <span className="stage-seg-short">{opt.shortLabel}</span>
                </button>
              );
            })}
          </div>

          {snapshot.stageMode === 'neo3d' ? (
            <div className="top-cam-wrap">
              <button
                type="button"
                className={`top-cam-trigger${
                  cameraPopoverOpen || snapshot.cameraMode !== 'auto' ? ' active' : ''
                }`}
                id="btnCameraMenu"
                aria-expanded={cameraPopoverOpen}
                aria-controls="cameraAnglePopover"
                onClick={() => setActivePopover((prev) => toggleHudPopover(prev, 'camera'))}
                title="Select 3D Cinema Camera Angle (V to cycle)"
              >
                <span className="hud-label-full">{formatCameraTriggerLabel(snapshot.cameraMode)}</span>
                <span className="hud-label-short">
                  {snapshot.cameraMode === 'auto' ? 'Cam' : activeCameraOptions.find((c) => c.id === snapshot.cameraMode)?.shortLabel ?? 'Cam'}
                </span>
                <span className="top-ep-caret" aria-hidden="true">
                  ▾
                </span>
              </button>

              {cameraPopoverOpen && !snapshot.gateOpen ? (
                <div
                  ref={cameraMenuRef}
                  id="cameraAnglePopover"
                  className="cinema-popover camera-menu-popover"
                  role="menu"
                  aria-label="3D Camera Angles"
                >
                  <div className="camera-menu-head">3D Camera Angle</div>
                  {activeCameraOptions.map((cam) => {
                    const isSelected = snapshot.cameraMode === cam.id;
                    return (
                      <button
                        key={cam.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={isSelected}
                        data-cam-option={cam.id}
                        className={`camera-menu-item${isSelected ? ' active' : ''}`}
                        onClick={() => handleSelectCameraMode(cam.id)}
                      >
                        <span className="camera-menu-name">{cam.label}</span>
                        <span className="camera-menu-short">{cam.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="top-bar-right">
          <button
            type="button"
            className={`top-action-btn${cardHidden ? ' active' : ''}`}
            id="btnHideCard"
            title="Show or Hide Profile Card (press H for full Cinema Mode)"
            aria-pressed={cardHidden}
            onClick={() => setCardHidden((prev) => !prev)}
          >
            {cardHidden ? 'Show Card' : 'Hide Card'}
          </button>

          <button
            type="button"
            className={`top-action-btn${snapshot.transcriptOpen ? ' active' : ''}`}
            id="btnTranscript"
            title="Open Synced Lyrics Transcript"
          >
            Lyrics
          </button>

          <button
            type="button"
            className={`top-action-btn${archiveOpen ? ' active' : ''}`}
            id="btnNeoArchive"
            title="Open NEODITRONIX Cast & Keepsake Archive"
            aria-expanded={archiveOpen}
            onClick={() => {
              setActivePopover('none');
              setReviewsOpen(false);
              setArchiveOpen((prev) => !prev);
            }}
          >
            Archive
          </button>

          <button
            type="button"
            className={`top-action-btn${reviewsOpen ? ' active' : ''}`}
            id="btnReviews"
            title="Đánh giá & Bình luận của người xem"
            aria-expanded={reviewsOpen}
            aria-controls="reviewsDrawer"
            onClick={() => {
              setActivePopover('none');
              setArchiveOpen(false);
              setReviewsOpen((prev) => !prev);
            }}
          >
            {reviewsCount !== null && reviewsCount > 0 ? `Reviews (${reviewsCount})` : 'Reviews'}
          </button>

          <PWAInstallButton variant="compact" />
        </div>
      </header>

      {/* Episode Guide & Hierarchical Story Scene Tree Popover */}
      <EpisodeStoryTreePopover
        open={episodesPopoverOpen && !snapshot.gateOpen}
        onClose={() => setActivePopover('none')}
        activeTrackId={snapshot.trackId}
        activeBeatId={snapshot.beatId}
        activeStageMode={snapshot.stageMode}
        onSelectTrack={handleSelectEpisode}
        onJumpToScene={handleJumpToScene}
      />

      {/* Optical Filter Studio Popover anchored cleanly above bottom transport bar */}
      <OpticalFilterPopover
        open={filterPopoverOpen && !snapshot.gateOpen}
        onClose={() => setActivePopover('none')}
        filterMode={snapshot.filterMode}
        effectiveFilter={snapshot.effectiveFilter}
        trackId={snapshot.trackId}
        opticalSettings={opticalSettings}
        onSelectFilter={handleSelectFilterMode}
        onChangeOpticalSettings={handleChangeOpticalSettings}
      />

      {/* 3D Spatial Audio & Custom 2 SFX Studio Popover anchored cleanly above bottom transport bar */}
      <SpatialAudioPopover
        open={audioPopoverOpen && !snapshot.gateOpen}
        onClose={() => setActivePopover('none')}
        trackId={snapshot.trackId}
        settings={audioSettings}
        onChangeSettings={handleChangeAudioSettings}
        onTestSpatial={handleTestSpatialAudio}
      />

      {/* Audio Custom Speed Studio Popover anchored cleanly above bottom transport bar */}
      <AudioSpeedPopover
        open={speedPopoverOpen && !snapshot.gateOpen}
        onClose={() => setActivePopover('none')}
        trackId={snapshot.trackId}
        settings={audioSettings}
        onChangeSettings={handleChangeAudioSettings}
      />

      {/* Cinema Snapshot / Poster Export Studio Popover */}
      <CinemaSnapshotPopover
        open={snapshotPopoverOpen && !snapshot.gateOpen}
        onClose={() => setActivePopover('none')}
        stageMode={snapshot.stageMode}
        episodeLabel={`${activeEpisodeMeta.code} · ${activeEpisodeMeta.title}`}
        locationLabel={snapshot.locationLabel}
        timeLabel={formatSceneClock(snapshot.lyricTime || 0)}
        onRequestPreview={handleRequestSnapshotPreview}
        onDownloadSnapshot={handleDownloadSnapshot}
      />

      {/* Always-mounted Cinema Tuning & Preferences Popover (preserves native engine bindings) */}
      <div
        ref={prefsPopoverRef}
        id="cinemaPrefsPopover"
        className={`cinema-popover prefs-studio-popover${
          prefsPopoverOpen && !snapshot.gateOpen ? ' is-open' : ''
        }`}
        role="dialog"
        aria-label="Cinema Tuning and Preferences"
        aria-hidden={!(prefsPopoverOpen && !snapshot.gateOpen)}
      >
        <div className="prefs-studio-head">
          <div>
            <div className="filter-studio-title">Cinema Tuning</div>
            <div className="filter-studio-sub">Subtitles, performance, sync &amp; motion</div>
          </div>
          <button
            type="button"
            className="filter-studio-close"
            onClick={() => setActivePopover('none')}
            aria-label="Close Cinema Tuning"
          >
            ✕
          </button>
        </div>

        {/* Mobile-only quick actions promoted out of the bottom dock so mobile thumb controls stay spacious */}
        <div className="prefs-mobile-workspace" role="group" aria-label="Quick Workspace Actions">
          <button
            type="button"
            className={`prefs-chip-btn${archiveOpen ? ' active' : ''}`}
            aria-expanded={archiveOpen}
            onClick={() => {
              setActivePopover('none');
              setReviewsOpen(false);
              setArchiveOpen((prev) => !prev);
            }}
          >
            Archive
          </button>
          <button
            type="button"
            className={`prefs-chip-btn${reviewsOpen ? ' active' : ''}`}
            id="btnReviewsMobileSheet"
            aria-expanded={reviewsOpen}
            aria-controls="reviewsDrawer"
            onClick={() => {
              setActivePopover('none');
              setArchiveOpen(false);
              setReviewsOpen((prev) => !prev);
            }}
          >
            {reviewsCount !== null && reviewsCount > 0 ? `★ Reviews (${reviewsCount})` : '★ Reviews'}
          </button>
          <button
            type="button"
            className={`prefs-chip-btn${snapshotPopoverOpen ? ' active' : ''}`}
            aria-expanded={snapshotPopoverOpen}
            aria-controls="cinemaSnapshotPopover"
            onClick={() => setActivePopover('snapshot')}
          >
            Snapshot
          </button>
        </div>

        <div className="prefs-rows">
          <div className="prefs-row">
            <span className="prefs-row-label">Subtitles</span>
            <button
              type="button"
              className={`prefs-ctrl-btn${subLang === 'vi' ? ' active' : ''}`}
              id="btnSubLang"
              data-testid="btn-sub-lang"
              title="Switch Subtitle Translation Language (Vietnamese / English)"
              onClick={handleToggleSubLang}
            >
              {subLang === 'vi' ? 'Vietnamese (VI)' : 'English (EN)'}
            </button>
          </div>

          <div className="prefs-row prefs-row-stack">
            <div className="prefs-row-head">
              <span className="prefs-row-label">Performance</span>
              <span className="prefs-row-meta">
                {qualityPref === 'auto' ? `Auto · ${qualityProfile.effective}` : qualityProfile.effective}
              </span>
            </div>
            <div
              className="prefs-quality-seg"
              role="radiogroup"
              aria-label="Performance Quality Preset"
              id="btnQuality"
              data-testid="btn-quality"
            >
              {QUALITY_PRESET_OPTIONS.map((opt) => {
                const isSelected = qualityPref === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    data-quality-option={opt.id}
                    className={`prefs-quality-btn${isSelected ? ' active' : ''}`}
                    title={opt.hint}
                    onClick={() => handleSelectQuality(opt.id)}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="prefs-row">
            <span className="prefs-row-label">Auto-Playlist</span>
            <div className="dock-gyro-group">
              <button
                type="button"
                className={`prefs-ctrl-btn${autoPlaylist ? ' active' : ''}`}
                id="btnAutoPlaylist"
                data-testid="btn-auto-playlist"
                aria-pressed={autoPlaylist}
                title="Automatically advance within the active pack (Story Pack or Custom Pack — never mixed)"
                onClick={handleToggleAutoPlaylist}
              >
                {autoPlaylist ? 'Loop Pack' : 'Single / Canon'}
              </button>
              <button
                type="button"
                className="prefs-ctrl-btn icon-only"
                id="btnNextReel"
                title="Switch to Next Reel in current pack (N)"
                aria-label="Next Episode Reel in Pack"
                onClick={handleNextReel}
              >
                ⏭
              </button>
            </div>
          </div>

          <div className="prefs-row">
            <span className="prefs-row-label">Lyric Sync Offset</span>
            <div className="dock-offset" title="Fine sync offset (±0.1s; click value to reset)">
              <button
                type="button"
                className="dock-off-btn"
                id="btnOffMinus"
                aria-label="Shift -0.1s"
              >
                −
              </button>
              <span className="dock-off-val" id="offVal" role="button" tabIndex={0}>
                0.0s
              </span>
              <button
                type="button"
                className="dock-off-btn"
                id="btnOffPlus"
                aria-label="Shift +0.1s"
              >
                +
              </button>
            </div>
          </div>

          <div className="prefs-row">
            <span className="prefs-row-label">3D Parallax</span>
            <div className="dock-gyro-group">
              <button
                type="button"
                className="prefs-ctrl-btn"
                id="btnGyro"
                title="Toggle 3D Parallax / Mobile Gyroscope"
              >
                3d: mouse
              </button>
              <button
                type="button"
                className="prefs-ctrl-btn icon-only"
                id="btnZero"
                title="Recalibrate Rest Angle"
                aria-label="Recenter 3D Gyro"
              >
                ⌖
              </button>
            </div>
          </div>

          <div className="prefs-row">
            <span className="prefs-row-label">Typography Layer</span>
            <div className="dock-gyro-group">
              <button
                type="button"
                className="prefs-ctrl-btn"
                id="btnToggleText"
                title="Toggle JIZURA Kinetic Lyrics Overlay (T)"
                aria-pressed="false"
              >
                Hide Text
              </button>
              <button
                type="button"
                className="prefs-ctrl-btn icon-only"
                id="btnSeed"
                title="Re-seed Kinetic Typography Layout (R)"
                aria-label="Shuffle JIZURA Seed"
              >
                ↻
              </button>
            </div>
          </div>

          <PWAInstallButton
            variant="settings"
            onActionComplete={() => setActivePopover('none')}
          />
        </div>
      </div>

      {/* Lean, Sculptural Bottom Transport Bar — strictly playback, scrubber, volume & studio panels */}
      <aside className="bottom-dock" aria-label="Playback and Cinema Studio Controls">
        <canvas
          id="dockSpectrumCanvas"
          className="dock-spectrum-canvas"
          width={720}
          height={32}
          aria-hidden="true"
        />

        <MiniPixelCompanion
          playing={snapshot.playing}
          act={snapshot.act}
          drawerOpen={archiveOpen || snapshot.transcriptOpen || reviewsOpen}
          hidden={snapshot.gateOpen || activePopover !== 'none'}
          beatId={snapshot.beatId}
          trackId={snapshot.trackId}
          bass={snapshot.bass}
        />

        <button
          type="button"
          className="dock-play"
          id="btnPlay"
          title="Play / Pause (Space)"
          aria-label="Play or Pause"
        >
          ▶
        </button>

        <div className="dock-vol-group" title="Volume / Mute (M)">
          <button
            type="button"
            className="dock-icon-btn"
            id="btnMute"
            aria-label="Mute or Unmute"
          >
            ♪
          </button>
          <input
            type="range"
            className="dock-vol-slider"
            id="volSlider"
            min={0}
            max={100}
            defaultValue={86}
            aria-label="Volume"
          />
        </div>

        <div
          className="dock-scrub"
          id="scrubBar"
          role="slider"
          aria-label="Seek timeline"
          aria-valuemin={0}
          aria-valuemax={219}
          aria-valuenow={0}
          tabIndex={0}
          onPointerMove={(e) => {
            updateScrubPreviewFromClientX(e.clientX, e.currentTarget.getBoundingClientRect());
          }}
          onPointerDown={(e) => {
            updateScrubPreviewFromClientX(e.clientX, e.currentTarget.getBoundingClientRect());
          }}
          onPointerUp={() => setScrubPreview(null)}
          onPointerLeave={() => setScrubPreview(null)}
          onPointerCancel={() => setScrubPreview(null)}
        >
          {scrubPreview && !snapshot.gateOpen ? (
            <div
              className="scrub-preview-card"
              style={{
                left: `clamp(80px, ${scrubPreview.pct.toFixed(2)}%, calc(100% - 80px))`,
              }}
              aria-hidden="true"
            >
              <div className="scrub-preview-thumb-wrap">
                <img
                  src={scrubPreview.previewImageUrl}
                  alt=""
                  className={`scrub-preview-thumb${scrubPreview.isPixelArt ? ' is-pixel' : ''}`}
                  decoding="async"
                  referrerPolicy="no-referrer"
                />
                <span className="scrub-preview-time">{scrubPreview.timeLabel}</span>
              </div>
              <div className="scrub-preview-meta">
                <div className="scrub-preview-loc">{scrubPreview.locationLabel}</div>
                <div className="scrub-preview-tag">{scrubPreview.chapterTag}</div>
              </div>
            </div>
          ) : null}

          <div className="dock-scrub-rail" id="scrubRail">
            <div className="dock-scrub-buf" id="scrubBuf" />
            <div className="dock-scrub-fill" id="scrubFill" />
            {timelineSceneTicks.map((tick) => (
              <span
                key={tick.id}
                className="scrub-scene-tick"
                style={{ left: `${tick.pct.toFixed(2)}%` }}
                aria-hidden="true"
              />
            ))}
            <div className="dock-scrub-dot" id="scrubDot" />
          </div>
        </div>

        <span className="dock-time">
          <b id="timeCur">00:00</b> / <span id="timeDur">03:39</span>
        </span>

        <span className="dock-sep" aria-hidden="true" />

        <div className="dock-studio-group">
          <button
            type="button"
            className={`dock-studio-btn dock-speed-btn${
              speedPopoverOpen ||
              Math.abs((audioSettings.playbackSpeed ?? 1) - 1.0) >= 0.006 ||
              audioSettings.preservePitch === false
                ? ' active'
                : ''
            }`}
            id="btnSpeedStudio"
            data-testid="btn-speed-studio"
            aria-expanded={speedPopoverOpen}
            aria-controls="audioSpeedStudio"
            onClick={() => setActivePopover((prev) => toggleHudPopover(prev, 'speed'))}
            title="Audio Custom Speed (0.50x – 2.00x · Pitch Lock / Vinyl Pitch)"
          >
            {formatPlaybackSpeed(audioSettings.playbackSpeed ?? 1.0)}
          </button>

          <button
            type="button"
            className={`dock-studio-btn${
              filterPopoverOpen || snapshot.filterMode !== 'auto' ? ' active' : ''
            }`}
            id="btnFilter"
            data-react-managed="1"
            aria-expanded={filterPopoverOpen}
            aria-controls="opticalFilterStudio"
            onClick={() => setActivePopover((prev) => toggleHudPopover(prev, 'filter'))}
            title="Open Optical Film Grading Studio (↑ / ↓ to quick-cycle)"
          >
            <span className="hud-label-full">{formatFilterTriggerLabel(snapshot.filterMode)}</span>
            <span className="hud-label-short">Look</span>
          </button>

          <button
            type="button"
            className={`dock-studio-btn${
              audioPopoverOpen ||
              audioSettings.bypass ||
              (audioSettings.preset !== 'cinema3d' && audioSettings.preset !== 'flat')
                ? ' active'
                : ''
            }`}
            id="btnAudioStudio"
            aria-expanded={audioPopoverOpen}
            aria-controls="spatialAudioStudio"
            onClick={() => setActivePopover((prev) => toggleHudPopover(prev, 'audio'))}
            title="Open 3D Spatial Audio & Ep.Custom 2 SFX Studio"
          >
            <span className="hud-label-full">{formatAudioTriggerLabel(audioSettings)}</span>
            <span className="hud-label-short">Audio</span>
          </button>

          <button
            type="button"
            className={`dock-studio-btn dock-mobile-only${cardHidden ? ' active' : ''}`}
            aria-pressed={cardHidden}
            aria-label={cardHidden ? 'Show Profile Card' : 'Hide Profile Card'}
            onClick={() => setCardHidden((prev) => !prev)}
          >
            Card
          </button>

          <button
            type="button"
            className={`dock-studio-btn dock-mobile-only${snapshot.transcriptOpen ? ' active' : ''}`}
            aria-label="Open Synced Lyrics Transcript"
            onClick={() => {
              setActivePopover('none');
              document.getElementById('btnTranscript')?.click();
            }}
          >
            Lyrics
          </button>

          <button
            type="button"
            className={`dock-studio-btn dock-mobile-only dock-mobile-overflow${archiveOpen ? ' active' : ''}`}
            aria-expanded={archiveOpen}
            aria-label="Open NEODITRONIX Cast and Keepsake Archive"
            onClick={() => {
              setActivePopover('none');
              setReviewsOpen(false);
              setArchiveOpen((prev) => !prev);
            }}
          >
            Archive
          </button>

          <button
            type="button"
            className={`dock-studio-btn icon-only dock-mobile-only dock-mobile-overflow${reviewsOpen ? ' active' : ''}`}
            id="btnReviewsMobile"
            aria-expanded={reviewsOpen}
            aria-controls="reviewsDrawer"
            aria-label="Mở bảng Đánh giá và Bình luận"
            title="Đánh giá & Bình luận"
            onClick={() => {
              setActivePopover('none');
              setArchiveOpen(false);
              setReviewsOpen((prev) => !prev);
            }}
          >
            ★
          </button>

          <button
            type="button"
            className={`dock-studio-btn icon-only dock-mobile-overflow${snapshotPopoverOpen ? ' active' : ''}`}
            id="btnSnapshot"
            aria-expanded={snapshotPopoverOpen}
            aria-controls="cinemaSnapshotPopover"
            aria-label="Capture Cinema Snapshot or Poster"
            title="Cinema Snapshot · Save 16:9, 9:16 or Polaroid PNG (P)"
            onClick={() => setActivePopover((prev) => toggleHudPopover(prev, 'snapshot'))}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
          </button>

          <button
            type="button"
            className={`dock-studio-btn icon-only${
              prefsPopoverOpen || archiveOpen || reviewsOpen || snapshotPopoverOpen ? ' active' : ''
            }`}
            id="btnStudioPrefs"
            aria-expanded={prefsPopoverOpen}
            aria-controls="cinemaPrefsPopover"
            aria-label="Cinema Tuning, Archive, Reviews and Snapshot"
            title="Cinema Tuning · Subtitles, Quality, Auto-Playlist & 3D Motion"
            onClick={() => setActivePopover((prev) => toggleHudPopover(prev, 'prefs'))}
          >
            ⚙
          </button>
        </div>
      </aside>
      <div className="cinema-toast" id="cinemaToast" aria-live="polite" />

      {/* Slide-Over Transcript Drawer */}
      <div className="drawer-backdrop" id="drawerBackdrop" aria-hidden="true" />
      <aside
        className="transcript-drawer"
        id="transcriptDrawer"
        aria-label="Synced Lyrics Transcript"
        aria-hidden="true"
      >
        <div className="drawer-head">
          <div>
            <div className="drawer-title" id="transcriptTitle">
              merry go round — transcript
            </div>
            <div className="drawer-sub" id="transcriptSub">
              log() feat. 初音ミク · click any line to seek
            </div>
          </div>
          <button
            type="button"
            className="drawer-close"
            id="btnDrawerClose"
            aria-label="Close Transcript"
          >
            ✕
          </button>
        </div>
        <div className="drawer-pack-tabs" role="tablist" aria-label="Episode Pack">
          {EPISODE_PACKS.map((pack) => {
            const isSelected = pack.id === drawerPack;
            const packCount = getPlaylistOrderForPack(pack.id).length;
            return (
              <button
                key={pack.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                data-drawer-pack={pack.id}
                className={`drawer-pack-tab${isSelected ? ' active' : ''}`}
                onClick={() => setDrawerPack(pack.id)}
              >
                <span>{pack.label}</span>
                <span className="drawer-pack-count">{packCount}</span>
              </button>
            );
          })}
        </div>
        <div
          className="drawer-track-tabs"
          role="tablist"
          aria-label={drawerPack === 'story' ? 'Story Pack Soundtracks' : 'Custom Pack Soundtracks'}
          data-active-pack={drawerPack}
        >
          <button
            type="button"
            role="tab"
            className="drawer-track-btn active"
            id="btnDrawerTrackCarousel"
            data-track-tab="carousel"
            data-track-pack="story"
            aria-selected="true"
            hidden={drawerPack !== 'story'}
          >
            Ch.0 · Merry Go Round
          </button>
          <button
            type="button"
            role="tab"
            className="drawer-track-btn"
            id="btnDrawerTrackHuntress"
            data-track-tab="huntress"
            data-track-pack="story"
            aria-selected="false"
            hidden={drawerPack !== 'story'}
          >
            Ep.1 · Huntress
          </button>
          <button
            type="button"
            role="tab"
            className="drawer-track-btn"
            id="btnDrawerTrackCustom"
            data-track-tab="custom"
            data-track-pack="custom"
            aria-selected="false"
            hidden={drawerPack !== 'custom'}
          >
            Ep.Custom · Hypertrance
          </button>
          <button
            type="button"
            role="tab"
            className="drawer-track-btn"
            id="btnDrawerTrackCustom2"
            data-track-tab="custom2"
            data-track-pack="custom"
            aria-selected="false"
            hidden={drawerPack !== 'custom'}
          >
            Ep.Custom 2 · Ethereal Winter
          </button>
          <button
            type="button"
            role="tab"
            className="drawer-track-btn"
            id="btnDrawerTrackCustom3"
            data-track-tab="custom3"
            data-track-pack="custom"
            aria-selected="false"
            hidden={drawerPack !== 'custom'}
          >
            Ep.Custom 3 · Binary Data
          </button>
          <button
            type="button"
            role="tab"
            className="drawer-track-btn"
            id="btnDrawerTrackCustom4"
            data-track-tab="custom4"
            data-track-pack="custom"
            aria-selected="false"
            hidden={drawerPack !== 'custom'}
          >
            Ep.Custom 4 · Intro to Ruin
          </button>
          <button
            type="button"
            role="tab"
            className="drawer-track-btn"
            id="btnDrawerTrackCustom5"
            data-track-tab="custom5"
            data-track-pack="custom"
            aria-selected="false"
            hidden={drawerPack !== 'custom'}
          >
            Ep.Custom 5 · for.loop
          </button>
          <button
            type="button"
            role="tab"
            className="drawer-track-btn"
            id="btnDrawerTrackCustom6"
            data-track-tab="custom6"
            data-track-pack="custom"
            aria-selected="false"
            hidden={drawerPack !== 'custom'}
          >
            Ep.Custom 6 · Looking for Edge of Ground
          </button>
        </div>
        <div className="drawer-scene-strip" aria-label="Story Diorama Scenes">
          <div className="drawer-scene-strip-head">
            <span>story scenes</span>
            <span>{activeTrackBeats.length} locations</span>
          </div>
          <div className="drawer-scene-chips" role="list">
            {activeTrackBeats.map((beat, idx) => {
              const isActive = snapshot.beatId === beat.id;
              return (
                <button
                  key={beat.id}
                  type="button"
                  role="listitem"
                  className={`drawer-scene-chip${isActive ? ' active' : ''}`}
                  data-scene-beat={beat.id}
                  aria-current={isActive ? 'true' : undefined}
                  onClick={() => handleJumpToScene(beat.startSec)}
                  title={`${beat.chapterTag} · ${beat.locationLabel} (${formatSceneClock(beat.startSec)})`}
                >
                  <span className="drawer-scene-num">{String(idx + 1).padStart(2, '0')}</span>
                  <span className="drawer-scene-name">{beat.locationLabel}</span>
                  <span className="drawer-scene-time">{formatSceneClock(beat.startSec)}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="drawer-list" id="transcriptList" />
      </aside>

      {/* Cast Standees & Chibi Stickers Slide-Over Drawer */}
      <NeoArchiveDrawer
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        pinnedChibiId={pinnedChibiId}
        onPinChibi={handlePinChibi}
        subLang={subLang}
        activeTrackId={snapshot.trackId}
        onJumpToCustom3Time={(sec) => {
          const alreadyCustom3 = snapshot.trackId === 'custom3';
          if (!alreadyCustom3) {
            engineHandleRef.current?.switchTrackById('custom3');
          }
          window.setTimeout(
            () => engineHandleRef.current?.seekToTime(sec),
            alreadyCustom3 ? 0 : 120,
          );
          setArchiveOpen(false);
        }}
      />

      {/* Visitor Ratings & Comments Guestbook Drawer (PHP / MySQL / JSON API) */}
      <ReviewsDrawer
        open={reviewsOpen}
        activeTrackId={snapshot.trackId}
        onClose={() => setReviewsOpen(false)}
        onCountChange={setReviewsCount}
      />

      {/* Mobile Stage Horizontal Episode Swipe Preview Pill */}
      {stageSwipePreview ? (
        <div
          className="mobile-swipe-pill"
          data-side={stageSwipePreview.direction}
          data-ready={stageSwipePreview.ready ? '1' : '0'}
          role="status"
          aria-live="polite"
        >
          <span className="mobile-swipe-arrow" aria-hidden="true">
            {stageSwipePreview.direction === 'prev' ? '←' : '→'}
          </span>
          <span className="mobile-swipe-copy">
            <span className="mobile-swipe-kicker">
              {stageSwipePreview.ready
                ? 'Release to switch'
                : stageSwipePreview.direction === 'prev'
                  ? 'Previous episode'
                  : 'Next episode'}
            </span>
            <span className="mobile-swipe-title">
              {stageSwipePreview.code} · {stageSwipePreview.title}
            </span>
          </span>
        </div>
      ) : null}

      {/* Mobile Double-Tap Edge ±10s Seek Ripple Badge */}
      {edgeSeekFlash ? (
        <div
          className="mobile-seek-flash"
          data-side={edgeSeekFlash.side}
          role="status"
          aria-live="polite"
        >
          {edgeSeekFlash.label}
        </div>
      ) : null}

      {/* Offline Status Pill (auto-appears only when network drops) */}
      <OfflineIndicator />

      {/* Pure Native Audio Element */}
      <audio id="audio" preload="metadata" playsInline />
    </>
  );
}
