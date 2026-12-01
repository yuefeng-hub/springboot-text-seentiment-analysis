<template>
  <div class="mem-wrap">
    <!-- 工具栏 -->
    <div class="cyber-panel toolbar">
      <div class="tool-left">
        <span class="tool-title">情 事 记</span>
        <span class="tool-sub">共 {{ store.memories.length }} 段 · 可自行排序</span>
      </div>
      <div class="emo-filter">
        <span class="filter-chip" :class="{ active: filter === '' }" @click="filter = ''">全部</span>
        <span v-for="e in EMOTIONS" :key="e.value" class="filter-chip"
              :class="{ active: filter === e.value }"
              :style="filter === e.value ? { borderColor: e.color, color: e.color } : {}"
              @click="filter = filter === e.value ? '' : e.value">{{ e.value }}</span>
      </div>
      <el-button type="primary" @click="openNew">
        <el-icon><Plus /></el-icon>记一段
      </el-button>
    </div>

    <!-- 时间线 -->
    <div class="cyber-panel timeline-panel">
      <div v-if="visible.length" class="timeline">
        <div v-for="(m, i) in visible" :key="m.id" class="tl-item">
          <div class="tl-axis">
            <span class="tl-node" :style="{ borderColor: emoColor(m.emotion), boxShadow: '0 0 10px ' + emoColor(m.emotion) + '66' }"></span>
            <span class="tl-line" v-if="i < visible.length - 1"></span>
          </div>

          <div class="cyber-panel tl-card">
            <div class="card-head">
              <span class="tl-date">{{ m.date }}</span>
              <el-tag size="small" effect="plain" :style="{ color: emoColor(m.emotion), borderColor: emoColor(m.emotion) + '88' }">
                {{ m.emotion }}
              </el-tag>
              <span class="inten" :title="'影响程度 ' + m.intensity + '/5'">
                <i v-for="n in 5" :key="n" :class="{ on: n <= m.intensity }"
                   :style="n <= m.intensity ? { background: emoColor(m.emotion) } : {}"></i>
              </span>
              <div class="card-ops">
                <el-icon class="op" title="上移" @click="move(m, -1)"><Top /></el-icon>
                <el-icon class="op" title="下移" @click="move(m, 1)"><Bottom /></el-icon>
                <el-icon class="op" title="做成分享笺" @click="$emit('share', { type: 'memory', id: m.id })"><Share /></el-icon>
                <el-icon class="op" title="编辑" @click="openEdit(m)"><EditPen /></el-icon>
                <el-icon class="op danger" title="删除" @click="remove(m)"><Delete /></el-icon>
              </div>
            </div>

            <div class="tl-title">{{ m.title }}</div>
            <div v-if="m.desc" class="tl-desc">{{ m.desc }}</div>
            <div v-if="m.lesson" class="tl-lesson">
              <span class="lesson-mark">悟</span>{{ m.lesson }}
            </div>
            <div v-if="(m.tags || []).length" class="tl-tags">
              <el-tag v-for="t in m.tags" :key="t" size="small" effect="plain" class="tl-tag">{{ t }}</el-tag>
            </div>
          </div>
        </div>
      </div>

      <div v-else class="mem-empty">
        <div class="empty-mark">情</div>
        <div class="empty-main">还 没 有 记 下 哪 段 心 事</div>
        <div class="empty-sub">一段相遇、一场告别、一次心动 —— 值得留下痕迹</div>
        <el-button type="primary" @click="openNew">记下第一段</el-button>
      </div>
    </div>

    <!-- 编辑弹窗 -->
    <el-dialog v-model="dialog" :title="editing.id ? '修订这段情事' : '记下一段情事'" width="560px" align-center append-to-body>
      <div class="form-body">
        <div class="f-row">
          <el-date-picker v-model="editing.date" type="date" value-format="YYYY-MM-DD"
                          placeholder="时间" class="f-date" :clearable="false" />
          <el-radio-group v-model="editing.emotion" size="small">
            <el-radio-button v-for="e in EMOTIONS" :key="e.value" :value="e.value">{{ e.value }}</el-radio-button>
          </el-radio-group>
        </div>
        <el-input v-model="editing.title" placeholder="给这段经历一个名字，如「第一次远行」" maxlength="30" />
        <div class="inten-row">
          <span class="f-label">影响程度</span>
          <el-slider v-model="editing.intensity" :min="1" :max="5" :step="1" show-stops class="f-slider" />
          <span class="f-val">{{ editing.intensity }}/5</span>
        </div>
        <el-input v-model="editing.desc" type="textarea" :rows="4" resize="none"
                  placeholder="事情的经过 —— 发生了什么，当时的你在想什么" />
        <el-input v-model="editing.lesson" type="textarea" :rows="2" resize="none"
                  placeholder="后来想明白了什么（可不填）" />
        <el-input v-model="editing.tagsText" placeholder="标签，用逗号隔开">
          <template #prefix><el-icon><CollectionTag /></el-icon></template>
        </el-input>
      </div>
      <template #footer>
        <el-button @click="dialog = false">取消</el-button>
        <el-button type="primary" @click="commit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Top, Bottom, Share, EditPen, Delete, CollectionTag } from '@element-plus/icons-vue'
