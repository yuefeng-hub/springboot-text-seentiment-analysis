package com.example.sentiment.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.example.sentiment.common.SentimentCategory;
import com.example.sentiment.common.SentimentSource;
import com.example.sentiment.dto.RecordQuery;
import com.example.sentiment.engine.SentimentAnalyzer;
import com.example.sentiment.entity.SentimentRecord;
import com.example.sentiment.mapper.SentimentRecordMapper;
import com.example.sentiment.service.RecordService;
import com.example.sentiment.vo.ReanalyzeVO;
import com.example.sentiment.vo.SentimentResult;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.util.Collections;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;

@Service
public class RecordServiceImpl implements RecordService {

    /** 单页上限，防止前端传超大 size 把库拖死 */
    private static final long MAX_SIZE = 500;

    /** 全量重算时最多扫这么多条：再多就让用户先按条件筛选，避免一次点下去跑几分钟 */
    private static final int MAX_SCAN = 500;

    @Autowired
    private SentimentRecordMapper recordMapper;

    @Autowired
    private SentimentAnalyzer sentimentAnalyzer;

    @Override
    public Page<SentimentRecord> pageByUser(Long userId, RecordQuery query) {
        RecordQuery q = query == null ? new RecordQuery() : query;
        long page = q.getPage() <= 0 ? 1 : q.getPage();
        long size = q.getSize() <= 0 || q.getSize() > MAX_SIZE ? 10 : q.getSize();

        QueryWrapper<SentimentRecord> wrapper = new QueryWrapper<SentimentRecord>()
                .eq("user_id", userId)
                .orderByDesc("create_time");

        // 非法分类值视为「不过滤」，避免前端传脏值时查出空列表
        if (SentimentCategory.isValid(q.getCategory())) {
            wrapper.eq("category", q.getCategory());
        }
        // 正文模糊搜索：空串/纯空白视为不过滤，否则 like('   ') 会匹配到所有含空格的行
        if (StringUtils.hasText(q.getKeyword())) {
            wrapper.like("content", q.getKeyword().trim());
        }
        // 情感类型只接受 1 / 0 / -1，其余值忽略
        if (q.getSentimentType() != null) {
            int type = q.getSentimentType();
            if (type == 1 || type == 0 || type == -1) {
                wrapper.eq("sentiment_type", type);
            }
        }
        // 复核状态：reviewed 已复核 / unreviewed 未复核 / corrected 已改判
        if (StringUtils.hasText(q.getReviewStatus())) {
            String rs = q.getReviewStatus().trim();
            if ("reviewed".equals(rs)) {
                wrapper.eq("reviewed", 1);
            } else if ("unreviewed".equals(rs)) {
                wrapper.eq("reviewed", 0);
            } else if ("corrected".equals(rs)) {
                wrapper.eq("reviewed", 1)
                        .isNotNull("manual_type")
                        .apply("manual_type <> sentiment_type");
            }
        }
        // 来源：single 单条分析 / batch 批量研判；其它值忽略
        if (SentimentSource.isValid(q.getSource())) {
            wrapper.eq("source", q.getSource());
        }
        return recordMapper.selectPage(new Page<>(page, size), wrapper);
    }

    @Override
    public boolean delete(Long userId, Long id) {
        // 统一走 ownedBy：这里原本是手写的 record == null || !userId.equals(...)，
        // userId 为 null 时会先 NPE（短路只护住了 record）。拦截器虽然保证传得进来，
        // 但防御不该依赖"上游一定正确"。
        if (!ownedBy(userId, id)) {
            return false;
        }
        // 逻辑删除（配置了 @TableLogic）
        return recordMapper.deleteById(id) > 0;
    }

    @Override
    public boolean review(Long userId, Long id, Integer type) {
        if (!ownedBy(userId, id)) {
            return false;
        }
        // 用 UpdateWrapper 而不是 updateById：updateById 默认跳过 null 字段，
        // 「人工认可模型结果」需要把 manual_type 明确置空，否则改判撤不回来。
        UpdateWrapper<SentimentRecord> uw = new UpdateWrapper<SentimentRecord>()
                .eq("id", id)
                .set("reviewed", 1)
                .set("manual_type", type);
        return recordMapper.update(null, uw) > 0;
    }

    @Override
    public boolean cancelReview(Long userId, Long id) {
        if (!ownedBy(userId, id)) {
            return false;
        }
        UpdateWrapper<SentimentRecord> uw = new UpdateWrapper<SentimentRecord>()
                .eq("id", id)
                .set("reviewed", 0)
                .set("manual_type", null);
        return recordMapper.update(null, uw) > 0;
    }

