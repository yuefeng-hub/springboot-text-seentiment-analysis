package com.example.sentiment.engine;

import com.example.sentiment.vo.SentimentResult;
import com.huaban.analysis.jieba.JiebaSegmenter;
import com.huaban.analysis.jieba.SegToken;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;

/**
 * 词典法情感分析引擎（纯 Java）
 *
 * 算法：**字符级正向最大匹配 + 区间占用**，jieba 只用来提供「词边界」做单字抑制。
 *
 * 早期版本是「jieba 分词逐 token 查词典 + 多字词子串兜底」两段式，实测有三个硬伤：
 * 1. **同一处情绪被算两遍**：token 阶段「今天心情很好」切出「很」「好」，
 *    「好」命中 +1.0；兜底阶段又扫到字面「很好」命中 +1.5，
 *    两段叠加再乘上程度副词，一句平淡的话能到 3.0 以上。
 * 2. **单字词永远兜不到**：兜底里 `word.length() < 2` 直接跳过（怕和 token 叠加），
 *    于是 "一如既往地好" 被 jieba 粘成 OOV 的「地好」，单字「好」整条漏掉，判中性。
 * 3. **兜底只取 `indexOf` 的首个位置**，同一个词重复出现不累计。
 *
 * 现在统一成一套逻辑：把词典里每个词在原文中的**所有**出现位置找出来，
 * 得到候选区间集合，按 (起点升序, 终点降序) 排序后贪心占用 ——
 * 与已占用区间重叠的候选直接丢弃。这等价于正向最大匹配：
 * 「很好」占住 [4,6) 后，内部的「好」[5,6) 自动出局，天然不会双计。
 *
 * ---- 单字抑制 ----
 * 单字情感词不可能靠区间裁决，「差」和「差距」是两个不同起点，谈不上重叠。
 * 所以借 jieba 的词边界：单字命中若被某个**长度 ≥ 2 的 token**完全覆盖，就作废 ——
 * 「差距」[7,9) 盖住「差」[7,8)，「好闻」[3,5) 盖住「好」[3,4)，都不算情感词。
 * 但有个必须开的例外：**以结构助词「地 / 得 / 的」开头的 token 不做抑制**。
 * jieba 会把「一如既往地好」切成「一如既往 / 地好」，这个「地好」是粘连出来的假词，
 * 真按词边界一屏蔽，「好」就再也算不上了 —— 正是要修的那个 bug。
 *
 * ---- 否定 / 程度的回看窗口 ----
 * 按**字符**取命中起点前 CHAR_WINDOW 个字符，且：
 * - 不越过上一个命中的终点（否则「不喜欢但很好」里的「不」会被后一个情感词再吃一次）；
 * - **不跨标点**（否则「也压不平，线头很多」里的「不」会把「线头」反转成正向，
 *   和前面「皱」的负向正好抵消成 0 分）。
 *
 * 顺带的好处：管理员在修典司新加的词，不再依赖 jieba 能否单独切出来，加进词表即生效。
 */
@Component
public class DictionarySentimentAnalyzer implements SentimentAnalyzer {

    /** 命中起点前取多少个字符判断否定 / 程度 */
    private static final int CHAR_WINDOW = 4;

    /** 回看窗口遇到这些字符就停：否定和程度都不能跨句生效 */
    private static final String BREAK_CHARS =
            "，。！？；：、,.!?;:（）()【】「」『』《》〈〉\"'…—～~ \t\r\n";

    /** 结构助词：以它们开头的 token 是粘连产物，不能拿来抑制内部单字 */
    private static final String STRUCTURAL_PARTICLES = "地得的";

    private final JiebaSegmenter segmenter = new JiebaSegmenter();

    @Autowired
    private EmotionDictManager dictManager;

    @Value("${sentiment.dict.positive-threshold}")
    private double positiveThreshold;

    @Value("${sentiment.dict.negative-threshold}")
    private double negativeThreshold;

    @Override
    public String engineName() {
        return "dictionary";
    }

