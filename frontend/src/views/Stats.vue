<template>
  <div class="stats-page">
    <!-- 页面标题 -->
    <div class="cyber-page-head">
      <div>
        <div class="cyber-page-title">察 势 堂</div>
        <div class="cyber-page-sub">观 势 察 微 —— {{ curCat.sub }} · 情感分布与趋势</div>
      </div>
    </div>

    <!-- 分类切换 + 时间窗口放同一行：两排都带「全部」，分开摆分不清在切什么 -->
    <div class="ctrl-row">
      <div class="cat-tabs">
        <button v-for="c in CATEGORY_FILTERS" :key="c.id" type="button"
                class="cat-tab" :class="{ active: cat === c.id }"
                :style="{ '--cat-accent': c.accent }"
                :aria-pressed="cat === c.id"
                :title="c.desc"
                @click="switchCat(c.id)">
          <span class="ct-glyph">{{ c.glyph }}</span>
          <span class="ct-name">{{ c.name }}</span>
          <span v-if="countOf(c.id) !== null" class="ct-num">{{ countOf(c.id) }}</span>
        </button>
      </div>
      <span class="ctrl-gap"></span>
      <div class="win-bar">
        <span class="win-label">时 间</span>
        <button v-for="w in WINDOWS" :key="w.value" type="button" class="win-chip"
                :class="{ active: win === w.value }"
                :aria-pressed="win === w.value"
                @click="switchWin(w.value)">{{ w.label }}</button>
      </div>
      <!-- 报告导出：docx 走动态 import，按钮本身不增加入口包体积 -->
      <el-button class="exp-btn" size="small" plain :loading="exporting" @click="exportReport">
        <el-icon v-if="!exporting" class="exp-icon"><Download /></el-icon>导出报告
      </el-button>
    </div>

    <!-- 数据总览卡片 -->
    <div class="stat-grid">
      <div class="stat-card c-blue">
        <div class="stat-icon"><el-icon><DataAnalysis /></el-icon></div>
        <div>
          <div class="stat-num">{{ overview.total }}</div>
          <div class="stat-lbl">{{ totalLabel }}</div>
        </div>
        <span class="stat-code">累 计</span>
      </div>
      <div class="stat-card c-green">
        <div class="stat-icon"><el-icon><TrendCharts /></el-icon></div>
        <div>
          <div class="stat-num">{{ overview.positiveRate }}<span class="unit">%</span></div>
          <div class="stat-lbl">正向占比</div>
        </div>
        <span class="stat-code">吉</span>
      </div>
      <div class="stat-card c-amber">
        <div class="stat-icon"><el-icon><Calendar /></el-icon></div>
        <div>
          <div class="stat-num">{{ totalDays }}</div>
          <div class="stat-lbl">{{ rangeLabel }}有数据{{ bucketUnit }}数</div>
        </div>
        <span class="stat-code">{{ bucketUnit }}</span>
      </div>
      <div class="stat-card c-violet">
        <div class="stat-icon"><el-icon><Files /></el-icon></div>
        <div>
          <div class="stat-num">{{ totalNegative }}</div>
          <div class="stat-lbl">负向数量</div>
        </div>
        <span class="stat-code">忧</span>
      </div>
    </div>

    <!-- 人工复核：看模型判的靠不靠谱。人工结论不参与上面的分布计算，只算一致性 -->
    <div class="rv-bar">
      <div class="rv-item">
        <span class="rv-num">{{ overview.reviewedCount || 0 }}</span>
        <span class="rv-lbl">已复核条数</span>
      </div>
      <span class="rv-sep"></span>
      <div class="rv-item">
        <span class="rv-num">{{ reviewRate }}<i>%</i></span>
        <span class="rv-lbl">复核覆盖率</span>
      </div>
      <span class="rv-sep"></span>
      <div class="rv-item">
        <span class="rv-num warn">{{ overview.correctedCount || 0 }}</span>
        <span class="rv-lbl">人工改判</span>
      </div>
      <span class="rv-sep"></span>
      <div class="rv-item">
        <span class="rv-num">{{ agreeRate === null ? '—' : agreeRate }}<i v-if="agreeRate !== null">%</i></span>
        <span class="rv-lbl">模型与人工一致率</span>
      </div>
      <span class="rv-note">在存照楼点任意一条记录就能复核</span>
    </div>

    <!-- 图表区 -->
    <div class="chart-grid">
      <el-card class="chart-card">
        <div class="chart-title"><span class="dot"></span>情感分布占比</div>
        <div ref="pieRef" class="chart"></div>
      </el-card>
      <el-card class="chart-card">
        <div class="chart-title">
          <span class="dot"></span>{{ rangeLabel }}情感趋势
          <!-- 窗口一长（>62 天）后端会按周归并，不标出来会让人以为某几天数据丢了 -->
          <span v-if="isWeekly" class="chart-note">按周汇总 · 刻度为周一</span>
        </div>
        <div ref="lineRef" class="chart"></div>
      </el-card>
      <el-card class="chart-card wide">
        <div class="chart-title">
          <span class="dot"></span>分类构成
          <span class="chart-note">不随上方分类切换，但跟随时间窗口</span>
        </div>
        <div ref="barRef" class="chart chart-sm"></div>
      </el-card>
    </div>
  </div>
