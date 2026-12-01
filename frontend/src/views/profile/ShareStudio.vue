<template>
  <div class="share-wrap">
    <div class="share-grid">
      <!-- 左：选择 -->
      <div class="cyber-panel pick-panel">
        <div class="panel-head"><span class="head-text">撷 芳 · 制 笺</span></div>
        <div class="pick-body">
          <div class="f-label">选一段内容</div>
          <el-select v-model="sel" placeholder="从手札或情事里挑一段" class="full">
            <el-option-group label="手札">
              <el-option v-for="d in store.diaries" :key="'d' + d.id" :value="'diary:' + d.id"
                         :label="(d.title || firstLine(d.content) || '无题') + ' · ' + d.date" />
            </el-option-group>
            <el-option-group label="情事">
              <el-option v-for="m in store.memories" :key="'m' + m.id" :value="'memory:' + m.id"
                         :label="m.title + ' · ' + m.date" />
            </el-option-group>
          </el-select>
          <div v-if="!hasContent" class="no-content">
            手札和情事都还是空的 —— 先去 <a class="link" @click="$emit('go-diary')">写一篇</a>
            或 <a class="link" @click="$emit('go-memory')">记一段</a>，再回来制笺。
          </div>

          <div class="f-label mt">选笺纸</div>
          <div class="style-row">
            <div v-for="s in SHARE_STYLES" :key="s.id" class="style-item"
                 :class="{ active: styleId === s.id }" @click="styleId = s.id">
              <span class="style-dot" :style="{ background: s.paper, borderColor: s.edge }"></span>
              <div class="style-meta">
                <div class="style-name">{{ s.name }}</div>
                <div class="style-desc">{{ s.desc }}</div>
              </div>
            </div>
          </div>

          <div class="f-label mt">附言（会写进卡片底部）</div>
          <el-input v-model="note" type="textarea" :rows="2" resize="none" maxlength="40"
                    placeholder="如：愿你我都被温柔以待" />

          <div class="vis-row">
            <el-switch v-model="isPublic" active-text="公开" inactive-text="私密" inline-prompt />
            <span class="vis-hint">{{ isPublic ? '会标上「公开」并收进分享厅' : '只存在本机' }}</span>
          </div>

          <div class="btn-row">
            <el-button type="primary" :disabled="!current" @click="saveCard">
              <el-icon><Picture /></el-icon>导出图片
            </el-button>
            <el-button :disabled="!current" @click="copyText">
              <el-icon><CopyDocument /></el-icon>复制文字
            </el-button>
            <el-button :disabled="!current" @click="keepShare">
              <el-icon><Star /></el-icon>存进分享厅
            </el-button>
          </div>
          <div class="privacy-note">
            所有内容都只存在你自己的浏览器里；「导出图片 / 复制文字」是把内容带去别处的唯一方式。
          </div>
        </div>
      </div>

      <!-- 右：预览 -->
      <div class="preview-side">
        <div class="cyber-panel preview-holder">
          <div v-if="current" ref="cardRef" class="share-card"
               :style="{ background: curStyle.paper, color: curStyle.text, borderColor: curStyle.edge }">
            <span class="corner tl" :style="{ borderColor: curStyle.edge }"></span>
            <span class="corner tr" :style="{ borderColor: curStyle.edge }"></span>
            <span class="corner bl" :style="{ borderColor: curStyle.edge }"></span>
            <span class="corner br" :style="{ borderColor: curStyle.edge }"></span>

            <div class="sc-brand" :style="{ color: curStyle.edge }">解 语 轩 · 撷 芳 笺</div>
            <div class="sc-title">{{ current.title }}</div>
            <div class="sc-rule" :style="{ background: curStyle.edge }"></div>
            <div class="sc-body">{{ current.body }}</div>
            <div v-if="note" class="sc-note" :style="{ borderColor: curStyle.edge + '88' }">{{ note }}</div>
            <div class="sc-foot">
              <span class="sc-date">{{ current.date }}</span>
              <span class="sc-sign">
                <span class="sc-name">{{ signName }}</span>
                <span class="sc-seal" :style="{ background: curStyle.edge, color: curStyle.paper }">{{ signChar }}</span>
              </span>
            </div>
          </div>
          <div v-else class="preview-empty">
            <div class="pe-mark">笺</div>
            <div class="pe-text">选 一 段 内 容 ， 右 侧 即 成 笺</div>
          </div>
        </div>

        <!-- 分享厅 -->
        <div class="cyber-panel hall-panel">
          <div class="panel-head">
            <span class="head-text">分 享 厅</span>
            <span class="head-sub">{{ store.shares.length }} 张笺</span>
          </div>
          <div v-if="store.shares.length" class="hall-list">
            <div v-for="s in store.shares" :key="s.id" class="hall-item">
              <span class="hall-type" :class="s.refType">{{ s.refType === 'diary' ? '札' : '事' }}</span>
              <div class="hall-main">
                <div class="hall-title">{{ s.title }}</div>
                <div class="hall-meta">
                  {{ styleName(s.style) }}
                  <span v-if="s.visibility === 'public'" class="hall-pub">· 公开</span>
                  · {{ fmtTime(s.createdAt) }}
                </div>
              </div>
              <el-icon class="hall-op" title="复制文字" @click="copyShare(s)"><CopyDocument /></el-icon>
              <el-icon class="hall-op danger" title="删除" @click="drop(s)"><Delete /></el-icon>
            </div>
          </div>
          <div v-else class="hall-empty">还没有制过笺</div>
        </div>
      </div>
    </div>

    <canvas ref="canvasRef" class="hidden-canvas"></canvas>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Picture, CopyDocument, Star, Delete } from '@element-plus/icons-vue'
