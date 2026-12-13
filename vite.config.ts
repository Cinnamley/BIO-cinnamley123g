import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * Prevents browsers from hammering the Vite dev server with repeated
 * 304/200 revalidations for immutable images & audio in public/media/.
 */
function devMediaCachePlugin(): Plugin {
  return {
    name: 'dev-media-cache-headers',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url ?? '';
        if (url.startsWith('/media/') || url === '/favicon.ico') {
          res.setHeader('Cache-Control', 'public, max-age=3600');
        }
        next();
      });
    },
  };
}

const NO_WS_VITE_CLIENT_SOURCE = `// Lightweight no-WebSocket Vite dev client shim (HMR disabled in proxied preview)
const sheetsMap = new Map();
let lastInsertedStyle;

export class ErrorOverlay extends HTMLElement {
  constructor() {
    super();
  }
  close() {
    this.parentNode?.removeChild(this);
  }
}

export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => {
        lastInsertedStyle = undefined;
      }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}

export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}

export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}

export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
`;

/**
 * Hardens Vite 8 dev serving behind AI Studio's nginx reverse proxy:
 * 1. Serves a clean no-WebSocket /@vite/client shim so HMR WS errors never occur.
 * 2. Sends Cache-Control: no-store on HTML and /src/* modules so restarts never
 *    leave browsers with stale module graphs (paired with
 *    optimizeDeps.ignoreOutdatedRequests so Vite never emits 504 Outdated Optimize Dep,
 *    which nginx would intercept and replace with HTML warmup.html).
 */
function devProxyResiliencePlugin(): Plugin {
  return {
    name: 'dev-proxy-resilience',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const rawUrl = req.url ?? '';
        const qIndex = rawUrl.indexOf('?');
        const pathname = qIndex >= 0 ? rawUrl.slice(0, qIndex) : rawUrl;

        if (pathname === '/@vite/client') {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(NO_WS_VITE_CLIENT_SOURCE);
          return;
        }

        if (pathname === '/' || pathname === '/index.html' || pathname.startsWith('/src/')) {
          res.setHeader('Cache-Control', 'no-store');
        }

        next();
      });
    },
  };
}

const DEV_REVIEW_EPISODES = new Set([
  'all',
  'carousel',
  'huntress',
  'custom',
  'custom2',
  'custom3',
  'custom4',
  'custom5',
  'custom6',
]);

interface DevReviewRecord {
  id: string;
  author: string;
  rating: number;
  episodeId: string;
  message: string;
  createdAt: string;
}

function sanitizeDevText(value: string, preserveNewlines = false): string {
  let cleaned = value.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (preserveNewlines) {
    cleaned = cleaned.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
    cleaned = cleaned.replace(/\n{3,}/g, '\n\n');
  } else {
    cleaned = cleaned.replace(/[\x00-\x1F\x7F]+/g, ' ').replace(/\s{2,}/g, ' ');
  }
  return cleaned.trim();
}

function computeDevStats(items: DevReviewRecord[]) {
  const breakdown: Record<'1' | '2' | '3' | '4' | '5', number> = {
    '5': 0,
    '4': 0,
    '3': 0,
    '2': 0,
    '1': 0,
  };
  let sum = 0;
  let total = 0;
  for (const r of items) {
    const k = String(r.rating) as '1' | '2' | '3' | '4' | '5';
    if (k in breakdown) {
      breakdown[k] += 1;
      sum += r.rating;
      total += 1;
    }
  }
  return {
    total,
    average: total > 0 ? Number((sum / total).toFixed(2)) : 0,
    breakdown,
  };
}

/**
 * Local Vite dev mirror of php/api/comments.php so visitors can test ratings & comments
 * live in preview before uploading byethost_upload/ to ByetHost PHP hosting.
 */
