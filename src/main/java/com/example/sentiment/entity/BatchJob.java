package com.example.sentiment.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 聚议堂批次存档。
 *
 * 批量研判逐个走 /analysis/analyze，结果留在内存里，页面一刷新就没了 ——
 * 只做了 CSV 导出，等于「看完就得存盘」。这里按批次留档，支持回看与删除。
 *
 * payload 里是完整明细 JSON（500 条约几百 KB），列表接口**不查这一列**，
 * 否则拉 20 个批次就是几 MB 的响应。
 */
@Data
@TableName("batch_job")
public class BatchJob {

    @TableId(type = IdType.AUTO)
    private Long id;

    private Long userId;

    /** 场景预设标识：ecom / public / feedback */
    private String sceneKey;

    /** 批次标题，前端按「场景名 + 条数」生成 */
    private String title;

    /** 明细条数 */
    private Integer total;

    /** 分组数 */
    private Integer groupCount;

    /** 负向条数：列表页要显示，存成列免得为了一个数字去解 payload */
    private Integer negCount;

    /** 完整明细 JSON：{ warnThreshold, rows[] } */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    private String payload;

    @JsonFormat(pattern = "yyyy-MM-dd HH:mm:ss")
    private LocalDateTime createTime;
}
