<template>
  <div class="splash" :class="{ 'fade-out': fading }" aria-label="系统加载中">
    <!-- 夜空动图底 + 暗色柔纱（与登录页同一张 bg-sky） -->
    <img class="splash-bg" :src="skyBg" alt="" />
    <div class="splash-scrim"></div>
    <!-- 织金暗纹 -->
    <div class="weave"></div>
    <!-- 祥云流光 -->
    <div class="cloud c1"></div>
    <div class="cloud c2"></div>
    <!-- 金屑汇聚 -->
    <canvas ref="canvasRef"></canvas>
    <!-- 上下金气 -->
    <div class="gold-band top"></div>
    <div class="gold-band bottom"></div>

    <!-- 中央：玉璧金环 + 朱印 -->
    <div class="emblem">
      <div class="ring ring-outer"></div>
      <div class="ring ring-mid"></div>
      <div class="ring ring-inner"></div>
      <div class="seal">
        <span class="seal-char">情</span>
      </div>
      <!-- 光环四向金线 -->
      <span class="ray r-t"></span>
      <span class="ray r-b"></span>
      <span class="ray r-l"></span>
      <span class="ray r-r"></span>
    </div>

    <!-- 标题 -->
    <div class="title-block">
      <h1 class="title">在线文本情感分析系统</h1>
      <p class="sub">金 声 玉 振 · 观 情 鉴 心</p>
      <div class="title-rule"><span></span></div>
    </div>

    <!-- 卷轴进度 -->
    <div class="bar">
      <div class="bar-fill" :style="{ width: progress + '%' }"></div>
      <div class="bar-glow" :style="{ left: progress + '%' }"></div>
    </div>
    <p class="tip">启 卷 · 焚 香
      <span class="dot d1">·</span><span class="dot d2">·</span><span class="dot d3">·</span>
    </p>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import skyBg from '../assets/bg-sky.webp'

const emit = defineEmits(['done'])
const canvasRef = ref(null)
const progress = ref(0)
const fading = ref(false)

let ctx = null
let raf = null
let raf2 = null
let particles = []
let width = 0
let height = 0
let startTime = 0
const DURATION = 2600 // 进度条时长 ms
// 金碧色板
const GOLD = ['#b8860b', '#c99b2f', '#96690a', '#a8791a', '#b8232f', '#c09a2c']

function resize() {
  const c = canvasRef.value
  if (!c) return
  width = window.innerWidth
  height = window.innerHeight
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  c.width = width * dpr
  c.height = height * dpr
  c.style.width = width + 'px'
  c.style.height = height + 'px'
  ctx = c.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  initParticles()
}

function initParticles() {
  const cx = width / 2
  const cy = height / 2
  const count = Math.min(150, Math.floor((width * height) / 12000))
  particles = []
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2
    const radius = 130 + Math.random() * 190
    particles.push({
      x: Math.random() * width,
      y: Math.random() * height,
      targetX: cx + Math.cos(angle) * radius,
      targetY: cy + Math.sin(angle) * radius * 0.74,
      ease: 0.014 + Math.random() * 0.02,
      r: Math.random() * 1.9 + 0.7,
      color: GOLD[Math.floor(Math.random() * GOLD.length)],
      alpha: Math.random() * 0.55 + 0.3,
      orbit: Math.random() * Math.PI * 2,
      orbitSpeed: (Math.random() - 0.5) * 0.02
    })
  }
}

function draw() {
  if (!ctx) return
  ctx.clearRect(0, 0, width, height)
  const cx = width / 2
  const cy = height / 2

  for (const p of particles) {
    p.x += (p.targetX - p.x) * p.ease
    p.y += (p.targetY - p.y) * p.ease
    p.orbit += p.orbitSpeed
    p.x += Math.cos(p.orbit) * 0.34
    p.y += Math.sin(p.orbit) * 0.34

    ctx.globalAlpha = Math.min(1, p.alpha)
    ctx.beginPath()
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
    ctx.fillStyle = p.color
    ctx.fill()
    ctx.globalAlpha = Math.min(0.4, p.alpha * 0.35)
    ctx.beginPath()
    ctx.arc(p.x, p.y, p.r * 2.6, 0, Math.PI * 2)
    ctx.fillStyle = p.color
    ctx.fill()
  }
  ctx.globalAlpha = 1

  // 中心暖金呼吸光晕
  const t = performance.now() / 1000
  const pulse = 0.5 + 0.28 * Math.sin(t * 2.2)
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, 190)
  grad.addColorStop(0, `rgba(201, 153, 47, ${0.15 * pulse})`)
  grad.addColorStop(0.5, `rgba(184, 35, 47, ${0.07 * pulse})`)
  grad.addColorStop(1, 'rgba(201, 153, 47, 0)')
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(cx, cy, 190, 0, Math.PI * 2)
  ctx.fill()

  raf = requestAnimationFrame(draw)
}

