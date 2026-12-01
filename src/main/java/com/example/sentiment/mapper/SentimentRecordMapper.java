package com.example.sentiment.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.example.sentiment.entity.SentimentRecord;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

public interface SentimentRecordMapper extends BaseMapper<SentimentRecord> {

    /**
     * 按情感类型统计数量（用于饼图）。
     * category 为空时统计全部，否则只统计该分类；
     * since 非空时只统计该时间点之后的记录（统计页的时间窗口）。
     */
    @Select("<script>" +
            "SELECT sentiment_type AS type, COUNT(*) AS cnt FROM sentiment_record " +
            "WHERE user_id = #{userId} AND deleted = 0 " +
            "<if test='category != null and category != \"\"'>AND category = #{category} </if>" +
            "<if test='since != null'>AND create_time &gt;= #{since} </if>" +
            "GROUP BY sentiment_type" +
            "</script>")
    List<Map<String, Object>> countByType(@Param("userId") Long userId,
                                          @Param("category") String category,
                                          @Param("since") LocalDateTime since);

    /**
     * 按天（或按周）统计某时间范围后的情感分布（用于趋势折线图）。
     * category 为空时统计全部，否则只统计该分类。
     * weekly=true 时按「所在周的周一」归并 —— 90 天以上的窗口逐日画会有近百个点，挤成一团。
     * 一律用 DATE_FORMAT 转字符串，避免 JDBC 日期类型序列化成带 T 的串。
     */
    @Select("<script>" +
            "SELECT " +
            "<choose>" +
            "<when test='weekly'>DATE_FORMAT(DATE_SUB(DATE(create_time), INTERVAL WEEKDAY(create_time) DAY), '%Y-%m-%d')</when>" +
            "<otherwise>DATE_FORMAT(DATE(create_time), '%Y-%m-%d')</otherwise>" +
            "</choose> AS d, sentiment_type AS type, COUNT(*) AS cnt " +
            "FROM sentiment_record " +
            "WHERE user_id = #{userId} AND create_time &gt;= #{start} AND deleted = 0 " +
            "<if test='category != null and category != \"\"'>AND category = #{category} </if>" +
            "GROUP BY d, sentiment_type ORDER BY d" +
            "</script>")
    List<Map<String, Object>> trendSince(@Param("userId") Long userId,
                                         @Param("start") LocalDateTime start,
                                         @Param("category") String category,
                                         @Param("weekly") boolean weekly);

    /**
     * 按分类统计总量（用于统计页展示「个人情感 / 商品分析」各自条数）。
     * since 非空时只统计该时间点之后的记录，保证标签上的数字与当前时间窗口一致。
     */
    @Select("<script>" +
            "SELECT category, COUNT(*) AS cnt FROM sentiment_record " +
            "WHERE user_id = #{userId} AND deleted = 0 " +
            "<if test='since != null'>AND create_time &gt;= #{since} </if>" +
            "GROUP BY category" +
            "</script>")
    List<Map<String, Object>> countByCategory(@Param("userId") Long userId,
                                              @Param("since") LocalDateTime since);

    /**
     * 该用户最早一条记录的时间（可按分类过滤），查不到返回 null。
     * 统计页选「全部时间」时用它决定趋势图的起点 —— 一律按近 7 日画，
     * 老数据全落在窗口外，图会空着，看起来像坏了。
     */
    @Select("<script>" +
            "SELECT MIN(create_time) FROM sentiment_record " +
            "WHERE user_id = #{userId} AND deleted = 0 " +
            "<if test='category != null and category != \"\"'>AND category = #{category} </if>" +
            "</script>")
    LocalDateTime earliest(@Param("userId") Long userId, @Param("category") String category);
}
