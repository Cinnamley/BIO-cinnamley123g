import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, 'dist');
const PHP_DIR = path.join(ROOT, 'php');
const OUT_DIR = path.join(ROOT, 'byethost_upload');

if (!fs.existsSync(DIST_DIR)) {
  console.error('Error: dist/ directory not found. Run "npm run build" first.');
  process.exit(1);
}

if (!fs.existsSync(PHP_DIR)) {
  console.error('Error: php/ directory not found.');
  process.exit(1);
}

// Clean & recreate byethost_upload/
fs.rmSync(OUT_DIR, { recursive: true, force: true });
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.cpSync(DIST_DIR, OUT_DIR, { recursive: true });

// Route built HTML through index.php as app.html so ByetHost runs natively on PHP
const builtIndexHtml = path.join(OUT_DIR, 'index.html');
const appHtmlTarget = path.join(OUT_DIR, 'app.html');
if (fs.existsSync(builtIndexHtml)) {
  fs.renameSync(builtIndexHtml, appHtmlTarget);
}

// Copy PHP entrypoint, API, config, SQL schema, and protected data/ directory
fs.cpSync(PHP_DIR, OUT_DIR, { recursive: true });

// Pre-seed an empty reviews.json so ByetHost flat-file mode works immediately on upload
const dataDir = path.join(OUT_DIR, 'data');
fs.mkdirSync(dataDir, { recursive: true });
const seedReviewsPath = path.join(dataDir, 'reviews.json');
if (!fs.existsSync(seedReviewsPath)) {
  fs.writeFileSync(seedReviewsPath, '[]\n', 'utf8');
}

// Write Apache / ByetHost-safe .htaccess with PHP DirectoryIndex, config protection, MIME types & caching
const htaccess = `# ByetHost / Apache PHP Hosting Configuration
DirectoryIndex index.php index.html
Options -Indexes

# Block direct HTTP access to internal template, SQL schema, and PHP config
<FilesMatch "^(app\\.html|schema\\.sql|config\\.php)$">
  <IfModule mod_authz_core.c>
    Require all denied
  </IfModule>
  <IfModule !mod_authz_core.c>
    Order allow,deny
    Deny from all
  </IfModule>
</FilesMatch>

<IfModule mod_mime.c>
  AddType application/javascript .js .mjs
  AddType application/manifest+json .webmanifest
  AddType text/css .css
  AddType audio/mp4 .m4a
  AddType audio/mpeg .mp3
  AddType audio/ogg .ogg
  AddType font/woff .woff
  AddType font/ttf .ttf
  AddType image/jpeg .jpg .jpeg
  AddType image/webp .webp
  AddType image/gif .gif
  AddType image/png .png
  AddType image/svg+xml .svg
  AddType image/x-icon .ico
</IfModule>

<IfModule mod_expires.c>
  ExpiresActive On
  ExpiresByType text/html "access plus 0 seconds"
  ExpiresByType application/json "access plus 0 seconds"
  ExpiresByType application/manifest+json "access plus 0 seconds"
  ExpiresByType application/javascript "access plus 30 days"
  ExpiresByType text/css "access plus 30 days"
  ExpiresByType image/webp "access plus 30 days"
  ExpiresByType image/png "access plus 30 days"
  ExpiresByType image/jpeg "access plus 30 days"
  ExpiresByType image/gif "access plus 30 days"
  ExpiresByType font/woff "access plus 30 days"
  ExpiresByType font/ttf "access plus 30 days"
  ExpiresByType audio/mp4 "access plus 30 days"
  ExpiresByType audio/mpeg "access plus 30 days"
  ExpiresByType audio/ogg "access plus 30 days"
</IfModule>

<FilesMatch "^(sw\\.js|registerSW\\.js|manifest\\.webmanifest)$">
  <IfModule mod_headers.c>
    Header set Cache-Control "no-cache, no-store, must-revalidate"
  </IfModule>
</FilesMatch>

<IfModule mod_deflate.c>
  AddOutputFilterByType DEFLATE text/html text/css application/javascript application/json image/svg+xml
</IfModule>
`;

fs.writeFileSync(path.join(OUT_DIR, '.htaccess'), htaccess, 'utf8');

// Compute final upload bundle stats
let fileCount = 0;
let totalBytes = 0;
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else {
      fileCount += 1;
      totalBytes += fs.statSync(full).size;
    }
  }
}
walk(OUT_DIR);

const totalMb = (totalBytes / (1024 * 1024)).toFixed(2);
console.log(`[build:byethost] PHP bundle ready at ./byethost_upload/ (${fileCount} files, ${totalMb} MB)`);
