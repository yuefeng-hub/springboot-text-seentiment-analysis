package com.example.sentiment.dto;

import lombok.Data;

import javax.validation.constraints.NotBlank;
import javax.validation.constraints.Size;

/**
 * 单条情感分析请求
 */
@Data
public class AnalyzeDTO {

    @NotBlank(message = "待分析文本不能为空")
    @Size(max = 2000, message = "单条文本不能超过 2000 字")
    private String content;

    /**
     * 分析分类：personal（个人情感，默认）/ product（商品分析）。
     * 不传或传非法值时按 personal 处理，保持对老前端的兼容。
     */
    private String category;

    /**
     * 来源：single（单条分析，默认）/ batch（聚议堂批量研判）。
     * 两个入口走的是同一个接口，靠这个字段区分记录归属。
     * 不传或传非法值一律按 single 处理。
     */
    private String source;
}
