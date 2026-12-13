import { useEffect, useRef, useState } from 'react';
import {
  SNAPSHOT_FORMAT_OPTIONS,
  getSnapshotFormatSpec,
  type SnapshotFormat,
} from '../cinema/cinemaSnapshot';

export interface CinemaSnapshotPopoverProps {
  open: boolean;
  onClose: () => void;
  stageMode: 'story' | 'neo3d' | 'minimal';
  episodeLabel: string;
  locationLabel: string;
  timeLabel: string;
  onRequestPreview: (format: SnapshotFormat, includeLyrics: boolean) => string | null;
  onDownloadSnapshot: (format: SnapshotFormat, includeLyrics: boolean) => Promise<boolean>;
}

export function CinemaSnapshotPopover({
  open,
  onClose,
  stageMode,
  episodeLabel,
  locationLabel,
  timeLabel,
  onRequestPreview,
  onDownloadSnapshot,
}: CinemaSnapshotPopoverProps) {
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [format, setFormat] = useState<SnapshotFormat>('16:9');
  const [includeLyrics, setIncludeLyrics] = useState(true);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);

  const activeSpec = getSnapshotFormatSpec(format);

  useEffect(() => {
    if (!open) return;
    setPreviewUrl(onRequestPreview(format, includeLyrics));
  }, [open, format, includeLyrics, onRequestPreview]);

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
      if (target.closest('#btnSnapshot')) return;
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

  const handleRefresh = () => {
    setPreviewUrl(onRequestPreview(format, includeLyrics));
  };

  const handleDownload = async () => {
    if (saving) return;
    setSaving(true);
    const freshPreview = onRequestPreview(format, includeLyrics);
    if (freshPreview) setPreviewUrl(freshPreview);
    const ok = await onDownloadSnapshot(format, includeLyrics);
    setSaving(false);
    if (ok) {
      setSavedFlag(true);
      window.setTimeout(() => setSavedFlag(false), 1800);
    }
  };

  return (
    <div
      ref={popoverRef}
      id="cinemaSnapshotPopover"
      className="cinema-popover snapshot-studio-popover is-open"
      role="dialog"
      aria-label="Cinema Snapshot and Poster Capture"
    >
      <div className="prefs-studio-head">
        <div>
          <div className="filter-studio-title">Cinema Snapshot</div>
          <div className="filter-studio-sub">
            {episodeLabel} · {timeLabel}
          </div>
        </div>
        <button
          type="button"
          className="filter-studio-close"
          onClick={onClose}
          aria-label="Close Cinema Snapshot"
        >
          ✕
        </button>
      </div>

      <div className="snapshot-preview-stage" data-format={format}>
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={`Live ${activeSpec.label} preview of ${locationLabel}`}
            className="snapshot-preview-img"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="snapshot-preview-empty">Ready to capture live frame</div>
        )}
      </div>

      <div className="snapshot-meta-line">
        <span>{activeSpec.width}×{activeSpec.height} PNG</span>
        <span aria-hidden="true">·</span>
        <span className="snapshot-meta-loc">{locationLabel}</span>
      </div>

      <div
        className="snapshot-format-seg"
        role="radiogroup"
        aria-label="Snapshot Aspect Format"
      >
        {SNAPSHOT_FORMAT_OPTIONS.map((opt) => {
          const isSelected = format === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              data-snapshot-format={opt.id}
              className={`snapshot-format-btn${isSelected ? ' active' : ''}`}
              title={opt.hint}
              onClick={() => setFormat(opt.id)}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {stageMode !== 'neo3d' ? (
        <div className="prefs-row snapshot-toggle-row">
          <span className="prefs-row-label">Kinetic Lyrics</span>
          <button
            type="button"
            className={`prefs-ctrl-btn${includeLyrics ? ' active' : ''}`}
            aria-pressed={includeLyrics}
            onClick={() => setIncludeLyrics((prev) => !prev)}
          >
            {includeLyrics ? 'Included' : 'Clean Frame'}
          </button>
        </div>
      ) : null}

      <div className="snapshot-actions">
        <button
          type="button"
          className="prefs-ctrl-btn"
          onClick={handleRefresh}
          title="Capture current frame into preview"
        >
          Refresh Frame
        </button>
        <button
          type="button"
          className={`snapshot-download-btn${savedFlag ? ' saved' : ''}`}
          data-testid="btn-snapshot-download"
          disabled={saving}
          onClick={() => void handleDownload()}
        >
          {saving ? 'Rendering…' : savedFlag ? 'Saved PNG ✓' : `Save ${activeSpec.shortLabel} PNG`}
        </button>
      </div>
    </div>
  );
}
