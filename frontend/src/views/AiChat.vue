<template>
  <div class="chat-page">
    <!-- ========== 左：雅集栏 ========== -->
    <aside class="room-side">
      <!-- 咨询师名牌 -->
      <div class="room-card doctor-card">
        <div class="doc-figure">
          <div class="doc-portrait">
            <img class="doc-photo" :src="counselorImg" alt="沈知微" />
          </div>
          <span class="doc-online" title="在线"></span>
        </div>
        <div class="doc-name">沈知微</div>
        <!-- 如实标注：这是 AI 陪伴角色，不虚构执业编号 / 从业年限 -->
        <div class="doc-cred">私人专属 AI 咨询师 · 非医疗建议</div>
        <div class="doc-tags">
          <span>情绪疏导</span><span>亲密关系</span><span>压力管理</span>
        </div>
        <div class="doc-meta">
          <div><b>{{ turns }}</b><i>本次对话</i></div>
          <div><b>{{ durationText }}</b><i>已咨询</i></div>
        </div>
      </div>

      <!-- 咨询方式 -->
      <div class="room-card">
        <div class="rc-head"><span class="rc-dash"></span>咨询方式</div>
        <div class="style-list">
          <div v-for="s in styles" :key="s.key"
               class="style-item" :class="{ active: style === s.key }"
               @click="style = s.key">
            <div class="si-top">
              <span class="si-name">{{ s.name }}</span>
              <span class="si-check"></span>
            </div>
            <div class="si-desc">{{ s.desc }}</div>
          </div>
        </div>
      </div>

      <!-- 雅集小笺 -->
      <div class="room-card">
        <div class="rc-head"><span class="rc-dash"></span>雅集小笺</div>
        <button class="tool-btn" @click="openBreath">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="9.2" stroke="currentColor" stroke-width="1.5" opacity=".4" />
            <circle cx="12" cy="12" r="5" stroke="currentColor" stroke-width="1.6" />
            <circle cx="12" cy="12" r="1.8" fill="currentColor" />
          </svg>
          静心呼吸引导
        </button>
        <button class="tool-btn" :disabled="!messages.length" @click="saveChat">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true">
            <path d="M12 3.5v10m0 0 3.6-3.6M12 13.5 8.4 9.9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
            <path d="M4.5 15.5v2.4a2.1 2.1 0 0 0 2.1 2.1h10.8a2.1 2.1 0 0 0 2.1-2.1v-2.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
          </svg>
          留存本次对话
        </button>
        <div class="privacy">
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" aria-hidden="true">
            <rect x="5" y="10" width="14" height="9.5" rx="2" stroke="currentColor" stroke-width="1.6" />
            <path d="M8.2 10V7.6a3.8 3.8 0 0 1 7.6 0V10" stroke="currentColor" stroke-width="1.6" />
          </svg>
          对话仅存于本机，不作他用
        </div>
      </div>
    </aside>

    <!-- ========== 右：对话主体 ========== -->
    <div class="cyber-panel chat-panel">
      <div class="room-glow"></div>

      <!-- 头部铭牌 -->
      <div class="chat-head">
        <div class="head-text">
          <div class="chat-title">解 语 轩</div>
          <div class="chat-sub"><span class="cs-brand">知 心 解 语 · 私人情感咨询室　—　</span><span class="cs-style">当前方式：{{ curStyle.name }}</span></div>
        </div>
        <el-button size="small" round class="clear-btn" @click="clearChat">
          <el-icon style="margin-right:4px;"><Delete /></el-icon>清空对话
        </el-button>
      </div>

      <!-- 消息区 -->
      <div class="msg-area" ref="msgArea">
        <!-- 空状态 -->
        <div v-if="!messages.length" class="empty-chat">
          <div class="greet-seal">静</div>
          <p class="empty-main">请 坐 ， 慢 慢 说</p>
          <p class="empty-tip">我是沈知微，这里没有评判，只有倾听。<br />你想从哪里说起，都可以。</p>
          <div class="sug-label">或许，可以从这里开始</div>
          <div class="suggestions">
            <div v-for="s in suggestions" :key="s" class="sug" @click="quickAsk(s)">
              <el-icon><ChatLineSquare /></el-icon>{{ s }}
            </div>
          </div>
        </div>

        <!-- 对话消息 -->
        <div v-for="(m, i) in messages" :key="i" class="msg-row" :class="m.role">
          <div v-if="m.role === 'assistant'" class="mini-seal">语</div>
          <div class="bubble-wrap">
            <div class="bubble" :class="m.role">{{ m.content }}</div>
            <div class="msg-foot">
              <span class="msg-time">{{ fmtTime(m.time) }}</span>
              <button class="mini-act" @click="copy(m.content)">复制</button>
            </div>
          </div>
          <div v-if="m.role === 'user'" class="mini-seal user">我</div>
        </div>

        <!-- 打字中 -->
        <div v-if="loading" class="msg-row assistant">
          <div class="mini-seal">语</div>
          <div class="bubble-wrap">
            <div class="bubble assistant typing">
              <span></span><span></span><span></span>
            </div>
            <div class="msg-foot"><span class="thinking">沈知微正在斟酌用词…</span></div>
          </div>
        </div>
      </div>

      <!-- 输入区 -->
      <div class="input-wrap">
        <div class="input-tools">
          <span class="it-style"><i class="sw"></i>{{ curStyle.name }}</span>
          <span v-if="draftFrom" class="it-draft">
            <el-icon><MagicStick /></el-icon>来自{{ draftFrom }}
          </span>
          <span class="it-hint">Enter 发送 · Shift + Enter 换行</span>
          <span class="it-count">{{ input.length }} / 2000</span>
        </div>
        <div class="input-bar">
          <el-input ref="inputRef" v-model="input" type="textarea" :rows="2" resize="none"
                    class="chat-input" maxlength="2000"
                    placeholder="说说你现在的感受或困扰…"
                    @keydown.enter.exact.prevent="send" />
          <el-button type="primary" size="large" class="send-btn" :loading="loading" @click="send">
            <el-icon style="margin-right:5px;"><Promotion /></el-icon>发送
          </el-button>
        </div>
        <div class="input-note">内容由 AI 生成，仅供情绪参考，不构成心理咨询或医疗诊断建议</div>
      </div>
    </div>

    <!-- ========== 静心呼吸引导 ========== -->
    <Teleport to="body">
      <transition name="breath-fade">
        <div v-if="breathOpen" class="breath-mask" @click.self="closeBreath">
          <div class="breath-box">
            <div class="bb-head">
              <span class="bb-title">静 心 呼 吸</span>
              <span class="bb-sub">跟 随 圆 环 的 节 律 · 共 三 轮</span>
            </div>
            <div class="bb-stage">
              <div class="bb-ring outer"></div>
              <div class="bb-ring inner"></div>
              <div class="bb-core"
                   :style="{ transform: 'scale(' + breath.scale + ')', transitionDuration: breath.dur + 'ms' }">
                <span class="bb-phase">{{ breath.phase }}</span>
                <span class="bb-sec" v-if="breath.left > 0">{{ breath.left }}</span>
              </div>
            </div>
            <div class="bb-rounds">
              <i v-for="n in 3" :key="n" :class="{ done: n <= breath.round }"></i>
            </div>
            <div class="bb-foot">
              <span>吸 4 秒 · 屏 4 秒 · 呼 6 秒</span>
              <button class="bb-close" @click="closeBreath">结束</button>
            </div>
          </div>
        </div>
      </transition>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, reactive, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Delete, ChatLineSquare, Promotion, MagicStick } from '@element-plus/icons-vue'
