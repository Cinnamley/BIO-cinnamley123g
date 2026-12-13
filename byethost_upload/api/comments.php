<?php
declare(strict_types=1);

/**
 * NEODITRONIX Observatory — Visitor Comments & Ratings PHP API (ByetHost Ready)
 *
 * Endpoints:
 *   GET    /api/comments.php?episode=all|<trackId>&limit=50
 *   POST   /api/comments.php   (JSON: { author, rating, episodeId, message, website })
 *   DELETE /api/comments.php?id=<reviewId>  (Requires Authorization: Bearer <adminPass> matching admin_delete_hash)
 */

header('Content-Type: application/json; charset=UTF-8');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('Cache-Control: no-store, no-cache, must-revalidate');

const ALLOWED_EPISODES = [
    'all',
    'carousel',
    'huntress',
    'custom',
    'custom2',
    'custom3',
    'custom4',
    'custom5',
    'custom6',
];

const MAX_STORED_JSON_REVIEWS = 400;
const MAX_REQUEST_BYTES = 8192;

$configFile = __DIR__ . '/config.php';
$config = is_file($configFile) ? require $configFile : [];
if (!is_array($config)) {
    $config = [];
}

$dataDir = dirname(__DIR__) . '/data';
$reviewsJsonPath = $dataDir . '/reviews.json';
$rateLimitPath = $dataDir . '/ratelimit.json';

function sendJson(int $status, array $payload): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function utf8Length(string $value): int
{
    if (function_exists('mb_strlen')) {
        return mb_strlen($value, 'UTF-8');
    }
    $count = preg_match_all('/./us', $value);
    return $count === false ? strlen($value) : $count;
}

function sanitizeText(string $value, bool $preserveNewlines = false): string
{
    $cleaned = str_replace("\r\n", "\n", $value);
    $cleaned = str_replace("\r", "\n", $cleaned);
    if ($preserveNewlines) {
        $cleaned = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $cleaned) ?? '';
        $cleaned = preg_replace("/\n{3,}/", "\n\n", $cleaned) ?? $cleaned;
    } else {
        $cleaned = preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $cleaned) ?? '';
        $cleaned = preg_replace('/\s{2,}/u', ' ', $cleaned) ?? $cleaned;
    }
    return trim($cleaned);
}

function verifySameOrigin(): void
{
    $host = strtolower((string)($_SERVER['HTTP_HOST'] ?? ''));
    if ($host === '') {
        return;
    }
    $origin = (string)($_SERVER['HTTP_ORIGIN'] ?? '');
    if ($origin !== '') {
        $parsedHost = strtolower((string)parse_url($origin, PHP_URL_HOST));
        $parsedPort = parse_url($origin, PHP_URL_PORT);
        $originHostPort = $parsedPort ? ($parsedHost . ':' . $parsedPort) : $parsedHost;
        if ($parsedHost !== $host && $originHostPort !== $host) {
            sendJson(403, ['ok' => false, 'error' => 'Yêu cầu không hợp lệ (cross-origin bị từ chối).']);
        }
    }
}

function ensureDataDir(string $dir): void
{
    if (!is_dir($dir)) {
        @mkdir($dir, 0750, true);
    }
}

function generateReviewId(): string
{
    $bytes = random_bytes(16);
    $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
    $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));
}

function computeStats(array $reviews): array
{
    $breakdown = ['5' => 0, '4' => 0, '3' => 0, '2' => 0, '1' => 0];
    $total = 0;
    $sum = 0;
    foreach ($reviews as $item) {
        $r = (int)($item['rating'] ?? 0);
        if ($r >= 1 && $r <= 5) {
            $breakdown[(string)$r] += 1;
            $sum += $r;
            $total += 1;
        }
    }
    return [
        'total' => $total,
        'average' => $total > 0 ? round($sum / $total, 2) : 0.0,
        'breakdown' => $breakdown,
    ];
}

