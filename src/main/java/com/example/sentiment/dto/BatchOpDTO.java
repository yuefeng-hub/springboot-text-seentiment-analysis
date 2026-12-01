package com.example.sentiment.dto;

import lombok.Data;

import java.util.List;

/**
 * 批量操作入参（复核 / 删除共用）。
 * ids 由前端按当前勾选的行传入；服务端一律再按 userId 过滤一遍，不信任前端。
 */
@Data
public class BatchOpDTO {

    /** 要操作的记录 id 列表 */
    private List<Long> ids;

    /** 批量复核时的人工判定：1/0/-1；null 表示「认可模型结果」。删除时忽略 */
    private Integer type;
}
