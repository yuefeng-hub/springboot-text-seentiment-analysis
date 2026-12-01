<template>
  <div class="analyze-page">
    <!-- 页面标题 -->
    <div class="cyber-page-head">
      <div>
        <div class="cyber-page-title">析 言 台</div>
        <div class="cyber-page-sub">观其言 · 察其情 —— 词典引擎实时判定情感倾向</div>
      </div>
      <span class="page-status">
        <span class="page-status-dot"></span> 灵 枢 就 绪
      </span>
    </div>

    <!-- ===== 分析对象：个人情感 / 商品分析 ===== -->
    <div class="cat-row">
      <button v-for="c in CATEGORY_LIST" :key="c.id" type="button"
              class="cat-card" :class="{ active: cat === c.id }"
              :style="{ '--cat-accent': c.accent }"
              :aria-pressed="cat === c.id"
              @click="switchCategory(c.id)">
        <span class="cc-glyph">{{ c.glyph }}</span>
        <span class="cc-body">
          <span class="cc-name">{{ c.name }}</span>
          <span class="cc-sub">{{ c.sub }}</span>
        </span>
        <span class="cc-check" aria-hidden="true"><el-icon><Select /></el-icon></span>
      </button>
    </div>

    <!-- 分屏控制台 -->
    <div class="console-grid">
      <!-- 左：输入终端 -->
      <div class="cyber-panel input-panel">
        <div class="panel-head">
          <div class="head-icon">
            <el-icon><EditPen /></el-icon>
          </div>
          <div class="head-text">
            <div class="head-title">落 笔 处</div>
            <div class="head-sub">{{ curCat.hint }}</div>
          </div>
          <span class="panel-tag">输入</span>
        </div>
        <div class="term-body">
          <div class="term-line">
            <span class="term-prompt">&gt;</span>
            <span class="term-label">宣 纸</span>
          </div>
          <el-input v-model="text" type="textarea" :rows="6" maxlength="2000" show-word-limit
                    resize="none" class="text-input"
                    :placeholder="curCat.placeholder" />
          <div class="term-scanline"></div>
        </div>
        <!-- 商品分析：仿真商品与评论，点一条即填即析 -->
        <div v-if="cat === 'product'" class="sample-rack">
          <div class="rack-head">
            <span class="rack-label">// 样 品 架</span>
            <span class="rack-hint">点 评 论 即 析</span>
          </div>
          <div class="goods-row">
            <button v-for="g in SAMPLE_GOODS" :key="g.id" type="button"
                    class="goods-chip" :class="{ active: g.id === activeGoods }"
                    :aria-pressed="g.id === activeGoods"
                    @click="switchGoods(g.id)">
              <span class="gc-name">{{ g.name }}</span>
              <span class="gc-cat">{{ g.cat }}</span>
            </button>
          </div>
          <div class="review-list">
            <button v-for="r in curGoods.reviews" :key="r.id" type="button"
                    class="review-item"
                    :class="{ active: r.id === activeSample, done: analyzedIds.includes(r.id) }"
                    :title="r.text"
                    @click="pickSample(r.id, r.text)">
              <span class="ri-mark"></span>
              <span class="ri-text">{{ r.text }}</span>
              <span class="ri-act">析</span>
            </button>
          </div>
          <div class="rack-foot">
            <span class="rf-goods">{{ curGoods.full }} · {{ curGoods.price }}</span>
            <span class="rf-done">本组已析 {{ curDoneCount }} / {{ curGoods.reviews.length }}</span>
          </div>
          <!-- 商品库：批量上架 + 整批扫描评论。样品架只够演示，真活在这下面 -->
          <div class="shelf-entry">
            <span class="se-label">// 商 品 库</span>
            <span class="se-readout">
              已上架 <b>{{ dbCount.products }}</b> 件 · 评论 <b>{{ dbCount.reviews }}</b> 条 · 待扫
              <b :class="{ 'se-warn': dbCount.reviews - dbCount.scanned > 0 }">{{ dbCount.reviews - dbCount.scanned }}</b>
            </span>
            <div class="se-ops">
              <el-button size="small" class="se-toggle"
                         :aria-expanded="shelfOpened"
                         :title="shelfOpened ? '收起商品库' : '展开商品库'"
                         @click="toggleShelf">
                <el-icon class="se-caret" :class="{ open: shelfOpened }"><ArrowDown /></el-icon>
                {{ shelfOpened ? '收起' : '商品库' }}
              </el-button>
              <el-button size="small" text @click="goShelf('csv')">
                <el-icon style="margin-right:4px;"><DocumentCopy /></el-icon>批量上架
              </el-button>
            </div>
          </div>
          <!-- 商品库面板：v-if 挂在「展开过」上，没打开过就不渲染（省一次本地库读取） -->
          <ProductShelf v-if="shelfOpened" ref="shelfRef" />
        </div>
        <!-- 个人情感：心事笺，点一条即填即析 -->
        <div v-else class="sample-rack">
          <div class="rack-head">
            <span class="rack-label">// 心 事 笺</span>
            <span class="rack-hint">点 一 条 即 析</span>
          </div>
          <div class="review-list">
            <button v-for="m in MOOD_SAMPLES" :key="m.id" type="button"
                    class="review-item mood-item"
                    :class="{ active: m.id === activeSample, done: analyzedIds.includes(m.id) }"
                    :title="m.text"
                    @click="pickSample(m.id, m.text)">
              <span class="ri-mark"></span>
              <span class="mi-mood">{{ m.mood }}</span>
              <span class="ri-text">{{ m.text }}</span>
              <span class="ri-act">析</span>
            </button>
          </div>
          <div class="rack-foot">
            <span class="rf-goods">心 事 笺 · 六 笺</span>
            <span class="rf-done">本组已析 {{ moodDoneCount }} / {{ MOOD_SAMPLES.length }}</span>
          </div>
        </div>
        <div class="actions">
          <el-button type="primary" size="large" class="analyze-btn" :loading="loading" @click="handleAnalyze">
            <el-icon style="margin-right:6px;"><MagicStick /></el-icon>开始分析
          </el-button>
          <el-button size="large" @click="reset">清空</el-button>
          <span class="engine-readout">
            <span class="er-label">灵 枢</span>
            <span class="er-val">词典法 v1.0</span>
          </span>
        </div>
      </div>
      <!-- 右：结果全息投影台 -->
      <div class="holo-panel" :class="{ 'has-result': !!result }">
        <div v-if="result" class="result-body" :class="'r-' + result.sentimentType">
          <div class="holo-top">
            <span class="ht-left">
              <span class="holo-tag">批 语</span>
              <span class="holo-cat" :style="{ '--cat-accent': curCat.accent }">
                {{ curCat.glyph }} · {{ curCat.name }}
              </span>
            </span>
            <span class="holo-id">#{{ resultId }}</span>
          </div>
          <!-- 情绪图标 + 得分圆环并排成一组判词：得分原来只有一条 10px 横条，
               数值得回头去找小字；改成一圈会自己「长出来」的环，一眼就能读数 -->
          <div class="result-hero">
            <div class="result-icon-ring">
              <svg v-if="result.sentimentType === 1" viewBox="0 0 48 48" width="52" height="52" fill="none">
                <path d="M6 26l8-11 8 0 0-6c0-4 2-5 6-5l4 0 2 5 8 5 2 0c2 0 4 2 4 4l0 10-12 0-3 9c-1 2-3 4-6 4l-9 0c-2 0-4-2-4-4l0-11z" fill="#3f9e78"/>
              </svg>
              <svg v-else-if="result.sentimentType === -1" viewBox="0 0 48 48" width="52" height="52" fill="none">
                <path d="M6 22l8 11 8 0 0 6c0 4 2 5 6 5l4 0 2-5 8-5 2 0c2 0 4-2 4-4l0-10-12 0-3-9c-1-2-3-4-6-4l-9 0c-2 0-4 2-4 4l0 11z" fill="#c9302b"/>
              </svg>
              <svg v-else viewBox="0 0 48 48" width="52" height="52" fill="none">
                <rect x="6" y="12" width="36" height="24" rx="8" fill="#a8700a"/>
                <circle cx="17" cy="24" r="3" fill="#4a3418"/>
                <circle cx="31" cy="24" r="3" fill="#4a3418"/>
              </svg>
            </div>
            <!-- :key 绑 resultId —— 每次研判换一个 id，环随之重建，生长动画才会重播 -->
            <ScoreRing :key="resultId" :score="result.score" :size="isMobile ? 90 : 108" />
          </div>
          <div class="result-label" :style="{ color: metaColor, textShadow: '0 0 24px ' + metaColor }">
            {{ result.sentimentLabel }}
          </div>
          <div class="result-meta">
            <span class="meta-item"><i>置信度</i><b>{{ Math.round(result.confidence * 100) }}%</b></span>
            <span class="engine-badge">{{ result.engineType === 'dictionary' ? '词典引擎' : result.engineType }}</span>
          </div>
          <div v-if="result.keywords && result.keywords.length" class="keywords">
            <span class="kw-label">命中情感词</span>
            <el-tag v-for="k in result.keywords" :key="k" size="small" class="kw-tag" effect="light">
              {{ k }}
            </el-tag>
          </div>
          <div class="result-text">“{{ result.text }}”</div>
          <!-- 商品口碑拆解：单条判词之外，把当前商品已扫评论的分布摆出来，
               一眼能看出这条属于多数意见还是少数意见 -->
          <div v-if="cat === 'product' && goodsVerdict.scanned" class="holo-more">
            <div class="hm-head">
              <span>// 口碑拆解 · {{ goodsVerdict.name }}</span>
              <span><b>{{ goodsVerdict.scanned }}</b> 条已扫</span>
            </div>
            <div class="hm-bar">
              <span class="hm-pos" :style="{ flexGrow: goodsVerdict.pos }"></span>
              <span class="hm-neu" :style="{ flexGrow: goodsVerdict.neu }"></span>
              <span class="hm-neg" :style="{ flexGrow: goodsVerdict.neg }"></span>
            </div>
            <div class="hm-legend">
              <span class="l-pos">好 {{ goodsVerdict.pos }}</span>
              <span class="l-neu">中 {{ goodsVerdict.neu }}</span>
              <span class="l-neg">差 {{ goodsVerdict.neg }}</span>
              <span class="l-avg">
                均分 {{ goodsVerdict.avg }} · 本次{{ result.sentimentType === 1 ? '好于' : result.sentimentType === -1 ? '低于' : '持平于' }}均值
              </span>
            </div>
          </div>
          <!-- 有结果：把判词带去解语轩，追问与疏导 -->
          <button type="button" class="result-ask" @click="askAI">
            <el-icon class="ra-icon"><ChatLineSquare /></el-icon>
            <span class="ra-text">意犹未尽？带着这份判词去问 AI 助手</span>
            <el-icon class="ra-arrow"><Promotion /></el-icon>
          </button>
        </div>
        <!-- 空状态：全息占位 + 留白处的 AI 助手引导 -->
        <div v-else class="empty">
          <div class="empty-cross">
            <span class="cross-h"></span>
            <span class="cross-v"></span>
            <el-icon class="empty-icon"><ChatLineSquare /></el-icon>
          </div>
          <p class="empty-main">静 候 落 笔</p>
          <p class="empty-sub">在左侧输入文本，点击「开始分析」，全息结果将在此投影</p>
          <!-- AI 助手引导卡：占住空态最大的那块留白，给「 Analysed 之后去哪」一个明确去处 -->
          <div class="ai-guide">
            <div class="ag-rule"><span></span><i>AI 助 手</i><span></span></div>
            <div class="ag-body">
              <div class="ag-badge"><el-icon><ChatLineSquare /></el-icon></div>
              <div class="ag-name">沈知微 · 解语轩</div>
              <div class="ag-desc">意犹未尽？把这段文字交给 AI 助手，继续追问与疏导</div>
              <button type="button" class="ag-btn" @click="askAI">
                <el-icon><Promotion /></el-icon>
                <span>{{ aiDraft || text.trim() ? '带着文字去问诊' : '去解语轩聊聊' }}</span>
              </button>
              <div class="ag-cred">私人专属 AI 咨询师 · 非医疗建议</div>
            </div>
          </div>
          <div class="empty-scan"></div>
        </div>
      </div>
    </div>
  </div>
