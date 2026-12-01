<template>
  <div class="batch-page">
    <!-- ===== 页头 ===== -->
    <div class="cyber-page-head">
      <div>
        <div class="cyber-page-title">聚 议 堂</div>
        <div class="cyber-page-sub">聚 议 成 势 —— 电商评论 · 舆情监测 · 产品反馈，一炉同炼</div>
      </div>
      <span class="page-status">
        <span class="page-status-dot"></span> 批 量 研 判
      </span>
    </div>

    <!-- ===== 场景选择 ===== -->
    <div class="scene-row">
      <button v-for="s in SCENE_LIST" :key="s.id" class="scene-card"
              :class="{ active: sceneId === s.id }"
              :aria-pressed="sceneId === s.id"
              @click="pickScene(s.id)">
        <span class="sc-no">{{ s.no }}</span>
        <span class="sc-body">
          <span class="sc-name">{{ s.name }}</span>
          <span class="sc-sub">{{ s.sub }}</span>
        </span>
        <span v-if="sceneId === s.id" class="sc-check">
          <el-icon><Select /></el-icon>
        </span>
      </button>
    </div>

    <!-- ===== 输入区 ===== -->
    <div class="input-grid">
      <div class="cyber-panel input-panel">
        <div class="panel-head">
          <div class="head-icon">
            <el-icon><Tickets /></el-icon>
          </div>
          <div class="head-text">
            <div class="head-title">投 文 处</div>
            <div class="head-sub">每 行 一 条 —— 格式「{{ cfg.groupLabel }}|文本」</div>
          </div>
          <span class="panel-tag">批量</span>
        </div>

        <el-input v-model="raw" type="textarea" :rows="11" resize="none"
                  class="text-input" :placeholder="placeholder" />

        <div class="input-foot">
          <span class="parse-readout">
            已识别 <b>{{ parsed.rows.length }}</b> 条 · <b>{{ groupCount }}</b> 个{{ cfg.groupLabel }}
            <em v-if="parsed.bad" class="bad">（{{ parsed.bad }} 行无法识别）</em>
          </span>
          <span class="limit-hint">上限 {{ MAX_ROWS }} 条</span>
        </div>

        <div class="actions">
          <el-button type="primary" size="large" class="run-btn"
                     :loading="running" :disabled="!parsed.rows.length" @click="run">
            <el-icon style="margin-right:6px;"><MagicStick /></el-icon>开始研判
          </el-button>
          <!-- 隐藏的原生 file 控件：el-upload 对这个场景太重，只需要读到文本 -->
          <input ref="fileRef" type="file" class="file-hidden"
                 accept=".csv,.txt,text/plain,text/csv" @change="onFile" />
          <el-button size="large" :loading="importing" @click="pickFile">导入文件</el-button>
          <el-button size="large" @click="loadSample">载入示例</el-button>
          <el-button size="large" @click="openJobs">
            <el-icon style="margin-right:5px;"><CollectionTag /></el-icon>历史批次
          </el-button>
          <el-button size="large" @click="reset">清空</el-button>
        </div>
      </div>

      <!-- 格式说明 + 解析预览 -->
      <div class="cyber-panel guide-panel">
        <div class="guide-title">
          <el-icon><InfoFilled /></el-icon> 写法说明
        </div>
        <ul class="guide-list">
          <li>每行一条记录，行内用 <b>|</b> 分隔{{ cfg.groupLabel }}与正文</li>
          <li>也支持 <b>【{{ cfg.groupLabel }}】文本</b> 或 Tab 分隔</li>
          <li>可导入 <b>.csv</b> / <b>.txt</b>（CSV 支持带表头，也能直接读回本页导出的文件）</li>
          <li>不写{{ cfg.groupLabel }}的行会归入「未分组」</li>
          <li>系统会逐条研判，再按{{ cfg.groupLabel }}汇总并标出异常</li>
        </ul>
        <div class="preview-head">
          解析预览
          <span class="pv-note" v-if="parsed.rows.length">前 {{ Math.min(4, parsed.rows.length) }} 条</span>
        </div>
        <div v-if="parsed.rows.length" class="preview-list">
          <div v-for="r in parsed.rows.slice(0, 4)" :key="r.id" class="preview-row">
            <span class="pv-group">{{ r.group }}</span>
            <span class="pv-text">{{ r.text }}</span>
          </div>
          <div v-if="parsed.rows.length > 4" class="preview-more">
            还有 {{ parsed.rows.length - 4 }} 条 …
          </div>
        </div>
        <div v-else class="preview-empty">
          在上方粘贴多行文本，或点「载入示例」看效果
        </div>
      </div>
    </div>

    <!-- ===== 进度 ===== -->
    <div v-if="running" class="progress-wrap">
      <div class="prog-head">
        <span class="prog-label">研 判 中</span>
        <span class="prog-text">{{ doneCount }} / {{ parsed.rows.length }} 条</span>
      </div>
      <el-progress :percentage="progress" :stroke-width="9" striped striped-flow :show-text="false" />
    </div>

    <!-- ===== 结果 ===== -->
    <template v-if="agg">
      <!-- 总览 -->
      <div class="stat-grid">
        <div class="stat-card c-blue">
          <div class="stat-icon"><el-icon><Files /></el-icon></div>
          <div>
            <div class="stat-num">{{ agg.total }}</div>
            <div class="stat-lbl">研判样本</div>
          </div>
          <span class="stat-code">条</span>
        </div>
        <div class="stat-card c-green">
          <div class="stat-icon"><el-icon><CircleCheck /></el-icon></div>
          <div>
            <div class="stat-num">{{ pct(agg.posRate) }}<span class="unit">%</span></div>
            <div class="stat-lbl">正向占比</div>
          </div>
          <span class="stat-code">吉</span>
        </div>
        <div class="stat-card c-red">
          <div class="stat-icon"><el-icon><Warning /></el-icon></div>
          <div>
            <div class="stat-num">{{ pct(agg.negRate) }}<span class="unit">%</span></div>
            <div class="stat-lbl">负向占比</div>
          </div>
          <span class="stat-code">忧</span>
        </div>
        <div class="stat-card c-amber">
          <div class="stat-icon"><el-icon><Grid /></el-icon></div>
          <div>
            <div class="stat-num">{{ agg.groupList.length }}</div>
            <div class="stat-lbl">{{ cfg.groupLabel }}数量</div>
          </div>
          <span class="stat-code">组</span>
        </div>
      </div>

      <div v-if="agg.failed" class="fail-note">
        <el-icon><WarningFilled /></el-icon>
        有 {{ agg.failed }} 条未研判成功，已从统计中排除
      </div>

      <!-- 图表 -->
      <div class="chart-grid">
        <el-card class="chart-card">
          <div class="chart-title"><span class="dot"></span>情感分布占比</div>
          <div ref="pieRef" class="chart"></div>
        </el-card>
        <el-card class="chart-card">
          <div class="chart-title"><span class="dot"></span>各{{ cfg.groupLabel }}情感构成</div>
          <div ref="barRef" class="chart"></div>
        </el-card>
      </div>

      <!-- 预警 + 高频词 -->
      <div class="bottom-grid">
        <div class="cyber-panel warn-panel">
          <div class="side-head">
            <span class="side-title">
              <el-icon><Bell /></el-icon> {{ cfg.warnLabel }}
            </span>
            <span class="thresh-ctl">
              阈值
              <el-input-number v-model="warnThreshold" :min="10" :max="100" :step="10"
                               size="small" controls-position="right" class="thresh-num" />
              <em>%</em>
            </span>
          </div>
          <div v-if="agg.warnList.length" class="warn-list">
            <div v-for="g in agg.warnList" :key="g.name" class="warn-item">
              <div class="wi-head">
                <span class="wi-name">{{ g.name }}</span>
                <span class="wi-rate">{{ pct(g.negRate) }}% 负向</span>
              </div>
              <div class="wi-bar">
                <div class="wi-fill" :style="{ width: pct(g.negRate) + '%' }"></div>
              </div>
              <div class="wi-meta">
                共 {{ g.total }} 条 · 负向 {{ g.dist['-1'] }} · 均分 {{ g.avgScore.toFixed(2) }}
              </div>
              <div class="wi-worst">
                <span class="wiw-tag">最负</span>
                <span class="wiw-text">{{ g.worst[0] ? g.worst[0].text : '—' }}</span>
              </div>
            </div>
          </div>
          <div v-else class="side-empty">
            暂无超过 {{ warnThreshold }}% 负向率的{{ cfg.groupLabel }}
          </div>
        </div>

        <div class="cyber-panel word-panel">
          <div class="side-head">
            <span class="side-title">
              <el-icon><CollectionTag /></el-icon> 高频情感词
            </span>
            <span class="side-note">取自负向样本</span>
          </div>
          <div v-if="agg.negWords.length" class="word-cloud">
            <span v-for="w in agg.negWords" :key="w.word" class="word-chip"
                  :style="{ fontSize: w.size + 'px', color: w.color }">
              {{ w.word }}<em>{{ w.count }}</em>
            </span>
          </div>
          <div v-else class="side-empty">没有命中负向情感词</div>
        </div>
      </div>

      <!-- 明细 -->
      <div class="cyber-panel detail-panel">
        <div class="side-head">
          <span class="side-title">
            <el-icon><List /></el-icon> {{ cfg.detailTitle }}
          </span>
          <span class="side-btns">
            <el-button size="small" @click="copySummary">
              <el-icon style="margin-right:4px;"><DocumentCopy /></el-icon>复制摘要
            </el-button>
            <el-button size="small" type="primary" @click="exportCsv">
              <el-icon style="margin-right:4px;"><Download /></el-icon>导出 CSV
            </el-button>
          </span>
        </div>
        <!-- 手机：6 列表格在 390px 下只剩「组名 + 半个情感构成」，而且表头与表体是两个
             各自横滑的容器，一滑就丢表头 → 这里换卡片列表，展开区直接内联在卡片里 -->
        <div v-if="isMobile" class="grp-cards">
          <div v-for="row in agg.groupList" :key="row.name" class="grp-card">
            <div class="gc-head">
              <span class="gc-name">{{ row.name }}</span>
              <span class="gc-total">{{ row.total }} 条</span>
              <span class="gc-rate" :class="{ hot: row.negRate * 100 >= warnThreshold }">
                负向 {{ pct(row.negRate) }}%
              </span>
            </div>
            <div class="mini-bar">
              <span class="mb-seg mb-pos" :style="{ width: pct(row.dist['1'] / row.total) + '%' }"></span>
              <span class="mb-seg mb-neu" :style="{ width: pct(row.dist['0'] / row.total) + '%' }"></span>
              <span class="mb-seg mb-neg" :style="{ width: pct(row.dist['-1'] / row.total) + '%' }"></span>
            </div>
            <div class="gc-legend">
              <span class="lg-pos">正 {{ row.dist['1'] }}</span>
              <span class="lg-neu">中 {{ row.dist['0'] }}</span>
              <span class="lg-neg">负 {{ row.dist['-1'] }}</span>
              <span class="gc-avg">均分 {{ row.avgScore.toFixed(2) }}</span>
            </div>
            <button class="gc-more" :class="{ open: isGroupOpen(row.name) }"
                    @click="toggleGroup(row.name)">
              {{ isGroupOpen(row.name) ? '收起样本' : '看最需关注 / 表现最好' }}
              <span class="gc-caret"></span>
            </button>
            <div v-if="isGroupOpen(row.name)" class="expand-box gc-expand">
              <div class="exp-block">
                <div class="exp-label exp-neg">最需关注</div>
                <ul class="exp-list">
                  <li v-for="w in row.worst" :key="w.id">
                    <span class="exp-score">{{ w.score }}</span>
                    <span class="exp-text">{{ w.text }}</span>
                    <span class="exp-kw">
                      <span v-for="k in (w.keywords || [])" :key="k" class="exp-kw-item">{{ k }}</span>
                    </span>
                  </li>
                </ul>
              </div>
              <div class="exp-block">
                <div class="exp-label exp-pos">表现最好</div>
                <ul class="exp-list">
                  <li v-for="b in row.best" :key="b.id">
                    <span class="exp-score">{{ b.score }}</span>
                    <span class="exp-text">{{ b.text }}</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <!-- 不设 default-sort：Element Plus 的排序对「负向率相同」的并列项不稳定，
             会让同一份数据每次排得不一样。groupList 已在聚合时按负向率排好且带名称兜底，
             直接沿用它的顺序即可；列头依然可点击自行排序。 -->
        <el-table v-else :data="agg.groupList" class="detail-table" row-key="name">
          <el-table-column type="expand">
            <template #default="{ row }">
              <div class="expand-box">
                <div class="exp-block">
                  <div class="exp-label exp-neg">最需关注</div>
                  <ul class="exp-list">
                    <li v-for="w in row.worst" :key="w.id">
                      <span class="exp-score">{{ w.score }}</span>
                      <span class="exp-text">{{ w.text }}</span>
                      <span class="exp-kw">
                        <span v-for="k in (w.keywords || [])" :key="k" class="exp-kw-item">{{ k }}</span>
                      </span>
                    </li>
                  </ul>
                </div>
                <div class="exp-block">
                  <div class="exp-label exp-pos">表现最好</div>
                  <ul class="exp-list">
                    <li v-for="b in row.best" :key="b.id">
                      <span class="exp-score">{{ b.score }}</span>
                      <span class="exp-text">{{ b.text }}</span>
                    </li>
                  </ul>
                </div>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="name" :label="cfg.groupLabel" min-width="150" show-overflow-tooltip />
          <el-table-column prop="total" label="条数" width="80" align="center" sortable />
          <el-table-column label="情感构成" min-width="220">
            <template #default="{ row }">
              <div class="mini-bar">
                <span class="mb-seg mb-pos" :style="{ width: pct(row.dist['1'] / row.total) + '%' }"
                      :title="'正向 ' + row.dist['1']"></span>
                <span class="mb-seg mb-neu" :style="{ width: pct(row.dist['0'] / row.total) + '%' }"
                      :title="'中性 ' + row.dist['0']"></span>
                <span class="mb-seg mb-neg" :style="{ width: pct(row.dist['-1'] / row.total) + '%' }"
                      :title="'负向 ' + row.dist['-1']"></span>
              </div>
            </template>
          </el-table-column>
          <el-table-column prop="negRate" label="负向率" width="104" align="center" sortable>
            <template #default="{ row }">
              <span class="rate-cell" :class="{ hot: row.negRate * 100 >= warnThreshold }">
                {{ pct(row.negRate) }}%
              </span>
            </template>
          </el-table-column>
          <el-table-column prop="avgScore" label="均分" width="92" align="center" sortable>
            <template #default="{ row }">{{ row.avgScore.toFixed(2) }}</template>
          </el-table-column>
        </el-table>
      </div>
    </template>

    <!-- ===== 历史批次：研判结果原本只在内存里，刷新即失，这里按批次留档回看 ===== -->
    <!-- append-to-body：祖先有 backdrop-filter，不加会被裁在容器里 -->
    <el-drawer v-model="jobsVisible" title="历 史 批 次" size="min(520px, 92vw)"
               append-to-body class="jobs-drawer">
      <div v-if="jobsLoading" class="jobs-tip">正在读取…</div>
      <div v-else-if="!jobs.length" class="jobs-tip">
        还没有存过批次。每次「开始研判」完成后都会自动存档，最多保留最近 20 个。
      </div>
      <div v-else class="jobs-list">
        <div v-for="j in jobs" :key="j.id" class="job-item">
          <div class="job-head">
            <span class="job-title">{{ j.title }}</span>
            <span class="job-time">{{ j.createTime }}</span>
          </div>
          <div class="job-body">
            <span class="job-scene">{{ sceneName(j.sceneKey) }}</span>
            <span class="job-num">{{ j.total }} 条</span>
            <span class="job-num">{{ j.groupCount }} 组</span>
            <span v-if="j.negCount" class="job-neg">负向 {{ j.negCount }} 条</span>
            <span class="job-gap"></span>
            <el-button link type="primary" size="small" @click="loadJob(j)">回看</el-button>
            <el-button link type="danger" size="small" @click="removeJob(j)">删除</el-button>
          </div>
        </div>
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
// 图标逐个显式引入：main.js 不再全量注册图标，模板里用到哪个就得 import 哪个
import {
  Select, Tickets, MagicStick, InfoFilled, Files, CircleCheck, Warning,
  Grid, WarningFilled, Bell, CollectionTag, List, DocumentCopy, Download
} from '@element-plus/icons-vue'
import * as echarts from 'echarts'
import request from '../utils/request'
import { isMobile } from '../utils/viewport'

