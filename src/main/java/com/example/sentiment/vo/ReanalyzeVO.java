package com.example.sentiment.vo;

import lombok.Data;

/**
 * 重新研判的结果统计。
 *
 * 只覆盖模型侧字段（类型 / 得分 / 置信度 / 关键词），人工复核结论不动，
 * 所以这里单独给出 skipped，让前端能说清「有几条因为已复核而没动」。
 */
@Data
public class ReanalyzeVO {

    /** 实际重算的条数 */
    private int scanned;

    /** 其中判定结果发生变化的条数 */
    private int changed;

    /** 因已人工复核而跳过的条数 */
    private int skipped;
}
