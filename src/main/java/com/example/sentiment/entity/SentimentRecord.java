package com.example.sentiment.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import com.fasterxml.jackson.annotation.JsonFormat;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 情感分析记录实体
 */
@Data
@TableName("sentiment_record")
public class SentimentRecord {

    @TableId(type = IdType.AUTO)
    private Long id;

    private Long userId;

    /** 分析分类：personal 个人情感 / product 商品分析 */
    private String category;

    /** 待分析文本 */
    private String content;

    /** 情感结果：1 正向 / 0 中性 / -1 负向 */
    private Integer sentimentType;

    /** 情感得分 */
    private Double score;

    /** 置信度 0~1 */
    private Double confidence;

    /** 命中的情感关键词（逗号分隔） */
    private String keywords;

    /** 分析引擎标识 */
    private String engineType;

    /** 来源：single 单条分析 / batch 批量研判（见 SentimentSource） */
    private String source;

    /** 是否已人工复核：0 未复核 / 1 已复核 */
    private Integer reviewed;

    /**
     * 人工判定：1 正向 / 0 中性 / -1 负向；NULL 表示人工认可模型结果。
     * 统计口径仍按 sentimentType，本字段只用于展示与纠错率，不反写原值 ——
     * 否则历史统计会因为一次改判而前后不一致。
     */
    private Integer manualType;

    /** 分析时间（固定 yyyy-MM-dd HH:mm:ss 输出；LocalDateTime 不受 jackson.date-format 影响，须单独标注） */
    @JsonFormat(pattern = "yyyy-MM-dd HH:mm:ss")
    private LocalDateTime createTime;

    @TableLogic
    private Integer deleted;
}
