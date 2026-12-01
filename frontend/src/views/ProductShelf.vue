<template>
  <div class="goods-db">
    <!-- ===== 柜头：读数 + 动作 ===== -->
    <div class="gdb-head">
      <div class="gdb-title">
        <span class="gdb-glyph">品</span>
        <span class="gdb-words">
          <span class="gdb-name">商 品 库</span>
          <span class="gdb-sub">批量上架 · 整批扫描 · 结果落存照楼</span>
        </span>
      </div>
      <div class="gdb-readout">
        <span class="ro-item"><i>商品</i><b>{{ ov.products }}</b></span>
        <span class="ro-item"><i>评论</i><b>{{ ov.reviews }}</b></span>
        <span class="ro-item"><i>已扫</i><b class="ro-ok">{{ ov.scanned }}</b></span>
        <span class="ro-item"><i>待扫</i><b :class="{ 'ro-warn': ov.reviews - ov.scanned > 0 }">{{ ov.reviews - ov.scanned }}</b></span>
      </div>
    </div>

    <div class="gdb-toolbar">
      <el-button size="default" @click="openShelve">
        <el-icon style="margin-right:5px;"><Plus /></el-icon>上架商品
      </el-button>
      <el-button size="default" :loading="importing" @click="pickFile">
        <el-icon style="margin-right:5px;"><Upload /></el-icon>批量导入
      </el-button>
      <el-button size="default" :disabled="!selectedId" @click="openScan">
        <el-icon style="margin-right:5px;"><MagicStick /></el-icon>扫描当前商品
      </el-button>
      <el-button size="default" :disabled="!products.length" @click="scanAll">
        <el-icon style="margin-right:5px;"><Aim /></el-icon>全库待扫
      </el-button>
      <el-dropdown trigger="click" @command="onExport">
        <el-button size="default" text>
          <el-icon style="margin-right:4px;"><Download /></el-icon>导出<el-icon class="el-icon--right"><ArrowDown /></el-icon>
        </el-button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item command="csv">商品清单 · CSV</el-dropdown-item>
            <el-dropdown-item command="rcsv" :disabled="!ov.reviews">全部评论 · CSV</el-dropdown-item>
            <el-dropdown-item command="json" divided>整库备份 · JSON</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
      <el-button size="default" text class="tb-danger" :disabled="!products.length" @click="clearAll">清空库</el-button>
      <!-- 隐藏 file：只要读文本，el-upload 太重 -->
      <input ref="fileRef" type="file" class="file-hidden"
             :accept="importMode === 'json' ? '.json,application/json' : '.csv,.txt,text/plain,text/csv'"
             @change="onFile" />
    </div>

    <!-- 扫描进度条：只在扫描中占位，结束即消失 -->
    <div v-if="scanning" class="gdb-prog">
      <div class="gp-head">
        <span class="gp-label">扫 描 中</span>
        <span class="gp-text">
          {{ scanDone }} / {{ scanTotal }} 条
          <em v-if="scanTargetName"> · {{ scanTargetName }}</em>
        </span>
        <el-button size="small" text type="danger" @click="stopScan">停止</el-button>
      </div>
      <el-progress :percentage="scanPct" :stroke-width="8" striped striped-flow :show-text="false" />
    </div>

    <!-- ===== 两栏：书架 + 明细 ===== -->
    <div class="gdb-body">
      <!-- 左：商品书架 -->
      <div class="shelf">
        <div class="shelf-head">
          <span class="sh-label">// 货 架</span>
          <span class="sh-count">{{ filteredProducts.length }} 件</span>
        </div>
        <el-input v-model="q" size="default" clearable placeholder="搜商品名 / 分类">
          <template #prefix><el-icon><Search /></el-icon></template>
        </el-input>
        <div v-if="visibleProducts.length" class="shelf-list">
          <button v-for="p in visibleProducts" :key="p.id" type="button"
                  class="shelf-item" :class="{ active: p.id === selectedId }"
                  @click="selectProduct(p.id)">
            <span class="si-glyph">{{ (p.cat || '品').slice(0, 1) }}</span>
            <span class="si-body">
              <span class="si-name">{{ p.name }}</span>
              <span class="si-meta">
                <em v-if="p.cat" class="si-cat">{{ p.cat }}</em>
                <em v-if="p.price" class="si-price">{{ p.price }}</em>
                <em class="si-cnt">{{ metaOf(p.id).scanned }}/{{ metaOf(p.id).total }}</em>
              </span>
            </span>
            <!-- 扫描率环：0 评论时只画轨道 -->
            <span class="si-ring" :style="ringStyle(p.id)">
              <span class="sr-t">{{ pct(p.id) }}%</span>
            </span>
          </button>
          <div v-if="filteredProducts.length > visibleProducts.length" class="shelf-more">
            还有 {{ filteredProducts.length - visibleProducts.length }} 件，输入关键字继续筛
          </div>
        </div>
        <div v-else class="shelf-empty">
          <p>货架还是空的</p>
          <p class="se-sub">点「上架商品」一件件添，或用「批量导入」贴一张表格</p>
        </div>
      </div>

      <!-- 右：当前商品明细 -->
      <div v-if="cur" class="detail">
        <div class="detail-head">
          <div class="dh-left">
            <span class="dh-name">{{ cur.name }}</span>
            <span class="dh-tags">
              <em v-if="cur.cat" class="dh-tag">{{ cur.cat }}</em>
              <em v-if="cur.price" class="dh-tag dh-price">{{ cur.price }}</em>
            </span>
            <span v-if="cur.note" class="dh-note">{{ cur.note }}</span>
          </div>
          <div class="dh-ops">
            <el-button size="small" text @click="openEdit(cur)">编辑</el-button>
            <el-button size="small" text type="danger" @click="delProduct(cur)">删除</el-button>
          </div>
        </div>

        <!-- 口碑条：正 / 中 / 负 三段比例 -->
        <div class="verdict">
          <div class="vd-bar">
            <span class="vd-pos" :style="{ flexGrow: s.pos }"></span>
            <span class="vd-neu" :style="{ flexGrow: s.neu }"></span>
            <span class="vd-neg" :style="{ flexGrow: s.neg }"></span>
          </div>
          <div class="vd-legend">
            <span class="lg lg-pos">好 {{ s.pos }}</span>
            <span class="lg lg-neu">中 {{ s.neu }}</span>
            <span class="lg lg-neg">差 {{ s.neg }}</span>
            <span class="lg lg-avg">
              均分 <b :style="{ color: scoreColor(s.avg) }">{{ s.scanned ? s.avg.toFixed(1) : '—' }}</b>
            </span>
          </div>
        </div>

        <!-- 单个商品扫描进度 -->
        <div v-if="curScanning" class="dv-prog">
          <el-progress :percentage="pct(cur.id)" :stroke-width="6" :show-text="false" />
          <span class="dv-pt">{{ metaOf(cur.id).scanned }} / {{ metaOf(cur.id).total }}</span>
        </div>

        <!-- 上架评论 -->
        <div class="add-row">
          <el-input v-model="newText" type="textarea" :rows="2" resize="none" maxlength="2000"
                    :placeholder="'粘贴一条评论，回车即加入「' + cur.name + '」'" class="add-input"
                    @keydown.enter.exact.prevent="addOne" />
          <div class="add-ops">
            <el-button size="default" :loading="adding" @click="addOne">加入</el-button>
            <el-button size="default" @click="openBulk">批量贴评论</el-button>
          </div>
        </div>

        <div class="rv-head">
          <span class="rh-label">// 评 论 栈</span>
          <el-radio-group v-model="rvFilter" size="small">
            <el-radio-button value="all">全部 {{ reviews.length }}</el-radio-button>
            <el-radio-button value="pending">待扫 {{ pendingCount }}</el-radio-button>
            <el-radio-button value="scanned">已扫 {{ reviews.length - pendingCount }}</el-radio-button>
          </el-radio-group>
        </div>

        <div v-if="shownReviews.length" class="rv-list">
          <div v-for="r in shownReviews" :key="r.id" class="rv-item" :class="'ri-' + typeOf(r)">
            <span class="rv-mark"></span>
            <span class="rv-text" :title="r.text">{{ r.text }}</span>
            <span v-if="r.sentiment" class="rv-badge" :style="{ '--b': scoreColor(r.sentiment.score) }">
              {{ r.sentiment.label }} <b>{{ r.sentiment.score }}</b>
            </span>
            <span v-else class="rv-badge rv-none">待扫</span>
            <span class="rv-ops">
              <el-button link size="small" @click="editReview(r)">改</el-button>
              <el-button link size="small" type="danger" @click="delReview(r)">删</el-button>
            </span>
          </div>
          <div v-if="shownReviews.length > SHOW_LIMIT" class="rv-more">
            仅显示前 {{ SHOW_LIMIT }} 条（共 {{ shownReviews.length }} 条），可用筛选或导出查看全部
          </div>
        </div>
        <div v-else class="rv-empty">
          {{ reviews.length ? '这个筛选下没有评论' : '还没有评论 —— 粘一条进来，或点「批量贴评论」一次贴多条' }}
        </div>
      </div>

      <!-- 未选商品 -->
      <div v-else class="detail detail-empty">
        <div class="de-inner">
          <span class="de-glyph">品</span>
          <p class="de-main">{{ products.length ? '从左边挑一件商品' : '先上架一件商品' }}</p>
          <p class="de-sub">
            {{ products.length
              ? '选中后可以挂评论、单独扫描，也可以一键扫全库待扫评论'
              : '商品库存在本机浏览器里，扫描结果会同时写进存照楼，可在那里筛选「商品 · 批量」' }}
          </p>
        </div>
      </div>
    </div>

    <!-- ===== 上架 / 编辑商品 ===== -->
    <el-dialog v-model="shelveVis" :title="editing ? '编 辑 商 品' : '上 架 商 品'" width="460px"
               append-to-body class="gdb-dialog">
      <el-form label-width="64px" label-position="left" @submit.prevent>
        <el-form-item label="商品名" required>
          <el-input v-model="form.name" maxlength="60" show-word-limit placeholder="例如：星芒 X30 智能手机" />
        </el-form-item>
        <el-form-item label="分类">
          <el-input v-model="form.cat" maxlength="20" placeholder="例如：数码 / 音频 / 家居">
            <template #append>
              <el-dropdown trigger="click" @command="v => (form.cat = v)">
                <span class="pick-btn">常用</span>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item v-for="c in CAT_HINTS" :key="c" :command="c">{{ c }}</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </template>
          </el-input>
        </el-form-item>
        <el-form-item label="价格">
          <el-input v-model="form.price" maxlength="20" placeholder="例如：¥2999（可不填）" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.note" maxlength="200" type="textarea" :rows="2" resize="none"
                    placeholder="规格 / 批次 / 采集渠道，可不填" />
        </el-form-item>
        <el-form-item v-if="!editing" label="首条评论">
          <el-input v-model="form.first" maxlength="2000" type="textarea" :rows="2" resize="none"
                    placeholder="可顺手贴第一条评论，也可以稍后批量贴" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="shelveVis = false">取消</el-button>
        <el-button type="primary" :loading="shelving" @click="submitShelve">{{ editing ? '保存' : '上架' }}</el-button>
      </template>
    </el-dialog>

    <!-- ===== 批量贴评论 ===== -->
    <el-dialog v-model="bulkVis" title="批 量 贴 评 论" width="560px" append-to-body class="gdb-dialog">
      <p class="bulk-tip">
        每行一条，加入「<b>{{ cur ? cur.name : '' }}</b>」。相邻空行自动忽略，
        与已有评论完全相同的会被跳过（避免同一份数据贴两遍）。
      </p>
      <el-input v-model="bulkText" type="textarea" :rows="9" resize="none" class="bulk-area"
                placeholder="屏幕很细腻，续航也顶得住&#10;用了一天就自动关机，客服让我寄回检测&#10;……" />
      <div class="bulk-foot">
        <span>已识别 <b>{{ bulkLines.length }}</b> 条</span>
        <span v-if="bulkDup"> · 其中 {{ bulkDup }} 条与现有重复</span>
        <span class="bf-room">还能再放 {{ room }} 条</span>
      </div>
      <template #footer>
        <el-button @click="bulkVis = false">取消</el-button>
        <el-button type="primary" :loading="bulkSaving" :disabled="!bulkLines.length" @click="submitBulk">
          加入 {{ bulkLines.length }} 条
        </el-button>
      </template>
    </el-dialog>

    <!-- ===== 批量上架（CSV）===== -->
    <el-dialog v-model="csvVis" title="批 量 上 架" width="620px" append-to-body class="gdb-dialog">
      <p class="bulk-tip">
        一行一个商品一节，支持表头 <code>商品名, 分类, 价格, 评论</code>；
        同一商品名可出现在多行，评论会自动归到同一件商品下。认不出表头时按「第一列商品名、最后一列评论」处理。
      </p>
      <el-input v-model="csvText" type="textarea" :rows="10" resize="none" class="bulk-area"
                placeholder="商品名,分类,价格,评论&#10;星芒 X30,数码,¥2999,屏幕很细腻，续航也顶得住&#10;星芒 X30,数码,¥2999,用了一天就自动关机&#10;云雀 Pro,音频,¥399,降噪超出预期" />
      <div class="csv-ops">
        <el-button size="small" text @click="fillCsvTemplate">填入示例</el-button>
        <el-button size="small" text @click="csvText = exportProductsCsv()">用现有清单当模板</el-button>
        <span class="csv-note">也可以直接「批量导入」选择 .csv 文件</span>
      </div>
      <template #footer>
        <el-button @click="csvVis = false">取消</el-button>
        <el-button type="primary" :loading="csvSaving" :disabled="!csvText.trim()" @click="submitCsv">
          开始上架
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  Plus, Upload, Download, ArrowDown, Search, MagicStick, Aim
} from '@element-plus/icons-vue'
import request from '../utils/request'
import {
  products, db, productStats, overview, MAX_REVIEWS,
  addProduct, updateProduct, removeProduct,
  addReviews, updateReviewText, removeReview, saveSentiment,
  reviewsOf, productById, exportProductsCsv, exportReviewsCsv, exportJson,
  importReviewsCsv, importJson, downloadText, flushNow
} from '../utils/productStore'