</template>
<script setup>
import { ref, computed, onMounted, onBeforeUnmount, nextTick, watch } from 'vue'
import { DataAnalysis, TrendCharts, Calendar, Files, Download } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import * as echarts from 'echarts'
import request from '../utils/request'
import { CATEGORY_FILTERS, CATEGORY_LIST, categoryMeta, categoryName } from '../utils/categories'
import { isDark, themeId } from '../utils/theme'
const overview = ref({ total: 0, positiveRate: 0, distribution: {}, trend: [], byCategory: {} })
const pieRef = ref(null)
const lineRef = ref(null)
const barRef = ref(null)
let pieChart = null
let lineChart = null
let barChart = null
const totalDays = computed(() => new Set((overview.value.trend || []).map(r => r.d)).size)
const totalNegative = computed(() => Number((overview.value.distribution || {})['-1'] || 0))
/**
 * 图表色从 :root 现读，别写死 hex —— canvas 用不了 CSS 变量，
 * 这样换肤时图表跟着变（与聚议堂同一做法）。
 */
function tk(name, fallback) {
  // ⚠️ 必须从「最近的壳」读，不能从 documentElement 读：
  // 内页深色令牌覆盖在 .shell 上（:root 仍是浅底那一套），
  // 从 :root 取会让画布上的标题/坐标轴用深墨色，在深底上直接看不见。
  const root = document.querySelector('.shell') || document.documentElement
  const v = getComputedStyle(root).getPropertyValue(name).trim()
  return v || fallback
}
/** 分类令牌色 -> canvas 能用的实际色值（categories.js 存的是 var(--jade) 这种引用） */
function catColor(id) {
  const accent = categoryMeta(id).accent || ''
  const m = /var\(\s*(--[\w-]+)\s*\)/.exec(accent)
  return m ? tk(m[1], '#c09a2c') : (accent || '#c09a2c')
}
/* ---------- 分类切换 ---------- */
const cat = ref('all')
const curCat = computed(() => categoryMeta(cat.value))
const totalLabel = computed(() => cat.value === 'all' ? '分析总量' : `${curCat.value.name}条数`)
const byCategory = computed(() => overview.value.byCategory || {})
function countOf(id) {
  const m = byCategory.value
  if (!m || Object.keys(m).length === 0) return null
  if (id === 'all') return Number(m.personal || 0) + Number(m.product || 0)
  return Number(m[id] || 0)
}
/* ---------- 时间窗口 ---------- */
// 0 = 全部历史。后端上限 365 天，这里只给常用档位。
const WINDOWS = [
  { value: 0, label: '全部' },
  { value: 7, label: '近 7 天' },
  { value: 30, label: '近 30 天' },
  { value: 90, label: '近 90 天' }
]
const win = ref(0)
// 趋势图与「有数据天数」卡片的范围取自后端 trendDays：
// 选「全部」时后端会按真实数据跨度（上限 365 天）聚合，标签必须跟着变，不能写死 7 日
const trendDays = computed(() => Number(overview.value.trendDays || 0) || (win.value > 0 ? win.value : 7))
const rangeLabel = computed(() => `近 ${trendDays.value} 日`)
// 窗口超过 62 天时后端按周归并（trendDays 与 trendLabels 都跟着变），
// 卡片上的「有数据天数」这时其实是有数据的周数，说法不能还写「天」
const isWeekly = computed(() => overview.value.trendGranularity === 'week')
const bucketUnit = computed(() => (isWeekly.value ? '周' : '日'))
function switchWin(v) {
  if (v === win.value) return
  win.value = v
  load()
}
/* ---------- 人工复核指标 ---------- */
// 复核覆盖率 = 已复核 / 当前窗口内总量；一致率 = (已复核 - 改判) / 已复核
const reviewRate = computed(() => {
  const t = Number(overview.value.total || 0)
  if (!t) return '0.0'
  return ((Number(overview.value.reviewedCount || 0) / t) * 100).toFixed(1)
})
const agreeRate = computed(() => {
  const r = Number(overview.value.reviewedCount || 0)
  if (!r) return null
  const c = Number(overview.value.correctedCount || 0)
  return (((r - c) / r) * 100).toFixed(1)
})
async function load() {
  const res = await request.get('/stats/overview', {
    params: {
      category: cat.value === 'all' ? undefined : cat.value,
      days: win.value === 0 ? undefined : win.value
    }
  })
  if (res.code === 200) {
    overview.value = res.data
    await nextTick()
    renderPie()
    renderLine()
    renderBar()
  }
}
function switchCat(id) {
  if (id === cat.value) return
  cat.value = id
  load()
}
/* ---------- 导出 Word 报告 ---------- */
const exporting = ref(false)
/**
 * ⚠️ reportDocx 必须动态 import：docx 库解包 3.3MB，静态引入会顶进入口包。
 * 图表用当前实例截 PNG，所以导出的是「此刻页面上看到的样子」。
 */