import request from '../utils/request'
import { takeChatDraft, onChatDraft } from '../utils/chatDraft'
import counselorImg from '../assets/counselor.jpg'

/* ---------- 咨询方式 ---------- */
const styles = [
  { key: 'empathy', name: '共情陪伴', desc: '先接住情绪，再慢慢说', hint: '（请以共情陪伴的方式回应：先用一两句话承接我的情绪，让我感到被理解，再温和地回应。语气亲切自然，不说教、不急于给建议，控制在 300 字以内。）' },
  { key: 'clarity', name: '理性梳理', desc: '理清脉络，找到症结', hint: '（请以理性梳理的方式回应：帮我理清这件事的来龙去脉与可能的成因，条理清晰、可分点说明，语气平和专业，控制在 300 字以内。）' },
  { key: 'reframe', name: '认知重塑', desc: '温和挑战固有想法', hint: '（请以认知重塑的方式回应：温和地指出我表述中可能存在的认知偏差，引导我换个角度看，不否定我的感受、不说教，控制在 300 字以内。）' }
]
const style = ref('empathy')
const curStyle = computed(() => styles.find(s => s.key === style.value) || styles[0])

/* ---------- 对话 ---------- */
const messages = ref([])
const input = ref('')
const loading = ref(false)
const msgArea = ref(null)
const inputRef = ref(null)
// 非空表示输入栏里是观心阁带过来的自测结果（发出去或改写后即消散）
const draftFrom = ref('')
const suggestions = [
  '最近总是提不起劲，对什么都提不起兴趣',
  '和父母一说话就吵架，该怎么沟通',
  '失恋快一个月了，走不出来怎么办',
  '长期失眠、焦虑，怎么调节情绪'
]

/* ---------- 本次咨询统计 ---------- */
const startedAt = ref(0)
const tick = ref(0)
let tickTimer = null
const turns = computed(() => messages.value.filter(m => m.role === 'user').length)
const durationText = computed(() => {
  if (!startedAt.value) return '—'
  void tick.value
  const s = Math.max(0, Math.floor((Date.now() - startedAt.value) / 1000))
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0')
})

function scrollBottom() {
  nextTick(() => {
    if (msgArea.value) msgArea.value.scrollTop = msgArea.value.scrollHeight
  })
}

async function send() {
  const text = input.value.trim()
  if (!text || loading.value) return
  if (!startedAt.value) startedAt.value = Date.now()
  messages.value.push({ role: 'user', content: text, time: Date.now() })
  input.value = ''
  draftFrom.value = ''
  loading.value = true
  scrollBottom()
  try {
    // 展示用的气泡是用户原文；发给模型时附带一句「咨询方式」引导，让回复贴合所选风格。
    // 该引导只作用于当前这一轮，历史仍是干净原文，后端接口无需改动。
    const history = messages.value.slice(0, -1).map(m => ({ role: m.role, content: m.content }))
    const payload = text + '\n' + curStyle.value.hint
    const res = await request.post('/ai/chat', { message: payload, history }, { timeout: 120000 })
    if (res.code === 200) {
      messages.value.push({ role: 'assistant', content: res.data.reply, time: Date.now() })
    } else {
      messages.value.push({ role: 'assistant', content: '抱歉，出了点问题：' + res.message, time: Date.now() })
    }
  } catch (e) {
    const msg = (e.response && e.response.data && e.response.data.message) || '网络异常，请稍后再试'
    messages.value.push({ role: 'assistant', content: '抱歉，出错了：' + msg, time: Date.now() })
  } finally {
    loading.value = false
    scrollBottom()
  }
}

