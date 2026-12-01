<template>
  <div class="shell" :style="{ '--sh-paper-tint': currentBg.tintCss || '252, 242, 230' }">
    <!-- 背景层：系统原本的布景（底图 + 分场景柔纱 + 金屑）。切换底图立刻可见。 -->
    <ParticleBackground :image="currentBg.src" :scrim="currentBg.scrim" />
    <!-- 退位纱：实拍布景只当水墨氛围。少了这一层，描金标题与导航会直接糊在
         樱花/花径的高对比枝干上（柔纱 0.5 压不住高饱和实拍图）。
         2026-11-17：纸色改由 --sh-paper-tint 驱动 —— 纱必须足够实（否则照片透上来就脏），
         所以「换底图看得出来变了」这件事交给纸的色调，而不是交给照片的透明度。 -->
    <div class="sh-veil" aria-hidden="true"></div>

    <div class="sh-progress" :style="{ transform: `scaleX(${progress})` }" aria-hidden="true"></div>

    <!-- 顶部导航：描金毛玻璃条，点击即滚到对应章节 -->
    <header class="sh-nav" :class="{ solid: scrolled }">
      <a class="sh-logo" href="#" title="回到卷首" @click.prevent="goTop">
        <span class="sh-mark">析</span>
        <span class="sh-txt">析言<em>SENTIMENT</em></span>
      </a>

      <nav class="sh-links" aria-label="章节导航">
        <!-- 00 简介：不是长卷里的章节，是回介绍页的入口 —— 像书前那篇序，
             摆在卷首之前。点它离开长卷，回到 Landing。 -->
        <a class="sh-intro" href="/" title="返回介绍页" @click.prevent="goHome">
          <i>00</i>简介
        </a>
        <span class="sh-div" aria-hidden="true"></span>

        <a v-for="s in visibleSections" :key="s.id"
           :href="'#' + s.id"
           :class="{ on: activeId === s.id }"
           :aria-current="activeId === s.id ? 'true' : undefined"
           @click.prevent="goSec(s)">
          <i>{{ s.no }}</i>{{ s.cn }}
        </a>
      </nav>

      <!-- 窄屏（≤900px）八项菜单会挤成一排小字，收进「卷目」浮层 -->
      <el-popover v-model:visible="menuPopVisible" placement="bottom-start" :width="188"
                  trigger="click" popper-class="menu-pop" :show-arrow="false" :offset="10"
                  :persistent="false">
        <template #reference>
          <button class="sh-menu-btn" :title="'卷目 · ' + cur.cn" aria-label="展开卷目">
            <el-icon><Menu /></el-icon>
            <span>{{ cur.cn }}</span>
          </button>
        </template>
        <div class="menu-pop-inner">
          <a class="m-intro" href="/" @click.prevent="goHome">
            <i>00</i>
            <span class="m-cn">简介</span>
            <span class="m-vol">介绍页</span>
          </a>
          <div class="m-div" aria-hidden="true"></div>

          <a v-for="s in visibleSections" :key="s.id" :href="'#' + s.id"
             :class="{ on: activeId === s.id }" @click.prevent="pickSec(s)">
            <i>{{ s.no }}</i>
            <span class="m-cn">{{ s.cn }}</span>
            <span class="m-vol">{{ s.vol.split(' · ')[0] }}</span>
          </a>
        </div>
      </el-popover>

      <div class="sh-tools">
        <!-- 注意 :persistent="false" 不能去掉：el-popover 默认 persistent=true，
             内容会在挂载瞬间就渲染进 DOM，导致每次进内页都白下全部布景缩略图（樱枝 287KB）。 -->
        <el-popover v-model:visible="bgPopVisible" placement="bottom-end" :width="298"
                    trigger="click" popper-class="bg-pop" :show-arrow="false" :offset="12"
                    :persistent="false">
          <template #reference>
            <button class="sh-bg-btn" :title="'当前布景：' + currentBg.name">
              <el-icon><PictureFilled /></el-icon>
              <span class="bg-name">{{ currentBg.name }}</span>
            </button>
          </template>
          <div class="bg-pop-inner">
            <div class="bg-pop-head">
              <span class="bg-pop-title">氛 围 底 图</span>
              <span class="bg-pop-sub">共 {{ bgOptions.length }} 幅</span>
            </div>
            <div class="bg-thumb-grid">
              <div v-for="b in bgOptions" :key="b.id" class="bg-thumb"
                   :class="{ active: currentBg.id === b.id }"
                   role="button" tabindex="0" :aria-pressed="currentBg.id === b.id"
                   :title="'切换到「' + b.name + '」'"
                   @click="chooseBg(b)"
                   @keydown.enter.prevent="chooseBg(b)"
                   @keydown.space.prevent="chooseBg(b)">
                <img :src="b.src" alt="" />
                <span class="bg-thumb-mask"></span>
                <span class="bg-thumb-name">{{ b.name }}</span>
                <span v-if="currentBg.id === b.id" class="bg-thumb-check">
                  <el-icon><Select /></el-icon>
                </span>
              </div>
            </div>
            <div class="bg-pop-foot" @click="goProfile">
              <el-icon><Picture /></el-icon>
              <span>{{ hasCustom ? '管理我的底图' : '用自己的图作底图' }}</span>
              <span class="bg-pop-arrow">›</span>
            </div>
          </div>
        </el-popover>

        <!-- 风格切换：浅纸 ⇄ 墨夜。图标画的是「点了会变成什么」——
             浅色时显示月亮（点进去变深），深色时显示太阳（点回来变浅）。 -->
        <button class="sh-theme-btn"
                :title="dark ? `切回浅色（${lightName}）` : '切到墨夜 · 深色'"
                :aria-label="dark ? '切换到浅色风格' : '切换到深色风格'"
                :aria-pressed="dark"
                @click="onToggleTheme">
          <el-icon><Sunny v-if="dark" /><Moon v-else /></el-icon>
        </button>

        <span class="sh-clock">{{ clock }}</span>

        <el-dropdown @command="handleCommand">
          <div class="sh-user">
            <el-avatar :size="32" :src="personalAvatar" :style="personalAvatarStyle"
                       title="进入自在居" @click.stop="goSec(profileSection)">{{ avatarText }}</el-avatar>
            <span class="nm">{{ displayNickname }}</span>
            <el-icon><ArrowDown /></el-icon>
          </div>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item disabled>{{ displayNickname }} · {{ isAdmin ? '管理员' : '用户' }}</el-dropdown-item>
              <el-dropdown-item divided command="profile">
                <el-icon><User /></el-icon>自在居
              </el-dropdown-item>
              <el-dropdown-item command="logout">
                <el-icon><SwitchButton /></el-icon>退出登录
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
    </header>

    <!-- 主体：八个章节纵向排布，滚轮一路到底即是全部功能 -->
    <main class="sh-main">
      <div class="sh-wrap">
        <section v-for="s in visibleSections" :id="s.id" :key="s.id" class="sh-sec">

          <!-- 章节索引条：编号 — 英文 —— 卷序
               宽度跟页面内容容器一致（s.w），否则会比标题纸底宽出一截，像两层错位的纸 -->
          <div class="sh-sec-bar" :style="s.w ? { maxWidth: s.w + 'px', marginLeft: 'auto', marginRight: 'auto' } : null">
            <span class="no">{{ s.no }}</span>
            <span class="rule"></span>
            <span class="en">{{ s.en }}</span>
            <span class="vol">{{ s.vol }}</span>
          </div>

          <!-- 解语轩 / 自在居 是应用式布局，自身没有页头，这里补一个，
               其余六页自己带 .cyber-page-head（含动态副标题与状态徽章），不重复插 -->
          <div v-if="!s.own" class="cyber-page-head"
               :style="{ maxWidth: s.w ? s.w + 'px' : 'none', marginLeft: 'auto', marginRight: 'auto' }">
            <div>
              <div class="cyber-page-title">{{ s.cn }}</div>
              <div class="cyber-page-sub">{{ s.desc }}</div>
            </div>
          </div>

          <component :is="s.comp" v-if="visited.has(s.id)" />
          <!-- 未挂载时的占位：只给一行书卷气骨架，不撑高，避免滚动跳动 -->
          <div v-else class="sh-skel" aria-hidden="true">
            <span></span><span></span><span></span>
          </div>
        </section>

        <footer class="sh-foot">
          <div class="sh-foot-l">
            <span class="dot"></span>
            <span>情感分析系统 · 金声玉振 · 观情鉴心</span>
          </div>
          <div class="sh-foot-r">
            <span>在观 <b>{{ onlineUsers }}</b></span>
            <span>研判/分 <b>{{ throughput }}</b></span>
            <span>{{ clock }}</span>
          </div>
        </footer>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount, nextTick, defineAsyncComponent } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