/* ===================== 常量 ===================== */
const MAX_ROWS = 500        // 单次上限，防前端卡死
const CONCURRENCY = 4       // 并发请求数，别打爆后端

/* ===================== 场景预设 ===================== */
/* 三个场景共用同一条分析管线（解析 → 逐条研判 → 按组聚合 → 标异常），
   差别只在「分组维度叫什么」「示例数据」「文案措辞」，故用预设驱动而非写三个页面。 */
const SCENE_LIST = [
  {
    id: 'ecommerce',
    no: '商',
    name: '电商评论',
    sub: '按商品聚合 · 看好评率与差评要点',
    groupLabel: '商品',
    warnLabel: '差评预警',
    detailTitle: '商品口碑明细',
    sample: [
      '明月家纺四件套|面料很舒服，洗了两次也没起球，很满意',
      '明月家纺四件套|颜色比图片暗一些，但质量还行',
      '明月家纺四件套|收到货发现有个小破洞，客服半天不回，太失望了',
      '明月家纺四件套|第二次买了，一如既往地好',
      '青瓷保温杯|保温效果特别好，早上装的水晚上还是温的',
      '青瓷保温杯|颜值在线，同事都问我在哪买的',
      '青瓷保温杯|杯盖有点松，倒水会漏，不太行',
      '云锦台灯|亮度可调很实用，孩子写作业用了两个月没坏',
      '云锦台灯|用了三天就不亮了，质量堪忧',
      '云锦台灯|客服态度不好，退换货折腾了一周',
      '云锦台灯|性价比一般，同价位有更好的选择',
      '素心笔记本|纸质不错，书写顺滑不透墨',
      '素心笔记本|封面设计挺好看的'
    ]
  },
  {
    id: 'opinion',
    no: '舆',
    name: '舆情监测',
    sub: '按话题聚合 · 揪负面热点',
    groupLabel: '话题',
    warnLabel: '负面热点',
    detailTitle: '话题舆情明细',
    sample: [
      '#地铁票价调整#|涨价可以理解，但希望服务能跟上',
      '#地铁票价调整#|又要涨价？工资怎么不涨',
      '#地铁票价调整#|新方案挺合理的，毕竟运营成本在涨',
      '#地铁票价调整#|早高峰还是那么挤，涨价根本解决不了问题',
      '#地铁票价调整#|不同意，凭什么只涨不降',
      '#新能源车下乡#|这个政策挺好的，能带动农村消费',
      '#新能源车下乡#|充电桩都没建好，买了车充不上电',
      '#新能源车下乡#|补贴力度还可以，考虑给家里换一辆',
      '#城市马拉松#|今天天气不错，跑得很开心',
      '#城市马拉松#|组织得很有序，志愿者很热情',
      '#城市马拉松#|封路封得太久了，上班绕了半小时'
    ]
  },
  {
    id: 'feedback',
    no: '馈',
    name: '产品反馈',
    sub: '按功能模块聚合 · 排改进优先级',
    groupLabel: '功能模块',
    warnLabel: '待改进项',
    detailTitle: '模块反馈明细',
    sample: [
      '登录模块|验证码经常收不到，重试三次才成功',
      '登录模块|希望能支持微信一键登录',
      '登录模块|记住密码功能挺好用的',
      '数据导出|导出的 Excel 打开是乱码，得手动转编码',
      '数据导出|导出速度太慢，一万条要等两分钟',
      '数据导出|希望支持导出 PDF 格式',
      '数据导出|点了导出没反应，刷新后才发现失败了',
      '消息通知|推送太频繁，一天十几条，有点烦',
      '消息通知|免打扰时段这个功能做得不错',
      '消息通知|通知点击后跳转对不上，点 A 跳到 B'
    ]
  }
]