/** 柜头读数：全库商品数 / 评论数 / 已扫 / 待扫 */
const ov = overview

/* 常用分类：只是给上架表单省打字，不限制自由输入 */
const CAT_HINTS = ['数码', '音频', '家居', '美妆', '服饰', '食品', '母婴', '图书', '运动', '其他']

const SHOW_LIMIT = 300            // 单商品最多渲染 300 条评论，再多靠筛选/导出
const visibleProducts = computed(() => filteredProducts.value.slice(0, 80))

/* ---------------- 选中与搜索 ---------------- */
const q = ref('')
const selectedId = ref('')
const filteredProducts = computed(() => {
  const k = q.value.trim().toLowerCase()
  if (!k) return products.value
  return products.value.filter(p =>
    p.name.toLowerCase().includes(k) || (p.cat || '').toLowerCase().includes(k))
})
const cur = computed(() => (selectedId.value ? productById(selectedId.value) : null))
const reviews = computed(() => (selectedId.value ? reviewsOf(selectedId.value) : []))

function selectProduct(id) { selectedId.value = id }

/* 首次有商品时自动选中第一件，省一次点击 */
/* 首次有商品时自动选中第一件，省一次点击。
   ⚠️ 必须 deep：watch 一个 computed 返回的数组，只有数组引用变了才触发，
   而增减商品用的都是 push/splice —— 引用没变，回调永不执行，右侧明细会一直空着。 */
