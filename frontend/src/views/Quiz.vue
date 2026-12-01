<template>
  <div class="quiz-page">
    <!-- 页面标题 -->
    <div class="cyber-page-head">
      <div>
        <div class="cyber-page-title">观 心 阁</div>
        <div class="cyber-page-sub">
          <template v-if="!quiz">静 心 自 问 —— 选一份自测，慢慢看清自己</template>
          <template v-else>静 心 自 问 —— {{ quiz.sub }}</template>
        </div>
      </div>
      <el-button v-if="quiz" text class="back-link" @click="backToPicker">
        <el-icon style="margin-right:4px;"><Switch /></el-icon>换一份自测
      </el-button>
    </div>

    <!-- ============ 视图一：选卷 ============ -->
    <div v-if="!quiz" class="cyber-panel pick-panel">
      <div class="pick-head">
        <div class="title-icon">
          <el-icon><Reading /></el-icon>
        </div>
        <div>
          <div class="t1">挑 一 份 自 测</div>
          <div class="t2">凭第一感觉作答即可，不必反复斟酌</div>
        </div>
      </div>

      <div class="pick-grid">
        <div v-for="q in QUIZ_LIST" :key="q.id"
             class="pick-card" :style="{ '--rc': q.accent }"
             role="button" tabindex="0" :aria-label="'开始' + q.name"
             @click="startQuiz(q)"
             @keydown.enter.prevent="startQuiz(q)"
             @keydown.space.prevent="startQuiz(q)">
          <div class="pc-icon"><component :is="ICONS[q.icon]" /></div>
          <div class="pc-name">{{ q.name }}</div>
          <div class="pc-desc">{{ q.cardDesc }}</div>
          <div class="pc-foot">
            <span class="pc-meta">{{ q.cardMeta }}</span>
            <span class="pc-go">开始作答<el-icon><ArrowRight /></el-icon></span>
          </div>
        </div>
      </div>

      <!-- 三卷各有所观：三张卡说明「测什么」，这一栏说明「结果长什么样」。
           标签从题库里取（score 取 scaleLabels、tally 取 dims），题库改了这里跟着变，不用两处对齐。 -->
      <div class="pick-guide">
        <div class="pg-row">
          <div v-for="g in pickGuide" :key="g.id" class="pg-cell">
            <div class="pg-cap">{{ g.name }}</div>
            <div class="pg-key">{{ g.metric }}</div>
            <div class="pg-tags">
              <span v-for="t in g.tags" :key="t">{{ t }}</span>
            </div>
          </div>
        </div>
        <p class="pg-foot">
          三卷没有深浅之分，凭当下想看的那个选。结果只存在本机，可随时回看，也能一键带去解语轩。
        </p>
      </div>

      <div class="pick-note">
        <el-icon><InfoFilled /></el-icon>
        <span>自测结果可一键带入解语轩，作为与 AI 咨询师对话的开场；也可以只当一次自我梳理。</span>
      </div>

      <!-- 往次测评：只存本机；回看时按当时的选择重新算一遍，文案始终是当前版本 -->
      <div v-if="history.length" class="history-block">
        <div class="hb-head">
          <span class="hb-title">往 次 测 评</span>
          <el-button link type="primary" size="small" @click="clearHistory">清空</el-button>
        </div>
        <div class="hb-list">
          <button v-for="h in history" :key="h.at" type="button" class="hb-item" @click="replay(h)">
            <span class="hb-dot" :style="{ background: h.color }"></span>
            <span class="hb-main">
              <span class="hb-name">{{ h.quizName }}</span>
              <span class="hb-line">{{ h.headline }}</span>
            </span>
            <span class="hb-time">{{ formatAt(h.at) }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- ============ 视图二 / 三：答题 · 结果 ============ -->
    <div v-else class="cyber-panel quiz-panel">
      <!-- ===== 答题视图 ===== -->
      <template v-if="!finished">
        <div class="quiz-head">
          <div class="quiz-title">
            <div class="title-icon">
              <el-icon><component :is="ICONS[quiz.icon]" /></el-icon>
            </div>
            <div>
              <div class="t1">{{ quiz.name }}</div>
              <div class="t2">{{ quiz.intro }}</div>
            </div>
            <span class="panel-tag" :style="{ '--rc': quiz.accent }">{{ quiz.tag }}</span>
          </div>
          <div class="disclaimer">
            <span class="disc-dot"></span>{{ quiz.disclaimer }}
          </div>
        </div>

        <!-- 进度 -->
        <div class="progress-wrap">
          <div class="progress-meta">
            <span class="step-text">第 <b>{{ currentIndex + 1 }}</b> 问 / 共 {{ total }} 问</span>
            <span class="done-text">已完成 {{ answeredCount }} 题</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" :style="{ width: progressPercent + '%' }"></div>
          </div>
        </div>

        <!-- 题目 -->
        <div class="question-card" :key="currentIndex">
          <div class="q-no">Q{{ currentIndex + 1 }}</div>
          <div class="question-text">{{ currentQuestion.text }}</div>
          <div class="options">
            <div v-for="(opt, oi) in currentOptions" :key="oi"
                 class="option" :class="{ active: answers[currentIndex] === oi }"
                 role="radio" :aria-checked="answers[currentIndex] === oi" tabindex="0"
                 @click="select(oi)"
                 @keydown.enter.prevent="select(oi)"
                 @keydown.space.prevent="select(oi)">
              <span class="option-dot"></span>
              <span class="option-label">{{ opt.label }}</span>
              <el-icon v-if="answers[currentIndex] === oi" class="option-check"><CircleCheckFilled /></el-icon>
            </div>
          </div>
        </div>

        <div class="nav">
          <el-button size="large" class="nav-btn" :disabled="currentIndex === 0" @click="prev">
            <el-icon style="margin-right:4px;"><ArrowLeft /></el-icon>上一题
          </el-button>
          <el-button v-if="!isLast" size="large" type="primary" class="next-btn"
                     :disabled="answers[currentIndex] === undefined" @click="next">
            下一题<el-icon style="margin-left:4px;"><ArrowRight /></el-icon>
          </el-button>
          <el-button v-else size="large" type="primary" class="next-btn" @click="finish">
            <el-icon style="margin-right:4px;"><MagicStick /></el-icon>查看测评结果
          </el-button>
        </div>
      </template>

      <!-- ===== 结果视图 ===== -->
      <template v-else>
        <div class="result-view" :style="{ '--rc': result.color }">
          <!-- 分数型（心境自测） -->
          <div v-if="result.kind === 'score'" class="result-head">
            <div class="score-circle">
              <div class="ring-a"></div>
              <div class="score-num">{{ result.score }}</div>
              <div class="score-max">/ {{ result.maxScore }}</div>
            </div>
            <div class="result-info">
              <div class="level">{{ result.headline }}</div>
              <div class="level-desc">{{ result.desc }}</div>
              <div class="scale-bar">
                <div class="scale-fill" :style="{ width: result.percent + '%' }"></div>
              </div>
              <div class="scale-labels">
                <span v-for="l in result.scaleLabels" :key="l">{{ l }}</span>
              </div>
            </div>
          </div>

          <!-- 类型型（商品喜好自测） -->
          <div v-else class="result-head">
            <div class="type-seal">
              <div class="ring-a"></div>
              <div class="seal-char">{{ result.headline.charAt(0) }}</div>
              <div class="seal-sub">型</div>
            </div>
            <div class="result-info">
              <div class="level">{{ result.headline }}</div>
              <div class="alias">{{ result.alias }}</div>
              <div class="level-desc">{{ result.desc }}</div>
              <div class="dim-list">
                <div v-for="d in result.dims" :key="d.key" class="dim-row" :class="{ active: d.active }">
                  <span class="dim-name">{{ d.name }}</span>
                  <div class="dim-track">
                    <div class="dim-fill" :style="{ width: d.percent + '%', background: d.color }"></div>
                  </div>
                  <span class="dim-count">{{ d.count }}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="advice-box">
            <div class="advice-title">
              <span class="adv-icon"><el-icon><ChatLineRound /></el-icon></span>箴 言
            </div>
            <ul class="advice-list">
              <li v-for="(a, i) in result.advice" :key="i">
                <span class="advice-dot" :style="{ background: result.color }"></span>{{ a }}
              </li>
            </ul>
          </div>

          <div v-if="result.highlights.length" class="concern-box">
            <div class="concern-title">// {{ result.highlightLabel }}</div>
            <div class="concern-tags">
              <el-tag v-for="c in result.highlights" :key="c" size="large" effect="light" round>{{ c }}</el-tag>
            </div>
          </div>

          <div class="result-disclaimer">
            <el-icon><Warning /></el-icon>
            <span>{{ quiz.resultNote }}</span>
          </div>

          <div class="result-actions">
            <el-button size="large" class="nav-btn" @click="restart">
              <el-icon style="margin-right:4px;"><RefreshLeft /></el-icon>重新测评
            </el-button>
            <el-button size="large" class="nav-btn" @click="backToPicker">
              <el-icon style="margin-right:4px;"><Switch /></el-icon>换一份自测
            </el-button>
            <el-button size="large" class="nav-btn" @click="goAnalyze">去文本情感分析</el-button>
            <el-button size="large" type="primary" class="next-btn" @click="takeToChat">
              <el-icon style="margin-right:4px;"><Promotion /></el-icon>带着结果去问诊
            </el-button>
          </div>
          <div class="result-tip">
            点「带着结果去问诊」，这份结果会填进解语轩的输入栏 —— 你可以先补充几句，再决定是否发送。
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import {
  Sunny, ShoppingCart, View, Reading, Switch, InfoFilled,
  CircleCheckFilled, ArrowLeft, ArrowRight, MagicStick,
  ChatLineRound, Warning, RefreshLeft, Promotion
} from '@element-plus/icons-vue'
import { QUIZ_LIST, computeResult, emptyAnswers, optionsOf } from '../utils/quizBank'
import { setChatDraft } from '../utils/chatDraft'
import { goSection } from '../utils/sectionNav'
import { listQuizHistory, saveQuizHistory, clearQuizHistory, formatAt } from '../utils/quizHistory'

// 题库里只存图标名，避免数据层依赖组件
const ICONS = { Sunny, ShoppingCart, View }

/* ---------- 状态 ---------- */
const quiz = ref(null)          // null = 选卷视图
const answers = ref([])         // 存选项索引
const currentIndex = ref(0)
const finished = ref(false)
/* 往次测评（本机留存） */
const history = ref(listQuizHistory())

/* 选卷视图的「三卷各有所观」：结果长什么样，由题库自己说 */
const pickGuide = computed(() => QUIZ_LIST.map(q => ({
  id: q.id,
  name: q.name.replace(/自测$/, ''),
  metric: q.guideMetric || '',
  tags: q.scoreMode === 'score' ? (q.scaleLabels || []) : q.dims.map(d => d.name)
})))

const total = computed(() => (quiz.value ? quiz.value.questions.length : 0))
const currentQuestion = computed(() =>
  quiz.value ? quiz.value.questions[currentIndex.value] : { text: '', short: '' }
)
const currentOptions = computed(() =>
  quiz.value ? optionsOf(quiz.value, currentIndex.value) : []
)
const isLast = computed(() => (quiz.value ? currentIndex.value === total.value - 1 : false))
const answeredCount = computed(() => answers.value.filter(a => a !== undefined).length)
const progressPercent = computed(() =>
  total.value ? (answeredCount.value / total.value) * 100 : 0
)
const result = computed(() =>
  quiz.value && finished.value ? computeResult(quiz.value, answers.value) : null
)

/* ---------- 选卷 / 作答 ---------- */
function startQuiz(q) {
  quiz.value = q
  answers.value = emptyAnswers(q)
  currentIndex.value = 0
  finished.value = false
}

function backToPicker() {
  quiz.value = null
  finished.value = false
}

function select(oi) {
  answers.value[currentIndex.value] = oi
  // 选中后自动跳到下一题
  if (!isLast.value) {
    setTimeout(() => next(), 260)
  }
}

function next() {
  if (currentIndex.value < total.value - 1) currentIndex.value++
}

function prev() {
  if (currentIndex.value > 0) currentIndex.value--
}

function finish() {
  // 中途跳题会让结果失真，先把人送回第一道空题，而不是按 0 分算
  const gap = answers.value.findIndex(a => a === undefined)
  if (gap !== -1) {
    currentIndex.value = gap
    ElMessage.warning('还有题目没有作答，已为你跳到第 ' + (gap + 1) + ' 题')
    return
  }
  finished.value = true
  // 出结果即留档：存选项索引，回看时现算，避免文案改版后出现两套说辞
  const r = computeResult(quiz.value, answers.value)
  saveQuizHistory({
    quizId: quiz.value.id,
    quizName: quiz.value.name,
    answers: [...answers.value],
    headline: r.headline,
    kind: r.kind,
    color: r.color
  })
  history.value = listQuizHistory()
}

/** 回看往次测评：还原当时的选项，结果由 computeResult 重新算出来 */
function replay(entry) {
  const q = QUIZ_LIST.find(x => x.id === entry.quizId)
  if (!q) {
    ElMessage.warning('这份自测已下线，无法回看')
    return
  }
  // 题库改过题目数量时旧记录对不上号，宁可拒绝也不要算出个错结果
  if (!Array.isArray(entry.answers) || entry.answers.length !== q.questions.length) {
    ElMessage.warning('题库已调整，这次记录无法回看')
    return
  }
  quiz.value = q
  answers.value = [...entry.answers]
  currentIndex.value = 0
  finished.value = true
}

function clearHistory() {
  clearQuizHistory()
  history.value = []
  ElMessage.success('已清空往次记录')
}

function restart() {
  if (!quiz.value) return
  answers.value = emptyAnswers(quiz.value)
  currentIndex.value = 0
  finished.value = false
}

function goAnalyze() {
  goSection('analyze')
}

/** 把结果写成一段话，交给解语轩的输入栏（不自动发送，留给用户补充） */
function takeToChat() {
  if (!result.value) return
  setChatDraft(result.value.draft, quiz.value.name)
  // 这里刻意不弹提示：解语轩落地时会自己弹一条，
  // 两边都弹会一前一后撞在一起，看着很吵。
  goSection('chat')
}
</script>

<style scoped>
.quiz-page { max-width: 1040px; margin: 0 auto; }

.quiz-panel { padding: 26px 30px 24px; }

/* ============ 选卷 ============ */
.pick-panel { padding: 28px 30px 24px; }
.pick-head { display: flex; align-items: center; gap: 14px; margin-bottom: 22px; }
.title-icon {
  width: 46px; height: 46px; border-radius: 3px;
  background: linear-gradient(160deg, rgba(184, 134, 11, 0.26), rgba(138, 43, 30, 0.3));
  border: 1px solid rgba(201, 153, 47, 0.5);
  color: #d4b45c; font-size: 24px;
  display: flex; align-items: center; justify-content: center;
  text-shadow: 0 0 12px rgba(201, 153, 47, 0.7);
  box-shadow: 0 0 16px rgba(184, 134, 11, 0.28), inset 0 0 16px rgba(184, 134, 11, 0.12);
  flex: 0 0 46px;
}
.t1 { font-size: 19px; font-weight: 700; color: var(--text-1); letter-spacing: 0.5px; }
.t2 { font-size: 13px; color: var(--cyber-text-dim); margin-top: 3px; }

/* 三套自测就是三张卡。**不要用 auto-fit**：容器一宽它会自己多排一列，
   1040 下正好三列、900 下变两列把第三张孤零零甩到第二行 ——
   固定列数 + 断点接管，才不会被内容数量牵着走。 */
.pick-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}
/* 中等宽度改成「一行一条」的列表式，而不是落回两列：
   两列时第三张要么孤零零占半格、要么横跨整行在右边空出一大片 —— 两种都像没排完。
   列表式三张等高等宽、图标在左、按钮在右，窄屏上本来也该长这样。 */