// 顶栏图标写死在模板里，必须逐个引入（main.js 不再全量注册图标）
import { PictureFilled, Select, Picture, ArrowDown, SwitchButton, User, Menu, Moon, Sunny } from '@element-plus/icons-vue'
import ParticleBackground from '../components/ParticleBackground.vue'
import { store as personalStore, avatarSrc, avatarStyle, setBgKey, reloadForUser } from '../utils/personalStore'
import { BUILTIN_BACKGROUNDS, CUSTOM_BG_KEY, resolveBackground } from '../utils/backgrounds'
import { registerSectionNav } from '../utils/sectionNav'
import { toggleDark, themeId, isDark, themeName } from '../utils/theme'

const router = useRouter()
const route = useRoute()

/* ---------------- 章节 · 唯一数据源 ----------------
   加页面只改这一处：导航、章节条、页脚卷序、document.title 全从这儿来。
   own=true 表示该页自带 .cyber-page-head，Layout 不再重复插标题。
   w = 该页内容容器的 max-width（对齐章节索引条用）。
   ⚠️ 这个值必须和页面样式里 .xxx-page 的 max-width 一致，否则索引条会
   和标题纸底错位（八个页面各自定了 1040~1360 不等的宽度）。
      analyze 1360 / quiz 1040 / chat 1240 / history 1340
      stats 1340 / batch 1360 / dict 1180 / profile 满宽（0）
   ⚠️ 2026-11-11 按「减少留白、把框架撑开」统一放大过一轮：外壳栏宽 1400→1560，
      各页容器 +180~320（观心阁 720→1040 幅度最大，它原来是一列窄条，
      两侧空白比正文还宽）。改这里必须同步改页面样式的 max-width。
   comp 用异步组件：八个页面各自成 chunk，按帧分批挂载，首屏不背别人的体积。 */
