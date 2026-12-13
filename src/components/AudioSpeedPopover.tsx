import { useEffect, useRef } from 'react';
import type { CinemaTrackId } from '../cinema/neoStory';
import {
  AUDIO_SPEED_MAX,
  AUDIO_SPEED_MIN,
  AUDIO_SPEED_PRESETS,
  computeEffectiveBpm,
  formatPlaybackSpeed,
  sanitizePlaybackSpeed,
  stepPlaybackSpeed,
  type SpatialAudioSettings,
} from '../cinema/spatialAudioEngine';

export interface AudioSpeedPopoverProps {
  open: boolean;
  onClose: () => void;
  trackId: CinemaTrackId;
  settings: SpatialAudioSettings;
  onChangeSettings: (
    next: SpatialAudioSettings | ((prev: SpatialAudioSettings) => SpatialAudioSettings),
  ) => void;
}

const TRACK_BASE_BPM: Partial<Record<CinemaTrackId, number>> = {
  carousel: 132,
  huntress: 146,
  custom: 175,
  custom2: 142,
  custom3: 210,
  custom4: 180,
  custom5: 165,
  custom6: 192,
};

export function AudioSpeedPopover({
  open,
  onClose,
  trackId,
  settings,
  onChangeSettings,
}: AudioSpeedPopoverProps) {
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) return;
      if (target.closest('#btnSpeedStudio')) return;
      onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, [open, onClose]);

  if (!open) return null;

  const speed = sanitizePlaybackSpeed(settings.playbackSpeed);
  const preservePitch = settings.preservePitch !== false;
  const baseBpm = TRACK_BASE_BPM[trackId] ?? 0;
  const effectiveBpm = baseBpm > 0 ? computeEffectiveBpm(baseBpm, speed) : 0;
  const isDefault = Math.abs(speed - 1.0) < 0.005 && preservePitch;

  const updateSpeed = (nextSpeed: number) => {
    const cleanSpeed = sanitizePlaybackSpeed(nextSpeed);
    onChangeSettings((prev) => ({
      ...prev,
      playbackSpeed: cleanSpeed,
    }));
  };

  const updatePitch = (keepPitch: boolean) => {
    onChangeSettings((prev) => ({
      ...prev,
      preservePitch: keepPitch,
    }));
  };

  return (
    <div
      ref={popoverRef}
      id="audioSpeedStudio"
      className="filter-studio-popover audio-speed-popover"
      role="dialog"
      aria-label="Audio Custom Speed Studio"
      data-testid="audio-speed-popover"
    >
      <div className="filter-studio-head">
        <div className="filter-studio-title-wrap">
          <div className="filter-studio-title">audio custom speed</div>
          <div className="filter-studio-sub">
            {effectiveBpm > 0 ? `${effectiveBpm} bpm · ` : ''}
            {preservePitch ? 'original pitch lock' : 'tape / vinyl pitch shift'}
          </div>
        </div>
        <div className="filter-studio-head-actions">
          <button
            type="button"
            className="filter-studio-reset"
            disabled={isDefault}
            onClick={() =>
              onChangeSettings((prev) => ({
                ...prev,
                playbackSpeed: 1.0,
                preservePitch: true,
              }))
            }
            title="Reset Audio Speed to 1.00x Original Pitch"
          >
            reset
          </button>
          <button
            type="button"
            className="filter-studio-close"
            onClick={onClose}
            aria-label="Close Audio Custom Speed"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="speed-stepper-row">
        <button
          type="button"
          className="speed-step-btn"
          data-testid="btn-speed-down"
          disabled={speed <= AUDIO_SPEED_MIN + 0.001}
          onClick={() => updateSpeed(stepPlaybackSpeed(speed, -0.05))}
          aria-label="Decrease speed by 0.05x"
          title="-0.05x"
        >
          −
        </button>

        <input
          id="audioSpeedRange"
          className="filter-slider-input speed-slider-input"
          type="range"
          min={Math.round(AUDIO_SPEED_MIN * 100)}
          max={Math.round(AUDIO_SPEED_MAX * 100)}
          step={1}
          value={Math.round(speed * 100)}
          aria-label="Custom Audio Playback Speed"
          onChange={(e) => updateSpeed(Number(e.target.value) / 100)}
        />

        <button
          type="button"
          className="speed-step-btn"
          data-testid="btn-speed-up"
          disabled={speed >= AUDIO_SPEED_MAX - 0.001}
          onClick={() => updateSpeed(stepPlaybackSpeed(speed, 0.05))}
          aria-label="Increase speed by 0.05x"
          title="+0.05x"
        >
          +
        </button>

        <span className="speed-readout" data-testid="speed-readout">
          {formatPlaybackSpeed(speed, true)}
        </span>
      </div>

      <div className="speed-preset-grid" role="group" aria-label="Quick Audio Speed Presets">
        {AUDIO_SPEED_PRESETS.map((preset) => {
          const isSelected = Math.abs(speed - preset) < 0.006;
          return (
            <button
              key={preset}
              type="button"
              className={`speed-preset-btn${isSelected ? ' active' : ''}`}
              data-speed-preset={preset}
              aria-pressed={isSelected}
              onClick={() => updateSpeed(preset)}
            >
              {formatPlaybackSpeed(preset)}
            </button>
          );
        })}
      </div>

      <div className="filter-toggle-row speed-pitch-row" role="group" aria-label="Audio Pitch Behavior">
        <button
          type="button"
          className={`filter-toggle-btn${preservePitch ? ' active' : ''}`}
          data-testid="btn-pitch-lock"
          aria-pressed={preservePitch}
          onClick={() => updatePitch(true)}
          title="Keep original vocal & instrument key at any playback speed"
        >
          <span className="filter-toggle-dot" aria-hidden="true" />
          pitch lock
        </button>
        <button
          type="button"
          className={`filter-toggle-btn${!preservePitch ? ' active' : ''}`}
          data-testid="btn-pitch-vinyl"
          aria-pressed={!preservePitch}
          onClick={() => updatePitch(false)}
          title="Shift pitch naturally with speed (Slowed + Reverb / Nightcore)"
        >
          <span className="filter-toggle-dot" aria-hidden="true" />
          tape / vinyl pitch
        </button>
      </div>
    </div>
  );
}
