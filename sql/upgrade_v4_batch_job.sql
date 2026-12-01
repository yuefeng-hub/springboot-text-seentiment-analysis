-- 聚议堂批次存档
-- 批量研判的结果此前只在内存里，刷新即失，只能导出 CSV。这里按批次留档，支持回看与删除。
-- 幂等：重复执行不会报错。
CREATE TABLE IF NOT EXISTS batch_job (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL COMMENT '所属用户',
  scene_key VARCHAR(32) NOT NULL COMMENT '场景预设标识：ecom / public / feedback',
  title VARCHAR(120) NOT NULL COMMENT '批次标题，由前端按场景与条数生成',
  total INT NOT NULL DEFAULT 0 COMMENT '明细条数',
  group_count INT NOT NULL DEFAULT 0 COMMENT '分组数',
  neg_count INT NOT NULL DEFAULT 0 COMMENT '负向条数（列表页快速展示用，免得解 payload）',
  payload LONGTEXT NOT NULL COMMENT '完整明细 JSON：{ warnThreshold, rows[] }',
  create_time DATETIME NOT NULL,
  KEY idx_job_user_time (user_id, create_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='聚议堂批量研判批次存档';
