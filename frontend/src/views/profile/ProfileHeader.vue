<template>
  <div class="cyber-panel name-card">
    <!-- 左：头像（点击更换） -->
    <div class="avatar-box" title="点击更换头像" @click="avatarDialog = true">
      <el-avatar :size="92" :src="avatarSrc(store.profile.avatar)" class="big-avatar"
                 :style="avatarStyle(store.profile.avatar)">
        <span class="ava-char">{{ avaChar }}</span>
      </el-avatar>
      <span class="ava-ring"></span>
      <span class="ava-edit"><el-icon><Camera /></el-icon></span>
    </div>

    <!-- 中：身份 -->
    <div class="ident">
      <div class="name-row">
        <template v-if="editing.name">
          <el-input v-model="draft.name" size="small" class="name-input" maxlength="12"
                    placeholder="取个名字" @keyup.enter="commitName" />
          <el-button size="small" type="primary" @click="commitName">确定</el-button>
          <el-button size="small" @click="cancelEdit('name')">取消</el-button>
        </template>
        <template v-else>
          <span class="name">{{ displayName }}</span>
          <el-icon class="pen" title="改个名字" @click="startEdit('name', displayName)"><EditPen /></el-icon>
        </template>
        <span class="site-tag">自 在 居</span>
      </div>

      <div class="sig-row">
        <template v-if="editing.sign">
          <el-input v-model="draft.sign" size="small" class="sig-input" maxlength="30"
                    placeholder="写一句话给自己" @keyup.enter="commitSign" />
          <el-button size="small" type="primary" @click="commitSign">确定</el-button>
          <el-button size="small" @click="cancelEdit('sign')">取消</el-button>
        </template>
        <template v-else>
          <span class="sig">{{ store.profile.signature || '写一句话给自己' }}</span>
          <el-icon class="pen small" title="改签名" @click="startEdit('sign', store.profile.signature)">
            <EditPen />
          </el-icon>
        </template>
      </div>

      <div class="meta-row">
        <span class="meta-item">已栖居 <b>{{ stats.days }}</b> 天</span>
        <span class="dot">·</span>
        <span class="meta-item">一切随心，随处可改</span>
      </div>
    </div>

    <!-- 右：统计 + 数据自主 -->
    <div class="stat-side">
      <div class="stat-grid">
        <div class="stat-cell">
          <span class="num">{{ stats.diaries }}</span>
          <span class="lbl">手札</span>
        </div>
        <div class="stat-cell">
          <span class="num">{{ stats.memories }}</span>
          <span class="lbl">情事</span>
        </div>
        <div class="stat-cell">
          <span class="num">{{ stats.shares }}</span>
          <span class="lbl">分享</span>
        </div>
        <div class="stat-cell">
          <span class="num">{{ stats.words }}</span>
          <span class="lbl">字迹</span>
        </div>
      </div>
      <div class="data-ops">
        <el-button size="small" @click="onExport">
          <el-icon><Download /></el-icon>导出备份
        </el-button>
        <el-button size="small" @click="fileInput.click()">
          <el-icon><Upload /></el-icon>导入备份
        </el-button>
        <input ref="fileInput" type="file" accept=".json,application/json" class="hidden-file"
               @change="onImport" />
      </div>
    </div>

    <!-- 换头像弹窗：必须 append-to-body，否则会被 .name-card(cyber-panel 的 backdrop-filter + overflow:hidden) 裁剪 -->
    <el-dialog v-model="avatarDialog" title="换一副面孔" width="440px" align-center append-to-body>
      <div class="ava-section">
        <div class="ava-section-title">古风徽记</div>
        <div class="preset-grid">
          <div v-for="p in AVATAR_PRESETS" :key="p.id" class="preset-item"
               :class="{ active: store.profile.avatar.type === 'preset' && store.profile.avatar.value === p.id }"
               @click="pickPreset(p.id)">
            <span class="preset-badge" :style="{ background: p.bg, color: p.fg }">{{ p.char }}</span>
          </div>
        </div>
      </div>
      <div class="ava-section">
        <div class="ava-section-title">用自己的图</div>
        <div class="upload-row">
          <el-button @click="imgInput.click()">
            <el-icon><UploadFilled /></el-icon>选择图片
          </el-button>
          <span class="hint">自动裁成方形并压缩，只存在你自己的浏览器里</span>
          <input ref="imgInput" type="file" accept="image/*" class="hidden-file" @change="onPickImage" />
        </div>
      </div>
      <template #footer>
        <el-button @click="avatarDialog = false">好</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Camera, EditPen, Download, Upload, UploadFilled } from '@element-plus/icons-vue'
