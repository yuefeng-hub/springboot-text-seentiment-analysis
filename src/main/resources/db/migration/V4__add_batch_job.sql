-- ============================================================
-- V4：聚议堂批次存档
--
-- 批量研判的结果此前只在内存里，刷新即失，只能导出 CSV。
-- 这里按批次留档，支持回看与删除。
--
-- 注意：payload 存整串明细 JSON（LONGTEXT）。
--      列表接口**不查这一列**，否则 20 个批次 × 几百 KB 响应会到几 MB；
--      条数 / 分组数 / 负向数在保存时算好存成列。
-- ============================================================
CREATE TABLE IF NOT EXISTS batch_job (
  id          BIGINT       NOT NULL AUTO_INCREMENT,
  user_id     BIGINT       NOT NULL COMMENT '所属用户',
  scene_key   VARCHAR(32)  NOT NULL COMMENT '场景预设标识：ecommerce / opinion / feedback',
  title       VARCHAR(120) NOT NULL COMMENT '批次标题，由前端按场景与条数生成',
  total       INT          NOT NULL DEFAULT 0 COMMENT '明细条数',
  group_count INT          NOT NULL DEFAULT 0 COMMENT '分组数',
  neg_count   INT          NOT NULL DEFAULT 0 COMMENT '负向条数（列表页快速展示用，免得解 payload）',
  payload     LONGTEXT     NOT NULL COMMENT '完整明细 JSON：{ warnThreshold, rows[] }',
  create_time DATETIME     NOT NULL COMMENT '创建时间',
  PRIMARY KEY (id),
  KEY idx_job_user_time (user_id, create_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='聚议堂批量研判批次存档';
