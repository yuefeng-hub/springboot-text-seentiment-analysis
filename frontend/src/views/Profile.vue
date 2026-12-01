<template>
  <div class="profile-page">
    <ProfileHeader />

    <!-- 古风页签 -->
    <div class="tab-bar">
      <div v-for="t in tabs" :key="t.id" class="tab-item" :class="{ active: tab === t.id }" @click="tab = t.id">
        <span class="tab-no">{{ t.no }}</span>
        <div class="tab-text">
          <span class="tab-name">{{ t.name }}</span>
          <span class="tab-sub">{{ t.sub }}</span>
        </div>
      </div>
      <span class="tab-underline" :style="underlineStyle"></span>
    </div>

    <div class="tab-body">
      <DiaryBook v-show="tab === 'diary'" @share="onShare" />
      <MemoryTimeline v-show="tab === 'memory'" @share="onShare" />
      <AnalysisTrail v-show="tab === 'trail'" @go-diary="tab = 'diary'" @go-memory="tab = 'memory'" />
      <ShareStudio v-show="tab === 'share'" :initial="shareRef"
                   @go-diary="tab = 'diary'" @go-memory="tab = 'memory'" />
      <SceneStudio v-if="sceneVisited" v-show="tab === 'scene'" />
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import ProfileHeader from './profile/ProfileHeader.vue'
import DiaryBook from './profile/DiaryBook.vue'
import MemoryTimeline from './profile/MemoryTimeline.vue'
import AnalysisTrail from './profile/AnalysisTrail.vue'
import ShareStudio from './profile/ShareStudio.vue'
import SceneStudio from './profile/SceneStudio.vue'

const tabs = [
  { id: 'diary', no: '壹', name: '手札', sub: '日记 · 心情' },
  { id: 'memory', no: '贰', name: '情事', sub: '我的情感经历' },
  { id: 'trail', no: '叁', name: '旧迹', sub: '分析历史' },
  { id: 'share', no: '肆', name: '撷芳', sub: '分享空间' },
  { id: 'scene', no: '伍', name: '布景', sub: '背景 · 装点' }
]
const tab = ref('diary')
const shareRef = ref(null)
// 布景页签「懒挂载」：其余页签用 v-show 是为了保留各自状态，但 SceneStudio 一直挂着的话，
// 它渲染的内置布景卡缩略图会被立刻下载（樱枝底图 287KB），用户没点进来就白花了流量。
// 首次切到该页签才真正挂载，之后仍用 v-show 保状态。
const sceneVisited = ref(tab.value === 'scene')
watch(tab, (v) => { if (v === 'scene') sceneVisited.value = true })

const underlineStyle = computed(() => {
  const i = tabs.findIndex((t) => t.id === tab.value)
  return { transform: `translateX(${i * 100}%)` }
})

/** 从手札 / 情事一键送到「撷芳」制笺 */
function onShare(payload) {
  shareRef.value = { ...payload }
  tab.value = 'share'
}
</script>

<style scoped>
.profile-page {
  max-width: 1120px;
  margin: 0 auto;
}

.tab-bar {
  position: relative;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  margin-bottom: 16px;
  border-radius: 6px 6px 0 0;
  /* 页签直接悬浮在布景上时，小字（tab-sub）会被樱花吃干净，所以给它一层「卷标签」纸底。
     ⚠️ 底色必须走 --panel / --panel-2 令牌，不能写死米白：
     墨夜主题下未选中的页签字是浅色的（--text-2 / --text-3），
     压在写死的米白纸上就是白纸白字 —— 整排「壹 手札 贰 情事」全看不见。
     深色那套的纸底更实，见 theme-ink.css 里的 .tab-bar 覆盖。 */
  background: linear-gradient(180deg, var(--panel), var(--panel-2));
  border-bottom: 1px solid var(--border);
  box-shadow: 0 6px 18px rgba(120, 92, 40, 0.1);
}
.tab-item {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  padding: 11px 6px 13px;
  cursor: pointer;
  transition: all 0.25s ease;
}
.tab-item:hover { background: rgba(184, 134, 11, 0.06); }
.tab-no {
  font-family: var(--font-serif);
  font-size: 15px;
  color: var(--text-3);
  transition: color 0.25s ease;
}
.tab-text { display: flex; flex-direction: column; line-height: 1.25; }
.tab-name {
  font-family: var(--font-serif);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 3px;
  color: var(--text-2);
  transition: color 0.25s ease;
}
.tab-sub {
  font-size: 12px;
  color: var(--text-3);
  letter-spacing: 0.5px;
}
.tab-item.active .tab-no { color: var(--vermilion); }
.tab-item.active .tab-name { color: var(--gold-2); }
.tab-item.active .tab-sub { color: var(--text-2); }

.tab-underline {
  position: absolute;
  bottom: -1px;
  left: 0;
  width: 20%;
  height: 2px;
  background: linear-gradient(90deg, transparent, var(--gold-2), transparent);
  transition: transform 0.32s cubic-bezier(0.34, 1.2, 0.64, 1);
  pointer-events: none;
}

.tab-body { position: relative; }

@media (max-width: 760px) {
  .tab-sub { display: none; }
  .tab-name { font-size: 14px; letter-spacing: 2px; }
}
</style>
