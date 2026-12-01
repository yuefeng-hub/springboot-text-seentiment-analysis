package com.example.sentiment.vo;

import lombok.Data;

import java.util.List;
import java.util.Map;

/**
 * 统计概览 VO
 */
@Data
public class StatsVO {

    /** 分析总条数 */
    private Long total;

    /** 本次统计的分类：null 表示全部 */
    private String category;

    /** 本次统计的时间窗口（天）：0 表示不限时间 */
    private Integer days;

    /** 正向率（%） */
    private Double positiveRate;

    /** 情感分布：key=sentimentType, value=count */
    private Map<String, Long> distribution;

    /** 趋势：元素含 d(日期)、type、cnt。窗口内逐日聚合 */
    private List<Map<String, Object>> trend;

    /**
     * 趋势实际覆盖的天数（含今天）。
     * 前端拿它算标题文案；横轴刻度用 trendLabels，别自己按天数推日期。
     */
    private Integer trendDays;

    /** 趋势的聚合粒度：day（逐日）/ week（按周归并到周一） */
    private String trendGranularity;

    /**
     * 趋势横轴刻度，格式 yyyy-MM-dd，与 trend 里的 d 同格式（周粒度时是周一）。
     * 由后端按窗口生成 —— 空档期也要有刻度，否则折线会退化成孤立的散点。
     */
    private List<String> trendLabels;

    /**
     * 分类构成：key=category(personal/product), value=count。
     * 随时间窗口变化（天数为 0 时即全部记录），
     * 供统计页画分类切换标签上的条数 —— 标签数字必须与图表的统计口径一致。
     */
    private Map<String, Long> byCategory;

    /** 已人工复核的条数（与上方 total 同一口径） */
    private Long reviewedCount;

    /** 已复核且人工改判过的条数（manualType 与模型结果不一致） */
    private Long correctedCount;
}