function runProgress() {
  startTime = performance.now()
  const tick = (now) => {
    const elapsed = now - startTime
    progress.value = Math.min(100, (elapsed / DURATION) * 100)
    if (elapsed >= DURATION) {
      setTimeout(() => {
        fading.value = true
        setTimeout(() => emit('done'), 700)
      }, 300)
      return
    }
    raf2 = requestAnimationFrame(tick)
  }
  raf2 = requestAnimationFrame(tick)
}

onMounted(() => {
  resize()
  window.addEventListener('resize', resize)
  raf = requestAnimationFrame(draw)
  runProgress()
})

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  cancelAnimationFrame(raf2)
  window.removeEventListener('resize', resize)
})
</script>

<style scoped>
.splash {
  position: fixed;
  inset: 0;
  z-index: 9999;
  overflow: hidden;
  /* 夜空动图底：深色高对比画面，描金元素浮在上面更亮 */
  background: radial-gradient(ellipse at 50% 34%, #1a1f2e 0%, #141926 52%, #0d1220 100%);
  transition: opacity 0.7s ease;
}
.splash.fade-out { opacity: 0; pointer-events: none; }

/* 夜空动图：铺满视口，动图照常播放 */
.splash-bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  display: block;
}
/* 暗色柔纱：压在夜空上，压高光、统一色调，让描金元素浮起来（同登录页 sky loginScrim） */
.splash-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg,
    rgba(6, 10, 22, 0.36) 0%,
    rgba(5, 9, 18, 0.18) 46%,
    rgba(22, 13, 22, 0.46) 100%);
}

canvas { display: block; position: absolute; inset: 0; }

/* ===== 织金暗纹 ===== */
.weave {
  position: absolute;
  inset: 0;
  /* 夜空深底上改用亮金细纹，深金会看不见 */
  background-image:
    repeating-linear-gradient(45deg, rgba(201, 153, 47, 0.06) 0 1px, transparent 1px 13px),
    repeating-linear-gradient(-45deg, rgba(201, 153, 47, 0.06) 0 1px, transparent 1px 13px);
  opacity: 0.8;
}
/* ===== 祥云流光 ===== */
.cloud {
  position: absolute;
  border-radius: 50%;
  filter: blur(90px);
  opacity: 0.34;
  pointer-events: none;
}
.c1 {
  width: 620px; height: 420px;
  top: -150px; left: -140px;
  background: radial-gradient(ellipse, rgba(201, 153, 47, 0.45), transparent 70%);
  animation: cloudDrift 40s ease-in-out infinite alternate;
}
.c2 {
  width: 660px; height: 440px;
  bottom: -190px; right: -150px;
  background: radial-gradient(ellipse, rgba(184, 35, 47, 0.42), transparent 70%);
  animation: cloudDrift 52s ease-in-out infinite alternate-reverse;
}
@keyframes cloudDrift {
  0% { transform: translate(0, 0) scale(1); }
  100% { transform: translate(64px, -40px) scale(1.12); }
}
/* ===== 上下金气 ===== */
.gold-band {
  position: absolute;
  left: 0; right: 0;
  height: 110px;
  pointer-events: none;
}
.gold-band.top {
  top: 0;
  background: linear-gradient(180deg, rgba(201, 153, 47, 0.12), transparent);
  animation: bandBreath 7s ease-in-out infinite;
}
.gold-band.bottom {
  bottom: 0;
  background: linear-gradient(0deg, rgba(184, 35, 47, 0.12), transparent);
  animation: bandBreath 8s ease-in-out infinite;
}
@keyframes bandBreath {
  0%, 100% { opacity: 0.5; }
  50% { opacity: 1; }
}

