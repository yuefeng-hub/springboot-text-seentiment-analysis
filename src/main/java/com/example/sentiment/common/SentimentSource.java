package com.example.sentiment.common;

/**
 * 记录来源常量。
 * <p>
 * 同一条 {@code sentiment_record} 可能由两个入口产生，来源决定了它在存照楼里的语义：
 * <ul>
 *   <li>{@link #SINGLE} —— 析言台的单条分析：用户自己输入一句话，一条一条看结果</li>
 *   <li>{@link #BATCH}  —— 聚议堂的批量研判：一次贴 200 条评论，逐条落库后按组汇总</li>
 * </ul>
 *
 * 为什么不在批量链路上直接写 {@code sentiment_record}：聚议堂本来就是逐条调用
 * {@code /analysis/analyze} 的（单条失败只影响那一条），复用它才能保证两个入口
 * 的判定口径、关键词、置信度完全一致。代价就是库里分不出是谁调用的 ——
 * 这个字段就是为了把这个差异补回来。
 */
public final class SentimentSource {

    /** 单条分析（析言台 / 解语轩） */
    public static final String SINGLE = "single";

    /** 批量研判（聚议堂） */
    public static final String BATCH = "batch";

    private SentimentSource() {
    }

    /**
     * 写入前归一化：只认 batch，其余（含 null、空串、脏值）一律按 single 处理。
     * 前端不传时保持对老版本兼容。
     */
    public static String normalize(String source) {
        if (source == null) {
            return SINGLE;
        }
        return BATCH.equalsIgnoreCase(source.trim()) ? BATCH : SINGLE;
    }

    /** 查询过滤用：是否为合法来源。返回 false 时视为「不过滤」，即查全部。 */
    public static boolean isValid(String source) {
        return SINGLE.equals(source) || BATCH.equals(source);
    }
}
