package com.example.sentiment.engine;

import com.example.sentiment.entity.SentimentDict;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import javax.annotation.PostConstruct;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.HashSet;

/**
 * 情感词典管理器
 * 负责加载 情感词/否定词/程度副词/停用词，并支持运行时重载（管理员新增词典后调用 reload）
 */
@Component
public class EmotionDictManager {

    /** 情感词 -> [极性(1/-1), 权重] （运行时生效的全量：内置 + 自定义） */
    private final Map<String, double[]> sentimentWords = new HashMap<>();

    /**
     * 只含 CSV 内置词的快照（不含数据库自定义词）。
     * 用途：修典司要能把「程序自带的 186 个词」展示出来 —— 之前界面上只看得到自定义的 3 个，
     * 用户根本不知道引擎手里到底有多少词。
     */
    private final Map<String, double[]> builtinWords = new HashMap<>();

    /** 程度副词 -> 倍率 */
    private final Map<String, Double> degreeWords = new HashMap<>();

    /** 否定词集合 */
    private final Set<String> negationWords = new HashSet<>();

    /** 停用词集合 */
    private final Set<String> stopwords = new HashSet<>();

    @Value("${sentiment.dict.sentiment-dict-path}")
    private String sentimentDictPath;

    @Value("${sentiment.dict.negation-path}")
    private String negationPath;

    @Value("${sentiment.dict.degree-path}")
    private String degreePath;

    @Value("${sentiment.dict.stopword-path}")
    private String stopwordPath;

    @PostConstruct
    public void init() {
        loadSentimentDict();
        loadNegation();
        loadDegree();
        loadStopwords();
    }

    /**
     * 重新加载：内置 CSV + 数据库自定义词合并。
     * 管理员增删改词典后调用，使新词实时生效。
     */
    public synchronized void reload(List<SentimentDict> customDicts) {
        loadSentimentDict();
        if (customDicts != null) {
            for (SentimentDict d : customDicts) {
                if (d.getWord() == null || d.getWord().trim().isEmpty()) {
                    continue;
                }
                int polarity = d.getPolarity() == null ? 0 : d.getPolarity();
                double weight = d.getWeight() == null ? 1.0 : d.getWeight();
                sentimentWords.put(d.getWord().trim(), new double[]{polarity, weight});
            }
        }
    }

    private void loadSentimentDict() {
        sentimentWords.clear();
        builtinWords.clear();
        for (String line : readLines(sentimentDictPath)) {
            if (line.isEmpty() || line.startsWith("#")) {
                continue;
            }
            String[] parts = line.split(",");
            if (parts.length < 2) {
                continue;
            }
            String word = parts[0].trim();
            int polarity;
            double weight = 1.0;
            try {
                polarity = Integer.parseInt(parts[1].trim());
                if (parts.length >= 3 && !parts[2].trim().isEmpty()) {
                    weight = Double.parseDouble(parts[2].trim());
                }
            } catch (NumberFormatException e) {
                continue;
            }
            sentimentWords.put(word, new double[]{polarity, weight});
            builtinWords.put(word, new double[]{polarity, weight});
        }
    }

    private void loadNegation() {
        negationWords.clear();
        for (String line : readLines(negationPath)) {
            if (!line.isEmpty() && !line.startsWith("#")) {
                negationWords.add(line.trim());
            }
        }
    }

    private void loadDegree() {
        degreeWords.clear();
        for (String line : readLines(degreePath)) {
            if (line.isEmpty() || line.startsWith("#")) {
                continue;
            }
            String[] parts = line.split(",");
            if (parts.length < 2) {
                continue;
            }
            try {
                degreeWords.put(parts[0].trim(), Double.parseDouble(parts[1].trim()));
            } catch (NumberFormatException e) {
                // 忽略格式错误行
            }
        }
    }

    private void loadStopwords() {
        stopwords.clear();
        for (String line : readLines(stopwordPath)) {
            if (!line.isEmpty() && !line.startsWith("#")) {
                stopwords.add(line.trim());
            }
        }
    }