watch(products, (list) => {
  if (!selectedId.value && list.length) selectedId.value = list[0].id
}, { immediate: true, deep: true })
/* 当前商品被删/被筛掉时，回到第一件，避免右侧悬空 */
watch(filteredProducts, (list) => {
  if (!selectedId.value) return
  if (list.length && !list.some(p => p.id === selectedId.value)) selectedId.value = list[0].id
})

/* ---------------- 读数 ---------------- */
function metaOf(id) {
  return productStats.value.get(id) || { total: 0, scanned: 0, pos: 0, neu: 0, neg: 0, avg: 0 }
}
const s = computed(() => metaOf(selectedId.value))
function pct(id) {
  const m = metaOf(id)
  return m.total ? Math.round((m.scanned / m.total) * 100) : 0
}
function ringStyle(id) {
  const v = pct(id)
  return { '--p': v, '--c': v === 100 ? 'var(--jade)' : 'var(--gold-1)' }
}
function typeOf(r) {
  return r.sentiment ? r.sentiment.type : 9
}
function scoreColor(v) {
  if (v > 0.05) return 'var(--pos)'
  if (v < -0.05) return 'var(--neg)'
  return 'var(--neu)'
}

/* ---------------- 评论筛选 ---------------- */
const rvFilter = ref('all')
const pendingCount = computed(() => reviews.value.filter(r => !r.sentiment).length)
const shownReviews = computed(() => {
  const list = rvFilter.value === 'pending'
    ? reviews.value.filter(r => !r.sentiment)
    : rvFilter.value === 'scanned'
      ? reviews.value.filter(r => r.sentiment)
      : reviews.value
  return list.slice(0, SHOW_LIMIT)
})
/* 换商品时重置筛选，否则会看到「全部 0 条」的假空 */
watch(selectedId, () => { rvFilter.value = 'all' })

