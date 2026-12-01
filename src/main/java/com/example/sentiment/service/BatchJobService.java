package com.example.sentiment.service;

import com.example.sentiment.dto.BatchSaveDTO;
import com.example.sentiment.entity.BatchJob;

import java.util.List;

/**
 * 聚议堂批次存档服务
 */
public interface BatchJobService {

    /**
     * 保存一次批量研判的结果。
     *
     * @return 新批次 id；rows 为空或用户非法时返回 null
     */
    Long save(Long userId, BatchSaveDTO dto);

    /** 批次列表（按时间倒序，**不含 payload**，只给列表页看摘要） */
    List<BatchJob> list(Long userId);

    /** 批次详情（含 payload，用于回看）。不属于该用户时返回 null */
    BatchJob detail(Long userId, Long id);

    boolean delete(Long userId, Long id);
}