    private java.util.List<String> readLines(String path) {
        java.util.List<String> lines = new java.util.ArrayList<>();
        try (BufferedReader br = new BufferedReader(
                new InputStreamReader(new ClassPathResource(path).getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            while ((line = br.readLine()) != null) {
                lines.add(line.trim());
            }
        } catch (IOException e) {
            throw new IllegalStateException("词典文件加载失败: " + path, e);
        }
        return lines;
    }

    // ================== 对外查询方法 ==================

    /** 返回情感词 [极性, 权重]，不是情感词返回 null */
    public double[] getSentiment(String word) {
        return sentimentWords.get(word);
    }

    /**
     * 全部情感词快照（词 -> [极性, 权重]）。
     * 供分析器做「子串兜底扫描」用 —— 见 DictionarySentimentAnalyzer 里的说明。
     * 返回副本，调用方遍历时不会与 reload 抢同一个 HashMap。
     */
    public Map<String, double[]> entries() {
        return new HashMap<>(sentimentWords);
    }

    /**
     * 内置词快照（只含 CSV，不含数据库自定义词）。
     * 返回副本，调用方遍历时不会与 reload 抢同一个 HashMap。
     */
    public Map<String, double[]> builtinEntries() {
        return new HashMap<>(builtinWords);
    }

    /**
     * 含否定字但并不表示否定的词。
     * 中文里这类词极多，只按「出现否定字」判断会把语义整个翻反 ——
     * 实测「不过质量很好」会被判成负向，「不得不承认」会被判成否定。
     *
     * 2026-10-29 补记：**单字否定词「非」「别」已从 negation.txt 移除**。
     * 原因是它们构成的常用词远多于其否定用法：
     *   「非常 / 特别」→ 程度副词，原会被反转成负向（「非常满意」实测 -3.0）；
     *   「区别 / 性别 / 个别 / 别致」→ 与否定毫无关系。
     * 下面这几条是**保底**：即使以后有人把单字加回词表，也不会立刻误伤。
     */
    private static final String[] NEGATION_EXEMPT = {
            "不过", "不仅", "不但", "不光", "不只", "不料", "不管", "不论", "无论",
            "不同", "不少", "不断", "不久", "不然", "不得不", "不得已", "不由得",
            "非常", "特别", "非但", "非要", "非得", "除非", "并非",
            "区别", "个别", "性别", "别致", "别具", "别的", "别人"
    };

    /** 含「最 / 更」但只是时间方位的词，不该当作程度副词放大情感强度 */
    private static final String[] DEGREE_EXEMPT = {
            "最后", "最近", "最终", "最初", "最新", "最先"
    };

    /**
     * 片段里是否含否定词。
     * 先把「假否定词」整段抹掉再判断，避免「不过」的「不」被当成否定。
     * 只给一小段前缀用（引擎按字符窗口回看），别传整篇。
     */
    public boolean containsNegation(String snippet) {
        if (snippet == null || snippet.isEmpty()) {
            return false;
        }
        String masked = mask(snippet, NEGATION_EXEMPT);
        for (String w : negationWords) {
            if (masked.contains(w)) {
                return true;
            }
        }
        return false;
    }

    /** 片段里程度副词的最大倍率，没有则返回 1.0 */
    public double degreeFactor(String snippet) {
        if (snippet == null || snippet.isEmpty()) {
            return 1.0;
        }
        String masked = mask(snippet, DEGREE_EXEMPT);
        double factor = 1.0;
        for (Map.Entry<String, Double> e : degreeWords.entrySet()) {
            if (masked.contains(e.getKey()) && e.getValue() > factor) {
                factor = e.getValue();
            }
        }
        return factor;
    }

    /** 把 excludes 里出现的片段替换成同长度的占位符，保持下标不变 */
    private String mask(String snippet, String[] excludes) {
        if (snippet.length() < 2) {
            return snippet;
        }
        char[] chars = snippet.toCharArray();
        for (String ex : excludes) {
            int from = 0;
            while (true) {
                int idx = snippet.indexOf(ex, from);
                if (idx < 0) {
                    break;
                }
                for (int i = idx; i < idx + ex.length(); i++) {
                    chars[i] = '\u0000';
                }
                from = idx + 1;
            }
        }
        return new String(chars);
    }

    public boolean isSentimentWord(String word) {
        return sentimentWords.containsKey(word);
    }

    /** 程度副词倍率，不是程度词返回 null */
    public Double getDegree(String word) {
        return degreeWords.get(word);
    }

    public boolean isNegation(String word) {
        return negationWords.contains(word);
    }

    public boolean isStopword(String word) {
        return stopwords.contains(word);
    }
}