import { store, EMOTIONS, today, saveMemory, deleteMemory, moveMemory } from '../../utils/personalStore'

defineEmits(['share'])

const filter = ref('')
const dialog = ref(false)
const editing = reactive({
  id: null, date: today(), title: '', emotion: '复杂',
  intensity: 3, desc: '', lesson: '', tagsText: ''
})

const visible = computed(() =>
  filter.value ? store.memories.filter((m) => m.emotion === filter.value) : store.memories
)

function emoColor(e) {
  const item = EMOTIONS.find((x) => x.value === e)
  return item ? item.color : 'var(--gold-2)'
}

function reset() {
  Object.assign(editing, {
    id: null, date: today(), title: '', emotion: '复杂',
    intensity: 3, desc: '', lesson: '', tagsText: ''
  })
}
function openNew() {
  reset()
  dialog.value = true
}
function openEdit(m) {
  Object.assign(editing, {
    id: m.id,
    date: m.date,
    title: m.title || '',
    emotion: m.emotion || '复杂',
    intensity: m.intensity || 3,
    desc: m.desc || '',
    lesson: m.lesson || '',
    tagsText: (m.tags || []).join(', ')
  })
  dialog.value = true
}
function commit() {
  if (!editing.title.trim()) {
    ElMessage.warning('先给它起个名字吧')
    return
  }
  const isNew = !editing.id
  const tags = editing.tagsText.split(/[,，、\s]+/).map((t) => t.trim()).filter(Boolean)
  saveMemory({ ...editing, tags })
  dialog.value = false
  ElMessage.success(isNew ? '已记下这段情事' : '已保存修订')
}
async function remove(m) {
  try {
    await ElMessageBox.confirm(`「${m.title}」将被删除，无法找回。确定吗？`, '删除情事', {
      type: 'warning', confirmButtonText: '删除', cancelButtonText: '算了'
    })
  } catch { return }
  deleteMemory(m.id)
  ElMessage.success('已删除')
}
function move(m, dir) {
  if (!moveMemory(m.id, dir)) {
    ElMessage.info(dir < 0 ? '已经在最前面了' : '已经在最后面了')
  }
}
</script>

<style scoped>
.mem-wrap { display: flex; flex-direction: column; gap: 14px; }

.toolbar { display: flex; align-items: center; gap: 16px; padding: 12px 16px; flex-wrap: wrap; }
.tool-left { display: flex; align-items: baseline; gap: 10px; }
.tool-title {
  font-family: var(--font-serif);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 3px;
  color: var(--gold-2);
}
.tool-sub { font-size: 12.5px; color: var(--text-3); }
.emo-filter { display: flex; gap: 7px; flex: 1; }
.filter-chip {
  font-size: 13.5px;
  padding: 3px 12px;
  border-radius: 13px;
  border: 1px solid rgba(184, 134, 11, 0.28);
  color: var(--text-2);
  cursor: pointer;
  transition: all 0.2s ease;
}
.filter-chip:hover { background: rgba(184, 134, 11, 0.1); }
.filter-chip.active { border-color: var(--gold-2); color: var(--gold-2); background: rgba(184, 134, 11, 0.12); }

