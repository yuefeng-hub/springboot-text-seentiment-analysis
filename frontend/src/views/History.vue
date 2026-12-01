<template>
  <div class="history-page">
    <!-- 页面标题 -->
    <div class="cyber-page-head">
      <div>
        <div class="cyber-page-title">存 照 楼</div>
        <div class="cyber-page-sub">卷 宗 归 档 —— 共 {{ total }} 条记录 · {{ curCat.sub }}</div>
      </div>
    </div>

    <!-- 检索条：正文关键字 + 情感筛选 + 导出 -->
    <div class="filter-bar">
      <el-input v-model="kw" class="fb-kw" placeholder="搜索分析文本..." clearable
                :prefix-icon="Search" @input="onKeywordInput" @clear="onKeywordInput" />
      <el-select v-model="st" class="fb-st" placeholder="全部情感" @change="load(1)">
        <el-option label="全部情感" value="" />
        <el-option label="正向" :value="1" />
        <el-option label="中性" :value="0" />
        <el-option label="负向" :value="-1" />
      </el-select>
      <!-- 复核状态筛选：量大了总要能捞出「还没过一遍的」和「跟模型判得不一样的」 -->
      <el-select v-model="rv" class="fb-rv" placeholder="全部复核" @change="load(1)">
        <el-option label="全部复核" value="" />
        <el-option label="未复核" value="unreviewed" />
        <el-option label="已复核" value="reviewed" />
        <el-option label="已改判" value="corrected" />
      </el-select>
      <!-- 来源筛选：区分析言台的单条分析 / 聚议堂的批量研判 -->
      <el-select v-model="src" class="fb-src" placeholder="全部来源" @change="load(1)">
        <el-option label="全部来源" value="" />
        <el-option label="单条分析" value="single" />
        <el-option label="批量研判" value="batch" />
      </el-select>
      <el-button v-if="hasFilter" link type="primary" class="fb-reset" @click="resetFilter">
        清除筛选
      </el-button>
      <span class="fb-gap"></span>
      <!-- 引擎/词典更新后，旧记录还留着老结论，这里一次性刷掉 -->
      <el-button class="fb-reanalyze" :loading="reanalyzing" title="用当前词典重跑所有未复核记录"
                 @click="reanalyzeAll">
        <el-icon style="margin-right:5px"><Refresh /></el-icon>重算
      </el-button>
      <el-button class="fb-export" :loading="exporting" @click="exportCsv">
        <el-icon style="margin-right:5px"><Download /></el-icon>导出 CSV
      </el-button>
    </div>

    <!-- 分类筛选：全部 / 个人情感 / 商品分析 -->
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

    <!-- 批量操作条：只在有勾选时出现，不占常态版面 -->
    <div v-if="selected.length" class="bulk-bar">
      <span class="bulk-count">已选 <b>{{ selected.length }}</b> 条</span>
      <el-button size="small" class="bulk-btn" :loading="reanalyzing" @click="reanalyzeBulk">重新研判</el-button>
      <el-button size="small" class="bulk-btn" :loading="bulkBusy" @click="bulkReview(null)">认可模型</el-button>
      <el-dropdown trigger="click" @command="bulkReview">
        <el-button size="small" class="bulk-btn" :loading="bulkBusy">
          批量改判<el-icon style="margin-left:4px"><ArrowDown /></el-icon>
        </el-button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item :command="1">改为正向</el-dropdown-item>
            <el-dropdown-item :command="0">改为中性</el-dropdown-item>
            <el-dropdown-item :command="-1">改为负向</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
      <el-button size="small" type="danger" plain class="bulk-btn" :loading="bulkBusy" @click="bulkDelete">
        批量删除
      </el-button>
      <span class="bulk-gap"></span>
      <el-button size="small" link @click="clearSelection">取消选择</el-button>
    </div>

    <div class="cyber-panel table-panel">
      <!-- ============ 手机：卡片列表 ============
           9 列塞进 312px 的表格里只剩「文本 + 半个类别」，横向滚动又把表头
           滚丢了，读一条记录要点三下。手机上改成竖向卡片：一张卡读完
           文本 / 类别 / 情感 / 复核 / 得分 / 时间，点一下开详情。
           勾选仍然保留 —— 批量研判是这页的主要动作，不能因为换布局就没法选。 -->
      <div v-if="isMobile" class="rec-cards" v-loading="loading">
        <div v-for="row in list" :key="row.id" class="rec-card"
             :class="{ on: isPicked(row.id) }" @click="openDetail(row)">
          <div class="rc-top">
            <span class="rc-check" :class="{ on: isPicked(row.id) }"
                  role="checkbox" :aria-checked="isPicked(row.id)" aria-label="选择此条"
                  @click.stop="togglePick(row)"></span>
            <span class="cat-pill" :style="{ '--cat-accent': categoryAccent(row.category) }">
              {{ categoryName(row.category) }}
            </span>
            <el-tag :type="tagType(row.sentimentType)" effect="dark" round size="small">
              {{ sentimentLabel(row.sentimentType) }}
            </el-tag>
            <!-- 得分改成一枚小环：卡片上没地方写「|score|×30%」这种说明，
                 环的弧长本身就是强弱，一眼扫过就知道这条多重 -->
            <ScoreRing :score="row.score" :size="44" cap="" class="rc-ring" />
          </div>

          <div class="rc-text">{{ row.content }}</div>

          <div v-if="kwList(row.keywords).length" class="rc-kw">
            <el-tag v-for="k in kwList(row.keywords)" :key="k" size="small" effect="plain" class="kw">
              {{ k }}
            </el-tag>
          </div>

          <div class="rc-foot">
            <span class="rc-time">{{ row.createTime }}</span>
            <span class="rc-review">
              <template v-if="row.manualType !== null && row.manualType !== undefined">
                改判 {{ sentimentLabel(row.manualType) }}
              </template>
              <template v-else-if="row.reviewed">认可模型</template>
              <template v-else>未复核</template>
            </span>
            <span class="rc-acts">
              <el-button link type="primary" @click.stop="openDetail(row)">详情</el-button>
              <el-button type="danger" link @click.stop="handleDelete(row.id)">删除</el-button>
            </span>
          </div>
        </div>

        <div v-if="!loading && !list.length" class="empty-tip">
          {{ hasFilter ? '没有符合筛选条件的记录' : '此分类下暂无记录' }}
        </div>
      </div>

      <el-table v-else ref="tableRef" :data="list" v-loading="loading" stripe class="record-table"
                @row-click="openDetail" @selection-change="onSelect">
        <el-table-column type="selection" width="46" />
        <el-table-column prop="content" label="分析文本" min-width="200" show-overflow-tooltip />
        <el-table-column label="类别" width="94" align="center">
          <template #default="{ row }">
            <span class="cat-pill" :style="{ '--cat-accent': categoryAccent(row.category) }">
              {{ categoryName(row.category) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="情感" width="86" align="center">
          <template #default="{ row }">
            <el-tag :type="tagType(row.sentimentType)" effect="dark" round>
              {{ sentimentLabel(row.sentimentType) }}
            </el-tag>
          </template>
        </el-table-column>
        <!-- 复核列：模型判定不动，人工结论单独一列，避免「改判后原始结果就消失了」 -->
        <el-table-column label="复核" width="98" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.manualType !== null && row.manualType !== undefined"
                    type="warning" size="small" effect="plain" round>
              改判 {{ sentimentLabel(row.manualType) }}
            </el-tag>
            <el-tag v-else-if="row.reviewed" type="success" size="small" effect="plain" round>
              认可模型
            </el-tag>
            <span v-else class="muted rv-none">未复核</span>
          </template>
        </el-table-column>
        <el-table-column label="得分" width="82" align="center">
          <template #default="{ row }">
            <span class="score-cell">
              <ScoreRing :score="row.score" :size="42" cap="" />
            </span>
          </template>
        </el-table-column>
        <el-table-column label="置信度" width="72" align="center">
          <template #default="{ row }">
            {{ Math.round(row.confidence * 100) }}%
          </template>
        </el-table-column>
        <el-table-column prop="keywords" label="情感词" min-width="100">
          <template #default="{ row }">
            <!-- keywords 是逗号分隔的字符串，必须 split 后再遍历，
                 直接 v-for 一个字符串会按「字符」拆开，把「舒服,满意」渲染成单个字 -->
            <template v-if="kwList(row.keywords).length">
              <el-tag v-for="k in kwList(row.keywords)" :key="k" size="small" effect="plain" class="kw">
                {{ k }}
              </el-tag>
            </template>
            <span v-else class="muted">-</span>
          </template>
        </el-table-column>
        <el-table-column prop="createTime" label="分析时间" width="140" />
        <el-table-column label="操作" width="104" align="center">
          <template #default="{ row }">
            <el-button link type="primary" @click.stop="openDetail(row)">详情</el-button>
            <el-button type="danger" link @click.stop="handleDelete(row.id)">删除</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <div class="empty-tip">{{ hasFilter ? '没有符合筛选条件的记录' : '此分类下暂无记录' }}</div>
        </template>
      </el-table>
      <div class="pager">
        <el-pagination background layout="total, prev, pager, next" :total="total"
                       :page-size="pageSize" :current-page="current"
                       @current-change="load" />
      </div>
    </div>

    <!-- 详情 + 人工复核：抽屉里放全文，长文本在表格里只能看到一行 -->
    <!-- append-to-body：祖先有 backdrop-filter，不加会被裁在容器里 -->
    <el-drawer v-model="detailVisible" title="判 词 详 情" size="min(480px, 92vw)" append-to-body class="rec-drawer">
      <div v-if="detail" class="rd-body">
        <div class="rd-meta">
          <span class="cat-pill" :style="{ '--cat-accent': categoryAccent(detail.category) }">
            {{ categoryName(detail.category) }}
          </span>
          <span class="src-pill" :class="{ batch: detail.source === 'batch' }">
            {{ sourceLabel(detail.source) }}
          </span>
          <span class="rd-time">{{ detail.createTime }}</span>
        </div>

        <div class="rd-text">{{ detail.content }}</div>

        <div class="rd-kw">
          <span class="rd-kw-label">命中情感词</span>
          <template v-if="kwList(detail.keywords).length">
            <el-tag v-for="k in kwList(detail.keywords)" :key="k" size="small" effect="plain" class="kw">
              {{ k }}
            </el-tag>
          </template>
          <span v-else class="muted">无（未命中任何词，按中性计）</span>
        </div>

        <!-- 单条记录的判读核心：得分给一枚和析言台同款的大环，
             判定与置信度收成右侧两行读数 —— 环一放大，等分的三张卡就散了 -->
        <div class="rd-score">
          <ScoreRing :score="detail.score" :size="isMobile ? 82 : 94" />
          <div class="rd-score-side">
            <div class="rd-kv">
              <i>模型判定</i>
              <el-tag :type="tagType(detail.sentimentType)" effect="dark" round>
                {{ sentimentLabel(detail.sentimentType) }}
              </el-tag>
            </div>
            <div class="rd-kv">
              <i>置信度</i>
              <b>{{ Math.round((detail.confidence || 0) * 100) }}%</b>
            </div>
          </div>
        </div>

        <!-- 词典 / 算法更新后可以把旧结论刷掉；人工复核在下一块，重算不碰它 -->
        <div class="rd-engine">
          <span class="rd-engine-tip">判定由词典法引擎给出 · 词库或算法更新后可重跑</span>
          <el-button link type="primary" :loading="reanalyzing" @click="reanalyzeOne">重新研判</el-button>
        </div>

        <div class="rd-review">
          <div class="rd-review-head">
            <span class="rd-review-title">人 工 复 核</span>
            <span class="rd-state" :class="stateClass">
              {{ reviewStateText }}
            </span>
          </div>
          <div class="rd-review-acts">
            <el-button :type="isAgreed ? 'primary' : 'default'" :plain="!isAgreed" :loading="reviewing"
                       @click="doReview(null)">认可模型</el-button>
            <el-button v-for="t in REVIEW_TYPES" :key="t.value"
                       :type="detail.manualType === t.value ? 'warning' : 'default'"
                       :plain="detail.manualType !== t.value"
                       :loading="reviewing"
                       @click="doReview(t.value)">改为{{ t.label }}</el-button>
          </div>
          <div class="rd-review-foot">
            <span>人工结论只用于「纠错率」统计，不覆盖模型原始结果 —— 历史统计不会因此前后不一致。</span>
          </div>
          <el-button v-if="detail.reviewed" link type="info" class="rd-undo" @click="undoReview">
            撤销复核
          </el-button>
        </div>
      </div>
    </el-drawer>
  </div>
</template>
<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Search, Download, ArrowDown, Refresh } from '@element-plus/icons-vue'
import request from '../utils/request'
import { CATEGORY_FILTERS, categoryMeta, categoryName, categoryAccent } from '../utils/categories'
import { isMobile } from '../utils/viewport'
import ScoreRing from '../components/ScoreRing.vue'
const list = ref([])
const total = ref(0)
const current = ref(1)
const pageSize = 10
const loading = ref(false)
/* ---------- 关键字 / 情感 / 复核 / 来源筛选 ---------- */
const kw = ref('')
const st = ref('')
const rv = ref('')
/** 来源：'' 全部 / 'single' 单条分析 / 'batch' 批量研判 */
const src = ref('')
const exporting = ref(false)
const hasFilter = computed(() => !!kw.value.trim() || st.value !== '' || rv.value !== '' || src.value !== '')
/** 统一收口查询条件，列表与导出必须用同一份，否则导出内容会和屏幕上看到的不一致 */
function filters() {
  return {
    category: cat.value === 'all' ? undefined : cat.value,
    keyword: kw.value.trim() || undefined,
    sentimentType: st.value === '' ? undefined : st.value,
    reviewStatus: rv.value || undefined,
    source: src.value || undefined
  }
}
let kwTimer = null
function onKeywordInput() {
  clearTimeout(kwTimer)
  kwTimer = setTimeout(() => load(1), 350)
}
function resetFilter() {
  kw.value = ''
  st.value = ''
  rv.value = ''
  src.value = ''
  clearTimeout(kwTimer)
  load(1)
}
/** 来源的中文标签：库里只有 single / batch，其它（含 null）按单条分析兜底 */
function sourceLabel(v) {
  return v === 'batch' ? '批量研判' : '单条分析'
}
/** 情感词是「逗号分隔字符串」，拆成数组才能逐词渲染 */
function kwList(raw) {
  if (!raw) return []
  return String(raw).split(/[,，、\s]+/).filter(Boolean)
}
/* ---------- 分类筛选 ---------- */
const cat = ref('all')
const curCat = computed(() => categoryMeta(cat.value))
/* 各分类条数取自统计接口的 byCategory，接口不可用时不阻断列表（标签只显示名称） */
const counts = ref(null)
function countOf(id) {
  if (!counts.value) return null
  if (id === 'all') {
    return Number(counts.value.personal || 0) + Number(counts.value.product || 0)
  }
  return Number(counts.value[id] || 0)
}
async function loadCounts() {
  try {
    const res = await request.get('/stats/overview', { silent: true })
    if (res.code === 200) counts.value = res.data.byCategory || {}
  } catch (e) { /* 拿不到条数不影响主流程 */ }
}
async function load(page = 1) {
  current.value = page
  loading.value = true
  try {
    const res = await request.get('/record/list', {
      params: { page, size: pageSize, ...filters() }
    })
    if (res.code === 200) {
      list.value = res.data.records || []
      total.value = res.data.total || 0
    }
  } finally {
    loading.value = false
  }
}
/** 换分类必须回到第 1 页，否则可能停在新分类不存在的页码上显示空表 */
function switchCat(id) {
  if (id === cat.value) return
  cat.value = id
  load(1)
}
async function handleDelete(id) {
  await ElMessageBox.confirm('确定删除这条记录吗？', '提示', { type: 'warning' })
  const res = await request.delete(`/record/delete/${id}`)
  if (res.code === 200) {
    ElMessage.success('删除成功')
    load(current.value)
    loadCounts()
  } else {
    ElMessage.error(res.message)
  }
}
function tagType(t) {
  return t === 1 ? 'success' : t === -1 ? 'danger' : 'warning'
}
function sentimentLabel(t) {
  return t === 1 ? '正向' : t === -1 ? '负向' : '中性'
}
/* ---------- 详情与人工复核 ---------- */
// 词级模型对让步句（「谈不上多惊艳」）分不清，允许用户对单条结果下判断。
// 人工结论只落 manual_type，不反写 sentiment_type，也不参与分布统计 —— 只算纠错率。
const detailVisible = ref(false)
const detail = ref(null)
const reviewing = ref(false)
const REVIEW_TYPES = [
  { value: 1, label: '正向' },
  { value: 0, label: '中性' },
  { value: -1, label: '负向' }
]
function openDetail(row, column) {
  if (!row || row.id == null) return
  // 勾选行也会触发 row-click（EP 的选择框点击会冒泡到 tr），
  // 这时候不该顺手把详情抽屉也拉起来
  if (column && column.type === 'selection') return
  detail.value = { ...row }
  detailVisible.value = true
}
const isAgreed = computed(() => {
  const d = detail.value
  return !!(d && d.reviewed && (d.manualType === null || d.manualType === undefined))
})
const reviewStateText = computed(() => {
  const d = detail.value
  if (!d) return ''
  if (!d.reviewed) return '尚未复核'
  if (d.manualType === null || d.manualType === undefined) return '已复核 · 认可模型结果'
  return '已复核 · 改判为' + sentimentLabel(d.manualType)
})
const stateClass = computed(() => {
  const d = detail.value
  if (!d || !d.reviewed) return 'st-none'
  return d.manualType === null || d.manualType === undefined ? 'st-agree' : 'st-fix'
})
/** type 传 null 表示「认可模型结果」，不是撤销 —— 撤销走 undoReview */
async function doReview(type) {
  if (!detail.value || reviewing.value) return
  reviewing.value = true
  try {
    const res = await request.put(`/record/review/${detail.value.id}`, { type })
    if (res.code === 200) {
      detail.value = { ...detail.value, reviewed: 1, manualType: type }
      ElMessage.success(type === null ? '已记录：认可模型结果' : `已改判为${sentimentLabel(type)}`)
      load(current.value)
      loadCounts()
    } else {
      ElMessage.error(res.message)
    }
  } finally {
    reviewing.value = false
  }
}
async function undoReview() {
  if (!detail.value || reviewing.value) return
  reviewing.value = true
  try {
    const res = await request.delete(`/record/review/${detail.value.id}`)
    if (res.code === 200) {
      detail.value = { ...detail.value, reviewed: 0, manualType: null }
      ElMessage.success('已撤销复核')
      load(current.value)
      loadCounts()
    } else {
      ElMessage.error(res.message)
    }
  } finally {
    reviewing.value = false
  }
}
/* 得分的配色（正绿 / 负红 / 中金）已随圆环收进 components/ScoreRing.vue */
/* ---------- 批量操作 ---------- */
// 走一条 SQL 的批量接口，不是前端循环发 N 条请求：
// 20 条记录循环发就是 20 次往返，还容易中途失败留下半截状态。
const tableRef = ref(null)
const selected = ref([])
const bulkBusy = ref(false)
function onSelect(rows) {
  selected.value = rows || []
}
function clearSelection() {
  if (tableRef.value) tableRef.value.clearSelection()
  selected.value = []
}
/* 手机卡片没有 el-table 的勾选列，得自己维护 selected。
   之所以还写回 selected 而不是另开一套状态：上面那一整排批量操作
   （重新研判 / 认可模型 / 批量改判 / 批量删除）全部读 selected，
   换个容器就换一套状态的话，这批按钮会在手机上变哑。 */
function isPicked(id) {
  return selected.value.some((r) => r.id === id)
}
function togglePick(row) {
  if (isPicked(row.id)) selected.value = selected.value.filter((r) => r.id !== row.id)
  else selected.value = selected.value.concat(row)
}
/** 实际影响条数可能少于勾选数（他人记录 / 已删），差额要说清，不能假装全成功 */
function reportPartial(done, asked, verb) {
  if (done >= asked) {
    ElMessage.success(`已${verb} ${done} 条`)
  } else {
    ElMessage.warning(`已${verb} ${done} 条，${asked - done} 条被跳过（不存在或无权操作）`)
  }
}
async function bulkReview(type) {
  if (bulkBusy.value || !selected.value.length) return
  const ids = selected.value.map(r => r.id)
  bulkBusy.value = true
  try {
    const res = await request.post('/record/review/batch', { ids, type })
    if (res.code === 200) {
      reportPartial(Number(res.data) || 0, ids.length, type === null ? '认可模型' : `改判为${sentimentLabel(type)}`)
      clearSelection()
      load(current.value)
      loadCounts()
    } else {
      ElMessage.error(res.message)
    }
  } finally {
    bulkBusy.value = false
  }
}
async function bulkDelete() {
  if (bulkBusy.value || !selected.value.length) return
  const n = selected.value.length
  try {
    await ElMessageBox.confirm(
      `确定删除选中的 ${n} 条记录吗？删除后不可恢复。`, '批量删除',
      // 删除是不可逆操作，确认键用红色，别和「确定」长一个样
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消',
        confirmButtonClass: 'el-button--danger' }
    )
  } catch (e) {
    return // 点了取消
  }
  const ids = selected.value.map(r => r.id)
  bulkBusy.value = true
  try {
    const res = await request.post('/record/batch-delete', { ids })
    if (res.code === 200) {
      reportPartial(Number(res.data) || 0, ids.length, '删除')
      clearSelection()
      // 删完当前页可能空了，往前退一页
      const page = list.value.length === ids.length && current.value > 1 ? current.value - 1 : current.value
      load(page)
      loadCounts()
    } else {
      ElMessage.error(res.message)
    }
  } finally {
    bulkBusy.value = false
  }
}