/* ===================== 状态 ===================== */
const sceneId = ref('ecommerce')
const raw = ref('')
const running = ref(false)
const progress = ref(0)
const doneCount = ref(0)
const analyzed = ref([])      // 本次研判结果（含失败项）
const warnThreshold = ref(50) // 负向率预警阈值（%）
// 手机卡片里「最需关注 / 表现最好」的展开状态，按组名记（组名在一次研判内唯一）
const openGroups = ref([])
const isGroupOpen = (name) => openGroups.value.includes(name)
function toggleGroup(name) {
  openGroups.value = isGroupOpen(name)
    ? openGroups.value.filter(n => n !== name)
    : openGroups.value.concat(name)
}

const cfg = computed(() => SCENE_LIST.find(s => s.id === sceneId.value) || SCENE_LIST[0])
const placeholder = computed(() =>
  `每行一条，用 | 分隔${cfg.value.groupLabel}与正文，例如：\n` +
  cfg.value.sample.slice(0, 3).join('\n'))

/* ===================== 解析 ===================== */
/* 只认三种明确分隔符：| 、Tab 、【组名】 —— 刻意不支持逗号，
   因为正文里出现逗号太常见，按逗号切会把正常句子切坏。 */
function parseInput (text) {
  const lines = String(text || '').split('\n').map(l => l.trim()).filter(Boolean)
  const rows = []
  let bad = 0
  for (const line of lines) {
    if (rows.length >= MAX_ROWS) break
    let group = ''
    let body = line
    const bracket = line.match(/^【(.+?)】\s*(.+)$/)
    if (bracket) {
      group = bracket[1].trim()
      body = bracket[2].trim()
    } else {
      const i = line.search(/[|\t]/)
      if (i > 0) {
        group = line.slice(0, i).trim()
        body = line.slice(i + 1).trim()
      }
    }
    if (!body) { bad++; continue }
    rows.push({ id: rows.length + 1, group: group || '未分组', text: body })
  }
  return { rows, bad }
}
const parsed = computed(() => parseInput(raw.value))
const groupCount = computed(() => new Set(parsed.value.rows.map(r => r.group)).size)

/* ===================== 聚合 ===================== */
function buildAgg (list, threshold) {
  const ok = list.filter(r => r.ok)
  if (!ok.length) return null
  const dist = { '1': 0, '0': 0, '-1': 0 }
  const groups = new Map()
  const negWords = new Map()

  for (const r of ok) {
    const t = String(r.sentimentType)
    if (dist[t] === undefined) dist[t] = 0
    dist[t]++
    if (!groups.has(r.group)) {
      groups.set(r.group, {
        name: r.group, total: 0, dist: { '1': 0, '0': 0, '-1': 0 }, scoreSum: 0, rows: []
      })
    }
    const g = groups.get(r.group)
    g.total++
    g.dist[t] = (g.dist[t] || 0) + 1
    g.scoreSum += Number(r.score) || 0
    g.rows.push(r)
    // 只统计负向样本命中的词：这一栏的定位是"槽点词"，
    // 中性样本（如"东西一般"）不是槽点，混进来会稀释词云。
    if (t === '-1') {
      for (const k of r.keywords || []) negWords.set(k, (negWords.get(k) || 0) + 1)
    }
  }

  const total = ok.length
  const groupList = [...groups.values()].map(g => {
    const byScore = [...g.rows].sort((a, b) => (Number(a.score) || 0) - (Number(b.score) || 0))
    return {
      ...g,
      posRate: g.dist['1'] / g.total,
      negRate: g.dist['-1'] / g.total,
      avgScore: g.scoreSum / g.total,
      worst: byScore.slice(0, 3),
      best: byScore.slice(-1).reverse()
    }
  }).sort((a, b) => b.negRate - a.negRate || b.total - a.total || a.name.localeCompare(b.name, 'zh'))

  const warnList = groupList.filter(g => g.negRate * 100 >= threshold && g.total >= 2)

  const maxCount = Math.max(1, ...negWords.values())
  const maxSize = 20
  const minSize = 12
  const negWordList = [...negWords.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 24)
    .map(([word, count]) => ({
      word,
      count,
      size: Math.round(minSize + (maxSize - minSize) * (count - 1) / Math.max(1, maxCount - 1)),
      color: count === maxCount ? 'var(--neg)' : count >= maxCount * 0.6 ? 'var(--zitan)' : 'var(--text-2)'
    }))

  return {
    total,
    failed: list.length - ok.length,
    dist,
    posRate: dist['1'] / total,
    negRate: dist['-1'] / total,
    neuRate: dist['0'] / total,
    groupList,
    warnList,
    negWords: negWordList
  }
}
const agg = computed(() => buildAgg(analyzed.value, warnThreshold.value))