import {
  store, SHARE_STYLES, avatarSrc, presetOf, fmtTime, addShare, deleteShare
} from '../../utils/personalStore'

const props = defineProps({ initial: { type: Object, default: null } })
defineEmits(['go-diary', 'go-memory'])

const sel = ref('')
const styleId = ref(store.prefs.shareStyle || 'plain')
const note = ref('')
const isPublic = ref(false)
const canvasRef = ref(null)

const hasContent = computed(() => store.diaries.length > 0 || store.memories.length > 0)
const curStyle = computed(() => SHARE_STYLES.find((s) => s.id === styleId.value) || SHARE_STYLES[0])

const current = computed(() => {
  if (!sel.value) return null
  const [type, id] = sel.value.split(':')
  if (type === 'diary') {
    const d = store.diaries.find((x) => x.id === id)
    if (!d) return null
    return { type, id, title: d.title || '无 题', body: d.content || '', date: d.date }
  }
  const m = store.memories.find((x) => x.id === id)
  if (!m) return null
  return { type, id, title: m.title, body: m.desc || '', date: m.date }
})

const loginName = computed(() => {
  try {
    const u = JSON.parse(localStorage.getItem('user') || 'null')
    return (u && (u.nickname || u.username)) || ''
  } catch { return '' }
})
const signName = computed(() => store.profile.nickname || loginName.value || '无名氏')
const signChar = computed(() => signName.value.slice(0, 1))

watch(() => props.initial, (v) => {
  if (v && v.type && v.id) sel.value = `${v.type}:${v.id}`
}, { immediate: true })
watch(styleId, (v) => { store.prefs.shareStyle = v })

function firstLine(text) {
  return String(text || '').split('\n').find((l) => l.trim()) || ''
}
function styleName(id) {
  const s = SHARE_STYLES.find((x) => x.id === id)
  return s ? s.name : id
}

/* ---------------- 复制 ---------------- */
async function doCopy(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch (e) { /* 落到下面的兜底方案 */ }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  } catch (e) {
    return false
  }
}
function shareText(data) {
  const lines = [`《${data.title}》`, '']
  if (data.body) lines.push(data.body)
  if (data.note) lines.push('', `（${data.note}）`)
  lines.push('', `—— ${signName.value} · ${data.date}`, '撷自 解语轩')
  return lines.join('\n')
}
async function copyText() {
  if (!current.value) return
  const ok = await doCopy(shareText({ ...current.value, note: note.value }))
  ok ? ElMessage.success('文字已复制') : ElMessage.error('复制失败，请手动选中复制')
}
async function copyShare(s) {
  const ok = await doCopy(shareText(s))
  ok ? ElMessage.success('文字已复制') : ElMessage.error('复制失败')
}

/* ---------------- 存进分享厅 ---------------- */
function keepShare() {
  if (!current.value) return
  addShare({
    refType: current.value.type,
    refId: current.value.id,
    title: current.value.title,
    excerpt: String(current.value.body || '').slice(0, 60),
    style: styleId.value,
    note: note.value,
    visibility: isPublic.value ? 'public' : 'private'
  })
  ElMessage.success('已存进分享厅')
}

