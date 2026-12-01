<template>
  <div class="dict-page">
    <!-- 页面标题 -->
    <div class="cyber-page-head">
      <div>
        <div class="cyber-page-title">修 典 司</div>
        <div class="cyber-page-sub">语 汇 增 删 —— 自定义 {{ list.length }} 个 · 内置 {{ builtin.length }} 条 · 当前显示 {{ filtered.length }} 个</div>
      </div>
      <el-tag v-if="isAdmin" type="primary" effect="light" round class="live-tag">
        <el-icon style="margin-right:4px;"><Connection /></el-icon>新增即生效
      </el-tag>
      <el-tag v-else type="warning" effect="light" round class="live-tag">
        <el-icon style="margin-right:4px;"><Lock /></el-icon>只读账号
      </el-tag>
    </div>

    <div class="cyber-panel dict-panel">
      <!-- 两套词库分开展示：内置词随程序打包，界面上过去完全看不到 -->
      <div class="dict-tabs">
        <button type="button" class="dt-item" :class="{ on: tab === 'custom' }" @click="tab = 'custom'">
          自定义词 <span class="dt-num">{{ list.length }}</span>
        </button>
        <button type="button" class="dt-item" :class="{ on: tab === 'builtin' }" @click="tab = 'builtin'">
          内置词 <span class="dt-num">{{ builtin.length }}</span>
        </button>
        <span class="dt-hint">{{ tab === 'custom'
          ? '存在数据库里，可增删改，改完即时生效'
          : '随程序打包的词表，只读；新增一个同名词即可覆盖它的极性与权重' }}</span>
      </div>

      <el-alert v-if="!isAdmin" type="warning" :closable="false" show-icon class="tip-alert">
        当前账号为普通用户，词典内容 <b>只能查看</b>。新增、修改、删除均需管理员账号。
      </el-alert>
      <el-alert v-else type="info" :closable="false" show-icon class="tip-alert">
        新增、修改或删除情感词后 <b>立即生效</b>，无需重启服务。可扩充「强烈推荐」「物超所值」等词提升准确率，这也是本系统的核心功能之一。
      </el-alert>

      <!-- 新增表单 -->
      <div v-if="tab === 'custom' && isAdmin" class="add-bar">
        <div class="add-label">添 词 //</div>
        <el-input v-model="form.word" placeholder="情感词（必填）" class="in-word" :prefix-icon="EditPen" />
        <el-select v-model="form.polarity" placeholder="极性" class="in-polarity">
          <el-option label="正向" :value="1" />
          <el-option label="负向" :value="-1" />
        </el-select>
        <el-input v-model.number="form.weight" placeholder="权重(默认1)" class="in-weight" />
        <el-input v-model="form.category" placeholder="类别(可选)" class="in-category" />
        <el-button type="primary" size="large" class="add-btn" @click="handleAdd">
          <el-icon style="margin-right:5px;"><Plus /></el-icon>新增
        </el-button>
        <el-button size="large" class="bulk-btn" @click="openBulk">
          <el-icon style="margin-right:5px;"><Upload /></el-icon>批量导入
        </el-button>
      </div>

      <!-- 检索条：词面搜索 + 极性筛选（对当前页签的词库生效） -->
      <div class="filter-bar">
        <el-input v-model="kw" class="fb-kw" placeholder="搜索情感词..." clearable :prefix-icon="Search" />
        <el-select v-model="pf" class="fb-pf" placeholder="全部极性">
          <el-option label="全部极性" value="" />
          <el-option label="正向" :value="1" />
          <el-option label="负向" :value="-1" />
        </el-select>
        <el-button v-if="kw || pf !== ''" link type="primary" class="fb-reset" @click="resetFilter">清除筛选</el-button>
        <span class="fb-gap"></span>
        <span class="fb-stat">
          正向 <b>{{ posCount }}</b> · 负向 <b>{{ negCount }}</b>
        </span>
      </div>

      <!-- 手机：卡片列表。内置词表 200 条、自定义词带编辑/删除，
           表格在 308px 里只剩「情感词 + 半个极性」，权重/来源/类别全被切掉，
           而这些恰恰是这页要看的东西（它就是个查词库的工具页）。 -->
      <div v-if="isMobile" class="word-cards">
        <div v-for="row in filtered" :key="row.id || row.word" class="word-card">
          <div class="wc-top">
            <span class="word-cell">{{ row.word }}</span>
            <el-tag :type="row.polarity === 1 ? 'success' : 'danger'" effect="dark" round size="small">
              {{ row.polarity === 1 ? '正向' : '负向' }}
            </el-tag>
            <span class="wc-weight">权重 {{ row.weight }}</span>
          </div>
          <div class="wc-meta">
            <template v-if="tab === 'builtin'">
              <span v-if="customWordSet.has(row.word)" class="wc-override">已被自定义词覆盖</span>
              <span v-else class="muted">内置词表</span>
            </template>
            <template v-else>
              <span v-if="row.category" class="wc-cat">{{ row.category }}</span>
              <span class="wc-time">{{ row.createTime }}</span>
            </template>
            <span v-if="tab === 'custom' && isAdmin" class="wc-acts">
              <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
              <el-button type="danger" link @click="handleDelete(row)">删除</el-button>
            </span>
          </div>
        </div>
        <div v-if="!filtered.length" class="empty-tip">{{ kw || pf !== ''
          ? '没有符合条件的情感词'
          : (tab === 'custom' ? '还没有自定义词，先在上方添加一个' : '内置词表为空，检查 resources/data/sentiment_dict.csv') }}</div>
      </div>

      <el-table v-else :data="filtered" stripe class="dict-table" :max-height="tab === 'builtin' ? 520 : undefined">
        <el-table-column prop="word" label="情感词" min-width="140">
          <template #default="{ row }">
            <span class="word-cell">{{ row.word }}</span>
          </template>
        </el-table-column>
        <el-table-column label="极性" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.polarity === 1 ? 'success' : 'danger'" effect="dark" round>
              {{ row.polarity === 1 ? '正向' : '负向' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="权重" width="90" align="center">
          <template #default="{ row }">
            <span class="weight">{{ row.weight }}</span>
          </template>
        </el-table-column>
        <!-- 内置词没有类别 / 创建时间 / id，别把这两类数据混进同一套列 -->
        <template v-if="tab === 'builtin'">
          <el-table-column label="当前来源" min-width="150">
            <template #default="{ row }">
              <el-tag v-if="customWordSet.has(row.word)" type="warning" size="small" effect="plain">
                已被自定义词覆盖
              </el-tag>
              <span v-else class="muted">内置词表</span>
            </template>
          </el-table-column>
        </template>
        <template v-else>
          <el-table-column prop="category" label="类别" min-width="120">
            <template #default="{ row }">
              <el-tag v-if="row.category" size="small" effect="plain">{{ row.category }}</el-tag>
              <span v-else class="muted">-</span>
            </template>
          </el-table-column>
          <el-table-column prop="createTime" label="创建时间" width="175" />
          <el-table-column v-if="isAdmin" label="操作" width="120" align="center">
            <template #default="{ row }">
              <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
              <el-button type="danger" link @click="handleDelete(row)">删除</el-button>
            </template>
          </el-table-column>
        </template>
        <template #empty>
          <div class="empty-tip">{{ kw || pf !== ''
            ? '没有符合条件的情感词'
            : (tab === 'custom' ? '还没有自定义词，先在上方添加一个' : '内置词表为空，检查 resources/data/sentiment_dict.csv') }}</div>
        </template>
      </el-table>
    </div>

    <!-- 引擎自检：把闲置的 42 条金标准样本用起来，量一遍当前词典的实际效果 -->
    <div class="cyber-panel selfcheck-panel">
      <div class="sc-head">
        <div class="sc-head-text">
          <div class="sc-title"><span class="sec-bar"></span>引 擎 自 检</div>
          <div class="sc-sub">
            用 {{ scTotal }} 条人工标注样本（正向 / 中性 / 负向各 14 条）跑一遍当前词典。
            走批量接口，<b>不写入历史记录</b>；改完词典随时再测。
          </div>
        </div>
        <el-button type="primary" :loading="scBusy" class="sc-run" @click="runSelfCheck">
          <el-icon style="margin-right:5px;"><DataAnalysis /></el-icon>{{ scResult ? '重新自检' : '开始自检' }}
        </el-button>
      </div>

      <div v-if="scResult" class="sc-body">
        <div class="sc-top">
          <div class="sc-acc">
            <div class="sc-acc-row">
              <span class="sc-acc-num">{{ scResult.acc }}</span><span class="sc-acc-pct">%</span>
            </div>
            <div class="sc-acc-sub">准确率 · 判对 {{ scResult.correct }} / {{ scResult.total }}</div>
          </div>
          <div class="sc-classes">
            <div v-for="c in scResult.classes" :key="c.key" class="sc-cls">
              <span class="sc-dot" :style="{ background: c.color }"></span>
              <span class="sc-cls-name">{{ c.label }}</span>
              <span class="sc-cls-num">{{ c.hit }}<i>/{{ c.total }}</i></span>
            </div>
          </div>
        </div>

        <div v-if="scResult.bad.length" class="sc-bad">
          <div class="sc-bad-head">未判对 {{ scResult.bad.length }} 条</div>
          <div v-for="(b, i) in scResult.bad" :key="i" class="sc-bad-row">
            <el-tag size="small" :type="scType[b.expect]" effect="plain">{{ scLabel[b.expect] }}</el-tag>
            <span class="sc-arrow">→</span>
            <el-tag size="small" :type="scType[b.got]" effect="dark">{{ scLabel[b.got] }}</el-tag>
            <span class="sc-bad-text">{{ b.text }}</span>
            <span class="sc-bad-kw">{{ b.kw.length ? '命中：' + b.kw.join('、') : '无命中词' }}</span>
          </div>
        </div>
        <div v-else class="sc-allgood">全部判对</div>

        <p class="sc-note">
          这批样本同时也是调词典时看的例子，所以这个数字算「自检」而不是独立测试成绩。
          常见错例集中在让步句式（「谈不上多惊艳」「说不上好也说不上坏」）—— 词级模型分不清对冲语气，属已知局限。
        </p>
      </div>
    </div>

    <!-- 批量导入：一次贴多行，逐条落库，失败的单独列出来 -->
    <el-dialog v-model="bulkVisible" title="批量导入情感词" width="560px" append-to-body class="dict-dialog">
      <div class="bulk-form">
        <div class="bf-hint">
          每行一个词，格式 <code>情感词[,极性[,权重[,类别]]]</code>；极性写「正 / 负」或 <code>1 / -1</code>，缺省为正向、权重 1。
          空行与 <code>#</code> 开头的行会被跳过，单次上限 {{ BULK_MAX }} 行。
        </div>
        <el-input v-model="bulkText" type="textarea" :rows="8" class="bf-area"
                  placeholder="强烈推荐,正,2.5,评价词&#10;服务态度差,负,2&#10;物超所值,正" />
        <div class="bf-stat">
          解析到 <b>{{ bulkParsed.rows.length }}</b> 条
          <span v-if="bulkParsed.bad.length" class="bf-bad">· {{ bulkParsed.bad.length }} 行格式不对</span>
        </div>
      </div>
      <template #footer>
        <el-button @click="bulkVisible = false">取消</el-button>
        <el-button type="primary" :loading="bulkBusy" :disabled="!bulkParsed.rows.length" @click="submitBulk">
          导入 {{ bulkParsed.rows.length || '' }}
        </el-button>
      </template>
    </el-dialog>

    <!-- 编辑弹窗：后端 PUT /dict/update 一直可用，之前缺的是这块界面 -->
    <!-- append-to-body：祖先面板带 backdrop-filter，不加会被裁切 -->
    <el-dialog v-model="editVisible" title="修改情感词" width="440px" append-to-body class="dict-dialog">
      <div class="edit-form">
        <div class="ef-row">
          <label>情感词</label>
          <el-input v-model="editForm.word" />
        </div>
        <div class="ef-row">
          <label>极性</label>
          <el-radio-group v-model="editForm.polarity">
            <el-radio :value="1">正向</el-radio>
            <el-radio :value="-1">负向</el-radio>
          </el-radio-group>
        </div>
        <div class="ef-row">
          <label>权重</label>
          <el-input v-model.number="editForm.weight" placeholder="默认 1" />
        </div>
        <div class="ef-row">
          <label>类别</label>
          <el-input v-model="editForm.category" placeholder="可选" />
        </div>
        <p class="ef-hint">修改后词典立即重载，之后的文本分析都会用新权重。</p>
      </div>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveEdit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { EditPen, Plus, Search, Connection, Upload, DataAnalysis, Lock } from '@element-plus/icons-vue'
import request from '../utils/request'
import { SAMPLE_GOODS, MOOD_SAMPLES } from '../utils/sampleReviews'
import { isMobile } from '../utils/viewport'
const list = ref([])
const builtin = ref([])
const form = ref({ word: '', polarity: 1, weight: 1, category: '' })
/* ---------- 角色 ----------
 * 后端写接口已按 role 校验，这里只是把界面收敛掉：
 * 普通用户看得到词表（读接口开放），但看不到增删改的入口。
 */
const isAdmin = computed(() => {
  try {
    const u = JSON.parse(localStorage.getItem('user') || '{}')
    return String(u.role || '').toUpperCase() === 'ADMIN'
  } catch (e) {
    return false
  }
})
/* ---------- 页签 ---------- */
const tab = ref('custom')
const source = computed(() => (tab.value === 'custom' ? list.value : builtin.value))
// 内置词里哪些已被自定义词顶掉 —— 覆盖是按词面精确匹配（同名词后者胜）
const customWordSet = computed(() => {
  const set = new Set()
  for (const r of list.value) set.add(String(r.word || '').trim())
  return set
})
/* ---------- 检索 ---------- */
const kw = ref('')
const pf = ref('')
function resetFilter() { kw.value = ''; pf.value = '' }
const filtered = computed(() => {
  const k = kw.value.trim()
  return source.value.filter(r => {
    if (k && !String(r.word || '').includes(k)) return false
    if (pf.value !== '' && r.polarity !== pf.value) return false
    return true
  })
})
const posCount = computed(() => source.value.filter(r => r.polarity === 1).length)
const negCount = computed(() => source.value.filter(r => r.polarity !== 1).length)
/* ---------- 批量导入 ---------- */
const BULK_MAX = 200
const bulkVisible = ref(false)
const bulkText = ref('')
const bulkBusy = ref(false)
/**
 * 逐行解析：情感词[,极性[,权重[,类别]]]
 * 分隔符兼容中英文逗号 / Tab / 竖线；极性接受 正|负|正面|负面|+1|-1|1|pos|neg。
 * 解析不出来的一律进 bad，交回给用户看，不静默丢弃。
 */
function parseBulk(text) {
  const rows = []
  const bad = []
  String(text || '').split(/\r?\n/).forEach(line => {
    const s = line.trim()
    if (!s || s.startsWith('#')) return
    const parts = s.split(/[,，\t|]/).map(x => x.trim())
    const word = parts[0]
    if (!word) return
    let polarity = 1
    if (parts[1]) {
      if (/^(正|正向|正面|\+1|1|pos)$/i.test(parts[1])) polarity = 1
      else if (/^(负|负向|负面|-1|neg)$/i.test(parts[1])) polarity = -1
      else { bad.push(s); return }
    }
    let weight = 1
    if (parts[2] !== undefined && parts[2] !== '') {
      const w = Number(parts[2])
      if (!isFinite(w) || w <= 0) { bad.push(s); return }
      weight = w
    }
    rows.push({ word, polarity, weight, category: parts[3] || '' })
  })
  return { rows: rows.slice(0, BULK_MAX), bad }
}
const bulkParsed = computed(() => parseBulk(bulkText.value))
function openBulk() {
  bulkText.value = ''
  bulkVisible.value = true
}
async function submitBulk() {
  const rows = bulkParsed.value.rows
  if (!rows.length) return
  bulkBusy.value = true
  const queue = [...rows]
  let ok = 0
  const fails = []
  // 并发 3：逐条串行太慢，全并发又会把后端刷爆
  const worker = async () => {
    while (queue.length) {
      const r = queue.shift()
      try {
        // silent：重复词会报错，逐条弹会把屏幕刷满，最后统一汇总
        const res = await request.post('/dict/add', r, { silent: true })
        if (res && res.code === 200) ok++
        else fails.push(`${r.word}（${(res && res.message) || '失败'}）`)
      } catch (e) {
        fails.push(`${r.word}（请求失败）`)
      }
    }
  }
  await Promise.all([worker(), worker(), worker()])
  bulkBusy.value = false
  bulkVisible.value = false
  load()
  if (!fails.length) {
    ElMessage.success(`已导入 ${ok} 个情感词，词典已生效`)
  } else {
    ElMessage.warning(
      `成功 ${ok} 个，失败 ${fails.length} 个：${fails.slice(0, 3).join('、')}${fails.length > 3 ? ' …' : ''}`
    )
  }
}
/* ---------- 编辑 ---------- */
const editVisible = ref(false)
const saving = ref(false)
const editForm = ref({ id: null, word: '', polarity: 1, weight: 1, category: '' })
function openEdit(row) {
  editForm.value = {
    id: row.id,
    word: row.word,
    polarity: row.polarity,
    weight: row.weight,
    category: row.category || ''
  }
  editVisible.value = true
}
async function saveEdit() {
  if (!String(editForm.value.word || '').trim()) {
    ElMessage.warning('情感词不能为空')
    return
  }
  saving.value = true
  try {
    const res = await request.put('/dict/update', editForm.value)
    if (res.code === 200) {
      ElMessage.success('已修改，词典已生效')
      editVisible.value = false
      load()
    } else {
      ElMessage.error(res.message)
    }
  } finally {
    saving.value = false
  }
}
async function load() {
  const res = await request.get('/dict/list')
  if (res.code === 200) list.value = res.data || []
}
/** 内置词表只随服务启动加载，增删自定义词后无需重取 */
async function loadBuiltin() {
  const res = await request.get('/dict/builtin')
  if (res.code === 200) builtin.value = res.data || []
}
async function handleAdd() {
  if (!form.value.word.trim()) {
    ElMessage.warning('请输入情感词')
    return
  }
  const res = await request.post('/dict/add', form.value)
  if (res.code === 200) {
    ElMessage.success('已新增，词典已生效')
    form.value = { word: '', polarity: 1, weight: 1, category: '' }
    load()
  } else {
    ElMessage.error(res.message)
  }
}
async function handleDelete(row) {
  await ElMessageBox.confirm(`确定删除情感词「${row.word}」吗？`, '提示', { type: 'warning' })
  const res = await request.delete(`/dict/delete/${row.id}`)
  if (res.code === 200) {
    ElMessage.success('已删除，词典已生效')
    load()
  } else {
    ElMessage.error(res.message)
  }
}
/* ---------- 引擎自检 ---------- */
// 样品集里的 expect 是人工标注（pos/neu/neg），此前页面只当示例用、从没被读取。
// 这里把它当金标准，跑一遍当前词典，给出准确率与错例。
const SC_LABEL = { pos: '正向', neu: '中性', neg: '负向' }
const SC_TYPE = { pos: 'success', neu: 'info', neg: 'danger' }
const SC_KEY = { 正向: 'pos', 中性: 'neu', 负向: 'neg' }
const scBusy = ref(false)
const scResult = ref(null)
const scLabel = SC_LABEL
const scType = SC_TYPE

function scSamples() {
  const rows = []
  for (const g of SAMPLE_GOODS) for (const r of g.reviews) rows.push({ expect: r.expect, text: r.text })
  for (const m of MOOD_SAMPLES) rows.push({ expect: m.expect, text: m.text })
  return rows
}
const scTotal = scSamples().length

async function runSelfCheck() {
  if (scBusy.value) return
  const rows = scSamples()
  scBusy.value = true
  try {
    // 必须走 /analysis/batch：/analysis/analyze 每调一次就落一条记录，
    // 42 条自检会把存照楼灌满垃圾数据。
    const res = await request.post('/analysis/batch', { contents: rows.map(r => r.text) })
    const out = res.data || []
    const classes = [
      { key: 'pos', label: '正向', color: 'var(--pos)', total: 0, hit: 0 },
      { key: 'neu', label: '中性', color: 'var(--neu)', total: 0, hit: 0 },
      { key: 'neg', label: '负向', color: 'var(--neg)', total: 0, hit: 0 }
    ]
    const bad = []
    rows.forEach((r, i) => {
      const got = SC_KEY[(out[i] || {}).sentimentLabel] || 'neu'
      const cls = classes.find(c => c.key === r.expect)
      if (cls) cls.total++
      if (got === r.expect) {
        if (cls) cls.hit++
      } else {
        bad.push({ expect: r.expect, got, text: r.text, kw: (out[i] || {}).keywords || [] })
      }
    })
    const correct = rows.length - bad.length
    scResult.value = {
      total: rows.length,
      correct,
      acc: ((correct / rows.length) * 100).toFixed(1),
      classes,
      bad
    }
    ElMessage.success(`自检完成：判对 ${correct} / ${rows.length}`)
  } catch (e) {
    ElMessage.error(e.message || '自检失败，请确认后端在运行')
  } finally {
    scBusy.value = false
  }
}

onMounted(() => {
  load()
  loadBuiltin()
})
</script>
<style scoped>
.dict-page { max-width: 1180px; margin: 0 auto; }
.dict-panel { padding: 20px 22px; }
/* ===== 词库页签（内置 / 自定义） ===== */
.dict-tabs {
  display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
  /* 面板左上角有 28px 的四角回纹，页签是第一个子元素，必须避开，否则描边压在按钮上 */
  margin: 16px 0 14px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border);
}
.dt-item {
  display: inline-flex; align-items: center; gap: 7px;
  padding: 6px 15px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: transparent;
  color: var(--text-2);
  font-family: var(--font-serif);
  font-size: 13px; letter-spacing: 1px;
  cursor: pointer;
  transition: color .18s, border-color .18s, background .18s;
}
.dt-item:hover { color: var(--gold-1); border-color: color-mix(in srgb, var(--gold-1) 45%, transparent); }
.dt-item.on {
  color: var(--gold-2);
  border-color: color-mix(in srgb, var(--gold-1) 58%, transparent);
  background: color-mix(in srgb, var(--gold-1) 10%, var(--panel-2));
  font-weight: 600;
}
.dt-num {
  font-family: var(--font-num); font-size: 12.5px;
  padding: 0 5px; border-radius: 8px;
  background: color-mix(in srgb, var(--gold-1) 16%, transparent);
  color: var(--gold-2);
}
.dt-hint {
  font-size: 12.5px; color: var(--text-3);
  font-family: var(--font-serif);
  margin-left: 2px;
}
.live-tag { font-size: 13px; padding: 6px 14px; }
.tip-alert {
  margin-bottom: 16px;
  border-radius: 4px;
  border: 1px solid rgba(201, 153, 47, 0.3) !important;
  background: rgba(201, 153, 47, 0.07) !important;
}
.add-bar {
  display: flex; gap: 10px; flex-wrap: wrap; align-items: center;
  padding: 16px;
  background: var(--panel-2);
  border: 1px dashed rgba(201, 153, 47, 0.35);
  border-radius: 4px;
  margin-bottom: 14px;
}
.add-label {
  font-size: 12px; letter-spacing: 2px;
  color: rgba(201, 153, 47, 0.6);
  font-family: var(--font-num);
}
.in-word { width: 170px; }
.in-polarity { width: 110px; }
.in-weight { width: 130px; }
.in-category { width: 130px; }
.add-btn {
  border-radius: 4px;
  padding: 0 24px;
  font-weight: 600;
  letter-spacing: 1px;
}
.bulk-btn { border-radius: 4px; letter-spacing: 1px; }
/* ===== 批量导入 ===== */
.bf-hint {
  font-size: 13.5px;
  line-height: 1.9;
  color: var(--text-2);
  font-family: var(--font-serif);
  margin-bottom: 10px;
}
.bf-hint code {
  font-family: var(--font-num);
  padding: 1px 5px;
  border-radius: 3px;
  background: rgba(184, 134, 11, 0.1);
  color: var(--el-color-primary);
}
.bf-area :deep(textarea) {
  font-family: var(--font-num);
  font-size: 13px;
  line-height: 1.7;
}
.bf-stat {
  margin-top: 8px;
  font-size: 13.5px;
  color: var(--text-2);
  font-family: var(--font-serif);
}
.bf-stat b { color: var(--el-color-primary); font-family: var(--font-num); }
.bf-bad { color: var(--neg); }
/* ===== 检索条 ===== */
.filter-bar {
  display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
  margin-bottom: 12px;
}
.fb-kw { width: 220px; }
.fb-pf { width: 122px; }
.fb-gap { flex: 1 1 auto; }
.fb-reset { font-size: 13.5px; }
.fb-stat {
  font-size: 13px; letter-spacing: 1px; color: var(--text-3);
  font-family: var(--font-serif);
}
.fb-stat b { color: var(--gold-1); font-family: var(--font-num); font-weight: 700; margin: 0 2px; }
.word-cell {
  font-weight: 700; color: var(--gold-1);
  text-shadow: 0 0 8px color-mix(in srgb, var(--gold-1) 40%, transparent);
}
.weight { font-family: var(--font-num); color: var(--text-2); }
.muted { color: var(--text-3); }
.empty-tip { padding: 22px 0; color: var(--text-3); font-size: 13px; letter-spacing: 1px; }
/* ===== 编辑弹窗 ===== */
.edit-form { padding: 2px 4px; }
.ef-row { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; }
.ef-row label {
  width: 62px; flex: none;
  font-size: 13px; color: var(--text-2); letter-spacing: 1px;
  font-family: var(--font-serif);
}
.ef-row .el-input,
.ef-row .el-radio-group { flex: 1 1 auto; }
.ef-hint {
  margin: 4px 0 0;
  font-size: 13px; line-height: 1.7;
  color: var(--text-3);
  font-family: var(--font-serif);
}
/* ---------- 引擎自检 ---------- */
.selfcheck-panel { margin-top: 18px; padding: 18px 22px; }
.sc-head { display: flex; align-items: flex-start; gap: 16px; }
.sc-head-text { flex: 1 1 auto; min-width: 0; }
.sc-title {
  display: flex; align-items: center; gap: 8px;
  font-family: var(--font-serif);
  font-size: 14.5px; letter-spacing: 3px;
  color: var(--text-1);
}
.sec-bar {
  width: 3px; height: 13px; flex: 0 0 3px;
  background: linear-gradient(180deg, var(--gold-1), var(--gold-3));
  border-radius: 2px;
}
.sc-sub {
  margin-top: 5px;
  font-size: 13px; line-height: 1.75;
  color: var(--text-2);
  font-family: var(--font-serif);
}
.sc-run { flex: 0 0 auto; }

.sc-body { margin-top: 16px; }
.sc-top {
  display: flex; align-items: center; gap: 28px;
  padding: 14px 18px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--panel-2);
  flex-wrap: wrap;
}
.sc-acc { flex: 0 0 auto; min-width: 132px; }
.sc-acc-row { display: flex; align-items: baseline; gap: 2px; }
.sc-acc-num {
  font-family: var(--font-num);
  font-size: 34px; line-height: 1.05;
  color: var(--gold-2);
}
.sc-acc-pct { font-size: 15px; color: var(--gold-2); }
.sc-acc-sub { margin-top: 3px; font-size: 12.5px; color: var(--text-2); }