/* ---------------- 商品上架 / 编辑 ---------------- */
const shelveVis = ref(false)
const shelving = ref(false)
const editing = ref(null)
const form = ref({ name: '', cat: '', price: '', note: '', first: '' })

function openShelve() {
  editing.value = null
  form.value = { name: '', cat: '', price: '', note: '', first: '' }
  shelveVis.value = true
}
function openEdit(p) {
  editing.value = p
  form.value = { name: p.name, cat: p.cat, price: p.price, note: p.note, first: '' }
  shelveVis.value = true
}
function submitShelve() {
  const f = form.value
  if (!f.name.trim()) { ElMessage.warning('商品名不能为空'); return }
  shelving.value = true
  try {
    if (editing.value) {
      const r = updateProduct(editing.value.id, { name: f.name, cat: f.cat, price: f.price, note: f.note })
      if (!r.ok) { ElMessage.error(r.error); return }
      ElMessage.success('已保存')
    } else {
      const r = addProduct({ name: f.name, cat: f.cat, price: f.price, note: f.note })
      if (!r.ok) { ElMessage.error(r.error); return }
      if (f.first.trim()) addReviews(r.id, f.first.split(/\r?\n/))
      selectedId.value = r.id
      // 300ms 内连续上架多件时只提示最后一件，避免刷屏
      ElMessage.success(`「${f.name.trim()}」已上架`)
    }
    shelveVis.value = false
  } finally {
    shelving.value = false
  }
}
async function delProduct(p) {
  try {
    await ElMessageBox.confirm(
      `将删除「${p.name}」及其 ${metaOf(p.id).total} 条评论（含已扫描结果）。存照楼里已落库的记录不受影响。`,
      '删除商品', { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' })
  } catch (e) { return }
  const r = removeProduct(p.id)
  if (!r.ok) { ElMessage.error(r.error); return }
  if (selectedId.value === p.id) selectedId.value = products.value.length ? products.value[0].id : ''
  ElMessage.success(`已删除「${r.name}」`)
}
async function clearAll() {
  try {
    await ElMessageBox.confirm(
      '将清空本机商品库里的全部商品与评论（不含存照楼已落库记录）。建议先导出一份 JSON 备份。',
      '清空商品库', { type: 'warning', confirmButtonText: '全部清空', cancelButtonText: '取消' })
  } catch (e) { return }
  db.products.splice(0, db.products.length)
  db.reviews.splice(0, db.reviews.length)
  selectedId.value = ''
  ElMessage.success('商品库已清空')
}

/* ---------------- 评论增改删 ---------------- */
const newText = ref('')
const adding = ref(false)
/* 顺手加入就扫：默认关。一次贴几十条时不该每条都发请求，
   扫描统一由「扫描当前商品 / 全库待扫」按钮发起，进度才看得清。 */
const scanByDefault = false
async function addOne() {
  const t = newText.value.trim()
  if (!t) { ElMessage.warning('先写一条评论'); return }
  if (!cur.value) return
  adding.value = true
  try {
    const r = addReviews(cur.value.id, [t])
    if (!r.added) {
      ElMessage.warning(r.dup ? '这条评论已经在了' : (r.error || '没有加入任何评论'))
      return
    }
    newText.value = ''
    if (scanByDefault) {
      const added = reviewsOf(cur.value.id).find(x => x.text === t && !x.sentiment)
      if (added) await scanReviews(cur.value, [added])
    }
  } finally {
    adding.value = false
  }
}

async function editReview(r) {
  let v
  try {
    const res = await ElMessageBox.prompt('修改后原判定会作废，需重新扫描。', '改 评 论', {
      inputValue: r.text, inputType: 'textarea',
      inputValidator: (x) => (!!x && x.trim().length <= 2000) || '1-2000 字',
      confirmButtonText: '保存', cancelButtonText: '取消'
    })
    v = res.value
  } catch (e) { return }
  const out = updateReviewText(r.id, v)
  if (!out.ok) ElMessage.error(out.error)
}
function delReview(r) { removeReview(r.id) }

/* ---------------- 批量贴评论 ---------------- */
const bulkVis = ref(false)
const bulkText = ref('')
const bulkSaving = ref(false)
const bulkLines = computed(() => bulkText.value.split(/\r?\n/).map(x => x.trim()).filter(Boolean))
const room = computed(() => Math.max(0, MAX_REVIEWS - db.reviews.length))
const bulkDup = computed(() => {
  const exist = new Set(reviews.value.map(r => r.text))
  return bulkLines.value.filter(t => exist.has(t)).length
})
function openBulk() {
  bulkText.value = ''
  bulkVis.value = true
}
function submitBulk() {
  if (!cur.value) return
  bulkSaving.value = true
  try {
    const r = addReviews(cur.value.id, bulkLines.value)
    if (!r.ok && !r.added) { ElMessage.error(r.error || '没有加入任何评论'); return }
    const bits = [`加入 ${r.added} 条`]
    if (r.dup) bits.push(`跳过重复 ${r.dup} 条`)
    if (r.invalid) bits.push(`空行 ${r.invalid} 条`)
    ElMessage.success(bits.join(' · '))
    if (r.error) ElMessage.warning(r.error)
    bulkVis.value = false
  } finally {
    bulkSaving.value = false
  }
}

/* ---------------- 扫描：核心动作 ---------------- */
const scanning = ref(false)
const scanDone = ref(0)
const scanTotal = ref(0)
const scanTargetName = ref('')
const curScanningId = ref('')
const curScanning = computed(() => !!curScanningId.value && curScanningId.value === selectedId.value)
const scanPct = computed(() => (scanTotal.value ? Math.round((scanDone.value / scanTotal.value) * 100) : 0))
let stopFlag = false
function stopScan() { stopFlag = true }

/**
 * 逐条调 /analysis/analyze 并把结果写回本地。
 * - 串行：一次一条，后端单条分析是同步算的，并发多了反而挤（与聚议堂同策略）
 * - 单条失败只计数，不中断整批；401 直接停（拦截器已清登录态并跳登录）
 * - category 固定 product，source 记 batch：商品库扫描属于「整批扫描评论」，
 *   存照楼按来源筛选时能跟单条分析区分开
 */
async function scanReviews(product, list) {
  if (scanning.value) { ElMessage.warning('已有扫描在进行中'); return }
  const queue = (list && list.length ? list : reviewsOf(product.id)).filter(r => r.text)
  if (!queue.length) { ElMessage.info('这件商品下还没有可扫的评论'); return }
  stopFlag = false
  scanning.value = true
  curScanningId.value = product.id
  scanTargetName.value = product.name
  scanDone.value = 0
  scanTotal.value = queue.length
  let ok = 0
  let fail = 0
  try {
    for (const r of queue) {
      if (stopFlag) break
      // 扫描期间评论可能被删（本地单例，同步修改），删了就跳过
      if (!db.reviews.some(x => x.id === r.id)) { scanDone.value++; continue }
      try {
        const res = await request.post('/analysis/analyze', {
          content: r.text, category: 'product', source: 'batch'
        })
        if (res.code === 200 && res.data) {
          saveSentiment(r.id, res.data)
          ok++
        } else {
          fail++
        }
      } catch (e) {
        fail++
        // 401 拦截器已跳登录，继续扫只会刷一串报错
        if (e && e.response && e.response.status === 401) break
      }
      scanDone.value++
    }
  } finally {
    scanning.value = false
    curScanningId.value = ''
    scanTargetName.value = ''
    flushNow()          // 扫描结果必须立刻落盘，别等防抖窗口
  }
  const bits = [`扫描完成：${ok} 条成功`]
  if (fail) bits.push(`${fail} 条失败`)
  if (stopFlag) bits.push('（已手动停止）')
  if (fail) ElMessage.warning(bits.join(' · '))
  else ElMessage.success(bits.join(' · '))
}

/** 只扫未扫过的评论（已扫的不重复调用，省接口也省记录） */
function scanCurrent() {
  if (!cur.value) return
  const pending = reviewsOf(cur.value.id).filter(r => !r.sentiment)
  if (!pending.length) { ElMessage.info('这件商品的评论都扫过了'); return }
  scanReviews(cur.value, pending)
}
function openScan() { scanCurrent() }

/** 全库待扫：跨商品依次扫，进度按总条数算 */
async function scanAll() {
  const all = db.reviews.filter(r => !r.sentiment)
  if (!all.length) { ElMessage.info('全库都不存在待扫评论'); return }
  if (scanning.value) { ElMessage.warning('已有扫描在进行中'); return }
  stopFlag = false
  scanning.value = true
  scanTargetName.value = '全库'
  scanDone.value = 0
  scanTotal.value = all.length
  let ok = 0
  let fail = 0
  try {
    for (const r of all) {
      if (stopFlag) break
      if (!db.reviews.some(x => x.id === r.id)) { scanDone.value++; continue }
      try {
        const res = await request.post('/analysis/analyze', {
          content: r.text, category: 'product', source: 'batch'
        })
        if (res.code === 200 && res.data) { saveSentiment(r.id, res.data); ok++ } else fail++
      } catch (e) {
        fail++
        if (e && e.response && e.response.status === 401) break
      }
      scanDone.value++
    }
  } finally {
    scanning.value = false
    scanTargetName.value = ''
    flushNow()
  }
  const bits = [`全库扫描完成：${ok} 条成功`]
  if (fail) bits.push(`${fail} 条失败`)
  if (stopFlag) bits.push('（已手动停止）')
  if (fail) ElMessage.warning(bits.join(' · '))
  else ElMessage.success(bits.join(' · '))
}

/* ---------------- 导入 / 导出 ---------------- */
const fileRef = ref(null)
const importing = ref(false)
const importMode = ref('csv')     // csv | json，只影响 accept 过滤

function pickFile() {
  importMode.value = 'csv'
  fileRef.value && fileRef.value.click()
}
async function onFile(e) {
  const f = e.target && e.target.files && e.target.files[0]
  if (e.target) e.target.value = ''      // 清空，否则选同一文件不再触发 change
  if (!f) return
  if (f.size > 6 * 1024 * 1024) { ElMessage.warning('文件超过 6MB，请先拆分'); return }
  importing.value = true
  try {
    const text = await f.text()
    if (/\.json$/i.test(f.name)) {
      const r = importJson(text)
      if (!r.ok) { ElMessage.error(r.error); return }
      selectedId.value = products.value.length ? products.value[0].id : ''
      ElMessage.success(`已导入 ${r.products} 件商品 · ${r.reviews} 条评论`)
      return
    }
    const r = importReviewsCsv(text)
    if (!r.ok) { ElMessage.error(r.error); return }
    if (!r.reviews && !r.products) { ElMessage.warning('文件里没有识别出商品和评论，检查一下表头'); return }
    if (products.value.length && !selectedId.value) selectedId.value = products.value[0].id
    ElMessage.success(`新增 ${r.products} 件商品 · ${r.reviews} 条评论` + (r.skipped ? ` · 跳过 ${r.skipped} 行` : ''))
  } finally {
    importing.value = false
  }
}

function stamp() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
}
function onExport(cmd) {
  flushNow()
  if (cmd === 'csv') {
    downloadText(`商品库-清单-${stamp()}.csv`, exportProductsCsv())
    ElMessage.success('已导出商品清单')
  } else if (cmd === 'rcsv') {
    downloadText(`商品库-评论-${stamp()}.csv`, exportReviewsCsv(selectedId.value || ''))
    ElMessage.success('已导出评论')
  } else if (cmd === 'json') {
    downloadText(`商品库-备份-${stamp()}.json`, exportJson(), 'application/json')
    ElMessage.success('已导出整库备份')
  }
}

/* ---------------- 批量上架（对话框） ---------------- */
const csvVis = ref(false)
const csvText = ref('')
const csvSaving = ref(false)
function openCsv() {
  csvText.value = ''
  csvVis.value = true
}
function fillCsvTemplate() {
  csvText.value = [
    '商品名,分类,价格,评论',
    '星芒 X30,数码,¥2999,屏幕很细腻，续航也顶得住，很满意',
    '星芒 X30,数码,¥2999,刚买完第二天就降价三百，还不给价保',
    '云雀 Pro,音频,¥399,降噪效果超出预期，地铁上几乎听不到杂音',
    '云雀 Pro,音频,¥399,左耳总是断连，走两步就卡一下',
    '素棉家居服,服饰,¥129,面料很软，洗了两次也没变形',
    '素棉家居服,服饰,¥129,颜色跟图片差挺多，退了'
  ].join('\n')
}
function submitCsv() {
  csvSaving.value = true
  try {
    const r = importReviewsCsv(csvText.value)
    if (!r.ok) { ElMessage.error(r.error); return }
    if (!r.reviews && !r.products) { ElMessage.warning('没有识别出商品和评论，检查一下格式'); return }
    ElMessage.success(`新增 ${r.products} 件商品 · ${r.reviews} 条评论` + (r.skipped ? ` · 跳过 ${r.skipped} 行` : ''))
    if (products.value.length) selectedId.value = products.value[0].id
    csvVis.value = false
  } finally {
    csvSaving.value = false
  }
}
/* 打开导入模式：供「上架 / 批量上架」按钮之外的入口调用 */
defineExpose({ openCsv, openShelve, selectProduct })
</script>

<style scoped>
/* ===== 柜头 ===== */
.goods-db {
  margin-top: 18px;
  padding: 18px 20px 20px;
  border-radius: 4px;
  border: 1px solid var(--border);
  background: var(--panel-2);
  backdrop-filter: blur(10px);
}
.gdb-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  padding-bottom: 12px;
  border-bottom: 1px dashed rgba(184, 134, 11, 0.24);
}
.gdb-title { display: flex; align-items: center; gap: 11px; min-width: 0; }
.gdb-glyph {
  flex: 0 0 auto;
  width: 34px; height: 34px;
  display: flex; align-items: center; justify-content: center;
  font-family: var(--font-serif);
  font-size: 17px;
  color: var(--gold-3);
  background: var(--ink-1);
  border: 1px solid var(--border-strong);
  border-radius: 3px;
}
.gdb-words { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.gdb-name { font-size: 14px; font-weight: 700; letter-spacing: 3px; color: var(--text-1); }
.gdb-sub { font-size: 12px; letter-spacing: 1px; color: var(--text-3); font-family: var(--font-num); }
.gdb-readout { display: flex; gap: 18px; flex-wrap: wrap; }
.ro-item { display: flex; align-items: baseline; gap: 6px; font-family: var(--font-num); }
.ro-item i { font-style: normal; font-size: 12px; letter-spacing: 1px; color: var(--text-3); }
.ro-item b { font-size: 16px; color: var(--text-1); }
.ro-ok { color: var(--jade) !important; }
.ro-warn { color: var(--vermilion) !important; }

.gdb-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 12px;
}
.tb-danger { color: var(--vermilion) !important; }
.file-hidden { display: none; }
.gdb-toolbar :deep(.el-button + .el-button) { margin-left: 0; }