/* ===================== 研判 ===================== */
async function run () {
  const rows = parsed.value.rows
  if (!rows.length) { ElMessage.warning('请先输入待研判的文本'); return }
  running.value = true
  progress.value = 0
  doneCount.value = 0
  analyzed.value = []

  const slots = new Array(rows.length)
  const queue = rows.slice()
  let done = 0

  // 串行取任务 + 有限并发：既能压住后端压力，也比纯串行快得多
  async function worker () {
    while (queue.length) {
      const item = queue.shift()
      try {
        // silent：批量时若逐条弹错误提示会刷屏，交给页面统一汇总
        // category=product：批量研判的对象是商品 / 业务评价，历史记录里归入「商品分析」
        // source=batch：标记来源，存照楼才能把这批记录和析言台的单条分析区分开
        const res = await request.post('/analysis/analyze',
          { content: item.text, category: 'product', source: 'batch' }, { silent: true })
        if (res && res.code === 200 && res.data) {
          slots[item.id - 1] = { ...item, ...res.data, ok: true }
        } else {
          slots[item.id - 1] = { ...item, ok: false, err: (res && res.message) || '研判失败' }
        }
      } catch (e) {
        slots[item.id - 1] = { ...item, ok: false, err: '请求失败' }
      }
      done++
      doneCount.value = done
      progress.value = Math.round(done / rows.length * 100)
    }
  }
  try {
    await Promise.all(
      Array.from({ length: Math.min(CONCURRENCY, rows.length) }, () => worker())
    )
    // 回填成输入顺序：slots 是按请求「完成」先后填的，并发下顺序会抖，
    // 直接用它会让同分的分组在明细里每次排得不一样，结果不可复现。
    analyzed.value = slots.filter(Boolean).sort((a, b) => a.id - b.id)
    const failed = analyzed.value.filter(r => !r.ok).length
    if (failed === analyzed.value.length) {
      ElMessage.error('全部研判失败，请检查服务是否可用')
    } else {
      if (failed) ElMessage.warning(`研判完成，其中 ${failed} 条失败`)
      else ElMessage.success(`已研判 ${analyzed.value.length} 条`)
      // 结果只活在内存里，刷新就没 —— 顺手存一份，不指望用户记得点保存
      archiveJob()
    }
  } finally {
    running.value = false
  }
}

/* ===================== 图表 ===================== */
const pieRef = ref(null)
const barRef = ref(null)
let pieChart = null
let barChart = null

// 图表的 canvas 用不了 CSS 变量，但可以从最近的壳现读，这样换肤能跟着变。
// ⚠️ 读 :root 不行：内页深色令牌覆盖在 .shell 上，从 :root 拿到的还是浅底那套。
function tk (name, fallback) {
  const root = document.querySelector('.shell') || document.documentElement
  const v = getComputedStyle(root).getPropertyValue(name).trim()
  return v || fallback
}
const PAL = {
  pos: tk('--pos', '#3f9e78'),
  neu: tk('--neu', '#96690a'),
  neg: tk('--neg', '#c9302b'),
  axis: tk('--text-2', '#7d6540'),
  split: 'rgba(184, 134, 11, 0.14)',
  paper: 'rgba(255, 253, 246, 0.96)'
}

function renderPie () {
  if (!pieRef.value || !agg.value) return
  pieChart = pieChart || echarts.init(pieRef.value)
  const d = agg.value.dist
  /* 手机上画布只有 340 出头，环外标签「正向 / 46.1%」放不下会被卡片裁掉 →
     改成环内不标、图例带上百分比。桌面维持原来的环外两行标签。 */
  const narrow = isMobile.value
  const total = (d['1'] || 0) + (d['0'] || 0) + (d['-1'] || 0)
  const share = (v) => (total ? Math.round((v || 0) * 1000 / total) / 10 : 0)
  const names = { 正向: d['1'], 中性: d['0'], 负向: d['-1'] }
  pieChart.setOption({
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c} 条 ({d}%)',
      backgroundColor: PAL.paper,
      borderColor: 'rgba(184, 134, 11, 0.4)',
      textStyle: { color: tk('--text-1', '#43301a') }
    },
    legend: narrow
      ? {
          bottom: 0, icon: 'circle', itemWidth: 9, itemHeight: 9, itemGap: 14,
          textStyle: { color: PAL.axis, fontSize: 11 },
          formatter: (n) => `${n} ${share(names[n])}%`
        }
      : { bottom: 0, icon: 'circle', textStyle: { color: PAL.axis } },
    series: [{
      type: 'pie',
      radius: narrow ? ['40%', '62%'] : ['45%', '68%'],
      center: narrow ? ['50%', '43%'] : ['50%', '46%'],
      avoidLabelOverlap: true,
      itemStyle: { borderRadius: 8, borderColor: '#f9f2e2', borderWidth: 3 },
      label: {
        show: !narrow,
        formatter: '{b}\n{d}%',
        fontSize: 12,
        color: tk('--gold-5', '#5c440f')
      },
      labelLine: { lineStyle: { color: 'rgba(184, 134, 11, 0.45)' } },
      data: [
        { name: '正向', value: d['1'] || 0, itemStyle: { color: PAL.pos } },
        { name: '中性', value: d['0'] || 0, itemStyle: { color: PAL.neu } },
        { name: '负向', value: d['-1'] || 0, itemStyle: { color: PAL.neg } }
      ]
    }]
  })
  pieChart.resize()
}

function renderBar () {
  if (!barRef.value || !agg.value) return
  barChart = barChart || echarts.init(barRef.value)
  // 倒序，让负向率最高的排在最上面
  const list = [...agg.value.groupList].reverse()
  const names = list.map(g => g.name)
  const share = (g, t) => (g.dist[t] / g.total) * 100
  barChart.setOption({
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      backgroundColor: PAL.paper,
      borderColor: 'rgba(184, 134, 11, 0.4)',
      textStyle: { color: tk('--text-1', '#43301a') },
      formatter: params => {
        const g = list[params[0].dataIndex]
        return `${g.name}<br/>共 ${g.total} 条<br/>` +
          params.map(p => `${p.seriesName} ${p.value} 条（${p.value}%）`).join('<br/>')
      }
    },
    legend: { top: 0, icon: 'circle', textStyle: { color: PAL.axis } },
    grid: { left: 8, right: 20, top: 34, bottom: 6, containLabel: true },
    xAxis: {
      type: 'value', max: 100,
      axisLabel: { formatter: '{value}%', color: PAL.axis },
      splitLine: { lineStyle: { color: PAL.split } }
    },
    yAxis: {
      type: 'category', data: names,
      axisLabel: { color: PAL.axis, width: 96, overflow: 'truncate' },
      axisLine: { lineStyle: { color: PAL.split } },
      axisTick: { show: false }
    },
    series: [
      { name: '正向', type: 'bar', stack: 's', barMaxWidth: 22, data: list.map(g => share(g, '1')), itemStyle: { color: PAL.pos } },
      { name: '中性', type: 'bar', stack: 's', barMaxWidth: 22, data: list.map(g => share(g, '0')), itemStyle: { color: PAL.neu } },
      { name: '负向', type: 'bar', stack: 's', barMaxWidth: 22, data: list.map(g => share(g, '-1')), itemStyle: { color: PAL.neg } }
    ]
  })
  barChart.resize()
}

