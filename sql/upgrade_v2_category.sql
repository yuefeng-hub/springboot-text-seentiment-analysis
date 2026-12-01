-- ============================================================
-- 升级脚本 v1 → v2：给 sentiment_record 增加「分析分类」字段
-- 适用：已经建过库、且库里有历史记录的情况（新库直接跑 init.sql 即可）
-- 特性：幂等，重复执行不会报错
-- 执行：mysql -uroot -p < upgrade_v2_category.sql
-- ============================================================

USE sentiment_db;

-- ------------------------------------------------------------
-- 1. 增加 category 字段（幂等）
--    MySQL 8 不支持 ADD COLUMN IF NOT EXISTS，这里查 information_schema 再动态执行
-- ------------------------------------------------------------
SET @col_exists := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'sentiment_record'
    AND COLUMN_NAME = 'category'
);
SET @ddl := IF(@col_exists = 0,
  'ALTER TABLE sentiment_record ADD COLUMN category VARCHAR(20) NOT NULL DEFAULT ''personal'' COMMENT ''分析分类：personal 个人情感 / product 商品分析'' AFTER user_id',
  'SELECT ''[skip] category 字段已存在'' AS msg');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ------------------------------------------------------------
-- 2. 增加联合索引（幂等）
--    支撑「按分类分页查询」与「按分类统计」两条链路
-- ------------------------------------------------------------
SET @idx_exists := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'sentiment_record'
    AND INDEX_NAME = 'idx_user_cat_time'
);
SET @ddl := IF(@idx_exists = 0,
  'ALTER TABLE sentiment_record ADD KEY idx_user_cat_time (user_id, category, create_time)',
  'SELECT ''[skip] idx_user_cat_time 已存在'' AS msg');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ------------------------------------------------------------
-- 3. 历史数据回填
--    老记录建表时没有分类信息，加字段后默认全部是 personal。
--    这里按商品评论的常见特征词，把明显属于电商评论的记录划到 product。
--    —— 如果不想做这步自动回填，把下面这条 UPDATE 注释掉即可，
--       所有历史记录就都算作「个人情感」。
-- ------------------------------------------------------------
UPDATE sentiment_record
SET category = 'product'
WHERE category = 'personal'
  AND content REGEXP '价格|价|质量|快递|物流|客服|发货|商品|宝贝|好评|差评|回购|包装|材质|做工|手感|款式|面料|尺码|颜色|手机|耳机|充电|电池|续航|屏幕|拍照|像素|内存|配置|音质|口感|味道|使用体验|买|收到|下单|旗舰店|性价比';

-- ------------------------------------------------------------
-- 4. 迁移结果核对
-- ------------------------------------------------------------
SELECT category AS '分类',
       COUNT(*) AS '条数'
FROM sentiment_record
WHERE deleted = 0
GROUP BY category;
