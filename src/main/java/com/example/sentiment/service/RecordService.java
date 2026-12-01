package com.example.sentiment.service;

import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.example.sentiment.dto.RecordQuery;
import com.example.sentiment.entity.SentimentRecord;
import com.example.sentiment.vo.ReanalyzeVO;

import java.util.List;

/**
 * 分析记录服务
 */
public interface RecordService {

    /**
     * 分页查询本人的分析记录，支持分类 / 正文关键字 / 情感类型三重过滤。
     *
     * @param query 查询条件；字段为空表示该项不参与过滤
     */
    Page<SentimentRecord> pageByUser(Long userId, RecordQuery query);

    boolean delete(Long userId, Long id);

    /**
     * 标记人工复核。
     *
     * @param type 人工判定 1/0/-1；传 null 表示「认可模型结果」（只记复核，不改判）
     * @return false 表示记录不存在或不属于该用户
     */
    boolean review(Long userId, Long id, Integer type);

    /**
     * 撤销复核，回到未复核状态。
     *
     * @return false 表示记录不存在或不属于该用户
     */
    boolean cancelReview(Long userId, Long id);

    /**
     * 批量复核（一次 SQL，不逐条循环）。
     * 条件里带 user_id，他人记录会被自然排除而不是报错。
     *
     * @param type 人工判定 1/0/-1；null 表示「认可模型结果」
     * @return 实际更新的条数（可能小于 ids.size()，差额即他人记录或已删除的）
     */
    int reviewBatch(Long userId, List<Long> ids, Integer type);

    /**
     * 批量删除（逻辑删除）。
     *
     * @return 实际删除的条数
     */
    int deleteBatch(Long userId, List<Long> ids);

    /**
     * 按当前词典重新研判一条记录。
     * 只覆盖模型侧字段（类型 / 得分 / 置信度 / 关键词 / 引擎标识），
     * reviewed 与 manual_type 原样保留 —— 人工复核是独立的一层结论，不该被重算冲掉。
     *
     * @return 重算后的记录；null 表示记录不存在或不属于该用户
     */
    SentimentRecord reanalyze(Long userId, Long id);

    /**
     * 批量重新研判。ids 为空表示「该用户全部未复核记录」（受扫描上限约束）。
     * 已人工复核的记录一律跳过，避免重算把模型结果拉到人工改判的同一侧后，
     * 「已改判」筛选和纠错率统计跟着失真。
     */
    ReanalyzeVO reanalyzeBatch(Long userId, List<Long> ids);
}
