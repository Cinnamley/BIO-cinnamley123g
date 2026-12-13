import { useEffect, useMemo, useState } from 'react';
import { stepLightboxIndex, type SubtitleLang } from '../cinema/keepsakeAndQuality';
import {
  NEO_ARCHIVE_SCENES,
  NEO_ARCHIVE_STANDEES,
  NEO_ARCHIVE_STICKERS,
  NEO_CANON_CHARACTERS,
  NEO_CANON_RELATIONS,
  NEO_COLLAB_ENTRIES,
  NEO_COSMIC_LAYERS_TIMELINE,
  NEO_LORE_CHAPTERS,
  type ArchiveSceneItem,
  type ArchiveStandeeItem,
  type CinemaTrackId,
} from '../cinema/neoStory';
import {
  BINARY_DATA_ACTS,
  getBinaryDataArchiveFrames,
  type BinaryDataArchiveFrame,
} from '../cinema/pianoFlashbackReel';
import {
  exportCustom3ContactSheetPng,
  exportMemoryPolaroidPng,
} from '../cinema/cinemaSnapshot';
import { formatMMSS } from '../cinema/trackCatalog';

interface NeoArchiveDrawerProps {
  open: boolean;
  onClose: () => void;
  pinnedChibiId: string | null;
  onPinChibi: (id: string | null) => void;
  subLang?: SubtitleLang;
  activeTrackId?: CinemaTrackId;
  onJumpToCustom3Time?: (sec: number) => void;
}

type ArchiveTab = 'standees' | 'scenes' | 'stickers' | 'lore' | 'map' | 'binary';
type LightboxGroup = 'standees' | 'scenes' | 'stickers' | 'lore' | 'binary';

interface LightboxEntry {
  id: string;
  imageUrl: string;
  title: string;
  subtitle: string;
  caption: string;
  isChibi?: boolean;
  contain?: boolean;
  binaryFrame?: BinaryDataArchiveFrame;
}

