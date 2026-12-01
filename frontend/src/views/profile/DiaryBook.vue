<template>
  <div class="diary-wrap">
    <!-- 工具栏 -->
    <div class="cyber-panel toolbar">
      <el-input v-model="keyword" placeholder="搜标题、正文、标签…" clearable class="search-input">
        <template #prefix><el-icon><Search /></el-icon></template>
      </el-input>
      <div class="mood-filter">
        <span class="filter-chip" :class="{ active: moodFilter === '' }" @click="moodFilter = ''">全部</span>
        <span v-for="m in MOODS" :key="m.label" class="filter-chip"
              :class="{ active: moodFilter === m.label }"
              :style="moodFilter === m.label ? { borderColor: m.color, color: m.color } : {}"
              @click="moodFilter = moodFilter === m.label ? '' : m.label">
          {{ m.label }}
        </span>
      </div>
      <el-button type="primary" @click="newOne">
        <el-icon><EditPen /></el-icon>新写一篇
      </el-button>
    </div>

    <div class="diary-grid">
      <!-- 左：列表 -->
      <div class="cyber-panel list-panel">
        <div class="panel-head">
          <span class="head-text">手 札 · {{ filtered.length }} 篇</span>
          <span class="head-sub">{{ totalWords }} 字</span>
        </div>
        <div class="diary-list">
          <div v-for="d in filtered" :key="d.id" class="diary-item"
               :class="{ active: form.id === d.id }" @click="select(d)">
            <div class="item-top">
              <span class="mood-dot" :style="{ background: moodColor(d.mood) }"></span>
              <span class="item-date">{{ d.date }}</span>
              <span v-if="d.visibility === 'public'" class="pub-tag">公开</span>
              <el-icon class="share-ico" title="做成分享笺" @click.stop="$emit('share', { type: 'diary', id: d.id })">
                <Share />
              </el-icon>
            </div>
            <div class="item-title">{{ d.title || firstLine(d.content) || '（无题）' }}</div>
            <div class="item-foot">
              <span>{{ d.mood }}</span>
              <span v-if="d.weather" class="sep">·</span>
              <span v-if="d.weather">{{ d.weather }}</span>
              <span class="sep">·</span>
              <span>{{ (d.content || '').length }} 字</span>
            </div>
          </div>
          <div v-if="!filtered.length" class="list-empty">
            {{ store.diaries.length ? '没有符合条件的札记' : '还没有写过手札' }}
          </div>
        </div>
      </div>

      <!-- 右：编辑器 -->
      <div class="cyber-panel edit-panel">
        <div class="panel-head">
          <span class="head-text">{{ form.id ? '修 订' : '新 写' }}</span>
          <span class="head-sub">{{ (form.content || '').length }} 字</span>
        </div>

        <div class="edit-body">
          <div class="field-row">
            <el-date-picker v-model="form.date" type="date" value-format="YYYY-MM-DD"
                            placeholder="日期" class="date-pick" :clearable="false" />
            <el-select v-model="form.weather" placeholder="天气" class="weather-pick" clearable>
              <el-option v-for="w in WEATHERS" :key="w" :label="w" :value="w" />
            </el-select>
            <div class="vis-switch">
              <el-switch v-model="isPublic" active-text="公开" inactive-text="私密" inline-prompt />
              <span class="vis-hint">{{ isPublic ? '会出现在分享厅' : '仅自己可见' }}</span>
            </div>
          </div>

          <div class="mood-pick">
            <span class="pick-label">此刻心情</span>
            <span v-for="m in MOODS" :key="m.label" class="mood-chip"
                  :class="{ active: form.mood === m.label }"
                  :style="form.mood === m.label ? { borderColor: m.color, color: m.color, background: m.color + '14' } : {}"
                  @click="form.mood = m.label">{{ m.label }}</span>
          </div>

          <el-input v-model="form.title" placeholder="给今天起个题目（可不填）" maxlength="40" class="title-input" />
          <el-input v-model="form.content" type="textarea" :rows="11" resize="none"
                    placeholder="今天发生了什么？心里是什么滋味……" class="content-input" />
          <el-input v-model="form.tagsText" placeholder="标签，用逗号隔开，如：家人, 工作, 小确幸" class="tag-input">
            <template #prefix><el-icon><CollectionTag /></el-icon></template>
          </el-input>

          <div class="edit-actions">
            <el-button type="primary" @click="commit">
              <el-icon><Check /></el-icon>{{ form.id ? '保存修订' : '收进手札' }}
            </el-button>
            <el-button @click="newOne">清空重写</el-button>
            <el-button v-if="form.id" type="danger" plain @click="remove">
              <el-icon><Delete /></el-icon>删除
            </el-button>
            <span class="free-hint">存于本机 · 随时可改可删</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Search, EditPen, Share, Delete, Check, CollectionTag } from '@element-plus/icons-vue'
