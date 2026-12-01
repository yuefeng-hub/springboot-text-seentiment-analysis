package com.example.sentiment.dto;

import lombok.Data;

import java.util.List;
import java.util.Map;

/**
 * 保存一次批量研判的结果。
 *
 * rows 是前端 analyzed 数组的**原样透传**：每条含 { id, group, text, sentimentType,
 * sentimentLabel, score, confidence, keywords, ok }，后端不解析、不重组，
 * 直接序列化进 payload —— 字段要跟着前端演化，后端没必要跟着改一遍。
 */
@Data
public class BatchSaveDTO {

    private String sceneKey;

    private String title;

    /** 当前设置的异常阈值，回看时要还原成同样的分组判定 */
    private Integer warnThreshold;

    private List<Map<String, Object>> rows;
}