@media (max-width: 900px) {
  .pick-grid { grid-template-columns: minmax(0, 1fr); gap: 12px; }
  .pick-card {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    column-gap: 16px; row-gap: 2px;
    align-items: center;
    padding: 15px 20px 15px 18px;
  }
  /* 图标竖跨两行（标题 + 说明），按钮竖跨两行贴在右侧 */
  .pc-icon { grid-row: 1 / span 2; grid-column: 1; margin-bottom: 0; }
  .pc-name { grid-row: 1; grid-column: 2; }
  .pc-desc { grid-row: 2; grid-column: 2; margin-top: 2px; min-height: 0; }
  .pc-foot {
    grid-row: 1 / span 2; grid-column: 3;
    flex-direction: column; align-items: flex-end; justify-content: center;
    gap: 3px; margin-top: 0; padding-top: 0; border-top: none;
  }
  .pc-go { white-space: nowrap; }
}
.pick-card {
  position: relative;
  background: var(--panel-2);
  border: 1.5px solid rgba(201, 153, 47, 0.28);
  border-radius: 5px;
  padding: 24px 22px 20px;
  cursor: pointer;
  transition: all 0.2s ease;
  overflow: hidden;
}
.pick-card::before {
  content: '';
  position: absolute; inset: 0 auto 0 0;
  width: 3px;
  background: var(--rc);
  opacity: 0.5;
  transition: opacity 0.2s ease;
}
.pick-card:hover, .pick-card:focus-visible {
  border-color: color-mix(in srgb, var(--rc) 60%, transparent);
  background: var(--panel);
  box-shadow: 0 0 20px color-mix(in srgb, var(--rc) 22%, transparent);
  transform: translateY(-2px);
  outline: none;
}
.pick-card:hover::before, .pick-card:focus-visible::before { opacity: 1; }
.pc-icon {
  width: 42px; height: 42px; border-radius: 4px;
  display: flex; align-items: center; justify-content: center;
  font-size: 22px;
  color: var(--rc);
  background: color-mix(in srgb, var(--rc) 12%, transparent);
  border: 1px solid color-mix(in srgb, var(--rc) 34%, transparent);
  margin-bottom: 13px;
}
.pc-name {
  font-size: 17px; font-weight: 700; color: var(--text-1); letter-spacing: 0.6px;
}
.pc-desc { font-size: 13.5px; color: var(--text-2); margin-top: 7px; line-height: 1.65; min-height: 40px; }
.pc-foot {
  display: flex; align-items: center; justify-content: space-between;
  margin-top: 14px; padding-top: 11px;
  border-top: 1px dashed rgba(184, 134, 11, 0.24);
}
.pc-meta { font-size: 12px; color: var(--text-3); font-family: var(--font-num); }
.pc-go {
  display: flex; align-items: center; gap: 3px;
  font-size: 13.5px; color: var(--gold-3); letter-spacing: 0.5px;
}
.pick-card:hover .pc-go { color: var(--gold-hi); }

