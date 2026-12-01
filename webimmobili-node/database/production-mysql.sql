CREATE TABLE IF NOT EXISTS node_sessions (
    sid VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
    expires_at BIGINT UNSIGNED NOT NULL,
    data MEDIUMTEXT NOT NULL,
    KEY node_sessions_expiry_idx (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS node_rate_limits (
    client_key VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
    expires_at BIGINT UNSIGNED NOT NULL,
    hits INT UNSIGNED NOT NULL,
    KEY node_rate_limits_expiry_idx (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;