async function exportReport() {
  if (exporting.value) return
  if (!Number(overview.value.total || 0)) {
    ElMessage.warning('当前范围没有可统计的记录')
    return
  }
  exporting.value = true
  try {
    const { captureChart, buildReportDocx, saveBlob, buildFileName } = await import('../utils/reportDocx')
    const catLabel = cat.value === 'all' ? '全部' : curCat.value.name
    const windowLabel = win.value === 0 ? '全部' : `近 ${win.value} 天`
    const blob = await buildReportDocx({
      overview: overview.value,
      catLabel,
      windowLabel,
      images: {
        pie: captureChart(pieChart),
        line: captureChart(lineChart),
        bar: captureChart(barChart)
      }
    })
    saveBlob(blob, buildFileName(catLabel, windowLabel))
    ElMessage.success('报告已生成，请在下载目录查看')
  } catch (e) {
    console.error('[report] 生成失败', e)
    ElMessage.error('报告生成失败：' + (e && e.message ? e.message : '未知错误'))
  } finally {
    exporting.value = false
  }
}
/* ---------- 图表 ---------- */
function emptyChart(chart) {
  chart.clear()
  chart.setOption({
    title: {
      text: '暂无数据', left: 'center', top: 'center',
      textStyle: { color: tk('--text-3', '#a08a63'), fontSize: 13, fontWeight: 'normal' }
    }
  })
}
/**
 * 图表浮层（tooltip）的底色。echarts 自己拼这段 DOM，不吃 CSS 变量，
 * 所以只能在这里按主题给值 —— 写死米白的话，墨夜下就是「白底白字」，
 * 鼠标扫过一片空白，看图等于没有读数。
 */
function tipSkin () {
  return isDark(themeId.value)
    ? { backgroundColor: 'rgba(22, 23, 24, 0.96)', borderColor: 'rgba(230, 200, 96, 0.34)' }
    : { backgroundColor: 'rgba(255, 253, 246, 0.96)', borderColor: 'rgba(201, 153, 47, 0.4)' }
}
function renderPie() {
  if (!pieRef.value) return
  pieChart = pieChart || echarts.init(pieRef.value)
  const d = overview.value.distribution || {}
  const sum = Number(d['1'] || 0) + Number(d['0'] || 0) + Number(d['-1'] || 0)
  if (!sum) return emptyChart(pieChart)
  const POS = tk('--pos', '#3f9e78')
  const NEU = tk('--neu', '#96690a')
  const NEG = tk('--neg', '#c9302b')
  pieChart.setOption({
    title: { show: false },
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c} ({d}%)',
      ...tipSkin(),
      textStyle: { color: tk('--text-1', '#43301a') }
    },
    legend: { bottom: 0, icon: 'circle', textStyle: { color: tk('--text-2', '#7d6540') } },
    series: [{
      type: 'pie',
      radius: ['45%', '68%'],
      center: ['50%', '46%'],
      avoidLabelOverlap: true,
      itemStyle: { borderRadius: 8, borderColor: tk('--ink-0', '#fffdf6'), borderWidth: 3 },
      label: { show: true, formatter: '{b}\n{d}%', fontSize: 12, color: tk('--text-1', '#5c4224') },
      labelLine: { lineStyle: { color: 'rgba(201, 153, 47,0.4)' } },
      data: [
        { name: '正向', value: Number(d['1'] || 0), itemStyle: { color: POS } },
        { name: '中性', value: Number(d['0'] || 0), itemStyle: { color: NEU } },
        { name: '负向', value: Number(d['-1'] || 0), itemStyle: { color: NEG } }
      ]
    }]
  })
}
/**
 * 兜底用的每日刻度，格式与后端 DATE_FORMAT 输出一致：yyyy-MM-dd。
 * 正常情况下用后端返回的 trendLabels（后端知道真实起点，也处理了周粒度）。
 */