</template>
<script setup>
import { ref, computed, nextTick, defineAsyncComponent } from 'vue'
import { ElMessage } from 'element-plus'
// 图标逐个显式引入：main.js 不再全量注册图标，模板里用到哪个就得 import 哪个
import { Select, EditPen, MagicStick, ChatLineSquare, DocumentCopy, ArrowDown, Promotion } from '@element-plus/icons-vue'
import request from '../utils/request'
import SAMPLE_GOODS, { MOOD_SAMPLES } from '../utils/sampleReviews'
import { CATEGORY_LIST, categoryMeta } from '../utils/categories'
import { isMobile } from '../utils/viewport'
import { setChatDraft } from '../utils/chatDraft'
import { goSection } from '../utils/sectionNav'
import { overview as dbCount, productStats, products } from '../utils/productStore'
import ScoreRing from '../components/ScoreRing.vue'
/* 商品库面板按需挂载：它自己会引 productStore 与一整块样式，
   只在商品分析下用过才值得加载（析言台是首屏章节，不能背别人的体积）。 */
const ProductShelf = defineAsyncComponent(() => import('./ProductShelf.vue'))
const text = ref('')
const loading = ref(false)
const result = ref(null)
const resultId = computed(() => result.value ? String(Date.now()).slice(-6) : '----')
/* ---------- 分析对象分类：personal 个人情感 / product 商品分析 ---------- */
const cat = ref(CATEGORY_LIST[0].id)
const curCat = computed(() => categoryMeta(cat.value))
/** 切分类必须清掉文本与结果 —— 否则商品评论会被记到「个人情感」名下 */
function switchCategory(id) {
  if (id === cat.value) return
  cat.value = id
  text.value = ''
  result.value = null
  activeSample.value = ''
  ElMessage.info(`已切到「${categoryMeta(id).name}」`)
}
/* ---------- 两类示例：商品评论 / 心事笺 ---------- */
const activeGoods = ref(SAMPLE_GOODS[0].id)
const activeSample = ref('')         // 当前选中的示例 id（评论或心事共用一个状态）
const analyzedIds = ref([])          // 已析过的示例 id，给出视觉回执
const curGoods = computed(() => SAMPLE_GOODS.find(g => g.id === activeGoods.value) || SAMPLE_GOODS[0])
const curDoneCount = computed(() => curGoods.value.reviews.filter(r => analyzedIds.value.includes(r.id)).length)
const moodDoneCount = computed(() => MOOD_SAMPLES.filter(m => analyzedIds.value.includes(m.id)).length)
function switchGoods(id) {
  if (id === activeGoods.value) return
  activeGoods.value = id
  activeSample.value = ''            // 换商品后取消上一条的选中态
}
/** 点示例 = 填入 + 立即分析（不必再点「开始分析」） */
async function pickSample(id, content) {
  activeSample.value = id
  text.value = content
  const ok = await handleAnalyze()
  if (ok && !analyzedIds.value.includes(id)) analyzedIds.value.push(id)
  // 窄屏下单列堆叠，结果在下方，送一程视线
  if (window.matchMedia('(max-width: 1180px)').matches) {
    await nextTick()
    document.querySelector('.holo-panel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }
}

/* 口碑拆解取「商品库里评论最多的一件」—— 析言台这一栏没有商品选择器的概念，
   展示全库最有说服力的那批数据，比随机挑一件更稳。没有商品时整块不渲染。 */
const goodsVerdict = computed(() => {
  let best = null
  let bestTotal = -1
  products.value.forEach((p) => {
    const m = productStats.value.get(p.id)
    if (m && m.scanned > bestTotal) { best = p; bestTotal = m.scanned }
  })
  if (!best) return { name: '', scanned: 0, pos: 0, neu: 0, neg: 0, avg: '—' }
  const m = productStats.value.get(best.id)
  return {
    name: best.name,
    scanned: m.scanned,
    pos: m.pos,
    neu: m.neu,
    neg: m.neg,
    avg: m.scanned ? m.avg.toFixed(1) : '—'
  }
})

/* ---------- 商品库入口 ----------
 * 商品库是折在样品架下面的整块面板，入口钮就是开合闸：
 *   第一次点 = 展开（此时才挂载，省一次本地库读取与一块 CSS）
 *   再点一次 = 收起（组件卸载，不进 DOM；数据在 localStorage 单例里，不会丢）
 * 「批量上架」是另一条路：确保展开后直接把导入对话框弹出来，一次点击到达目标动作。
 * ⚠️ 以前主钮绑的是 goShelf('shelve')，第二次点是重新打开「上架商品」弹窗，
 *    用户要的是收起 —— 开关和动作不要挤在同一个按钮上。 */
const shelfOpened = ref(false)
const shelfRef = ref(null)
async function toggleShelf() {
  shelfOpened.value = !shelfOpened.value
  await nextTick()
  // 收起时面板高度归零，视线会「跳跃」，把入口条重新送回视野
  document.querySelector('.shelf-entry')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
}
async function goShelf(action) {
  shelfOpened.value = true
  await nextTick()
  if (action === 'csv') shelfRef.value?.openCsv?.()
  else shelfRef.value?.openShelve?.()
  // 面板展开会把页面撑高，把它送进视野，否则用户以为按钮没反应
  await nextTick()
  document.querySelector('.goods-db')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}
const meta = {
  1: { color: '#3f9e78', border: 'rgba(79, 178, 134,0.45)' },
  0: { color: '#a8700a', border: 'rgba(168, 112, 10, 0.45)' },
  '-1': { color: '#c9302b', border: 'rgba(217, 58, 53,0.45)' }
}
const metaColor = computed(() => (meta[result.value ? result.value.sentimentType : 0] || meta[0]).color)
/* 得分环已抽成 components/ScoreRing.vue，这里只留判词配色 */
// 连点样品时会有多个请求在飞，用序号把过期响应丢掉，避免结果错位
let reqSeq = 0
async function handleAnalyze() {
  if (!text.value.trim()) {
    ElMessage.warning('请输入要分析的文本')
    return false
  }
  const my = ++reqSeq
  loading.value = true
  try {
    const res = await request.post('/analysis/analyze', { content: text.value, category: cat.value })
    if (my !== reqSeq) return false        // 已被后来的请求取代
    if (res.code === 200) {
      result.value = res.data
      return true
    }
    ElMessage.error(res.message)
    return false
  } finally {
    if (my === reqSeq) loading.value = false
  }
}
function reset() {
  text.value = ''
  result.value = null
  activeSample.value = ''
}
/* ---------- AI 助手引导（析言台 → 解语轩）----------
 * 把当前文本与判词拼成一段「开场白」，交给解语轩输入栏（不自动发送，留给用户补充），
 * 再滚到解语轩。链路与观心阁「带着结果去问诊」一致：setChatDraft + goSection。
 * 空态时若还没分析，只带原文；有判词时把倾向/得分/命中词一并写进去，省得重新描述。 */
const aiDraft = computed(() => {
  const raw = text.value.trim()
  if (!raw) return ''
  const head = `我有一段文字想请你帮我细看：“${raw}”。`
  if (!result.value) return `${head}你能帮我分析其中的情绪，并给一些疏导建议吗？`
  const r = result.value
  const kw = r.keywords && r.keywords.length ? `命中情感词：${r.keywords.slice(0, 8).join('、')}。` : ''
  return `${head}系统判它为「${r.sentimentLabel}」（得分 ${r.score}，置信度 ${Math.round((r.confidence || 0) * 100)}%），${kw}请你结合这些再帮我深入看看，并给一些疏导建议。`
})
function askAI() {
  const draft = aiDraft.value
  if (draft) setChatDraft(draft, '析言台')
  // 没输入文字时是纯跳转（「去解语轩聊聊」），不写草稿，免得解语轩弹一条空提示
  goSection('chat')
}
</script>
<style scoped>
.analyze-page { max-width: 1360px; margin: 0 auto; }
.cyber-page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}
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
  background: #3f9e78;
  box-shadow: 0 0 8px #3f9e78;
  animation: dotPulse 1.5s ease-in-out infinite;
}
@keyframes dotPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }
/* ===== 分析对象（个人情感 / 商品分析） ===== */
.cat-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}
.cat-card {
  --cat-accent: var(--gold-1);
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  text-align: left;
  font-family: inherit;
  cursor: pointer;
  border-radius: 4px;
  border: 1px solid var(--border);
  background: var(--panel-2);
  transition: border-color 0.18s ease, box-shadow 0.18s ease, background 0.18s ease;
}
.cat-card:hover { border-color: var(--border-strong); box-shadow: 0 0 14px var(--glow); }
.cat-card:focus-visible { outline: 2px solid var(--cat-accent); outline-offset: 1px; }
.cat-card.active {
  border-color: var(--cat-accent);
  background: linear-gradient(160deg, color-mix(in srgb, var(--cat-accent) 14%, transparent), var(--panel-2));
  box-shadow: 0 0 16px color-mix(in srgb, var(--cat-accent) 30%, transparent);
}
.cc-glyph {
  flex: 0 0 auto;
  width: 38px; height: 38px;
  display: flex; align-items: center; justify-content: center;
  font-family: var(--font-serif);
  font-size: 19px;
  color: var(--text-3);
  background: var(--ink-0);
  border: 1px solid var(--border);
  border-radius: 3px;
  transition: color 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
}
.cat-card.active .cc-glyph {
  color: var(--cat-accent);
  border-color: var(--cat-accent);
  box-shadow: 0 0 12px color-mix(in srgb, var(--cat-accent) 35%, transparent);
}
.cc-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.cc-name {
  font-size: 14.5px; font-weight: 700;
  color: var(--text-2); letter-spacing: 1px;
  transition: color 0.18s ease;
}
.cat-card.active .cc-name { color: var(--text-1); }
.cc-sub { font-size: 12px; letter-spacing: 1px; color: var(--text-2); font-family: var(--font-num); }
.cc-check {
  flex: 0 0 auto;
  font-size: 15px;
  color: var(--cat-accent);
  opacity: 0;
  transform: scale(0.7);
  transition: opacity 0.18s ease, transform 0.18s ease;
}
.cat-card.active .cc-check { opacity: 1; transform: scale(1); }
/* ===== 分屏 ===== */
/* minmax(0,1fr) 不能省：裸 1fr 的最小值是内容的 min-content，
   左栏内容一撑就把右栏压扁（曾出现 624px / 86px 的畸形列宽）。 */