async function drop(s) {
  try {
    await ElMessageBox.confirm(`「${s.title}」这张笺将从分享厅移除。确定吗？`, '移除分享笺', {
      type: 'warning', confirmButtonText: '移除', cancelButtonText: '算了'
    })
  } catch { return }
  deleteShare(s.id)
  ElMessage.success('已移除')
}

/* ---------------- 导出图片（canvas 手绘卡片） ---------------- */
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}
function wrapText(ctx, text, maxWidth) {
  const out = []
  String(text || '').split('\n').forEach((para) => {
    if (!para.trim()) { out.push(''); return }
    let line = ''
    for (const ch of para) {
      if (ctx.measureText(line + ch).width > maxWidth && line) {
        out.push(line)
        line = ch
      } else {
        line += ch
      }
    }
    out.push(line)
  })
  return out
}
function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

async function saveCard() {
  const data = current.value
  if (!data) return
  const W = 820, H = 1120, PAD = 62
  const canvas = canvasRef.value || document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  const st = curStyle.value

  // 纸底 + 描边
  ctx.fillStyle = st.paper
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = st.edge
  ctx.lineWidth = 2.5
  ctx.globalAlpha = 0.55
  ctx.strokeRect(PAD / 2, PAD / 2, W - PAD, H - PAD)
  ctx.globalAlpha = 1

  // 四角回纹
  const corner = (x, y, dx, dy) => {
    ctx.beginPath()
    ctx.moveTo(x + dx * 34, y)
    ctx.lineTo(x, y)
    ctx.lineTo(x, y + dy * 34)
    ctx.strokeStyle = st.edge
    ctx.lineWidth = 3
    ctx.stroke()
  }
  corner(PAD, PAD, 1, 1)
  corner(W - PAD, PAD, -1, 1)
  corner(PAD, H - PAD, 1, -1)
  corner(W - PAD, H - PAD, -1, -1)

  ctx.textBaseline = 'top'

  // 笺头
  ctx.fillStyle = st.edge
  ctx.font = '22px "Songti SC", "STSong", serif'
  ctx.textAlign = 'center'
  ctx.fillText('解 语 轩 · 撷 芳 笺', W / 2, PAD + 14)

  // 头像徽记
  const imgSrc = avatarSrc(store.profile.avatar)
  const avaY = PAD + 74
  const avaR = 34
  ctx.save()
  ctx.beginPath()
  ctx.arc(W / 2, avaY + avaR, avaR, 0, Math.PI * 2)
  ctx.closePath()
  ctx.clip()
  let drawn = false
  if (imgSrc) {
    const img = await loadImage(imgSrc)
    if (img) {
      ctx.drawImage(img, W / 2 - avaR, avaY, avaR * 2, avaR * 2)
      drawn = true
    }
  }
  if (!drawn) {
    const p = presetOf(store.profile.avatar)
    const grad = ctx.createLinearGradient(W / 2 - avaR, avaY, W / 2 + avaR, avaY + avaR * 2)
    const colors = {
      seal: ['#c9302b', '#8a1a22'], moon: ['#5d6a8f', '#2c3654'], bamboo: ['#3f9e78', '#2f6f63'],
      gold: ['#c09a2c', '#7d5a0c'], ink: ['#55524d', '#221f1c'], cloud: ['#8ea3c7', '#4c5f85'],
      plum: ['#d9455f', '#9c1f36'], jade: ['#9ed9c0', '#3f9e78']
    }[p.id] || ['#c09a2c', '#7d5a0c']
    grad.addColorStop(0, colors[0])
    grad.addColorStop(1, colors[1])
    ctx.fillStyle = grad
    ctx.fillRect(W / 2 - avaR, avaY, avaR * 2, avaR * 2)
    ctx.fillStyle = p.fg
    ctx.font = '40px "Songti SC", "STSong", serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(p.char, W / 2, avaY + avaR + 2)
  }
  ctx.restore()
  ctx.strokeStyle = st.edge
  ctx.lineWidth = 2
  ctx.globalAlpha = 0.6
  ctx.beginPath()
  ctx.arc(W / 2, avaY + avaR, avaR + 5, 0, Math.PI * 2)
  ctx.stroke()
  ctx.globalAlpha = 1

  // 标题
  let y = avaY + avaR * 2 + 46
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.fillStyle = st.text
  ctx.font = 'bold 40px "Songti SC", "STSong", serif'
  ctx.fillText(data.title, W / 2, y)
  y += 66

  // 金线
  ctx.strokeStyle = st.edge
  ctx.globalAlpha = 0.45
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(W / 2 - 70, y)
  ctx.lineTo(W / 2 + 70, y)
  ctx.stroke()
  ctx.globalAlpha = 1
  y += 34

  // 正文
  ctx.textAlign = 'left'
  ctx.fillStyle = st.text
  ctx.font = '27px "Songti SC", "STSong", serif'
  const bodyLines = wrapText(ctx, data.body, W - PAD * 2 - 8)
  const maxLines = 16
  bodyLines.slice(0, maxLines).forEach((line) => {
    ctx.fillText(line, PAD + 12, y)
    y += 47
  })
  if (bodyLines.length > maxLines) {
    ctx.fillText('……', PAD + 12, y)
  }
  y += 22

  // 附言
  if (note.value) {
    ctx.fillStyle = st.edge
    ctx.font = 'italic 23px "Songti SC", "STSong", serif'
    ctx.fillText(`「${note.value}」`, PAD + 12, y)
    y += 42
  }

  // 落款
  const footY = H - PAD - 60
  ctx.fillStyle = st.text
  ctx.font = '23px "Songti SC", "STSong", serif'
  ctx.textAlign = 'left'
  ctx.fillText(data.date, PAD + 12, footY)
  ctx.textAlign = 'right'
  ctx.fillText(signName.value, W - PAD - 62, footY)
  // 朱印
  ctx.fillStyle = st.edge
  roundRect(ctx, W - PAD - 52, footY - 6, 40, 40, 5)
  ctx.fill()
  ctx.fillStyle = st.paper
  ctx.font = 'bold 24px "Songti SC", "STSong", serif'
  ctx.textAlign = 'center'
  ctx.fillText(signChar.value, W - PAD - 32, footY + 4)

  // 落盘
  canvas.toBlob((blob) => {
    if (!blob) return ElMessage.error('生成图片失败')
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    const d = new Date()
    const p = (n) => String(n).padStart(2, '0')
    a.href = url
    a.download = `撷芳笺_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}.png`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 1500)
    ElMessage.success('图片已生成')
  }, 'image/png')
}
</script>

