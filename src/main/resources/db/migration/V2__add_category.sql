-- ============================================================
-- V2：给 sentiment_record 增加「分析分类」字段
--
-- 由 sql/upgrade_v2_category.sql 收编而来。
-- MySQL 8 不支持 ADD COLUMN IF NOT EXISTS，所以查 information_schema 再动态执行，
-- 保证在新库（V1 已建好该列）和老库（缺列）上都能跑通。
-- ============================================================

-- ------------------------------------------------------------
-- 1. category 字段
-- ------------------------------------------------------------
SET @col_exists := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'sentiment_record'
    AND COLUMN_NAME = 'category'
);
SET @ddl := IF(@col_exists = 0,
  'ALTER TABLE sentiment_record ADD COLUMN category VARCHAR(20) NOT NULL DEFAULT ''personal'' COMMENT ''分析分类：personal 个人情感 / product 商品分析'' AFTER user_id',
  'DO 0');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ------------------------------------------------------------
-- 2. 联合索引
-- ------------------------------------------------------------
SET @idx_exists := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'sentiment_record'
    AND INDEX_NAME = 'idx_user_cat_time'
);
SET @ddl := IF(@idx_exists = 0,
  'ALTER TABLE sentiment_record ADD KEY idx_user_cat_time (user_id, category, create_time)',
  'DO 0');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ------------------------------------------------------------
-- 3. 历史数据回填
--    老记录建表时没有分类信息，加字段后默认全是 personal。
--    这里按商品评论的常见特征词，把明显属于电商评论的记录划到 product。
--    只影响 category='personal' 的行，重复执行结果一致（已划走的不再匹配）。
-- ------------------------------------------------------------
UPDATE sentiment_record
SET category = 'product'
WHERE category = 'personal'
  AND deleted = 0
  AND content REGEXP '价格|价|质量|快递|物流|客服|发货|商品|宝贝|好评|差评|回购|包装|材质|做工|手感|款式|面料|尺码|颜色|手机|耳机|充电|电池|续航|屏幕|拍照|像素|内存|配置|音质|口感|味道|使用体验|买|收到|下单|旗舰店|性价比';
