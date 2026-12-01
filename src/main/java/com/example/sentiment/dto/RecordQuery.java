package com.example.sentiment.dto;

import lombok.Data;

/**
 * 分析记录的分页查询条件。
 *
 * <p>用对象承载查询参数，避免 service 方法签名随筛选项增加而不断膨胀；
 * Spring 会把同名的 query string 参数自动绑定到字段上。</p>
 */
@Data
public class RecordQuery {

    /** 页码，从 1 开始 */
    private long page = 1;

    /** 每页条数 */
    private long size = 10;

    /** 分类过滤：personal / product；null 或空串表示全部 */
    private String category;

    /** 正文模糊搜索；null 或空串表示不过滤 */
    private String keyword;

    /** 情感类型过滤：1 正向 / 0 中性 / -1 负向；null 表示全部 */
    private Integer sentimentType;

    /**
     * 复核状态过滤：
     * <ul>
     *   <li>{@code reviewed}    —— 已复核（含认可与改判）</li>
     *   <li>{@code unreviewed}  —— 还没人看过</li>
     *   <li>{@code corrected}   —— 已复核且被改判</li>
     * </ul>
     * 其它值一律忽略，避免前端传脏值时查出空列表。
     */
    private String reviewStatus;

    /**
     * 来源过滤：single（单条分析）/ batch（批量研判）；
     * null、空串或非法值表示全部。
     */
    private String source;
}