/* ---------- 重新研判 ---------- */
// 引擎或词库更新后，旧记录的结论就过时了（当年漏判的直接落在中性上）。
// 这里用当前词典重跑一遍：只覆盖模型侧字段，人工复核（reviewed / manual_type）一概不碰。
const reanalyzing = ref(false)

async function reanalyzeOne() {
  if (!detail.value || reanalyzing.value) return
  const row = detail.value
  const before = row.sentimentType
  reanalyzing.value = true
  try {
    const res = await request.post(`/record/reanalyze/${row.id}`)
    if (res.code !== 200) {
      ElMessage.error(res.message)
      return
    }
    const next = res.data || {}
    // 抽屉和表格行是两份对象，都得盖一遍 —— 只改抽屉的话，关掉抽屉表格还挂着旧分数
    detail.value = { ...row, ...next }
    const hit = list.value.find(r => r.id === row.id)
    if (hit) Object.assign(hit, next)
    if (next.sentimentType !== before) {
      ElMessage.success(`重新研判：${sentimentLabel(before)} → ${sentimentLabel(next.sentimentType)}`)
      loadCounts()
    } else {
      ElMessage.info('重新研判完成，判定未变')
    }
  } catch (e) {
    ElMessage.error(e.message || '重新研判失败')
  } finally {
    reanalyzing.value = false
  }
}

