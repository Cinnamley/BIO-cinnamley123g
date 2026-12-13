import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  computeReviewStats,
  fetchReviews,
  formatReviewDateVi,
  getReviewEpisodeLabel,
  normalizeReviewEpisodeId,
  RATING_LABELS_VI,
  REVIEW_EPISODE_OPTIONS,
  submitReview,
  validateReviewDraft,
  type ReviewEpisodeId,
  type ReviewItem,
  type ReviewStats,
} from '../cinema/reviewsApi';

export interface ReviewsDrawerProps {
  open: boolean;
  activeTrackId: string;
  onClose: () => void;
  onCountChange?: (totalCount: number) => void;
}

const EMPTY_STATS: ReviewStats = {
  total: 0,
  average: 0,
  breakdown: { '5': 0, '4': 0, '3': 0, '2': 0, '1': 0 },
};

function StarGlyph({ filled, size = 14 }: { filled: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

export const ReviewsDrawer: React.FC<ReviewsDrawerProps> = ({
  open,
  activeTrackId,
  onClose,
  onCountChange,
}) => {
  const activeEpisodeId = normalizeReviewEpisodeId(activeTrackId);
  const [filterEpisode, setFilterEpisode] = useState<ReviewEpisodeId>('all');
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [stats, setStats] = useState<ReviewStats>(EMPTY_STATS);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [author, setAuthor] = useState('');
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [targetEpisode, setTargetEpisode] = useState<ReviewEpisodeId>(activeEpisodeId);
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const authorInputId = useId();
  const episodeSelectId = useId();
  const messageInputId = useId();
  const hasLoadedOnceRef = useRef(false);

  // Sync default compose episode when user switches tracks and drawer opens
  useEffect(() => {
    if (open) {
      setTargetEpisode(activeEpisodeId);
    }
  }, [open, activeEpisodeId]);

  const loadReviews = useCallback(
    async (episodeToLoad: ReviewEpisodeId, signal?: AbortSignal) => {
      setLoading(true);
      setLoadError(null);
      try {
        const data = await fetchReviews(episodeToLoad, signal);
        setReviews(data.reviews);
        setStats(data.stats);
        hasLoadedOnceRef.current = true;
        if (episodeToLoad === 'all' && onCountChange) {
          onCountChange(data.stats.total);
        }
      } catch (err) {
        if (signal?.aborted) return;
        const msg = err instanceof Error ? err.message : 'Không thể tải danh sách đánh giá.';
        setLoadError(msg);
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [onCountChange]
  );

  // Load whenever drawer opens or filter changes
  useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    void loadReviews(filterEpisode, ctrl.signal);
    return () => ctrl.abort();
  }, [open, filterEpisode, loadReviews]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const displayRating = hoverRating || rating;

  const activeEpisodeShortLabel = useMemo(() => {
    const found = REVIEW_EPISODE_OPTIONS.find((t) => t.id === activeEpisodeId);
    return found ? found.label : 'Tập hiện tại';
  }, [activeEpisodeId]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(null);

    const validation = validateReviewDraft({
      author,
      rating,
      episodeId: targetEpisode,
      message,
      website: honeypot,
    });
    if (!validation.valid) {
      setSubmitError(validation.error || 'Vui lòng kiểm tra lại thông tin.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await submitReview({
        author,
        rating,
        episodeId: targetEpisode,
        message,
        website: honeypot,
      });

      setMessage('');
      setHoneypot('');
      setSubmitSuccess('Đã gửi đánh giá — cảm ơn bạn đã ghé Observatory.');

      // Update visible list immediately if it matches current filter, then sync fresh stats
      if (filterEpisode === 'all' || filterEpisode === created.episodeId) {
        setReviews((prev) => {
          const next = [created, ...prev];
          const nextStats = computeReviewStats(next);
          setStats(nextStats);
          if (filterEpisode === 'all' && onCountChange) {
            onCountChange(nextStats.total);
          }
          return next;
        });
      }
      void loadReviews(filterEpisode);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể gửi đánh giá lúc này.';
      setSubmitError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div
        className={`neo-archive-backdrop${open ? ' open' : ''}`}
        onClick={onClose}
        aria-hidden={!open}
      />
      <aside
        id="reviewsDrawer"
        className={`reviews-drawer drawer${open ? ' open' : ''}`}
        role="dialog"
        aria-modal="false"
        aria-label="Đánh giá và bình luận của người xem"
        aria-hidden={!open}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') e.stopPropagation();
        }}
      >
        <div className="drawer-head">
          <div>
            <div className="drawer-title">guestbook — đánh giá &amp; bình luận</div>
            <div className="drawer-sub">chia sẻ cảm nhận theo từng tập hoặc toàn bộ observatory</div>
          </div>
          <button
            type="button"
            className="drawer-close"
            id="btnCloseReviews"
            onClick={onClose}
            aria-label="Đóng bảng đánh giá"
          >
            ✕
          </button>
        </div>

        <div className="reviews-body">
          {/* Summary Strip */}
          <section className="reviews-summary" aria-label="Tổng hợp điểm đánh giá">
            <div className="reviews-score-col">
              <div className="reviews-score-num">
                {stats.total > 0 ? stats.average.toFixed(1) : '—'}
              </div>
              <div className="reviews-score-stars" aria-label={`Điểm trung bình ${stats.average} trên 5 sao`}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <StarGlyph
                    key={star}
                    filled={stats.total > 0 && star <= Math.round(stats.average)}
                    size={12}
                  />
                ))}
              </div>
              <div className="reviews-score-count">
                {stats.total} {stats.total === 1 ? 'đánh giá' : 'đánh giá'}
              </div>
            </div>

            <div className="reviews-bars" aria-hidden="true">
              {(['5', '4', '3', '2', '1'] as const).map((level) => {
                const count = stats.breakdown[level] ?? 0;
                const pct = stats.total > 0 ? (count / stats.total) * 100 : 0;
                return (
                  <div className="reviews-bar-row" key={level}>
                    <span className="reviews-bar-label">{level}★</span>
                    <div className="reviews-bar-track">
                      <div className="reviews-bar-fill" style={{ width: `${pct.toFixed(1)}%` }} />
                    </div>
                    <span className="reviews-bar-num">{count}</span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Compose Form */}
          <form className="reviews-form" onSubmit={handleSubmit} noValidate>
            <div className="reviews-form-head">
              <span className="reviews-section-title">Gửi đánh giá của bạn</span>
              <span className="reviews-rating-caption">
                {displayRating}/5 · {RATING_LABELS_VI[displayRating]}
              </span>
            </div>

            <div className="reviews-star-picker" role="radiogroup" aria-label="Chọn số sao đánh giá">
              {[1, 2, 3, 4, 5].map((star) => {
                const active = star <= displayRating;
                return (
                  <button
                    key={star}
                    type="button"
                    role="radio"
                    aria-checked={rating === star}
                    aria-label={`${star} sao — ${RATING_LABELS_VI[star]}`}
                    className={`reviews-star-btn${active ? ' active' : ''}`}
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(0)}
                    onClick={() => setRating(star)}
                  >
                    <StarGlyph filled={active} size={18} />
                  </button>
                );
              })}
            </div>

            <div className="reviews-form-row">
              <label className="reviews-field" htmlFor={authorInputId}>
                <span className="reviews-field-label">Tên hiển thị</span>
                <input
                  id={authorInputId}
                  type="text"
                  className="reviews-input"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  maxLength={40}
                  placeholder="Nickname của bạn..."
                  autoComplete="nickname"
                  required
                />
              </label>

              <label className="reviews-field" htmlFor={episodeSelectId}>
                <span className="reviews-field-label">Mục đánh giá</span>
                <select
                  id={episodeSelectId}
                  className="reviews-select"
                  value={targetEpisode}
                  onChange={(e) => setTargetEpisode(normalizeReviewEpisodeId(e.target.value))}
                >
                  <option value="all">Toàn bộ Observatory</option>
                  {REVIEW_EPISODE_OPTIONS.map((ep) => (
                    <option key={ep.id} value={ep.id}>
                      {ep.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="reviews-field" htmlFor={messageInputId}>
              <span className="reviews-field-head">
                <span className="reviews-field-label">Nhận xét</span>
                <span className="reviews-char-count">{message.length}/500</span>
              </span>
              <textarea
                id={messageInputId}
                className="reviews-textarea"
                rows={3}
                maxLength={500}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Cảm nhận của bạn về âm nhạc, đồ họa 3D hoặc cốt truyện..."
                required
              />
            </label>

            {/* Anti-spam honeypot field (hidden from real users) */}
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="reviews-hp-field"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />

            {submitError ? (
              <div className="reviews-feedback is-error" role="alert">
                <span>!</span>
                <span>{submitError}</span>
              </div>
            ) : null}

            {submitSuccess ? (
              <div className="reviews-feedback is-ok" role="status">
                <span>✓</span>
                <span>{submitSuccess}</span>
              </div>
            ) : null}

            <button type="submit" className="reviews-submit-btn" disabled={submitting}>
              {submitting ? 'Đang gửi...' : 'Gửi đánh giá'}
            </button>
          </form>

          {/* Filter Bar */}
          <div className="reviews-filter-bar" role="tablist" aria-label="Lọc bình luận theo tập">
            <button
              type="button"
              role="tab"
              aria-selected={filterEpisode === 'all'}
              className={`reviews-filter-btn${filterEpisode === 'all' ? ' active' : ''}`}
              onClick={() => setFilterEpisode('all')}
            >
              Tất cả
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterEpisode === activeEpisodeId}
              className={`reviews-filter-btn${filterEpisode === activeEpisodeId ? ' active' : ''}`}
              onClick={() => setFilterEpisode(activeEpisodeId)}
            >
              {activeEpisodeShortLabel}
            </button>
            <select
              className="reviews-filter-select"
              aria-label="Chọn tập khác để lọc đánh giá"
              value={filterEpisode}
              onChange={(e) => setFilterEpisode(normalizeReviewEpisodeId(e.target.value))}
            >
              <option value="all">Mọi tập</option>
              {REVIEW_EPISODE_OPTIONS.map((ep) => (
                <option key={ep.id} value={ep.id}>
                  {ep.label}
                </option>
              ))}
            </select>
          </div>

          {/* Reviews Feed */}
          <section className="reviews-list-wrap" aria-label="Danh sách bình luận">
            {loading && !hasLoadedOnceRef.current ? (
              <div className="reviews-state">Đang tải đánh giá...</div>
            ) : loadError ? (
              <div className="reviews-state is-error">
                <p>{loadError}</p>
                <button
                  type="button"
                  className="reviews-retry-btn"
                  onClick={() => void loadReviews(filterEpisode)}
                >
                  Thử tải lại
                </button>
              </div>
            ) : reviews.length === 0 ? (
              <div className="reviews-state">
                Chưa có đánh giá nào ở mục này. Hãy là người đầu tiên để lại cảm nhận!
              </div>
            ) : (
              <ul className="reviews-list">
                {reviews.map((item) => {
                  const dateLabel = formatReviewDateVi(item.createdAt);
                  return (
                    <li className="review-item" key={item.id}>
                      <div className="review-item-meta">
                        <span className="review-item-author">{item.author}</span>
                        <span className="review-meta-sep" aria-hidden="true">
                          ·
                        </span>
                        <span
                          className="review-item-stars"
                          aria-label={`${item.rating} trên 5 sao`}
                        >
                          {'★'.repeat(item.rating)}
                          {'☆'.repeat(5 - item.rating)}
                        </span>
                        {dateLabel ? (
                          <>
                            <span className="review-meta-sep" aria-hidden="true">
                              ·
                            </span>
                            <span className="review-item-date">{dateLabel}</span>
                          </>
                        ) : null}
                      </div>
                      <div className="review-item-episode">
                        {getReviewEpisodeLabel(item.episodeId)}
                      </div>
                      <p className="review-item-body">{item.message}</p>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </aside>
    </>
  );
};
