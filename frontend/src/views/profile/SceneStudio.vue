<template>
  <div class="scene-studio">
    <!-- 当前布景预览 -->
    <div class="cyber-panel preview-panel">
      <div class="pv-stage">
        <img :src="current.src" alt="" class="pv-img" />
        <span class="pv-scrim" :style="{ background: current.scrim }"></span>
        <div class="pv-caption">
          <span class="pv-tag">当 前 布 景</span>
          <span class="pv-name">{{ current.name }}</span>
          <span class="pv-sub">{{ current.sub || '我自己的布景' }}</span>
        </div>
      </div>
      <div class="pv-note">
        <el-icon><InfoFilled /></el-icon>
        <span>{{ loginNote }}</span>
      </div>
      <!-- 柔纱浓淡：跟着「当前布景」走，内置与自定义一视同仁。
           以前这段只挂在「我的布景」卡片里，于是只有自传的图能调，
           内置那几幅看着像没法改 —— 不是没做，是摆错了地方。 -->
      <div class="scrim-row">
        <span class="scrim-label">柔纱浓淡</span>
        <el-slider v-model="scrimPct" :min="SCRIM_MIN" :max="SCRIM_MAX" size="small"
                   :show-tooltip="false" class="scrim-slider" @input="onScrim" />
        <span class="scrim-val">{{ scrimPct }}%</span>
      </div>
      <p class="scrim-tip">
        浓一点，界面上的字更清楚；淡一点，图的颜色更透。
        每幅布景各记一份浓度，深浅两套主题也分开记。
      </p>
    </div>

    <!-- 内置布景 -->
    <div class="cyber-panel">
      <div class="sec-title">
        <span class="sec-bar"></span>内 置 布 景
        <span class="sec-hint">随应用自带，点一下即换</span>
        <el-button v-if="!isDefault" size="small" text class="reset-btn" @click="onReset">
          <el-icon><RefreshLeft /></el-icon>恢复默认
        </el-button>
      </div>
      <div class="card-grid">
        <div v-for="b in BUILTIN_BACKGROUNDS" :key="b.id" class="bg-card"
             :class="{ active: current.id === b.id }" @click="pick(b)">
          <!-- 缩略图用静帧：这里是「一屏铺开全部布景」的画廊，
               有几个挂几张 <img>，用动图 src 会一次拖下 800KB -->
          <img :src="b.thumb || b.src" alt="" />
          <span class="bg-card-mask"></span>
          <div class="bg-card-info">
            <span class="bg-card-name">{{ b.name }}</span>
            <span class="bg-card-sub">{{ b.sub }}</span>
          </div>
          <span v-if="current.id === b.id" class="bg-card-check">
            <el-icon><Select /></el-icon>
          </span>
        </div>
      </div>
    </div>

    <!-- 自定义布景 -->
    <div class="cyber-panel">
      <div class="sec-title">
        <span class="sec-bar"></span>我 的 布 景
        <span class="sec-hint">只存在你自己的浏览器里，不会上传</span>
      </div>

      <div v-if="hasCustom" class="custom-box">
        <div class="bg-card custom-card" :class="{ active: isCustomActive }" @click="useCustom">
          <img :src="store.prefs.bgCustom" alt="" />
          <span class="bg-card-mask"></span>
          <div class="bg-card-info">
            <span class="bg-card-name">我的布景</span>
            <span class="bg-card-sub">点击启用</span>
          </div>
          <span v-if="isCustomActive" class="bg-card-check">
            <el-icon><Select /></el-icon>
          </span>
        </div>

        <div class="custom-side">
          <div class="custom-ops">
            <el-button size="small" @click="imgInput.click()">
              <el-icon><UploadFilled /></el-icon>替换
            </el-button>
            <el-button size="small" type="danger" plain @click="onDelete">
              <el-icon><Delete /></el-icon>删除
            </el-button>
          </div>
        </div>
      </div>

      <div v-else class="empty-custom" @click="imgInput.click()">
        <el-icon class="empty-icon"><PictureFilled /></el-icon>
        <div class="empty-title">添一张自己的背景</div>
        <div class="empty-sub">JPG / PNG / WebP 皆可，会自动压到 1920 宽再存本地</div>
        <el-button type="primary" size="small" class="empty-btn">
          <el-icon><UploadFilled /></el-icon>选择图片
        </el-button>
      </div>

      <input ref="imgInput" type="file" accept="image/*" class="hidden-file" @change="onPick" />
    </div>

    <!-- 主题：两套令牌早就写好了，之前只能手改 localStorage 才看得到 -->
    <div class="cyber-panel">
      <div class="sec-title">
        <span class="sec-bar"></span>主 题
        <span class="sec-hint">换的是整套配色，布景不受影响</span>
      </div>
      <div class="theme-row">
        <div v-for="t in THEMES" :key="t.id" class="theme-card"
             :class="{ active: theme === t.id }" role="button" tabindex="0"
             :aria-pressed="theme === t.id"
             @click="pickTheme(t)"
             @keydown.enter.prevent="pickTheme(t)"
             @keydown.space.prevent="pickTheme(t)">
          <span class="tc-swatch" :style="{ background: t.paper }">
            <i :style="{ background: t.bar }"></i>
          </span>
          <span class="tc-body">
            <span class="tc-name">{{ t.name }}</span>
            <span class="tc-desc">{{ t.desc }}</span>
          </span>
          <span v-if="theme === t.id" class="tc-check"><el-icon><Select /></el-icon></span>
        </div>
      </div>
      <p class="theme-tip">
        主题记在本机。换主题后统计图与聚议堂的图表要重新进入该页才会按新配色重绘（canvas 读不到 CSS 变量的实时变化）。
      </p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Select, UploadFilled, Delete, PictureFilled, InfoFilled, RefreshLeft } from '@element-plus/icons-vue'