function checkRateLimit(string $rateLimitPath, string $dataDir, array $config): void
{
    $cooldownSec = max(5, (int)($config['rate_limit_cooldown_sec'] ?? 15));
    $maxPerWindow = max(1, (int)($config['rate_limit_max_per_10m'] ?? 5));
    $windowSec = 600;
    $now = time();

    $rawIp = (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown');
    $ipHash = hash('sha256', __DIR__ . '|' . $rawIp);

    ensureDataDir($dataDir);
    $fp = @fopen($rateLimitPath, 'c+');
    if ($fp === false) {
        return;
    }

    try {
        if (!flock($fp, LOCK_EX)) {
            return;
        }
        $raw = stream_get_contents($fp);
        $records = is_string($raw) && $raw !== '' ? json_decode($raw, true) : [];
        if (!is_array($records)) {
            $records = [];
        }

        // Prune expired buckets across all keys
        foreach ($records as $hash => $timestamps) {
            if (!is_array($timestamps)) {
                unset($records[$hash]);
                continue;
            }
            $fresh = array_values(array_filter(
                $timestamps,
                static fn($ts): bool => is_int($ts) && ($now - $ts) < $windowSec
            ));
            if (count($fresh) === 0) {
                unset($records[$hash]);
            } else {
                $records[$hash] = $fresh;
            }
        }

        $mine = $records[$ipHash] ?? [];
        if (count($mine) > 0) {
            $lastTs = (int)end($mine);
            if (($now - $lastTs) < $cooldownSec) {
                $wait = $cooldownSec - ($now - $lastTs);
                sendJson(429, ['ok' => false, 'error' => "Bạn thao tác hơi nhanh, vui lòng đợi {$wait}s rồi thử lại."]);
            }
            if (count($mine) >= $maxPerWindow) {
                sendJson(429, ['ok' => false, 'error' => 'Bạn đã gửi nhiều đánh giá trong thời gian ngắn. Vui lòng thử lại sau ít phút.']);
            }
        }

        $mine[] = $now;
        $records[$ipHash] = $mine;

        rewind($fp);
        ftruncate($fp, 0);
        fwrite($fp, json_encode($records, JSON_UNESCAPED_SLASHES));
        fflush($fp);
    } finally {
        flock($fp, LOCK_UN);
        fclose($fp);
    }
}

function connectMySql(array $config): ?PDO
{
    $host = trim((string)($config['db_host'] ?? ''));
    $name = trim((string)($config['db_name'] ?? ''));
    $user = trim((string)($config['db_user'] ?? ''));
    $pass = (string)($config['db_pass'] ?? '');
    $port = (int)($config['db_port'] ?? 3306);

    if ($host === '' || $name === '' || $user === '') {
        return null;
    }

    $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $host, $port, $name);
    $pdo = new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);

    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS `observatory_reviews` (
            `id` VARCHAR(36) NOT NULL,
            `author` VARCHAR(48) NOT NULL,
            `rating` TINYINT UNSIGNED NOT NULL,
            `episode_id` VARCHAR(24) NOT NULL DEFAULT \'all\',
            `message` TEXT NOT NULL,
            `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (`id`),
            KEY `idx_episode_created` (`episode_id`, `created_at`),
            KEY `idx_created` (`created_at`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
    );

    return $pdo;
}

function readJsonReviews(string $path): array
{
    if (!is_file($path)) {
        return [];
    }
    $fp = @fopen($path, 'r');
    if ($fp === false) {
        return [];
    }
    try {
        flock($fp, LOCK_SH);
        $raw = stream_get_contents($fp);
        $parsed = is_string($raw) && $raw !== '' ? json_decode($raw, true) : [];
        return is_array($parsed) ? $parsed : [];
    } finally {
        flock($fp, LOCK_UN);
        fclose($fp);
    }
}

function mutateJsonReviews(string $path, string $dataDir, callable $mutator): array
{
    ensureDataDir($dataDir);
    $fp = @fopen($path, 'c+');
    if ($fp === false) {
        sendJson(500, ['ok' => false, 'error' => 'Không thể mở kho lưu đánh giá trên máy chủ.']);
    }
    try {
        if (!flock($fp, LOCK_EX)) {
            sendJson(503, ['ok' => false, 'error' => 'Máy chủ đang bận, vui lòng thử lại.']);
        }
        $raw = stream_get_contents($fp);
        $items = is_string($raw) && $raw !== '' ? json_decode($raw, true) : [];
        if (!is_array($items)) {
            $items = [];
        }

        $next = $mutator($items);
        if (count($next) > MAX_STORED_JSON_REVIEWS) {
            $next = array_slice($next, 0, MAX_STORED_JSON_REVIEWS);
        }

        rewind($fp);
        ftruncate($fp, 0);
        fwrite($fp, json_encode($next, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT));
        fflush($fp);
        return $next;
    } finally {
        flock($fp, LOCK_UN);
        fclose($fp);
    }
}

function normalizeRow(array $row): array
{
    return [
        'id' => (string)($row['id'] ?? ''),
        'author' => (string)($row['author'] ?? 'Anonymous'),
        'rating' => max(1, min(5, (int)($row['rating'] ?? 5))),
        'episodeId' => (string)($row['episode_id'] ?? $row['episodeId'] ?? 'all'),
        'message' => (string)($row['message'] ?? ''),
        'createdAt' => (string)($row['created_at'] ?? $row['createdAt'] ?? gmdate('c')),
    ];
}

$method = strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET'));

try {
    $pdo = connectMySql($config);
    $storageMode = $pdo !== null ? 'mysql' : 'json';

    if ($method === 'GET') {
        $episodeFilter = strtolower(trim((string)($_GET['episode'] ?? 'all')));
        if (!in_array($episodeFilter, ALLOWED_EPISODES, true)) {
            $episodeFilter = 'all';
        }
        $limit = max(1, min(100, (int)($_GET['limit'] ?? 50)));

        if ($pdo !== null) {
            if ($episodeFilter === 'all') {
                $stmt = $pdo->prepare('SELECT id, author, rating, episode_id, message, created_at FROM observatory_reviews ORDER BY created_at DESC LIMIT :lim');
                $stmt->bindValue(':lim', $limit, PDO::PARAM_INT);
                $stmt->execute();
                $rows = array_map('normalizeRow', $stmt->fetchAll());

                $statStmt = $pdo->query('SELECT rating, COUNT(*) AS cnt FROM observatory_reviews GROUP BY rating');
                $allForStats = [];
                foreach ($statStmt->fetchAll() as $g) {
                    $cnt = (int)$g['cnt'];
                    $r = (int)$g['rating'];
                    for ($i = 0; $i < $cnt; $i++) {
                        $allForStats[] = ['rating' => $r];
                    }
                }
                $stats = computeStats($allForStats);
            } else {
                $stmt = $pdo->prepare('SELECT id, author, rating, episode_id, message, created_at FROM observatory_reviews WHERE episode_id = :ep ORDER BY created_at DESC LIMIT :lim');
                $stmt->bindValue(':ep', $episodeFilter, PDO::PARAM_STR);
                $stmt->bindValue(':lim', $limit, PDO::PARAM_INT);
                $stmt->execute();
                $rows = array_map('normalizeRow', $stmt->fetchAll());

                $statStmt = $pdo->prepare('SELECT rating, COUNT(*) AS cnt FROM observatory_reviews WHERE episode_id = :ep GROUP BY rating');
                $statStmt->execute([':ep' => $episodeFilter]);
                $allForStats = [];
                foreach ($statStmt->fetchAll() as $g) {
                    $cnt = (int)$g['cnt'];
                    $r = (int)$g['rating'];
                    for ($i = 0; $i < $cnt; $i++) {
                        $allForStats[] = ['rating' => $r];
                    }
                }
                $stats = computeStats($allForStats);
            }
        } else {
            $all = array_map('normalizeRow', readJsonReviews($reviewsJsonPath));
            $filtered = $episodeFilter === 'all'
                ? $all
                : array_values(array_filter($all, static fn(array $item): bool => $item['episodeId'] === $episodeFilter));
            $stats = computeStats($filtered);
            $rows = array_slice($filtered, 0, $limit);
        }

        sendJson(200, [
            'ok' => true,
            'storage' => $storageMode,
            'episode' => $episodeFilter,
            'stats' => $stats,
            'reviews' => $rows,
        ]);
    }

    if ($method === 'POST') {
        verifySameOrigin();

        $contentType = strtolower((string)($_SERVER['CONTENT_TYPE'] ?? ''));
        if (strpos($contentType, 'application/json') === false) {
            sendJson(415, ['ok' => false, 'error' => 'Yêu cầu phải sử dụng định dạng application/json.']);
        }

        $rawBody = file_get_contents('php://input', false, null, 0, MAX_REQUEST_BYTES + 1);
        if (!is_string($rawBody) || $rawBody === '' || strlen($rawBody) > MAX_REQUEST_BYTES) {
            sendJson(400, ['ok' => false, 'error' => 'Dữ liệu gửi lên không hợp lệ hoặc quá dung lượng cho phép.']);
        }

        $body = json_decode($rawBody, true);
        if (!is_array($body)) {
            sendJson(400, ['ok' => false, 'error' => 'Định dạng JSON không hợp lệ.']);
        }

        // Silent honeypot reject for spam bots
        if (isset($body['website']) && trim((string)$body['website']) !== '') {
            sendJson(400, ['ok' => false, 'error' => 'Không thể xử lý yêu cầu.']);
        }

        $author = sanitizeText((string)($body['author'] ?? ''), false);
        $message = sanitizeText((string)($body['message'] ?? ''), true);
        $episodeId = strtolower(trim((string)($body['episodeId'] ?? 'all')));
        $ratingRaw = $body['rating'] ?? null;

        if (!is_int($ratingRaw) && !(is_numeric($ratingRaw) && (string)(int)$ratingRaw === trim((string)$ratingRaw))) {
            sendJson(400, ['ok' => false, 'error' => 'Vui lòng chọn mức đánh giá từ 1 đến 5 sao.']);
        }
        $rating = (int)$ratingRaw;
        if ($rating < 1 || $rating > 5) {
            sendJson(400, ['ok' => false, 'error' => 'Mức đánh giá phải nằm trong khoảng 1 đến 5 sao.']);
        }

        $authorLen = utf8Length($author);
        if ($authorLen < 2 || $authorLen > 40) {
            sendJson(400, ['ok' => false, 'error' => 'Tên hiển thị cần từ 2 đến 40 ký tự.']);
        }

        $msgLen = utf8Length($message);
        if ($msgLen < 2 || $msgLen > 500) {
            sendJson(400, ['ok' => false, 'error' => 'Nội dung bình luận cần từ 2 đến 500 ký tự.']);
        }

        if (!in_array($episodeId, ALLOWED_EPISODES, true)) {
            $episodeId = 'all';
        }

        checkRateLimit($rateLimitPath, $dataDir, $config);

        $createdAtIso = gmdate('c');
        $createdAtSql = gmdate('Y-m-d H:i:s');
        $review = [
            'id' => generateReviewId(),
            'author' => $author,
            'rating' => $rating,
            'episodeId' => $episodeId,
            'message' => $message,
            'createdAt' => $createdAtIso,
        ];

        if ($pdo !== null) {
            $stmt = $pdo->prepare(
                'INSERT INTO observatory_reviews (id, author, rating, episode_id, message, created_at)
                 VALUES (:id, :author, :rating, :ep, :msg, :created)'
            );
            $stmt->execute([
                ':id' => $review['id'],
                ':author' => $review['author'],
                ':rating' => $review['rating'],
                ':ep' => $review['episodeId'],
                ':msg' => $review['message'],
                ':created' => $createdAtSql,
            ]);
        } else {
            mutateJsonReviews($reviewsJsonPath, $dataDir, static function (array $items) use ($review): array {
                array_unshift($items, $review);
                return $items;
            });
        }

        sendJson(201, [
            'ok' => true,
            'storage' => $storageMode,
            'review' => $review,
        ]);
    }

    if ($method === 'DELETE') {
        verifySameOrigin();

        $adminHash = trim((string)($config['admin_delete_hash'] ?? ''));
        if ($adminHash === '') {
            sendJson(403, ['ok' => false, 'error' => 'Chức năng quản trị chưa được kích hoạt trong config.php.']);
        }

        $authHeader = (string)($_SERVER['HTTP_AUTHORIZATION'] ?? '');
        if (!preg_match('/^Bearer\s+(.+)$/i', $authHeader, $matches)) {
            sendJson(401, ['ok' => false, 'error' => 'Thiếu mã xác thực quản trị.']);
        }
        $token = trim($matches[1]);
        if ($token === '' || !password_verify($token, $adminHash)) {
            sendJson(403, ['ok' => false, 'error' => 'Mã xác thực quản trị không đúng.']);
        }

        $targetId = trim((string)($_GET['id'] ?? ''));
        if (!preg_match('/^[a-f0-9-]{8,36}$/i', $targetId)) {
            sendJson(400, ['ok' => false, 'error' => 'Mã bình luận không hợp lệ.']);
        }

        $deleted = false;
        if ($pdo !== null) {
            $stmt = $pdo->prepare('DELETE FROM observatory_reviews WHERE id = :id');
            $stmt->execute([':id' => $targetId]);
            $deleted = $stmt->rowCount() > 0;
        } else {
            mutateJsonReviews($reviewsJsonPath, $dataDir, static function (array $items) use ($targetId, &$deleted): array {
                $filtered = [];
                foreach ($items as $item) {
                    if ((string)($item['id'] ?? '') === $targetId) {
                        $deleted = true;
                        continue;
                    }
                    $filtered[] = $item;
                }
                return $filtered;
            });
        }

        if (!$deleted) {
            sendJson(404, ['ok' => false, 'error' => 'Không tìm thấy bình luận cần xóa.']);
        }
        sendJson(200, ['ok' => true, 'deletedId' => $targetId]);
    }

    sendJson(405, ['ok' => false, 'error' => 'Phương thức HTTP không được hỗ trợ.']);
} catch (Throwable $e) {
    error_log('[NEODITRONIX reviews API] ' . $e->getMessage());
    sendJson(500, ['ok' => false, 'error' => 'Đã xảy ra lỗi khi kết nối dữ liệu đánh giá.']);
}
