package com.example.sentiment.service;

import com.example.sentiment.vo.StatsVO;

/**
 * 统计分析服务
 */
public interface StatsService {

    /**
     * 统计概览。
     *
     * @param category 分类过滤：personal / product；传 null 或空串表示统计全部
     * @param days     时间窗口（天）：null 或 <=0 表示不限时间
     */
    StatsVO overview(Long userId, String category, Integer days);
}