/* ===== 玉璧金环 + 朱印 ===== */
.emblem {
  position: absolute;
  top: 34%;
  left: 50%;
  width: 260px; height: 260px;
  margin: -130px 0 0 -130px;
  z-index: 3;
  animation: emblemIn 1.1s cubic-bezier(0.22, 1, 0.36, 1) both;
}
@keyframes emblemIn {
  from { opacity: 0; transform: scale(1.5) rotate(-24deg); filter: blur(10px); }
  to { opacity: 1; transform: scale(1) rotate(0); filter: blur(0); }
}
.ring {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
}
/* 外圈：回纹双线 */
.ring-outer {
  inset: 0;
  border: 2px solid rgba(230, 200, 96, 0.6);
  box-shadow:
    0 0 26px rgba(230, 200, 96, 0.35),
    inset 0 0 40px rgba(230, 200, 96, 0.12);
  animation: spinSlow 34s linear infinite;
}
.ring-outer::before {
  content: '';
  position: absolute;
  inset: 9px;
  border-radius: 50%;
  border: 1px solid rgba(201, 153, 47, 0.35);
}
/* 中圈：朱红虚线 */
.ring-mid {
  inset: 26px;
  border: 2px dashed rgba(184, 35, 47, 0.6);
  animation: spinSlow 22s linear infinite reverse;
}
/* 内圈：金色刻点环 */
.ring-inner {
  inset: 46px;
  border: 1px solid rgba(230, 200, 96, 0.4);
  box-shadow: 0 0 18px rgba(201, 153, 47, 0.35);
  animation: spinSlow 40s linear infinite;
}
@keyframes spinSlow { to { transform: rotate(360deg); } }