function axisDays() {
  const n = trendDays.value
  const out = []
  const now = new Date()
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    const dd = String(d.getDate()).padStart(2, '0')
    out.push(`${d.getFullYear()}-${mm}-${dd}`)
  }
  return out
}
/**
 * 横轴刻度优先用后端给的 trendLabels：周粒度时那些是「所在周的周一」，
 * 前端自己按天推会与后端 WEEKDAY() 的归并口径错开几天。
 * 老版本接口没有这个字段，退回自己按 trendDays 推每日。
 */
function axisLabels() {
  const fromServer = overview.value.trendLabels
  if (Array.isArray(fromServer) && fromServer.length) return fromServer.slice()
  return axisDays()
}
function renderLine() {
  if (!lineRef.value) return
  lineChart = lineChart || echarts.init(lineRef.value)
  const trend = overview.value.trend || []
  if (!trend.length) return emptyChart(lineChart)
  /*
   * 横轴必须是「窗口内的每个刻度」而不是「有数据的那几天」：
   * 直接取 trend 里的日期，没记录的日子会整天缺席，只有 1 天有数据时
   * 折线退化成孤立的散点，看不出时间跨度。
   */
  const days = axisLabels()
  const colors = { '1': tk('--pos', '#3f9e78'), '0': tk('--neu', '#96690a'), '-1': tk('--neg', '#c9302b') }
  const typeMap = { '1': '正向', '0': '中性', '-1': '负向' }
  const series = ['1', '0', '-1'].map(t => ({
    name: typeMap[t],
    type: 'line',
    smooth: true,
    symbolSize: 7,
    lineStyle: { width: 3, color: colors[t], shadowColor: colors[t], shadowBlur: 8 },
    itemStyle: { color: colors[t] },
    areaStyle: {
      color: {
        type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
        colorStops: [
          { offset: 0, color: colors[t] + '55' },
          { offset: 1, color: colors[t] + '08' }
        ]
      }
    },
    data: days.map(d => {
      const row = trend.find(r => String(r.d) === d && String(r.type) === t)
      return row ? Number(row.cnt) : 0
    })
  }))
  lineChart.setOption({
    title: { show: false },
    tooltip: {
      trigger: 'axis',
      ...tipSkin(),
      textStyle: { color: tk('--text-1', '#43301a') }
    },
    legend: { bottom: 0, icon: 'circle', textStyle: { color: tk('--text-2', '#7d6540') } },
    grid: { left: 44, right: 20, top: 30, bottom: 44 },
    xAxis: {
      type: 'category', data: days,
      axisLine: { lineStyle: { color: 'rgba(201, 153, 47,0.25)' } },
      axisLabel: { color: tk('--text-2', '#7d6540'), formatter: v => String(v).slice(5) }
    },
    yAxis: {
      type: 'value', minInterval: 1,
      splitLine: { lineStyle: { color: 'rgba(201, 153, 47,0.1)' } },
      axisLabel: { color: tk('--text-2', '#7d6540') }
    },
    series
  })
}
/**
 * 分类构成：两个分类的记录量对比。
 * 后端 byCategory 恒为「全部记录」的构成（设计如此），所以切到单分类时这张图不变，
 * 正好用来对照「我筛的这一类占总量的多少」。
 */
