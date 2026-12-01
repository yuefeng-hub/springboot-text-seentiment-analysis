package com.example.sentiment.common;

/**
 * 分析分类常量。
 * <p>
 * 系统把「情感分析」按分析对象分成两类，历史记录与统计分析都按这一维度归类：
 * <ul>
 *   <li>{@link #PERSONAL} —— 个人情感分析（心境、日常心情等自我表达）</li>
 *   <li>{@link #PRODUCT}  —— 商品分析（电商评论、商品评价等）</li>
 * </ul>
 * 新增分类只需在此登记，并在前端分类表里补一项，查询链路无需改动。
 */
public final class SentimentCategory {

    /** 个人情感分析 */
    public static final String PERSONAL = "personal";

    /** 商品分析 */
    public static final String PRODUCT = "product";

    private SentimentCategory() {
    }

    /**
     * 写入前归一化：只认 product，其余（含 null、空串、脏值）一律按 personal 处理，
     * 保证库里的分类值永远是这两个之一。
     */
    public static String normalize(String category) {
        if (category == null) {
            return PERSONAL;
        }
        return PRODUCT.equalsIgnoreCase(category.trim()) ? PRODUCT : PERSONAL;
    }

    /**
     * 查询过滤用：是否为合法分类。返回 false 时视为「不过滤」，即查全部。
     */
    public static boolean isValid(String category) {
        return PERSONAL.equals(category) || PRODUCT.equals(category);
    }
}