import { store, MOODS, WEATHERS, today, saveDiary, deleteDiary } from '../../utils/personalStore'

defineEmits(['share'])

const keyword = ref('')
const moodFilter = ref('')

// 新建时的心情用「上次写过的心情」，没人写过才回落到「平静」。
// prefs.diaryMood 这个字段本来就在 store 里躺着，之前既没读也没写（死字段）。
const lastMood = store.prefs.diaryMood || '平静'
const form = reactive({
  id: null, date: today(), mood: lastMood, weather: '晴',
  title: '', content: '', tagsText: '', visibility: 'private'
})
const isPublic = computed({
  get: () => form.visibility === 'public',
  set: (v) => { form.visibility = v ? 'public' : 'private' }
})

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return store.diaries
    .filter((d) => (moodFilter.value ? d.mood === moodFilter.value : true))
    .filter((d) => {
      if (!kw) return true
      return (
        String(d.title || '').toLowerCase().includes(kw) ||
        String(d.content || '').toLowerCase().includes(kw) ||
        (d.tags || []).some((t) => String(t).toLowerCase().includes(kw))
      )
    })
    .slice()
    .sort((a, b) => (a.date === b.date ? (b.createdAt || 0) - (a.createdAt || 0) : a.date < b.date ? 1 : -1))
})

const totalWords = computed(() => store.diaries.reduce((n, d) => n + String(d.content || '').length, 0))

function moodColor(label) {
  const m = MOODS.find((x) => x.label === label)
  return m ? m.color : 'var(--text-3)'
}
function firstLine(text) {
  return String(text || '').split('\n').find((l) => l.trim()) || ''
}

function newOne() {
  Object.assign(form, {
    id: null, date: today(), mood: store.prefs.diaryMood || '平静', weather: '晴',
    title: '', content: '', tagsText: '', visibility: 'private'
  })
}
function select(d) {
  Object.assign(form, {
    id: d.id,
    date: d.date,
    mood: d.mood,
    weather: d.weather || '',
    title: d.title || '',
    content: d.content || '',
    tagsText: (d.tags || []).join(', '),
    visibility: d.visibility || 'private'
  })
}
function commit() {
  if (!form.content.trim() && !form.title.trim()) {
    ElMessage.warning('总得写点什么吧')
    return
  }
  const isNew = !form.id
  const tags = form.tagsText.split(/[,，、\s]+/).map((t) => t.trim()).filter(Boolean)
  const saved = saveDiary({ ...form, tags })
  form.id = saved.id
  // 记住这次的心情，下次新建直接带出来（个人空间数据全在本机）
  store.prefs.diaryMood = form.mood
  ElMessage.success(isNew ? '已收进手札' : '已保存修订')
}
async function remove() {
  try {
    await ElMessageBox.confirm('这一篇手札将被删除，无法找回。确定吗？', '删除手札', {
      type: 'warning', confirmButtonText: '删除', cancelButtonText: '算了'
    })
  } catch { return }
  deleteDiary(form.id)
  newOne()
  ElMessage.success('已删除')
}
</script>

<style scoped>
.diary-wrap { display: flex; flex-direction: column; gap: 14px; }

/* ---- 工具栏 ---- */
.toolbar {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 16px;
}
.search-input { width: 260px; flex: 0 0 260px; }
.mood-filter { display: flex; align-items: center; gap: 7px; flex: 1; flex-wrap: wrap; }
.filter-chip {
  font-size: 13.5px;
  padding: 3px 12px;
  border-radius: 13px;
  border: 1px solid rgba(184, 134, 11, 0.28);
  color: var(--text-2);
  cursor: pointer;
  transition: all 0.2s ease;
  letter-spacing: 0.5px;
}
.filter-chip:hover { background: rgba(184, 134, 11, 0.1); }
.filter-chip.active {
  border-color: var(--gold-2);
  color: var(--gold-2);
  background: rgba(184, 134, 11, 0.12);
}

