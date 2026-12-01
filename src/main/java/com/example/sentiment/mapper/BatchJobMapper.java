package com.example.sentiment.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.example.sentiment.entity.BatchJob;

/** 批次存档：只用 BaseMapper 的通用 CRUD，没有额外 SQL */
public interface BatchJobMapper extends BaseMapper<BatchJob> {
}