function renderBar() {
  if (!barRef.value) return
  barChart = barChart || echarts.init(barRef.value)
  const m = overview.value.byCategory || {}
  /* 顺序按分类注册表来（个人情感在前），不依赖后端返回的 key 顺序 */
  const order = CATEGORY_LIST.map(c => c.id)
  const ids = order.filter(id => m[id] !== undefined)
    .concat(Object.keys(m).filter(id => !order.includes(id)))
  if (!ids.length) return emptyChart(barChart)
  const totals = ids.reduce((s, k) => s + Number(m[k] || 0), 0) || 1
  barChart.setOption({
    title: { show: false },
    grid: { left: 92, right: 90, top: 22, bottom: 24 },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      ...tipSkin(),
      textStyle: { color: tk('--text-1', '#43301a') },
      formatter: p => {
        const it = p[0]
        return `${it.name}<br/>记录 ${it.value} 条 · 占比 ${(it.value / totals * 100).toFixed(1)}%`
      }
    },
    xAxis: { type: 'value', minInterval: 1, show: false },
    yAxis: {
      type: 'category',
      inverse: true, // 让「个人情感」按分类注册表顺序排在上面，而不是被 echarts 默认翻到底部
      data: ids.map(id => categoryName(id)),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: tk('--text-1', '#5c4224'), fontSize: 12.5 }
    },
    series: [{
      type: 'bar',
      barWidth: 16,
      data: ids.map(id => ({
        value: Number(m[id] || 0),
        itemStyle: {
          // 颜色按分类令牌取，不能按数组下标 —— 后端 key 顺序一变，全站配色就错位
          color: catColor(id),
          borderRadius: [0, 8, 8, 0]
        }
      })),
      label: {
        show: true, position: 'right',
        color: tk('--text-2', '#7d6540'),
        formatter: p => `${p.value} 条 · ${(p.value / totals * 100).toFixed(0)}%`
      }
    }]
  })
}
function onResize() {
  if (pieChart) pieChart.resize()
  if (lineChart) lineChart.resize()
  if (barChart) barChart.resize()
}
/* ⚠️ 换肤后必须重绘。echarts 只在 setOption 那一刻读色值，
   主题切过去之后 canvas 里仍是旧主题的深墨字 —— 墨夜下就成了一张黑图。
   等一帧：新令牌要先落到 DOM 上，否则 tk() 读到的还是旧值。 */
watch(themeId, async () => {
  await nextTick()
  renderPie(); renderLine(); renderBar()
})
onMounted(() => {
  load()
  window.addEventListener('resize', onResize)
})
onBeforeUnmount(() => window.removeEventListener('resize', onResize))
</script>
<style scoped>
.stats-page { max-width: 1340px; margin: 0 auto; }

/* ===== 分类切换 ===== */
.ctrl-row {
  display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
  margin-bottom: 16px;
}
.ctrl-gap { flex: 1 1 auto; }
.cat-tabs { display: flex; gap: 10px; flex-wrap: wrap; }
.cat-tab {
  --cat-accent: var(--gold-1);
  display: flex; align-items: center; gap: 8px;
  padding: 8px 16px;
  font-family: inherit;
  font-size: 13.5px;
  color: var(--text-2);
  background: var(--panel-2);
  border: 1px solid var(--border);
  border-radius: 4px;
  cursor: pointer;
  transition: color 0.18s ease, border-color 0.18s ease, background 0.18s ease, box-shadow 0.18s ease;
}
.cat-tab:hover { border-color: var(--border-strong); box-shadow: 0 0 12px var(--glow); }
.cat-tab:focus-visible { outline: 2px solid var(--cat-accent); outline-offset: 1px; }
.cat-tab.active {
  color: var(--text-1);
  border-color: var(--cat-accent);
  background: linear-gradient(160deg, color-mix(in srgb, var(--cat-accent) 14%, transparent), var(--panel-2));
  box-shadow: 0 0 14px color-mix(in srgb, var(--cat-accent) 28%, transparent);
}
.ct-glyph { font-family: var(--font-serif); font-size: 14px; color: var(--text-3); transition: color 0.18s ease; }
.cat-tab.active .ct-glyph { color: var(--cat-accent); }
.ct-name { letter-spacing: 1px; }
.ct-num {
  font-family: var(--font-num);
  font-size: 12px;
  min-width: 20px;
  text-align: center;
  padding: 1px 6px;
  border-radius: 8px;
  color: var(--text-3);
  background: rgba(184, 134, 11, 0.1);
}
.cat-tab.active .ct-num { color: var(--cat-accent); background: color-mix(in srgb, var(--cat-accent) 14%, transparent); }