/* ---- 两栏 ---- */
.diary-grid {
  display: grid;
  grid-template-columns: 322px minmax(0, 1fr);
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
  letter-spacing: 2px;
  color: var(--gold-2);
}
.head-sub { font-size: 12.5px; color: var(--text-3); }

/* ---- 列表 ---- */
.list-panel { padding: 0; overflow: hidden; }
.diary-list { max-height: 560px; overflow-y: auto; padding: 8px; }
.diary-item {
  padding: 10px 12px;
  border-radius: 5px;
  border: 1px solid transparent;
  border-left: 2px solid rgba(184, 134, 11, 0.25);
  cursor: pointer;
  transition: all 0.2s ease;
  margin-bottom: 6px;
  background: var(--panel-2);
}
.diary-item:hover { background: rgba(184, 134, 11, 0.09); }
.diary-item.active {
  border-color: var(--gold-2);
  border-left-color: var(--vermilion);
  background: rgba(184, 134, 11, 0.13);
  box-shadow: 0 0 14px rgba(184, 134, 11, 0.16);
}
.item-top { display: flex; align-items: center; gap: 7px; }
.mood-dot { width: 6px; height: 6px; border-radius: 50%; flex: 0 0 6px; }
.item-date {
  font-family: var(--font-num);
  font-size: 13px;
  color: var(--text-2);
  letter-spacing: 0.5px;
}
.pub-tag {
  font-size: 12px;
  padding: 0 5px;
  border-radius: 2px;
  color: var(--vermilion);
  border: 1px solid rgba(184, 35, 47, 0.45);
  background: rgba(184, 35, 47, 0.07);
}
.share-ico {
  margin-left: auto;
  font-size: 13px;
  color: var(--gold-2);
  opacity: 0;
  transition: opacity 0.2s;
}
.diary-item:hover .share-ico { opacity: 0.75; }
.share-ico:hover { opacity: 1 !important; }
.item-title {
  margin: 5px 0 4px;
  font-size: 13.5px;
  color: var(--text-1);
  font-family: var(--font-serif);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.item-foot { font-size: 12px; color: var(--text-3); display: flex; gap: 4px; }
.sep { opacity: 0.6; }
.list-empty {
  padding: 40px 0;
  text-align: center;
  font-size: 13.5px;
  color: var(--text-3);
  letter-spacing: 1px;
}

/* ---- 编辑器 ---- */
.edit-panel { padding: 0; }
.edit-body { padding: 16px; display: flex; flex-direction: column; gap: 12px; }
.field-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.date-pick { width: 148px; }
.weather-pick { width: 104px; }
.vis-switch { display: flex; align-items: center; gap: 9px; margin-left: auto; }
.vis-hint { font-size: 12.5px; color: var(--text-3); }
.mood-pick { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
.pick-label { font-size: 13px; color: var(--text-2); letter-spacing: 1px; margin-right: 2px; }
.mood-chip {
  font-size: 13.5px;
  padding: 3px 12px;
  border-radius: 13px;
  border: 1px solid rgba(184, 134, 11, 0.28);
  color: var(--text-2);
  cursor: pointer;
  transition: all 0.2s ease;
}
.mood-chip:hover { background: rgba(184, 134, 11, 0.1); }
.mood-chip.active { font-weight: 600; }
.title-input :deep(.el-input__inner) {
  font-family: var(--font-serif);
  font-size: 16px;
  letter-spacing: 1px;
}
.content-input :deep(.el-textarea__inner) {
  font-family: var(--font-serif);
  font-size: 14px;
  line-height: 2;
  letter-spacing: 0.6px;
  padding: 14px 16px;
}
.edit-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-top: 2px;
}
.free-hint {
  margin-left: auto;
  font-size: 12.5px;
  color: var(--text-3);
  letter-spacing: 0.5px;
}

@media (max-width: 1000px) {
  .diary-grid { grid-template-columns: minmax(0, 1fr); }
  .search-input { width: 100%; flex: 1 1 100%; }
  .toolbar { flex-wrap: wrap; }
  .diary-list { max-height: 300px; }
}
</style>
