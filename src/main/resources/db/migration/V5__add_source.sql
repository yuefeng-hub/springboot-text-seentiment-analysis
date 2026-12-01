-- ============================================================
-- V5：给 sentiment_record 增加「来源」字段
--
-- 背景：聚议堂的批量研判是**逐条调用 /analysis/analyze** 落库的，
--       和析言台的单条分析走的是同一个接口，所以库里分不出这批记录
--       是"自己随手试一句"还是"一次性研判了 200 条评论"。
--       存照楼想按来源筛的时候只能干瞪眼。
--
-- 取值：single（单条分析，默认）/ batch（批量研判）
--
-- ⚠️ 历史数据全部落在 single：加字段之前无法区分，这是无信息可回溯的，
--    不做任何猜测性回填（按关键词猜来源等于造假数据）。
-- ============================================================

-- ------------------------------------------------------------
-- 1. source 字段
-- ------------------------------------------------------------
SET @col_exists := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'sentiment_record'
    AND COLUMN_NAME = 'source'
);
SET @ddl := IF(@col_exists = 0,
  'ALTER TABLE sentiment_record ADD COLUMN source VARCHAR(20) NOT NULL DEFAULT ''single'' COMMENT ''来源：single 单条分析 / batch 批量研判'' AFTER engine_type',
  'DO 0');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ------------------------------------------------------------
-- 2. 联合索引：支撑「按来源分页」与「按来源统计」
--    和 idx_user_cat_time 同构，避免按来源筛时走全表
-- ------------------------------------------------------------
SET @idx_exists := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'sentiment_record'
    AND INDEX_NAME = 'idx_user_source_time'
);
SET @ddl := IF(@idx_exists = 0,
  'ALTER TABLE sentiment_record ADD KEY idx_user_source_time (user_id, source, create_time)',
  'DO 0');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
