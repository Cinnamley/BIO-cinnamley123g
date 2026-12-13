-- NEODITRONIX Observatory — Visitor Comments & Ratings Table (ByetHost MySQL / MariaDB)
-- Optional: api/comments.php also auto-creates this table when MySQL credentials are set.

CREATE TABLE IF NOT EXISTS `observatory_reviews` (
  `id` VARCHAR(36) NOT NULL,
  `author` VARCHAR(48) NOT NULL,
  `rating` TINYINT UNSIGNED NOT NULL,
  `episode_id` VARCHAR(24) NOT NULL DEFAULT 'all',
  `message` TEXT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_episode_created` (`episode_id`, `created_at`),
  KEY `idx_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
