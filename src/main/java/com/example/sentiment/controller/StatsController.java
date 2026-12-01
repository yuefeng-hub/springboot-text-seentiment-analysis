package com.example.sentiment.controller;

import com.example.sentiment.common.Result;
import com.example.sentiment.service.StatsService;
import com.example.sentiment.vo.StatsVO;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestMapping;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.RestController;

/**
 * 统计分析接口
 */
@Tag(name = "统计分析", description = "察势堂：概览、趋势、分类构成")
@RestController
@RequestMapping("/api/stats")
public class StatsController {

    @Autowired
    private StatsService statsService;

    /**
     * 统计概览：总量 / 正向率 / 分布 / 趋势 / 分类构成 / 人工复核情况。
     *
     * @param category 分类过滤：personal / product，不传表示全部
     * @param days     时间窗口（天）：不传或 0 表示不限时间
     */
    @GetMapping("/overview")
    public Result<StatsVO> overview(@RequestAttribute("userId") Long userId,
                                    @RequestParam(required = false) String category,
                                    @RequestParam(required = false) Integer days) {
        return Result.ok(statsService.overview(userId, category, days));
    }
}
