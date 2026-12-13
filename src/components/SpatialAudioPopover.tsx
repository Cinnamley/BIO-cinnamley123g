import { useEffect, useRef } from 'react';
import type { CinemaTrackId } from '../cinema/neoStory';
import {
  applyAudioPresetToSettings,
  DEFAULT_SPATIAL_AUDIO_SETTINGS,
  getAudioPresetSpec,
  SPATIAL_AUDIO_PRESETS,
  type SpatialAudioPresetId,
  type SpatialAudioSettings,
} from '../cinema/spatialAudioEngine';

export interface SpatialAudioPopoverProps {
  open: boolean;
  onClose: () => void;
  trackId: CinemaTrackId;
  settings: SpatialAudioSettings;
  onChangeSettings: (next: SpatialAudioSettings) => void;
  onTestSpatial: () => void;
}

function formatDb(val: number): string {
  const rounded = Math.round(val * 2) / 2;
  if (Math.abs(rounded) < 0.05) return '0 dB';
  const sign = rounded > 0 ? '+' : '';
  return `${sign}${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)} dB`;
}

export function SpatialAudioPopover({
  open,
  onClose,
  trackId,
  settings,
  onChangeSettings,
  onTestSpatial,
}: SpatialAudioPopoverProps) {
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    if (!open) return;
    const clearBypass = () => {
      if (settingsRef.current.bypass) {
        onChangeSettings({ ...settingsRef.current, bypass: false });
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        clearBypass();
        onClose();
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) return;
      if (target.closest('#btnAudioStudio')) return;
      clearBypass();
      onClose();
    };
    const onPointerUp = () => clearBypass();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      clearBypass();
    };
  }, [open, onClose, onChangeSettings]);

  if (!open) return null;

  const activePreset = getAudioPresetSpec(settings.preset);
  const isBypass = Boolean(settings.bypass);
  const spacePct = Math.round(settings.spaceDepth * 100);
  const sfxPct = Math.round(settings.sfxLevel * 100);

  const isDefault =
    settings.preset === DEFAULT_SPATIAL_AUDIO_SETTINGS.preset &&
    Math.abs(settings.spaceDepth - DEFAULT_SPATIAL_AUDIO_SETTINGS.spaceDepth) < 0.01 &&
    Math.abs(settings.bassDb - DEFAULT_SPATIAL_AUDIO_SETTINGS.bassDb) < 0.05 &&
    Math.abs(settings.presenceDb - DEFAULT_SPATIAL_AUDIO_SETTINGS.presenceDb) < 0.05 &&
    Math.abs(settings.airDb - DEFAULT_SPATIAL_AUDIO_SETTINGS.airDb) < 0.05 &&
    settings.headTracking === DEFAULT_SPATIAL_AUDIO_SETTINGS.headTracking &&
    settings.sfxEnabled === DEFAULT_SPATIAL_AUDIO_SETTINGS.sfxEnabled &&
    Math.abs(settings.sfxLevel - DEFAULT_SPATIAL_AUDIO_SETTINGS.sfxLevel) < 0.01;

  const patchSettings = (patch: Partial<SpatialAudioSettings>) => {
    onChangeSettings({
      ...settings,
      bypass: false,
      ...patch,
    });
  };

  const setBypass = (nextBypass: boolean) => {
    if (Boolean(settings.bypass) === nextBypass) return;
    onChangeSettings({
      ...settings,
      bypass: nextBypass,
    });
  };

  const handleSelectPreset = (presetId: SpatialAudioPresetId) => {
    onChangeSettings(applyAudioPresetToSettings(settings, presetId));
  };

  return (
    <div
      ref={popoverRef}
      id="spatialAudioStudio"
      className="filter-studio-popover audio-studio-popover"
      role="dialog"
      aria-label="3D Spatial Audio and SFX Studio"
    >
      <div className="filter-studio-head">
        <div className="filter-studio-title-wrap">
          <div className="filter-studio-title">3d spatial audio · sfx</div>
          <div className="filter-studio-sub">
            {isBypass
              ? 'comparing raw unprocessed master'
              : `${activePreset.label.toLowerCase()} — ${
                  trackId === 'custom2'
                    ? 'ep.2 orbital sfx armed'
                    : trackId === 'custom3'
                      ? 'ep.3 35mm shutter & tape sfx armed'
                      : activePreset.hint
                }`}
          </div>
        </div>
        <div className="filter-studio-head-actions">
          <button
            type="button"
            className={`filter-studio-compare${isBypass ? ' active' : ''}`}
            aria-pressed={isBypass}
            onPointerDown={() => setBypass(true)}
            onPointerUp={() => setBypass(false)}
            onPointerLeave={() => setBypass(false)}
            onKeyDown={(e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                setBypass(true);
              }
            }}
            onKeyUp={(e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                setBypass(false);
              }
            }}
            title="Hold to compare Raw Unprocessed vs 3D Spatial Audio"
          >
            {isBypass ? 'raw' : 'hold a/b'}
          </button>
          <button
            type="button"
            className="filter-studio-reset"
            disabled={isDefault}
            onClick={() =>
              onChangeSettings({
                ...DEFAULT_SPATIAL_AUDIO_SETTINGS,
                playbackSpeed: settings.playbackSpeed,
                preservePitch: settings.preservePitch,
                bypass: false,
              })
            }
            title="Reset 3D Spatial Audio & SFX to Cinema 3D defaults"
          >
            reset
          </button>
          <button
            type="button"
            className="filter-studio-close"
            onClick={onClose}
            aria-label="Close 3D Spatial Audio Studio"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="filter-studio-section-label">binaural stage presets · hrtf + mid/side</div>
      <div className="filter-studio-grid" role="group" aria-label="3D Spatial Audio Presets">
        {SPATIAL_AUDIO_PRESETS.map((preset) => {
          const isSelected = settings.preset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              className={`filter-preset-btn${isSelected ? ' active' : ''}`}
              data-audio-preset={preset.id}
              aria-pressed={isSelected}
              title={preset.hint}
              onClick={() => handleSelectPreset(preset.id)}
            >
              <span
                className="filter-preset-swatch"
                style={{
                  background: `linear-gradient(135deg, ${preset.swatchA}, ${preset.swatchB})`,
                }}
                aria-hidden="true"
              />
              <span className="filter-preset-label">{preset.label}</span>
            </button>
          );
        })}
      </div>

      <div className="filter-studio-controls">
        <label className="filter-slider-row" htmlFor="audioSpaceRange">
          <span className="filter-slider-label">3d space · stage</span>
          <input
            id="audioSpaceRange"
            className="filter-slider-input"
            type="range"
            min={0}
            max={140}
            step={1}
            value={spacePct}
            aria-label="3D Spatial Width and Observatory Depth"
            onChange={(e) => patchSettings({ spaceDepth: Number(e.target.value) / 100 })}
          />
          <span className="filter-slider-val">{spacePct}%</span>
        </label>

        <div className="filter-slider-grid">
          <label className="filter-slider-cell" htmlFor="audioBassRange">
            <span className="filter-slider-cell-head">
              <span className="filter-slider-label">sub bass · 72hz</span>
              <span className="filter-slider-val">{formatDb(settings.bassDb)}</span>
            </span>
            <input
              id="audioBassRange"
              className="filter-slider-input"
              type="range"
              min={-6}
              max={8}
              step={0.5}
              value={settings.bassDb}
              aria-label="Sub Bass Low Shelf Gain"
              onChange={(e) => patchSettings({ bassDb: Number(e.target.value) })}
            />
          </label>

          <label className="filter-slider-cell" htmlFor="audioPresenceRange">
            <span className="filter-slider-cell-head">
              <span className="filter-slider-label">vocal presence</span>
              <span className="filter-slider-val">{formatDb(settings.presenceDb)}</span>
            </span>
            <input
              id="audioPresenceRange"
              className="filter-slider-input"
              type="range"
              min={-4}
              max={5}
              step={0.5}
              value={settings.presenceDb}
              aria-label="Vocal Presence Mid Boost"
              onChange={(e) => patchSettings({ presenceDb: Number(e.target.value) })}
            />
          </label>

          <label className="filter-slider-cell" htmlFor="audioAirRange">
            <span className="filter-slider-cell-head">
              <span className="filter-slider-label">crystalline air</span>
              <span className="filter-slider-val">{formatDb(settings.airDb)}</span>
            </span>
            <input
              id="audioAirRange"
              className="filter-slider-input"
              type="range"
              min={-4}
              max={7}
              step={0.5}
              value={settings.airDb}
              aria-label="Crystalline Air High Shelf Gain"
              onChange={(e) => patchSettings({ airDb: Number(e.target.value) })}
            />
          </label>

          <label className="filter-slider-cell" htmlFor="audioSfxRange">
            <span className="filter-slider-cell-head">
              <span className="filter-slider-label">
                {trackId === 'custom3' ? '35mm & tape sfx' : 'cinema & ep.2 sfx'}
              </span>
              <span className="filter-slider-val">
                {settings.sfxEnabled ? `${sfxPct}%` : 'off'}
              </span>
            </span>
            <input
              id="audioSfxRange"
              className="filter-slider-input"
              type="range"
              min={0}
              max={150}
              step={1}
              value={sfxPct}
              disabled={!settings.sfxEnabled}
              aria-label="Cinema and Custom 2 SFX Level"
              onChange={(e) => patchSettings({ sfxLevel: Number(e.target.value) / 100 })}
            />
          </label>
        </div>

        <div
          className="filter-toggle-row filter-toggle-row-3"
          role="group"
          aria-label="3D Spatial Audio Controls"
        >
          <button
            type="button"
            className={`filter-toggle-btn${settings.headTracking ? ' active' : ''}`}
            aria-pressed={settings.headTracking}
            onClick={() => patchSettings({ headTracking: !settings.headTracking })}
            title="Track 3D camera parallax & orbit drag in binaural HRTF audio"
          >
            <span className="filter-toggle-dot" aria-hidden="true" />
            head track
          </button>
          <button
            type="button"
            className={`filter-toggle-btn${settings.sfxEnabled ? ' active' : ''}`}
            aria-pressed={settings.sfxEnabled}
            onClick={() => patchSettings({ sfxEnabled: !settings.sfxEnabled })}
            title="Toggle Ep.Custom 2 orbital SFX, Ep.Custom 3 35mm shutter/tape-brake SFX & cinema foley"
          >
            <span className="filter-toggle-dot" aria-hidden="true" />
            cinema sfx
          </button>
          <button
            type="button"
            className="filter-toggle-btn"
            onClick={onTestSpatial}
            title={
              trackId === 'custom2'
                ? 'Preview 3D Binaural Stage & Orbital Flyby SFX'
                : trackId === 'custom3'
                  ? 'Preview 3D Binaural Stage & 35mm Tape-Brake SFX'
                  : 'Preview 3D Binaural HRTF Spatial Chime Sweep'
            }
          >
            <span className="filter-toggle-dot" aria-hidden="true" />
            {trackId === 'custom2' || trackId === 'custom3' ? 'test 3d · sfx' : 'test 3d'}
          </button>
        </div>
      </div>
    </div>
  );
}
