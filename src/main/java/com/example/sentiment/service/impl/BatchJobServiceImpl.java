package com.example.sentiment.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.example.sentiment.dto.BatchSaveDTO;
import com.example.sentiment.entity.BatchJob;
import com.example.sentiment.mapper.BatchJobMapper;
import com.example.sentiment.service.BatchJobService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class BatchJobServiceImpl implements BatchJobService {

    /** 每个用户最多留存的批次数：再往后就是垃圾，自动淘汰最旧的 */
    private static final int MAX_KEEP = 20;

    /** 明细上限，与前端 MAX_ROWS 对齐，防止库里被塞进超大 payload */
    private static final int MAX_ROWS = 500;

    /** 列表一次最多返回多少个批次 */
    private static final int LIST_LIMIT = 50;

    @Autowired
    private BatchJobMapper batchJobMapper;

    @Autowired
    private ObjectMapper objectMapper;

    @Override
    public Long save(Long userId, BatchSaveDTO dto) {
        if (userId == null || dto == null || dto.getRows() == null || dto.getRows().isEmpty()) {
            return null;
        }
        List<Map<String, Object>> rows = dto.getRows();
        if (rows.size() > MAX_ROWS) {
            rows = new ArrayList<>(rows.subList(0, MAX_ROWS));
        }

        // 分组数与负向条数在这里算好存成列 —— 列表页为了显示两个数字去解几百 KB 的 payload 太亏
        Set<String> groups = new HashSet<>();
        int neg = 0;
        for (Map<String, Object> row : rows) {
            if (row == null) {
                continue;
            }
            Object g = row.get("group");
            if (g != null && !String.valueOf(g).trim().isEmpty()) {
                groups.add(String.valueOf(g).trim());
            }
            if (isNegative(row.get("sentimentType"))) {
                neg++;
            }
        }

        Map<String, Object> payload = new HashMap<>();
        payload.put("warnThreshold", dto.getWarnThreshold() == null ? 30 : dto.getWarnThreshold());
        payload.put("rows", rows);

        BatchJob job = new BatchJob();
        job.setUserId(userId);
        job.setSceneKey(dto.getSceneKey() == null ? "ecommerce" : dto.getSceneKey());
        job.setTitle(buildTitle(dto.getTitle(), rows.size(), groups.size()));
        job.setTotal(rows.size());
        job.setGroupCount(groups.size());
        job.setNegCount(neg);
        job.setCreateTime(LocalDateTime.now());
        try {
            job.setPayload(objectMapper.writeValueAsString(payload));
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("批次明细序列化失败", e);
        }
        batchJobMapper.insert(job);

        prune(userId);
        return job.getId();
    }

    @Override
    public List<BatchJob> list(Long userId) {
        if (userId == null) {
            return new ArrayList<>();
        }
        // 不查 payload：20 个批次 × 几百 KB，全查出来响应会到几 MB
        return batchJobMapper.selectList(new QueryWrapper<BatchJob>()
                .select("id", "user_id", "scene_key", "title", "total", "group_count", "neg_count", "create_time")
                .eq("user_id", userId)
                .orderByDesc("create_time")
                .last("LIMIT " + LIST_LIMIT));
    }

    @Override
    public BatchJob detail(Long userId, Long id) {
        if (userId == null || id == null) {
            return null;
        }
        BatchJob job = batchJobMapper.selectById(id);
        if (job == null || !userId.equals(job.getUserId())) {
            return null;
        }
        return job;
    }

    @Override
    public boolean delete(Long userId, Long id) {
        BatchJob job = batchJobMapper.selectById(id);
        if (job == null || userId == null || !userId.equals(job.getUserId())) {
            return false;
        }
        return batchJobMapper.deleteById(id) > 0;
    }

    /** 只保留最近 MAX_KEEP 个批次，多出来的连 payload 一起删掉 */
    private void prune(Long userId) {
        List<Long> ids = batchJobMapper.selectList(new QueryWrapper<BatchJob>()
                        .select("id")
                        .eq("user_id", userId)
                        .orderByDesc("create_time")
                        .last("LIMIT " + (MAX_KEEP + 20)))
                .stream().map(BatchJob::getId).collect(Collectors.toList());
        if (ids.size() <= MAX_KEEP) {
            return;
        }
        batchJobMapper.deleteBatchIds(ids.subList(MAX_KEEP, ids.size()));
    }

    /** JSON 反序列化出来的数字可能是 Integer 也可能是 Double，统一按数值判断 */
    private boolean isNegative(Object type) {
        if (type == null) {
            return false;
        }
        try {
            return Double.parseDouble(String.valueOf(type)) < 0;
        } catch (NumberFormatException e) {
            return false;
        }
    }

    /** 前端没给标题时兜个底，别让列表出现空白行 */
    private String buildTitle(String given, int total, int groups) {
        if (given != null && !given.trim().isEmpty()) {
            return given.trim().length() > 110 ? given.trim().substring(0, 110) : given.trim();
        }
        return "批量研判 · " + total + " 条 / " + groups + " 组";
    }
}