/* 时间窗口 */
.win-bar {
  display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
}
.win-label {
  font-size: 12px; letter-spacing: 2px;
  color: rgba(201, 153, 47, 0.6);
  font-family: var(--font-num);
  margin-right: 4px;
}
.win-chip {
  padding: 5px 14px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--panel-2);
  color: var(--text-2);
  font-family: inherit;
  font-size: 13.5px;
  letter-spacing: 1px;
  cursor: pointer;
  transition: color .18s, border-color .18s, background .18s;
}
.win-chip:hover { color: var(--gold-1); border-color: color-mix(in srgb, var(--gold-1) 45%, transparent); }
.win-chip.active {
  color: var(--gold-2);
  border-color: color-mix(in srgb, var(--gold-1) 58%, transparent);
  background: color-mix(in srgb, var(--gold-1) 12%, var(--panel-2));
  font-weight: 600;
}
/* 导出报告：与时间窗口同排，靠右；配色跟 win-chip 一套 */
.exp-btn {
  flex: 0 0 auto;
  letter-spacing: 1px;
  --el-button-bg-color: var(--panel-2);
  --el-button-border-color: var(--border);
  --el-button-text-color: var(--text-2);
  --el-button-hover-bg-color: color-mix(in srgb, var(--gold-1) 12%, var(--panel-2));
  --el-button-hover-border-color: color-mix(in srgb, var(--gold-1) 58%, transparent);
  --el-button-hover-text-color: var(--gold-2);
}
.exp-btn .exp-icon { margin-right: 4px; }

/* 人工复核条 */
.rv-bar {
  display: flex; align-items: center; gap: 20px; flex-wrap: wrap;
  margin: 12px 0 16px;
  padding: 12px 20px;
  /* 全站只有这一条是虚线描边的「盒子」—— 别处（检索条、批量工具条）都是细实线 + 纸底。
     虚线框读起来像「待填的草稿框」，和上下两张图表卡不是一套材质，所以改成同款。 */
  border: 1px solid rgba(184, 134, 11, 0.18);
  border-radius: 4px;
  /* --panel-2 是 0.9，叠在樱枝上会透出花瓣印子，四个小字正好压在上面。
     换成 0.95 的 --panel，再把内高光补上，和检索条一个质感。 */
  background: color-mix(in srgb, var(--gold-1) 5%, var(--panel));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.8);
}
.rv-item { display: flex; align-items: baseline; gap: 7px; }
.rv-num {
  font-family: var(--font-num);
  font-size: 19px;
  color: var(--gold-2);
}
.rv-num.warn { color: var(--neg); }
.rv-num i { font-style: normal; font-size: 12.5px; margin-left: 1px; }
.rv-lbl { font-size: 12.5px; color: var(--text-2); letter-spacing: 1px; font-family: var(--font-serif); }
.rv-sep { width: 1px; height: 18px; background: var(--border); }
.rv-note {
  margin-left: auto;
  font-size: 12.5px; color: var(--text-3);
  font-family: var(--font-serif);
}

