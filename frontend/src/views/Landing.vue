<script setup>
/**
 * Landing · 纵向长滚动首页
 * ---------------------------------------------------------------
 * 版式参考：深色作品集长滚动（编号章节 / 巨型标题 / 毛玻璃卡片 / 3D 展示）。
 * 与本系统其它页面的关系：**独立视觉层**，不改全局 :root 令牌，
 * 所有色值收在 .landing 作用域内 —— 内页仍是「沉稳描金」纸底，互不干扰。
 *
 * 体积控制：three.js 只在滚到 #model 时才动态挂载 Phone3D，
 * 首屏不会因为它多下 400KB。
 *
 * 首屏是一块「整屏夜空」：动图作背景，上面压一行撑到满宽的巨型标题。
 * 动图 10MB / 149 帧，**绝不能进首包** —— 先给一帧 38KB 的静帧当底，
 * 动图在 load 事件之后才替换上去（见 armSky）。
 */
import { ref, computed, onMounted, onBeforeUnmount, defineAsyncComponent } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Moon, Sunny } from '@element-plus/icons-vue'
import { toggleDark, themeId, isDark, themeName } from '../utils/theme'
import skyPoster from '../assets/lp-sky-poster.jpg'
import skyAnim from '../assets/lp-sky.webp'
import skyAnimMobile from '../assets/lp-sky-m.webp'

const router = useRouter()

/* 风格切换：介绍页也能切 —— 用户在首页就该看到两种风格长什么样，
   不必先进系统再找入口。与内页顶栏那枚按钮共用 utils/theme.js。 */
const dark = computed(() => isDark(themeId.value))
function onToggleTheme () {
  const next = toggleDark()
  ElMessage.success(next === 'ink' ? '已切到「墨夜描金」' : `已切回「${themeName(next)}」`)
}
const Phone3D = defineAsyncComponent(() => import('../components/Phone3D.vue'))

const scrolled = ref(false)
const show3d = ref(false)
const webglOff = ref(false)
const progress = ref(0)

/* 夜空：先把静帧铺上，动图到位再叠一层盖住它 */
const skyReady = ref(false)
const skyPosterUrl = skyPoster
/* 首屏视差用 CSS 变量直接写在元素上，不走响应式 ——
   滚动里每帧都要改一次，过一遍 ref 会白白触发重渲染 */
const heroEl = ref(null)
const pX = ref(0)
const pY = ref(0)
let ticking = false
let reduceMotion = false