watch(agg, async (v) => {
  await nextTick()
  if (v) { renderPie(); renderBar() } else { pieChart && pieChart.clear(); barChart && barChart.clear() }
})

function onResize () { pieChart && pieChart.resize(); barChart && barChart.resize() }
/* 跨 640 断点时饼图的标签方案会变（环外标签 ↔ 图例带百分比），resize 不会重算配置 */
watch(isMobile, async () => {
  await nextTick()
  if (agg.value) renderPie()
})
onMounted(() => window.addEventListener('resize', onResize))
onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  pieChart && pieChart.dispose()
  barChart && barChart.dispose()
})

/* ===================== 交互 ===================== */
function pct (v) { return Math.round((Number(v) || 0) * 100) }

function pickScene (id) {
  if (id === sceneId.value) return
  const prevSample = cfg.value.sample.join('\n')
  const cur = raw.value.trim()
  const wasSampleOrEmpty = !cur || cur === prevSample
  sceneId.value = id
  analyzed.value = []          // 换了维度，旧结果不再成立
  progress.value = 0
  doneCount.value = 0
  if (wasSampleOrEmpty) raw.value = cfg.value.sample.join('\n')
}

function loadSample () {
  raw.value = cfg.value.sample.join('\n')
  analyzed.value = []
}

function reset () {
  raw.value = ''
  analyzed.value = []
  progress.value = 0
  doneCount.value = 0
}

/* ===================== 历史批次 ===================== */
/*
 * 研判结果原本只在内存里：一刷新全没，只留一份 CSV。
 * 现在每次研判完自动存档，最多留最近 20 个（服务端淘汰最旧的）。
 * payload 里是完整明细，回看时把文本还原进输入框、把结果铺回 analyzed，
 * 图表与表格都是派生出来的，自然跟着对齐。
 */
const jobsVisible = ref(false)
const jobs = ref([])
const jobsLoading = ref(false)

const sceneName = key => (SCENE_LIST.find(s => s.id === key) || {}).name || key

async function loadJobs () {
  const res = await request.get('/batch/list', { silent: true })
  if (res && res.code === 200) jobs.value = res.data || []
}

async function openJobs () {
  jobsVisible.value = true
  jobsLoading.value = true
  try {
    await loadJobs()
  } finally {
    jobsLoading.value = false
  }
}

async function loadJob (job) {
  const res = await request.get(`/batch/${job.id}`)
  if (res.code !== 200) {
    ElMessage.error(res.message)
    return
  }
  let payload = null
  try {
    payload = JSON.parse(res.data.payload || '{}')
  } catch (e) {
    payload = null
  }
  const rows = (payload && payload.rows) || []
  if (!rows.length) {
    ElMessage.error('这个批次没有明细，可能已损坏')
    return
  }
  // ⚠️ 先换场景再回填文本：pickScene 会清空 analyzed，顺序反了刚铺的结果会被清掉
  if (SCENE_LIST.some(s => s.id === job.sceneKey)) sceneId.value = job.sceneKey
  warnThreshold.value = typeof payload.warnThreshold === 'number' ? payload.warnThreshold : 50
  raw.value = rows.map(r => (r.group ? `${r.group}|${r.text}` : r.text)).join('\n')
  await nextTick()
  // id 按输入顺序重排，和 parsed.rows 对得上
  analyzed.value = rows.map((r, i) => ({ ...r, id: i + 1 }))
  jobsVisible.value = false
  ElMessage.success(`已载入：${job.title}`)
}

async function removeJob (job) {
  try {
    await ElMessageBox.confirm(`删除批次「${job.title}」？删除后不可恢复。`, '删除批次',
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' })
  } catch (e) {
    return
  }
  const res = await request.delete(`/batch/${job.id}`)
  if (res.code === 200) {
    jobs.value = jobs.value.filter(j => j.id !== job.id)
    ElMessage.success('已删除')
  } else {
    ElMessage.error(res.message)
  }
}

/** 研判完自动存档。失败不影响研判结果，所以整体吞掉异常 */
async function archiveJob () {
  if (!analyzed.value.length) return
  try {
    await request.post('/batch/save', {
      sceneKey: sceneId.value,
      title: `${cfg.value.name} · ${analyzed.value.length} 条`,
      warnThreshold: warnThreshold.value,
      rows: analyzed.value
    }, { silent: true })
  } catch (e) {
    // 存档是附加动作，不该让用户以为研判失败
  }
}

/* ===================== 导入文件 ===================== */
/*
 * 只读文本、不进后端：解析出来的东西照样要落到 textarea 里，
 * 用户能先看一眼再点「开始研判」，出问题也改得动。
 */
const fileRef = ref(null)
const importing = ref(false)
/** 单文件上限：几千行的 CSV 也就几 MB，再大基本是选错文件了 */
const MAX_FILE_MB = 5

function pickFile () {
  if (fileRef.value) fileRef.value.click()
}

/**
 * Excel 导出的 CSV 在国内常是 GBK，直接按 UTF-8 读会把中文读成乱码。
 * 先按 UTF-8 严格解码，失败再退回 GBK —— 比让用户自己转码友好。
 */
async function readFileText (file) {
  const buf = await file.arrayBuffer()
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf)
  } catch (e) {
    return new TextDecoder('gbk').decode(buf)
  }
}

/**
 * RFC4180 风格的 CSV 拆分：支持引号包裹、引号内逗号与换行、"" 转义。
 * 不能用 split(',')，正文里逗号太常见。
 */
function splitCsv (text) {
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++ } else { quoted = false }
      } else {
        cell += ch
      }
    } else if (ch === '"') {
      quoted = true
    } else if (ch === ',') {
      row.push(cell); cell = ''
    } else if (ch === '\n') {
      row.push(cell); cell = ''
      rows.push(row); row = []
    } else if (ch !== '\r') {
      cell += ch
    }
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row) }
  return rows.filter(r => r.some(c => String(c).trim() !== ''))
}

/** 表头里哪些词说明「这一列是正文」/「这一列是分组」 */
const BODY_HEAD = /^(分析文本|正文|文本|内容|评论|留言|content|text|review|comment)$/i
const GROUP_HEAD = /^(类别|分类|类型|分组|商品|部门|渠道|category|group|type)$/i

/**
 * 把文件内容转成「每行一条」的文本，再交给 parseInput。
 * - .txt：原样返回（| / Tab / 【组名】 三种写法本来就支持）
 * - .csv：按表头找正文列，认不出表头时按「一列=正文、两列=组名+正文」处理
 *   这样本页导出的 CSV（分析文本, 类别, 情感 …）能直接读回来。
 */
function fileToLines (text, name) {
  const clean = text.replace(/^\uFEFF/, '')
  if (!/\.csv$/i.test(name)) {
    // 纯文本按行切，同样受 MAX_ROWS 约束 —— 否则 textarea 里塞 520 行，
    // 解析只取前 500 条，用户看到的行数和「已识别」对不上
    const all = clean.split(/\r?\n/).map(s => s.trim()).filter(Boolean)
    const lines = all.slice(0, MAX_ROWS)
    return { lines, note: '', skipped: all.length - lines.length }
  }
  const table = splitCsv(clean)
  if (!table.length) return { lines: [], note: '' }
  let bodyCol = -1
  let groupCol = -1
  let start = 0
  const head = table[0].map(c => String(c).trim())
  head.forEach((c, i) => {
    if (bodyCol < 0 && BODY_HEAD.test(c)) bodyCol = i
    else if (groupCol < 0 && GROUP_HEAD.test(c)) groupCol = i
  })
  if (bodyCol >= 0) start = 1 // 认出了表头，跳过第一行
  const lines = []
  for (let i = start; i < table.length && lines.length < MAX_ROWS; i++) {
    const row = table[i].map(c => String(c).trim())
    let body, group = ''
    if (bodyCol >= 0) {
      body = row[bodyCol] || ''
      group = groupCol >= 0 ? (row[groupCol] || '') : ''
    } else if (row.length === 1) {
      body = row[0]
    } else {
      group = row[0]
      body = row.slice(1).join(' ')
    }
    if (!body) continue
    lines.push(group ? `${group}|${body}` : body)
  }
  const skipped = table.length - start - lines.length
  return { lines, note: bodyCol >= 0 ? '已识别表头' : '', skipped }
}