<style scoped>
.share-wrap { display: flex; flex-direction: column; }
.share-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 396px;
  gap: 14px;
  align-items: start;
}

.panel-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid rgba(184, 134, 11, 0.2);
}
.head-text {
  font-family: var(--font-serif);
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 3px;
  color: var(--gold-2);
}
.head-sub { font-size: 12.5px; color: var(--text-3); }

.pick-panel { padding: 0; }
.pick-body { padding: 16px; display: flex; flex-direction: column; gap: 9px; }
.f-label {
  font-size: 13px;
  letter-spacing: 1.5px;
  color: var(--text-2);
  margin-top: 3px;
}
.f-label.mt { margin-top: 11px; }
.full { width: 100%; }
.no-content {
  font-size: 13.5px;
  line-height: 1.8;
  color: var(--text-3);
  padding: 10px 12px;
  border: 1px dashed rgba(184, 134, 11, 0.35);
  border-radius: 5px;
  background: rgba(184, 134, 11, 0.05);
}
.link { color: var(--gold-2); cursor: pointer; text-decoration: underline dotted; }

.style-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 9px; }
.style-item {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 9px 10px;
  border-radius: 5px;
  border: 1px solid rgba(184, 134, 11, 0.28);
  cursor: pointer;
  transition: all 0.2s ease;
}
.style-item:hover { background: rgba(184, 134, 11, 0.08); }
.style-item.active {
  border-color: var(--gold-2);
  background: rgba(184, 134, 11, 0.13);
  box-shadow: 0 0 14px rgba(184, 134, 11, 0.2);
}
.style-dot {
  width: 22px; height: 22px;
  border-radius: 3px;
  border: 2px solid;
  flex: 0 0 22px;
}
.style-name { font-size: 13.5px; color: var(--text-1); font-family: var(--font-serif); letter-spacing: 1px; }
.style-desc { font-size: 12px; color: var(--text-3); margin-top: 1px; }

.vis-row { display: flex; align-items: center; gap: 10px; margin-top: 4px; }
.vis-hint { font-size: 12.5px; color: var(--text-3); }
.btn-row { display: flex; gap: 9px; margin-top: 8px; flex-wrap: wrap; }
.privacy-note {
  font-size: 12.5px;
  line-height: 1.75;
  color: var(--text-3);
  padding-top: 4px;
  border-top: 1px dashed rgba(184, 134, 11, 0.25);
}