.console-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 22px;
  align-items: stretch;   /* 左栏加了样品架后会变高，右栏跟着拉平 */
}
/* ===== 左：输入面板 ===== */
.input-panel { padding: 22px 24px; position: relative; }
.panel-head { display: flex; align-items: center; gap: 14px; margin-bottom: 16px; }
.head-icon {
  width: 46px; height: 46px; border-radius: 3px;
  background: linear-gradient(160deg, rgba(184, 134, 11, 0.26), rgba(138, 43, 30, 0.3));
  border: 1px solid rgba(201, 153, 47, 0.5);
  color: #d4b45c; font-size: 22px;
  display: flex; align-items: center; justify-content: center;
  text-shadow: 0 0 12px rgba(201, 153, 47, 0.7);
  box-shadow: 0 0 16px rgba(184, 134, 11, 0.28), inset 0 0 16px rgba(184, 134, 11, 0.12);
  animation: headGlow 3.2s ease-in-out infinite;
}
@keyframes headGlow {
  0%, 100% { box-shadow: 0 0 16px rgba(184, 134, 11, 0.28), inset 0 0 16px rgba(184, 134, 11, 0.12); }
  50% { box-shadow: 0 0 28px rgba(201, 153, 47, 0.5), inset 0 0 20px rgba(184, 134, 11, 0.18); }
}
.head-text { flex: 1; }
.head-title { font-size: 17px; font-weight: 700; color: var(--text-1); letter-spacing: 0.5px; }
.head-sub { font-size: 13px; color: var(--cyber-text-dim); margin-top: 3px; font-family: var(--font-num); letter-spacing: 1px; }
.panel-tag {
  font-size: 12px;
  letter-spacing: 3px;
  color: #c09a2c;
  border: 1px solid rgba(201, 153, 47, 0.4);
  border-radius: 4px;
  padding: 4px 12px;
  box-shadow: 0 0 10px rgba(201, 153, 47, 0.25);
}
.term-body { position: relative; }
.term-line {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-family: var(--font-num);
  font-size: 12px;
  letter-spacing: 1px;
}
.term-prompt { color: #c09a2c; text-shadow: 0 0 8px rgba(201, 153, 47, 0.7); }
.term-label { color: rgba(201, 153, 47, 0.55); }
.text-input :deep(.el-textarea__inner) {
  font-size: 14.5px;
  line-height: 1.7;
  padding: 14px 16px;
  font-family: var(--font-sans);
}
.term-scanline {
  position: absolute;
  left: 0; right: 0; bottom: 0;
  height: 2px;
  background: linear-gradient(90deg, transparent, #c09a2c, transparent);
  opacity: 0.7;
  animation: termScan 2.4s ease-in-out infinite;
}
@keyframes termScan {
  0%, 100% { transform: translateX(-100%); opacity: 0; }
  50% { opacity: 0.8; }
  0%, 100% { opacity: 0; }
}
/* ===== 样品架 ===== */
.sample-rack {
  margin: 14px 0 4px;
  padding-top: 13px;
  border-top: 1px dashed rgba(201, 153, 47, 0.28);
}
.rack-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}
.rack-label { font-size: 13px; color: var(--text-3); font-family: var(--font-num); letter-spacing: 1px; }
.rack-hint { font-size: 12px; letter-spacing: 3px; color: rgba(192, 154, 44, 0.78); }
/* 商品 chips —— 横向滚动，避免换行吃掉高度 */
.goods-row {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 6px;
  scrollbar-width: thin;
}
.goods-row::-webkit-scrollbar { height: 4px; }
.goods-row::-webkit-scrollbar-track { background: transparent; }
.goods-row::-webkit-scrollbar-thumb { background: rgba(184, 134, 11, 0.32); border-radius: 2px; }
.goods-chip {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
  padding: 6px 12px;
  background: var(--panel-2);
  border: 1px solid var(--border);
  border-radius: 3px;
  cursor: pointer;
  font-family: inherit;
  white-space: nowrap;
  transition: background 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
}
.goods-chip:hover { border-color: var(--border-strong); box-shadow: 0 0 10px var(--glow); }
.goods-chip:focus-visible { outline: 2px solid var(--gold-2); outline-offset: 1px; }
.goods-chip.active {
  background: linear-gradient(160deg, rgba(201, 153, 47, 0.2), rgba(184, 134, 11, 0.08));
  border-color: var(--gold-1);
  box-shadow: 0 0 12px var(--glow);
}
.gc-name { font-size: 13.5px; font-weight: 700; color: var(--text-1); }
.goods-chip.active .gc-name { color: var(--gold-3); }
.gc-cat { font-size: 12px; letter-spacing: 1px; color: var(--text-3); }
/* 评论列表 —— 高度刚好容下 6 条，一眼看全整组样本，更多时内滚 */
.review-list {
  margin-top: 10px;
  max-height: 232px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding-right: 4px;
  scrollbar-width: thin;
}
.review-list::-webkit-scrollbar { width: 5px; }
.review-list::-webkit-scrollbar-track { background: transparent; }
.review-list::-webkit-scrollbar-thumb { background: rgba(184, 134, 11, 0.32); border-radius: 3px; }
.review-item {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  text-align: left;
  padding: 6px 10px;
  background: color-mix(in srgb, var(--panel-2) 80%, transparent);
  border: 1px solid var(--border);
  border-left: 2px solid rgba(184, 134, 11, 0.3);
  border-radius: 0 3px 3px 0;
  cursor: pointer;
  font-family: inherit;
  transition: background 0.16s ease, border-color 0.16s ease, transform 0.16s ease;
}
.review-item:hover {
  background: var(--panel);
  border-left-color: var(--gold-2);
  transform: translateX(2px);
}
.review-item:focus-visible { outline: 2px solid var(--gold-2); outline-offset: 1px; }
.review-item:focus-visible .ri-act { opacity: 1; }
.review-item.active {
  background: linear-gradient(90deg, color-mix(in srgb, var(--gold-1) 18%, transparent), var(--panel-2));
  border-color: rgba(184, 134, 11, 0.42);
  border-left-color: var(--gold-1);
}
.ri-mark {
  flex: 0 0 auto;
  width: 6px; height: 6px;
  border-radius: 50%;
  background: rgba(125, 101, 64, 0.3);
  transition: background 0.2s ease, box-shadow 0.2s ease;
}
.review-item.active .ri-mark { background: var(--gold-1); box-shadow: 0 0 8px var(--gold-1); }
.review-item.done .ri-mark { background: var(--jade); box-shadow: 0 0 8px rgba(63, 158, 120, 0.75); }
.ri-text {
  flex: 1;
  font-size: 13.5px;
  line-height: 1.5;
  color: var(--text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.review-item.active .ri-text { color: var(--text-1); }
.review-item.done .ri-text { color: var(--text-3); }
.ri-act {
  flex: 0 0 auto;
  font-size: 12px;
  letter-spacing: 1px;
  color: rgba(192, 154, 44, 0.75);
  border: 1px solid rgba(201, 153, 47, 0.32);
  border-radius: 2px;
  padding: 1px 5px;
  opacity: 0;
  transition: opacity 0.16s ease;
}
.review-item:hover .ri-act,
.review-item.active .ri-act { opacity: 1; }
.rack-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 9px;
  font-family: var(--font-num);
  font-size: 12px;
  letter-spacing: 0.5px;
  color: var(--text-3);
}
.rf-goods { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rf-done { flex: 0 0 auto; color: rgba(63, 158, 120, 0.85); }
/* ===== 商品库入口条（折在样品架下沿） ===== */
.shelf-entry {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 11px;
  padding: 8px 11px;
  border: 1px dashed rgba(184, 134, 11, 0.32);
  border-radius: 3px;
  background: color-mix(in srgb, var(--panel-2) 70%, transparent);
}
.se-label { font-size: 12px; letter-spacing: 1px; color: var(--text-3); font-family: var(--font-num); }
.se-readout { font-size: 12.5px; color: var(--text-2); font-family: var(--font-num); }
.se-readout b { color: var(--text-1); font-weight: 700; }
.se-readout .se-warn { color: var(--vermilion); }
.se-ops { margin-left: auto; display: flex; gap: 6px; align-items: center; }
.se-ops :deep(.el-button + .el-button) { margin-left: 0; }
/* 开合闸：箭头在展开时转 180°，配合文案「收起 / 商品库」把状态说清楚，
   不用只靠面板在不在来猜 */
.se-toggle :deep(.el-icon) { margin-right: 4px; }
.se-caret { transition: transform 0.22s ease; }
.se-caret.open { transform: rotate(180deg); }
/* ===== 结果台：商品分析下的口碑拆解 ===== */
.holo-more { width: 100%; margin-top: 14px; }
.hm-head {
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  font-family: var(--font-num);
  font-size: 12px;
  letter-spacing: 1px;
  color: var(--text-3);
  padding-bottom: 6px;
  border-bottom: 1px dashed rgba(184, 134, 11, 0.24);
}
.hm-head b { color: var(--text-1); font-size: 13px; }
.hm-bar {
  display: flex; height: 7px; border-radius: 4px; overflow: hidden;
  background: rgba(184, 134, 11, 0.14);
  margin: 8px 0 6px;
}
.hm-bar span { flex-basis: 0; }
.hm-pos { background: var(--pos); }
.hm-neu { background: var(--neu); }
.hm-neg { background: var(--neg); }
.hm-legend { display: flex; gap: 12px; flex-wrap: wrap; font-family: var(--font-num); font-size: 12px; }
.hm-legend .l-pos { color: var(--pos); }
.hm-legend .l-neu { color: var(--neu); }
.hm-legend .l-neg { color: var(--neg); }
.hm-legend .l-avg { margin-left: auto; color: var(--text-3); }
/* 心事笺：句子比评论长，小标签固定在左侧，正文照样单行截断 */
.mood-item .mi-mood {
  flex: 0 0 auto;
  font-size: 12px;
  letter-spacing: 1px;
  color: var(--jade);
  border: 1px solid color-mix(in srgb, var(--jade) 45%, transparent);
  background: color-mix(in srgb, var(--jade) 10%, transparent);
  border-radius: 2px;
  padding: 1px 6px;
}
.actions { margin-top: 8px; display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.analyze-btn {
  border-radius: 4px;
  padding: 0 30px;
  letter-spacing: 2px;
  font-weight: 600;
}
.engine-readout {
  margin-left: auto;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  font-family: var(--font-num);
}
.er-label { font-size: 12px; letter-spacing: 2px; color: var(--text-3); }
.er-val { font-size: 13px; color: #c09a2c; text-shadow: 0 0 8px rgba(201, 153, 47, 0.5); }
/* ===== 右：全息投影台 ===== */
/* ⚠️ 2026-11-17：这块原来是写死的浅米色渐变（rgba(252,246,232,.7)），
   墨夜主题下会在整页深色中间浮出一大块刺眼的浅板 —— 内页最重的一处割裂。
   改成跟随主题的面板（--panel / --border），内部文字也全部换成 --text-* 令牌：
   浅色主题得到宣纸白，墨夜主题得到深色玻璃，一套样式两种结果。 */
.holo-panel {
  position: relative;
  min-height: 480px;
  display: flex;
  flex-direction: column;
  border-radius: 14px;
  border: 1px dashed var(--border-strong);
  background: var(--panel);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  box-shadow: inset 0 0 40px rgba(201, 153, 47, 0.05);
  overflow: hidden;
}
.holo-panel::before {
  content: '';
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(var(--border) 1px, transparent 1px),
    linear-gradient(90deg, var(--border) 1px, transparent 1px);
  background-size: 26px 26px;
  opacity: 0.45;
  pointer-events: none;
}
.holo-panel.has-result {
  border-style: solid;
  border-color: var(--result-border, rgba(201, 153, 47, 0.4));
}
.result-body {
  position: relative;
  z-index: 1;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 30px 26px;
}
/* 批语抬头压在面板顶部，正文才能整体竖直居中 */
.holo-top {
  position: absolute;
  top: 28px;
  left: 26px;
  right: 26px;
  display: flex;
  justify-content: space-between;
  font-family: var(--font-num);
  font-size: 12px;
  letter-spacing: 2px;
}
.holo-tag {
  color: #c09a2c;
  border: 1px solid rgba(201, 153, 47, 0.4);
  padding: 3px 10px;
  border-radius: 4px;
  box-shadow: 0 0 10px rgba(201, 153, 47, 0.25);
}
.ht-left { display: flex; align-items: center; gap: 8px; }
/* 结果归属哪一类，直接在批语旁标出来，避免切分类后误读 */
.holo-cat {
  --cat-accent: var(--gold-1);
  font-size: 12px;
  letter-spacing: 1px;
  color: var(--cat-accent);
  border: 1px solid color-mix(in srgb, var(--cat-accent) 42%, transparent);
  background: color-mix(in srgb, var(--cat-accent) 10%, transparent);
  padding: 3px 10px;
  border-radius: 4px;
}
.holo-id { color: var(--text-3); }
.r-1 { --result-border: rgba(63, 158, 120, 0.5); }
.r-0 { --result-border: rgba(168, 112, 10, 0.5); }
.r--1 { --result-border: rgba(201, 48, 43, 0.5); }
.result-icon-ring {
  width: 96px; height: 96px;
  display: flex; align-items: center; justify-content: center;
  border-radius: 50%;
  position: relative;
  background: var(--panel-2);
}
.result-icon-ring::before {
  content: '';
  position: absolute; inset: -9px;
  border-radius: 50%;
  border: 2px dashed currentColor;
  opacity: 0.5;
  animation: spin 14s linear infinite;
}
.result-icon-ring::after {
  content: '';
  position: absolute; inset: -14px;
  border-radius: 50%;
  border: 1px solid currentColor;
  opacity: 0.2;
  animation: spin 22s linear infinite reverse;
}
@keyframes spin { to { transform: rotate(360deg); } }
.r-1 .result-icon-ring { color: #3f9e78; box-shadow: 0 0 30px rgba(63, 158, 120, 0.45); border: 1px solid rgba(79, 178, 134,0.6); }
.r-0 .result-icon-ring { color: #a8700a; box-shadow: 0 0 30px rgba(168, 112, 10, 0.45); border: 1px solid rgba(168, 112, 10, 0.6); }
.r--1 .result-icon-ring { color: #c9302b; box-shadow: 0 0 30px rgba(201, 48, 43, 0.45); border: 1px solid rgba(217, 58, 53,0.6); }
.result-label {
  font-size: 34px;
  font-weight: 800;
  letter-spacing: 4px;
  margin-top: 20px;
}
.result-meta { display: flex; gap: 26px; margin-top: 14px; flex-wrap: wrap; align-items: center; justify-content: center; }
.meta-item { display: flex; align-items: baseline; gap: 6px; font-size: 13px; color: var(--cyber-text-dim); }
.meta-item i { font-style: normal; }
.meta-item b { font-size: 19px; color: var(--text-1); }
.engine-badge {
  font-size: 12px; letter-spacing: 1px;
  color: #c09a2c;
  background: rgba(201, 153, 47, 0.12);
  border: 1px solid rgba(201, 153, 47, 0.4);
  padding: 3px 12px; border-radius: 4px;
  box-shadow: 0 0 8px rgba(201, 153, 47, 0.25);
}
/* ===== 判词组：情绪图标 + 得分圆环 ===== */
.result-hero { display: flex; align-items: center; justify-content: center; gap: 30px; }
.keywords { margin-top: 16px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: center; max-width: 100%; }
/* 命中词超长时兜住，别把面板顶破（真实关键词一般很短，这是防御） */
.keywords :deep(.el-tag) { max-width: 100%; overflow: hidden; }
.keywords :deep(.el-tag__content) {
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.kw-label { font-size: 13px; color: var(--cyber-text-dim); }
.result-text {
  margin-top: 16px;
  width: 100%;
  font-size: 14px;
  color: var(--text-2);
  line-height: 1.85;
  background: var(--panel-2);
  border-left: 2px solid var(--gold-1);
  border-radius: 0 10px 10px 0;
  padding: 12px 16px;
}
/* ===== 空状态 ===== */
.empty {
  position: relative;
  z-index: 1;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 30px;
  text-align: center;
}
.empty-cross {
  position: relative;
  width: 96px; height: 96px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.cross-h, .cross-v {
  position: absolute;
  background: rgba(201, 153, 47, 0.25);
  box-shadow: 0 0 12px rgba(201, 153, 47, 0.2);
}
.cross-h { width: 100%; height: 1px; }
.cross-v { width: 1px; height: 100%; }
.empty-icon {
  font-size: 40px;
  color: rgba(201, 153, 47, 0.6);
  filter: drop-shadow(0 0 14px rgba(201, 153, 47, 0.5));
  animation: floaty 3s ease-in-out infinite;
}
@keyframes floaty {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-8px); }
}
.empty-main {
  margin-top: 22px;
  font-family: var(--font-num);
  font-size: 15px;
  letter-spacing: 4px;
  /* 空态文字原来用浅金 #c09a2c，落在近白纸底上对比度只有 2.6:1，几乎看不见 */
  color: var(--el-color-primary);
  text-shadow: 0 0 14px rgba(201, 153, 47, 0.6);
}
.empty-sub {
  margin-top: 10px;
  font-size: 14px;
  color: var(--text-2);
  max-width: 280px;
  line-height: 1.85;
}
.empty-scan {
  position: absolute;
  left: 0; right: 0; bottom: 0;
  height: 2px;
  background: linear-gradient(90deg, transparent, rgba(201, 153, 47, 0.6), transparent);
  animation: emptyScan 3s ease-in-out infinite;
}
/* 用 bottom 走位，面板高度由内容/拉伸决定时扫描线仍然走满全程 */
@keyframes emptyScan {
  0% { bottom: 0; opacity: 0; }
  50% { opacity: 0.85; }
  100% { bottom: 100%; opacity: 0; }
}
/* ===== AI 助手引导（留白处）=====
 * 2026-11-17：全息台已改为跟随主题（--panel），这块也从「浅底专用深墨」
 * 改为纯主题令牌 —— 浅色主题是深墨压宣纸，墨夜主题是浅字压深玻璃。 */
.analyze-page {
  --ag-ink: var(--text-1);
  --ag-ink-2: var(--text-2);
  --ag-ink-3: var(--text-3);
  --ag-gold: var(--gold-2);
  --ag-gold-2: var(--gold-1);
  --ag-paper: var(--panel-2);
  --ag-line: var(--border-strong);
}
.ai-guide {
  width: 100%;
  max-width: 340px;
  margin-top: 26px;
}
.ag-rule {
  display: flex; align-items: center; gap: 10px;
  margin-bottom: 12px;
  font-family: var(--font-num);
}
.ag-rule span { flex: 1; height: 1px; background: linear-gradient(90deg, transparent, var(--ag-line), transparent); }
.ag-rule i { font-style: normal; font-size: 12px; letter-spacing: 3px; color: var(--ag-gold-2); }
.ag-body {
  position: relative;
  padding: 18px 18px 14px;
  border: 1px solid var(--ag-line);
  border-radius: 4px;
  background: var(--ag-paper);
  text-align: center;
  box-shadow: 0 4px 18px rgba(0, 0, 0, 0.06), inset 0 0 20px rgba(201, 153, 47, 0.04);
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}
.ag-body:hover { border-color: var(--ag-gold); box-shadow: 0 4px 22px var(--glow), inset 0 0 20px rgba(201, 153, 47, 0.06); }
.ag-badge {
  width: 40px; height: 40px; margin: 0 auto 8px;
  display: flex; align-items: center; justify-content: center;
  border-radius: 50%;
  font-size: 20px;
  color: var(--ag-gold);
  border: 1px solid var(--ag-line);
  background: linear-gradient(160deg, rgba(201, 153, 47, 0.16), transparent);
  box-shadow: 0 0 14px rgba(201, 153, 47, 0.2);
}
.ag-name {
  font-family: var(--font-serif);
  font-size: 15px; font-weight: 700;
  letter-spacing: 1px;
  color: var(--ag-ink);
}
.ag-desc {
  margin-top: 5px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--ag-ink-2);
}
.ag-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  margin-top: 13px;
  padding: 8px 20px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 1px;
  color: var(--ag-gold);
  background: rgba(201, 153, 47, 0.1);
  border: 1px solid var(--ag-gold);
  border-radius: 4px;
  cursor: pointer;
  transition: background 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease;
}
.ag-btn:hover {
  background: rgba(201, 153, 47, 0.2);
  box-shadow: 0 0 16px rgba(201, 153, 47, 0.3);
  transform: translateY(-1px);
}
.ag-btn:focus-visible { outline: 2px solid var(--ag-gold-2); outline-offset: 2px; }
.ag-cred {
  margin-top: 10px;
  font-size: 12px;
  letter-spacing: 0.5px;
  color: var(--ag-ink-3);
}
/* 有结果时的精简引导条：贴在结果台底部，与判词共用浅底墨色 */
.result-ask {
  position: relative;
  z-index: 1;
  width: 100%;
  display: flex; align-items: center; gap: 8px;
  margin-top: 16px;
  padding: 10px 14px;
  font-family: inherit;
  font-size: 13.5px;
  text-align: left;
  color: var(--ag-ink-2);
  background: rgba(201, 153, 47, 0.08);
  border: 1px dashed var(--ag-line);
  border-radius: 4px;
  cursor: pointer;
  transition: border-color 0.18s ease, background 0.18s ease, color 0.18s ease;
}
.result-ask:hover {
  border-color: var(--ag-gold);
  border-style: solid;
  background: rgba(201, 153, 47, 0.16);
  color: var(--ag-ink);
}
.result-ask:focus-visible { outline: 2px solid var(--ag-gold-2); outline-offset: 2px; }
.result-ask .ra-icon { font-size: 17px; color: var(--ag-gold); flex: 0 0 auto; }
.result-ask .ra-text { flex: 1; }
.result-ask .ra-arrow { flex: 0 0 auto; color: var(--ag-gold); }
/* ===== 响应式 ===== */
/* 断点定在 1180：1024 时两列只剩 86px 右栏，必须更早并作单列 */
@media (max-width: 1180px) {
  .console-grid { grid-template-columns: minmax(0, 1fr); }
  .holo-panel, .empty, .result-body { min-height: 320px; }
}
/* 窄屏让装饰性读数退场，把一行留给主操作按钮，避免它被挤成孤块 */
@media (max-width: 820px) {
  .engine-readout { display: none; }
  .cat-row { grid-template-columns: minmax(0, 1fr); }
  .cc-glyph { width: 32px; height: 32px; font-size: 17px; }
}
/* 手机：两个环并排会给结果区多撑一行，一起缩小一档 */
@media (max-width: 640px) {
  .result-body { padding: 22px 16px; }
  .result-hero { gap: 26px; }
  .result-icon-ring { width: 78px; height: 78px; }
  .result-icon-ring svg { width: 42px; height: 42px; }
  /* 得分环由 ScoreRing 按 :size 自适应，样式不再写在这里 */
  .result-label { font-size: 27px; letter-spacing: 3px; margin-top: 16px; }
  .result-meta { gap: 14px; margin-top: 12px; }
  /* 空态引导卡：手机上收紧间距，别把「静候落笔」挤出可视区 */
  .empty { padding: 22px 16px; }
  .empty-cross { width: 76px; height: 76px; }
  .ai-guide { margin-top: 18px; max-width: 300px; }
  .ag-body { padding: 14px 14px 12px; }
  .ag-badge { width: 34px; height: 34px; font-size: 17px; }
  .ag-name { font-size: 14px; }
  .ag-desc { font-size: 12.5px; }
  .result-ask { font-size: 13px; padding: 9px 12px; }
}
</style>
