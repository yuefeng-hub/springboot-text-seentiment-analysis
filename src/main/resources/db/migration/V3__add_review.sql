-- ============================================================
-- V3：给 sentiment_record 增加「人工复核」字段
--
-- 背景：词级模型对让步/对冲句式（「谈不上多惊艳」）分不清，判定会偏。
--       与其硬调词表刷分，不如允许用户对单条结果做人工改判，
--       再把「复核覆盖率 / 纠错率」当作模型的可用性指标展示出来。
--
-- 口径约定：统计页的分布与正向率**仍按模型结果 sentiment_type 计**，
--          人工判定只用于展示与「纠错率」，不覆盖原始结果，
--          这样历史统计不会因为一次改判而前后不一致。
-- ============================================================

-- ------------------------------------------------------------
-- 1. reviewed
-- ------------------------------------------------------------
SET @col_exists := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'sentiment_record'
    AND COLUMN_NAME = 'reviewed'
);
SET @ddl := IF(@col_exists = 0,
  'ALTER TABLE sentiment_record ADD COLUMN reviewed TINYINT NOT NULL DEFAULT 0 COMMENT ''是否已人工复核：0 未复核 / 1 已复核'' AFTER engine_type',
  'DO 0');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ------------------------------------------------------------
-- 2. manual_type（NULL = 人工认为模型判对了；非 NULL = 人工改判为该类型）
-- ------------------------------------------------------------
SET @col_exists := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'sentiment_record'
    AND COLUMN_NAME = 'manual_type'
);
SET @ddl := IF(@col_exists = 0,
  'ALTER TABLE sentiment_record ADD COLUMN manual_type TINYINT NULL DEFAULT NULL COMMENT ''人工判定：1 正向 / 0 中性 / -1 负向；NULL 表示认可模型结果'' AFTER reviewed',
  'DO 0');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ------------------------------------------------------------
-- 3. 复核状态索引（统计页按 user_id + reviewed 过滤，避免全表扫）
-- ------------------------------------------------------------
SET @idx_exists := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'sentiment_record'
    AND INDEX_NAME = 'idx_user_reviewed'
);
SET @ddl := IF(@idx_exists = 0,
  'ALTER TABLE sentiment_record ADD KEY idx_user_reviewed (user_id, reviewed)',
  'DO 0');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