const sections = [
  {
    id: 'analyze', no: '01', cn: '析言台', en: 'ANALYZE', vol: '卷一 · 析言', own: true, w: 1360,
    desc: '贴一段文字，即时给出褒贬判定与逐词依据。',
    comp: defineAsyncComponent(() => import('./Analyze.vue'))
  },
  {
    id: 'quiz', no: '02', cn: '观心阁', en: 'QUIZ', vol: '卷二 · 观心', own: true, w: 1040,
    desc: '一组情境自测，看看你这段时间是晴是雨。',
    comp: defineAsyncComponent(() => import('./Quiz.vue'))
  },
  {
    id: 'chat', no: '03', cn: '解语轩', en: 'CHAT', vol: '卷三 · 解语', own: false, w: 1240,
    desc: '把分析结果交给对话助手，继续追问与疏导。',
    comp: defineAsyncComponent(() => import('./AiChat.vue'))
  },
  {
    id: 'history', no: '04', cn: '存照楼', en: 'HISTORY', vol: '卷四 · 存照', own: true, w: 1340,
    desc: '历次记录归档检索，按品类、来源、复核筛选。',
    comp: defineAsyncComponent(() => import('./History.vue'))
  },
  {
    id: 'stats', no: '05', cn: '察势堂', en: 'STATS', vol: '卷五 · 察势', own: true, w: 1340,
    desc: '分布、趋势、口碑拆解，一屏看清走向。',
    comp: defineAsyncComponent(() => import('./Stats.vue'))
  },
  {
    id: 'batch', no: '06', cn: '聚议堂', en: 'BATCH', vol: '卷六 · 聚议', own: true, w: 1360,
    desc: '整批评论一次研判，落库留档、进度可查。',
    comp: defineAsyncComponent(() => import('./Batch.vue'))
  },
  {
    id: 'dict', no: '07', cn: '修典司', en: 'DICT', vol: '卷七 · 修典', own: true, w: 1180, admin: true,
    desc: '情感词增删改查，自带一遍全量自检。',
    comp: defineAsyncComponent(() => import('./Dict.vue'))
  },
  {
    id: 'profile', no: '08', cn: '自在居', en: 'PROFILE', vol: '卷八 · 自在', own: false, w: 0,
    desc: '头像、底图、主题偏好，都是你自己的。',
    comp: defineAsyncComponent(() => import('./Profile.vue'))
  }
]

