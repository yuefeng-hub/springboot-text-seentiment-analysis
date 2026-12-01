package com.example.sentiment.controller;

import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.example.sentiment.common.Result;
import com.example.sentiment.dto.BatchOpDTO;
import com.example.sentiment.dto.RecordQuery;
import com.example.sentiment.dto.ReviewDTO;
import com.example.sentiment.entity.SentimentRecord;
import com.example.sentiment.service.RecordService;
import com.example.sentiment.vo.ReanalyzeVO;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * 分析记录接口
 */
@Tag(name = "分析记录", description = "存照楼：检索、人工复核、重新研判、批量操作")
@RestController
@RequestMapping("/api/record")
public class RecordController {

    /** 批量操作的单次上限：再多就让用户先筛选，避免一条 SQL 的 IN 列表无限长 */
    private static final int MAX_BATCH = 200;

    @Autowired
    private RecordService recordService;

    /**
     * 分页查询本人的分析记录。
     * 查询参数：page / size / category(personal|product) / keyword / sentimentType(1|0|-1)，
     * 全部可选，缺省即「不分页条件、不分类、不过滤」。
     */
    @GetMapping("/list")
    public Result<Page<SentimentRecord>> list(@RequestAttribute("userId") Long userId, RecordQuery query) {
        return Result.ok(recordService.pageByUser(userId, query));
    }

    /** 删除记录 */
    @DeleteMapping("/delete/{id}")
    public Result<Void> delete(@RequestAttribute("userId") Long userId, @PathVariable Long id) {
        boolean ok = recordService.delete(userId, id);
        return ok ? Result.ok() : Result.fail(400, "记录不存在或无权删除");
    }

    /**
     * 人工复核：标记一条记录判得对不对。
     * body 里带 type（1/0/-1）＝ 改判；type 为 null ＝ 认可模型结果。
     */
    @PutMapping("/review/{id}")
    public Result<Void> review(@RequestAttribute("userId") Long userId,
                               @PathVariable Long id,
                               @RequestBody(required = false) ReviewDTO dto) {
        Integer type = dto == null ? null : dto.getType();
        // 只接受 1 / 0 / -1，其余值一律拒绝，避免脏数据混进纠错率统计
        if (type != null && type != 1 && type != 0 && type != -1) {
            return Result.fail(400, "人工判定只能是 1 / 0 / -1");
        }
        boolean ok = recordService.review(userId, id, type);
        return ok ? Result.ok() : Result.fail(400, "记录不存在或无权复核");
    }

    /** 撤销复核，回到未复核状态 */
    @DeleteMapping("/review/{id}")
    public Result<Void> cancelReview(@RequestAttribute("userId") Long userId, @PathVariable Long id) {
        boolean ok = recordService.cancelReview(userId, id);
        return ok ? Result.ok() : Result.fail(400, "记录不存在或无权操作");
    }

    /**
     * 批量复核：body { ids: [...], type: 1|0|-1|null }。
     * 用 POST 而不是 PUT/DELETE —— 带 body 的 DELETE 各家客户端支持参差，这里不折腾。
     * 返回实际更新条数：可能小于 ids.size()（他人的、已删的会被跳过）。
     */
    @PostMapping("/review/batch")
    public Result<Integer> reviewBatch(@RequestAttribute("userId") Long userId,
                                       @RequestBody(required = false) BatchOpDTO dto) {
        List<Long> ids = dto == null ? null : dto.getIds();
        if (ids == null || ids.isEmpty()) {
            return Result.fail(400, "请先选择记录");
        }
        if (ids.size() > MAX_BATCH) {
            return Result.fail(400, "单次最多批量处理 " + MAX_BATCH + " 条");
        }
        Integer type = dto.getType();
        if (type != null && type != 1 && type != 0 && type != -1) {
            return Result.fail(400, "人工判定只能是 1 / 0 / -1");
        }
        return Result.ok(recordService.reviewBatch(userId, ids, type));
    }

    /** 批量删除：body { ids: [...] }，返回实际删除条数 */
    @PostMapping("/batch-delete")
    public Result<Integer> deleteBatch(@RequestAttribute("userId") Long userId,
                                       @RequestBody(required = false) BatchOpDTO dto) {
        List<Long> ids = dto == null ? null : dto.getIds();
        if (ids == null || ids.isEmpty()) {
            return Result.fail(400, "请先选择记录");
        }
        if (ids.size() > MAX_BATCH) {
            return Result.fail(400, "单次最多批量处理 " + MAX_BATCH + " 条");
        }
        return Result.ok(recordService.deleteBatch(userId, ids));
    }

    /**
     * 按当前词典重新研判一条记录（模型换了、词典扩了之后把旧结论刷掉）。
     * 只覆盖模型侧字段，人工复核结论保留。
     */
    @PostMapping("/reanalyze/{id}")
    public Result<SentimentRecord> reanalyze(@RequestAttribute("userId") Long userId,
                                             @PathVariable Long id) {
        SentimentRecord record = recordService.reanalyze(userId, id);
        return record != null ? Result.ok(record) : Result.fail(400, "记录不存在或无权操作");
    }

    /**
     * 批量重新研判：body { ids: [...] }。
     * ids 留空 ＝ 把本人所有**未复核**的记录都刷一遍（服务端限量）。
     * 已人工复核的记录一律跳过，返回值里 skipped 说明跳了几条。
     */
    @PostMapping("/reanalyze/batch")
    public Result<ReanalyzeVO> reanalyzeBatch(@RequestAttribute("userId") Long userId,
                                              @RequestBody(required = false) BatchOpDTO dto) {
        List<Long> ids = dto == null ? null : dto.getIds();
        if (ids != null && ids.size() > MAX_BATCH) {
            return Result.fail(400, "单次最多批量处理 " + MAX_BATCH + " 条");
        }
        return Result.ok(recordService.reanalyzeBatch(userId, ids));
    }
}