/* 三卷各有所观：一条细纸带，三格之间用发丝线分隔。
   与卡片区分开 —— 卡片是「可点的入口」，这里是「读一眼就走的说明」，所以不给边框阴影、不做 hover。 */
.pick-guide {
  margin-top: 18px;
  border: 1px solid rgba(184, 134, 11, 0.2);
  border-radius: 4px;
  background: linear-gradient(90deg, rgba(255, 253, 246, 0.82), rgba(252, 246, 232, 0.66));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.7);
}
.pg-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
.pg-cell {
  padding: 13px 18px 12px;
  border-left: 1px solid rgba(184, 134, 11, 0.14);
  min-width: 0;
}
.pg-cell:first-child { border-left: none; }
.pg-cap {
  font-family: var(--font-serif);
  font-size: 13px; letter-spacing: 3px; color: var(--text-2);
}
.pg-key {
  margin-top: 3px;
  font-size: 15px; font-weight: 700; color: var(--text-1); letter-spacing: 0.5px;
}
.pg-tags {
  margin-top: 4px;
  font-size: 12.5px; color: var(--text-3); line-height: 1.6;
}
.pg-tags span + span::before { content: ' · '; color: rgba(184, 134, 11, 0.5); }
.pg-foot {
  margin: 0; padding: 9px 18px 10px;
  border-top: 1px solid rgba(184, 134, 11, 0.14);
  font-size: 12.5px; color: var(--text-3); line-height: 1.7;
}
/* 窄屏三格改竖排，分隔线从左侧换到顶部 */
@media (max-width: 720px) {
  .pg-row { grid-template-columns: minmax(0, 1fr); }
  .pg-cell { border-left: none; border-top: 1px solid rgba(184, 134, 11, 0.14); padding: 10px 16px; }
  .pg-cell:first-child { border-top: none; }
}