/* ---------------- 用户 ---------------- */
const user = computed(() => {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null')
  } catch {
    return null
  }
})
const nickname = computed(() => (user.value && (user.value.nickname || user.value.username)) || '用户')
const displayNickname = computed(() => personalStore.profile.nickname || nickname.value)
const personalAvatar = computed(() => avatarSrc(personalStore.profile.avatar))
const personalAvatarStyle = computed(() => avatarStyle(personalStore.profile.avatar))
const avatarText = computed(() => displayNickname.value.slice(0, 1).toUpperCase())
const isAdmin = computed(() => user.value && user.value.role === 'ADMIN')

/* 修典司只有管理员能进（后端 dict 写操作也判 ADMIN，前端不给入口） */
const visibleSections = computed(() => sections.filter((s) => !s.admin || isAdmin.value))
const profileSection = computed(() => sections.find((s) => s.id === 'profile'))
// 当前章节（窄屏「卷目」按钮上要显示卷名）
const cur = computed(() => visibleSections.value.find((s) => s.id === activeId.value) || visibleSections.value[0])

/* ---------------- 挂载 / 定位 ---------------- */
// 首屏只挂第一节，其余按帧分批挂：八个组件同帧初始化会把主线程堵住，
// 而用户不可能在几百毫秒内滚到卷五。
const visited = reactive(new Set(['analyze']))

const activeId = ref('analyze')
const progress = ref(0)
const scrolled = ref(false)
const NAV_H = 72

function sectionEl(id) {
  return document.getElementById(id)
}

/** 把某章节顶到导航条下方（navH 留白） */
function locate(id, behavior = 'smooth') {
  const el = sectionEl(id)
  if (!el) return
  const top = el.getBoundingClientRect().top + window.scrollY - NAV_H + 2
  window.scrollTo({ top: Math.max(0, top), behavior })
}

/**
 * 等版面稳定再定位。
 * 异步组件挂载后会把高度撑开，目标节会被往下推 —— 深链落到卷四、卷七时
 * 曾因此停在半空（top=797 / 731）。这里盯到「连续 3 次 top 不变」再滚。
 */
async function locateWhenStable(id, behavior = 'auto', maxMs = 4000) {
  const t0 = Date.now()
  let prev = null
  let stable = 0
  while (Date.now() - t0 < maxMs) {
    const el = sectionEl(id)
    if (!el) break
    const top = Math.round(el.getBoundingClientRect().top + window.scrollY)
    if (prev !== null && Math.abs(top - prev) < 2) stable++
    else stable = 0
    prev = top
    if (stable >= 3) break
    await new Promise((r) => setTimeout(r, 90))
  }
  locate(id, behavior)
}

/** 抵达某章节：挂载 → 定位 → 二次校正 */
function arriveAt(id, behavior = 'smooth') {
  visited.add(id)
  nextTick(() => {
    locate(id, behavior)
    // 二次校正：跳转前那一节的**自身高度**可能刚变过（观心阁答完题由题目卡变结果卡，
    // 整节从 ~1000px 缩到 ~600px），会把后面章节整体上移，一次定位会滚过头（实测 top=-406）。
    // 只在用户没自己滚走时校正，否则等于抢滚动条。
    setTimeout(() => {
      const el = sectionEl(id)
      if (!el) return
      const top = el.getBoundingClientRect().top
      if (Math.abs(top) < window.innerHeight && Math.abs(top - (NAV_H - 2)) > 24) locate(id, 'auto')
    }, 520)
  })
}

/* 按 id 跳章：导航点击与「页面组件内部跳转」（goSection）共用这一条路。
   同 hash 时 watch 不会触发，必须自己就地定位 —— 否则点同一个章节毫无反应。 */
