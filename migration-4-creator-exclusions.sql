CREATE TABLE IF NOT EXISTS creator_exclusions (level TEXT NOT NULL, creator_lower TEXT NOT NULL, excluded_by INTEGER, excluded_at INTEGER, PRIMARY KEY (level, creator_lower));
