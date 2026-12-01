package com.example.sentiment.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.example.sentiment.common.SentimentCategory;
import com.example.sentiment.entity.SentimentRecord;
import com.example.sentiment.mapper.SentimentRecordMapper;
import com.example.sentiment.service.StatsService;
import com.example.sentiment.vo.StatsVO;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class StatsServiceImpl implements StatsService {

    /** 时间窗口上限：挡住前端传 999999 把全库扫一遍 */
    private static final int MAX_DAYS = 365;

    /** 不限时间时，趋势图仍给近 7 日 */
    private static final int DEFAULT_TREND_DAYS = 7;

    /**
     * 超过这个天数就改按周聚合。
     * 90 天窗口逐日画有 90 个点挤在 320px 高的图里，折线糊成一片；
     * 用 62 天当界，正好让「近 30 天」保持逐日、90 天与长跨度「全部」变成一周一个点。
     */
    private static final int WEEKLY_THRESHOLD = 62;

    @Autowired
    private SentimentRecordMapper recordMapper;

    @Override
    public StatsVO overview(Long userId, String category, Integer days) {
        StatsVO vo = new StatsVO();

        // 非法分类值视为「不过滤」，与历史记录查询保持一致
        String filter = SentimentCategory.isValid(category) ? category : null;
        vo.setCategory(filter);

        int win = days == null ? 0 : Math.max(0, Math.min(days, MAX_DAYS));
        vo.setDays(win);
        // 含今天在内共 win 天：win=7 → 今天往前推 6 天的 00:00
        LocalDateTime since = win > 0 ? LocalDate.now().minusDays(win - 1L).atStartOfDay() : null;

        // 总量
        Long total = recordMapper.selectCount(baseWrapper(userId, filter, since));
        vo.setTotal(total == null ? 0L : total);

        // 分布
        Map<String, Long> distribution = new HashMap<>();
        long positive = 0;
        for (Map<String, Object> row : recordMapper.countByType(userId, filter, since)) {
            String type = String.valueOf(row.get("type"));
            long cnt = ((Number) row.get("cnt")).longValue();
            distribution.put(type, cnt);
            if ("1".equals(type)) {
                positive = cnt;
            }
        }
        vo.setDistribution(distribution);

        // 正向率
        double rate = total == null || total == 0 ? 0.0 : (double) positive / total * 100;
        vo.setPositiveRate(Math.round(rate * 100.0) / 100.0);

        // 趋势：窗口内逐日；不限时间时按「真实数据跨度」画，最长 365 天
        LocalDateTime trendStart;
        if (since != null) {
            trendStart = since;
        } else {
            LocalDateTime first = recordMapper.earliest(userId, filter);
            LocalDateTime cap = LocalDate.now().minusDays(MAX_DAYS - 1L).atStartOfDay();
            if (first == null) {
                // 一条记录都没有：退回近 7 日，横轴总得有个范围
                trendStart = LocalDate.now().minusDays(DEFAULT_TREND_DAYS - 1L).atStartOfDay();
            } else if (first.isBefore(cap)) {
                // 数据比一年还早，只画最近一年，避免 1000+ 个点
                trendStart = cap;
            } else {
                trendStart = first.toLocalDate().atStartOfDay();
            }
        }
        int trendDays = (int) (ChronoUnit.DAYS.between(trendStart.toLocalDate(), LocalDate.now()) + 1);
        trendDays = Math.max(trendDays, 1);
        vo.setTrendDays(trendDays);

        // 窗口一长就按周归并：点太密时靠 ECharts 自动抽稀标签只会显得刻度乱跳
        boolean weekly = trendDays > WEEKLY_THRESHOLD;
        vo.setTrendGranularity(weekly ? "week" : "day");
        vo.setTrendLabels(buildTrendLabels(trendStart.toLocalDate(), weekly));
        vo.setTrend(recordMapper.trendSince(userId, trendStart, filter, weekly));

        // 分类构成：跟随时间窗口，保证标签上的条数与图表口径一致
        Map<String, Long> byCategory = new HashMap<>();
        for (Map<String, Object> row : recordMapper.countByCategory(userId, since)) {
            Object key = row.get("category");
            long cnt = ((Number) row.get("cnt")).longValue();
            byCategory.put(key == null ? SentimentCategory.PERSONAL : String.valueOf(key), cnt);
        }
        vo.setByCategory(byCategory);

        // 人工复核情况：与上方 total 同口径，供前端算「复核覆盖率 / 纠错率」
        Long reviewed = recordMapper.selectCount(
                baseWrapper(userId, filter, since).eq("reviewed", 1));
        vo.setReviewedCount(reviewed == null ? 0L : reviewed);

        Long corrected = recordMapper.selectCount(
                baseWrapper(userId, filter, since)
                        .eq("reviewed", 1)
                        .isNotNull("manual_type")
                        .apply("manual_type <> sentiment_type"));
        vo.setCorrectedCount(corrected == null ? 0L : corrected);

        return vo;
    }

    /**
     * 生成趋势横轴刻度（yyyy-MM-dd），与 trend 里的 d 完全同格式。
     * 空档期（某天没数据）也要有刻度，否则折线会退化成互不相连的散点。
     *
     * 周粒度时必须从「所在周的周一」起画 —— mapper 用 WEEKDAY(create_time) 把每条记录归到周一，
     * 刻度不从周一起就会被整体错开几天，图上所有点都落在两个刻度之间。
     */
    private List<String> buildTrendLabels(LocalDate start, boolean weekly) {
        List<String> labels = new ArrayList<>();
        LocalDate today = LocalDate.now();
        if (weekly) {
            // with(MONDAY) 是「同一 ISO 周内的周一」，必然 <= start，与 WEEKDAY() 口径一致
            for (LocalDate d = start.with(DayOfWeek.MONDAY); !d.isAfter(today); d = d.plusWeeks(1)) {
                labels.add(d.toString());
            }
        } else {
            for (LocalDate d = start; !d.isAfter(today); d = d.plusDays(1)) {
                labels.add(d.toString());
            }
        }
        if (labels.isEmpty()) {
            labels.add(today.toString());
        }
        return labels;
    }

    /**
     * 共用条件：本人 + 逻辑未删 + 可选分类 + 可选时间窗口。
     * 每次新建而不是复用同一个 wrapper —— MP 的 wrapper 是可变的，
     * 复用会叠条件（selectCount 之后再 eq 会把前一次的 reviewed 条件带进去）。
     */
    private QueryWrapper<SentimentRecord> baseWrapper(Long userId, String filter, LocalDateTime since) {
        QueryWrapper<SentimentRecord> w = new QueryWrapper<SentimentRecord>().eq("user_id", userId);
        if (filter != null) {
            w.eq("category", filter);
        }
        if (since != null) {
            w.ge("create_time", since);
        }
        return w;
    }
}