function goById(id) {
  const s = sections.find((x) => x.id === id)
  if (!s) return
  if (s.admin && !isAdmin.value) return // 修典司只有管理员能进
  if (route.hash === '#' + id) {
    arriveAt(id)
    return
  }
  router.replace({ path: '/app', hash: '#' + id })
}

function goSec(s) {
  if (s) goById(s.id)
}

/* 章节锚点的唯一入口：不管 hash 是谁改的 —— 导航点击、观心阁的 router.push('/chat')、
   自在居里跳去析言台、外部带 # 的链接 —— 都在这里定位。
   只靠 goSec 会漏掉组件内部的跳转（实测观心阁→解语轩会停在半空）。 */
watch(() => route.hash, (h) => {
  const id = String(h || '').replace('#', '')
  if (id && sections.some((s) => s.id === id)) arriveAt(id)
})

/* 窄屏卷目浮层：选完就收 */
const menuPopVisible = ref(false)

/* 风格切换。按钮图标与 aria 都要跟着变，所以读 themeId 这个响应式镜像，
   而不是去读 dataset —— DOM 属性改了不会触发重渲染，图标会卡在月亮上。 */
const dark = computed(() => isDark(themeId.value))
/* 「切回浅色」时到底回哪一套？gold/glory 都可能，提示语要说准。
   实际还原值由 toggleDark() 从 localStorage 里取，这里只为文案。 */
const lightName = ref(themeName('gold'))
watch(dark, (isDarkNow) => {
  if (!isDarkNow) lightName.value = themeName(themeId.value)
}, { immediate: true })

function onToggleTheme() {
  const next = toggleDark()
  ElMessage.success(next === 'ink' ? '已切到「墨夜描金」' : `已切回「${themeName(next)}」`)
}
function pickSec(s) {
  menuPopVisible.value = false
  goSec(s)
}

function goTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

/* 00 简介 → 回介绍页（Landing）。用 push 不用 replace：
   浏览器的「后退」要能把人送回长卷原来的位置。 */
function goHome() {
  menuPopVisible.value = false
  router.push('/')
}

function goProfile() {
  bgPopVisible.value = false
  goSec(profileSection.value)
}

/* ---------------- 滚动：进度 / 实心化 / 当前章节 ---------------- */
let ticking = false
function onScroll() {
  if (ticking) return
  ticking = true
  requestAnimationFrame(() => {
    ticking = false
    const doc = document.documentElement
    const max = doc.scrollHeight - window.innerHeight
    progress.value = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
    scrolled.value = window.scrollY > 16

    // 当前章节 = 最后一个「上沿已越过导航条」的节
    let cur = visibleSections.value[0].id
    for (const s of visibleSections.value) {
      const el = sectionEl(s.id)
      if (!el) continue
      if (el.getBoundingClientRect().top <= NAV_H + 8) cur = s.id
    }
    if (cur !== activeId.value) {
      activeId.value = cur
      const hit = sections.find((s) => s.id === cur)
      if (hit) document.title = `${hit.cn} · 析言`
    }
  })
}

/* ---------------- 背景布景 ---------------- */
const currentBg = computed(() => resolveBackground(personalStore.prefs, 'app', { dark: isDark(themeId.value) }))
const hasCustom = computed(() => !!personalStore.prefs.bgCustom)
const bgOptions = computed(() => {
  // 缩略图优先用静帧：菜单里每个布景都挂一张 <img>，
  // 直接给动图 src，等于点开一次菜单就白下几百 KB（夜空的动图有 800KB）。
  const list = BUILTIN_BACKGROUNDS.map((b) => ({ id: b.id, name: b.name, src: b.thumb || b.src }))
  if (personalStore.prefs.bgCustom) {
    list.push({ id: CUSTOM_BG_KEY, name: '我的', src: personalStore.prefs.bgCustom })
  }
  return list
})
const bgPopVisible = ref(false)
function chooseBg(b) {
  setBgKey(b.id)
  bgPopVisible.value = false
  ElMessage.success(`已换作「${b.name}」底图`)
}

