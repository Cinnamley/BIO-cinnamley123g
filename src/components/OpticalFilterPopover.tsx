import { useEffect, useRef } from 'react';
import {
  DEFAULT_STORY_OPTICAL_SETTINGS,
  STORY_FILTER_PRESETS,
  type CinemaLetterboxMode,
  type StoryFilterMode,
  type StoryOpticalSettings,
} from '../cinema/storyDiorama';
import {
  BIO_CARD_FILTER_PRESETS,
  type BioCardFilterMode,
} from '../cinema/bioCardSync';
import type { CinemaTrackId } from '../cinema/neoStory';

export interface OpticalFilterPopoverProps {
  open: boolean;
  onClose: () => void;
  filterMode: StoryFilterMode;
  effectiveFilter: string;
  trackId: CinemaTrackId;
  opticalSettings: StoryOpticalSettings;
  onSelectFilter: (mode: StoryFilterMode) => void;
  onChangeOpticalSettings: (next: StoryOpticalSettings) => void;
}

const FILM_STOCK_PRESETS = STORY_FILTER_PRESETS.filter((p) => p.group === 'stock');
const MOOD_PRESETS = STORY_FILTER_PRESETS.filter((p) => p.group === 'mood');

function nextLetterboxMode(current: CinemaLetterboxMode): CinemaLetterboxMode {
  if (current === 'auto') return 'scope';
  if (current === 'scope') return 'off';
  return 'auto';
}

function formatLetterboxLabel(mode: CinemaLetterboxMode): string {
  if (mode === 'scope') return 'scope: 2.39';
  if (mode === 'off') return 'scope: off';
  return 'scope: auto';
}