.sc-classes { display: flex; align-items: center; gap: 26px; flex-wrap: wrap; }
.sc-cls { display: flex; align-items: center; gap: 7px; }
.sc-dot { width: 8px; height: 8px; border-radius: 50%; flex: 0 0 8px; }
.sc-cls-name { font-size: 13.5px; color: var(--text-2); font-family: var(--font-serif); letter-spacing: 1px; }
.sc-cls-num { font-family: var(--font-num); font-size: 15px; color: var(--text-1); }
.sc-cls-num i { font-style: normal; font-size: 12.5px; color: var(--text-3); }

.sc-bad { margin-top: 12px; }
.sc-bad-head {
  font-size: 13px; letter-spacing: 1px;
  color: var(--text-2); margin-bottom: 6px;
  font-family: var(--font-serif);
}
.sc-bad-row {
  display: flex; align-items: center; gap: 8px;
  padding: 7px 10px;
  border-bottom: 1px dashed var(--border);
  font-size: 13px;
}
.sc-arrow { color: var(--text-3); }
.sc-bad-text {
  flex: 1 1 auto; min-width: 0;
  color: var(--text-1);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.sc-bad-kw {
  flex: 0 0 auto; max-width: 34%;
  font-size: 12px; color: var(--text-3);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.sc-allgood {
  margin-top: 12px; padding: 10px 14px;
  font-size: 13.5px; color: var(--pos);
  border: 1px solid color-mix(in srgb, var(--pos) 35%, transparent);
  border-radius: 4px;
  background: color-mix(in srgb, var(--pos) 8%, transparent);
}
.sc-note {
  margin: 10px 0 0;
  font-size: 12.5px; line-height: 1.8;
  color: var(--text-3);
  font-family: var(--font-serif);
}

@media (max-width: 700px) {
  .sc-head { flex-direction: column; }
  .sc-run { width: 100%; }
  .sc-bad-row { flex-wrap: wrap; }
  .sc-bad-kw { max-width: 100%; }
}

@media (max-width: 700px) {
  .dt-hint { display: none; }
  .fb-kw { width: 100%; }
  .fb-pf { width: calc(50% - 5px); }
  .fb-gap { display: none; }
  .in-word, .in-category { width: 100%; }
  .in-polarity, .in-weight { width: calc(50% - 5px); }
  .add-btn { width: 100%; }
}

/* ============ 手机卡片列表（≤640px 由 isMobile 切渲染） ============ */
.word-cards { display: flex; flex-direction: column; gap: 8px; }
.word-card {
  padding: 11px 12px;
  border-radius: 5px;
  border: 1px solid var(--border);
  background: var(--ui-cell);
}
.wc-top { display: flex; align-items: center; gap: 8px; }
.wc-top .word-cell { font-size: 15px; }
.wc-weight {
  margin-left: auto;
  font-family: var(--font-num);
  font-size: 12.5px;
  color: var(--text-3);
}
.wc-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 7px;
  font-size: 12.5px;
  color: var(--text-3);
}
.wc-cat {
  padding: 1px 7px;
  border-radius: 2px;
  border: 1px solid var(--border);
  color: var(--text-2);
}
.wc-time { font-family: var(--font-num); }
.wc-override { color: var(--gold-2); }
.wc-acts { margin-left: auto; display: flex; gap: 2px; }
.wc-acts .el-button { font-size: 13.5px; }
</style>