/** 勾选后重算。已复核的由服务端跳过，前端不替它判断 */
async function reanalyzeBulk() {
  if (!selected.value.length || reanalyzing.value) return
  const ids = selected.value.map(r => r.id)
  try {
    await ElMessageBox.confirm(
      `将用当前词典重新研判选中的 ${ids.length} 条记录。模型判定与得分会被覆盖，人工复核结论保留。`,
      '重新研判', { type: 'warning', confirmButtonText: '开始研判', cancelButtonText: '取消' }
    )
  } catch (e) {
    return
  }
  await runReanalyze({ ids })
}

/** 不传 ids ＝ 服务端把本人所有未复核的记录刷一遍 */
async function reanalyzeAll() {
  if (reanalyzing.value) return
  try {
    await ElMessageBox.confirm(
      '将用当前词典重新研判所有「未复核」记录，模型判定会被覆盖。已人工复核的记录会自动跳过。',
      '重算记录', { type: 'warning', confirmButtonText: '开始重算', cancelButtonText: '取消' }
    )
  } catch (e) {
    return
  }
  await runReanalyze({})
}

async function runReanalyze(body) {
  reanalyzing.value = true
  try {
    const res = await request.post('/record/reanalyze/batch', body)
    if (res.code !== 200) {
      ElMessage.error(res.message)
      return
    }
    const { scanned = 0, changed = 0, skipped = 0 } = res.data || {}
    if (!scanned) {
      ElMessage.info(skipped ? `没有可重算的记录，${skipped} 条都已人工复核` : '没有可重算的记录')
      return
    }
    const bits = [`重算 ${scanned} 条`]
    if (changed) bits.push(`${changed} 条判定变了`)
    if (skipped) bits.push(`跳过已复核 ${skipped} 条`)
    ElMessage.success(bits.join('，'))
    clearSelection()
    load(current.value)
    loadCounts()
  } catch (e) {
    ElMessage.error(e.message || '重新研判失败')
  } finally {
    reanalyzing.value = false
  }
}

