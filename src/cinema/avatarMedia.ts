/**
 * Lightweight Profile Media Loader (GIF / PNG 2-Option Fallback — Strictly Zero MP4).
 *
 * Avoids heavy video decoding on the Discord Bio Card avatar & banner.
 * Supports 2 primary lightweight formats (animated GIF or crisp PNG) so if either
 * file is missing, the other loads seamlessly with zero broken-image icon.
 */

export const AVATAR_IMAGE_CANDIDATES: readonly string[] = [
  './media/2.webp',
  './media/2.png',
  './media/2.gif',
] as const;

export const BANNER_IMAGE_CANDIDATES: readonly string[] = [
  './media/1.webp',
  './media/1.png',
  './media/1.gif',
] as const;

export interface AvatarCandidateOptions {
  /** Optional user-configured preferred URLs prepended ahead of defaults */
  customCandidates?: readonly string[];
}

function sanitizeImageCandidateList(raw: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of raw) {
    const trimmed = typeof item === 'string' ? item.trim() : '';
    if (!trimmed) continue;
    // Strictly ban heavy video formats (.mp4/.webm/.mov/.m4v) in lightweight profile media chains
    if (/\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(trimmed)) continue;
    if (seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }

  return result;
}

/**
 * Pure helper returning the deduplicated ordered list of lightweight avatar image candidates
 * (GIF -> PNG -> static poster, strictly excluding .mp4/.webm/.mov video files).
 */
export function resolveAvatarImageCandidates(
  options: AvatarCandidateOptions = {},
): string[] {
  return sanitizeImageCandidateList([
    ...(options.customCandidates ?? []),
    ...AVATAR_IMAGE_CANDIDATES,
  ]);
}

/**
 * Pure helper returning the deduplicated ordered list of lightweight banner image candidates
 * (GIF -> PNG -> static poster, strictly excluding .mp4/.webm/.mov video files).
 */
export function resolveBannerImageCandidates(
  options: AvatarCandidateOptions = {},
): string[] {
  return sanitizeImageCandidateList([
    ...(options.customCandidates ?? []),
    ...BANNER_IMAGE_CANDIDATES,
  ]);
}

/**
 * Sequentially probes the lightweight GIF -> PNG -> poster fallback chain on an <img> element.
 * Missing GIF or PNG files silently advance without leaving a broken-image icon.
 * Returns a cancel callback for clean unmount disposal.
 */
export function attachAvatarImageFallback(
  imgEl: HTMLImageElement | null,
  containerEl: HTMLElement | null,
  candidates: readonly string[] = resolveAvatarImageCandidates(),
  onResolved?: (resolvedUrl: string) => void,
): () => void {
  if (!imgEl || !candidates.length) {
    if (containerEl) containerEl.classList.remove('has-media');
    return () => {};
  }

  let cancelled = false;
  let index = 0;

  if (containerEl) {
    containerEl.style.backgroundImage = '';
    containerEl.classList.remove('has-media');
  }
  imgEl.classList.remove('loaded');

  const tryNext = () => {
    if (cancelled) return;
    if (index >= candidates.length) {
      imgEl.onload = null;
      imgEl.onerror = null;
      imgEl.removeAttribute('src');
      imgEl.classList.remove('loaded');
      if (containerEl) containerEl.classList.remove('has-media');
      return;
    }

    const url = candidates[index++];
    imgEl.onload = () => {
      if (cancelled) return;
      if (imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
        imgEl.classList.add('loaded');
        if (containerEl) containerEl.classList.add('has-media');
        if (onResolved) onResolved(url);
      } else {
        tryNext();
      }
    };
    imgEl.onerror = () => {
      if (cancelled) return;
      tryNext();
    };
    imgEl.src = url;
  };

  tryNext();

  return () => {
    cancelled = true;
    imgEl.onload = null;
    imgEl.onerror = null;
  };
}
