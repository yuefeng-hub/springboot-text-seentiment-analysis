<template>
  <div class="trail-wrap">
    <div class="cyber-panel toolbar">
      <div class="tool-left">
        <span class="tool-title">旧 迹</span>
        <span class="tool-sub">{{ error ? '未能连通服务端' : `共 ${total} 次分析 · 每次自动留痕` }}</span>
      </div>
      <div class="tool-right">
        <el-select v-model="cat" size="small" class="cat-sel" @change="load(1)">
          <el-option v-for="c in CATEGORY_FILTERS" :key="c.id" :label="c.name" :value="c.id" />
        </el-select>
        <el-button size="small" @click="load(page)" :loading="loading">
          <el-icon><Refresh /></el-icon>刷新
        </el-button>
        <el-button size="small" type="primary" @click="goAnalyze">
          <el-icon><ChatDotRound /></el-icon>去分析
        </el-button>
      </div>
    </div>

    <!-- 服务端不可用时的说明（不假装有数据） -->
    <div v-if="error" class="cyber-panel offline-panel">
      <div class="offline-mark">断</div>
      <div class="offline-main">没 有 连 上 服 务 端</div>
      <div class="offline-sub">{{ error }}</div>
      <div class="offline-tip">
        这里展示的是服务端存的分析记录。想随时记点自己的东西，
        <a class="link" @click="$emit('go-diary')">去写手札</a> 或
        <a class="link" @click="$emit('go-memory')">记一段情事</a> —— 那些存在本机，不依赖后端。
      </div>
    </div>

    <div v-else class="cyber-panel table-panel">
      <el-table :data="list" v-loading="loading" stripe class="trail-table">
        <el-table-column prop="content" label="分析文本" min-width="220" show-overflow-tooltip />
        <el-table-column label="类别" width="96" align="center">
          <template #default="{ row }">
            <span class="cat-pill" :style="{ '--cat-accent': categoryAccent(row.category) }">
              {{ categoryName(row.category) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="情感" width="92" align="center">
          <template #default="{ row }">
            <el-tag :type="tagType(row.sentimentType)" effect="plain" size="small" round>
              {{ sentimentLabel(row.sentimentType) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="得分" width="80" align="center">
          <template #default="{ row }">
            <span class="score" :style="{ color: scoreColor(row.score) }">{{ row.score }}</span>
          </template>
        </el-table-column>
        <el-table-column label="置信" width="76" align="center">
          <template #default="{ row }">
            <span class="conf">{{ Math.round((row.confidence || 0) * 100) }}%</span>
          </template>
        </el-table-column>
        <el-table-column label="情感词" min-width="140">
          <template #default="{ row }">
            <!-- keywords 是逗号分隔字符串，必须拆分；直接 slice 会按字符截断 -->
            <template v-if="kwList(row.keywords).length">
              <el-tag v-for="k in kwList(row.keywords).slice(0, 3)" :key="k" size="small" effect="plain" class="kw">{{ k }}</el-tag>
            </template>
            <span v-else class="muted">-</span>
          </template>
        </el-table-column>
        <el-table-column prop="createTime" label="时间" width="150" />
        <el-table-column label="留下" width="96" align="center">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="keep(row)">收进情事</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="pager">
        <el-pagination background layout="total, prev, pager, next" :total="total"
                       :page-size="size" :current-page="page" @current-change="load" />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Refresh, ChatDotRound } from '@element-plus/icons-vue'
import request from '../../utils/request'
import { saveMemory } from '../../utils/personalStore'
import { CATEGORY_FILTERS, categoryName, categoryAccent } from '../../utils/categories'
import { goSection } from '../../utils/sectionNav'

defineEmits(['go-diary', 'go-memory'])

/* 跳析言台：不能直接 $router.push('/analyze') —— 见 utils/sectionNav.js 注释 */
function goAnalyze() {
  goSection('analyze')
}

const list = ref([])
const total = ref(0)
const page = ref(1)
const size = 12
const loading = ref(false)
const error = ref('')
/* 分类筛选：与存照楼同口径，默认全部 */
const cat = ref('all')

/** 情感词是「逗号分隔字符串」，拆成数组再渲染/截取 */
function kwList(raw) {
  if (!raw) return []
  return String(raw).split(/[,，、\s]+/).filter(Boolean)
}

async function load(p = 1) {
  page.value = p
  loading.value = true
  error.value = ''
  try {
    const res = await request.get('/record/list', {
      params: { page: p, size, category: cat.value === 'all' ? undefined : cat.value }
    })
    if (res && res.code === 200) {
      list.value = (res.data && res.data.records) || []
      total.value = (res.data && res.data.total) || 0
    } else {
      error.value = (res && res.message) || '服务端返回了意外的结果'
    }
  } catch (e) {
    error.value = '接口 /record/list 暂时不可用，请确认后端已在 8080 启动'
  } finally {
    loading.value = false
  }
}

/** 把一次分析记录收进「情事」——让冷冰冰的记录变成自己的故事 */
function keep(row) {
  const emo = row.sentimentType === 1 ? '正向' : row.sentimentType === -1 ? '负向' : '复杂'
  const conf = typeof row.confidence === 'number' ? row.confidence : 0.5
  saveMemory({
    date: String(row.createTime || '').slice(0, 10) || undefined,
    title: String(row.content || '').slice(0, 18) + (String(row.content || '').length > 18 ? '…' : ''),
    emotion: emo,
    intensity: Math.max(1, Math.min(5, Math.round(conf * 5))),
    desc: `【分析留痕】${row.content || ''}\n判定：${sentimentLabel(row.sentimentType)} · 得分 ${row.score} · 置信度 ${Math.round(conf * 100)}%`,
    tags: kwList(row.keywords).slice(0, 4)
  })
  ElMessage.success('已收进「情事」，可到那里补上当时的经过')
}

function tagType(t) {
  return t === 1 ? 'success' : t === -1 ? 'danger' : 'warning'
}
function sentimentLabel(t) {
  return t === 1 ? '正向' : t === -1 ? '负向' : '中性'
}
function scoreColor(s) {
  return s > 0 ? '#3f9e78' : s < 0 ? '#c9302b' : '#a8700a'
}

onMounted(() => load(1))
</script>

<style scoped>
.trail-wrap { display: flex; flex-direction: column; gap: 14px; }
.toolbar { display: flex; align-items: center; gap: 16px; padding: 12px 16px; }
.tool-left { display: flex; align-items: baseline; gap: 10px; flex: 1; }
.tool-title {
  font-family: var(--font-serif);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 3px;
  color: var(--gold-2);
}
.tool-sub { font-size: 12.5px; color: var(--text-3); }
.tool-right { display: flex; gap: 8px; align-items: center; }
.cat-sel { width: 118px; }

.table-panel { padding: 16px 18px; }
.trail-table { border-radius: 4px; }
.cat-pill {
  --cat-accent: var(--gold-1);
  display: inline-block;
  font-size: 12px;
  letter-spacing: 1px;
  padding: 1px 8px;
  border-radius: 3px;
  color: var(--cat-accent);
  border: 1px solid color-mix(in srgb, var(--cat-accent) 42%, transparent);
  background: color-mix(in srgb, var(--cat-accent) 10%, transparent);
}
.score { font-family: var(--font-num); font-weight: 700; font-size: 14px; }
.conf { font-family: var(--font-num); font-size: 13px; color: var(--text-2); }
.kw { margin-right: 5px; border-radius: 3px; }
.muted { color: var(--text-3); }
.pager { display: flex; justify-content: flex-end; margin-top: 14px; }

.offline-panel {
  padding: 46px 24px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 11px;
}
.offline-mark {
  width: 58px; height: 58px;
  line-height: 58px;
  border-radius: 50%;
  border: 1px dashed rgba(201, 48, 43, 0.45);
  font-family: var(--font-serif);
  font-size: 24px;
  color: var(--cinnabar);
}
.offline-main {
  font-family: var(--font-serif);
  font-size: 16px;
  letter-spacing: 4px;
  color: var(--text-2);
}
.offline-sub { font-size: 13.5px; color: var(--text-3); }
.offline-tip {
  margin-top: 6px;
  max-width: 460px;
  font-size: 13.5px;
  line-height: 1.9;
  color: var(--text-2);
}
.link { color: var(--gold-2); cursor: pointer; text-decoration: underline dotted; }
.link:hover { color: var(--vermilion); }
</style>