/** 复核状态的中文描述，表格列与导出共用一套说法 */
function reviewLabel(r) {
  if (!r || !r.reviewed) return '未复核'
  if (r.manualType === null || r.manualType === undefined) return '认可模型'
  return '改判为' + sentimentLabel(r.manualType)
}
/**
 * 导出当前筛选条件下的记录。
 * 注意：导出的是「筛选结果」而不是「当前页」——否则用户翻到第 2 页导出会少一半数据。
 * 后端单页上限 500，超出部分提示缩小范围。
 */
async function exportCsv() {
  exporting.value = true
  try {
    const res = await request.get('/record/list', {
      params: { page: 1, size: 500, ...filters() }
    })
    if (res.code !== 200) return
    const rows = (res.data && res.data.records) || []
    if (!rows.length) {
      ElMessage.warning('当前筛选条件下没有可导出的记录')
      return
    }
    const head = ['分析文本', '类别', '来源', '情感', '人工复核', '得分', '置信度', '情感词', '分析时间']
    // 含逗号 / 引号 / 换行的字段必须整体加引号，内部引号翻倍，否则 Excel 会串列
    const cell = v => {
      const s = v == null ? '' : String(v)
      return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
    }
    const lines = [head.join(',')]
    rows.forEach(r => {
      lines.push([
        r.content,
        categoryName(r.category),
        sourceLabel(r.source),
        sentimentLabel(r.sentimentType),
        reviewLabel(r),
        r.score,
        Math.round((r.confidence || 0) * 100) + '%',
        r.keywords,
        r.createTime
      ].map(cell).join(','))
    })
    // 带 UTF-8 BOM，否则 Excel 打开中文乱码
    const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    const catTag = cat.value === 'all' ? '全部' : categoryName(cat.value)
    const today = new Date().toISOString().slice(0, 10)
    a.href = url
    a.download = `情感记录_${catTag}_${today}.csv`
    a.click()
    URL.revokeObjectURL(url)
    ElMessage.success(`已导出 ${rows.length} 条记录` + (total.value > rows.length ? `（共 ${total.value} 条，仅导出前 500 条）` : ''))
  } finally {
    exporting.value = false
  }
}
onMounted(() => { load(1); loadCounts() })
onBeforeUnmount(() => clearTimeout(kwTimer))
</script>
<style scoped>
.history-page { max-width: 1340px; margin: 0 auto; }
/* ===== 检索条 ===== */
.filter-bar {
  display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
  margin-bottom: 12px;
}
.fb-kw { width: 260px; }
.fb-st { width: 124px; }
.fb-rv { width: 124px; }
.fb-src { width: 124px; }
.fb-gap { flex: 1 1 auto; }
.fb-reanalyze { border-radius: 4px; }
.fb-export { border-radius: 4px; }
.fb-reset { font-size: 13.5px; }
/* ===== 批量操作条 ===== */
.bulk-bar {
  display: flex; align-items: center; gap: 10px; flex-wrap: wrap; row-gap: 8px;
  margin-bottom: 12px;
  padding: 9px 14px;
  border: 1px solid color-mix(in srgb, var(--gold-1) 34%, transparent);
  border-radius: 4px;
  background: color-mix(in srgb, var(--gold-1) 8%, var(--panel-2));
}
.bulk-count { font-size: 13.5px; color: var(--text-2); letter-spacing: 1px; }
.bulk-count b { color: var(--gold-2); font-family: var(--font-num); font-size: 15px; }
.bulk-btn { border-radius: 4px; }
.bulk-gap { flex: 1 1 auto; }
/* ===== 分类筛选 ===== */
.cat-tabs { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 16px; }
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
.ct-glyph {
  font-family: var(--font-serif);
  font-size: 14px;
  color: var(--text-3);
  transition: color 0.18s ease;
}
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
/* ===== 表格 ===== */
.table-panel { padding: 18px 20px; }
.record-table { border-radius: 4px; }
/* 得分环在单元格里居中：环有自己的宽高，用 flex 兜住别被行高挤歪 */
.score-cell { display: flex; align-items: center; justify-content: center; }
/* 操作列两个文字按钮：默认 12px 间距在 104px 里太挤，收窄到 6px */
.record-table :deep(.el-button + .el-button) { margin-left: 6px; }
.cat-pill {
  --cat-accent: var(--gold-1);
  display: inline-block;
  white-space: nowrap;   /* 字号抬升后列会被压窄，「个人情感」不能断成两行 */
  font-size: 12.5px;
  letter-spacing: 1px;
  padding: 2px 9px;
  border-radius: 3px;
  color: var(--cat-accent);
  border: 1px solid color-mix(in srgb, var(--cat-accent) 42%, transparent);
  background: color-mix(in srgb, var(--cat-accent) 10%, transparent);
}
/* 来源标签：批量研判用中性灰，不抢分类色的视觉层级 */
.src-pill {
  white-space: nowrap;
  display: inline-block;
  font-size: 12.5px;
  letter-spacing: 1px;
  padding: 2px 9px;
  border-radius: 3px;
  color: var(--text-2);
  border: 1px solid var(--border);
  background: color-mix(in srgb, var(--ink-3) 6%, transparent);
}
.src-pill.batch {
  color: var(--gold-2);
  border-color: color-mix(in srgb, var(--gold-1) 40%, transparent);
  background: color-mix(in srgb, var(--gold-1) 9%, transparent);
}
.kw { margin-right: 6px; border-radius: 4px; }
.muted { color: var(--text-3); }
.empty-tip { padding: 26px 0; color: var(--text-3); font-size: 13px; letter-spacing: 1px; }
.pager { display: flex; justify-content: flex-end; margin-top: 16px; }
/* ===== 详情抽屉 ===== */
.rv-none { font-size: 13px; letter-spacing: 1px; }
.rd-body { display: flex; flex-direction: column; gap: 16px; }
.rd-meta { display: flex; align-items: center; gap: 10px; }
.rd-time { font-family: var(--font-num); font-size: 13px; color: var(--text-3); }
.rd-text {
  padding: 14px 16px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--panel-2);
  font-family: var(--font-serif);
  font-size: 13.5px;
  line-height: 1.95;
  color: var(--text-1);
  /* 原文可能带换行，保留；长英文/URL 也要能断 */
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 34vh;
  overflow-y: auto;
}
.rd-kw { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.rd-kw-label { font-size: 13px; color: var(--text-3); letter-spacing: 1px; margin-right: 2px; }
/* 得分圆环 + 右侧两行读数 */
.rd-score {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 16px;
  align-items: center;
  padding: 12px 14px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--panel-2);
}
.rd-score-side {
  display: flex; flex-direction: column;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
  align-self: stretch;
  padding: 4px 0;
}
.rd-kv { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.rd-kv i { font-style: normal; font-size: 12.5px; color: var(--text-3); letter-spacing: 1px; }
.rd-kv b { font-family: var(--font-num); font-size: 17px; color: var(--text-1); }
.rd-engine { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 0 4px; }
.rd-engine-tip { font-size: 12.5px; color: var(--text-3); line-height: 1.5; }
.rd-review { border-top: 1px dashed var(--border); padding-top: 14px; }
.rd-review-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.rd-review-title { font-family: var(--font-serif); font-size: 13px; letter-spacing: 3px; color: var(--text-1); }
.rd-state { font-size: 13px; letter-spacing: 1px; }
.st-none { color: var(--text-3); }
.st-agree { color: var(--pos); }
.st-fix { color: var(--gold-2); }
.rd-review-acts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
.rd-review-foot {
  margin-top: 10px;
  font-size: 12.5px; line-height: 1.8;
  color: var(--text-3);
  font-family: var(--font-serif);
}
.rd-undo { margin-top: 6px; font-size: 13px; }
/* 窄屏：筛选换行、表格横向滚动由 el-table 自理 */
@media (max-width: 700px) {
  .fb-kw { width: 100%; }
  .fb-st { width: calc(50% - 5px); }
  .fb-rv { width: calc(50% - 5px); }
  .fb-src { width: calc(50% - 5px); }
  .fb-gap { display: none; }
  .cat-tab { flex: 1 1 auto; justify-content: center; padding: 8px 10px; }
  .ct-num { display: none; }
}

/* ============ 手机卡片列表 ============
   只在 ≤640px 渲染（模板里由 isMobile 切），这里只管长相。
   一条记录的四段信息：抬头（类别/情感/得分）→ 正文 → 命中词 → 页脚（时间/复核/操作）。 */
.rec-cards { display: flex; flex-direction: column; gap: 10px; padding: 12px; }
.rec-card {
  position: relative;
  padding: 12px 13px;
  border-radius: 5px;
  border: 1px solid var(--border);
  background: var(--ui-cell);
  cursor: pointer;
  transition: border-color 0.18s ease, background 0.18s ease, box-shadow 0.18s ease;
}
.rec-card:active { background: var(--ui-cell-alt); }
.rec-card.on {
  border-color: var(--border-strong);
  background: var(--ui-cell-alt);
  box-shadow: 0 0 0 1px rgba(184, 134, 11, 0.2);
}

/* 勾选圆点：手机上不引 el-checkbox（它自带 40px 盒模型，会把抬头挤成两行），
   自己做一枚 20px 的圆，点中填金。 */
.rc-check {
  flex: none;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 1px solid var(--border-strong);
  background: var(--ui-field);
  position: relative;
}
.rc-check.on { background: var(--gold-2); border-color: var(--gold-2); }
.rc-check.on::after {
  content: '';
  position: absolute;
  left: 6.5px; top: 3px;
  width: 5px; height: 9px;
  border: solid #fffaf0;
  border-width: 0 1.6px 1.6px 0;
  transform: rotate(45deg);
}

.rc-top { display: flex; align-items: center; gap: 7px; margin-bottom: 8px; }
/* 小环靠右收口，卡片抬头左边一律是选勾/类别/情感，右边固定是得分 */
.rc-ring { margin-left: auto; }
.rc-text {
  font-size: 13.5px;
  line-height: 1.62;
  color: var(--text-1);
  /* 两行截断：卡片要能一眼扫完，长文本进详情抽屉看 */
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.rc-kw { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 7px; }
.rc-foot {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 9px;
  padding-top: 8px;
  border-top: 1px dashed var(--border);
  font-size: 12.5px;
  color: var(--text-3);
}
.rc-time { font-family: var(--font-num); }
.rc-review { color: var(--gold-2); }
.rc-acts { margin-left: auto; display: flex; gap: 2px; }
.rc-acts .el-button { font-size: 13.5px; }
</style>