export function OpticalFilterPopover({
  open,
  onClose,
  filterMode,
  effectiveFilter,
  trackId,
  opticalSettings,
  onSelectFilter,
  onChangeOpticalSettings,
}: OpticalFilterPopoverProps) {
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const settingsRef = useRef(opticalSettings);
  settingsRef.current = opticalSettings;

  useEffect(() => {
    if (!open) return;
    const clearBypass = () => {
      if (settingsRef.current.bypass) {
        onChangeOpticalSettings({ ...settingsRef.current, bypass: false });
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
      if (target.closest('#btnFilter') || target.closest('#btnBackFilterStudio')) return;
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
  }, [open, onClose, onChangeOpticalSettings]);

  if (!open) return null;

  const activePreset =
    STORY_FILTER_PRESETS.find((p) => p.id === filterMode) ?? STORY_FILTER_PRESETS[0];

  const halation = opticalSettings.halation ?? DEFAULT_STORY_OPTICAL_SETTINGS.halation;
  const grain = opticalSettings.grain ?? DEFAULT_STORY_OPTICAL_SETTINGS.grain;
  const warmth = opticalSettings.warmth ?? DEFAULT_STORY_OPTICAL_SETTINGS.warmth;
  const fade = opticalSettings.fade ?? DEFAULT_STORY_OPTICAL_SETTINGS.fade;
  const letterbox: CinemaLetterboxMode =
    opticalSettings.letterbox ?? DEFAULT_STORY_OPTICAL_SETTINGS.letterbox;
  const cardFilter: BioCardFilterMode =
    opticalSettings.cardFilter ?? DEFAULT_STORY_OPTICAL_SETTINGS.cardFilter ?? 'sync';
  const isBypass = Boolean(opticalSettings.bypass);

  const intensityPct = Math.round(opticalSettings.intensity * 100);
  const halationPct = Math.round(halation * 100);
  const grainPct = Math.round(grain * 100);
  const warmthPct = Math.round(warmth * 100);
  const fadePct = Math.round(fade * 100);

  const trackCaption =
    trackId === 'carousel'
      ? 'Ch.0 · Merry Go Round'
      : trackId === 'huntress'
        ? 'Ep.1 · Huntress'
        : trackId === 'custom'
          ? 'Ep.Custom · Hypertrance'
          : trackId === 'custom2'
            ? 'Ep.Custom 2 · Ethereal Winter'
            : trackId === 'custom3'
              ? 'Ep.Custom 3 · Binary Data'
              : trackId === 'custom4'
                ? 'Ep.Custom 4 · Intro to Ruin'
                : 'Ep.Custom 5 · for.loop';

  const isDefault =
    filterMode === 'auto' &&
    Math.abs(opticalSettings.intensity - DEFAULT_STORY_OPTICAL_SETTINGS.intensity) < 0.01 &&
    opticalSettings.enableGlow === DEFAULT_STORY_OPTICAL_SETTINGS.enableGlow &&
    opticalSettings.enableAnalog === DEFAULT_STORY_OPTICAL_SETTINGS.enableAnalog &&
    Math.abs(halation - DEFAULT_STORY_OPTICAL_SETTINGS.halation) < 0.01 &&
    Math.abs(grain - DEFAULT_STORY_OPTICAL_SETTINGS.grain) < 0.01 &&
    Math.abs(warmth - DEFAULT_STORY_OPTICAL_SETTINGS.warmth) < 0.01 &&
    Math.abs(fade - DEFAULT_STORY_OPTICAL_SETTINGS.fade) < 0.01 &&
    letterbox === DEFAULT_STORY_OPTICAL_SETTINGS.letterbox &&
    cardFilter === (DEFAULT_STORY_OPTICAL_SETTINGS.cardFilter ?? 'sync');

  const patchSettings = (patch: Partial<StoryOpticalSettings>) => {
    onChangeOpticalSettings({
      ...opticalSettings,
      halation,
      grain,
      warmth,
      fade,
      letterbox,
      cardFilter,
      bypass: false,
      ...patch,
    });
  };

  const setBypass = (nextBypass: boolean) => {
    if (Boolean(opticalSettings.bypass) === nextBypass) return;
    onChangeOpticalSettings({
      ...opticalSettings,
      halation,
      grain,
      warmth,
      fade,
      letterbox,
      cardFilter,
      bypass: nextBypass,
    });
  };

  return (
    <div
      ref={popoverRef}
      id="opticalFilterStudio"
      className="filter-studio-popover"
      role="dialog"
      aria-label="Optical Film Grading Studio"
    >
      <div className="filter-studio-head">
        <div className="filter-studio-title-wrap">
          <div className="filter-studio-title">optical film grading</div>
          <div className="filter-studio-sub">
            {isBypass
              ? 'comparing raw ungraded frame'
              : `${trackCaption} · ${
                  filterMode === 'auto'
                    ? `auto (${effectiveFilter || 'cinema'})`
                    : `${activePreset.label.toLowerCase()} — ${activePreset.hint}`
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
            title="Hold to compare Before / After original ungraded frame"
          >
            {isBypass ? 'orig' : 'hold a/b'}
          </button>
          <button
            type="button"
            className="filter-studio-reset"
            disabled={isDefault}
            onClick={() => {
              onSelectFilter('auto');
              onChangeOpticalSettings({ ...DEFAULT_STORY_OPTICAL_SETTINGS, bypass: false });
            }}
            title="Reset film stock and optical grading to Auto defaults"
          >
            reset
          </button>
          <button
            type="button"
            className="filter-studio-close"
            onClick={onClose}
            aria-label="Close Optical Filter Studio"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="filter-studio-section-label">35mm film stocks · color matrix lut</div>
      <div className="filter-studio-grid filter-studio-grid-stocks" role="group" aria-label="35mm Film Stock LUTs">
        {FILM_STOCK_PRESETS.map((preset) => {
          const isSelected = filterMode === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              className={`filter-preset-btn${isSelected ? ' active' : ''}`}
              data-filter-preset={preset.id}
              aria-pressed={isSelected}
              title={preset.hint}
              onClick={() => onSelectFilter(preset.id)}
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

      <div className="filter-studio-section-label filter-studio-section-moods">scene moods</div>
      <div className="filter-studio-grid" role="group" aria-label="Scene Mood Presets">
        {MOOD_PRESETS.map((preset) => {
          const isSelected = filterMode === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              className={`filter-preset-btn${isSelected ? ' active' : ''}`}
              data-filter-preset={preset.id}
              aria-pressed={isSelected}
              title={preset.hint}
              onClick={() => onSelectFilter(preset.id)}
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

      <div className="filter-studio-section-label filter-studio-section-moods">
        card filter reaction · independent bio lens
      </div>
      <div
        className="filter-studio-grid filter-studio-grid-card"
        role="group"
        aria-label="Bio Card Filter Reaction"
      >
        {BIO_CARD_FILTER_PRESETS.map((preset) => {
          const isSelected = cardFilter === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              className={`filter-preset-btn filter-preset-btn-card${isSelected ? ' active' : ''}`}
              data-card-filter-preset={preset.id}
              aria-pressed={isSelected}
              title={preset.hint}
              onClick={() => patchSettings({ cardFilter: preset.id })}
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
        <label className="filter-slider-row" htmlFor="filterIntensityRange">
          <span className="filter-slider-label">master grade</span>
          <input
            id="filterIntensityRange"
            className="filter-slider-input"
            type="range"
            min={0}
            max={125}
            step={5}
            value={intensityPct}
            aria-label="Master Optical Grade Intensity"
            onChange={(e) => patchSettings({ intensity: Number(e.target.value) / 100 })}
          />
          <span className="filter-slider-val">{intensityPct}%</span>
        </label>

        <div className="filter-slider-grid">
          <label className="filter-slider-cell" htmlFor="filterHalationRange">
            <span className="filter-slider-cell-head">
              <span className="filter-slider-label">pro-mist / halation</span>
              <span className="filter-slider-val">{halationPct}%</span>
            </span>
            <input
              id="filterHalationRange"
              className="filter-slider-input"
              type="range"
              min={0}
              max={120}
              step={5}
              value={halationPct}
              aria-label="Black Pro-Mist and 35mm Halation"
              onChange={(e) => patchSettings({ halation: Number(e.target.value) / 100 })}
            />
          </label>

          <label className="filter-slider-cell" htmlFor="filterGrainRange">
            <span className="filter-slider-cell-head">
              <span className="filter-slider-label">35mm grain (24fps)</span>
              <span className="filter-slider-val">{grainPct}%</span>
            </span>
            <input
              id="filterGrainRange"
              className="filter-slider-input"
              type="range"
              min={0}
              max={100}
              step={5}
              value={grainPct}
              aria-label="35mm Organic Film Grain"
              onChange={(e) => patchSettings({ grain: Number(e.target.value) / 100 })}
            />
          </label>

          <label className="filter-slider-cell" htmlFor="filterWarmthRange">
            <span className="filter-slider-cell-head">
              <span className="filter-slider-label">temp · cool ↔ warm</span>
              <span className="filter-slider-val">
                {warmthPct > 0 ? `+${warmthPct}` : warmthPct}
              </span>
            </span>
            <input
              id="filterWarmthRange"
              className="filter-slider-input"
              type="range"
              min={-100}
              max={100}
              step={5}
              value={warmthPct}
              aria-label="Color Temperature Shift"
              onChange={(e) => patchSettings({ warmth: Number(e.target.value) / 100 })}
            />
          </label>

          <label className="filter-slider-cell" htmlFor="filterFadeRange">
            <span className="filter-slider-cell-head">
              <span className="filter-slider-label">matte film fade</span>
              <span className="filter-slider-val">{fadePct}%</span>
            </span>
            <input
              id="filterFadeRange"
              className="filter-slider-input"
              type="range"
              min={0}
              max={60}
              step={5}
              value={fadePct}
              aria-label="Matte Film Black Point Fade"
              onChange={(e) => patchSettings({ fade: Number(e.target.value) / 100 })}
            />
          </label>
        </div>

        <div className="filter-toggle-row filter-toggle-row-3" role="group" aria-label="Optical Layer Toggles">
          <button
            type="button"
            className={`filter-toggle-btn${opticalSettings.enableGlow ? ' active' : ''}`}
            aria-pressed={opticalSettings.enableGlow}
            onClick={() => patchSettings({ enableGlow: !opticalSettings.enableGlow })}
          >
            <span className="filter-toggle-dot" aria-hidden="true" />
            pro-mist
          </button>
          <button
            type="button"
            className={`filter-toggle-btn${opticalSettings.enableAnalog ? ' active' : ''}`}
            aria-pressed={opticalSettings.enableAnalog}
            onClick={() => patchSettings({ enableAnalog: !opticalSettings.enableAnalog })}
          >
            <span className="filter-toggle-dot" aria-hidden="true" />
            35mm grain
          </button>
          <button
            type="button"
            className={`filter-toggle-btn${letterbox !== 'off' ? ' active' : ''}`}
            aria-pressed={letterbox !== 'off'}
            onClick={() => patchSettings({ letterbox: nextLetterboxMode(letterbox) })}
            title="Cycle 2.39:1 cinema letterbox framing (Auto / Scope 2.39 / Off)"
          >
            <span className="filter-toggle-dot" aria-hidden="true" />
            {formatLetterboxLabel(letterbox)}
          </button>
        </div>
      </div>
    </div>
  );
}