/* 扫描进度 */
.gdb-prog { margin-top: 12px; }
.gp-head { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; font-family: var(--font-num); }
.gp-label { font-size: 12px; letter-spacing: 3px; color: var(--gold-3); }
.gp-text { font-size: 12.5px; color: var(--text-3); }
.gp-text em { font-style: normal; color: var(--text-2); }

/* ===== 两栏 ===== */
.gdb-body {
  display: grid;
  grid-template-columns: 258px minmax(0, 1fr);
  gap: 16px;
  margin-top: 16px;
  align-items: start;
}
/* ---------------- 左：货架 ---------------- */
.shelf {
  border: 1px solid var(--border);
  border-radius: 3px;
  background: var(--panel-2);
  padding: 12px;
}
.shelf-head {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 9px;
}
.sh-label { font-size: 12px; letter-spacing: 1px; color: var(--text-3); font-family: var(--font-num); }
.sh-count { font-size: 12px; color: var(--gold-3); font-family: var(--font-num); }
.shelf-list {
  margin-top: 9px;
  max-height: 372px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding-right: 3px;
  scrollbar-width: thin;
}
.shelf-list::-webkit-scrollbar { width: 5px; }
.shelf-list::-webkit-scrollbar-thumb { background: rgba(184, 134, 11, 0.3); border-radius: 3px; }
.shelf-item {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  text-align: left;
  padding: 7px 9px;
  font-family: inherit;
  cursor: pointer;
  border: 1px solid rgba(184, 134, 11, 0.18);
  border-left: 2px solid rgba(184, 134, 11, 0.3);
  border-radius: 0 3px 3px 0;
  background: var(--panel-2);
  transition: background 0.16s ease, border-color 0.16s ease, transform 0.16s ease;
}
.shelf-item:hover {
  background: var(--panel);
  border-left-color: var(--gold-2);
  transform: translateX(2px);
}
.shelf-item:focus-visible { outline: 2px solid var(--gold-2); outline-offset: 1px; }
.shelf-item.active {
  background: linear-gradient(90deg, rgba(201, 153, 47, 0.16), rgba(255, 253, 246, 0.5));
  border-color: rgba(184, 134, 11, 0.42);
  border-left-color: var(--gold-1);
}
.si-glyph {
  flex: 0 0 auto;
  width: 24px; height: 24px;
  display: flex; align-items: center; justify-content: center;
  font-family: var(--font-serif);
  font-size: 13px;
  color: var(--gold-3);
  background: var(--ink-1);
  border: 1px solid rgba(184, 134, 11, 0.28);
  border-radius: 2px;
}
.si-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.si-name {
  font-size: 13.5px; font-weight: 600; color: var(--text-1);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.si-meta { display: flex; align-items: center; gap: 6px; font-family: var(--font-num); }
.si-meta em { font-style: normal; font-size: 12px; color: var(--text-3); letter-spacing: 0.5px; }
.si-cat {
  color: var(--gold-3) !important;
  border: 1px solid color-mix(in srgb, var(--gold-1) 34%, transparent);
  border-radius: 2px;
  padding: 0 4px;
}
/* 扫描率环：用 conic-gradient 画，不需要额外 SVG */
.si-ring {
  --p: 0;
  --c: var(--gold-1);
  flex: 0 0 auto;
  width: 30px; height: 30px;
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  background: conic-gradient(var(--c) calc(var(--p) * 1%), rgba(184, 134, 11, 0.16) 0);
  position: relative;
}
.si-ring::after {
  content: '';
  position: absolute; inset: 3px;
  border-radius: 50%;
  background: var(--ink-0);
}
.sr-t {
  position: relative;
  z-index: 1;
  font-family: var(--font-num);
  font-size: 12px;
  color: var(--text-2);
}
.shelf-more, .shelf-empty {
  font-size: 12px;
  color: var(--text-3);
  text-align: center;
  padding: 10px 4px 2px;
  line-height: 1.7;
}
.shelf-empty p { margin: 0; }
.se-sub { margin-top: 4px !important; font-size: 12px; color: var(--text-3); }

/* ---------------- 右：明细 ---------------- */
.detail {
  border: 1px solid var(--border);
  border-radius: 3px;
  background: var(--panel-2);
  padding: 14px 16px 16px;
  min-height: 320px;
}
.detail-head {
  display: flex; align-items: flex-start; justify-content: space-between;
  gap: 12px; flex-wrap: wrap;
}
.dh-left { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-width: 0; }
.dh-name { font-size: 15px; font-weight: 700; color: var(--text-1); letter-spacing: 0.5px; }
.dh-tags { display: flex; gap: 6px; }
.dh-tag {
  font-style: normal;
  font-size: 12px;
  letter-spacing: 1px;
  color: var(--gold-3);
  border: 1px solid color-mix(in srgb, var(--gold-1) 34%, transparent);
  background: color-mix(in srgb, var(--gold-1) 8%, transparent);
  border-radius: 2px;
  padding: 1px 6px;
}
.dh-price { color: var(--vermilion); border-color: color-mix(in srgb, var(--vermilion) 30%, transparent); }
.dh-note { width: 100%; font-size: 12.5px; color: var(--text-3); }
.dh-ops { display: flex; gap: 2px; flex: 0 0 auto; }

/* 口碑条：三段按数量比例伸缩，全为 0 时呈现一条空轨 */
.verdict { margin-top: 11px; }
.vd-bar {
  display: flex;
  height: 8px;
  border-radius: 4px;
  overflow: hidden;
  background: rgba(184, 134, 11, 0.14);
}
.vd-pos, .vd-neu, .vd-neg { flex-basis: 0; flex-grow: 0; transition: flex-grow 0.3s ease; }
.vd-pos { background: var(--pos); }
.vd-neu { background: var(--neu); }
.vd-neg { background: var(--neg); }
.vd-legend {
  display: flex; gap: 14px; flex-wrap: wrap;
  margin-top: 7px;
  font-family: var(--font-num);
  font-size: 12px;
}
.lg { color: var(--text-3); }
.lg-pos { color: var(--pos); }
.lg-neu { color: var(--neu); }
.lg-neg { color: var(--neg); }
.lg-avg { margin-left: auto; }
.lg-avg b { font-size: 13px; }

.dv-prog { display: flex; align-items: center; gap: 10px; margin-top: 10px; }
.dv-prog :deep(.el-progress) { flex: 1; }
.dv-pt { font-family: var(--font-num); font-size: 12px; color: var(--text-3); flex: 0 0 auto; }

/* 上架评论 */
.add-row { margin-top: 12px; display: flex; gap: 8px; align-items: stretch; }
.add-input { flex: 1; }
.add-input :deep(.el-textarea__inner) { font-size: 13.5px; line-height: 1.6; }
.add-ops { display: flex; flex-direction: column; gap: 6px; flex: 0 0 auto; }
.add-ops :deep(.el-button + .el-button) { margin-left: 0; }

.rv-head {
  display: flex; align-items: center; justify-content: space-between;
  gap: 10px; flex-wrap: wrap;
  margin-top: 14px; padding-top: 11px;
  border-top: 1px dashed rgba(184, 134, 11, 0.22);
}
.rh-label { font-size: 12px; letter-spacing: 1px; color: var(--text-3); font-family: var(--font-num); }
.rv-list {
  margin-top: 9px;
  max-height: 330px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-right: 4px;
  scrollbar-width: thin;
}
.rv-list::-webkit-scrollbar { width: 5px; }
.rv-list::-webkit-scrollbar-thumb { background: rgba(184, 134, 11, 0.3); border-radius: 3px; }
.rv-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 9px;
  border-left: 2px solid rgba(184, 134, 11, 0.28);
  background: var(--panel-2);
  border-radius: 0 3px 3px 0;
}
.rv-item:hover { background: var(--panel); }
.rv-mark {
  flex: 0 0 auto;
  width: 6px; height: 6px;
  border-radius: 50%;
  background: rgba(125, 101, 64, 0.28);
}
.ri-1 .rv-mark { background: var(--pos); box-shadow: 0 0 7px var(--pos); }
.ri-0 .rv-mark { background: var(--neu); box-shadow: 0 0 7px var(--neu); }
.ri--1 .rv-mark { background: var(--neg); box-shadow: 0 0 7px var(--neg); }
.rv-text {
  flex: 1; min-width: 0;
  font-size: 13.5px;
  line-height: 1.5;
  color: var(--text-2);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.ri-1 .rv-text, .ri-0 .rv-text, .ri--1 .rv-text { color: var(--text-1); }
.rv-badge {
  --b: var(--gold-1);
  flex: 0 0 auto;
  font-size: 12px;
  letter-spacing: 0.5px;
  color: var(--b);
  border: 1px solid color-mix(in srgb, var(--b) 40%, transparent);
  background: color-mix(in srgb, var(--b) 10%, transparent);
  border-radius: 2px;
  padding: 1px 6px;
  font-family: var(--font-num);
}
.rv-badge b { font-weight: 700; }
.rv-none { color: var(--text-3); border-color: rgba(125, 101, 64, 0.24); background: transparent; }
.rv-ops { flex: 0 0 auto; display: flex; gap: 0; opacity: 0; transition: opacity 0.15s ease; }
.rv-item:hover .rv-ops, .rv-item:focus-within .rv-ops { opacity: 1; }
.rv-ops :deep(.el-button + .el-button) { margin-left: 4px; }
.rv-more, .rv-empty {
  font-size: 12px;
  color: var(--text-3);
  text-align: center;
  padding: 10px 4px;
  line-height: 1.7;
}
.detail-empty { display: flex; align-items: center; justify-content: center; }
.de-inner { text-align: center; padding: 20px 10px; }
.de-glyph {
  display: inline-flex; align-items: center; justify-content: center;
  width: 52px; height: 52px;
  font-family: var(--font-serif);
  font-size: 24px;
  color: var(--gold-3);
  border: 1px dashed rgba(184, 134, 11, 0.34);
  border-radius: 3px;
}
.de-main { margin-top: 12px; font-size: 13px; letter-spacing: 2px; color: var(--text-1); }
.de-sub { margin-top: 6px; font-size: 12.5px; line-height: 1.8; color: var(--text-3); max-width: 300px; }

/* ===== 对话框 ===== */
.bulk-tip {
  font-size: 13px;
  line-height: 1.8;
  color: var(--text-2);
  margin-bottom: 10px;
}
.bulk-tip code {
  font-family: var(--font-num);
  background: rgba(184, 134, 11, 0.1);
  border: 1px solid rgba(184, 134, 11, 0.22);
  border-radius: 2px;
  padding: 0 4px;
}
.bulk-area :deep(.el-textarea__inner) { font-size: 13.5px; line-height: 1.7; }
.bulk-foot, .csv-ops {
  display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
  margin-top: 8px;
  font-family: var(--font-num);
  font-size: 12px;
  color: var(--text-3);
}
.bulk-foot b { color: var(--gold-3); }
.bf-room { margin-left: auto; }
.csv-note { margin-left: auto; font-size: 12px; }
.pick-btn { cursor: pointer; font-size: 13px; color: var(--gold-3); }

/* ===== 响应式 ===== */
@media (max-width: 1180px) {
  .gdb-body { grid-template-columns: minmax(0, 1fr); }
  .shelf-list { max-height: 240px; }
}
@media (max-width: 820px) {
  .gdb-readout { gap: 12px; }
  .gdb-toolbar :deep(.el-button) { flex: 1 1 auto; }
  .add-row { flex-direction: column; }
  .add-ops { flex-direction: row; }
  .rv-ops { opacity: 1; }
}
@media (max-width: 640px) {
  .goods-db { padding: 14px 12px 16px; }
  .gdb-name { font-size: 13px; letter-spacing: 2px; }
  .ro-item b { font-size: 15px; }
  .gdb-body { gap: 12px; }
  .shelf { padding: 10px; }
  .detail { padding: 12px; }
  .dh-name { font-size: 14px; }
  /* 手机上评论正文允许两行截断，单行太浪费（宽度只剩 ~300） */
  .rv-text {
    white-space: normal;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }
  .rv-list { max-height: 420px; }
  .rv-ops { opacity: 1; }
  .lg-avg { margin-left: 0; }
}
</style>