    @Override
    public SentimentResult analyze(String text) {
        String source = text == null ? "" : text;

        double score = 0.0;
        double absContributionSum = 0.0;
        LinkedHashSet<String> keywords = new LinkedHashSet<>();

        int bound = 0;
        for (Hit hit : collectHits(source)) {
            int from = Math.max(bound, windowStart(source, hit.start));
            String pre = source.substring(from, hit.start);
            bound = hit.end;

            boolean negated = dictManager.containsNegation(pre);
            double factor = dictManager.degreeFactor(pre);
            double contribution = hit.polarity * hit.weight * factor * (negated ? -1 : 1);

            score += contribution;
            absContributionSum += Math.abs(contribution);
            keywords.add(hit.word);
        }

        SentimentResult result = new SentimentResult();
        result.setText(source);
        result.setScore(round(score));
        result.setKeywords(new ArrayList<>(keywords));
        result.setEngineType(engineName());

        if (score > positiveThreshold) {
            result.setSentimentType(1);
            result.setSentimentLabel("正向");
        } else if (score < negativeThreshold) {
            result.setSentimentType(-1);
            result.setSentimentLabel("负向");
        } else {
            result.setSentimentType(0);
            result.setSentimentLabel("中性");
        }

        // 启发式置信度：无情感词为 0，否则 min(1, |score|)
        double confidence = absContributionSum <= 0 ? 0.0 : Math.min(1.0, Math.abs(score));
        result.setConfidence(round(confidence));

        return result;
    }

    /**
     * 收集所有命中区间并做正向最大匹配过滤。
     * 返回的区间按起点升序、两两不重叠。
     */
    private List<Hit> collectHits(String text) {
        List<Hit> accepted = new ArrayList<>();
        if (text.isEmpty()) {
            return accepted;
        }

        List<int[]> boundaries = wordBoundaries(text);

        List<Hit> candidates = new ArrayList<>();
        for (Map.Entry<String, double[]> e : dictManager.entries().entrySet()) {
            String word = e.getKey();
            if (word == null || word.isEmpty() || word.length() > text.length()) {
                continue;
            }
            int from = 0;
            while (from <= text.length() - word.length()) {
                int idx = text.indexOf(word, from);
                if (idx < 0) {
                    break;
                }
                Hit hit = new Hit(idx, idx + word.length(), word,
                        e.getValue()[0], e.getValue()[1]);
                if (hit.word.length() > 1 || !blockedByBoundary(hit, boundaries, text)) {
                    candidates.add(hit);
                }
                // 允许重叠加起点（"好好" 里的两个「好」都要算），重叠由下面的占用阶段裁决
                from = idx + 1;
            }
        }
        if (candidates.isEmpty()) {
            return accepted;
        }

        // 起点升序；同起点时终点降序（长词优先）；再按词面兜底，保证结果与遍历顺序无关
        candidates.sort((a, b) -> {
            if (a.start != b.start) {
                return Integer.compare(a.start, b.start);
            }
            if (a.end != b.end) {
                return Integer.compare(b.end, a.end);
            }
            return a.word.compareTo(b.word);
        });

        int occupiedEnd = -1;
        for (Hit h : candidates) {
            if (h.start < occupiedEnd) {
                continue;
            }
            accepted.add(h);
            occupiedEnd = h.end;
        }
        return accepted;
    }

    /** jieba 词边界，元素为 [start, end) */
    private List<int[]> wordBoundaries(String text) {
        List<int[]> boundaries = new ArrayList<>();
        for (SegToken tk : segmenter.process(text, JiebaSegmenter.SegMode.SEARCH)) {
            if (tk.endOffset > tk.startOffset) {
                boundaries.add(new int[]{tk.startOffset, tk.endOffset});
            }
        }
        return boundaries;
    }

    /** 单字命中是否落在一个更像「词」的 token 里（「差距」里的「差」） */
    private boolean blockedByBoundary(Hit hit, List<int[]> boundaries, String text) {
        for (int[] b : boundaries) {
            if (b[0] > hit.start || b[1] < hit.end) {
                continue;
            }
            if (b[1] - b[0] < 2) {
                continue;
            }
            if (STRUCTURAL_PARTICLES.indexOf(text.charAt(b[0])) >= 0) {
                continue;
            }
            return true;
        }
        return false;
    }

    /** 回看窗口起点：最多 CHAR_WINDOW 个字符，遇标点即停 */
    private int windowStart(String text, int start) {
        int from = Math.max(0, start - CHAR_WINDOW);
        for (int i = start - 1; i >= from; i--) {
            if (BREAK_CHARS.indexOf(text.charAt(i)) >= 0) {
                return i + 1;
            }
        }
        return from;
    }

    private double round(double v) {
        return Math.round(v * 10000.0) / 10000.0;
    }

    /** 一次词典命中：原文中的 [start, end) 区间 + 该词的极性与权重 */
    private static final class Hit {
        final int start;
        final int end;
        final String word;
        final double polarity;
        final double weight;

        Hit(int start, int end, String word, double polarity, double weight) {
            this.start = start;
            this.end = end;
            this.word = word;
            this.polarity = polarity;
            this.weight = weight;
        }
    }
}
