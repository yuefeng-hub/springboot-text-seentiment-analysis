package com.example.sentiment.service;

import com.example.sentiment.vo.SentimentResult;

import java.util.List;

/**
 * 情感分析服务
 */
public interface AnalysisService {

    /**
     * 单条分析并保存记录。
     *
     * @param category 分类，见 {@link com.example.sentiment.common.SentimentCategory}
     * @param source   来源，见 {@link com.example.sentiment.common.SentimentSource}；
     *                 两个入口（析言台 / 聚议堂）共用本方法，靠它区分记录归属
     */
    SentimentResult analyze(Long userId, String content, String category, String source);

    /**
     * 批量分析，**刻意不落库**，仅返回结果列表。
     *
     * <p>为什么不能落库：修典司的「批量导入 / 引擎自检」要对 200 个词条各跑一次分析，
     * 如果这里也写 {@code sentiment_record}，用户的存照楼会凭空多出 200 条测试垃圾记录。
     * 这是本方法存在的唯一理由 —— 它是个「只算不存」的纯函数。</p>
     *
     * <p>需要落库的批量场景（聚议堂研判）走的是**逐条** {@code /analysis/analyze}：
     * 单条失败只影响那一条，进度也能逐条回报给前端。两条路各有用途，别合并。</p>
     */
    List<SentimentResult> batchAnalyze(List<String> contents);
}