import { store, setBgKey, setCustomBg, clearCustomBg, setBgScrim, setScrimPct } from '../../utils/personalStore'
import { applyTheme, isDark } from '../../utils/theme'
import {
  BUILTIN_BACKGROUNDS, CUSTOM_BG_KEY, SCRIM_MIN, SCRIM_MAX,
  resolveBackground, fileToBackground, isBackgroundUnset
} from '../../utils/backgrounds'

// 预览要与内页一致：深色主题下吃的是 darkScrim，不然「自在居里看到的」
// 和「退出后看到的」是两种纱，调浓淡会调出个对不上的数字。
const current = computed(() => resolveBackground(store.prefs, 'app', { dark: isDark(theme.value) }))
const hasCustom = computed(() => !!store.prefs.bgCustom)
const isCustomActive = computed(() => current.value.custom)
/* 「未选择」是一个真实状态：内页回落樱枝、登录页保持夜樱。要能回到它，否则选了就回不去了。 */
const isDefault = computed(() => isBackgroundUnset(store.prefs))
const loginNote = computed(() =>
  isDefault.value
    ? '登录页此刻用的是「夜樱」；一旦选定布景，登录页会跟着一起换'
    : '登录页会一起换成这张（同一布景，内页跟着主题换纱 / 登录页固定暗色柔纱）'
)

const imgInput = ref(null)

/* ---------- 主题 ---------- */
// 色块画成「纸底 + 下方描金条」：只给一个金色渐变的话两套主题看起来一模一样，
// 用户看不出差别在哪。paper 取各自的面板底色，bar 取主金。
const THEMES = [
  { id: 'gold', name: '沉稳描金', desc: '米白纸底 · 描金细线', paper: '#fffdf6', bar: '#c09a2c' },
  { id: 'glory', name: '富丽亮金', desc: '暖金纸底 · 金气更盛', paper: '#fcf3dd', bar: '#b8840a' },
  { id: 'ink', name: '墨夜描金', desc: '深墨底 · 亮金 · 毛玻璃', paper: '#14151a', bar: '#e6c860' }
]
// main.js 启动时会把 localStorage.theme 写进 dataset，这里读同一个来源，保持一致。
// 用白名单而不是 === 'glory' 三元：加到第三套后，写成三元会把 ink 悄悄当成 gold，
// 卡片高亮错位，用户点哪张都显示成第一张。
const THEME_ID_SET = new Set(THEMES.map(t => t.id))
const cur = document.documentElement.dataset.theme
const theme = ref(THEME_ID_SET.has(cur) ? cur : 'gold')
function pickTheme(t) {
  if (t.id === theme.value) return
  theme.value = t.id
  // 样式全是 html[data-theme='xxx'] 的属性选择器，改属性即可即时生效，不用刷新。
  // 走 applyTheme 而不是直接改 dataset：它会同步 themeId 这个响应式镜像，
  // 否则顶栏那枚风格按钮的图标会停在原样，看着像没切换成功。
  applyTheme(t.id)
  ElMessage.success(`已换成「${t.name}」主题`)
}

function pick(b) {
  setBgKey(b.id)
  ElMessage.success(`已换作「${b.name}」布景`)
}
function useCustom() {
  setBgKey(CUSTOM_BG_KEY)
  ElMessage.success('已换作「我的布景」')
}
/** 回到「未选择」态：内页回落樱枝，登录页恢复夜樱（自定义图仍留着，随时可再选） */
function onReset() {
  setBgKey('')
  // 出厂浓度一并还原：只把 bgKey 置空的话，柔纱还停在用户调过的值上，
  // 「恢复默认」看着像没恢复干净
  store.prefs.bgScrims = {}
  ElMessage.success('已恢复默认布景')
}
/* 滑块的当前值。必须跟着「当前布景」走：换布景、换主题之后要显示那一幅
   自己记下的浓度，而不是上一幅的数字。拖动时写入的值与回读一致，不会来回抖。 */