function enter () {
  const token = localStorage.getItem('token')
  router.push(token ? '/analyze' : '/login')
}
function go (e, id) {
  e.preventDefault()
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
function toTop () {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

/* ⚠️ 编号必须与各节 eyebrow 里的 <i> 一一对应（01..07），不能跳号。
   原来只挂了 5 节，导航显示成「01 02 04 05 07」—— 中间空两个号，
   看着像漏了两项。03 数据、06 构成 补齐后编号才连得上。 */
const links = [
  { id: 'opening', t: '概览', en: '01' },
  { id: 'model', t: '三维', en: '02' },
  { id: 'stats', t: '数据', en: '03' },
  { id: 'engine', t: '引擎', en: '04' },
  { id: 'works', t: '功能', en: '05' },
  { id: 'stack', t: '构成', en: '06' },
  { id: 'start', t: '开始', en: '07' }
]

/* 功能矩阵：名字与路由严格对齐 Layout.vue 的 titleMap，不另起一套叫法 */
const modules = [
  { id: 'analyze', cn: '析言台', en: 'ANALYZE', no: '卷一', d: '贴一段文字，即时给出褒贬判定与逐词依据。', tag: '单条分析' },
  { id: 'batch', cn: '聚议堂', en: 'BATCH', no: '卷六', d: '整批评论一次研判，落库留档、进度可查。', tag: '批量研判' },
  { id: 'chat', cn: '解语轩', en: 'CHAT', no: '卷三', d: '把分析结果交给对话助手，继续追问与疏导。', tag: '智能问答' },
  { id: 'quiz', cn: '观心阁', en: 'QUIZ', no: '卷二', d: '一组情境自测，看看你这段时间是晴是雨。', tag: '情感自测' },
  { id: 'history', cn: '存照楼', en: 'HISTORY', no: '卷四', d: '历次记录归档检索，按品类、来源、复核筛选。', tag: '记录归档' },
  { id: 'stats', cn: '察势堂', en: 'STATS', no: '卷五', d: '分布、趋势、口碑拆解，一屏看清走向。', tag: '统计分析' },
  { id: 'dict', cn: '修典司', en: 'DICT', no: '卷七', d: '情感词增删改查，自带一遍全量自检。', tag: '词典管理' },
  { id: 'profile', cn: '自在居', en: 'PROFILE', no: '卷八', d: '头像、背景布景、主题偏好，都是你自己的。', tag: '个人空间' }
]

/* 判定链路 */
const steps = [
  { k: '01', t: '分词与匹配', d: 'jieba 切分后与情感词表做最长匹配，命中词连同极性、权重一起取出。', m: 'jieba · 239 词' },
  { k: '02', t: '修饰解析', d: '程度副词放大或衰减，否定词反转极性；作用域跨标点收回，避免误伤下一句。', m: '19 程度 · 10 否定' },
  { k: '03', t: '结构让步', d: '转折与让步句式按后半句定调 ——「不过质量很好」不该判成差评。', m: '转折 / 让步' },
  { k: '04', t: '聚合判定', d: '加权求和后按阈值定性：> 0.5 正向，< -0.5 负向，其余中性，并给出置信度。', m: '± 0.5 阈值' }
]

const stats = [
  { v: 88.1, s: '%', l: '金标准准确率', e: '42 条语料命中 37 条' },
  { v: 239, s: '', l: '内置情感词', e: '正负双向 · 带权重' },
  { v: 8, s: '', l: '功能模块', e: '分析到归档全链路' },
  { v: 3, s: ' 类', l: '统计维度', e: '品类 / 趋势 / 来源' }
]

const stack = [
  ['后端', ['Spring Boot 2.7', 'MyBatis-Plus', 'MySQL 8.4', 'Flyway', 'JWT', 'jieba']],
  ['前端', ['Vue 3', 'Vite 5', 'Element Plus', 'ECharts', 'Three.js']],
  ['工程', ['Maven', 'GitHub Actions', 'springdoc', 'JUnit 5']]
]

let io = null
let so = null
/* 静帧底图本身的加载句柄，用来做到「静帧先到、动图后到」的接力 */
let posterLoader = null
const prevTitle = typeof document !== 'undefined' ? document.title : ''

/**
 * 夜空动图接力。三步，彼此不互等：
 *   ① requestIdleCallback（无则 setTimeout）→ 浏览器空闲时才开始下动图；
 *   ② 动图自己 onload 了还不能露 —— 要塞进另一个 Image 预热，等它真正解码完
 *      （Safari 对未解码的动图会先给一张空帧，直接切会闪一下黑）；
 *   ③ 静帧也到了才切，保证中间任何一格都不会露出没有底的空场。
 * 不用淡入淡出：两层都是同一帧画面，透明过渡反而会透出下面的底。
 *
 * ⚠️ 动图从 gif 换成了**动图 WebP**（桌面 480px/905KB，手机 300px/410KB）。
 *    原来那个 10MB 的 gif 在手机上等于半条视频，用户手机上只看到静帧并不是
 *    我们藏了 —— 是它太大，压根没下完。WebP 体积小 10 倍、画质还更好，
 *    145 帧抽成 75 帧（帧间隔 30→60ms）肉眼分不出，因为这段画面本来就慢。
 */
function armSky () {
  if (reduceMotion) return
  // 省流量模式 / 2G 边缘网络：宁可留静帧，别把首屏拖成十秒白屏
  const conn = navigator.connection
  if (conn && (conn.saveData || /^(slow-)?2g$/.test(conn.effectiveType || ''))) return

  const src = isNarrow() ? skyAnimMobile : skyAnim
  const g = new Image()
  g.onload = () => {
    const warm = new Image()
    warm.onload = () => {
      // 动图不绑 :src —— 绑了 Vue 就会把这个 URL 写进 render 函数，
      // 于是它在挂载那一刻就被下载，「空闲再下」等于没写。
      // 换成原地改 DOM，只有走到这里才真正开始用这张图。
      const commit = () => {
        const img = heroEl.value?.querySelector('.sky-poster')
        if (img && img.getAttribute('src') !== src) img.src = src
        skyReady.value = true
      }
      // 静帧若还没解完，等它 —— 否则切换瞬间下面还是空的
      if (posterLoader && posterLoader.settled) commit()
      else if (posterLoader) posterLoader.onSettle = commit
      else commit()
    }
    warm.src = g.src
  }
  g.src = src
}
/** 与 mobile.css 的断点一致：640 以下算手机 */
function isNarrow () {
  return typeof window !== 'undefined' && window.matchMedia('(max-width: 640px)').matches
}

onMounted(() => {
  // 首页单独一个标题，回到内页时还原
  document.title = '析言 · 中文文本情感分析'

  reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // 静帧：解码完成就记住，它可能比脚本还早到
  const poster = heroEl.value?.querySelector('.sky-poster')
  posterLoader = { settled: false, onSettle: null }
  const settle = () => {
    if (!posterLoader) return
    posterLoader.settled = true
    posterLoader.onSettle?.()
  }
  if (poster?.complete) { poster.decode?.().then(settle, settle) ?? settle() }
  else if (poster) { poster.addEventListener('load', () => { poster.decode?.().then(settle, settle) ?? settle() }, { once: true }) }
  else settle()

  if (reduceMotion) skyReady.value = true   // 不动画，也就不需要下 10MB
  else if (window.requestIdleCallback) window.requestIdleCallback(armSky, { timeout: 1800 })
  else window.setTimeout(armSky, 600)
  // 进场
  io = new IntersectionObserver((es) => {
    es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('on'); io.unobserve(e.target) } })
  }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' })
  document.querySelectorAll('.landing .rv').forEach(el => io.observe(el))

  // 3D 懒挂载
  const mEl = document.getElementById('model')
  if (mEl) {
    so = new IntersectionObserver((es) => {
      if (es.some(e => e.isIntersecting)) { show3d.value = true; so.disconnect() }
    }, { rootMargin: '300px' })
    so.observe(mEl)
  }

  // 数字滚动
  const nums = document.querySelectorAll('.landing [data-count]')
  const nio = new IntersectionObserver((es) => {
    es.forEach(e => {
      if (!e.isIntersecting) return
      const el = e.target
      const to = parseFloat(el.dataset.count)
      const dec = el.dataset.dec ? Number(el.dataset.dec) : 0
      const t0 = performance.now()
      const dur = 1200
      const step = (t) => {
        const p = Math.min(1, (t - t0) / dur)
        const v = to * (1 - Math.pow(1 - p, 3))
        el.textContent = dec ? v.toFixed(dec) : Math.round(v)
        if (p < 1) requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
      nio.unobserve(el)
    })
  }, { threshold: 0.5 })
  nums.forEach(el => nio.observe(el))
  onBeforeUnmount(() => nio.disconnect())

  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('pointermove', onPointer, { passive: true })
  onScroll()
})

function onScroll () {
  scrolled.value = window.scrollY > 40
  const h = document.documentElement.scrollHeight - window.innerHeight
  progress.value = h > 0 ? Math.min(1, window.scrollY / h) : 0
}

/* 首屏视差：鼠标偏移归一化到 -1..1，交给 CSS 变量去放大。
   字体本身不动（一动就糊），动的是画面与金粉。 */
function onPointer (e) {
  if (reduceMotion || ticking) return
  ticking = true
  requestAnimationFrame(() => {
    const w = window.innerWidth || 1
    const h = window.innerHeight || 1
    pX.value = ((e.clientX / w) - 0.5) * 2
    pY.value = ((e.clientY / h) - 0.5) * 2
    ticking = false
  })
}

onBeforeUnmount(() => {
  document.title = prevTitle || '在线文本情感分析系统'
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('pointermove', onPointer)
  try { io?.disconnect() } catch {}
  try { so?.disconnect() } catch {}
})
</script>

<template>
  <div class="landing">
    <!-- 背景层：星野 + 星云 + 网格 + 缓动光斑
         星野是后加的：首屏是一整屏夜空，往下几节如果只剩网格和光斑，
         翻页时像从「外面」走进「室内」—— 两套画面硬接在一起。
         叠一层贯穿全页的星点之后，整页读起来是同一片天的不同高度。 -->
    <div class="lp-bg" aria-hidden="true">
      <div class="lp-nebula neb-a"></div>
      <div class="lp-nebula neb-b"></div>
      <div class="lp-stars far"></div>
      <div class="lp-stars near"></div>
      <div class="lp-grid"></div>
      <div class="lp-orb orb-a"></div>
      <div class="lp-orb orb-b"></div>
      <div class="lp-orb orb-c"></div>
      <div class="lp-noise"></div>
    </div>

    <div class="lp-progress" :style="{ transform: `scaleX(${progress})` }" aria-hidden="true"></div>

    <!-- 导航 -->
    <header class="lp-nav" :class="{ solid: scrolled }">
      <a class="lp-logo" href="#" @click.prevent="toTop">
        <span class="lg-mark">析</span>
        <span class="lg-txt">析言<em>SENTIMENT ENGINE</em></span>
      </a>
      <nav class="lp-links">
        <a v-for="l in links" :key="l.id" :href="'#' + l.id" @click="go($event, l.id)">
          <i>{{ l.en }}</i>{{ l.t }}
        </a>
      </nav>
      <button class="lp-theme"
              :title="dark ? '切回浅色' : '切到墨夜 · 深色'"
              :aria-label="dark ? '切换到浅色风格' : '切换到深色风格'"
              :aria-pressed="dark"
              @click.stop="onToggleTheme">
        <el-icon><Sunny v-if="dark" /><Moon v-else /></el-icon>
      </button>

      <button class="lp-enter" @click="enter">
        进入系统 <span>→</span>
      </button>
    </header>

    <main class="lp-main">
      <!-- 01 序 · 整屏夜空 -->
      <section id="opening" class="sec sec-hero" ref="heroEl">
        <!-- 三层：静帧底 → 动图（到位后盖上去）→ 纱与金粉。
             动图本身 540×304，铺到 1920 宽会被拉得很糙，所以只负责「色与光」，
             细节交给上面的纱压暗、再叠一层自绘的流星与星点补质感。 -->
        <div class="sky" aria-hidden="true">
          <div class="sky-layer"
               :class="{ live: skyReady }"
               :style="{ backgroundImage: `url(${skyPosterUrl})`, '--px': pX, '--py': pY }">
            <img class="sky-poster" :class="{ anim: skyReady }" :src="skyPosterUrl"
                 alt="" aria-hidden="true" decoding="async">
          </div>
          <div class="sky-stars"></div>
          <div class="sky-veil"></div>
          <div class="sky-grain"></div>
        </div>

        <div class="wrap hero-wrap">
          <div class="hero-top rv">
            <span class="eyebrow"><i>01</i> 序 · OPENING</span>
            <span class="hero-meta">ACADEMIC PROJECT / 2026</span>
          </div>

          <!-- 巨型标题：字号按「最长一行正好排满版心」反推，窗口多宽字就多大。
               收尾不留句号 —— 大字号下的全角句号会把整行往左顶、右侧留出一个
               突兀的空档，视觉上像被截断。标题断句靠换行就够。 -->
          <h1 class="hero-title">
            <span class="line rv"><span class="lt">每一句话，</span></span>
            <span class="line rv d1"><span class="lt">都值得<em>被读懂</em></span></span>
          </h1>

          <div class="hero-foot">
            <p class="hero-lead rv d2">
              面向中文商品评论与个人心迹的情感分析系统。以情感词典为骨、
              程度与否定修饰为筋，逐层还原一句话真正的褒贬与轻重。
            </p>
            <div class="hero-aside rv d3">
              <span class="rule"></span>
              <small>情感词典 / 规则引擎 / 可视化 / 智能问答</small>
            </div>
          </div>

          <a class="hero-scroll rv d4" href="#model" @click="go($event, 'model')">
            <span class="sc-line"><i></i></span>
            向下探索
          </a>
        </div>
      </section>

      <!-- 02 三维 -->
      <section id="model" class="sec sec-model">
        <div class="wrap">
          <div class="sec-head rv">
            <span class="eyebrow"><i>02</i> 三维 · INTERACTIVE 3D</span>
            <h2>把一台分析的终端，<br>握在手里。</h2>
          </div>

          <div class="model-grid">
            <div class="model-stage rv">
              <div class="stage-frame">
                <div class="stage-tag"><b></b> LIVE · WEBGL</div>
                <!-- 工业图纸感的刻度与尺寸标注：填掉竖屏模型两侧的空白 -->
                <div class="stage-ticks left" aria-hidden="true"></div>
                <div class="stage-ticks right" aria-hidden="true"></div>
                <div class="stage-dim" aria-hidden="true">159.4 × 76.2 × 7.9 mm</div>                <component :is="Phone3D" v-if="show3d" @fallback="webglOff = true" />
                <div v-else class="stage-idle">
                  <span class="boot-ring"></span>
                  <span>滚入视口后加载三维模型</span>
                </div>
                <div class="stage-hint">
                  <span class="dot"></span>{{ webglOff ? '静态预览 · 当前环境不支持 WebGL' : '拖动旋转 · 松手回弹' }}
                </div>
              </div>
            </div>

            <div class="model-copy">
              <p class="rv d1">
                上面这台设备的屏幕不是截图 —— 它是 Canvas 现画的界面，
                贴在一台由几何体实时渲染的机身上。金属中框、玻璃反光、
                屏幕的每一级亮度，都跟着灯光走。
              </p>
              <p class="rv d2">
                换成真实场景，它意味着：系统的判定结果不需要预先做图，
                数据变了，画面跟着变。
              </p>

              <ul class="spec rv d3">
                <li><span>设备</span><b>手持终端 / 6.7″</b></li>
                <li><span>渲染</span><b>Three.js · PBR 物理材质</b></li>
                <li><span>屏幕</span><b>Canvas 2D 实时绘制</b></li>
                <li><span>交互</span><b>指针拖拽 + 阻尼回弹</b></li>
              </ul>

              <div class="model-note glass rv d4">
                <span class="note-k">为什么是一台手机</span>
                <p>系统的主战场在移动端 —— 商品评论、随手记下的心情，都发生在手机上。把它做成可旋转的实体，比一张 UI 截图更能说明「这东西是拿来用的」。</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 03 数字 -->
      <section id="stats" class="sec sec-stats">
        <div class="wrap">
          <!-- 这一节原来一个编号都没有：整页从 02 直接跳到 04，滚动时像漏了一章。
               补一行眉标把它接上，和其余各节的「NN 标题 · EN」同一副写法。 -->
          <span class="eyebrow rv stats-eyebrow"><i>03</i> 数据 · NUMBERS</span>
          <div class="stats-row">
            <div v-for="(s, i) in stats" :key="s.l" class="stat rv" :style="{ transitionDelay: i * 90 + 'ms' }">
              <div class="stat-v">
                <!-- 初值就写真实数字：IO 没触发（或脚本被禁）时也不会停在 0 -->
                <span :data-count="s.v" :data-dec="s.v % 1 ? 1 : 0">{{ s.v }}</span>{{ s.s }}
              </div>
              <div class="stat-l">{{ s.l }}</div>
              <div class="stat-e">{{ s.e }}</div>
            </div>
          </div>
          <p class="stats-fine rv">
            准确率来自 42 条人工标注语料的逐条核对（正向 14/14、负向 14/14、中性 9/14）。
            语料规模有限，不主张外推到任意文本 —— 边界比数字更值得说清楚。
          </p>
        </div>
      </section>

      <!-- 04 引擎 -->
      <section id="engine" class="sec sec-engine">
        <div class="wrap">
          <div class="sec-head rv">
            <span class="eyebrow"><i>04</i> 引擎 · HOW IT JUDGES</span>
            <h2>一句话的褒贬，<br>是分四步拆出来的。</h2>
            <p class="sec-lead">不是让模型「猜」，而是让每一步都可追问、可回查、可人工推翻。</p>
          </div>

          <div class="steps">
            <article v-for="(s, i) in steps" :key="s.k" class="step glass rv" :style="{ transitionDelay: i * 80 + 'ms' }">
              <div class="step-k">{{ s.k }}</div>
              <h3>{{ s.t }}</h3>
              <p>{{ s.d }}</p>
              <div class="step-m">{{ s.m }}</div>
            </article>
          </div>

          <div class="engine-demo glass rv">
            <div class="demo-in">
              <span class="demo-k">输入</span>
              <p>手机做工很<mark class="m-pos">扎实</mark>，系统<mark class="m-pos">流畅</mark>，拍照也比想象中好，唯一的<mark class="m-neg">遗憾</mark>是续航<mark class="m-neg">一般</mark>。</p>
            </div>
            <div class="demo-arrow" aria-hidden="true">
              <i></i><i></i><i></i>
            </div>
            <div class="demo-out">
              <span class="demo-k">判定</span>
              <div class="demo-res">
                <b>正向</b>
                <span class="demo-score">score 0.86</span>
              </div>
              <p class="demo-why">褒义词 3 处、贬义词 2 处，正向权重更高。「唯一」只是限定语，句中并没有「虽然 / 但是」式的让步结构，因此不翻转主导倾向。</p>
            </div>
          </div>
        </div>
      </section>

      <!-- 05 功能 -->
      <section id="works" class="sec sec-works">
        <div class="wrap">
          <div class="sec-head rv">
            <span class="eyebrow"><i>05</i> 功能 · EIGHT MODULES</span>
            <h2>从一条评论，<br>到一个能看的口碑档案。</h2>
          </div>

          <div class="works-grid">
            <article v-for="(m, i) in modules" :key="m.id" class="work glass rv" :style="{ transitionDelay: (i % 4) * 70 + 'ms' }">
              <div class="work-top">
                <span class="work-no">{{ m.no }}</span>
                <span class="work-en">{{ m.en }}</span>
              </div>
              <h3>{{ m.cn }}</h3>
              <p>{{ m.d }}</p>
              <span class="work-tag">{{ m.tag }}</span>
            </article>
          </div>
        </div>
      </section>

      <!-- 06 技术栈 -->
      <section id="stack" class="sec sec-stack">
        <div class="wrap">
          <div class="sec-head rv">
            <span class="eyebrow"><i>06</i> 构成 · STACK</span>
            <h2>下面这堆东西，<br>撑住了上面那套流程。</h2>
          </div>
          <div class="stack-grid">
            <div v-for="(g, i) in stack" :key="g[0]" class="stack-col rv" :style="{ transitionDelay: i * 100 + 'ms' }">
              <span class="stack-k">{{ g[0] }}</span>
              <ul>
                <li v-for="it in g[1]" :key="it">{{ it }}</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <!-- 07 开始 -->
      <section id="start" class="sec sec-start">
        <div class="wrap">
          <div class="start-card glass rv">
            <span class="eyebrow"><i>07</i> 开始 · GET STARTED</span>
            <h2>现在就贴一段文字，<br>看看它读出了什么。</h2>
            <p>不需要配置，不需要等待。注册后即可分析、归档、看趋势。</p>
            <div class="start-btns">
              <button class="btn-solid" @click="enter">进入系统 <span>→</span></button>
              <a class="btn-ghost" href="#opening" @click="go($event, 'opening')">回到顶部</a>
            </div>
            <div class="start-meta">
              <span>离线可用</span><span class="sep"></span>
              <span>数据存本地 MySQL</span><span class="sep"></span>
              <span>无第三方分析服务</span>
            </div>
          </div>
        </div>
      </section>
    </main>

    <footer class="lp-foot">
      <div class="wrap foot-in">
        <div class="foot-l">
          <span class="foot-mark">析言</span>
          <small>中文文本情感分析系统 · 学术项目</small>
        </div>
        <div class="foot-r">
          <span>广东科技学院 · 软件工程</span>
          <span>2026</span>
        </div>
      </div>
    </footer>
  </div>
</template>

<style scoped>
/* ============================================================
   长滚动首页视觉层 · 宣纸描金（与内页同一套古风语言）
   ------------------------------------------------------------
   版式沿用作品集式的「编号章节 / 巨型标题 / 毛玻璃卡片 / 3D 展示」，
   配色回到系统原本的宣纸米黄 + 描金 + 朱砂，
   这样从首页点进内页不会从深色突变到纸底。
   变量全部收在 .landing 作用域，不改全局 :root。
   ============================================================ */
.landing {
  --lp-bg: #f9f2e2;
  --lp-bg-2: #f2e7cd;
  --lp-ink: #43301a;
  --lp-ink-2: #6b5230;
  --lp-dim: rgba(125, 101, 64, 0.72);
  --lp-dim-2: rgba(125, 101, 64, 0.46);
  --lp-gold: #a8791a;
  --lp-gold-2: #96690a;
  --lp-jade: #3f9e78;
  --lp-red: #b8232f;
  --lp-hair: rgba(184, 134, 11, 0.24);
  --lp-glass: rgba(255, 253, 246, 0.7);
  --lp-glass-2: rgba(255, 253, 246, 0.86);
  --lp-blur: blur(16px) saturate(1.05);

  /* 星野 / 星云在浅色模式下的一套（墨夜那套见下方 [data-theme='ink']）。
     浅色下不画白星 —— 白点压在米白纸上是看不见的脏点，
     换成极淡的暖金屑，像宣纸上洒了金粉，和描金细线是同一套语言。 */
  --lp-star: rgba(150, 108, 34, 0.95);
  --lp-star-op: 0.3;
  --lp-neb-a: rgba(201, 153, 47, 0.2);
  --lp-neb-b: rgba(63, 158, 120, 0.12);

  /* 首屏底部要「化进」的那个颜色。深色模式下换成墨底，否则会留一道米白接缝。 */
  --lp-hero-end-1: rgba(249, 242, 226, 0.86);
  --lp-hero-end-2: #f9f2e2;

  --lp-sans: 'PingFang SC', 'Microsoft YaHei', 'Helvetica Neue', Arial, sans-serif;
  --lp-serif: 'Songti SC', 'STSong', 'STZhongsong', 'Noto Serif SC', 'Source Han Serif SC', 'SimSun', serif;
  --lp-mono: 'Times New Roman', Georgia, 'Songti SC', serif;

  position: relative;
  min-height: 100vh;
  background:
    radial-gradient(ellipse at 50% 14%, #fdf6e6 0%, #f7eeda 36%, #f5ecdb 66%, #ead9b8 100%);
  color: var(--lp-ink);
  font-family: var(--lp-sans);
  overflow-x: clip;
}

/* ---------- 背景 ---------- */
.lp-bg { position: fixed; inset: 0; z-index: 0; pointer-events: none; overflow: hidden; }

/* 星野：贯穿全页的两层星点，为了让首屏的夜空和下面的纸底/墨底连成一片。
   far 密而小、慢闪；near 疏而大、慢飘 —— 两层不同步，眼睛才不会读出「一张图在闪」。
   浅色下这两个变量会切成暖金粉，压在米白纸上像纸上撒了金屑，不抢字。 */
.lp-stars {
  position: absolute; inset: -12%;
  background-repeat: repeat;
  opacity: var(--lp-star-op);
  animation: star-twinkle 8s ease-in-out infinite alternate;
  will-change: opacity;
}
.lp-stars.far {
  background-image:
    radial-gradient(1.2px 1.2px at 6% 14%, var(--lp-star) 50%, transparent 51%),
    radial-gradient(1px 1px at 23% 41%, var(--lp-star) 50%, transparent 51%),
    radial-gradient(1.5px 1.5px at 37% 8%, var(--lp-star) 50%, transparent 51%),
    radial-gradient(1px 1px at 52% 62%, var(--lp-star) 50%, transparent 51%),
    radial-gradient(1.3px 1.3px at 68% 27%, var(--lp-star) 50%, transparent 51%),
    radial-gradient(1px 1px at 81% 71%, var(--lp-star) 50%, transparent 51%),
    radial-gradient(1.4px 1.4px at 93% 33%, var(--lp-star) 50%, transparent 51%),
    radial-gradient(1px 1px at 44% 88%, var(--lp-star) 50%, transparent 51%);
  background-size: 430px 330px;
}
.lp-stars.near {
  background-image:
    radial-gradient(2px 2px at 17% 33%, var(--lp-star) 50%, transparent 51%),
    radial-gradient(1.6px 1.6px at 61% 17%, var(--lp-star) 50%, transparent 51%),
    radial-gradient(2.2px 2.2px at 87% 58%, var(--lp-star) 50%, transparent 51%),
    radial-gradient(1.8px 1.8px at 33% 76%, var(--lp-star) 50%, transparent 51%),
    radial-gradient(1.5px 1.5px at 72% 91%, var(--lp-star) 50%, transparent 51%);
  background-size: 820px 610px;
  animation: star-float 26s ease-in-out infinite alternate;
}
@keyframes star-twinkle { 0% { opacity: calc(var(--lp-star-op) * 0.55); } 100% { opacity: var(--lp-star-op); } }
@keyframes star-float {
  0% { transform: translate3d(0, 0, 0); }
  100% { transform: translate3d(-26px, -38px, 0); }
}

/* 星云：两团极淡的冷色雾，模拟首屏动图里那片彩虹与云的余光。
   它们负责「颜色」，星点负责「颗粒」—— 只有星点会像撒了盐，只有星云会像糊了墙。 */
.lp-nebula { position: absolute; border-radius: 50%; filter: blur(84px); }
.neb-a {
  width: 76vw; height: 50vw; left: -18vw; top: 4vh;
  background: radial-gradient(circle, var(--lp-neb-a), transparent 68%);
  animation: drift-a 42s ease-in-out infinite alternate;
}
.neb-b {
  width: 64vw; height: 42vw; right: -16vw; bottom: 6vh;
  background: radial-gradient(circle, var(--lp-neb-b), transparent 70%);
  animation: drift-b 48s ease-in-out infinite alternate;
}

.lp-grid {
  position: absolute; inset: -20%;
  background-image:
    linear-gradient(to right, rgba(184, 134, 11, 0.07) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(184, 134, 11, 0.07) 1px, transparent 1px);
  background-size: 88px 88px;
  mask-image: radial-gradient(ellipse 70% 60% at 50% 40%, #000 25%, transparent 78%);
  -webkit-mask-image: radial-gradient(ellipse 70% 60% at 50% 40%, #000 25%, transparent 78%);
}
.lp-orb { position: absolute; border-radius: 50%; filter: blur(90px); opacity: 0.5; }
.orb-a {
  width: 46vw; height: 46vw; left: -12vw; top: -8vw;
  background: radial-gradient(circle, rgba(201, 153, 47, 0.34), transparent 68%);
  animation: drift-a 26s ease-in-out infinite alternate;
}
.orb-b {
  width: 40vw; height: 40vw; right: -10vw; top: 24vh;
  background: radial-gradient(circle, rgba(63, 158, 120, 0.16), transparent 70%);
  animation: drift-b 32s ease-in-out infinite alternate;
}
.orb-c {
  width: 52vw; height: 52vw; left: 26vw; bottom: -16vw;
  background: radial-gradient(circle, rgba(138, 43, 30, 0.12), transparent 70%);
  animation: drift-a 38s ease-in-out infinite alternate-reverse;
}
@keyframes drift-a { to { transform: translate3d(6vw, 4vh, 0) scale(1.12); } }
@keyframes drift-b { to { transform: translate3d(-7vw, -6vh, 0) scale(1.16); } }
.lp-noise {
  position: absolute; inset: 0; opacity: 0.035; mix-blend-mode: overlay;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)'/%3E%3C/svg%3E");
}

/* ---------- 进度条 ---------- */
.lp-progress {
  position: fixed; top: 0; left: 0; width: 100%; height: 2px; z-index: 60;
  transform-origin: 0 50%;
  background: linear-gradient(90deg, var(--lp-gold-2), var(--lp-gold), var(--lp-jade));
}

/* ---------- 导航 ----------
   浮起来的一枚毛玻璃胶囊，不再是一条贴边的实心横条。
   ⚠️ 底色透明度必须低于 0.65、blur 必须 ≥20px，两个条件缺一个就「糊不开」：
   只降透明度 → 背后的网格线穿过字；只加模糊 → 看着还是一块奶白板。 */
.lp-nav {
  position: fixed; top: 14px; left: 20px; right: 20px;
  /* 与下方 .wrap 的 1440 对齐：导航比正文宽出一截，会显得两套栅格 */
  max-width: 1440px; margin: 0 auto;
  z-index: 50;
  display: flex; align-items: center; gap: 26px;
  padding: 10px 14px 10px 18px;
  border-radius: 999px;
  /* ⚠️ 首屏现在是夜空。白玻璃浮在深蓝上会当场变成一块灰雾
     （白 × 深底的合成结果必然是灰的），所以导航改成「夜间版」：
     纸上取一点点白，再靠 blur 把底下的星空揉开 —— 是暗玻璃，不是白条。 */
  border: 1px solid rgba(226, 235, 250, 0.14);
  background: linear-gradient(120deg,
    rgba(255, 253, 246, 0.14) 0%,
    rgba(214, 226, 246, 0.07) 100%);
  backdrop-filter: blur(34px) brightness(0.82) saturate(0.9);
  -webkit-backdrop-filter: blur(34px) brightness(0.82) saturate(0.9);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.16),
    0 16px 44px -26px rgba(2, 8, 18, 0.85);
  transition: background 0.45s, backdrop-filter 0.45s, padding 0.35s,
    border-color 0.45s, box-shadow 0.45s;
}
.lp-nav.solid {
  padding: 8px 12px 8px 16px;
  /* 滚出夜空之后底下是米白纸底，夜里那套就太脏了 ——
     回到原来那块「奶白玻璃」，但仍是玻璃不是白条。 */
  background: linear-gradient(120deg,
    rgba(255, 253, 246, 0.72) 0%,
    rgba(255, 250, 238, 0.56) 100%);
  backdrop-filter: blur(38px) brightness(1.07) saturate(0.8);
  -webkit-backdrop-filter: blur(38px) brightness(1.07) saturate(0.8);
  border-color: rgba(184, 134, 11, 0.32);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.92),
    0 14px 38px -22px rgba(120, 92, 40, 0.5);
}
/* 导航里的小字要跟着「夜里 / 纸上」两态切换，否则总有一半是隐形的 */
.lp-nav:not(.solid) .lg-txt { color: #f2eee2; }
.lp-nav:not(.solid) .lg-txt em { color: rgba(206, 218, 238, 0.6); }
.lp-nav:not(.solid) .lp-links a { color: rgba(226, 233, 246, 0.82); }
.lp-nav:not(.solid) .lp-links a i { color: rgba(206, 218, 238, 0.46); }
.lp-nav:not(.solid) .lp-links a:hover { color: #f2dc9b; background: rgba(255, 253, 246, 0.1); }
.lp-nav:not(.solid) .lp-theme { color: rgba(226, 233, 246, 0.86); border-color: rgba(226, 235, 250, 0.22); background: rgba(255, 253, 246, 0.08); }
.lp-nav:not(.solid) .lp-theme:hover { color: #f2dc9b; border-color: rgba(226, 194, 116, 0.7); background: rgba(255, 253, 246, 0.14); }
.lp-logo { display: flex; align-items: center; gap: 11px; cursor: pointer; text-decoration: none; color: inherit; }
/* 与内页顶栏的「析」印同一副配色（朱漆底 + 描金环），首页进内页才不像换了套系统 */
.lg-mark {
  width: 34px; height: 34px; display: grid; place-items: center;
  border-radius: 4px; font-family: var(--lp-serif); font-size: 19px; font-weight: 700;
  color: #fff6e2; background: linear-gradient(150deg, #c0392b, #8a1a22);
  box-shadow:
    0 0 0 1px rgba(201, 153, 47, 0.55),
    0 6px 20px rgba(138, 26, 34, 0.3);
}
/* nowrap：品牌名与英文副标都不许换行 —— 一换行整个胶囊就撑高一倍 */
.lg-txt { display: flex; flex-direction: column; white-space: nowrap; font-family: var(--lp-serif); font-size: 16px; letter-spacing: 0.06em; line-height: 1.1; }
.lg-txt em { font-style: normal; font-family: var(--lp-mono); font-size: 8.5px; letter-spacing: 0.22em; color: var(--lp-dim); margin-top: 3px; }

.lp-links { display: flex; gap: 4px; margin-left: auto; }
.lp-links a {
  position: relative; display: flex; align-items: baseline; gap: 6px;
  padding: 8px 14px; border-radius: 999px;
  font-size: 12.5px; letter-spacing: 0.1em; color: var(--lp-ink-2);
  /* 中文字符之间可断行：不写 nowrap，窗口一窄「概览」会被拆成上下两行 */
  white-space: nowrap;
  text-decoration: none; transition: color 0.3s, background 0.3s;
}
.lp-links a i { font-style: normal; font-family: var(--lp-mono); font-size: 8.5px; color: var(--lp-dim-2); }
.lp-links a:hover { color: var(--lp-gold-2); background: rgba(184, 134, 11, 0.09); }

/* 风格切换：与胶囊导航同一套材质，做成圆钮插在「进入系统」左边。
   底色走 --lp-glass / --lp-hair —— 深色主题下这两个令牌本身会翻，
   不需要在 theme-ink.css 里再点名覆盖一次。 */
.lp-theme {
  display: inline-flex; align-items: center; justify-content: center;
  width: 34px; height: 34px; flex: none;
  padding: 0; border-radius: 999px; cursor: pointer;
  border: 1px solid var(--lp-hair);
  background: var(--lp-glass);
  color: var(--lp-ink-2);
  transition: color 0.3s, border-color 0.3s, background 0.3s, transform 0.3s;
}
.lp-theme:hover {
  color: var(--lp-gold-2);
  border-color: var(--lp-gold);
  background: var(--lp-glass-2);
  transform: translateY(-1px);
}
.lp-theme .el-icon { font-size: 15px; transition: transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1); }
.lp-theme:active .el-icon { transform: rotate(-35deg) scale(0.9); }

.lp-enter {
  display: inline-flex; align-items: center; gap: 8px;
  padding: 10px 20px; border-radius: 999px; cursor: pointer;
  font-family: var(--lp-sans); font-size: 12.5px; letter-spacing: 0.1em;
  white-space: nowrap;   /* 「进入系统 →」被拆成两行最难看 */
  color: #0b0c0c; background: linear-gradient(140deg, #f0d98a, #c9a227);
  border: none; transition: transform 0.3s, box-shadow 0.3s;
  box-shadow: 0 6px 24px rgba(201, 162, 39, 0.24);
}
.lp-enter span { transition: transform 0.3s; }
.lp-enter:hover { transform: translateY(-1px); box-shadow: 0 10px 30px rgba(201, 162, 39, 0.36); }
.lp-enter:hover span { transform: translateX(3px); }

/* ---------- 布局骨架 ---------- */
.lp-main { position: relative; z-index: 1; }
/* 版心 1240 → 1440：首屏是满宽标题，下面的章节还按老宽度收着，
   滚下去会有「忽然缩进」的落差。 */
.wrap { width: 100%; max-width: 1440px; margin: 0 auto; padding: 0 28px; }
.sec { position: relative; padding: 140px 0; scroll-margin-top: 80px; }

/* ---------- 通用元件 ---------- */
.eyebrow {
  display: inline-flex; align-items: center; gap: 12px;
  font-family: var(--lp-mono); font-size: 11px; letter-spacing: 0.24em;
  color: var(--lp-dim); text-transform: uppercase;
}
.eyebrow i { font-style: normal; color: var(--lp-gold); }

.glass {
  background: var(--lp-glass);
  backdrop-filter: var(--lp-blur);
  -webkit-backdrop-filter: var(--lp-blur);
  border: 1px solid var(--lp-hair);
  border-radius: 22px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.7), 0 20px 50px -26px rgba(120, 92, 40, 0.45);
}

.sec-head { max-width: 1120px; margin-bottom: 68px; }
.sec-head h2 {
  margin: 26px 0 0;
  font-family: var(--lp-serif);
  /* 上限 62 → 92：与首屏同一档气势，否则放大后的首屏会把后面各节衬得像附录 */
  font-size: clamp(38px, 5.6vw, 92px);
  font-weight: 700; line-height: 1.12; letter-spacing: 0.005em;
}
.sec-lead { margin: 26px 0 0; font-size: 17px; line-height: 1.9; color: var(--lp-ink-2); max-width: 680px; }

/* ---------- 01 HERO · 整屏夜空 ----------
   首屏换成深色夜空之后，整页的对比基线就得往上提一档：
   导航玻璃在夜里要更深、正文各节也要比原来大一号才不显得「上重下轻」。
   所以先在这里重新钉一组 --lp-* —— 内页继续吃 :root，两边互不牵连。 */
.landing {
  --lp-bg: #0b1420;
  --lp-bg-2: #101c2c;
  --lp-ink: #2a1c0c;
  --lp-ink-2: #5c4626;
  --lp-dim: rgba(107, 84, 48, 0.74);
  --lp-dim-2: rgba(107, 84, 48, 0.46);
  --lp-gold: #b8892a;
  --lp-gold-2: #8d680f;
  --lp-hair: rgba(184, 134, 11, 0.26);
  --lp-glass: rgba(255, 253, 246, 0.7);
  --lp-glass-2: rgba(255, 253, 246, 0.88);
}

.sec-hero {
  position: relative;
  /* ⚠️ 必须整体清零，不能只写 padding-top —— .sec 的 padding: 140px 0
     会留下 140px 底边距，首屏内容就被顶高了一截，底部露出一大片空云。 */
  padding: 0;
  min-height: 100svh;   /* svh：手机地址栏收放时不会顶出一截白 */
  display: flex;
  align-items: flex-end;
  /* 夜空之下压一道暖纸色：标题落到「云层」高度时，纸色开始接管 */
  background: linear-gradient(180deg, #0a1524 0%, #101d30 58%, var(--lp-hero-end-2) 100%);
  overflow: hidden;
  isolation: isolate;
}
.hero-wrap { position: relative; z-index: 3; padding-bottom: 56px; }

/* 夜空三层。动图只当「色与光」用：已压暗到几乎看不出是动画，
   扑面的是它的呼吸感（星点闪、云在漂），而不是一张糊掉的截图。 */
.sky { position: absolute; inset: 0; z-index: 0; pointer-events: none; }
.sky-layer {
  position: absolute; inset: -5% -3%;
  background-position: center 42%;
  background-size: cover;
  /* 与上面的 .sec-hero 渐变同一套调子：动图铺满整屏会被拉伸得发糊，
     真正撑住画面的是这层自绘渐变 + 下面那层星点 */
  transform: translate3d(calc(var(--px, 0) * -10px), calc(var(--py, 0) * -8px), 0) scale(1.04);
  transition: transform 0.9s cubic-bezier(0.22, 1, 0.36, 1);
}
.sky-layer.live {
  background-image: none !important;
  /* 实机动图会盖住上面那张静帧，这里用遮罩把动图压成「天空的底」：
     中间清楚、四周吃掉，接缝就看不出来了 */
  -webkit-mask-image: radial-gradient(ellipse 78% 86% at 50% 44%, #000 46%, transparent 92%);
  mask-image: radial-gradient(ellipse 78% 86% at 50% 44%, #000 46%, transparent 92%);
}
.sky-poster {
  position: absolute; inset: 0;
  width: 100%; height: 100%;
  object-fit: cover; object-position: center 42%;
  display: block;
}
/* 静帧在动图未到时当着色用；动图一到就把这层让出去（动图自己有裁切遮罩） */
.sky-layer:not(.live) .sky-poster { opacity: 0.55; filter: blur(1px) saturate(0.9); }

.sky-stars {
  position: absolute; inset: 0;
  opacity: 0.42;
  background-image:
    radial-gradient(1.4px 1.4px at 12% 18%, #fff 50%, transparent 51%),
    radial-gradient(1.2px 1.2px at 82% 12%, #fff 50%, transparent 51%),
    radial-gradient(1.6px 1.6px at 38% 32%, #e8f0ff 50%, transparent 51%),
    radial-gradient(1px 1px at 67% 26%, #fff 50%, transparent 51%),
    radial-gradient(1.8px 1.8px at 21% 62%, #fff 50%, transparent 51%),
    radial-gradient(1px 1px at 91% 48%, #dfe9ff 50%, transparent 51%),
    radial-gradient(1.3px 1.3px at 55% 72%, #fff 50%, transparent 51%),
    radial-gradient(1px 1px at 74% 66%, #fff 50%, transparent 51%);
  background-repeat: repeat;
  background-size: 620px 380px;
  animation: twinkle 6.5s ease-in-out infinite alternate;
  transform: translate3d(calc(var(--px, 0) * -18px), calc(var(--py, 0) * -14px), 0);
}
@keyframes twinkle { 0% { opacity: 0.22; } 100% { opacity: 0.5; } }

.sky-veil {
  position: absolute; inset: 0;
  /* 压暗 + 底部化进纸色：字压在最亮的那片云上时也读得清。
     收尾那两档纸色只在浅色模式下成立 —— 深色模式下它会变成一条米白接缝，
     把整页硬生生切成「上面夜空、下面白天」。所以抽成变量，两套主题各给一份。 */
  background:
    radial-gradient(ellipse 70% 58% at 26% 34%, rgba(4, 12, 26, 0.46), transparent 70%),
    linear-gradient(180deg,
      rgba(8, 17, 32, 0.7) 0%,
      rgba(8, 17, 32, 0.34) 32%,
      rgba(10, 20, 36, 0.18) 54%,
      rgba(28, 36, 44, 0.28) 76%,
      var(--lp-hero-end-1) 96%,
      var(--lp-hero-end-2) 100%);
}
.sky-grain {
  position: absolute; inset: 0; opacity: 0.06; mix-blend-mode: overlay;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)'/%3E%3C/svg%3E");
}

/* 夜里的小字：--lp-dim 是给纸底用的深棕，压在星空上等于没写 */
.sec-hero .eyebrow { color: rgba(226, 233, 246, 0.8); }
.sec-hero .eyebrow i { color: #e2c274; }
.hero-top {
  display: flex; align-items: baseline; justify-content: space-between; gap: 20px;
  padding-top: 104px;
}
.hero-meta {
  font-family: var(--lp-mono); font-size: 11px; letter-spacing: 0.24em;
  color: rgba(206, 218, 238, 0.56);
}

.hero-title {
  /* 54px：给眉标与 h1 之间留一口气。224px 的宋体，行盒顶离字形顶很近，
     间距小到 16 时「01 序」会贴在「每」的头顶上，像忘了换行。 */
  margin: 54px 0 0;
  font-family: var(--lp-serif);
  /* 字号按「第二行排满版心」反推：第二行 7 个字（收尾的句号已删）。
     em 宽度随字数走，分母必须跟着字数改，否则不是留一大块白就是折成三行。
     实测（1440 宽、Windows 上宋体回落到中易宋，每字约 0.857em）：
       6.0em 版心 → 224px，占 97.7%，正好铺满，不留折行风险。
     减 96 = 左右内边距 56 + 竖向滚动条 15 + 余量；25vh 是高度上限
     （矮屏 / 21:9 时按高度收，宁可窄一点也不把脚注顶出屏）。 */
  font-size: min(calc((min(100vw, 1440px) - 96px) / 6.0), 25vh);
  font-weight: 700;
  line-height: 0.9;
  letter-spacing: 0;
  color: #f6f1e4;
  /* 趁没折行先自己封顶：字体渲染量出来的宽度是命中盒，真折行看的是 advance，
     两者差 2~3%，不留白就会被挤成三行 */
  max-width: 100%;
  text-shadow: 0 2px 40px rgba(6, 14, 28, 0.5), 0 1px 2px rgba(4, 10, 22, 0.35);
}
.hero-title .line { display: block; overflow: hidden; padding-bottom: 0.04em; }
/* 字从「地面」升起来：内联块才吃得到 transform，块级元素写 translate 会整行搬 */
.hero-title .lt {
  display: inline-block;
  will-change: transform;
  transition: transform 1.15s cubic-bezier(0.16, 1, 0.3, 1), opacity 1.15s cubic-bezier(0.16, 1, 0.3, 1);
}
.hero-title .line.rv .lt { transform: translateY(104%); opacity: 0; }
.hero-title .line.rv.on .lt { transform: none; opacity: 1; }
.hero-title .line.rv.d1 .lt { transition-delay: 0.09s; }
.hero-title em {
  font-style: normal;
  background: linear-gradient(100deg, #f4e2ad 4%, #dcbd70 40%, #f7ebc6 62%, #c9a44e 96%);
  -webkit-background-clip: text; background-clip: text; color: transparent;
  /* 渐变字吃不到上一层 text-shadow，单独给一道外发光 */
  filter: drop-shadow(0 4px 26px rgba(214, 182, 108, 0.35));
}

.hero-foot {
  display: flex; align-items: flex-end; justify-content: space-between;
  gap: 60px; margin-top: 24px; padding-top: 18px;
  border-top: 1px solid rgba(230, 235, 246, 0.18);
  flex-wrap: wrap;
}
.hero-lead {
  margin: 0; max-width: 600px;
  font-size: 16px; line-height: 1.95; color: rgba(226, 233, 246, 0.8);
}
.hero-aside { display: flex; align-items: center; gap: 16px; }
.hero-aside .rule { display: block; width: 64px; height: 1px; background: rgba(230, 235, 246, 0.28); }
.hero-aside small { font-family: var(--lp-mono); font-size: 10px; letter-spacing: 0.2em; color: rgba(206, 218, 238, 0.62); }

.hero-scroll {
  display: inline-flex; align-items: center; gap: 14px; margin-top: 12px;
  font-family: var(--lp-mono); font-size: 10.5px; letter-spacing: 0.24em;
  color: rgba(206, 218, 238, 0.62); text-decoration: none;
}
/* ⚠️ 这一处不吃 .rv 的进场。
   IO 的 rootMargin 是 `0 0 -8% 0`，而它正好压在首屏最底下（视口 92% 以下），
   于是「永远不够可见 → 永远不触发 → 一直 opacity: 0」，等于隐形。
   它就在首屏里，用户第一眼就该看见，本不该等滚动。 */
.hero-scroll.rv { opacity: 1; transform: none; transition: none; }
.sc-line { position: relative; display: block; width: 1px; height: 36px; background: linear-gradient(to bottom, rgba(226, 194, 116, 0.9), transparent); }
.sc-line i {
  position: absolute; left: -2px; top: 0; width: 5px; height: 5px; border-radius: 50%;
  background: var(--lp-gold); animation: scdot 2.2s ease-in-out infinite;
}
@keyframes scdot { 0% { top: 0; opacity: 0; } 25% { opacity: 1; } 100% { top: 40px; opacity: 0; } }

/* ---------- 02 三维 ---------- */
.model-grid { display: grid; grid-template-columns: minmax(0, 1.02fr) minmax(0, 0.98fr); gap: 64px; align-items: center; }
.model-stage { position: relative; }
.stage-frame {
  position: relative; height: 620px; border-radius: 28px;
  /* 展台：浅底上不能再用「黑玻璃」，改成一张压深一档的米色宣纸，
     让黑色机身在纸面上立起来（原来是白字压在黑场上） */
  background:
    radial-gradient(72% 56% at 50% 44%, rgba(255, 253, 246, 0.6), transparent 76%),
    linear-gradient(165deg, rgba(249, 241, 224, 0.94), rgba(234, 220, 192, 0.9));
  border: 1px solid var(--lp-hair);
  backdrop-filter: var(--lp-blur); -webkit-backdrop-filter: var(--lp-blur);
  overflow: hidden;
}
.stage-frame::after {
  content: ''; position: absolute; inset: 0; pointer-events: none;
  /* 顶部高光原来给深底用（0.4 白），换浅底后会变成一块边缘生硬的白斑 */
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.16), transparent 18%, transparent 82%, rgba(120, 92, 40, 0.12));
}
.stage-tag {
  position: absolute; left: 20px; top: 18px; z-index: 3;
  display: inline-flex; align-items: center; gap: 7px;
  font-family: var(--lp-mono); font-size: 9.5px; letter-spacing: 0.2em; color: var(--lp-dim);
}
.stage-tag b { width: 6px; height: 6px; border-radius: 50%; background: var(--lp-jade); box-shadow: 0 0 10px var(--lp-jade); animation: pulse 2s infinite; }
@keyframes pulse { 50% { opacity: 0.35; } }
.stage-hint {
  position: absolute; left: 50%; bottom: 18px; transform: translateX(-50%); z-index: 3;
  display: inline-flex; align-items: center; gap: 8px; white-space: nowrap;
  font-family: var(--lp-mono); font-size: 9.5px; letter-spacing: 0.18em; color: var(--lp-dim);
}
.stage-hint .dot { width: 5px; height: 5px; border-radius: 50%; background: var(--lp-gold); }
.stage-idle { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 12px; font-size: 12px; color: var(--lp-dim); }
.boot-ring { width: 24px; height: 24px; border: 1.5px solid rgba(184, 134, 11, 0.3); border-top-color: var(--lp-gold); border-radius: 50%; animation: spin 0.9s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

/* 图纸刻度：竖屏手机两侧留白靠这个撑住，别让它显得空 */
.stage-ticks {
  position: absolute; top: 10%; bottom: 10%; width: 9px; z-index: 2;
  background: repeating-linear-gradient(to bottom,
    rgba(184, 134, 11, 0.34) 0 1px, transparent 1px 13px);
  pointer-events: none;
}
.stage-ticks.left { left: 15px; }
.stage-ticks.right { right: 15px; }
.stage-dim {
  position: absolute; left: 34px; bottom: 16px; z-index: 3; pointer-events: none;
  font-family: var(--lp-mono); font-size: 9px; letter-spacing: 0.16em; color: var(--lp-dim-2);
}

.model-copy p { margin: 0 0 20px; font-size: 16.5px; line-height: 1.95; color: var(--lp-ink-2); }

.spec { list-style: none; margin: 34px 0 30px; padding: 0; border-top: 1px solid var(--lp-hair); }
.spec li {
  display: flex; align-items: baseline; justify-content: space-between; gap: 20px;
  padding: 13px 2px; border-bottom: 1px solid var(--lp-hair);
}
.spec span { font-family: var(--lp-mono); font-size: 10px; letter-spacing: 0.2em; color: var(--lp-dim); }
.spec b { font-weight: 500; font-size: 13.5px; color: var(--lp-ink); }

.model-note { padding: 22px 24px; }
.note-k { font-family: var(--lp-mono); font-size: 9.5px; letter-spacing: 0.2em; color: var(--lp-gold); }
.model-note p { margin: 10px 0 0; font-size: 13px; line-height: 1.85; color: var(--lp-ink-2); }

/* ---------- 03 数字 ---------- */
.sec-stats { padding: 96px 0; }
.stats-eyebrow { margin-bottom: 24px; }
.stats-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1px; background: var(--lp-hair); border-block: 1px solid var(--lp-hair); }
.stat { padding: 34px 26px 30px; background: var(--lp-bg); }
.stat-v {
  font-family: var(--lp-mono); font-size: clamp(40px, 5.2vw, 74px); font-weight: 600;
  color: var(--lp-gold); letter-spacing: -0.02em; line-height: 1;
}
.stat-l { margin-top: 14px; font-size: 13.5px; letter-spacing: 0.06em; color: var(--lp-ink); }
.stat-e { margin-top: 6px; font-size: 11.5px; color: var(--lp-dim); }
.stats-fine { margin: 26px 0 0; font-size: 12.5px; line-height: 1.9; color: var(--lp-dim); max-width: 780px; }

/* ---------- 04 引擎 ---------- */
.steps { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
.step { padding: 26px 22px 22px; transition: border-color 0.4s, transform 0.4s, background 0.4s; }
.step:hover { border-color: rgba(230, 200, 96, 0.32); background: var(--lp-glass-2); transform: translateY(-3px); }
.step-k { font-family: var(--lp-mono); font-size: 11px; letter-spacing: 0.2em; color: var(--lp-gold); }
.step h3 { margin: 18px 0 12px; font-family: var(--lp-serif); font-size: 22px; font-weight: 700; letter-spacing: 0.02em; }
.step p { margin: 0; font-size: 13px; line-height: 1.85; color: var(--lp-ink-2); }
.step-m {
  margin-top: 18px; padding-top: 14px; border-top: 1px solid var(--lp-hair);
  font-family: var(--lp-mono); font-size: 9.5px; letter-spacing: 0.16em; color: var(--lp-dim);
}

.engine-demo {
  margin-top: 20px; padding: 30px 32px;
  display: grid; grid-template-columns: minmax(0, 1fr) 74px minmax(0, 1fr); gap: 26px; align-items: center;
}
.demo-k { font-family: var(--lp-mono); font-size: 9.5px; letter-spacing: 0.22em; color: var(--lp-dim); }
.demo-in p { margin: 12px 0 0; font-size: 18px; line-height: 2; color: var(--lp-ink); }
mark { background: none; padding: 0 1px; border-radius: 3px; }
.m-pos { color: var(--lp-jade); box-shadow: inset 0 -1px 0 rgba(79, 191, 149, 0.5); }
.m-neg { color: var(--lp-red); box-shadow: inset 0 -1px 0 rgba(217, 115, 107, 0.5); }
.demo-arrow { display: flex; align-items: center; justify-content: center; gap: 5px; }
.demo-arrow i { width: 4px; height: 4px; border-radius: 50%; background: var(--lp-gold); opacity: 0.3; animation: arw 1.8s infinite; }
.demo-arrow i:nth-child(2) { animation-delay: 0.2s; }
.demo-arrow i:nth-child(3) { animation-delay: 0.4s; }
@keyframes arw { 0%, 100% { opacity: 0.2; } 50% { opacity: 1; } }
.demo-res { display: flex; align-items: baseline; gap: 14px; margin-top: 10px; }
.demo-res b { font-family: var(--lp-serif); font-size: 40px; font-weight: 700; color: var(--lp-gold); }
.demo-score { font-family: var(--lp-mono); font-size: 11px; letter-spacing: 0.16em; color: var(--lp-dim); }
.demo-why { margin: 12px 0 0; font-size: 12.5px; line-height: 1.85; color: var(--lp-ink-2); }

/* ---------- 05 功能 ---------- */
.works-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
.work { padding: 24px 22px 26px; transition: border-color 0.4s, transform 0.4s, background 0.4s; }
.work:hover { border-color: rgba(230, 200, 96, 0.32); background: var(--lp-glass-2); transform: translateY(-4px); }
.work-top { display: flex; align-items: center; justify-content: space-between; }
.work-no { font-family: var(--lp-serif); font-size: 11px; letter-spacing: 0.16em; color: var(--lp-gold); }
.work-en { font-family: var(--lp-mono); font-size: 9px; letter-spacing: 0.2em; color: var(--lp-dim-2); }
.work h3 { margin: 32px 0 12px; font-family: var(--lp-serif); font-size: 28px; font-weight: 700; letter-spacing: 0.06em; }
.work p { margin: 0; font-size: 12.5px; line-height: 1.85; color: var(--lp-ink-2); min-height: 46px; }
.work-tag {
  display: inline-block; margin-top: 18px; padding: 4px 10px; border-radius: 999px;
  font-family: var(--lp-mono); font-size: 9px; letter-spacing: 0.14em;
  color: var(--lp-dim); border: 1px solid var(--lp-hair);
}

/* ---------- 06 技术栈 ---------- */
.stack-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 40px; }
.stack-k { font-family: var(--lp-mono); font-size: 10px; letter-spacing: 0.24em; color: var(--lp-gold); }
.stack-col ul { list-style: none; margin: 20px 0 0; padding: 0; }
.stack-col li {
  padding: 12px 0; border-bottom: 1px solid var(--lp-hair);
  font-size: 14px; color: var(--lp-ink-2); letter-spacing: 0.02em;
}

/* ---------- 07 开始 ---------- */
.sec-start { padding-bottom: 150px; }
.start-card { padding: 66px 60px 54px; text-align: center; border-radius: 30px; position: relative; overflow: hidden; }
.start-card::before {
  content: ''; position: absolute; inset: -40% 20% auto; height: 340px;
  background: radial-gradient(50% 60% at 50% 50%, rgba(230, 200, 96, 0.18), transparent 70%);
  pointer-events: none;
}
.start-card h2 {
  margin: 28px 0 0; font-family: var(--lp-serif);
  font-size: clamp(30px, 4vw, 54px); font-weight: 700; line-height: 1.25;
}
.start-card p { margin: 20px auto 0; max-width: 460px; font-size: 14.5px; line-height: 1.9; color: var(--lp-ink-2); }
.start-btns { display: flex; align-items: center; justify-content: center; gap: 14px; margin-top: 40px; flex-wrap: wrap; }
.btn-solid {
  display: inline-flex; align-items: center; gap: 9px; cursor: pointer;
  padding: 14px 30px; border-radius: 999px; border: none;
  font-family: var(--lp-sans); font-size: 13.5px; letter-spacing: 0.1em; color: #0b0c0c;
  background: linear-gradient(140deg, #f0d98a, #c9a227);
  box-shadow: 0 12px 36px -12px rgba(201, 162, 39, 0.7);
  transition: transform 0.3s, box-shadow 0.3s;
}
.btn-solid:hover { transform: translateY(-2px); box-shadow: 0 18px 44px -14px rgba(201, 162, 39, 0.85); }
.btn-ghost {
  display: inline-flex; align-items: center; padding: 13px 26px; border-radius: 999px;
  font-size: 13px; letter-spacing: 0.1em; color: var(--lp-ink-2); text-decoration: none;
  border: 1px solid var(--lp-hair); transition: color 0.3s, border-color 0.3s, background 0.3s;
}
.btn-ghost:hover { color: var(--lp-gold-2); border-color: rgba(184, 134, 11, 0.6); background: rgba(184, 134, 11, 0.08); }
.start-meta {
  display: flex; align-items: center; justify-content: center; gap: 16px;
  margin-top: 40px; font-family: var(--lp-mono); font-size: 9.5px; letter-spacing: 0.16em; color: var(--lp-dim-2);
}
.start-meta .sep { width: 3px; height: 3px; border-radius: 50%; background: currentColor; }

/* ---------- 页脚 ---------- */
.lp-foot { position: relative; z-index: 1; border-top: 1px solid var(--lp-hair); padding: 34px 0 44px; }
.foot-in { display: flex; align-items: center; justify-content: space-between; gap: 24px; flex-wrap: wrap; }
.foot-l { display: flex; align-items: baseline; gap: 14px; }
.foot-mark { font-family: var(--lp-serif); font-size: 17px; letter-spacing: 0.14em; color: var(--lp-gold); }
.foot-l small { font-size: 11.5px; color: var(--lp-dim); }
.foot-r { display: flex; gap: 22px; font-family: var(--lp-mono); font-size: 9.5px; letter-spacing: 0.16em; color: var(--lp-dim-2); }

/* ---------- 进场动画 ---------- */
.rv { opacity: 0; transform: translateY(26px); transition: opacity 1s cubic-bezier(0.16, 1, 0.3, 1), transform 1s cubic-bezier(0.16, 1, 0.3, 1); }
.rv.on { opacity: 1; transform: none; }
.rv.d1 { transition-delay: 0.09s; }
.rv.d2 { transition-delay: 0.18s; }
.rv.d3 { transition-delay: 0.27s; }
.rv.d4 { transition-delay: 0.36s; }

/* ---------- 响应式 ---------- */
@media (max-width: 1080px) {
  .model-grid { grid-template-columns: minmax(0, 1fr); gap: 40px; }
  .stage-frame { height: 520px; }
  .steps, .works-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .stats-row { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .stack-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 28px; }
  .engine-demo { grid-template-columns: minmax(0, 1fr); gap: 18px; }
  .demo-arrow { display: none; }
}
/* 七个锚点比原来五项宽出约 155px：1024 放得下，880 就把「概览」「进入系统」挤成竖排。
   所以收起锚点的断点不能跟着 860 的版式断点走，要单独提前到 1000。 */
@media (max-width: 1000px) {
  .lp-links { display: none; }
  /* 锚点收起后，进入按钮自己顶到右边 */
  .lp-enter { margin-left: auto; }
}
@media (max-width: 860px) {
  .lp-nav { top: 10px; left: 12px; right: 12px; padding: 9px 10px 9px 14px; gap: 14px; }
  .lp-nav.solid { padding: 8px 10px 8px 14px; }
  .wrap { padding: 0 20px; }
  .sec { padding: 88px 0; }
  .hero-top { padding-top: 104px; }
  .hero-title { margin-top: 44px; }
  .hero-foot { gap: 28px; margin-top: 36px; }
  .start-card { padding: 44px 24px 38px; }
  .stage-frame { height: 440px; }
}
@media (max-width: 640px) {
  .steps, .works-grid { grid-template-columns: minmax(0, 1fr); }
  /* 四个数据排 2×2 而不是一列：一列要占掉近两屏，而它们只是四个读数。
     2×2 之后同样信息一屏内读完，也不会把「说明脚注」推到很远。 */
  .stats-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    border-block: 1px solid var(--lp-hair);
  }
  .stat { padding: 20px 16px 18px; }
  .stat-v { font-size: 38px; }
  .stat-l { margin-top: 10px; font-size: 12.5px; }
  .stat-e { margin-top: 5px; font-size: 11px; line-height: 1.5; }
  .stack-grid { grid-template-columns: minmax(0, 1fr); }
  .hero-aside { display: none; }
  .start-meta { flex-direction: column; gap: 8px; }
  .start-meta .sep { display: none; }
  /* 窄屏上与「拖动旋转」挤成一行会读成一句话，直接撤掉 */
  .stage-dim, .stage-ticks { display: none; }

  /* 首页各段的纵向留白（130px）在手机上等于半屏空白，压到 54px */
  /* scroll-margin-top 必须大于「导航 top + 导航高」= 8 + 52 ≈ 60，
     否则锚点跳过来时段落小标会被玻璃条压住（截图里 03 数据整行被盖掉） */
  .sec { padding: 54px 0; scroll-margin-top: 84px; }
  .sec-hero { padding: 0; }
  .wrap { padding: 0 16px; }
  .sec-head { margin-bottom: 32px; }
  .sec-head h2 { margin-top: 18px; font-size: 26px; line-height: 1.34; }
  .sec-lead { margin-top: 16px; font-size: 13.5px; line-height: 1.75; }
  /* 手机主标题：最长一行 7 个字，12.4vw 正好吃到版心（7 × 12.4 = 87vw + 左右 16 余量）。
     满屏的气势来自字号，所以宁可让第一行短、第二行长，也不缩字去凑两行等宽。 */
  .hero-title { font-size: 14.6vw !important; line-height: 1.14; letter-spacing: 0 !important; margin-top: 24px; }
  .hero-title .line { overflow: visible; padding-bottom: 0; }
  .hero-top { padding-top: 76px; }
  .hero-wrap { padding-bottom: 30px; }
  .hero-foot { margin-top: 22px; padding-top: 16px; gap: 16px; }
  .hero-lead { font-size: 14px; line-height: 1.85; }
  /* 手机上「向下探索」压在深色渐变上，原来的 0.62 白几乎看不见，提亮一档 */
  .hero-scroll { margin-top: 10px; color: rgba(226, 233, 246, 0.74); }
  /* 手机也要动图 —— 但用 300px/410KB 的那一档（armSky 里按 isNarrow 选源）。
     原来这里把动图藏了只留静帧，用户看到的就是一张不动的图，等于白做。
     遮罩要撤掉：手机上画面本来就窄，再吃掉四周就只剩中间一条。 */
  .sky-layer, .sky-layer.live {
    -webkit-mask-image: none; mask-image: none;
    background-image: none !important;
    background-color: #0a1524;
  }
  /* ⚠️ 300×169 的图要 cover 满 844 高的首屏，等于横向放大近 4 倍 ——
     细节全没了，只剩一片发灰的雾。与其追求「看得清」不如承认它是一层光：
     压暗 + 轻虚化 + 提饱和，让它退成夜景氛围，字压在上面才有对比。
     （不虚化时那片白云会把标题糊成一团，比清晰更糟。） */
  .sky-layer .sky-poster, .sky-layer .sky-poster.anim {
    display: block; opacity: 1;
    object-position: center 34%;
    filter: brightness(0.72) saturate(1.18) blur(1.2px);
  }
  /* 上下两头都要更暗：上面压住白云，下面把字托出来，中间留一点彩虹的亮 */
  .sec-hero { background: linear-gradient(180deg, #050b16 0%, #0d1a2c 38%, #172a40 62%, var(--lp-hero-end-2) 100%); }
  .sky-veil {
    background: linear-gradient(180deg,
      rgba(6, 14, 28, 0.66) 0%,
      rgba(8, 17, 32, 0.4) 20%,
      rgba(10, 20, 36, 0.3) 46%,
      rgba(10, 20, 36, 0.5) 64%,
      var(--lp-hero-end-1) 84%,
      var(--lp-hero-end-2) 94%);
  }
  /* 「ACADEMIC PROJECT / 2026」在 390 宽下会和眉标挤成一行、中间只剩一个空格，
     读起来像「OPENING ACADEMIC」；它只是装饰性的英文标签，窄屏直接撤掉 */
  .hero-meta { display: none; }
  .model-note { padding: 16px 16px; }
  .step { padding: 18px 16px 16px; }
  /* 顶部导航：进入系统按钮与主题钮在 390 下贴着边，收一档 */
  .lp-nav { top: 8px; left: 10px; right: 10px; padding: 7px 8px 7px 11px; gap: 8px; }
  .lp-enter { height: 38px; padding: 0 15px; font-size: 12.5px; }
  .lp-theme { width: 38px; height: 38px; }
  .lg-txt { font-size: 14.5px; letter-spacing: 0.08em; }
  .lg-txt em { display: none; }
  .lg-mark { width: 28px; height: 28px; font-size: 17px; }
}

@media (prefers-reduced-motion: reduce) {
  .rv { opacity: 1; transform: none; transition: none; }
  .hero-title .line.rv .lt { transform: none; opacity: 1; }
  .lp-orb, .sky-stars { animation: none; }
  .sky-layer { transform: none; transition: none; }
}
</style>