.timeline-panel { padding: 22px 20px 8px; }
.timeline { display: flex; flex-direction: column; }
.tl-item { display: flex; gap: 14px; }
.tl-axis {
  position: relative;
  flex: 0 0 14px;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 20px;
}
.tl-node {
  width: 11px; height: 11px;
  border-radius: 50%;
  border: 2px solid var(--gold-2);
  background: var(--ink-0);
  z-index: 1;
  flex: 0 0 11px;
}
.tl-line {
  flex: 1;
  width: 1px;
  margin-top: 4px;
  background: linear-gradient(180deg, rgba(184, 134, 11, 0.5), rgba(184, 134, 11, 0.12));
}
.tl-card {
  flex: 1;
  padding: 14px 16px;
  margin-bottom: 16px;
  transition: box-shadow 0.25s ease;
}
.tl-card:hover { box-shadow: 0 0 26px rgba(184, 134, 11, 0.22), 0 12px 30px rgba(120, 92, 40, 0.14); }

.card-head { display: flex; align-items: center; gap: 10px; }
.tl-date {
  font-family: var(--font-num);
  font-size: 13.5px;
  color: var(--text-2);
  letter-spacing: 0.8px;
}
.inten { display: flex; gap: 3px; }
.inten i {
  width: 6px; height: 6px;
  border-radius: 50%;
  background: rgba(184, 134, 11, 0.2);
  display: inline-block;
}
.card-ops { margin-left: auto; display: flex; gap: 9px; }
.op {
  font-size: 14px;
  color: var(--gold-2);
  opacity: 0.45;
  cursor: pointer;
  transition: all 0.2s;
}
.op:hover { opacity: 1; transform: translateY(-1px); }
.op.danger { color: var(--cinnabar); }

.tl-title {
  font-family: var(--font-serif);
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 1px;
  color: var(--text-1);
  margin: 9px 0 7px;
}
.tl-desc {
  font-size: 13.5px;
  line-height: 1.9;
  color: var(--text-2);
  white-space: pre-wrap;
}
.tl-lesson {
  position: relative;
  margin-top: 10px;
  padding: 8px 12px 8px 34px;
  font-size: 13px;
  line-height: 1.8;
  color: var(--gold-3);
  background: rgba(184, 134, 11, 0.08);
  border-left: 2px solid rgba(184, 134, 11, 0.45);
  border-radius: 0 4px 4px 0;
}
.lesson-mark {
  position: absolute;
  left: 9px; top: 8px;
  width: 18px; height: 18px;
  line-height: 18px;
  text-align: center;
  font-size: 12px;
  font-family: var(--font-serif);
  color: #fff6cf;
  background: linear-gradient(135deg, #c09a2c, #8a2b1e);
  border-radius: 3px;
}
.tl-tags { margin-top: 10px; display: flex; gap: 6px; flex-wrap: wrap; }
.tl-tag { border-radius: 3px; }

.mem-empty {
  padding: 56px 0 48px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}
.empty-mark {
  width: 62px; height: 62px;
  line-height: 62px;
  border-radius: 50%;
  border: 1px dashed rgba(184, 134, 11, 0.5);
  font-family: var(--font-serif);
  font-size: 26px;
  color: var(--gold-2);
  opacity: 0.8;
}
.empty-main {
  font-family: var(--font-serif);
  font-size: 16px;
  letter-spacing: 4px;
  color: var(--text-2);
}
.empty-sub { font-size: 13.5px; color: var(--text-3); letter-spacing: 0.6px; margin-bottom: 6px; }

.form-body { display: flex; flex-direction: column; gap: 12px; }
.f-row { display: flex; align-items: center; gap: 12px; }
.f-date { width: 160px; }
.inten-row { display: flex; align-items: center; gap: 14px; }
.f-label { font-size: 13.5px; color: var(--text-2); letter-spacing: 1px; flex: 0 0 auto; }
.f-slider { flex: 1; }
.f-val {
  font-family: var(--font-num);
  font-size: 13px;
  color: var(--gold-2);
  width: 30px;
}

@media (max-width: 760px) {
  .card-ops { gap: 7px; }
  .tl-card { padding: 12px; }
}
</style>
