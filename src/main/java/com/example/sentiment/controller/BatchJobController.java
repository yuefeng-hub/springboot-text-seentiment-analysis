package com.example.sentiment.controller;

import com.example.sentiment.common.Result;
import com.example.sentiment.dto.BatchSaveDTO;
import com.example.sentiment.entity.BatchJob;
import com.example.sentiment.service.BatchJobService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * 聚议堂批次存档接口。
 *
 * 注意与 /api/analysis/batch 区分：那个是「跑一次分析」，这个是「把跑完的结果存下来」。
 */
@Tag(name = "批量研判存档", description = "聚议堂批次历史：保存、列表、回看、删除")
@RestController
@RequestMapping("/api/batch")
public class BatchJobController {

    /** 与前端 MAX_ROWS 一致 */
    private static final int MAX_ROWS = 500;

    @Autowired
    private BatchJobService batchJobService;

    /** 保存一次研判结果，返回新批次 id */
    @PostMapping("/save")
    public Result<Long> save(@RequestAttribute("userId") Long userId,
                             @RequestBody(required = false) BatchSaveDTO dto) {
        if (dto == null || dto.getRows() == null || dto.getRows().isEmpty()) {
            return Result.fail(400, "没有可保存的研判结果");
        }
        if (dto.getRows().size() > MAX_ROWS) {
            return Result.fail(400, "单批次最多保存 " + MAX_ROWS + " 条");
        }
        Long id = batchJobService.save(userId, dto);
        return id == null ? Result.fail(400, "保存失败") : Result.ok(id);
    }

    /** 批次列表（不含明细） */
    @GetMapping("/list")
    public Result<List<BatchJob>> list(@RequestAttribute("userId") Long userId) {
        return Result.ok(batchJobService.list(userId));
    }

    /** 批次详情（含明细 JSON，前端自己 parse） */
    @GetMapping("/{id}")
    public Result<BatchJob> detail(@RequestAttribute("userId") Long userId, @PathVariable Long id) {
        BatchJob job = batchJobService.detail(userId, id);
        return job == null ? Result.fail(400, "批次不存在或无权查看") : Result.ok(job);
    }

    @DeleteMapping("/{id}")
    public Result<Void> delete(@RequestAttribute("userId") Long userId, @PathVariable Long id) {
        return batchJobService.delete(userId, id) ? Result.ok() : Result.fail(400, "批次不存在或无权删除");
    }
}