export function NeoArchiveDrawer({
  open,
  onClose,
  pinnedChibiId,
  onPinChibi,
  subLang = 'vi',
  activeTrackId,
  onJumpToCustom3Time,
}: NeoArchiveDrawerProps) {
  const [tab, setTab] = useState<ArchiveTab>('standees');
  const [loreLang, setLoreLang] = useState<SubtitleLang>(subLang);
  const [binaryActFilter, setBinaryActFilter] = useState<number>(0);
  const [savingPolaroidId, setSavingPolaroidId] = useState<string | null>(null);
  const [savedPolaroidId, setSavedPolaroidId] = useState<string | null>(null);
  const [exportingSheet, setExportingSheet] = useState(false);
  const [exportedSheet, setExportedSheet] = useState(false);
  const [selectedStandee, setSelectedStandee] = useState<ArchiveStandeeItem>(
    NEO_ARCHIVE_STANDEES[0],
  );
  const [selectedScene, setSelectedScene] = useState<ArchiveSceneItem>(NEO_ARCHIVE_SCENES[0]);
  const [activeStickerId, setActiveStickerId] = useState<string>(NEO_ARCHIVE_STICKERS[0].id);
  const [selectedNodeId, setSelectedNodeId] = useState<string>(NEO_CANON_CHARACTERS[0].id);
  const [lightbox, setLightbox] = useState<{ group: LightboxGroup; index: number } | null>(null);

  const binaryFrames = useMemo(() => getBinaryDataArchiveFrames(), []);
  const filteredBinaryFrames = useMemo(
    () =>
      binaryActFilter === 0
        ? binaryFrames
        : binaryFrames.filter((f) => f.actId === binaryActFilter),
    [binaryFrames, binaryActFilter],
  );

  useEffect(() => {
    setLoreLang(subLang);
  }, [subLang]);

  useEffect(() => {
    if (open && activeTrackId === 'custom3') {
      setTab('binary');
    }
  }, [open, activeTrackId]);

  const isVi = loreLang === 'vi';

  const canonStandees = useMemo(
    () => NEO_ARCHIVE_STANDEES.filter((item) => item.classification === 'canon'),
    [],
  );
  const collabStandees = useMemo(
    () => NEO_ARCHIVE_STANDEES.filter((item) => item.classification === 'collab'),
    [],
  );

  const canonNodeById = useMemo(
    () => new Map(NEO_CANON_CHARACTERS.map((node) => [node.id, node])),
    [],
  );
  const selectedCanonNode =
    canonNodeById.get(selectedNodeId) ?? NEO_CANON_CHARACTERS[0];
  const selectedNodeRelations = useMemo(
    () =>
      NEO_CANON_RELATIONS.filter(
        (rel) => rel.from === selectedCanonNode.id || rel.to === selectedCanonNode.id,
      ),
    [selectedCanonNode.id],
  );

  const lightboxLists = useMemo<Record<LightboxGroup, LightboxEntry[]>>(
    () => ({
      standees: NEO_ARCHIVE_STANDEES.map((item) => ({
        id: item.id,
        imageUrl: item.imageUrl,
        title: item.name,
        subtitle:
          item.classification === 'collab'
            ? `${item.role} · collab (non-canon)`
            : `${item.role} · official canon`,
        caption: item.caption,
        contain: true,
      })),
      scenes: NEO_ARCHIVE_SCENES.map((scene) => ({
        id: scene.id,
        imageUrl: scene.imageUrl,
        title: scene.title,
        subtitle: scene.chapter,
        caption: scene.caption,
        contain: false,
      })),
      stickers: NEO_ARCHIVE_STICKERS.map((sticker) => ({
        id: sticker.id,
        imageUrl: sticker.imageUrl,
        title: sticker.label,
        subtitle: 'chibi keepsake sticker',
        caption: 'Pin this keepsake to float on the Bio Card banner and Porcelain Back-Face.',
        isChibi: true,
        contain: true,
      })),
      lore: NEO_LORE_CHAPTERS.map((entry) => {
        const title = isVi ? entry.titleVi : entry.title;
        const subtitle = isVi ? entry.tagVi : entry.tag;
        const summary = isVi ? entry.summaryVi : entry.summary;
        const quote = isVi ? entry.quoteVi : entry.quote;
        return {
          id: entry.id,
          imageUrl: entry.imageUrl,
          title,
          subtitle,
          caption: quote ? `${summary} — ${quote}` : summary,
          contain: false,
        };
      }),
      binary: binaryFrames.map((frame) => ({
        id: frame.id,
        imageUrl: frame.url,
        title: `Binary Data · Frame #${String(frame.frameNumber).padStart(2, '0')}`,
        subtitle: `Act ${frame.actRoman} · ${frame.actName} · ${formatMMSS(frame.seekSec)}`,
        caption: isVi
          ? `Khung ký ức 35mm #${String(frame.frameNumber).padStart(2, '0')}/45 thuộc Ep.Custom 3 (Collab · 210 BPM). Lưu dạng Polaroid kèm timecode hoặc nhảy thẳng đến đúng khoảnh khắc trong bản nhạc.`
          : `35mm archival memory still #${String(frame.frameNumber).padStart(2, '0')}/45 from Ep.Custom 3 (Collab · 210 BPM). Export as a stamped Polaroid PNG or jump directly to its cue.`,
        contain: true,
        binaryFrame: frame,
      })),
    }),
    [isVi, binaryFrames],
  );

  const activeLightboxList = lightbox ? lightboxLists[lightbox.group] : null;
  const activeLightboxItem =
    lightbox && activeLightboxList ? activeLightboxList[lightbox.index] ?? null : null;

  useEffect(() => {
    if (!open && lightbox) {
      setLightbox(null);
    }
  }, [open, lightbox]);

  useEffect(() => {
    if (!open && !lightbox) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (lightbox && activeLightboxList) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setLightbox(null);
          return;
        }
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          setLightbox((prev) =>
            prev
              ? { ...prev, index: stepLightboxIndex(prev.index, 1, activeLightboxList.length) }
              : null,
          );
          return;
        }
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setLightbox((prev) =>
            prev
              ? { ...prev, index: stepLightboxIndex(prev.index, -1, activeLightboxList.length) }
              : null,
          );
          return;
        }
        return;
      }
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, lightbox, activeLightboxList, onClose]);

  const openLightbox = (group: LightboxGroup, index: number) => {
    setLightbox({ group, index: Math.max(0, index) });
  };

  const selectedStandeeIdx = Math.max(
    0,
    NEO_ARCHIVE_STANDEES.findIndex((item) => item.id === selectedStandee.id),
  );
  const selectedSceneIdx = Math.max(
    0,
    NEO_ARCHIVE_SCENES.findIndex((scene) => scene.id === selectedScene.id),
  );

  const renderLangToggle = (labelText: string) => (
    <div className="neo-lore-toolbar">
      <span className="neo-lore-toolbar-label">{labelText}</span>
      <div className="neo-lore-lang-group" role="group" aria-label="Storyline language">
        <button
          type="button"
          className={`neo-lore-lang-btn${isVi ? ' active' : ''}`}
          aria-pressed={isVi}
          onClick={() => setLoreLang('vi')}
        >
          VI
        </button>
        <button
          type="button"
          className={`neo-lore-lang-btn${!isVi ? ' active' : ''}`}
          aria-pressed={!isVi}
          onClick={() => setLoreLang('en')}
        >
          EN
        </button>
      </div>
    </div>
  );

  return (
    <>
      <div
        className={`neo-archive-backdrop${open ? ' open' : ''}`}
        onClick={onClose}
        aria-hidden={!open}
      />
      <aside
        className={`neo-archive-drawer${open ? ' open' : ''}`}
        data-testid="neo-archive-drawer"
        aria-label="NEODITRONIX Cast and Keepsake Archive"
        aria-hidden={!open}
      >
        <div className="drawer-head">
          <div>
            <div className="drawer-title">neoditronix — cast &amp; keepsake</div>
            <div className="drawer-sub">chapter 0: awakening · chapter 1: down the rabbit hole</div>
          </div>
          <button
            type="button"
            className="drawer-close"
            onClick={onClose}
            aria-label="Close Cast Archive"
          >
            ✕
          </button>
        </div>

        <div className="neo-archive-tabs" role="tablist" aria-label="Archive categories">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'standees'}
            className={`neo-tab-btn${tab === 'standees' ? ' active' : ''}`}
            onClick={() => setTab('standees')}
          >
            Cast ({NEO_ARCHIVE_STANDEES.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'scenes'}
            className={`neo-tab-btn${tab === 'scenes' ? ' active' : ''}`}
            onClick={() => setTab('scenes')}
          >
            Scenes ({NEO_ARCHIVE_SCENES.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'stickers'}
            className={`neo-tab-btn${tab === 'stickers' ? ' active' : ''}`}
            onClick={() => setTab('stickers')}
          >
            Chibi ({NEO_ARCHIVE_STICKERS.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'lore'}
            className={`neo-tab-btn${tab === 'lore' ? ' active' : ''}`}
            onClick={() => setTab('lore')}
          >
            Lore ({NEO_LORE_CHAPTERS.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'map'}
            className={`neo-tab-btn${tab === 'map' ? ' active' : ''}`}
            onClick={() => setTab('map')}
            data-testid="archive-tab-map"
          >
            {isVi ? 'Sơ đồ' : 'Map'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'binary'}
            className={`neo-tab-btn${tab === 'binary' ? ' active' : ''}`}
            onClick={() => setTab('binary')}
            data-testid="archive-tab-binary"
          >
            Binary ({binaryFrames.length})
          </button>
        </div>

        {open ? (
          tab === 'standees' ? (
            <div className="neo-archive-body">
              <div className="neo-spotlight-stage" data-testid="archive-spotlight">
                <button
                  type="button"
                  className="neo-spotlight-zoom-trigger"
                  onClick={() => openLightbox('standees', selectedStandeeIdx)}
                  aria-label={`Inspect ${selectedStandee.name} fullscreen`}
                  data-testid="archive-open-lightbox"
                >
                  <img
                    src={selectedStandee.imageUrl}
                    alt={`${selectedStandee.name} standee`}
                    className="neo-spotlight-img"
                    decoding="async"
                    referrerPolicy="no-referrer"
                  />
                  <span className="neo-zoom-hint">⤢ fullscreen</span>
                </button>
                <div className="neo-spotlight-meta">
                  <div
                    className={`neo-classification-line${selectedStandee.classification === 'collab' ? ' is-collab' : ''}`}
                  >
                    {selectedStandee.classification === 'collab'
                      ? isVi
                        ? 'Collab · Ngoài cốt truyện chính'
                        : 'Collab · Non-Canon Guest'
                      : isVi
                        ? 'Canon · Cốt truyện NEODITRONIX'
                        : 'Canon · Official NEODITRONIX Storyline'}
                  </div>
                  <div className="neo-spotlight-name">{selectedStandee.name}</div>
                  <div className="neo-spotlight-role">{selectedStandee.role}</div>
                  <p className="neo-spotlight-caption">{selectedStandee.caption}</p>
                  {selectedStandee.classification === 'collab' &&
                  (selectedStandee.collabNoteVi || selectedStandee.collabNote) ? (
                    <p className="neo-collab-subnote">
                      {isVi ? selectedStandee.collabNoteVi : selectedStandee.collabNote}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="neo-cast-section-head" data-testid="cast-section-canon">
                <span>{isVi ? 'Nhân vật Cốt truyện chính' : 'Official Canon Cast'}</span>
                <span className="neo-cast-section-count">{canonStandees.length}</span>
              </div>
              <div className="neo-standee-grid">
                {canonStandees.map((item) => {
                  const isSelected = item.id === selectedStandee.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`neo-standee-card${isSelected ? ' active' : ''}`}
                      onClick={() => setSelectedStandee(item)}
                    >
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="neo-standee-thumb"
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                      />
                      <span className="neo-standee-label">{item.name}</span>
                    </button>
                  );
                })}
              </div>

              <div className="neo-cast-section-head is-collab" data-testid="cast-section-collab">
                <span>
                  {isVi ? 'Collab · Ngoài cốt truyện' : 'Collab & Guest Art · Non-Canon'}
                </span>
                <span className="neo-cast-section-count">{collabStandees.length}</span>
              </div>
              <div className="neo-standee-grid">
                {collabStandees.map((item) => {
                  const isSelected = item.id === selectedStandee.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`neo-standee-card is-collab${isSelected ? ' active' : ''}`}
                      onClick={() => setSelectedStandee(item)}
                    >
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="neo-standee-thumb"
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                      />
                      <span className="neo-standee-label">{item.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : tab === 'scenes' ? (
            <div className="neo-archive-body">
              <div className="neo-scene-spotlight" data-testid="archive-scene-spotlight">
                <button
                  type="button"
                  className="neo-scene-frame neo-spotlight-zoom-trigger"
                  onClick={() => openLightbox('scenes', selectedSceneIdx)}
                  aria-label={`Inspect ${selectedScene.title} fullscreen`}
                  data-testid="archive-open-scene-lightbox"
                >
                  <img
                    src={selectedScene.imageUrl}
                    alt={selectedScene.title}
                    className="neo-scene-hero"
                    decoding="async"
                    referrerPolicy="no-referrer"
                  />
                  <span className="neo-zoom-hint">⤢ fullscreen</span>
                </button>
                <div className="neo-spotlight-meta">
                  <div className="neo-spotlight-role">{selectedScene.chapter}</div>
                  <div className="neo-spotlight-name">{selectedScene.title}</div>
                  <p className="neo-spotlight-caption">{selectedScene.caption}</p>
                </div>
              </div>

              <div className="neo-scene-grid" data-testid="archive-scene-grid">
                {NEO_ARCHIVE_SCENES.map((scene) => {
                  const isSelected = scene.id === selectedScene.id;
                  return (
                    <button
                      key={scene.id}
                      type="button"
                      className={`neo-scene-card${isSelected ? ' active' : ''}`}
                      onClick={() => setSelectedScene(scene)}
                    >
                      <img
                        src={scene.imageUrl}
                        alt={scene.title}
                        className="neo-scene-thumb"
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                      />
                      <span className="neo-scene-label">{scene.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : tab === 'stickers' ? (
            <div className="neo-archive-body">
              <div className="neo-sticker-grid">
                {NEO_ARCHIVE_STICKERS.map((sticker, idx) => {
                  const isActive = sticker.id === activeStickerId;
                  const isPinned = sticker.id === pinnedChibiId;
                  return (
                    <div
                      key={sticker.id}
                      className={`neo-sticker-card${isActive ? ' active' : ''}${isPinned ? ' is-pinned' : ''}`}
                    >
                      <button
                        type="button"
                        className="neo-sticker-preview-btn"
                        onClick={() => {
                          setActiveStickerId(sticker.id);
                          openLightbox('stickers', idx);
                        }}
                        aria-label={`Inspect ${sticker.label} chibi sticker fullscreen`}
                      >
                        <img
                          src={sticker.imageUrl}
                          alt={sticker.label}
                          className="neo-sticker-img"
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                        />
                        <span className="neo-standee-label">{sticker.label}</span>
                      </button>
                      <button
                        type="button"
                        className={`neo-pin-btn${isPinned ? ' pinned' : ''}`}
                        data-testid={`chibi-pin-${sticker.id}`}
                        aria-pressed={isPinned}
                        onClick={() => {
                          setActiveStickerId(sticker.id);
                          onPinChibi(isPinned ? null : sticker.id);
                        }}
                      >
                        {isPinned ? 'pinned ✓' : 'pin to card'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : tab === 'lore' ? (
            <div className="neo-archive-body">
              {renderLangToggle(isVi ? 'Cốt truyện chính thức' : 'Canonical Storyline')}

              <div className="neo-lore-note" role="note">
                {isVi
                  ? 'Lưu ý nội dung: Cốt truyện chứa yếu tố trầm cảm, chấn thương tâm lý, mất mát, bạo lực, ám chỉ tự tử và body horror nhẹ.'
                  : 'Content note: Contains themes of depression, psychological trauma, loss, violence, suicide allusion, and mild body horror.'}
              </div>

              <div className="neo-lore-list" data-testid="archive-lore-list">
                {NEO_LORE_CHAPTERS.map((entry, idx) => {
                  const tag = isVi ? entry.tagVi : entry.tag;
                  const title = isVi ? entry.titleVi : entry.title;
                  const summary = isVi ? entry.summaryVi : entry.summary;
                  const points = isVi ? entry.pointsVi : entry.points;
                  const quote = isVi ? entry.quoteVi : entry.quote;

                  return (
                    <article key={entry.id} className="neo-lore-card">
                      <button
                        type="button"
                        className="neo-lore-banner-btn"
                        onClick={() => openLightbox('lore', idx)}
                        aria-label={`Inspect ${title} artwork fullscreen`}
                      >
                        <img
                          src={entry.imageUrl}
                          alt={title}
                          className="neo-lore-banner"
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                        />
                      </button>
                      <div className="neo-lore-content">
                        <div className="neo-lore-tag">{tag}</div>
                        <h3 className="neo-lore-title">{title}</h3>
                        <p className="neo-lore-summary">{summary}</p>
                        {points && points.length > 0 ? (
                          <ul className="neo-lore-points">
                            {points.map((pt, ptIdx) => (
                              <li key={ptIdx}>{pt}</li>
                            ))}
                          </ul>
                        ) : null}
                        {quote ? <blockquote className="neo-lore-quote">{quote}</blockquote> : null}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          ) : tab === 'map' ? (
            <div className="neo-archive-body" data-testid="archive-map-view">
              {renderLangToggle(
                isVi ? 'Sơ đồ Nhân vật & Tầng vũ trụ' : 'Canon Relation Map & Cosmic Layers',
              )}

              <p className="neo-map-intro">
                {isVi
                  ? 'Chỉ bao gồm 7 nhân vật cốt truyện chính thức của NEODITRONIX. Chạm vào từng điểm để xem hồ sơ và quan hệ.'
                  : 'Strictly the 7 official NEODITRONIX canon cast members. Select any node to inspect layer context and relationships.'}
              </p>

              <div className="neo-map-canvas">
                <svg
                  viewBox="0 0 360 272"
                  className="neo-map-svg"
                  role="img"
                  aria-label={
                    isVi
                      ? 'Sơ đồ quan hệ nhân vật cốt truyện NEODITRONIX'
                      : 'NEODITRONIX canonical character relationship map'
                  }
                >
                  {/* Subtle cosmic strata horizontal hairlines */}
                  <line x1="12" y1="88" x2="348" y2="88" className="neo-map-stratum-rule" />
                  <line x1="12" y1="152" x2="348" y2="152" className="neo-map-stratum-rule" />
                  <text x="14" y="16" className="neo-map-stratum-label">
                    {isVi ? 'TẦNG TRÊN · TIỀN THẢM HỌA' : 'UPPER LAYER · PRE-CALAMITY'}
                  </text>
                  <text x="14" y="102" className="neo-map-stratum-label">
                    {isVi ? 'TÀU VŨ TRỤ · CHƯƠNG 0' : 'DRIFTING VESSEL · CH.0'}
                  </text>
                  <text x="14" y="166" className="neo-map-stratum-label">
                    {isVi ? 'TẦNG DƯỚI · CHƯƠNG 1' : 'LOWER LAYER · CH.1'}
                  </text>

                  {/* Canon relationship edges */}
                  {NEO_CANON_RELATIONS.map((rel) => {
                    const from = canonNodeById.get(rel.from);
                    const to = canonNodeById.get(rel.to);
                    if (!from || !to) return null;
                    const isHighlighted =
                      rel.from === selectedCanonNode.id || rel.to === selectedCanonNode.id;
                    return (
                      <line
                        key={rel.id}
                        x1={from.x}
                        y1={from.y}
                        x2={to.x}
                        y2={to.y}
                        className={`neo-map-edge is-${rel.kind}${isHighlighted ? ' is-active' : ''}`}
                      />
                    );
                  })}

                  {/* Canon character nodes */}
                  {NEO_CANON_CHARACTERS.map((node) => {
                    const isSelected = node.id === selectedCanonNode.id;
                    const isConnected =
                      isSelected ||
                      selectedNodeRelations.some(
                        (rel) => rel.from === node.id || rel.to === node.id,
                      );
                    const shortName =
                      node.id === 'lucia-asahina'
                        ? 'Lucia A.'
                        : node.id === 'lucia-kisaragi'
                          ? 'Lucia K.'
                          : node.id === 'keiai-koroha'
                            ? 'Keiai & Koroha'
                            : node.name.split(' ')[0];
                    return (
                      <g
                        key={node.id}
                        role="button"
                        tabIndex={0}
                        aria-pressed={isSelected}
                        aria-label={node.name}
                        className={`neo-map-node is-${node.tone}${isSelected ? ' is-selected' : ''}${isConnected ? '' : ' is-dim'}`}
                        onClick={() => setSelectedNodeId(node.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedNodeId(node.id);
                          }
                        }}
                      >
                        {isSelected ? (
                          <circle cx={node.x} cy={node.y} r="15" className="neo-map-node-halo" />
                        ) : null}
                        <circle
                          cx={node.x}
                          cy={node.y}
                          r={isSelected ? 9.5 : 7.5}
                          className="neo-map-node-dot"
                        />
                        <text x={node.x} y={node.y + 21} textAnchor="middle" className="neo-map-node-label">
                          {shortName}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Selected Character Dossier */}
              <section className="neo-map-dossier" data-testid="canon-node-dossier">
                <div className="neo-map-dossier-meta">
                  {isVi ? selectedCanonNode.chapterVi : selectedCanonNode.chapter} ·{' '}
                  {isVi ? selectedCanonNode.layerVi : selectedCanonNode.layer}
                </div>
                <div className="neo-map-dossier-head">
                  <h3 className="neo-map-dossier-name">{selectedCanonNode.name}</h3>
                  <span className="neo-map-dossier-alias">{selectedCanonNode.alias}</span>
                </div>
                <div className="neo-map-dossier-role">
                  {isVi ? selectedCanonNode.roleVi : selectedCanonNode.role}
                </div>
                <p className="neo-map-dossier-summary">
                  {isVi ? selectedCanonNode.summaryVi : selectedCanonNode.summary}
                </p>

                <div className="neo-map-rel-list">
                  {selectedNodeRelations.map((rel) => {
                    const otherId = rel.from === selectedCanonNode.id ? rel.to : rel.from;
                    const otherNode = canonNodeById.get(otherId);
                    if (!otherNode) return null;
                    return (
                      <div key={rel.id} className={`neo-map-rel-row is-${rel.kind}`}>
                        <div className="neo-map-rel-top">
                          <button
                            type="button"
                            className="neo-map-rel-target"
                            onClick={() => setSelectedNodeId(otherNode.id)}
                          >
                            {otherNode.name}
                          </button>
                          <span className="neo-map-rel-kind">
                            {isVi ? rel.labelVi : rel.label}
                          </span>
                        </div>
                        <p className="neo-map-rel-detail">
                          {isVi ? rel.detailVi : rel.detail}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Multi-Layer Cosmic & Chapter Timeline */}
              <section className="neo-layer-timeline" data-testid="cosmic-layer-timeline">
                <div className="neo-cast-section-head">
                  <span>
                    {isVi
                      ? 'Các tầng vũ trụ & Dòng thời gian'
                      : 'Multi-Layer Cosmic & Chapter Timeline'}
                  </span>
                  <span className="neo-cast-section-count">
                    {NEO_COSMIC_LAYERS_TIMELINE.length}
                  </span>
                </div>

                <div className="neo-layer-list">
                  {NEO_COSMIC_LAYERS_TIMELINE.map((layer) => (
                    <article key={layer.id} className="neo-layer-item">
                      <div className="neo-layer-meta">
                        <span>{isVi ? layer.eraVi : layer.era}</span>
                        <span>·</span>
                        <span>{isVi ? layer.stratumVi : layer.stratum}</span>
                      </div>
                      <h4 className="neo-layer-title">{isVi ? layer.titleVi : layer.title}</h4>
                      <p className="neo-layer-summary">
                        {isVi ? layer.summaryVi : layer.summary}
                      </p>
                      <div className="neo-layer-anchors">{layer.keyNodes.join(' · ')}</div>
                    </article>
                  ))}
                </div>
              </section>

              {/* Strictly Separated Collab / Non-Canon Appendix */}
              <section className="neo-collab-appendix" data-testid="collab-appendix">
                <div className="neo-cast-section-head is-collab">
                  <span>
                    {isVi
                      ? 'Phụ lục Collab · Ngoài cốt truyện'
                      : 'Collab & Non-Canon Appendix'}
                  </span>
                  <span className="neo-cast-section-count">{NEO_COLLAB_ENTRIES.length}</span>
                </div>
                <p className="neo-map-intro">
                  {isVi
                    ? 'Các tập Custom Pack và nhân vật khách mời không có tên trong cốt truyện chính đều thuộc Collab, tách biệt hoàn toàn với NEODITRONIX.'
                    : 'Custom Pack episodes and guest cast members not named in the official story are Collab stages kept strictly outside NEODITRONIX canon.'}
                </p>
                <div className="neo-collab-list">
                  {NEO_COLLAB_ENTRIES.map((entry) => (
                    <div key={entry.id} className="neo-collab-row">
                      <div className="neo-collab-row-head">
                        <span className="neo-collab-code">{entry.code}</span>
                        <span className="neo-collab-title">{entry.title}</span>
                      </div>
                      <p className="neo-collab-note">{isVi ? entry.noteVi : entry.note}</p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          ) : null
        ) : null}

        {open && tab === 'binary' ? (
          <div className="neo-archive-body neo-binary-body" data-testid="archive-binary-contact-sheet">
            <div className="neo-binary-header">
              <div className="neo-binary-title">
                {isVi ? 'Ep.Custom 3 · Kho 45 Khung Ảnh 35mm' : 'Ep.Custom 3 · 45-Frame 35mm Contact Sheet'}
              </div>
              <p className="neo-binary-sub">
                {isVi
                  ? 'Nhấn ảnh bất kỳ để phóng to, tải Polaroid kèm dấu thời gian hoặc nhảy tới đúng đoạn nhạc.'
                  : 'Select any frame to inspect fullscreen, export a stamped Polaroid PNG, or seek directly to its cue.'}
              </p>
              <button
                type="button"
                className={`neo-binary-sheet-btn${exportedSheet ? ' saved' : ''}`}
                data-testid="export-contact-sheet-btn"
                disabled={exportingSheet}
                onClick={async () => {
                  if (exportingSheet) return;
                  setExportingSheet(true);
                  const ok = await exportCustom3ContactSheetPng();
                  setExportingSheet(false);
                  if (ok) {
                    setExportedSheet(true);
                    window.setTimeout(() => setExportedSheet(false), 2200);
                  }
                }}
              >
                <span className="neo-binary-sheet-code">35MM LAB</span>
                <span className="neo-binary-sheet-label">
                  {exportingSheet
                    ? isVi
                      ? 'Đang rọi Contact Sheet 35mm…'
                      : 'Printing 35mm Contact Sheet…'
                    : exportedSheet
                      ? isVi
                        ? 'Đã lưu Contact Sheet 35mm ✓'
                        : 'Saved 35mm Contact Sheet ✓'
                      : isVi
                        ? 'Xuất Contact Sheet 35mm (12 ảnh)'
                        : 'Export 35mm Contact Sheet (12)'}
                </span>
              </button>
            </div>

            <div className="neo-binary-filter-bar" role="tablist" aria-label="Filter Binary Data frames by Act">
              <button
                type="button"
                role="tab"
                aria-selected={binaryActFilter === 0}
                className={`neo-binary-act-btn${binaryActFilter === 0 ? ' active' : ''}`}
                onClick={() => setBinaryActFilter(0)}
              >
                {isVi ? 'Tất cả' : 'All'} ({binaryFrames.length})
              </button>
              {BINARY_DATA_ACTS.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  role="tab"
                  aria-selected={binaryActFilter === act.id}
                  className={`neo-binary-act-btn${binaryActFilter === act.id ? ' active' : ''}`}
                  onClick={() => setBinaryActFilter(act.id)}
                  title={`${act.name} (${act.label})`}
                >
                  Act {act.roman}
                </button>
              ))}
            </div>

            <div className="neo-binary-grid" role="list">
              {filteredBinaryFrames.map((frame) => {
                const isSaving = savingPolaroidId === frame.id;
                const isSaved = savedPolaroidId === frame.id;
                return (
                  <div key={frame.id} className="neo-binary-cell" role="listitem">
                    <button
                      type="button"
                      className="neo-binary-thumb-btn"
                      onClick={() => openLightbox('binary', frame.frameNumber - 1)}
                      aria-label={`Inspect Binary Data frame #${frame.frameNumber} (${frame.actName})`}
                    >
                      <img
                        src={frame.url}
                        alt={`Binary Data memory #${frame.frameNumber}`}
                        className="neo-binary-thumb"
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                      />
                      <span className="neo-binary-frame-tag">
                        #{String(frame.frameNumber).padStart(2, '0')}
                      </span>
                      <span className="neo-binary-act-tag">Act {frame.actRoman}</span>
                    </button>
                    <div className="neo-binary-cell-foot">
                      <span className="neo-binary-time">{formatMMSS(frame.seekSec)}</span>
                      <button
                        type="button"
                        className={`neo-binary-save-mini${isSaved ? ' saved' : ''}`}
                        disabled={isSaving}
                        title={isVi ? 'Lưu Polaroid PNG' : 'Save Polaroid PNG'}
                        onClick={async () => {
                          if (isSaving) return;
                          setSavingPolaroidId(frame.id);
                          const ok = await exportMemoryPolaroidPng({
                            imageUrl: frame.url,
                            frameNumber: frame.frameNumber,
                            totalFrames: binaryFrames.length,
                            actLabel: `Act ${frame.actRoman} · ${frame.actName}`,
                            timeSec: frame.seekSec,
                          });
                          setSavingPolaroidId(null);
                          if (ok) {
                            setSavedPolaroidId(frame.id);
                            window.setTimeout(() => setSavedPolaroidId(null), 1600);
                          }
                        }}
                      >
                        {isSaving ? '…' : isSaved ? '✓' : 'Polaroid'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </aside>

      {/* Fullscreen Archive Lightbox */}
      {lightbox && activeLightboxItem && activeLightboxList ? (
        <div
          className="neo-lightbox-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`Fullscreen viewer: ${activeLightboxItem.title}`}
          data-testid="archive-lightbox"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setLightbox(null);
            }
          }}
        >
          <div className="neo-lightbox-topbar">
            <span className="neo-lightbox-counter" data-testid="lightbox-counter">
              {lightbox.index + 1} / {activeLightboxList.length} · {activeLightboxItem.subtitle}
            </span>
            <div className="neo-lightbox-actions">
              {activeLightboxItem.isChibi ? (
                <button
                  type="button"
                  className={`neo-lightbox-pin${pinnedChibiId === activeLightboxItem.id ? ' pinned' : ''}`}
                  data-testid="lightbox-pin-btn"
                  onClick={() =>
                    onPinChibi(
                      pinnedChibiId === activeLightboxItem.id ? null : activeLightboxItem.id,
                    )
                  }
                >
                  {pinnedChibiId === activeLightboxItem.id ? 'pinned to bio card ✓' : 'pin to bio card'}
                </button>
              ) : null}
              {activeLightboxItem.binaryFrame ? (
                <>
                  <button
                    type="button"
                    className={`neo-lightbox-pin${savedPolaroidId === activeLightboxItem.id ? ' pinned' : ''}`}
                    data-testid="lightbox-save-polaroid-btn"
                    disabled={savingPolaroidId === activeLightboxItem.id}
                    onClick={async () => {
                      const f = activeLightboxItem.binaryFrame;
                      if (!f || savingPolaroidId === f.id) return;
                      setSavingPolaroidId(f.id);
                      const ok = await exportMemoryPolaroidPng({
                        imageUrl: f.url,
                        frameNumber: f.frameNumber,
                        totalFrames: binaryFrames.length,
                        actLabel: `Act ${f.actRoman} · ${f.actName}`,
                        timeSec: f.seekSec,
                      });
                      setSavingPolaroidId(null);
                      if (ok) {
                        setSavedPolaroidId(f.id);
                        window.setTimeout(() => setSavedPolaroidId(null), 1800);
                      }
                    }}
                  >
                    {savingPolaroidId === activeLightboxItem.id
                      ? isVi
                        ? 'đang xuất…'
                        : 'saving…'
                      : savedPolaroidId === activeLightboxItem.id
                        ? isVi
                          ? 'đã lưu polaroid ✓'
                          : 'saved polaroid ✓'
                        : isVi
                          ? 'lưu polaroid png'
                          : 'save polaroid png'}
                  </button>
                  {onJumpToCustom3Time ? (
                    <button
                      type="button"
                      className="neo-lightbox-pin"
                      data-testid="lightbox-seek-binary-btn"
                      onClick={() => {
                        const f = activeLightboxItem.binaryFrame;
                        if (!f) return;
                        setLightbox(null);
                        onJumpToCustom3Time(f.seekSec);
                      }}
                    >
                      {isVi
                        ? `tới ${formatMMSS(activeLightboxItem.binaryFrame.seekSec)}`
                        : `jump ${formatMMSS(activeLightboxItem.binaryFrame.seekSec)}`}
                    </button>
                  ) : null}
                </>
              ) : null}
              <button
                type="button"
                className="neo-lightbox-close"
                data-testid="lightbox-close-btn"
                onClick={() => setLightbox(null)}
                aria-label="Close fullscreen viewer"
              >
                ✕
              </button>
            </div>
          </div>

          <div className="neo-lightbox-stage">
            <button
              type="button"
              className="neo-lightbox-nav neo-lightbox-prev"
              data-testid="lightbox-prev-btn"
              onClick={() =>
                setLightbox((prev) =>
                  prev
                    ? {
                        ...prev,
                        index: stepLightboxIndex(prev.index, -1, activeLightboxList.length),
                      }
                    : null,
                )
              }
              aria-label="Previous artwork"
            >
              ‹
            </button>

            <figure className="neo-lightbox-figure">
              <img
                src={activeLightboxItem.imageUrl}
                alt={activeLightboxItem.title}
                className={`neo-lightbox-img${activeLightboxItem.contain ? ' is-contain' : ''}`}
                decoding="async"
                referrerPolicy="no-referrer"
              />
              <figcaption className="neo-lightbox-caption">
                <div className="neo-lightbox-title">{activeLightboxItem.title}</div>
                <p className="neo-lightbox-desc">{activeLightboxItem.caption}</p>
              </figcaption>
            </figure>

            <button
              type="button"
              className="neo-lightbox-nav neo-lightbox-next"
              data-testid="lightbox-next-btn"
              onClick={() =>
                setLightbox((prev) =>
                  prev
                    ? {
                        ...prev,
                        index: stepLightboxIndex(prev.index, 1, activeLightboxList.length),
                      }
                    : null,
                )
              }
              aria-label="Next artwork"
            >
              ›
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