function devReviewsApiPlugin(): Plugin {
  const dataDir = path.resolve(__dirname, '.dev_data');
  const storePath = path.join(dataDir, 'reviews.json');
  const rateBuckets = new Map<string, number[]>();

  const readStore = (): DevReviewRecord[] => {
    try {
      if (!fs.existsSync(storePath)) return [];
      const parsed = JSON.parse(fs.readFileSync(storePath, 'utf8'));
      return Array.isArray(parsed) ? (parsed as DevReviewRecord[]) : [];
    } catch {
      return [];
    }
  };

  const writeStore = (items: DevReviewRecord[]) => {
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(storePath, JSON.stringify(items.slice(0, 400), null, 2), 'utf8');
  };

  return {
    name: 'dev-reviews-api-shim',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const rawUrl = req.url ?? '';
        const qIdx = rawUrl.indexOf('?');
        const pathname = qIdx >= 0 ? rawUrl.slice(0, qIdx) : rawUrl;
        if (pathname !== '/api/comments.php') {
          next();
          return;
        }

        const send = (status: number, payload: unknown) => {
          res.statusCode = status;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('X-Content-Type-Options', 'nosniff');
          res.setHeader('Cache-Control', 'no-store');
          res.end(JSON.stringify(payload));
        };

        const method = (req.method ?? 'GET').toUpperCase();
        if (method === 'GET') {
          const params = new URLSearchParams(qIdx >= 0 ? rawUrl.slice(qIdx + 1) : '');
          const epRaw = (params.get('episode') ?? 'all').trim().toLowerCase();
          const episode = DEV_REVIEW_EPISODES.has(epRaw) ? epRaw : 'all';
          const limit = Math.max(1, Math.min(100, Number(params.get('limit') ?? 50) || 50));
          const all = readStore();
          const filtered =
            episode === 'all' ? all : all.filter((item) => item.episodeId === episode);
          send(200, {
            ok: true,
            storage: 'dev',
            episode,
            stats: computeDevStats(filtered),
            reviews: filtered.slice(0, limit),
          });
          return;
        }

        if (method === 'POST') {
          const chunks: Buffer[] = [];
          let totalBytes = 0;
          let aborted = false;

          req.on('data', (chunk: Buffer) => {
            totalBytes += chunk.length;
            if (totalBytes > 8192) {
              aborted = true;
              send(400, { ok: false, error: 'Dữ liệu gửi lên quá dung lượng cho phép.' });
              req.destroy();
              return;
            }
            chunks.push(chunk);
          });

          req.on('end', () => {
            if (aborted) return;
            let body: Record<string, unknown>;
            try {
              body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
            } catch {
              send(400, { ok: false, error: 'Định dạng JSON không hợp lệ.' });
              return;
            }

            if (typeof body.website === 'string' && body.website.trim() !== '') {
              send(400, { ok: false, error: 'Không thể xử lý yêu cầu.' });
              return;
            }

            const author = sanitizeDevText(String(body.author ?? ''), false);
            const message = sanitizeDevText(String(body.message ?? ''), true);
            const rating = Number(body.rating);
            const epRaw = String(body.episodeId ?? 'all').trim().toLowerCase();
            const episodeId = DEV_REVIEW_EPISODES.has(epRaw) ? epRaw : 'all';

            if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
              send(400, { ok: false, error: 'Mức đánh giá phải nằm trong khoảng 1 đến 5 sao.' });
              return;
            }
            if (author.length < 2 || author.length > 40) {
              send(400, { ok: false, error: 'Tên hiển thị cần từ 2 đến 40 ký tự.' });
              return;
            }
            if (message.length < 2 || message.length > 500) {
              send(400, { ok: false, error: 'Nội dung bình luận cần từ 2 đến 500 ký tự.' });
              return;
            }

            const ipKey = crypto
              .createHash('sha256')
              .update(String(req.socket.remoteAddress ?? 'local'))
              .digest('hex');
            const nowSec = Math.floor(Date.now() / 1000);
            const bucket = (rateBuckets.get(ipKey) ?? []).filter((ts) => nowSec - ts < 600);
            if (bucket.length > 0 && nowSec - bucket[bucket.length - 1] < 5) {
              send(429, { ok: false, error: 'Bạn thao tác hơi nhanh, vui lòng đợi vài giây.' });
              return;
            }
            if (bucket.length >= 12) {
              send(429, { ok: false, error: 'Bạn đã gửi nhiều đánh giá trong thời gian ngắn.' });
              return;
            }
            bucket.push(nowSec);
            rateBuckets.set(ipKey, bucket);

            const review: DevReviewRecord = {
              id: crypto.randomUUID(),
              author,
              rating,
              episodeId,
              message,
              createdAt: new Date().toISOString(),
            };

            const next = [review, ...readStore()];
            writeStore(next);
            send(201, { ok: true, storage: 'dev', review });
          });
          return;
        }

        send(405, { ok: false, error: 'Phương thức HTTP không được hỗ trợ.' });
      });
    },
  };
}

export default defineConfig(({ command }) => {
  return {
    base: command === 'build' ? './' : '/',
    plugins: [
      devProxyResiliencePlugin(),
      devReviewsApiPlugin(),
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.ico',
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: 'NEODITRONIX Observatory',
          short_name: 'NEODITRONIX',
          description:
            'Interactive 2.5D Story Diorama & Observatory showcase with multi-layer parallax rooms, synced kinetic lyrics, Cast Archive, and 3D stage.',
          theme_color: '#d4a6f4',
          background_color: '#090611',
          display: 'standalone',
          orientation: 'any',
          start_url: command === 'build' ? './' : '/',
          scope: command === 'build' ? './' : '/',
          icons: [
            {
              src: command === 'build' ? './pwa-192x192.png' : '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: command === 'build' ? './pwa-512x512.png' : '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: command === 'build' ? './pwa-maskable-512x512.png' : '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,svg,woff,woff2}'],
          globIgnores: ['**/media/**', '**/byethost_upload/**'],
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: /\/api\/.*/i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /\/media\/.*\.(?:webp|png|jpg|jpeg|gif)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'observatory-media-images',
                expiration: {
                  maxEntries: 180,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      devMediaCachePlugin(),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    optimizeDeps: {
      ignoreOutdatedRequests: true,
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'three',
        'three/addons/environments/RoomEnvironment.js',
        'three/addons/postprocessing/EffectComposer.js',
        'three/addons/postprocessing/RenderPass.js',
        'three/addons/postprocessing/ShaderPass.js',
        'three/addons/postprocessing/UnrealBloomPass.js',
      ],
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('node_modules/three') || id.includes('neoObservatoryScene')) {
              return 'neo-3d-observatory';
            }
            return undefined;
          },
        },
      },
    },
    server: {
      allowedHosts: true,
      cors: true,
      hmr: false,
      ws: false,
      watch: {
        ignored: ['**/byethost_upload/**', '**/dist/**', '**/.aistudio/**', '**/.dev_data/**'],
      },
    },
  };
});
