<?php
declare(strict_types=1);

// NEODITRONIX Observatory — PHP Entrypoint for ByetHost / Apache Hosting
header('Content-Type: text/html; charset=UTF-8');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('Cache-Control: no-cache, must-revalidate');

$appHtmlPath = __DIR__ . '/app.html';
if (!is_file($appHtmlPath)) {
    http_response_code(503);
    echo '<!doctype html><meta charset="utf-8"><title>Observatory Unavailable</title><p>Build artifact app.html not found. Upload the full byethost_upload folder.</p>';
    exit;
}

readfile($appHtmlPath);
