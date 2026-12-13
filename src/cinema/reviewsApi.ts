import { EPISODE_PACKS, getEpisodeMeta } from './hudLayoutModel';

export const ALLOWED_REVIEW_EPISODES = [
  'all',
  'carousel',
  'huntress',
  'custom',
  'custom2',
  'custom3',
  'custom4',
  'custom5',
  'custom6',
] as const;

export type ReviewEpisodeId = (typeof ALLOWED_REVIEW_EPISODES)[number];

export interface ReviewEpisodeOption {
  id: ReviewEpisodeId;
  code: string;
  title: string;
  label: string;
}

export interface ReviewItem {
  id: string;
  author: string;
  rating: number;
  episodeId: ReviewEpisodeId;
  message: string;
  createdAt: string;
}

export interface ReviewStats {
  total: number;
  average: number;
  breakdown: Record<'1' | '2' | '3' | '4' | '5', number>;
}

export interface ReviewsPayload {
  ok: boolean;
  storage?: 'mysql' | 'json' | 'dev';
  episode: ReviewEpisodeId;
  stats: ReviewStats;
  reviews: ReviewItem[];
  error?: string;
}

export interface ReviewDraft {
  author: string;
  rating: number;
  episodeId: ReviewEpisodeId;
  message: string;
  website?: string;
}

export interface ReviewValidationResult {
  valid: boolean;
  error?: string;
  sanitized?: {
    author: string;
    rating: number;
    episodeId: ReviewEpisodeId;
    message: string;
  };
}

export const RATING_LABELS_VI: Record<number, string> = {
  1: 'Chưa ổn',
  2: 'Tạm được',
  3: 'Ổn áp',
  4: 'Rất ấn tượng',
  5: 'Xuất sắc',
};

export const REVIEW_EPISODE_OPTIONS: readonly ReviewEpisodeOption[] = EPISODE_PACKS.flatMap(
  (pack) =>
    pack.trackIds.map((trackId) => {
      const meta = getEpisodeMeta(trackId);
      return {
        id: meta.id as ReviewEpisodeId,
        code: meta.code,
        title: meta.title,
        label: `${meta.code} · ${meta.title}`,
      };
    })
);

const EPISODE_LABEL_MAP: Record<string, string> = {
  all: 'Toàn bộ Observatory',
};

for (const ep of REVIEW_EPISODE_OPTIONS) {
  EPISODE_LABEL_MAP[ep.id] = ep.label;
}

export function isAllowedReviewEpisode(id: string): id is ReviewEpisodeId {
  return (ALLOWED_REVIEW_EPISODES as readonly string[]).includes(id);
}

export function normalizeReviewEpisodeId(id: string | null | undefined): ReviewEpisodeId {
  const clean = String(id ?? '').trim().toLowerCase();
  return isAllowedReviewEpisode(clean) ? clean : 'all';
}

export function getReviewEpisodeLabel(episodeId: string): string {
  return EPISODE_LABEL_MAP[episodeId] ?? 'Toàn bộ Observatory';
}

export function sanitizeReviewText(value: string, preserveNewlines = false): string {
  let cleaned = value.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (preserveNewlines) {
    cleaned = cleaned.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
    cleaned = cleaned.replace(/\n{3,}/g, '\n\n');
  } else {
    cleaned = cleaned.replace(/[\x00-\x1F\x7F]+/g, ' ').replace(/\s{2,}/g, ' ');
  }
  return cleaned.trim();
}

export function validateReviewDraft(draft: ReviewDraft): ReviewValidationResult {
  const author = sanitizeReviewText(draft.author ?? '', false);
  const message = sanitizeReviewText(draft.message ?? '', true);
  const rating = Math.round(Number(draft.rating));
  const episodeId = normalizeReviewEpisodeId(draft.episodeId);

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { valid: false, error: 'Vui lòng chọn số sao từ 1 đến 5.' };
  }
  if (author.length < 2 || author.length > 40) {
    return { valid: false, error: 'Tên hiển thị cần từ 2 đến 40 ký tự.' };
  }
  if (message.length < 2 || message.length > 500) {
    return { valid: false, error: 'Bình luận cần từ 2 đến 500 ký tự.' };
  }

  return {
    valid: true,
    sanitized: { author, rating, episodeId, message },
  };
}

export function computeReviewStats(reviews: ReadonlyArray<Pick<ReviewItem, 'rating'>>): ReviewStats {
  const breakdown: ReviewStats['breakdown'] = { '5': 0, '4': 0, '3': 0, '2': 0, '1': 0 };
  let total = 0;
  let sum = 0;
  for (const item of reviews) {
    const r = Math.round(item.rating);
    if (r >= 1 && r <= 5) {
      breakdown[String(r) as '1' | '2' | '3' | '4' | '5'] += 1;
      sum += r;
      total += 1;
    }
  }
  return {
    total,
    average: total > 0 ? Number((sum / total).toFixed(2)) : 0,
    breakdown,
  };
}

export function formatReviewDateVi(isoOrSql: string): string {
  const normalized = isoOrSql.includes('T') ? isoOrSql : isoOrSql.replace(' ', 'T') + 'Z';
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  const diffMs = Date.now() - parsed.getTime();
  if (diffMs >= 0 && diffMs < 60_000) return 'vừa xong';
  if (diffMs >= 60_000 && diffMs < 3_600_000) {
    return `${Math.floor(diffMs / 60_000)} phút trước`;
  }
  if (diffMs >= 3_600_000 && diffMs < 86_400_000) {
    return `${Math.floor(diffMs / 3_600_000)} giờ trước`;
  }
  const dd = String(parsed.getDate()).padStart(2, '0');
  const mm = String(parsed.getMonth() + 1).padStart(2, '0');
  const yyyy = parsed.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export async function fetchReviews(
  episode: ReviewEpisodeId = 'all',
  signal?: AbortSignal
): Promise<ReviewsPayload> {
  const safeEp = normalizeReviewEpisodeId(episode);
  const url = `./api/comments.php?episode=${encodeURIComponent(safeEp)}&limit=60`;
  const res = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  });

  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new Error('Máy chủ chưa bật PHP cho /api/comments.php.');
  }

  const data = (await res.json()) as ReviewsPayload;
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Không thể tải danh sách đánh giá.');
  }
  return data;
}

export async function submitReview(draft: ReviewDraft): Promise<ReviewItem> {
  const check = validateReviewDraft(draft);
  if (!check.valid || !check.sanitized) {
    throw new Error(check.error || 'Dữ liệu đánh giá chưa hợp lệ.');
  }

  const res = await fetch('./api/comments.php', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      ...check.sanitized,
      website: draft.website ?? '',
    }),
  });

  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new Error('Máy chủ chưa hỗ trợ PHP endpoint /api/comments.php.');
  }

  const data = (await res.json()) as { ok: boolean; review?: ReviewItem; error?: string };
  if (!res.ok || !data.ok || !data.review) {
    throw new Error(data.error || 'Không thể gửi đánh giá lúc này.');
  }
  return data.review;
}