/* 数据卡片 */
.stat-grid {
  display: grid;
  /* ⚠️ 原来写的是 minmax(220px, minmax(0,1fr)) —— minmax 不能嵌套，
     整条声明被判非法后回落到「单列」，四张指标卡一直是竖着堆的，
     白白吃掉一整屏。改成标准的 minmax(220px,1fr)，1440 下四张并排。 */
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
  margin-bottom: 4px;
}
.stat-card {
  position: relative;
  display: flex; align-items: center; gap: 16px;
  border-radius: 4px;
  padding: 20px 22px;
  /* 0.92/0.9 太薄：布景是高对比实拍，四张卡并排时花瓣会从卡里透出来，
     整排看着发灰、也不跟下面的 --panel(0.95) 一个材质。提到 0.96/0.95 才读成「纸」。 */
  background: linear-gradient(180deg, rgba(255, 253, 246, 0.96), rgba(250, 243, 227, 0.95));
  border: 1px solid rgba(184, 134, 11, 0.28);
  overflow: hidden;
  /* ⚠️ 原先是 `0 10px 26px rgba(0,0,0,0.4)` —— 深色主题时代给深色卡用的重投影。
     浅纸卡再压 40% 黑，卡底下会糊出一圈灰晕，四张并排时整排发脏。
     但也别一味求「干净」把投影删光：纸卡贴在实拍布景上要靠一点点投影才有厚度，
     所以换成墨褐、范围收窄（-8px），既是暖的又托得住。 */
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.8),
    inset 0 0 40px rgba(138, 98, 8, 0.07),
    0 10px 26px -8px rgba(120, 92, 40, 0.3);
}
.stat-card::before {
  content: '';
  position: absolute; top: 0; left: 0; right: 0;
  height: 2px;
  background: linear-gradient(90deg, transparent, currentColor, transparent);
  opacity: 0.8;
}
.stat-card::after {
  content: '';
  position: absolute; right: 7px; bottom: 7px;
  width: 16px; height: 16px;
  border-right: 1px solid currentColor;
  border-bottom: 1px solid currentColor;
  opacity: 0.4;
  pointer-events: none;
}
.stat-code {
  position: absolute; top: 12px; right: 14px;
  font-size: 12px; letter-spacing: 2px;
  opacity: 0.62;
  color: currentColor;
}
.stat-icon {
  width: 50px; height: 50px; border-radius: 3px;
  background: rgba(184, 134, 11, 0.1);
  border: 1px solid rgba(184, 134, 11, 0.32);
  color: currentColor;
  display: flex; align-items: center; justify-content: center;
  font-size: 26px;
  box-shadow: inset 0 0 16px rgba(184, 134, 11, 0.12);
}
.stat-num {
  font-size: 27px; font-weight: 800; line-height: 1.2;
  color: currentColor;
  text-shadow: 0 0 16px currentColor;
}
.stat-lbl { font-size: 13px; color: var(--text-2); margin-top: 3px; letter-spacing: 1px; }
.unit { font-size: 15px; font-weight: 500; }
/* 四色点缀：金 / 青玉 / 铜 / 朱 */
.c-blue { color: #c09a2c; }
.c-green { color: #6fc79b; }
.c-amber { color: #cf9b4a; }
.c-violet { color: #c0503f; }

/* 图表 */
/* ⚠️ 固定两列，不要用 auto-fit：容器撑到 1340 后 auto-fit 会排成三列，
   前两张图各缩到 320、右边空出一整格（第三张 .wide 是跨行的）。
   两列 + .wide 跨满，才是「上面两张、下面一条」的原意。 */
.chart-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-top: 16px;
}
.chart-card { padding: 4px 8px 10px; }
.chart-title {
  display: flex; align-items: center; gap: 8px;
  /* ⚠️ 这里曾写死 #43301a。墨夜主题是近黑底，深墨字等于隐形，
     三张图的标题只剩左边那颗金点，看着像三张空图。 */
  font-size: 15px; font-weight: 700; color: var(--text-1);
  padding: 10px 6px 4px;
}
.dot {
  width: 8px; height: 8px; border-radius: 50%;
  background: #c09a2c;
  box-shadow: 0 0 10px #c09a2c;
}
.chart { height: 320px; }
/* 分类构成：整行铺开，横条更适合两个类目的对比 */
.chart-card.wide { grid-column: 1 / -1; }
.chart-sm { height: 190px; }
.chart-note {
  font-size: 12.5px;
  font-weight: 400;
  color: var(--text-3);
  letter-spacing: 1px;
  font-family: var(--font-serif);
}
@media (max-width: 900px) {
  .chart-grid { grid-template-columns: minmax(0, 1fr); }
}
/* 手机：四张统计卡排成 2×2，而不是一列
   auto-fit(220px) 在 354px 里只能放一列，四张卡纵向吃掉近 500px，
   而它们只是四个读数 —— 一屏里最该省的就是这里。2×2 后同样的信息
   只占 260px，下面的图表能提前一屏出现。 */
@media (max-width: 640px) {
  .stat-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .stat-card {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
    padding: 13px 13px 14px;
  }
  .stat-icon { width: 34px; height: 34px; font-size: 18px; }
  .stat-num { font-size: 22px; text-shadow: none; }
  .stat-lbl { font-size: 12.5px; letter-spacing: 0; line-height: 1.45; }
  .stat-code { font-size: 12px; letter-spacing: 1px; top: 11px; right: 11px; }
}
@media (max-width: 700px) {
  .cat-tab { flex: 1 1 auto; justify-content: center; padding: 8px 10px; }
  .ct-num { display: none; }
  .rv-bar { gap: 12px 16px; padding: 12px 16px; }
  .rv-note { margin-left: 0; width: 100%; }
  .rv-sep { display: none; }
}
</style>