const scrimPct = ref(current.value.pct)
watch(() => [current.value.id, current.value.pct], () => {
  if (scrimPct.value !== current.value.pct) scrimPct.value = current.value.pct
})
function onScrim(v) {
  const c = current.value
  // 自定义图仍用 bgScrim（0~1）；内置布景按「id + 深浅主题」各记一份
  if (c.custom) setBgScrim(v / 100)
  else setScrimPct(c.id, isDark(theme.value), v)
}
async function onPick(e) {
  const file = e.target.files && e.target.files[0]
  e.target.value = ''
  if (!file) return
  try {
    const dataUrl = await fileToBackground(file)
    setCustomBg(dataUrl)
    ElMessage.success('布景已更新')
  } catch (err) {
    ElMessage.error(err.message || '图片处理失败')
  }
}
async function onDelete() {
  try {
    await ElMessageBox.confirm(
      '删除后这张自定义布景就没有了（手札、情事等其他数据不受影响）。确定吗？',
      '删除布景',
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '再想想' }
    )
  } catch {
    return
  }
  clearCustomBg()
  ElMessage.success('已删除自定义布景')
}
</script>

<style scoped>
.scene-studio { display: flex; flex-direction: column; gap: 14px; }

/* ---- 预览 ---- */
.preview-panel { padding: 12px; }
.pv-stage {
  position: relative;
  height: 168px;
  border-radius: 5px;
  overflow: hidden;
  border: 1px solid var(--border);
}
.pv-img {
  width: 100%; height: 100%;
  object-fit: cover;
  display: block;
}
.pv-scrim { position: absolute; inset: 0; }
.pv-caption {
  position: absolute;
  left: 16px; bottom: 12px;
  display: flex;
  align-items: baseline;
  gap: 10px;
}
.pv-tag {
  font-size: 12px;
  letter-spacing: 3px;
  color: #fff6cf;
  background: rgba(138, 43, 30, 0.72);
  padding: 3px 8px;
  border-radius: 2px;
}
.pv-name {
  font-family: var(--font-serif);
  font-size: 21px;
  font-weight: 700;
  letter-spacing: 3px;
  color: #fffaf0;
  text-shadow: 0 1px 10px rgba(60, 30, 10, 0.85);
}
.pv-sub {
  font-size: 12.5px;
  color: rgba(255, 250, 240, 0.9);
  text-shadow: 0 1px 8px rgba(60, 30, 10, 0.8);
}
.pv-note {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  padding-left: 2px;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--text-3);
}
.pv-note .el-icon { font-size: 13px; color: var(--gold-2); flex: 0 0 auto; }

/* ---- 标题 ---- */
.sec-title {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-bottom: 14px;
  font-family: var(--font-serif);
  font-size: 14.5px;
  font-weight: 700;
  letter-spacing: 2px;
  color: var(--text-1);
}
.sec-bar {
  width: 3px; height: 15px;
  border-radius: 2px;
  background: linear-gradient(180deg, var(--gold-1), var(--vermilion));
}
.sec-hint {
  margin-left: auto;
  font-family: var(--font-sans);
  font-size: 12px;
  font-weight: 400;
  letter-spacing: 0;
  color: var(--text-3);
}
.reset-btn {
  margin-left: 10px;
  font-family: var(--font-sans);
  font-size: 13px;
  letter-spacing: 0;
  color: var(--gold-2);
}
.reset-btn:hover { color: var(--vermilion); }