async function onFile (e) {
  const file = e.target && e.target.files && e.target.files[0]
  // 清空 value，否则选同一个文件不会再触发 change
  if (e.target) e.target.value = ''
  if (!file) return
  if (file.size > MAX_FILE_MB * 1024 * 1024) {
    ElMessage.warning(`文件超过 ${MAX_FILE_MB}MB，请先拆分`)
    return
  }
  importing.value = true
  try {
    const text = await readFileText(file)
    const { lines, note, skipped } = fileToLines(text, file.name)
    if (!lines.length) {
      ElMessage.warning('文件里没读出可用的文本行')
      return
    }
    raw.value = lines.join('\n')
    analyzed.value = []
    progress.value = 0
    doneCount.value = 0
    const extra = [
      note,
      skipped > 0 ? `跳过 ${skipped} 行空行或超上限` : ''
    ].filter(Boolean).join('，')
    ElMessage.success(`已导入 ${lines.length} 条` + (extra ? `（${extra}）` : ''))
  } catch (err) {
    ElMessage.error('读取文件失败：' + (err && err.message ? err.message : '未知错误'))
  } finally {
    importing.value = false
  }
}

function q (v) {
  const s = String(v == null ? '' : v)
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}

function exportCsv () {
  if (!agg.value) return
  const head = ['序号', cfg.value.groupLabel, '文本', '情感', '得分', '置信度', '命中词']
  const lines = [head.join(',')]
  for (const g of agg.value.groupList) {
    for (const r of g.rows) {
      lines.push([
        r.id, q(g.name), q(r.text),
        q(r.sentimentLabel), r.score,
        Math.round((Number(r.confidence) || 0) * 100) + '%',
        q((r.keywords || []).join(' '))
      ].join(','))
    }
  }
  // BOM 开头，否则 Excel 打开中文会乱码
  const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
  a.href = url
  a.download = `聚议堂-${cfg.value.name}-${stamp}.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
  ElMessage.success('已导出 CSV')
}

function copySummary () {
  if (!agg.value) return
  const a = agg.value
  const rows = [
    `【${cfg.value.name}研判摘要】`,
    `样本 ${a.total} 条 · ${cfg.value.groupLabel} ${a.groupList.length} 个`,
    `正向 ${pct(a.posRate)}% / 中性 ${pct(a.neuRate)}% / 负向 ${pct(a.negRate)}%`,
    '',
    `${cfg.value.warnLabel}：`
  ]
  if (a.warnList.length) {
    a.warnList.forEach(g => rows.push(`  · ${g.name} —— 负向 ${pct(g.negRate)}%（${g.dist['-1']}/${g.total} 条）`))
  } else {
    rows.push('  无')
  }
  if (a.negWords.length) {
    rows.push('', '高频槽点词：' + a.negWords.slice(0, 8).map(w => `${w.word}(${w.count})`).join('、'))
  }
  const text = rows.join('\n')
  const done = () => ElMessage.success('摘要已复制')
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done))
  } else {
    fallbackCopy(text, done)
  }
}
function fallbackCopy (text, done) {
  const ta = document.createElement('textarea')
  ta.value = text
  ta.style.position = 'fixed'
  ta.style.opacity = '0'
  document.body.appendChild(ta)
  ta.select()
  try { document.execCommand('copy'); done() } catch { ElMessage.warning('复制失败，请手动选择') }
  document.body.removeChild(ta)
}

/* 进页面先铺一份示例，免得空着不知道写什么格式 */
onMounted(() => { raw.value = cfg.value.sample.join('\n') })
</script>

<style scoped>
.batch-page { max-width: 1360px; margin: 0 auto; }

/* ===== 页头状态牌 ===== */
.page-status {
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: var(--font-num);
  font-size: 12px;
  letter-spacing: 2px;
  color: rgba(63, 158, 120, 0.85);
  border: 1px solid rgba(63, 158, 120, 0.3);
  border-radius: 4px;
  padding: 5px 14px;
  background: rgba(63, 158, 120, 0.06);
}
.page-status-dot {
  width: 7px; height: 7px; border-radius: 50%;
  background: var(--pos);
  box-shadow: 0 0 8px var(--pos);
  animation: dotPulse 1.5s ease-in-out infinite;
}
@keyframes dotPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }

/* ===== 场景选择 ===== */
.scene-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 18px;
}
.scene-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  text-align: left;
  cursor: pointer;
  padding: 14px 16px;
  border-radius: 4px;
  border: 1px solid var(--border);
  background: var(--panel-2);
  backdrop-filter: blur(8px);
  transition: all 0.22s ease;
  font-family: inherit;
}
.scene-card:hover { border-color: var(--border-strong); transform: translateY(-1px); }
.scene-card:focus-visible { outline: 2px solid var(--gold-2); outline-offset: 2px; }
.scene-card.active {
  border-color: var(--gold-2);
  background: rgba(201, 153, 47, 0.1);
  box-shadow: 0 0 18px var(--glow), inset 0 0 18px rgba(184, 134, 11, 0.08);
}
.sc-no {
  flex: none;
  width: 34px; height: 34px;
  display: flex; align-items: center; justify-content: center;
  border-radius: 3px;
  background: linear-gradient(160deg, rgba(184, 134, 11, 0.24), rgba(138, 43, 30, 0.26));
  border: 1px solid rgba(201, 153, 47, 0.45);
  color: var(--gold-hi);
  font-size: 15px; font-weight: 700;
}
.sc-body { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.sc-name { font-size: 14.5px; font-weight: 700; color: var(--text-1); letter-spacing: 0.5px; }
.sc-sub { font-size: 12.5px; color: var(--text-3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sc-check {
  position: absolute; top: 8px; right: 10px;
  color: var(--gold-2); font-size: 14px;
}

/* ===== 输入区 ===== */
.input-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}
.input-panel { padding: 20px 22px; }
.panel-head { display: flex; align-items: center; gap: 13px; margin-bottom: 14px; }
.head-icon {
  width: 44px; height: 44px; border-radius: 3px;
  background: linear-gradient(160deg, rgba(184, 134, 11, 0.26), rgba(138, 43, 30, 0.3));
  border: 1px solid rgba(201, 153, 47, 0.5);
  color: var(--gold-hi); font-size: 21px;
  display: flex; align-items: center; justify-content: center;
  flex: none;
}
.head-text { flex: 1; min-width: 0; }
.head-title { font-size: 16px; font-weight: 700; color: var(--text-1); letter-spacing: 0.5px; }
.head-sub { font-size: 12.5px; color: var(--text-3); margin-top: 3px; letter-spacing: 1px; }
.panel-tag {
  flex: none;
  font-size: 12px; letter-spacing: 3px;
  color: var(--gold-2);
  border: 1px solid rgba(201, 153, 47, 0.4);
  border-radius: 4px; padding: 4px 12px;
}
.text-input :deep(.el-textarea__inner) {
  font-size: 13.5px;
  line-height: 1.75;
  font-family: var(--font-sans);
}
.input-foot {
  display: flex; align-items: center; justify-content: space-between;
  margin-top: 9px;
  font-size: 12.5px;
  color: var(--text-3);
  font-family: var(--font-num);
  letter-spacing: 0.5px;
}
.parse-readout b { color: var(--gold-2); font-size: 13px; }
.parse-readout .bad { color: var(--neg); font-style: normal; }
.limit-hint { color: var(--text-3); }
.actions { margin-top: 14px; display: flex; gap: 12px; align-items: center; flex-wrap: wrap; row-gap: 10px; }
/* 原生 file 控件只用来唤起选择框，不参与布局 */
.file-hidden { display: none; }
.run-btn { border-radius: 4px; padding: 0 28px; letter-spacing: 2px; font-weight: 600; }

/* ===== 说明面板 ===== */
.guide-panel { padding: 18px 20px; }
.guide-title {
  display: flex; align-items: center; gap: 7px;
  font-size: 13px; font-weight: 700; color: var(--gold-3);
  letter-spacing: 1px; margin-bottom: 10px;
}
.guide-list { margin: 0; padding-left: 17px; }
.guide-list li {
  font-size: 13.5px;
  color: var(--text-2);
  line-height: 1.95;
}
.guide-list b { color: var(--gold-2); }
.preview-head {
  display: flex; align-items: center; justify-content: space-between;
  margin: 15px 0 8px;
  padding-top: 12px;
  border-top: 1px dashed var(--border);
  font-size: 13px; color: var(--text-3);
  letter-spacing: 1px;
}
.pv-note { font-family: var(--font-num); font-size: 12px; }
.preview-list { display: flex; flex-direction: column; gap: 6px; }
.preview-row {
  display: flex; align-items: baseline; gap: 8px;
  font-size: 13px;
  padding: 6px 9px;
  border-radius: 3px;
  background: var(--panel-2);
  border-left: 2px solid rgba(201, 153, 47, 0.5);
}
.pv-group {
  flex: none;
  color: var(--gold-3);
  font-weight: 700;
  white-space: nowrap;
}
.pv-text {
  color: var(--text-2);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.preview-more { font-size: 12.5px; color: var(--text-3); padding-left: 4px; }
.preview-empty {
  font-size: 13.5px; color: var(--text-3);
  padding: 14px 0; text-align: center;
}

/* ===== 进度 ===== */
.progress-wrap {
  margin-top: 18px;
  padding: 14px 20px;
  border-radius: 4px;
  border: 1px solid var(--border);
  background: var(--panel);
  backdrop-filter: blur(8px);
}
.prog-head {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 9px;
}
.prog-label {
  font-size: 13px; letter-spacing: 3px; color: var(--gold-2);
  font-family: var(--font-num);
}
.prog-text { font-size: 13px; color: var(--text-3); font-family: var(--font-num); }

/* ===== 总览卡 ===== */
.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin-top: 20px;
}
.stat-card {
  position: relative;
  display: flex; align-items: center; gap: 14px;
  padding: 16px 18px;
  border-radius: 4px;
  border: 1px solid var(--border);
  background: var(--panel);
  backdrop-filter: blur(8px);
  overflow: hidden;
}
.stat-card::after {
  content: '';
  position: absolute; left: 0; top: 0; bottom: 0;
  width: 3px;
}
.stat-card.c-blue::after { background: var(--gold-2); }
.stat-card.c-green::after { background: var(--pos); }
.stat-card.c-red::after { background: var(--neg); }
.stat-card.c-amber::after { background: var(--neu); }
.stat-icon {
  width: 40px; height: 40px; border-radius: 3px; flex: none;
  display: flex; align-items: center; justify-content: center;
  font-size: 19px;
  background: rgba(201, 153, 47, 0.12);
  border: 1px solid rgba(201, 153, 47, 0.34);
  color: var(--gold-2);
}
.stat-card.c-green .stat-icon { background: rgba(63, 158, 120, 0.12); border-color: rgba(63, 158, 120, 0.36); color: var(--pos); }
.stat-card.c-red .stat-icon { background: rgba(201, 48, 43, 0.12); border-color: rgba(201, 48, 43, 0.36); color: var(--neg); }
.stat-card.c-amber .stat-icon { background: rgba(150, 105, 10, 0.12); border-color: rgba(150, 105, 10, 0.36); color: var(--neu); }
.stat-num { font-family: var(--font-num); font-size: 25px; font-weight: 700; color: var(--text-1); line-height: 1.15; }
.stat-num .unit { font-size: 13px; margin-left: 1px; }
.stat-lbl { font-size: 13px; color: var(--text-3); margin-top: 2px; }
.stat-code {
  position: absolute; right: 12px; top: 11px;
  font-size: 12px; letter-spacing: 2px;
  color: var(--text-3); opacity: 0.75;
}

.fail-note {
  display: flex; align-items: center; gap: 7px;
  margin-top: 12px; padding: 9px 14px;
  border-radius: 3px;
  font-size: 13.5px;
  color: var(--vermilion-dp);
  background: rgba(201, 48, 43, 0.07);
  border: 1px solid rgba(201, 48, 43, 0.28);
}

/* ===== 图表 ===== */
.chart-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr);
  gap: 16px;
  margin-top: 16px;
}
.chart-card { border-radius: 4px; }
.chart-title {
  display: flex; align-items: center; gap: 8px;
  font-size: 13px; font-weight: 700; color: var(--text-1);
  letter-spacing: 1px; margin-bottom: 6px;
}
.chart-title .dot {
  width: 7px; height: 7px; border-radius: 50%;
  background: var(--gold-2); box-shadow: 0 0 8px var(--glow);
}
.chart { height: 300px; }

/* ===== 预警 + 词云 ===== */
.bottom-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 16px;
  margin-top: 16px;
}
.warn-panel, .word-panel, .detail-panel { padding: 18px 20px; }
.side-head {
  display: flex; align-items: center; justify-content: space-between;
  gap: 12px; margin-bottom: 14px;
  padding-bottom: 11px;
  border-bottom: 1px dashed var(--border);
}
.side-title {
  display: flex; align-items: center; gap: 7px;
  font-size: 13.5px; font-weight: 700; color: var(--text-1);
  letter-spacing: 1px;
}
.side-note { font-size: 12.5px; color: var(--text-3); }
.side-btns { display: flex; gap: 8px; }
.thresh-ctl {
  display: flex; align-items: center; gap: 5px;
  font-size: 12.5px; color: var(--text-3);
}
.thresh-num { width: 82px; }
.thresh-ctl em { font-style: normal; }

.warn-list { display: flex; flex-direction: column; gap: 12px; max-height: 320px; overflow-y: auto; }
.warn-item {
  padding: 11px 13px;
  border-radius: 3px;
  border: 1px solid rgba(201, 48, 43, 0.26);
  background: rgba(201, 48, 43, 0.05);
}
.wi-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.wi-name { font-size: 13.5px; font-weight: 700; color: var(--text-1); }
.wi-rate { font-family: var(--font-num); font-size: 13px; color: var(--neg); white-space: nowrap; }
.wi-bar {
  height: 5px; border-radius: 3px; margin: 7px 0 6px;
  background: rgba(122, 96, 44, 0.12);
  overflow: hidden;
}
.wi-fill {
  height: 100%; border-radius: 3px;
  background: linear-gradient(90deg, var(--zitan), var(--neg));
}
.wi-meta { font-size: 12.5px; color: var(--text-3); font-family: var(--font-num); }
.wi-worst {
  display: flex; align-items: baseline; gap: 7px;
  margin-top: 7px;
  padding-top: 7px;
  border-top: 1px dashed rgba(201, 48, 43, 0.2);
  font-size: 13px;
}
.wiw-tag { flex: none; color: var(--neg); font-size: 12px; }
.wiw-text {
  color: var(--text-2);
  line-height: 1.6;
}
.side-empty {
  font-size: 13.5px; color: var(--text-3);
  padding: 20px 0; text-align: center;
}

.word-cloud { display: flex; flex-wrap: wrap; gap: 9px 13px; align-items: baseline; }
.word-chip {
  display: inline-flex; align-items: baseline; gap: 3px;
  padding: 3px 9px;
  border-radius: 3px;
  border: 1px solid var(--border);
  background: var(--panel-2);
  line-height: 1.35;
  transition: all 0.18s ease;
}
.word-chip:hover { border-color: var(--border-strong); transform: translateY(-1px); }
.word-chip em {
  font-style: normal;
  font-family: var(--font-num);
  font-size: 12px;
  opacity: 0.7;
}

/* ===== 明细表 ===== */
.detail-panel { margin-top: 16px; }
.detail-table { width: 100%; }
.mini-bar {
  display: flex; height: 11px; border-radius: 3px;
  overflow: hidden;
  background: rgba(122, 96, 44, 0.1);
}
.mb-seg { display: block; height: 100%; }
.mb-pos { background: var(--pos); }
.mb-neu { background: var(--neu); }
.mb-neg { background: var(--neg); }
.rate-cell { font-family: var(--font-num); font-weight: 700; color: var(--text-2); }
.rate-cell.hot { color: var(--neg); }

.expand-box { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 18px; padding: 6px 10px 10px; }
.exp-block { min-width: 0; }
.exp-label {
  font-size: 13px; font-weight: 700; letter-spacing: 1px;
  margin-bottom: 7px;
}
.exp-label.exp-neg { color: var(--neg); }
.exp-label.exp-pos { color: var(--pos); }
.exp-list { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 7px; }
.exp-list li {
  display: flex; align-items: baseline; gap: 8px;
  font-size: 13.5px; line-height: 1.65;
  padding: 7px 9px;
  border-radius: 3px;
  background: var(--panel-2);
}
.exp-score {
  flex: none;
  font-family: var(--font-num);
  font-weight: 700;
  color: var(--gold-3);
}
.exp-text { flex: 1; color: var(--text-2); min-width: 0; }
.exp-kw { display: flex; gap: 5px; flex-wrap: wrap; }
.exp-kw-item {
  font-size: 12px;
  color: var(--neg);
  border: 1px solid rgba(201, 48, 43, 0.3);
  border-radius: 3px;
  padding: 1px 6px;
  white-space: nowrap;
}

/* ===== 响应式 ===== */
@media (max-width: 1080px) {
  .chart-grid { grid-template-columns: minmax(0, 1fr); }
  .bottom-grid { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 1000px) {
  .input-grid { grid-template-columns: minmax(0, 1fr); }
  .stat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 820px) {
  .scene-row { grid-template-columns: minmax(0, 1fr); }
  .sc-sub { white-space: normal; }
  .expand-box { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 560px) {
  .stat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .actions { flex-wrap: wrap; }
}

/* ===== 手机端（≤640） ===== */
@media (max-width: 640px) {
  /* 场景卡：三张竖排各占 70px 太铺张，压成紧凑单行条目 */
  .scene-row { gap: 8px; margin-bottom: 12px; }
  .scene-card { padding: 10px 12px; gap: 10px; }
  /* 场景序号「商/舆/产」原本是浅金压浅金（--gold-hi 落在 0.24 透明度的金底上），
     手机上 12px 字号几乎读不出来 → 换成一枚实心小印章 */
  .sc-no {
    width: 28px; height: 28px; font-size: 13px;
    color: #fffdf6;
    background: linear-gradient(160deg, #b8860b, #8a2b1e);
    border-color: rgba(201, 153, 47, 0.55);
  }
  .sc-name { font-size: 13.5px; }
  .sc-sub { font-size: 12px; }

  /* 面板头：「每行一条 —— 格式「商品|文本」」带 1px 字距会折成「…|文 / 本」，
     收掉字距并让「批量」小签退场换回一行 */
  .panel-head { gap: 10px; margin-bottom: 12px; }
  .head-icon { width: 38px; height: 38px; font-size: 18px; }
  .head-title { font-size: 15px; }
  .head-sub { font-size: 12px; letter-spacing: 0; line-height: 1.45; }
  .panel-tag { display: none; }

  /* 操作区：主按钮独占一行，其余两列均分（五个大按钮横排会在 390 屏上溢出） */
  .actions { gap: 8px; row-gap: 8px; margin-top: 12px; }
  .actions .el-button { margin-left: 0; flex: 1 1 calc(50% - 4px); min-width: 0; padding: 0 8px; height: 40px; }
  .actions .run-btn { flex: 1 1 100%; padding: 0 12px; letter-spacing: 1px; }

  /* 总览卡：竖向紧凑版，2×2 */
  .stat-grid { gap: 9px; margin-top: 14px; }
  .stat-card { flex-direction: column; align-items: flex-start; gap: 6px; padding: 11px 12px; }
  .stat-icon { width: 32px; height: 32px; font-size: 16px; }
  .stat-num { font-size: 21px; }
  .stat-lbl { font-size: 12px; margin-top: 0; }
  .stat-code { right: 10px; top: 9px; font-size: 12px; letter-spacing: 1px; }

  /* 图表矮一档，300px 在手机上会把下面板块全推到屏幕外 */
  .chart { height: 230px; }
  .warn-panel, .word-panel, .detail-panel { padding: 14px 13px; }
  .side-head { flex-wrap: wrap; gap: 8px; }
  .side-btns { width: 100%; }
  .side-btns .el-button { flex: 1 1 0; margin-left: 0; }
  .warn-list { max-height: none; }

  /* 分组明细卡片 */
  .grp-cards { display: flex; flex-direction: column; gap: 9px; }
  .grp-card {
    border: 1px solid var(--border);
    border-radius: 4px;
    background: var(--panel-2);
    padding: 11px 12px;
  }
  .gc-head { display: flex; align-items: baseline; gap: 8px; }
  .gc-name {
    font-family: var(--font-serif);
    font-size: 14px; font-weight: 700; color: var(--text-1);
    letter-spacing: 0.5px; min-width: 0;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .gc-total { flex: none; font-size: 12px; color: var(--text-3); font-family: var(--font-num); }
  .gc-rate {
    flex: none; margin-left: auto;
    font-family: var(--font-num); font-size: 13.5px; font-weight: 700;
    color: var(--text-2);
  }
  .gc-rate.hot { color: var(--neg); }
  .grp-card .mini-bar { margin: 9px 0 6px; height: 8px; }
  .gc-legend {
    display: flex; align-items: center; gap: 10px;
    font-size: 12px; font-family: var(--font-num);
    color: var(--text-3);
  }
  .gc-legend .lg-pos { color: var(--pos); }
  .gc-legend .lg-neu { color: var(--neu); }
  .gc-legend .lg-neg { color: var(--neg); }
  .gc-avg { margin-left: auto; color: var(--text-2); }
  .gc-more {
    display: flex; align-items: center; justify-content: center; gap: 6px;
    width: 100%; margin-top: 9px; padding: 8px 0;
    border: 1px dashed rgba(184, 134, 11, 0.34);
    border-radius: 3px;
    background: var(--panel-2);
    font-family: var(--font-sans); font-size: 12.5px; color: var(--gold-3);
    letter-spacing: 0.5px; cursor: pointer;
  }
  .gc-caret {
    width: 0; height: 0;
    border-left: 4px solid transparent;
    border-right: 4px solid transparent;
    border-top: 5px solid currentColor;
    transition: transform 0.2s;
  }
  .gc-more.open .gc-caret { transform: rotate(180deg); }
  .gc-expand { margin-top: 9px; padding: 0; gap: 12px; }
  .gc-expand .exp-list { max-height: none; }
}

/* ---------- 历史批次抽屉 ----------
   内容 append-to-body，但元素仍带当前组件的 data-v 属性，
   所以 scoped 选择器直接写类名就能命中，不需要 :deep 或全局样式 */
.jobs-tip { padding: 24px 4px; font-size: 13px; color: var(--text-3); line-height: 1.8; }
.jobs-list { display: flex; flex-direction: column; gap: 10px; }
.job-item {
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--panel-2);
  padding: 12px 14px;
}
.job-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.job-title { font-size: 13.5px; color: var(--text-1); font-family: var(--font-serif); }
.job-time { font-size: 12.5px; color: var(--text-3); font-family: var(--font-num); flex: 0 0 auto; }
.job-body { display: flex; align-items: center; gap: 10px; margin-top: 8px; font-size: 13px; color: var(--text-3); }
.job-scene { color: var(--gold-2); }
.job-num { font-family: var(--font-num); }
.job-neg { color: var(--neg); }
.job-gap { flex: 1 1 auto; }
</style>
