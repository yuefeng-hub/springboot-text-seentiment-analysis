package com.example.sentiment.controller;

import com.example.sentiment.common.Result;
import com.example.sentiment.dto.AnalyzeDTO;
import com.example.sentiment.dto.BatchAnalyzeDTO;
import com.example.sentiment.service.AnalysisService;
import com.example.sentiment.vo.SentimentResult;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.RestController;

import javax.validation.Valid;
import java.util.List;

/**
 * 情感分析接口
 */
@Tag(name = "单条分析", description = "析言台：提交文本即时分析并落库")
@RestController
@RequestMapping("/api/analysis")
public class AnalysisController {

    @Autowired
    private AnalysisService analysisService;

    /** 单条文本情感分析（可指定分类：personal 个人情感 / product 商品分析；source 区分来源） */
    @PostMapping("/analyze")
    public Result<SentimentResult> analyze(@RequestAttribute("userId") Long userId,
                                           @Valid @RequestBody AnalyzeDTO dto) {
        return Result.ok(analysisService.analyze(
                userId, dto.getContent(), dto.getCategory(), dto.getSource()));
    }

    /**
     * 批量文本情感分析（**不落库**）。
     *
     * <p>与 {@code /analyze} 的区别就一条：那边会写 {@code sentiment_record}，这边只"算一遍给你看"。
     * 修典司的批量自检靠它 —— 200 个词条如果走 /analyze，会在用户存照楼里塞 200 条垃圾记录。
     * 需要落库的批量场景（聚议堂）走的是逐条 /analyze。</p>
     */
    @Operation(summary = "批量分析（不落库）", description = "仅返回结果，不写历史记录；修典司批量自检用")
    @PostMapping("/batch")
    public Result<List<SentimentResult>> batch(@Valid @RequestBody BatchAnalyzeDTO dto) {
        return Result.ok(analysisService.batchAnalyze(dto.getContents()));
    }
}