    /** 越权拦截：记录必须存在且属于当前用户 */
    private boolean ownedBy(Long userId, Long id) {
        if (id == null) {
            return false;
        }
        SentimentRecord record = recordMapper.selectById(id);
        return record != null && userId != null && userId.equals(record.getUserId());
    }

    /**
     * 批量复核：一条 UPDATE 搞定，不逐条查归属再更新（20 条就是 20 次往返）。
     * WHERE 里直接带 user_id —— 别人的 id 混进来只会「更新 0 行」，不会越权也不会报错。
     * 逻辑删除条件由 MP 自动追加到 WHERE。
     */
    @Override
    public int reviewBatch(Long userId, List<Long> ids, Integer type) {
        List<Long> clean = cleanIds(ids);
        if (clean.isEmpty() || userId == null) {
            return 0;
        }
        UpdateWrapper<SentimentRecord> uw = new UpdateWrapper<SentimentRecord>()
                .eq("user_id", userId)
                .in("id", clean)
                .set("reviewed", 1)
                .set("manual_type", type);
        return recordMapper.update(null, uw);
    }

    /** 批量删除（逻辑删除），同样按 user_id 兜底 */
    @Override
    public int deleteBatch(Long userId, List<Long> ids) {
        List<Long> clean = cleanIds(ids);
        if (clean.isEmpty() || userId == null) {
            return 0;
        }
        QueryWrapper<SentimentRecord> qw = new QueryWrapper<SentimentRecord>()
                .eq("user_id", userId)
                .in("id", clean);
        return recordMapper.delete(qw);
    }

    /** 去掉 null 与重复 id：前端可能把同一行勾两次，重复 id 会让 in() 白跑 */
    private List<Long> cleanIds(List<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return Collections.emptyList();
        }
        return ids.stream().filter(Objects::nonNull).distinct().collect(Collectors.toList());
    }

    @Override
    public SentimentRecord reanalyze(Long userId, Long id) {
        SentimentRecord record = recordMapper.selectById(id);
        if (record == null || userId == null || !userId.equals(record.getUserId())) {
            return null;
        }
        applyEngine(record);
        recordMapper.updateById(record);
        return record;
    }

    @Override
    public ReanalyzeVO reanalyzeBatch(Long userId, List<Long> ids) {
        ReanalyzeVO vo = new ReanalyzeVO();
        if (userId == null) {
            return vo;
        }
        List<Long> clean = cleanIds(ids);
        QueryWrapper<SentimentRecord> qw = new QueryWrapper<SentimentRecord>()
                .eq("user_id", userId)
                .orderByDesc("create_time");
        if (clean.isEmpty()) {
            // 不指定 id ＝ 把没复核过的都刷一遍，但要防一次扫穿整张表
            qw.last("LIMIT " + MAX_SCAN);
        } else {
            qw.in("id", clean);
        }

        for (SentimentRecord record : recordMapper.selectList(qw)) {
            // 已复核的跳过：重算会把 sentimentType 拉到人工改判的同一侧，
            // 之后「已改判」筛选（manual_type <> sentiment_type）就再也筛不到它了
            if (Integer.valueOf(1).equals(record.getReviewed())) {
                vo.setSkipped(vo.getSkipped() + 1);
                continue;
            }
            Integer before = record.getSentimentType();
            applyEngine(record);
            recordMapper.updateById(record);
            vo.setScanned(vo.getScanned() + 1);
            if (!Objects.equals(before, record.getSentimentType())) {
                vo.setChanged(vo.getChanged() + 1);
            }
        }
        return vo;
    }

    /**
     * 用当前词典重跑一条记录，只动模型侧字段。
     * ⚠️ 不碰 reviewed / manual_type —— 那是人工结论，重算不该有权限改。
     */
    private void applyEngine(SentimentRecord record) {
        SentimentResult result = sentimentAnalyzer.analyze(record.getContent());
        record.setSentimentType(result.getSentimentType());
        record.setScore(result.getScore());
        record.setConfidence(result.getConfidence());
        // 空列表也要写成空串而不是 null：updateById 默认跳过 null，
        // 留着 null 会让上一版的关键词残留在库里
        record.setKeywords(result.getKeywords() == null ? "" : String.join(",", result.getKeywords()));
        record.setEngineType(result.getEngineType());
    }
}