/* ---- 背景卡 ---- */
.card-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}
.bg-card {
  position: relative;
  height: 104px;
  border-radius: 5px;
  overflow: hidden;
  cursor: pointer;
  border: 1px solid var(--border);
  transition: all 0.24s ease;
  background: var(--ink-1);
}
.bg-card img {
  width: 100%; height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.4s ease;
}
.bg-card-mask {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(255, 253, 246, 0.04) 38%, rgba(58, 36, 16, 0.55) 100%);
}
.bg-card-info {
  position: absolute;
  left: 12px; bottom: 9px;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.bg-card-name {
  font-family: var(--font-serif);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 3px;
  color: #fffaf0;
  text-shadow: 0 1px 8px rgba(60, 30, 10, 0.85);
}
.bg-card-sub {
  font-size: 12px;
  color: rgba(255, 248, 232, 0.86);
  text-shadow: 0 1px 6px rgba(60, 30, 10, 0.8);
}
.bg-card:hover {
  border-color: var(--border-strong);
  box-shadow: 0 6px 20px rgba(120, 92, 40, 0.2);
  transform: translateY(-2px);
}
.bg-card:hover img { transform: scale(1.05); }
.bg-card.active {
  border-color: var(--gold-2);
  box-shadow: 0 0 0 1px var(--gold-2), 0 0 20px rgba(184, 134, 11, 0.3);
}
.bg-card-check {
  position: absolute;
  top: 8px; right: 8px;
  width: 20px; height: 20px;
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  background: linear-gradient(135deg, #c09a2c, #7d5a0c);
  color: #fffbee;
  font-size: 13px;
  border: 1px solid rgba(255, 253, 246, 0.9);
}

/* ---- 自定义 ---- */
.custom-box {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 18px;
  align-items: center;
}
.custom-card { height: 118px; }
.custom-side { display: flex; flex-direction: column; gap: 9px; }
.scrim-row { display: flex; align-items: center; gap: 11px; }
/* 预览卡里的浓淡条：用一道虚线把它和上面的图/说明分开，
   读起来是「这一幅布景的柔纱」，而不是又一条全局设置 */
.preview-panel .scrim-row {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed var(--border);
}
.preview-panel .scrim-tip { margin-top: 7px; padding-left: 2px; }
.scrim-label {
  font-size: 13.5px;
  color: var(--text-2);
  letter-spacing: 1px;
  white-space: nowrap;
}
.scrim-slider { flex: 1; }
.scrim-val {
  font-family: var(--font-num);
  font-size: 14px;
  font-weight: 700;
  color: var(--gold-2);
  width: 42px;
  text-align: right;
}
.scrim-tip {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--text-3);
}
.custom-ops { display: flex; gap: 8px; margin-top: 2px; }

.empty-custom {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  padding: 30px 20px;
  border: 1px dashed rgba(184, 134, 11, 0.42);
  border-radius: 5px;
  background: rgba(184, 134, 11, 0.04);
  cursor: pointer;
  transition: all 0.24s ease;
}
.empty-custom:hover {
  border-color: var(--gold-2);
  background: rgba(184, 134, 11, 0.09);
}
.empty-icon { font-size: 34px; color: rgba(184, 134, 11, 0.55); }
.empty-title {
  font-family: var(--font-serif);
  font-size: 15px;
  letter-spacing: 2px;
  color: var(--text-2);
}
.empty-sub { font-size: 12.5px; color: var(--text-3); }
.empty-btn { margin-top: 5px; }
.hidden-file { display: none; }

/* ---- 主题 ---- */
.theme-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, minmax(0, 1fr)));
  gap: 12px;
}
.theme-card {
  display: flex; align-items: center; gap: 12px;
  padding: 13px 14px;
  background: var(--panel-2);
  border: 1px solid var(--border);
  border-radius: 4px;
  cursor: pointer;
  transition: border-color 0.18s ease, box-shadow 0.18s ease, background 0.18s ease;
}
.theme-card:hover { border-color: var(--border-strong); box-shadow: 0 0 12px var(--glow); }
.theme-card:focus-visible { outline: 2px solid var(--gold-1); outline-offset: 1px; }
/* 选中态再染一层淡金，只靠描边在暖纸底上不够醒目 */
.theme-card.active {
  border-color: var(--gold-1);
  background: color-mix(in srgb, var(--gold-1) 9%, var(--panel-2));
  box-shadow: 0 0 14px var(--glow);
}
.tc-swatch {
  position: relative;
  flex: 0 0 auto;
  width: 38px; height: 38px;
  border-radius: 4px;
  border: 1px solid rgba(184, 134, 11, 0.35);
  overflow: hidden;
}
/* 下方描金条 */
.tc-swatch i {
  position: absolute; left: 0; right: 0; bottom: 0;
  height: 11px;
}
.tc-body { display: flex; flex-direction: column; gap: 3px; flex: 1 1 auto; min-width: 0; }
.tc-name {
  font-family: var(--font-serif);
  font-size: 13.5px; letter-spacing: 2px;
  color: var(--text-1);
}
/* 说明文字原来用 --text-3（#a08a63），压纸底只有 2.8:1，改 --text-2 */
.tc-desc { font-size: 12.5px; color: var(--text-2); }
.tc-check { flex: 0 0 auto; color: var(--gold-1); font-size: 14px; }
.theme-tip {
  margin: 10px 0 0;
  font-size: 13px; line-height: 1.8;
  color: var(--text-3);
  font-family: var(--font-serif);
}

@media (max-width: 900px) {
  .card-grid { grid-template-columns: minmax(0, 1fr); }
  .custom-box { grid-template-columns: minmax(0, 1fr); }
}
</style>