.pick-note {
  display: flex; align-items: flex-start; gap: 8px;
  margin-top: 20px;
  font-size: 13px; color: var(--gold-2); line-height: 1.7;
  background: rgba(168, 112, 10, 0.08);
  border: 1px solid rgba(168, 112, 10, 0.25);
  border-radius: 4px; padding: 10px 14px;
}
.pick-note .el-icon { font-size: 15px; margin-top: 2px; flex: 0 0 15px; }

/* ---- 往次测评 ---- */
.history-block {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px dashed rgba(184, 134, 11, 0.28);
}
.hb-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
.hb-title {
  font-family: var(--font-serif);
  font-size: 13px; letter-spacing: 3px;
  color: var(--text-2);
}
.hb-list { display: flex; flex-direction: column; gap: 6px; }
.hb-item {
  display: flex; align-items: center; gap: 10px;
  width: 100%;
  padding: 8px 12px;
  font-family: inherit;
  text-align: left;
  background: var(--panel-2);
  border: 1px solid var(--border);
  border-radius: 3px;
  cursor: pointer;
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}
.hb-item:hover { border-color: var(--border-strong); box-shadow: 0 0 10px var(--glow); }
.hb-item:focus-visible { outline: 2px solid var(--gold-1); outline-offset: 1px; }
.hb-dot { flex: 0 0 auto; width: 7px; height: 7px; border-radius: 50%; }
.hb-main { display: flex; align-items: baseline; gap: 10px; flex: 1 1 auto; min-width: 0; }
.hb-name { flex: 0 0 auto; font-size: 13px; color: var(--text-3); letter-spacing: 1px; }
.hb-line {
  font-size: 13px; color: var(--text-1);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.hb-time {
  flex: 0 0 auto;
  font-family: var(--font-num);
  font-size: 12.5px; color: var(--text-3);
}

/* ============ 答题 ============ */
.quiz-head { margin-bottom: 22px; }
.quiz-title { display: flex; align-items: center; gap: 14px; }
.panel-tag {
  margin-left: auto;
  font-size: 12px; letter-spacing: 3px;
  color: var(--rc);
  border: 1px solid color-mix(in srgb, var(--rc) 40%, transparent);
  border-radius: 4px;
  padding: 4px 12px;
  box-shadow: 0 0 10px color-mix(in srgb, var(--rc) 25%, transparent);
  white-space: nowrap;
}
.disclaimer {
  margin-top: 14px;
  display: flex; align-items: center; gap: 8px;
  font-size: 13px; color: var(--gold-2);
  background: rgba(168, 112, 10, 0.08);
  border: 1px solid rgba(168, 112, 10, 0.25);
  border-radius: 4px; padding: 8px 14px;
}
.disc-dot {
  width: 7px; height: 7px; border-radius: 50%;
  background: #a8700a;
  box-shadow: 0 0 6px #a8700a;
  flex: 0 0 7px;
}

/* 进度 */
.progress-wrap { margin-bottom: 20px; }
.progress-meta {
  display: flex; justify-content: space-between;
  font-size: 13px; color: var(--cyber-text-dim);
  margin-bottom: 8px;
  letter-spacing: 1px;
}
.step-text b { color: #c09a2c; font-size: 14px; text-shadow: 0 0 8px rgba(201, 153, 47, 0.6); }
.progress-track {
  height: 9px; background: rgba(122, 96, 44, 0.10);
  border-radius: 5px; overflow: hidden;
  border: 1px solid rgba(201, 153, 47, 0.18);
}
.progress-fill {
  height: 100%; border-radius: 5px;
  background: linear-gradient(90deg, #c09a2c, #8a2b1e, #b8232f);
  box-shadow: 0 0 12px rgba(201, 153, 47, 0.6);
  transition: width 0.35s ease;
}

/* 题目 */
.question-card {
  position: relative;
  background: var(--panel-2);
  border: 1px solid rgba(201, 153, 47, 0.16);
  border-radius: 4px; padding: 26px 24px 24px;
}
.q-no {
  position: absolute; top: 14px; right: 16px;
  font-size: 12px; letter-spacing: 2px;
  color: rgba(201, 153, 47, 0.6);
  border: 1px solid rgba(201, 153, 47, 0.3);
  border-radius: 3px; padding: 2px 8px;
}
.question-text {
  font-size: 17px; font-weight: 600; color: var(--text-1);
  line-height: 1.7; margin-bottom: 18px;
  padding-right: 60px;
}
/* 四个选项排 2×2：原来一列四行，在 1040 宽里每行近 950px 长、
   读起来要横扫过去，纵向却堆得很高。两列后高度砍掉近一半，行宽也回到可读范围。
   窄屏（容器 < 640）自动落回单列。 */
.options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.option {
  display: flex; align-items: center; gap: 12px;
  background: var(--panel-2);
  border: 1.5px solid rgba(201, 153, 47, 0.18);
  border-radius: 4px;
  padding: 15px 18px; cursor: pointer;
  transition: all 0.18s;
  position: relative;
}
.option:hover, .option:focus-visible {
  border-color: rgba(201, 153, 47, 0.55);
  background: rgba(201, 153, 47, 0.07);
  box-shadow: 0 0 14px rgba(201, 153, 47, 0.15);
  outline: none;
}
.option.active {
  border-color: #c09a2c;
  background: linear-gradient(90deg, rgba(201, 153, 47, 0.14), rgba(138, 43, 30, 0.12));
  box-shadow: 0 0 18px rgba(201, 153, 47, 0.25);
}
.option-dot {
  width: 14px; height: 14px; border-radius: 50%;
  border: 2px solid var(--text-3);
  flex: 0 0 14px;
  transition: all 0.18s;
  background: rgba(201, 153, 47, 0.08);
}
.option.active .option-dot {
  border-color: #c09a2c;
  background: #c09a2c;
  box-shadow: 0 0 10px #c09a2c;
}
.option-label { font-size: 15px; color: var(--text-1); flex: 1; line-height: 1.55; }
.option-check { color: #c09a2c; font-size: 18px; filter: drop-shadow(0 0 6px #c09a2c); }

/* 导航 */
.nav { display: flex; justify-content: space-between; margin-top: 20px; gap: 12px; }
.nav-btn { border-radius: 4px; }
.next-btn {
  border-radius: 4px;
  padding: 0 26px;
  letter-spacing: 1px;
  font-weight: 600;
}

/* ============ 结果 ============ */
.result-head { display: flex; gap: 26px; align-items: center; flex-wrap: wrap; }

/* 分数型 */
.score-circle {
  width: 118px; height: 118px; border-radius: 50%;
  border: 5px solid var(--rc);
  color: var(--rc);
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  flex: 0 0 118px;
  position: relative;
  background: var(--panel-2);
  box-shadow: 0 0 30px color-mix(in srgb, var(--rc) 33%, transparent);
}
.ring-a {
  position: absolute; inset: -12px;
  border-radius: 50%;
  border: 2px dashed var(--rc);
  opacity: 0.45;
  animation: spin 16s linear infinite;
}
.score-num { font-size: 34px; font-weight: 800; line-height: 1; text-shadow: 0 0 14px currentColor; }
.score-max { font-size: 13px; color: var(--cyber-text-dim); margin-top: 4px; }
@keyframes spin { to { transform: rotate(360deg); } }

/* 类型型 */
.type-seal {
  width: 118px; height: 118px; border-radius: 6px;
  flex: 0 0 118px;
  position: relative;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  color: var(--rc);
  background:
    linear-gradient(rgba(255, 253, 246, 0.92), rgba(255, 253, 246, 0.92)) padding-box,
    linear-gradient(150deg, var(--rc), color-mix(in srgb, var(--rc) 30%, transparent)) border-box;
  border: 2px solid transparent;
  box-shadow: 0 0 30px color-mix(in srgb, var(--rc) 26%, transparent);
}
.type-seal .ring-a { inset: -10px; border-radius: 8px; border-width: 1px; }
.seal-char {
  font-family: var(--font-serif);
  font-size: 46px; font-weight: 700; line-height: 1;
  text-shadow: 0 0 18px color-mix(in srgb, var(--rc) 55%, transparent);
}
.seal-sub { font-size: 12px; letter-spacing: 4px; margin-top: 4px; opacity: 0.75; }

.result-info { flex: 1; min-width: 240px; }
.level { font-size: 24px; font-weight: 800; letter-spacing: 1px; color: var(--rc); text-shadow: 0 0 16px color-mix(in srgb, var(--rc) 45%, transparent); }
.alias { font-size: 13px; color: var(--gold-3); letter-spacing: 1px; margin-top: 5px; }
.level-desc { font-size: 14px; color: var(--text-2); margin-top: 7px; line-height: 1.7; }
.scale-bar {
  height: 9px; background: rgba(122, 96, 44, 0.10);
  border-radius: 5px; margin-top: 14px; overflow: hidden;
  border: 1px solid rgba(201, 153, 47, 0.15);
}
.scale-fill {
  height: 100%; border-radius: 5px;
  background: var(--rc);
  box-shadow: 0 0 10px color-mix(in srgb, var(--rc) 60%, transparent);
  transition: width 0.6s ease;
}
.scale-labels { display: flex; justify-content: space-between; font-size: 12px; color: var(--cyber-text-dim); margin-top: 5px; }

/* 四维分布 */
.dim-list { margin-top: 16px; display: flex; flex-direction: column; gap: 9px; }
.dim-row { display: flex; align-items: center; gap: 10px; }
.dim-name {
  flex: 0 0 68px;
  font-size: 13.5px; color: var(--text-2); letter-spacing: 0.5px;
}
.dim-row.active .dim-name { color: var(--rc); font-weight: 700; }
.dim-track {
  flex: 1; height: 9px; border-radius: 5px;
  background: rgba(122, 96, 44, 0.10);
  border: 1px solid rgba(201, 153, 47, 0.15);
  overflow: hidden;
}
.dim-fill {
  height: 100%; border-radius: 5px;
  opacity: 0.5;
  transition: width 0.6s ease;
}
.dim-row.active .dim-fill { opacity: 1; box-shadow: 0 0 10px rgba(201, 153, 47, 0.4); }
.dim-count {
  flex: 0 0 22px; text-align: right;
  font-family: var(--font-num); font-size: 13.5px; color: var(--text-3);
}
.dim-row.active .dim-count { color: var(--rc); font-weight: 700; }

/* 建议 */
.advice-box {
  margin-top: 20px;
  background: var(--panel-2);
  border: 1px solid rgba(201, 153, 47, 0.16);
  border-radius: 4px; padding: 18px 20px;
}
.advice-title {
  display: flex; align-items: center; gap: 10px;
  font-size: 15px; font-weight: 700; color: #c09a2c;
  letter-spacing: 1px;
  margin-bottom: 12px;
}
.adv-icon {
  width: 30px; height: 30px; border-radius: 3px;
  background: linear-gradient(160deg, rgba(184, 134, 11, 0.26), rgba(138, 43, 30, 0.3));
  border: 1px solid rgba(201, 153, 47, 0.45);
  color: #d4b45c; font-size: 16px;
  display: flex; align-items: center; justify-content: center;
  box-shadow: 0 0 12px rgba(184, 134, 11, 0.3);
}
.advice-list { list-style: none; margin: 0; padding: 0; }
.advice-list li {
  display: flex; gap: 10px; align-items: flex-start;
  font-size: 14px; color: var(--text-2); line-height: 1.7; margin-bottom: 9px;
}
.advice-dot { width: 7px; height: 7px; border-radius: 50%; margin-top: 8px; flex: 0 0 7px; }

.concern-box { margin-top: 16px; }
.concern-title {
  font-size: 13px; color: var(--cyber-text-dim);
  font-family: var(--font-num);
  margin-bottom: 10px;
}
.concern-tags { display: flex; gap: 8px; flex-wrap: wrap; }

.result-disclaimer {
  margin-top: 18px;
  display: flex; gap: 8px; align-items: flex-start;
  font-size: 13px; color: var(--gold-2); line-height: 1.7;
  background: rgba(168, 112, 10, 0.07);
  border: 1px solid rgba(168, 112, 10, 0.25);
  border-radius: 4px; padding: 10px 14px;
}
.result-disclaimer .el-icon { font-size: 16px; margin-top: 1px; flex: 0 0 16px; }

.result-actions { display: flex; gap: 12px; margin-top: 20px; flex-wrap: wrap; }
.result-actions .el-button + .el-button { margin-left: 0; }
.result-tip {
  margin-top: 10px;
  font-size: 13px; color: var(--text-3); line-height: 1.7;
}

/* 顶部「换一份自测」 */
.back-link {
  margin-left: auto;
  font-size: 13px;
  color: var(--gold-3) !important;
}
.back-link:hover { color: var(--gold-hi) !important; }

/* ============ 响应式 ============ */
@media (max-width: 700px) {
  .options { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 640px) {
  .pick-panel, .quiz-panel { padding: 18px 16px 16px; }
  .pick-grid { grid-template-columns: minmax(0, 1fr); }
  .result-head { gap: 18px; }
  .score-circle, .type-seal { margin: 0 auto; }
  .result-info { min-width: 100%; }
  .result-actions .el-button { flex: 1 1 auto; }

  /* 自测卡：把 900px 那套「图标 | 文字 | 按钮」三栏再拆一层。
     390px 里扣掉图标 42 + 两侧间距 + 右栏约 90，「看看最近两周的情绪水位」
     被压成两行半、右栏的「10 题 · 约 2 分钟」也跟着折行。
     改成三段堆叠：图标+标题一行，说明整宽，底栏（题量 ←→ 开始作答）整宽。
     ⚠️ 必须写在文件末尾：与上面 900px 那条同特异性，靠后者胜。 */
  .pick-card {
    grid-template-columns: auto minmax(0, 1fr);
    column-gap: 12px;
    row-gap: 4px;
    padding: 13px 15px 13px 14px;
  }
  .pc-icon {
    grid-row: 1; grid-column: 1;
    width: 34px; height: 34px; font-size: 18px;
  }
  .pc-name { grid-row: 1; grid-column: 2; font-size: 15px; }
  .pc-desc {
    grid-row: 2; grid-column: 1 / -1;
    font-size: 13px;
    line-height: 1.6;
    margin-top: 0;
  }
  .pc-foot {
    grid-row: 3; grid-column: 1 / -1;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-top: 8px;
    padding-top: 8px;
    border-top: 1px dashed var(--border);
  }
  .pc-meta { font-size: 12px; }
  .pc-go { font-size: 13.5px; }
}
</style>