function quickAsk(s) {
  input.value = s
  send()
}

function clearChat() {
  if (!messages.value.length) {
    ElMessage.info('当前还没有对话内容')
    return
  }
  ElMessageBox.confirm('清空后本次咨询记录将无法恢复，确定继续吗？', '清空对话', {
    confirmButtonText: '确定清空',
    cancelButtonText: '再想想',
    type: 'warning'
  }).then(() => {
    messages.value = []
    startedAt.value = 0
    ElMessage.success('已清空，随时可以重新开始')
  }).catch(() => {})
}

/* ---------- 工具 ---------- */
function fmtTime(ts, full) {
  if (!ts) return ''
  const d = new Date(ts)
  const p = n => String(n).padStart(2, '0')
  const t = p(d.getHours()) + ':' + p(d.getMinutes())
  return full ? (p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + t) : t
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    ElMessage.success('已复制全文')
  } catch (e) {
    ElMessage.warning('复制失败，请手动选择文本')
  }
}

function saveChat() {
  if (!messages.value.length) return
  const d = new Date()
  const p = n => String(n).padStart(2, '0')
  const lines = [
    '解语轩 · 私人情感咨询记录',
    '咨询师：沈知微 · 私人专属 AI 咨询师',
    '咨询方式：' + curStyle.value.name,
    '导出时间：' + d.toLocaleString('zh-CN'),
    '合计：' + turns.value + ' 轮对话 · 时长 ' + durationText.value,
    '———————————————————————————',
    ''
  ]
  messages.value.forEach(m => {
    lines.push('［' + fmtTime(m.time, true) + '］' + (m.role === 'user' ? '我' : '沈知微') + '：')
    lines.push(m.content)
    lines.push('')
  })
  lines.push('———————————————————————————')
  lines.push('本记录由解语轩生成，仅供本人留存，不构成心理咨询或医疗诊断建议。')
  const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = '解语轩咨询记录_' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes()) + '.txt'
  a.click()
  URL.revokeObjectURL(url)
  ElMessage.success('本次对话已留存到本地')
}

/* ---------- 静心呼吸 ---------- */
const breathOpen = ref(false)
const breath = reactive({ phase: '准 备', left: 0, scale: 0.62, dur: 700, round: 1 })
let breathTimer = null
let breathBoot = null
const BREATH_SEQ = [
  { label: '吸 气', secs: 4, scale: 1 },
  { label: '屏 息', secs: 4, scale: 1 },
  { label: '呼 气', secs: 6, scale: 0.62 }
]
const BREATH_TOTAL = 14
const BREATH_ROUNDS = 3

function applyBreath(elapsed) {
  const t = elapsed % BREATH_TOTAL
  let acc = 0
  for (const s of BREATH_SEQ) {
    if (t < acc + s.secs) {
      breath.phase = s.label
      breath.scale = s.scale
      breath.dur = s.secs * 1000
      breath.left = acc + s.secs - t
      return
    }
    acc += s.secs
  }
}

function stopBreath() {
  if (breathTimer) { clearInterval(breathTimer); breathTimer = null }
}

function openBreath() {
  if (breathOpen.value) return
  breathOpen.value = true
  breath.phase = '准 备'
  breath.scale = 0.62
  breath.dur = 700
  breath.left = 0
  breath.round = 1
  breathBoot = setTimeout(() => {
    breathBoot = null
    let elapsed = 0
    applyBreath(elapsed)
    breathTimer = setInterval(() => {
      elapsed++
      breath.round = Math.min(BREATH_ROUNDS, Math.floor(elapsed / BREATH_TOTAL) + 1)
      applyBreath(elapsed)
      if (elapsed >= BREATH_TOTAL * BREATH_ROUNDS) {
        stopBreath()
        breath.phase = '完 成'
        breath.left = 0
        breath.scale = 1
        breath.dur = 900
      }
    }, 1000)
  }, 800)
}

function closeBreath() {
  stopBreath()
  if (breathBoot) { clearTimeout(breathBoot); breathBoot = null }
  breathOpen.value = false
}

/* ---------- 生命周期 ---------- */
/** 把草稿填进输入栏（不自动发送），挂载时与订阅时共用 */
function applyDraft(draft) {
  if (!draft || !draft.text) return
  input.value = draft.text
  draftFrom.value = draft.from || '观心阁'
  // ⚠️ preventScroll：输入栏在面板底部，默认 focus 会把整页滚到它身上，
  // 把 Layout 按章节做的定位顶掉（观心阁跳过来时会停在半空，top=-406）
  nextTick(() => { if (inputRef.value && inputRef.value.focus) inputRef.value.focus({ preventScroll: true }) })
  ElMessage.success('已带入自测结果，可先补充几句再发送')
}

let offDraft = null
onMounted(() => {
  tickTimer = setInterval(() => { if (startedAt.value) tick.value++ }, 1000)
  // 观心阁带过来的自测结果：只领一次（取走即清空），填进输入栏但不自动发送，
  // 把「要不要发、要不要补充」留给人自己决定。
  // ⚠️ 长卷里本页常驻，观心阁是在本页已经挂载之后才写草稿的 ——
  // 光靠挂载时领会漏，所以同时订阅（见 utils/chatDraft.js）
  applyDraft(takeChatDraft())
  offDraft = onChatDraft(applyDraft)
})
onBeforeUnmount(() => {
  if (offDraft) offDraft()
  clearInterval(tickTimer)
  stopBreath()
  if (breathBoot) clearTimeout(breathBoot)
})
</script>

<style scoped>
/* ============ 布局 ============ */
.chat-page {
  max-width: 1240px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: 264px minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}

