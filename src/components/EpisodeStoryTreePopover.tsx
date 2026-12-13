import { useEffect, useMemo, useRef, useState } from 'react';
import type { CinemaTrackId } from '../cinema/neoStory';
import {
  EPISODE_PACKS,
  buildEpisodeStoryTree,
  getEpisodeDirectoryByPack,
  getEpisodeMeta,
  getTrackPackId,
  type EpisodePackId,
  type StageEngineMode,
} from '../cinema/hudLayoutModel';
import { getPlaylistOrderForPack } from '../cinema/keepsakeAndQuality';

export interface EpisodeStoryTreePopoverProps {
  open: boolean;
  onClose: () => void;
  activeTrackId: CinemaTrackId;
  activeBeatId: string;
  activeStageMode: StageEngineMode;
  onSelectTrack: (trackId: CinemaTrackId) => void;
  onJumpToScene: (startSec: number) => void;
}

const MODE_LABELS: Record<string, string> = {
  diorama: 'Diorama',
  cg: 'Story CG',
  credits: 'Epilogue',
};

export function EpisodeStoryTreePopover({
  open,
  onClose,
  activeTrackId,
  activeBeatId,
  activeStageMode,
  onSelectTrack,
  onJumpToScene,
}: EpisodeStoryTreePopoverProps) {
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [collapsedActs, setCollapsedActs] = useState<Record<string, boolean>>({});
  const [mobileTab, setMobileTab] = useState<'tree' | 'episodes'>('episodes');
  const [selectedPack, setSelectedPack] = useState<EpisodePackId>(() =>
    getTrackPackId(activeTrackId),
  );

  const activePackId = getTrackPackId(activeTrackId);
  const activeEpisode = useMemo(() => getEpisodeMeta(activeTrackId), [activeTrackId]);
  const packEpisodes = useMemo(
    () => getEpisodeDirectoryByPack(selectedPack),
    [selectedPack],
  );
  const selectedPackMeta = useMemo(
    () => EPISODE_PACKS.find((p) => p.id === selectedPack) ?? EPISODE_PACKS[0],
    [selectedPack],
  );
  const storyTree = useMemo(() => buildEpisodeStoryTree(activeTrackId), [activeTrackId]);

  useEffect(() => {
    if (open) {
      setSelectedPack(getTrackPackId(activeTrackId));
    }
  }, [open, activeTrackId]);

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
      if (target.closest('#btnEpisodeTree')) return;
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

  const toggleActCollapsed = (actKey: string) => {
    setCollapsedActs((prev) => ({ ...prev, [actKey]: !prev[actKey] }));
  };

  return (
    <div
      ref={popoverRef}
      id="episodeStoryTreePopover"
      className="cinema-popover story-tree-popover"
      role="dialog"
      aria-label="Episode Guide and Story Scene Tree"
    >
      <div className="story-tree-header">
        <div className="story-tree-header-meta">
          <div className="story-tree-kicker">
            NEODITRONIX · {activePackId === 'story' ? 'STORY PACK' : 'CUSTOM PACK'}
          </div>
          <div className="story-tree-heading">
            <span>{activeEpisode.code}</span>
            <span className="story-tree-heading-sep" aria-hidden="true">
              —
            </span>
            <span className="story-tree-heading-title">{activeEpisode.title}</span>
          </div>
        </div>
        <div className="story-tree-header-right">
          <div className="story-tree-mobile-tabs" role="tablist" aria-label="Index View">
            <button
              type="button"
              role="tab"
              aria-selected={mobileTab === 'episodes'}
              className={`story-tree-mobile-tab${mobileTab === 'episodes' ? ' active' : ''}`}
              onClick={() => setMobileTab('episodes')}
            >
              Episodes
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileTab === 'tree'}
              className={`story-tree-mobile-tab${mobileTab === 'tree' ? ' active' : ''}`}
              onClick={() => setMobileTab('tree')}
            >
              Story Tree
            </button>
          </div>
          <button
            type="button"
            className="filter-studio-close"
            onClick={onClose}
            aria-label="Close Episode and Story Tree"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="story-tree-columns" data-mobile-tab={mobileTab}>
        {/* Left Rail: Separate Story Pack & Custom Pack Lists */}
        <section className="story-tree-ep-rail" aria-label="Episode Packs">
          <div className="story-tree-pack-tabs" role="tablist" aria-label="Episode Pack">
            {EPISODE_PACKS.map((pack) => {
              const isSelected = pack.id === selectedPack;
              const isPlayingPack = pack.id === activePackId;
              const count = getPlaylistOrderForPack(pack.id).length;
              return (
                <button
                  key={pack.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  data-pack-tab={pack.id}
                  className={`story-tree-pack-tab${isSelected ? ' active' : ''}${
                    isPlayingPack ? ' is-playing-pack' : ''
                  }`}
                  onClick={() => setSelectedPack(pack.id)}
                >
                  <span>{pack.shortLabel}</span>
                  <span className="story-tree-pack-count">{count}</span>
                </button>
              );
            })}
          </div>
          <div className="story-tree-col-label">
            <span>{selectedPackMeta.label}</span>
            <span className="story-tree-col-count">{selectedPackMeta.subtitle}</span>
          </div>
          <div
            className="story-tree-ep-list"
            role="listbox"
            aria-label={`Select ${selectedPackMeta.label} Episode`}
            data-active-pack={selectedPack}
          >
            {packEpisodes.map((ep) => {
              const isSelected = ep.id === activeTrackId;
              return (
                <button
                  key={ep.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  data-episode-option={ep.id}
                  data-episode-pack={ep.pack}
                  className={`story-tree-ep-item${isSelected ? ' active' : ''}`}
                  onClick={() => {
                    onSelectTrack(ep.id);
                    setMobileTab('tree');
                  }}
                >
                  <div className="story-tree-ep-top">
                    <span className="story-tree-ep-code">{ep.code}</span>
                    <span className="story-tree-ep-dur">{ep.durationLabel}</span>
                  </div>
                  <div className="story-tree-ep-title">{ep.title}</div>
                  <div className="story-tree-ep-sub">{ep.subtitle}</div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right Panel: Hierarchical Story Tree (Acts -> Scenes) */}
        <section className="story-tree-branch-pane" aria-label="Story Scene Tree">
          <div className="story-tree-col-label">
            <span>Story Tree · {activeEpisode.sceneCount} scenes</span>
            <span className="story-tree-col-hint">
              {activeStageMode === 'neo3d'
                ? '3D Stage Active'
                : activeStageMode === 'story'
                  ? '2.5D Diorama'
                  : 'Minimal 2D'}
            </span>
          </div>

          <div className="story-tree-scroll">
            {storyTree.map((branch) => {
              const actKey = `${activeTrackId}-${branch.actId}`;
              const isCollapsed = Boolean(collapsedActs[actKey]);
              const containsActiveBeat = branch.scenes.some((s) => s.id === activeBeatId);

              return (
                <div
                  key={actKey}
                  className={`story-tree-act${containsActiveBeat ? ' has-active' : ''}${
                    isCollapsed ? ' is-collapsed' : ''
                  }`}
                >
                  <div className="story-tree-act-row">
                    <button
                      type="button"
                      className="story-tree-act-toggle"
                      aria-expanded={!isCollapsed}
                      aria-label={`${isCollapsed ? 'Expand' : 'Collapse'} Act ${branch.roman}`}
                      onClick={() => toggleActCollapsed(actKey)}
                    >
                      <span className="story-tree-chevron" aria-hidden="true">
                        {isCollapsed ? '▸' : '▾'}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="story-tree-act-btn"
                      onClick={() => onJumpToScene(branch.startSec)}
                      title={`Jump to Act ${branch.roman} · ${branch.name} (${branch.timeLabel})`}
                    >
                      <span className="story-tree-act-roman">Act {branch.roman}</span>
                      <span className="story-tree-act-name">{branch.name}</span>
                      <span className="story-tree-act-time">{branch.timeLabel}</span>
                    </button>
                  </div>

                  {!isCollapsed ? (
                    <div className="story-tree-nodes" role="list">
                      {branch.scenes.map((scene) => {
                        const isActive = scene.id === activeBeatId;
                        return (
                          <button
                            key={scene.id}
                            type="button"
                            role="listitem"
                            data-tree-scene={scene.id}
                            aria-current={isActive ? 'true' : undefined}
                            className={`story-tree-node${isActive ? ' active' : ''}`}
                            onClick={() => onJumpToScene(scene.startSec)}
                            title={`${scene.chapterTag} · ${scene.locationLabel} (${scene.timeLabel})`}
                          >
                            <span className="story-tree-branch-tick" aria-hidden="true" />
                            <span className="story-tree-node-idx">
                              {String(scene.index).padStart(2, '0')}
                            </span>
                            <span className="story-tree-node-main">
                              <span className="story-tree-node-title">{scene.locationLabel}</span>
                              <span className="story-tree-node-kind">
                                {MODE_LABELS[scene.mode] ?? scene.mode}
                              </span>
                            </span>
                            <span className="story-tree-node-time">{scene.timeLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