import {
  store, stats, AVATAR_PRESETS, avatarSrc, avatarStyle, presetOf,
  setAvatar, updateProfile, exportAll, importAll, fileToAvatar
} from '../../utils/personalStore'

const avatarDialog = ref(false)
const fileInput = ref(null)
const imgInput = ref(null)
const editing = reactive({ name: false, sign: false })
const draft = reactive({ name: '', sign: '' })

/* 昵称：个人空间里没设过，就回落到登录账号名 */
const loginUser = computed(() => {
  try { return JSON.parse(localStorage.getItem('user') || 'null') } catch { return null }
})
const displayName = computed(() =>
  store.profile.nickname || (loginUser.value && (loginUser.value.nickname || loginUser.value.username)) || '无名氏'
)
const avaChar = computed(() => (avatarSrc(store.profile.avatar) ? '' : presetOf(store.profile.avatar).char))

function startEdit(which, value) {
  draft[which] = value || ''
  editing[which] = true
}
function cancelEdit(which) {
  editing[which] = false
}
function commitName() {
  updateProfile({ nickname: draft.name.trim() })
  editing.name = false
  ElMessage.success('名号已更新')
}
function commitSign() {
  updateProfile({ signature: draft.sign.trim() })
  editing.sign = false
  ElMessage.success('签名已更新')
}

function pickPreset(id) {
  setAvatar({ type: 'preset', value: id })
  ElMessage.success('已换上新徽记')
}
async function onPickImage(e) {
  const file = e.target.files && e.target.files[0]
  e.target.value = ''
  if (!file) return
  try {
    const dataUrl = await fileToAvatar(file)
    setAvatar({ type: 'image', value: dataUrl })
    ElMessage.success('头像已更新')
  } catch (err) {
    ElMessage.error(err.message || '头像处理失败')
  }
}

function onExport() {
  exportAll()
  ElMessage.success('已导出备份文件')
}
async function onImport(e) {
  const file = e.target.files && e.target.files[0]
  e.target.value = ''
  if (!file) return
  try {
    await ElMessageBox.confirm(
      '导入会覆盖当前的手札、情事与分享记录（头像和名字也会一并恢复）。确定继续吗？',
      '导入备份', { type: 'warning', confirmButtonText: '覆盖导入', cancelButtonText: '再想想' }
    )
  } catch { return }
  try {
    const text = await file.text()
    importAll(text)
    ElMessage.success('备份已导入')
  } catch (err) {
    ElMessage.error('导入失败：' + (err.message || '文件格式不正确'))
  }
}
</script>

<style scoped>
.name-card {
  display: flex;
  align-items: center;
  gap: 26px;
  padding: 22px 26px;
  margin-bottom: 16px;
  overflow: hidden;
}

/* ---- 头像 ---- */
.avatar-box {
  position: relative;
  width: 92px; height: 92px;
  flex: 0 0 92px;
  cursor: pointer;
}
.big-avatar {
  border: 1px solid rgba(184, 134, 11, 0.55);
  box-shadow: 0 0 22px rgba(184, 134, 11, 0.28), inset 0 0 18px rgba(184, 134, 11, 0.12);
  transition: transform 0.25s ease, box-shadow 0.25s ease;
}
.avatar-box:hover .big-avatar {
  transform: scale(1.04);
  box-shadow: 0 0 30px rgba(184, 134, 11, 0.5);
}
.ava-char {
  font-family: var(--font-serif);
  font-size: 38px;
  font-weight: 700;
  letter-spacing: 0;
}
.ava-ring {
  position: absolute;
  inset: -7px;
  border: 1px dashed rgba(184, 134, 11, 0.42);
  border-radius: 50%;
  animation: ringSpin 26s linear infinite;
  pointer-events: none;
}
@keyframes ringSpin { to { transform: rotate(360deg); } }
.ava-edit {
  position: absolute;
  right: -2px; bottom: -2px;
  width: 26px; height: 26px;
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  background: linear-gradient(135deg, #c09a2c, #7d5a0c);
  color: #fffbee;
  font-size: 13px;
  border: 1px solid #fffdf6;
  box-shadow: 0 2px 8px rgba(120, 92, 40, 0.35);
}

/* ---- 身份 ---- */
.ident { flex: 1; min-width: 0; }
.name-row { display: flex; align-items: center; gap: 10px; }
.name {
  font-family: var(--font-serif);
  font-size: 25px;
  font-weight: 700;
  letter-spacing: 2px;
  color: var(--text-1);
}
.site-tag {
  font-size: 12px;
  letter-spacing: 3px;
  padding: 2px 9px;
  border: 1px solid rgba(184, 134, 11, 0.45);
  border-radius: 3px;
  color: var(--gold-2);
  background: rgba(184, 134, 11, 0.08);
}
.pen {
  cursor: pointer;
  color: var(--gold-2);
  opacity: 0.55;
  transition: opacity 0.2s;
}
.pen:hover { opacity: 1; }
.pen.small { font-size: 13px; }
.name-input { width: 190px; }
.sig-input { width: 300px; }
.sig-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 9px;
  min-height: 24px;
}
.sig {
  font-size: 13.5px;
  color: var(--text-2);
  letter-spacing: 0.6px;
  font-family: var(--font-serif);
}
.meta-row {
  margin-top: 11px;
  font-size: 13px;
  color: var(--text-3);
  letter-spacing: 0.5px;
}
.meta-item b { color: var(--gold-2); font-weight: 700; font-size: 13px; }
.dot { margin: 0 7px; opacity: 0.6; }

