package com.example.sentiment.service;

import com.example.sentiment.dto.DictDTO;
import com.example.sentiment.entity.SentimentDict;

import java.util.List;
import java.util.Map;

/**
 * 情感词典管理服务（ADMIN）
 */
public interface DictService {

    List<SentimentDict> listAll();

    /**
     * 内置词库（随程序发布的 CSV，只读）。
     * 自定义词与内置词同名时以自定义为准 —— 界面要把这层关系讲清楚。
     */
    List<Map<String, Object>> listBuiltin();

    void add(DictDTO dto);

    void update(DictDTO dto);

    void delete(Long id);
}
