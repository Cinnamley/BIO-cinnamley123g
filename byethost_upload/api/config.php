<?php
declare(strict_types=1);

/**
 * NEODITRONIX Observatory — ByetHost PHP & MySQL Configuration
 *
 * MAC DINH (KHONG CAN CAU HINH):
 * - De trong DB_HOST / DB_NAME / DB_USER / DB_PASS -> API tu dong luu binh luan
 *   & danh gia an toan vao thu muc /data/reviews.json (da khoa truy cap HTTP).
 *
 * KHI MUON DUNG MYSQL TREN BYETHOST:
 * - Mo VistaPanel -> MySQL Databases -> tao DB -> dien 4 dong ben duoi.
 * - Bang `observatory_reviews` se tu dong duoc tao o lan truy cap dau tien
 *   (hoac import file schema.sql trong phpMyAdmin).
 */
return [
    'db_host' => '',      // Vi du: 'sqlXXX.byethostXX.com'
    'db_name' => '',      // Vi du: 'bXX_12345678_observatory'
    'db_user' => '',      // Vi du: 'bXX_12345678'
    'db_pass' => '',      // Mat khau MySQL tren VistaPanel
    'db_port' => 3306,

    // Tuy chon: Ma bam bcrypt (password_hash('mat-khau', PASSWORD_BCRYPT))
    // neu muon xoa binh luan spam qua header Authorization: Bearer <mat-khau>.
    'admin_delete_hash' => '',

    // Gioi han chong spam theo IP (da bam SHA-256, khong luu IP tho)
    'rate_limit_cooldown_sec' => 15,
    'rate_limit_max_per_10m' => 5,
];