/* ---- 预览 ---- */
.preview-side { display: flex; flex-direction: column; gap: 14px; }
.preview-holder { padding: 16px; }
.share-card {
  position: relative;
  border: 2px solid;
  padding: 26px 24px 20px;
  min-height: 430px;
  display: flex;
  flex-direction: column;
  box-shadow: inset 0 0 40px rgba(0, 0, 0, 0.05);
}
.corner {
  position: absolute;
  width: 22px; height: 22px;
  border: 2px solid;
  opacity: 0.7;
}
.corner.tl { top: 8px; left: 8px; border-right: none; border-bottom: none; }
.corner.tr { top: 8px; right: 8px; border-left: none; border-bottom: none; }
.corner.bl { bottom: 8px; left: 8px; border-right: none; border-top: none; }
.corner.br { bottom: 8px; right: 8px; border-left: none; border-top: none; }

.sc-brand {
  text-align: center;
  font-size: 12.5px;
  letter-spacing: 4px;
  font-family: var(--font-serif);
  opacity: 0.85;
}
.sc-title {
  text-align: center;
  font-family: var(--font-serif);
  font-size: 19px;
  font-weight: 700;
  letter-spacing: 2px;
  margin: 18px 0 10px;
}
.sc-rule { width: 82px; height: 1px; margin: 0 auto 18px; opacity: 0.55; }
.sc-body {
  font-family: var(--font-serif);
  font-size: 13.5px;
  line-height: 2.05;
  white-space: pre-wrap;
  letter-spacing: 0.5px;
  max-height: 230px;
  overflow: hidden;
  word-break: break-word;
}
.sc-note {
  margin-top: 16px;
  padding-left: 11px;
  border-left: 2px solid;
  font-size: 13.5px;
  font-style: italic;
  font-family: var(--font-serif);
  opacity: 0.9;
}
.sc-foot {
  margin-top: auto;
  padding-top: 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-family: var(--font-serif);
  font-size: 13.5px;
}
.sc-sign { display: flex; align-items: center; gap: 8px; }
.sc-seal {
  width: 24px; height: 24px;
  display: flex; align-items: center; justify-content: center;
  border-radius: 3px;
  font-size: 13px;
  font-weight: 700;
}

.preview-empty {
  min-height: 430px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
}
.pe-mark {
  width: 60px; height: 60px;
  line-height: 60px;
  text-align: center;
  border-radius: 50%;
  border: 1px dashed rgba(184, 134, 11, 0.5);
  font-family: var(--font-serif);
  font-size: 25px;
  color: var(--gold-2);
  opacity: 0.75;
}
.pe-text {
  font-family: var(--font-serif);
  font-size: 13px;
  letter-spacing: 3px;
  color: var(--text-3);
}

/* ---- 分享厅 ---- */
.hall-panel { padding: 0; }
.hall-list { max-height: 300px; overflow-y: auto; padding: 8px; }
.hall-item {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 9px 11px;
  border-radius: 5px;
  transition: background 0.2s ease;
}
.hall-item:hover { background: rgba(184, 134, 11, 0.08); }
.hall-type {
  width: 22px; height: 22px;
  flex: 0 0 22px;
  display: flex; align-items: center; justify-content: center;
  border-radius: 3px;
  font-family: var(--font-serif);
  font-size: 13px;
  color: #fff6cf;
  background: linear-gradient(135deg, #c09a2c, #8a2b1e);
}
.hall-type.memory { background: linear-gradient(135deg, #b8232f, #7d1018); }
.hall-main { flex: 1; min-width: 0; }
.hall-title {
  font-size: 13px;
  color: var(--text-1);
  font-family: var(--font-serif);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.hall-meta { font-size: 12px; color: var(--text-3); margin-top: 2px; }
.hall-pub { color: var(--vermilion); }
.hall-op {
  font-size: 14px;
  color: var(--gold-2);
  opacity: 0.45;
  cursor: pointer;
  transition: opacity 0.2s;
}
.hall-op:hover { opacity: 1; }
.hall-op.danger { color: var(--cinnabar); }
.hall-empty {
  padding: 30px 0;
  text-align: center;
  font-size: 13.5px;
  color: var(--text-3);
  letter-spacing: 1px;
}
.hidden-canvas { display: none; }

@media (max-width: 1080px) {
  .share-grid { grid-template-columns: minmax(0, 1fr); }
}
</style>
