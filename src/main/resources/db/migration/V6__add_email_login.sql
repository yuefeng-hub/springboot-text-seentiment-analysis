-- ============================================================
-- V6：邮箱登录 / 注册验证
--
-- 背景：原注册登录只认「用户名 + 密码」。本迁移为邮箱验证码登录补齐两张表结构：
--   1) sys_user 增加 email 字段（注册时核验邮箱，可作登录凭据）
--   2) 新建 email_code 验证码表（发码、校验、防重放）
--
-- 设计约定：
--   - email 允许为空（历史 admin 账号没有邮箱），但注册的新账号必填；
--     非空时唯一，防止同一邮箱重复注册。
--   - 验证码 5 分钟有效，发送间隔 60 秒，校验成功即失效（防重放）。
-- ============================================================

-- ------------------------------------------------------------
-- 1. sys_user.email
-- ------------------------------------------------------------
SET @col_exists := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'sys_user'
    AND COLUMN_NAME = 'email'
);
SET @ddl := IF(@col_exists = 0,
  'ALTER TABLE sys_user ADD COLUMN email VARCHAR(100) DEFAULT NULL COMMENT ''邮箱（登录凭据之一）'' AFTER nickname',
  'DO 0');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 唯一索引：非空邮箱唯一，空值不参与（MySQL 允许 NULL 重复）
SET @idx_exists := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'sys_user'
    AND INDEX_NAME = 'uk_email'
);
SET @ddl := IF(@idx_exists = 0,
  'ALTER TABLE sys_user ADD UNIQUE KEY uk_email (email)',
  'DO 0');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ------------------------------------------------------------
-- 2. email_code 验证码表
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS email_code (
  id          BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
  email       VARCHAR(100) NOT NULL COMMENT '邮箱',
  code        VARCHAR(10)  NOT NULL COMMENT '6 位验证码',
  purpose     VARCHAR(20)  NOT NULL DEFAULT 'LOGIN' COMMENT '用途：LOGIN 登录 / REGISTER 注册',
  expired_at  DATETIME     NOT NULL COMMENT '过期时间',
  used        TINYINT      NOT NULL DEFAULT 0 COMMENT '是否已用：0 否 1 是',
  create_time DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '发送时间',
  PRIMARY KEY (id),
  KEY idx_email_purpose (email, purpose, create_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='邮箱验证码表';
