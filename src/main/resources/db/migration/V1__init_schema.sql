-- ============================================================
-- V1 初始结构（4 张表）
--
-- 与早期手工执行的 sql/init.sql 的差异（为什么不能直接搬）：
--   1. **去掉全部 DROP TABLE IF EXISTS** —— 那份脚本是"从零建库"用的，
--      Flyway 会在**已有数据的老库**上执行 V1，一句 DROP 就把数据清了。
--   2. 全部改成 CREATE TABLE IF NOT EXISTS，让"老库已存在"变成正常的空操作。
--   3. 去掉 CREATE DATABASE / USE —— 库由 JDBC 连接串决定，Flyway 只负责表。
--   4. 种子数据改 INSERT IGNORE，靠 uk_word 去重，重复执行不报错。
--
-- 老库升级路径：Flyway 会先插一条 version=0 的基线，再从 V1 开始跑；
-- 因为全是 IF NOT EXISTS / IF(@col_exists=0)，对已有结构和数据都是无害的。
-- ============================================================

-- ------------------------------------------------------------
-- 1. 用户表
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sys_user (
  id          BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
  username    VARCHAR(50)  NOT NULL COMMENT '用户名',
  password    VARCHAR(100) NOT NULL COMMENT '密码（BCrypt 加密）',
  nickname    VARCHAR(50)  DEFAULT NULL COMMENT '昵称',
  avatar      VARCHAR(255) DEFAULT NULL COMMENT '头像 URL',
  role        VARCHAR(20)  NOT NULL DEFAULT 'USER' COMMENT '角色：USER / ADMIN',
  create_time DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  deleted     TINYINT      NOT NULL DEFAULT 0 COMMENT '逻辑删除：0 否 1 是',
  PRIMARY KEY (id),
  UNIQUE KEY uk_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户表';

-- ------------------------------------------------------------
-- 2. 情感分析记录表
--    这里一次性给到最新结构（含 category / reviewed / manual_type），
--    新库跑完 V1 就齐了；老库缺列由 V2 / V3 补。
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sentiment_record (
  id             BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
  user_id        BIGINT       NOT NULL COMMENT '所属用户',
  category       VARCHAR(20)  NOT NULL DEFAULT 'personal' COMMENT '分析分类：personal 个人情感 / product 商品分析',
  content        TEXT         NOT NULL COMMENT '待分析文本',
  sentiment_type TINYINT      NOT NULL DEFAULT 0 COMMENT '情感结果：1 正向 / 0 中性 / -1 负向',
  score          DECIMAL(8,4) DEFAULT 0 COMMENT '情感得分',
  confidence     DECIMAL(8,4) DEFAULT 0 COMMENT '置信度（0~1）',
  keywords       VARCHAR(255) DEFAULT NULL COMMENT '命中的情感关键词（逗号分隔）',
  engine_type    VARCHAR(20)  NOT NULL DEFAULT 'dictionary' COMMENT '分析引擎：dictionary',
  reviewed       TINYINT      NOT NULL DEFAULT 0 COMMENT '是否已人工复核：0 未复核 / 1 已复核',
  manual_type    TINYINT      NULL DEFAULT NULL COMMENT '人工判定：1 正向 / 0 中性 / -1 负向；NULL 表示认可模型结果',
  create_time    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '分析时间',
  deleted        TINYINT      NOT NULL DEFAULT 0 COMMENT '逻辑删除：0 否 1 是',
  PRIMARY KEY (id),
  KEY idx_user_time (user_id, create_time),
  KEY idx_user_cat_time (user_id, category, create_time),
  KEY idx_user_reviewed (user_id, reviewed)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='情感分析记录表';

-- ------------------------------------------------------------
-- 3. 情感词典表（管理员自定义词，运行时与内置 CSV 合并生效）
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sentiment_dict (
  id          BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
  word        VARCHAR(50)  NOT NULL COMMENT '情感词',
  polarity    TINYINT      NOT NULL COMMENT '极性：1 正向 / -1 负向',
  weight      DECIMAL(6,2) NOT NULL DEFAULT 1.00 COMMENT '情感强度权重',
  category    VARCHAR(50)  DEFAULT NULL COMMENT '类别（可选，如 名词/动词/评价词）',
  is_custom   TINYINT      NOT NULL DEFAULT 1 COMMENT '是否自定义：1 用户自定义 / 0 内置',
  create_time DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_word (word)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='情感词典表';

-- ------------------------------------------------------------
-- 4. 操作日志表（用于论文"系统测试"章节的审计展示）
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sys_log (
  id          BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
  user_id     BIGINT       DEFAULT NULL COMMENT '操作用户',
  action      VARCHAR(100) DEFAULT NULL COMMENT '操作描述',
  detail      VARCHAR(500) DEFAULT NULL COMMENT '操作详情',
  create_time DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '操作时间',
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='操作日志表';

-- ------------------------------------------------------------
-- 5. 示例情感词（靠 uk_word 去重，重复执行无副作用）
-- ------------------------------------------------------------
INSERT IGNORE INTO sentiment_dict (word, polarity, weight, category, is_custom) VALUES
  ('性价比高', 1, 2.0, '评价词', 1),
  ('服务态度差', -1, 2.0, '评价词', 1),
  ('强烈推荐', 1, 2.5, '评价词', 1);
