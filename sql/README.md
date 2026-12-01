# sql/ 目录说明

⚠️ **这里的 .sql 文件已经不是执行入口了。**

数据库结构现在由 **Flyway** 管理，脚本在：

```
src/main/resources/db/migration/
  V1__init_schema.sql     建 4 张表（幂等）
  V2__add_category.sql    sentiment_record.category + 索引 + 历史回填
  V3__add_review.sql      reviewed / manual_type + 索引
  V4__add_batch_job.sql   聚议堂批次存档表
```

应用启动时自动执行未应用过的版本，版本记录在 `flyway_schema_history` 表。
**新加表 / 加字段请新增 `V5__xxx.sql`，不要再往 `init.sql` 里改。**

## 本目录保留什么

- `init.sql`、`upgrade_v2_*.sql`、`upgrade_v3_*.sql`、`upgrade_v4_*.sql`
  —— 历史手工脚本，仅作存档。内容已全部收编进 `db/migration`。
  留着是为了能对照"当初是怎么改的"，**不要手工执行**，会和 Flyway 的版本记录打架。

- `backup/`
  —— 数据备份（`mysqldump` 产物），不进版本控制之外的处理。

## 为什么当初要改成 Flyway

改表靠"记得执行哪个脚本"迟早出事：换台机器、给同学演示、答辩前重装系统，
只要漏跑一个 `upgrade_v3`，代码就会因为缺列直接报错。
Flyway 把"当前库是什么结构"变成可查询的事实（`SELECT * FROM flyway_schema_history`），
而不是靠记忆。