/* ---------------- 时钟 ---------------- */
const clock = ref('00:00:00')
let clockTimer = null
function tick() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  clock.value = `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

/* ---------------- 页脚 HUD ---------------- */
let offNav = null
const onlineUsers = ref(186)
const throughput = ref(1234)
let hudTimer = null
function rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min }

function handleCommand(cmd) {
  if (cmd === 'profile') {
    goSec(profileSection.value)
    return
  }
  if (cmd === 'logout') {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    // 登出后切回未登录的兜底数据，避免把上一个账号的自在居内容带进登录页
    reloadForUser(null)
    ElMessage.success('已退出登录')
    router.push('/login')
  }
}

onMounted(async () => {
  document.title = '析言台 · 析言'
  // 页面组件内部跳章（观心阁「去分析」、旧迹「去分析」等）统一交回外壳
  offNav = registerSectionNav(goById)
  tick()
  clockTimer = setInterval(tick, 1000)
  onlineUsers.value = rand(120, 420)
  throughput.value = rand(500, 2400)
  hudTimer = setInterval(() => {
    onlineUsers.value = rand(120, 420)
    throughput.value = rand(500, 2400)
  }, 2200)

  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()

  // 深链：/app#stats 这种直接落在对应章节
  const want = (route.hash || '').replace('#', '')
  const wantIdx = sections.findIndex((s) => s.id === want)
  if (wantIdx >= 0) {
    // 目标节**及其之前**的全部先挂上：只挂目标节的话，前面的骨架会在此之后
    // 被真实内容撑高，把已经滚到位的位置推走
    sections.slice(0, wantIdx + 1).forEach((s) => visited.add(s.id))
    await nextTick()
    await locateWhenStable(want, 'auto')
  }

  // 其余章节分批挂载（每帧两节）
  await nextTick()
  const rest = sections.filter((s) => !visited.has(s.id))
  const step = () => {
    const batch = rest.splice(0, 2)
    batch.forEach((s) => visited.add(s.id))
    if (rest.length) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)

  // 兜底：分批挂载收尾后如果又挪了几像素，再校一次
  if (wantIdx >= 0) setTimeout(() => locate(want, 'auto'), 1400)
})

onBeforeUnmount(() => {
  if (offNav) offNav()
  if (clockTimer) clearInterval(clockTimer)
  if (hudTimer) clearInterval(hudTimer)
  window.removeEventListener('scroll', onScroll)
})
</script>

<style scoped>
/* 外壳骨架在 src/styles/shell.css（全局，因为要压 Element Plus）。
   这里只放「只有 Layout 自己用」的布景浮层样式。 */

/* ---- 布景浮层：宣纸卡 ---- */
.bg-pop-inner { padding: 2px 2px 0; }
.bg-pop-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}
.bg-pop-title {
  font-family: var(--shell-serif);
  font-size: 13px;
  letter-spacing: 0.16em;
  color: var(--shell-ink);
}
.bg-pop-sub { font-size: 10.5px; color: var(--shell-dim); letter-spacing: 0.04em; }

.bg-thumb-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.bg-thumb {
  position: relative;
  aspect-ratio: 4 / 3;
  border-radius: 4px;
  overflow: hidden;
  cursor: pointer;
  border: 1px solid var(--shell-hair);
  transition: border-color 0.2s ease, transform 0.2s ease;
}
.bg-thumb:hover { border-color: rgba(184, 134, 11, 0.6); transform: translateY(-1px); }
.bg-thumb.active { border-color: var(--shell-gold); box-shadow: 0 0 0 1px rgba(184, 134, 11, 0.4); }
.bg-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
.bg-thumb-mask {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.02), rgba(0, 0, 0, 0.5));
}
.bg-thumb-name {
  position: absolute;
  left: 7px;
  bottom: 5px;
  font-size: 10.5px;
  letter-spacing: 0.06em;
  color: rgba(255, 255, 255, 0.92);
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.6);
}
.bg-thumb-check {
  position: absolute;
  top: 5px;
  right: 5px;
  display: grid;
  place-items: center;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--shell-gold);
  color: #fffdf6;
  font-size: 10px;
}
.bg-pop-foot {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--shell-hair);
  font-size: 11.5px;
  color: var(--shell-ink-2);
  cursor: pointer;
}
.bg-pop-foot:hover { color: var(--shell-gold); }
.bg-pop-arrow { margin-left: auto; color: var(--shell-dim); }
</style>