/* ---- 统计 / 数据操作 ---- */
.stat-side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 14px;
  flex: 0 0 auto;
}
.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, 62px);
  gap: 2px;
}
.stat-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 6px 2px;
  border-left: 1px solid rgba(184, 134, 11, 0.2);
}
.stat-cell:first-child { border-left: none; }
.stat-cell .num {
  font-family: var(--font-num);
  font-size: 21px;
  font-weight: 700;
  color: var(--gold-2);
  line-height: 1.1;
}
.stat-cell .lbl {
  font-size: 12px;
  color: var(--text-3);
  letter-spacing: 1px;
  margin-top: 2px;
}
.data-ops { display: flex; gap: 8px; }
.hidden-file { display: none; }

/* ---- 弹窗内 ---- */
.ava-section { margin-bottom: 20px; }
.ava-section-title {
  font-size: 13.5px;
  letter-spacing: 2px;
  color: var(--text-2);
  margin-bottom: 12px;
  padding-left: 9px;
  border-left: 2px solid var(--gold-2);
}
.preset-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.preset-item {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px 0;
  border-radius: 6px;
  border: 1px solid transparent;
  cursor: pointer;
  transition: all 0.2s ease;
}
.preset-item:hover { background: rgba(184, 134, 11, 0.08); }
.preset-item.active {
  border-color: var(--gold-2);
  background: rgba(184, 134, 11, 0.12);
  box-shadow: 0 0 14px rgba(184, 134, 11, 0.22);
}
.preset-badge {
  width: 46px; height: 46px;
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-family: var(--font-serif);
  font-size: 21px;
  font-weight: 700;
  box-shadow: inset 0 0 12px rgba(0, 0, 0, 0.18);
}
.upload-row { display: flex; align-items: center; gap: 12px; }
.upload-row .hint { font-size: 12.5px; color: var(--text-3); line-height: 1.5; }

@media (max-width: 900px) {
  .name-card { flex-wrap: wrap; gap: 18px; }
  .stat-side { align-items: flex-start; width: 100%; }
  .stat-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); width: 100%; }
  .stat-cell:first-child { border-left: none; }
}

/* 手机：头像与文字并排，统计与备份按钮沉到底部整行
   900px 那条只做了 wrap —— 头像仍是 92px、卡片 padding 仍是 26px，
   390px 下留给名字的只剩 ~190px，「系统管理员」五个字被折成两行，
   旁边还挤着「自 在 居」标签。这里把尺寸整体收一档。 */
@media (max-width: 640px) {
  .name-card {
    gap: 12px;
    padding: 14px 13px;
    align-items: flex-start;
  }
  .avatar-box { width: 62px; height: 62px; flex: 0 0 62px; }
  .big-avatar { width: 62px !important; height: 62px !important; }
  .name { font-size: 19px; letter-spacing: 1px; }
  .name-row { gap: 7px; flex-wrap: wrap; }
  .site-tag { font-size: 12px; letter-spacing: 1.5px; padding: 1px 6px; }
  .sig { font-size: 13.5px; }
  .meta-row { font-size: 12px; margin-top: 9px; }
  .stat-side { align-items: stretch; gap: 10px; margin-top: 2px; }
  .stat-cell .num { font-size: 18px; }
  .stat-cell .lbl { font-size: 12px; letter-spacing: 0.5px; }
  .data-ops { gap: 6px; }
  .data-ops .el-button { flex: 1 1 0; min-width: 0; }
}
</style>
