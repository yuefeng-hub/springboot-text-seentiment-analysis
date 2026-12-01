package com.example.sentiment.dto;

import lombok.Data;

/**
 * 人工复核请求体。
 *
 * <p>语义：
 * <ul>
 *   <li>{@code type} 为 1 / 0 / -1 —— 人工认为应为该情感，记为「已复核 + 改判」；</li>
 *   <li>{@code type} 为 {@code null} —— 人工认可模型结果，记为「已复核」但 {@code manualType} 留空；</li>
 *   <li>撤销复核走 DELETE，不复用这个字段，避免「null 到底算认可还是算撤销」的歧义。</li>
 * </ul>
 */
@Data
public class ReviewDTO {

    /** 人工判定：1 正向 / 0 中性 / -1 负向；null 表示认可模型结果 */
    private Integer type;
}