/* ============ 左侧雅集栏 ============ */
.room-side { display: flex; flex-direction: column; gap: 14px; }
.room-card {
  position: relative;
  background: linear-gradient(180deg, rgba(255, 253, 246, 0.92), rgba(255, 251, 240, 0.82));
  border: 1px solid rgba(184, 134, 11, 0.32);
  border-radius: 6px;
  padding: 16px 15px;
  box-shadow: 0 8px 24px rgba(120, 92, 40, 0.1), inset 0 0 30px rgba(184, 134, 11, 0.05);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}
.room-card::before {
  content: '';
  position: absolute; top: 6px; left: 6px;
  width: 12px; height: 12px;
  border-top: 1px solid var(--gold-3);
  border-left: 1px solid var(--gold-3);
  opacity: 0.75;
}

/* --- 咨询师名牌 --- */
.doctor-card { text-align: center; padding-top: 20px; }
.doc-figure { position: relative; width: 92px; margin: 0 auto 12px; }
/* 头像：照片 + 描金圆环 + 暖金柔光，与古风 UI 融合 */
.doc-portrait {
  position: relative;
  width: 92px; height: 92px;
  border-radius: 50%;
  overflow: hidden;
  background:
    linear-gradient(#fffdf6, #fffdf6) padding-box,
    linear-gradient(135deg, #c09a2c 0%, #e6c860 46%, #8a2b1e 100%) border-box;
  border: 1.8px solid transparent;
  box-shadow:
    0 4px 16px rgba(120, 92, 40, 0.26),
    0 0 0 4px rgba(255, 253, 246, 0.66),
    0 0 16px rgba(201, 153, 47, 0.32);
}
.doc-photo {
  width: 100%; height: 100%;
  display: block;
  object-fit: cover;
  object-position: 61% center;
  filter: saturate(1.04) contrast(1.02);
}
/* 暖金柔光，压住照片的冷调 */
.doc-portrait::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(circle at 50% 76%, rgba(201, 153, 47, 0.2), transparent 62%),
    radial-gradient(circle at 50% 8%, rgba(255, 253, 246, 0.16), transparent 52%);
}
.doc-online {
  position: absolute; right: 4px; bottom: 6px;
  width: 11px; height: 11px; border-radius: 50%;
  background: #3f9e78;
  border: 2px solid #fffdf6;
  box-shadow: 0 0 10px rgba(63, 158, 120, 0.85);
  animation: onlinePulse 2.4s ease-in-out infinite;
}
@keyframes onlinePulse {
  0%, 100% { box-shadow: 0 0 8px rgba(63, 158, 120, 0.7); }
  50% { box-shadow: 0 0 16px rgba(63, 158, 120, 1); }
}
.doc-name {
  font-family: var(--font-serif);
  font-size: 19px; font-weight: 700; letter-spacing: 3px;
  background: linear-gradient(100deg, #7d5a0c, #a8791a 40%, #d4b45c 60%, #96690a);
  -webkit-background-clip: text; background-clip: text; color: transparent;
}
.doc-cred { font-size: 12px; color: var(--text-2); margin-top: 5px; letter-spacing: 0.4px; }
.doc-tags { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; margin: 12px 0 13px; }
.doc-tags span {
  font-size: 12px; padding: 2px 9px; border-radius: 2px;
  color: var(--gold-3);
  background: rgba(184, 134, 11, 0.1);
  border: 1px solid rgba(184, 134, 11, 0.3);
}
.doc-meta {
  display: flex; justify-content: space-around;
  padding-top: 12px;
  border-top: 1px solid rgba(184, 134, 11, 0.16);
}
.doc-meta > div { display: flex; flex-direction: column; align-items: center; gap: 2px; }
.doc-meta b { font-family: var(--font-num); font-size: 15px; color: var(--gold-2); letter-spacing: 0.5px; }
.doc-meta i { font-style: normal; font-size: 12px; color: var(--text-3); letter-spacing: 0.5px; }

/* --- 小标题 --- */
.rc-head {
  display: flex; align-items: center; gap: 7px;
  font-family: var(--font-serif);
  font-size: 13px; font-weight: 700; letter-spacing: 2px;
  color: var(--gold-2);
  margin-bottom: 11px;
}
.rc-dash { width: 3px; height: 12px; background: linear-gradient(180deg, var(--gold-1), var(--zitan)); border-radius: 1px; }

/* --- 咨询方式 --- */
.style-list { display: flex; flex-direction: column; gap: 8px; }
.style-item {
  border: 1px solid rgba(184, 134, 11, 0.24);
  background: var(--panel-2);
  border-radius: 4px;
  padding: 9px 11px;
  cursor: pointer;
  transition: all 0.2s ease;
}
.style-item:hover { border-color: rgba(184, 134, 11, 0.55); background: var(--panel); transform: translateX(2px); }
.style-item.active {
  border-color: var(--gold-2);
  background: linear-gradient(120deg, rgba(184, 134, 11, 0.14), rgba(255, 253, 246, 0.9));
  box-shadow: 0 0 14px rgba(184, 134, 11, 0.22), inset 0 0 18px rgba(184, 134, 11, 0.06);
}
.si-top { display: flex; align-items: center; justify-content: space-between; }
.si-name { font-family: var(--font-serif); font-size: 13.5px; font-weight: 700; color: var(--text-1); letter-spacing: 1px; }
.style-item.active .si-name { color: var(--gold-3); }
.si-check {
  width: 13px; height: 13px; border-radius: 50%;
  border: 1px solid rgba(184, 134, 11, 0.4);
  position: relative; transition: all 0.2s;
}
.style-item.active .si-check { background: var(--gold-2); border-color: var(--gold-2); box-shadow: 0 0 10px rgba(184, 134, 11, 0.6); }
.style-item.active .si-check::after {
  content: ''; position: absolute; left: 4px; top: 1px;
  width: 3px; height: 7px;
  border-right: 1.6px solid #fffdf6;
  border-bottom: 1.6px solid #fffdf6;
  transform: rotate(42deg);
}
.si-desc { font-size: 12px; color: var(--text-3); margin-top: 3px; letter-spacing: 0.3px; }

/* --- 雅集小笺 --- */
.tool-btn {
  width: 100%;
  display: flex; align-items: center; justify-content: center; gap: 7px;
  padding: 9px 10px;
  margin-bottom: 8px;
  font-family: var(--font-serif);
  font-size: 13.5px; letter-spacing: 1px;
  color: var(--gold-3);
  background: var(--panel-2);
  border: 1px solid rgba(184, 134, 11, 0.34);
  border-radius: 3px;
  cursor: pointer;
  transition: all 0.2s ease;
}
.tool-btn:last-of-type { margin-bottom: 0; }
.tool-btn:hover:not(:disabled) {
  color: var(--gold-hi);
  border-color: var(--gold-2);
  background: linear-gradient(120deg, rgba(184, 134, 11, 0.16), rgba(255, 253, 246, 0.9));
  box-shadow: 0 0 16px rgba(184, 134, 11, 0.26);
}
.tool-btn:disabled { opacity: 0.42; cursor: not-allowed; }
.privacy {
  display: flex; align-items: center; gap: 5px; justify-content: center;
  margin-top: 11px; padding-top: 10px;
  border-top: 1px dashed rgba(184, 134, 11, 0.2);
  font-size: 12px; color: var(--text-3); letter-spacing: 0.3px;
}

/* ============ 右侧对话面板 ============ */
.chat-panel {
  display: flex; flex-direction: column;
  padding: 8px 12px 12px;
  height: calc(100vh - 130px);
  min-height: 560px;
}
.chat-panel > *:not(.room-glow) { position: relative; z-index: 1; }
.room-glow {
  position: absolute; inset: 0; z-index: 0;
  border-radius: 6px;
  pointer-events: none;
  background:
    radial-gradient(ellipse 70% 34% at 50% 0%, rgba(201, 153, 47, 0.13), transparent 70%),
    radial-gradient(ellipse 40% 50% at 100% 100%, rgba(138, 43, 30, 0.06), transparent 70%);
}

/* --- 头部 --- */
.chat-head {
  display: flex; align-items: center; gap: 12px;
  padding: 10px 8px 14px;
  border-bottom: 1px solid rgba(201, 153, 47, 0.16);
}
.head-text { flex: 1; min-width: 0; }
.chat-title {
  font-family: var(--font-serif);
  font-size: 17px; font-weight: 700; letter-spacing: 3px;
  background: linear-gradient(90deg, #c09a2c, #8a2b1e);
  -webkit-background-clip: text; background-clip: text; color: transparent;
}
.chat-sub { font-size: 12.5px; color: var(--text-2); margin-top: 4px; letter-spacing: 0.4px; }
.clear-btn { border-color: rgba(201, 48, 43, 0.4) !important; color: #c0503f !important; }
.clear-btn:hover { border-color: #c9302b !important; color: #c0503f !important; box-shadow: 0 0 12px rgba(201, 48, 43, 0.25) !important; }

/* --- 消息区 --- */
.msg-area {
  flex: 1; min-height: 0;
  overflow-y: auto;
  padding: 18px 8px;
  display: flex; flex-direction: column; gap: 16px;
}

/* --- 空状态 --- */
.empty-chat { display: flex; flex-direction: column; align-items: center; padding: 24px 0 10px; }
.greet-seal {
  width: 46px; height: 46px; border-radius: 3px;
  display: flex; align-items: center; justify-content: center;
  font-family: var(--font-serif); font-size: 24px; font-weight: 700;
  color: #fffdf6;
  background: linear-gradient(150deg, #b8232f, #8a1a22);
  box-shadow: 0 4px 16px rgba(184, 35, 47, 0.32), inset 0 0 12px rgba(255, 255, 255, 0.14);
}
.empty-main {
  margin: 16px 0 8px;
  font-family: var(--font-serif);
  font-size: 17px; font-weight: 700; letter-spacing: 4px;
  background: linear-gradient(100deg, #7d5a0c, #a8791a 40%, #d4b45c 60%, #96690a);
  -webkit-background-clip: text; background-clip: text; color: transparent;
}
.empty-tip { margin: 0 0 22px; font-size: 13px; line-height: 1.9; color: var(--text-2); text-align: center; }
.sug-label {
  font-size: 12px; color: var(--text-3); letter-spacing: 2px; margin-bottom: 11px;
  display: flex; align-items: center; gap: 8px;
}
.sug-label::before, .sug-label::after {
  content: ''; width: 26px; height: 1px;
  background: linear-gradient(90deg, transparent, rgba(184, 134, 11, 0.45));
}
.sug-label::after { background: linear-gradient(90deg, rgba(184, 134, 11, 0.45), transparent); }
.suggestions { display: flex; flex-direction: column; gap: 10px; width: 100%; max-width: 460px; }
.sug {
  display: flex; align-items: center; gap: 9px;
  background: var(--panel);
  border: 1px solid rgba(201, 153, 47, 0.4);
  border-radius: 4px;
  padding: 11px 14px; font-size: 13.5px; color: var(--text-1);
  cursor: pointer; transition: all 0.18s;
  box-shadow: 0 2px 10px rgba(120, 92, 40, 0.1);
}
.sug:hover {
  border-color: var(--gold-2);
  background: var(--panel-2);
  box-shadow: 0 0 16px rgba(201, 153, 47, 0.35);
  transform: translateX(3px);
}
.sug .el-icon { color: var(--gold-3); }

/* --- 消息 --- */
.msg-row { display: flex; gap: 9px; align-items: flex-start; }
.msg-row.user { justify-content: flex-end; }
.mini-seal {
  flex: 0 0 30px; width: 30px; height: 30px; border-radius: 3px;
  display: flex; align-items: center; justify-content: center;
  font-family: var(--font-serif); font-size: 13px; font-weight: 700;
  color: #fffdf6;
  background: linear-gradient(150deg, #a8791a, #8a2b1e);
  box-shadow: 0 2px 8px rgba(138, 43, 30, 0.28);
  margin-top: 2px;
  user-select: none;
}
.mini-seal.user { background: linear-gradient(150deg, #b8232f, #7d1a20); }
.bubble-wrap { max-width: 76%; display: flex; flex-direction: column; }
.msg-row.user .bubble-wrap { align-items: flex-end; }
.bubble {
  padding: 12px 16px;
  font-size: 14.5px;
  line-height: 1.75;
  white-space: pre-wrap;
  word-break: break-word;
  border-radius: 4px;
}
.bubble.user {
  background: linear-gradient(135deg, #a8791a, #8a2b1e);
  color: #fffdf6;
  box-shadow: 0 0 16px rgba(201, 153, 47, 0.3);
}
/* 助手气泡跟随主题：浅色是奶白纸笺，墨夜是深玻璃 ——
   写死米白的话，整屏深色对话里会挂着几块亮纸片，读长回复也刺眼。 */
.bubble.assistant {
  background: var(--panel-2);
  color: var(--text-1);
  border: 1px solid var(--border-strong);
  box-shadow: 0 3px 14px rgba(0, 0, 0, 0.06), 0 0 16px var(--glow);
}
.msg-foot {
  display: flex; align-items: center; gap: 10px;
  margin-top: 5px; padding: 0 3px;
  font-size: 12px; color: var(--text-3);
  font-family: var(--font-num);
  height: 16px;
}
.mini-act {
  border: none; background: none; cursor: pointer;
  font-size: 12px; color: var(--text-3);
  padding: 0;
  opacity: 0;
  transition: opacity 0.2s, color 0.2s;
  font-family: var(--font-sans);
}
.msg-row:hover .mini-act { opacity: 1; }
.mini-act:hover { color: var(--gold-2); text-decoration: underline; }
.thinking { font-family: var(--font-sans); font-size: 12px; color: var(--gold-3); letter-spacing: 0.5px; }

/* --- 打字动画 --- */
.typing { display: inline-flex; gap: 5px; padding: 15px 16px; }
.typing span {
  width: 7px; height: 7px; border-radius: 50%;
  background: #c09a2c;
  box-shadow: 0 0 8px #c09a2c;
  animation: blink 1.2s infinite;
}
.typing span:nth-child(2) { animation-delay: 0.2s; }
.typing span:nth-child(3) { animation-delay: 0.4s; }
@keyframes blink { 0%, 80%, 100% { opacity: 0.25; } 40% { opacity: 1; } }

/* --- 输入区 --- */
.input-wrap { padding-top: 8px; border-top: 1px solid rgba(201, 153, 47, 0.14); }
.input-tools {
  display: flex; align-items: center; gap: 10px;
  padding: 0 8px 7px;
  font-size: 12px; color: var(--text-3);
}
.it-style { display: flex; align-items: center; gap: 5px; color: var(--gold-3); letter-spacing: 0.5px; }
.it-style .sw {
  width: 5px; height: 5px; border-radius: 50%;
  background: var(--gold-2);
  box-shadow: 0 0 7px var(--gold-2);
}
/* 「来自观心阁」的草稿标记：提示这段话不是用户自己敲的 */
.it-draft {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 1px 8px 1px 6px;
  border-radius: 2px;
  font-size: 12px; letter-spacing: 0.5px;
  color: var(--gold-3);
  background: rgba(184, 134, 11, 0.1);
  border: 1px solid rgba(184, 134, 11, 0.3);
}
.it-draft .el-icon { font-size: 13px; }
.it-hint { margin-left: auto; }
.it-count { font-family: var(--font-num); }
.input-bar { display: flex; gap: 12px; align-items: flex-end; padding: 0 8px 2px; }
.chat-input :deep(.el-textarea__inner) { font-size: 14px; border-radius: 4px; padding: 10px 14px; }
.send-btn { height: 52px; border-radius: 4px; padding: 0 26px; font-weight: 600; letter-spacing: 1px; }
.input-note {
  font-size: 12px; color: var(--text-3);
  text-align: center; padding: 6px 0 0;
  font-family: var(--font-num);
}

/* ============ 静心呼吸弹层 ============ */
.breath-mask {
  position: fixed; inset: 0; z-index: 3000;
  display: flex; align-items: center; justify-content: center;
  background: radial-gradient(ellipse at center, rgba(24, 14, 6, 0.72), rgba(14, 8, 4, 0.88));
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
}
.breath-box {
  width: 400px; max-width: 90vw;
  padding: 30px 28px 22px;
  border-radius: 8px;
  text-align: center;
  background: linear-gradient(180deg, rgba(255, 253, 246, 0.97), rgba(247, 236, 210, 0.95));
  border: 1px solid rgba(138, 98, 8, 0.6);
  /* 浅纸盒别再压 40% 黑的重投影（深色期遗留），换成墨褐低透明 + 一圈弱描金光 */
  box-shadow: 0 0 50px rgba(184, 134, 11, 0.22), 0 26px 70px -30px rgba(120, 92, 40, 0.55);
}
.bb-head { margin-bottom: 22px; }
.bb-title {
  display: block;
  font-family: var(--font-serif);
  font-size: 19px; font-weight: 700; letter-spacing: 5px;
  background: linear-gradient(100deg, #7d5a0c, #a8791a 40%, #d4b45c 60%, #96690a);
  -webkit-background-clip: text; background-clip: text; color: transparent;
}
.bb-sub { display: block; margin-top: 7px; font-size: 12.5px; color: var(--text-2); letter-spacing: 1.5px; }
.bb-stage { position: relative; height: 210px; display: flex; align-items: center; justify-content: center; }
.bb-ring {
  position: absolute; border-radius: 50%;
  border: 1px solid rgba(184, 134, 11, 0.28);
}
.bb-ring.outer { width: 200px; height: 200px; border-style: dashed; animation: ringSpin 34s linear infinite; }
.bb-ring.inner { width: 152px; height: 152px; border-color: rgba(184, 134, 11, 0.16); }
@keyframes ringSpin { to { transform: rotate(360deg); } }
.bb-core {
  width: 118px; height: 118px; border-radius: 50%;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px;
  transform-origin: center;
  transition-property: transform;
  transition-timing-function: cubic-bezier(0.37, 0, 0.63, 1);
  background: radial-gradient(circle at 34% 28%, #fffdf6, #f0dea9 58%, #d9c184);
  border: 1px solid rgba(184, 134, 11, 0.5);
  box-shadow: 0 0 34px rgba(184, 134, 11, 0.45), inset 0 0 26px rgba(255, 255, 255, 0.6);
}
.bb-phase {
  font-family: var(--font-serif);
  font-size: 17px; font-weight: 700; letter-spacing: 3px;
  color: #7d5a0c;
}
.bb-sec { font-family: var(--font-num); font-size: 13px; color: var(--text-2); }
.bb-rounds { display: flex; align-items: center; justify-content: center; gap: 8px; margin: 16px 0 16px; }
.bb-rounds i {
  width: 7px; height: 7px; border-radius: 50%;
  background: rgba(184, 134, 11, 0.2);
  transition: all 0.3s;
}
.bb-rounds i.done { background: var(--gold-2); box-shadow: 0 0 10px rgba(184, 134, 11, 0.75); }
.bb-foot {
  display: flex; align-items: center; justify-content: space-between;
  padding-top: 14px;
  border-top: 1px solid rgba(184, 134, 11, 0.18);
  font-size: 12px; color: var(--text-3); letter-spacing: 0.5px;
}
.bb-close {
  padding: 5px 16px; border-radius: 3px; cursor: pointer;
  font-family: var(--font-serif); font-size: 13px; letter-spacing: 1px;
  color: var(--gold-3);
  background: var(--panel-2);
  border: 1px solid rgba(184, 134, 11, 0.42);
  transition: all 0.2s;
}
.bb-close:hover { color: var(--gold-hi); border-color: var(--gold-2); box-shadow: 0 0 14px rgba(184, 134, 11, 0.3); }
.breath-fade-enter-active, .breath-fade-leave-active { transition: opacity 0.35s ease; }
.breath-fade-enter-from, .breath-fade-leave-to { opacity: 0; }

/* ============ 响应式 ============ */
@media (max-width: 1040px) {
  .chat-page { grid-template-columns: minmax(0, 1fr); }
  .room-side { flex-direction: row; flex-wrap: wrap; }
  .room-side > .room-card { flex: 1 1 240px; }
  .doctor-card { flex: 1 1 100%; }
  .doc-meta { justify-content: space-evenly; }
  .chat-panel { height: calc(100vh - 150px); }
}

/* ============ 手机端 ============
   桌面是「左栏三张卡 + 右侧对话」，手机上一栏到底时，三张卡会先吃掉整整一屏，
   用户要往下翻才能看见对话框 —— 这是截图上最刺眼的问题。
   处理办法：.room-side 用 display:contents 拆开，三张卡变成 .chat-page 的直接网格项，
   再用 order 重新排：铭牌（窄条）→ 对话（占满主视野）→ 咨询方式 → 雅集小笺。 */
@media (max-width: 640px) {
  .room-side { display: contents; }
  .chat-page { gap: 10px; }

  /* 1) 咨询师铭牌 → 横向窄条：头像 46 + 姓名/资质 + 两项数据 */
  .doctor-card {
    order: 1;
    display: grid;
    grid-template-columns: 46px minmax(0, 1fr) auto;
    grid-template-areas:
      'fig name meta'
      'fig cred meta';
    align-items: center;
    column-gap: 11px;
    row-gap: 2px;
    text-align: left;
    padding: 10px 12px;
  }
  .doc-figure { grid-area: fig; width: 46px; margin: 0; }
  .doc-portrait { width: 46px; height: 46px; border-width: 1.4px; box-shadow: 0 3px 10px rgba(120, 92, 40, 0.24), 0 0 0 3px rgba(255, 253, 246, 0.66); }
  .doc-online { width: 9px; height: 9px; right: 1px; bottom: 1px; }
  .doc-name { grid-area: name; font-size: 15px; letter-spacing: 2px; align-self: end; }
  .doc-cred { grid-area: cred; font-size: 12px; letter-spacing: 0; margin-top: 0; line-height: 1.4; align-self: start; }
  .doc-tags { display: none; }
  .doc-meta {
    grid-area: meta;
    gap: 12px;
    padding: 0 0 0 11px;
    border-top: none;
    border-left: 1px solid rgba(184, 134, 11, 0.18);
    justify-content: flex-start;
  }
  .doc-meta b { font-size: 13px; }
  .doc-meta i { font-size: 12px; letter-spacing: 0; }

  /* 2) 对话主体：占一屏，输入区常驻底部 */
  .chat-panel {
    order: 2;
    height: calc(100vh - 205px);
    height: calc(100dvh - 205px);
    min-height: 380px;
    max-height: 760px;
    padding: 6px 10px 10px;
  }
  .chat-head { gap: 8px; padding: 7px 2px 10px; }
  .chat-title { font-size: 15px; letter-spacing: 2px; }
  .chat-sub { font-size: 12px; letter-spacing: 0; line-height: 1.5; margin-top: 3px; }
  /* 手机上「知心解语 · 私人情感咨询室 — 当前方式：共情陪伴」一行放不下会折成两行并把
     「陪伴」单独甩到下一行；页头已经有这句身份说明，这里只留当前方式 */
  .cs-brand { display: none; }
  .clear-btn { height: 32px; padding: 0 10px; font-size: 13px; flex: 0 0 auto; }

  .msg-area { padding: 12px 2px; gap: 12px; }
  .mini-seal { flex: 0 0 26px; width: 26px; height: 26px; font-size: 13px; }
  .msg-row { gap: 7px; }
  .bubble-wrap { max-width: 84%; }
  .bubble { padding: 10px 13px; font-size: 14px; line-height: 1.7; }
  .msg-foot { height: auto; gap: 8px; }
  /* 触摸设备没有 hover，复制按钮必须常显，否则永远摸不到 */
  .mini-act { opacity: 1; padding: 4px 2px; }

  /* 空状态收一档，让四枚示例按钮尽量落在视野内 */
  .empty-chat { padding: 10px 0 4px; }
  .greet-seal { width: 40px; height: 40px; font-size: 20px; }
  .empty-main { margin: 12px 0 6px; font-size: 16px; letter-spacing: 3px; }
  .empty-tip { font-size: 13.5px; line-height: 1.75; margin-bottom: 16px; }
  .sug-label { font-size: 12px; letter-spacing: 1.5px; margin-bottom: 9px; }
  .suggestions { gap: 8px; }
  .sug { padding: 9px 12px; font-size: 13px; gap: 8px; }

  /* 3) 咨询方式 → 横向 chip 条（说明文字在 4 字名称前撑成两行，收掉） */
  .room-side > .room-card:nth-child(2) { order: 3; padding: 10px 11px 11px; }
  .room-side > .room-card:nth-child(2) .rc-head { margin-bottom: 8px; font-size: 13px; letter-spacing: 1.5px; }
  .room-side > .room-card:nth-child(2) .style-list {
    flex-direction: row;
    gap: 7px;
    overflow-x: auto;
    padding: 2px 1px 4px;
    scrollbar-width: none;
  }
  .room-side > .room-card:nth-child(2) .style-list::-webkit-scrollbar { display: none; }
  .room-side > .room-card:nth-child(2) .style-item {
    flex: 0 0 auto;
    padding: 7px 12px;
    border-radius: 999px;
  }
  .room-side > .room-card:nth-child(2) .style-item:hover { transform: none; }
  .room-side > .room-card:nth-child(2) .si-top { gap: 0; }
  .room-side > .room-card:nth-child(2) .si-name { font-size: 13px; letter-spacing: 0.5px; }
  .room-side > .room-card:nth-child(2) .si-check,
  .room-side > .room-card:nth-child(2) .si-desc { display: none; }
  .room-side > .room-card:nth-child(2) .style-item.active { box-shadow: 0 0 10px rgba(184, 134, 11, 0.22); }

  /* 4) 雅集小笺 → 两枚按钮并排 */
  .room-side > .room-card:nth-child(3) {
    order: 4;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    padding: 10px 11px 11px;
  }
  .room-side > .room-card:nth-child(3) .rc-head { flex: 1 1 100%; margin-bottom: 2px; font-size: 13px; letter-spacing: 1.5px; }
  .room-side > .room-card:nth-child(3) .tool-btn {
    width: auto;
    flex: 1 1 0;
    min-width: 0;
    margin-bottom: 0;
    padding: 10px 6px;
    font-size: 13px;
    letter-spacing: 0.5px;
  }
  .room-side > .room-card:nth-child(3) .privacy { flex: 1 1 100%; margin-top: 0; padding-top: 8px; font-size: 12px; }

  /* 输入区：手机上虚拟键盘回车即发送，桌面快捷键提示反而是噪音 */
  .input-wrap { padding-top: 7px; }
  .input-tools { padding: 0 0 6px; gap: 8px; font-size: 12px; }
  .it-hint { display: none; }
  .input-tools .it-style { margin-left: auto; }
  .input-bar { gap: 8px; padding: 0; }
  .chat-input :deep(.el-textarea__inner) { font-size: 14px; padding: 9px 11px; }
  .send-btn { height: 44px; padding: 0 16px; font-size: 14px; letter-spacing: 0; }
  .input-note { font-size: 12px; line-height: 1.5; padding-top: 5px; }
}

@media (max-width: 380px) {
  .doctor-card { grid-template-columns: 42px minmax(0, 1fr); grid-template-areas: 'fig name' 'fig cred'; }
  .doc-figure, .doc-portrait { width: 42px; height: 42px; }
  .doc-meta { display: none; }
  .send-btn { padding: 0 12px; }
}
</style>