/* 朱印（落印） */
.seal {
  position: absolute;
  top: 50%; left: 50%;
  width: 96px; height: 96px;
  margin: -48px 0 0 -48px;
  border-radius: 6px;
  background: linear-gradient(145deg, #b8232f, #7d1218);
  border: 2px solid rgba(230, 200, 96, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow:
    0 0 30px rgba(184, 35, 47, 0.6),
    inset 0 0 22px rgba(120, 92, 40, 0.12);
  animation: sealDrop 3.6s cubic-bezier(0.22, 1, 0.36, 1) infinite;
}
@keyframes sealDrop {
  0% { transform: scale(2.4) rotate(-14deg); opacity: 0; }
  20% { transform: scale(1) rotate(-3deg); opacity: 1; }
  26% { transform: scale(1.06) rotate(-3deg); }
  32%, 100% { transform: scale(1) rotate(-3deg); opacity: 1; }
}
.seal-char {
  font-family: 'STKaiti', 'KaiTi', 'Kaiti SC', var(--font-serif);
  font-size: 54px;
  font-weight: 700;
  color: #fffdf6;
  line-height: 1;
  text-shadow: 0 2px 6px rgba(120, 92, 40, 0.14);
}
/* 四向金线 */
.ray {
  position: absolute;
  background: linear-gradient(90deg, transparent, rgba(201, 153, 47, 0.7), transparent);
  pointer-events: none;
  animation: rayPulse 4.2s ease-in-out infinite;
}
.ray.r-t, .ray.r-b {
  left: 50%; width: 1px; height: 40px;
  margin-left: -0.5px;
  background: linear-gradient(180deg, transparent, rgba(201, 153, 47, 0.7), transparent);
}
.ray.r-t { top: -56px; }
.ray.r-b { bottom: -56px; }
.ray.r-l, .ray.r-r {
  top: 50%; height: 1px; width: 40px;
  margin-top: -0.5px;
}
.ray.r-l { left: -56px; }
.ray.r-r { right: -56px; }
@keyframes rayPulse {
  0%, 100% { opacity: 0.3; }
  50% { opacity: 0.9; }
}

/* ===== 标题 ===== */
.title-block {
  position: absolute;
  top: 68%;
  left: 0; right: 0;
  text-align: center;
  z-index: 4;
  padding: 0 24px;
}
.title {
  position: relative;
  margin: 0;
  font-family: var(--font-serif);
  font-size: 42px;
  font-weight: 700;
  letter-spacing: 10px;
  /* 夜空深底上，暗金端会陷进背景看不见，整体提亮到亮金系 */
  background: linear-gradient(100deg, #c99b2f, #e6c860 38%, #f2dfa0 54%, #d4b45c 78%, #c99b2f);
  background-size: 220% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 0 22px rgba(230, 200, 96, 0.5));
  animation: titleIn 0.9s ease both, titleFlow 6s linear infinite 0.9s;
}
@keyframes titleFlow {
  0% { background-position: 0% 0; }
  100% { background-position: 220% 0; }
}
@keyframes titleIn {
  from { opacity: 0; transform: translateY(-20px); letter-spacing: 30px; filter: blur(8px); }
  to { opacity: 1; transform: translateY(0); letter-spacing: 10px; filter: blur(0); }
}
.sub {
  margin: 16px 0 0;
  font-family: var(--font-serif);
  font-size: 13px;
  letter-spacing: 0;
  color: rgba(230, 200, 96, 0.82);
  text-shadow: 0 0 12px rgba(230, 200, 96, 0.5);
  animation: subIn 0.9s ease 0.35s both;
}
@keyframes subIn {
  from { opacity: 0; }
  to { opacity: 1; }
}
.title-rule {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 22px auto 0;
  width: 340px;
  max-width: 74vw;
}
.title-rule::before,
.title-rule::after {
  content: '';
  flex: 1;
  height: 1px;
  background: linear-gradient(to right, transparent, rgba(230, 200, 96, 0.8));
}
.title-rule::after {
  background: linear-gradient(to left, transparent, rgba(230, 200, 96, 0.8));
}
.title-rule span {
  width: 9px; height: 9px;
  transform: rotate(45deg);
  background: #b8232f;
  border: 1px solid rgba(230, 200, 96, 0.7);
  box-shadow: 0 0 12px rgba(184, 35, 47, 0.85);
}

/* ===== 卷轴进度 ===== */
.bar {
  position: absolute;
  bottom: 13%;
  left: 50%;
  transform: translateX(-50%);
  width: 380px;
  max-width: 76vw;
  height: 8px;
  border-radius: 2px;
  background: linear-gradient(180deg, rgba(230, 200, 96, 0.14), rgba(184, 134, 11, 0.16));
  border: 1px solid rgba(230, 200, 96, 0.5);
  overflow: visible;
  z-index: 4;
}
.bar-fill {
  height: 100%;
  border-radius: 2px;
  background: linear-gradient(90deg, #8a2b1e, #96690a 30%, #b8860b 62%, #d4b45c);
  box-shadow: 0 0 14px rgba(201, 153, 47, 0.8), 0 0 30px rgba(184, 35, 47, 0.45);
  transition: width 0.1s linear;
}
.bar-glow {
  position: absolute;
  top: -6px;
  width: 4px;
  height: 20px;
  background: #d4b45c;
  border-radius: 2px;
  box-shadow: 0 0 14px #b8860b, 0 0 28px rgba(201, 153, 47, 0.8);
  transition: left 0.1s linear;
}

.tip {
  position: absolute;
  bottom: 7.5%;
  left: 0; right: 0;
  margin: 0;
  text-align: center;
  font-family: var(--font-serif);
  font-size: 12px;
  letter-spacing: 3px;
  color: rgba(230, 200, 96, 0.78);
  z-index: 4;
}
.dot { animation: blink 1.2s infinite; }
.d2 { animation-delay: 0.2s; }
.d3 { animation-delay: 0.4s; }
@keyframes blink { 0%, 100% { opacity: 0.2; } 50% { opacity: 1; } }

/* ===== 移动端 ===== */
@media (max-width: 640px) {
  .title { font-size: 25px; letter-spacing: 4px; }
  @keyframes titleIn {
    from { opacity: 0; transform: translateY(-16px); letter-spacing: 14px; filter: blur(8px); }
    to { opacity: 1; transform: translateY(0); letter-spacing: 4px; filter: blur(0); }
  }
  .emblem { width: 190px; height: 190px; margin: -95px 0 0 -95px; top: 32%; }
  .seal { width: 70px; height: 70px; margin: -35px 0 0 -35px; }
  .seal-char { font-size: 38px; }
  .title-rule { width: 240px; }
  .bar { height: 6px; }
}
</style>
