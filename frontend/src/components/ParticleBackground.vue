<template>
  <div class="particle-bg" :class="{ 'has-photo': !!image }" aria-hidden="true">
    <!-- 底图（可为静态图 / 动图 GIF） -->
    <img v-if="image" class="bg-photo" :src="image" alt="" />
    <!-- 底图之上的柔纱，用于压制亮度、保证前景可读 -->
    <div v-if="image" class="bg-scrim" :style="{ '--scrim': scrim }"></div>
    <!-- 织金暗纹 -->
    <div class="weave"></div>
    <!-- 祥云流光（缓慢游移的暖色雾团） -->
    <div class="cloud c1"></div>
    <div class="cloud c2"></div>
    <div class="cloud c3"></div>
    <!-- 上下金气横带 -->
    <div class="gold-band top"></div>
    <div class="gold-band bottom"></div>
    <!-- 动态叠加层：金屑微粒 + 金线 + 流光 -->
    <canvas ref="canvasRef"></canvas>
    <!-- 四周暗角 -->
    <div class="vignette"></div>
  </div>
</template>
<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
const props = defineProps({
  // 底图地址（支持 gif 动图）；为空时只用原生织金渐变底
  image: { type: String, default: '' },
  // 底图之上的柔纱色，用来压亮度、保障前景可读
  scrim: { type: String, default: 'rgba(249, 242, 226, 0.6)' }
})
const canvasRef = ref(null)
let ctx = null
let raf = null
let W = 0
let H = 0
let cx = 0
let cy = 0
let running = true
let dust = []
let streams = []
let glints = []
let tiePts = []
const t0 = performance.now()
// 金碧色板：主金 / 亮金 / 赤金 / 淡金
const PAL = {
  gold: { c: '184,134,11', hex: '#b8860b' },
  light: { c: '201,153,47', hex: '#c99b2f' },
  red: { c: '184,35,47', hex: '#b8232f' },
  pale: { c: '160,124,40', hex: '#a07c28' }
}
const KEYS = ['gold', 'light', 'pale', 'gold', 'light', 'gold', 'red']
function pick() {
  return KEYS[(Math.random() * KEYS.length) | 0]
}
function resize() {
  const c = canvasRef.value
  if (!c) return
  W = window.innerWidth
  H = window.innerHeight
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  c.width = W * dpr
  c.height = H * dpr
  c.style.width = W + 'px'
  c.style.height = H + 'px'
  ctx = c.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  cx = W / 2
  cy = H / 2
  initDust()
  initStreams()
  initTie()
  glints = []
}
// 金屑：缓慢上浮
function initDust() {
  const count = Math.max(36, Math.min(88, Math.floor((W * H) / 22000)))
  dust = []
  for (let i = 0; i < count; i++) {
    dust.push({
      x: Math.random() * W,
      y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.16,
      vy: -(Math.random() * 0.22 + 0.06),
      r: Math.random() * 1.7 + 0.6,
      color: PAL[pick()],
      alpha: Math.random() * 0.45 + 0.22,
      phase: Math.random() * Math.PI * 2,
      speed: Math.random() * 0.016 + 0.005,
      sway: Math.random() * Math.PI * 2
    })
  }
}
// 金气横流
function initStreams() {
  const n = 20
  streams = []
  for (let i = 0; i < n; i++) {
    streams.push(newStream(true))
  }
}
function newStream(random) {
  return {
    t: random ? Math.random() : 0,
    speed: 0.004 + Math.random() * 0.012,
    ang: Math.random() * Math.PI * 2,
    color: PAL[pick()],
    len: 0.05 + Math.random() * 0.08
  }
}
// 织锦交点（低密金线网）
function initTie() {
  const gs = 96
  tiePts = []
  for (let gx = 0; gx < W; gx += gs) {
    for (let gy = 0; gy < H; gy += gs) {
      tiePts.push({
        x: gx,
        y: gy,
        phase: Math.random() * Math.PI * 2,
        speed: 0.006 + Math.random() * 0.012
      })
    }
  }
}
function spawnGlint() {
  if (glints.length >= 2) return
  const fromLeft = Math.random() > 0.5
  glints.push({
    x: fromLeft ? -70 : Math.random() * W * 0.6,
    y: Math.random() * H * 0.3,
    vx: 2.4 + Math.random() * 2,
    vy: 1.4 + Math.random() * 1.2,
    life: 0,
    maxLife: 90 + Math.random() * 50,
    color: PAL[['gold', 'light', 'gold'][(Math.random() * 3) | 0]]
  })
}
function draw() {
  if (!ctx) return
  ctx.clearRect(0, 0, W, H)
  const now = performance.now() - t0
  // 中心暖金呼吸光晕
  const pulse = 0.85 + 0.15 * Math.sin(now / 1600)
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.5 * pulse)
  glow.addColorStop(0, 'rgba(201, 153, 47,0.075)')
  glow.addColorStop(0.42, 'rgba(138,43,30,0.05)')
  glow.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)
  drawTie()
  drawSweep()
  drawStreams()
  drawDust()
  drawGlints()
  raf = requestAnimationFrame(draw)
}
// 织锦金线网 + 交点呼吸
function drawTie() {
  ctx.strokeStyle = 'rgba(184, 134, 11,0.028)'
  ctx.lineWidth = 1
  const gs = 96
  ctx.beginPath()
  for (let gx = 0; gx <= W; gx += gs) {
    ctx.moveTo(gx, 0)
    ctx.lineTo(gx, H)
  }
  for (let gy = 0; gy <= H; gy += gs) {
    ctx.moveTo(0, gy)
    ctx.lineTo(W, gy)
  }
  ctx.stroke()
  for (const p of tiePts) {
    p.phase += p.speed
    const a = Math.max(0, 0.2 * Math.abs(Math.sin(p.phase)))
    ctx.fillStyle = `rgba(201, 153, 47,${a})`
    ctx.beginPath()
    ctx.arc(p.x, p.y, 1.1, 0, Math.PI * 2)
    ctx.fill()
  }
}
// 双色金气缓扫（金 + 赤金反向）
function drawSweep() {
  const span = Math.hypot(W, H)
  const angle = Math.atan2(H, W) * 0.55
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const t1 = ((performance.now() - t0) % 16000) / 16000
  const pos1 = t1 * (W + span * 1.2) - span * 0.6
  drawBeam(pos1, cos, sin, '232,199,102', 0.075, 190)
  const t2 = (((performance.now() - t0) % 19000) / 19000 + 0.5) % 1
  const pos2 = t2 * (W + span * 1.2) - span * 0.6
  drawBeam(pos2, -cos, -sin, '184,35,47', 0.05, 160)
}
function drawBeam(pos, cos, sin, rgba, alpha, halfW) {
  const grad = ctx.createLinearGradient(
    cx + (pos - halfW) * cos,
    cy + (pos - halfW) * sin,
    cx + (pos + halfW) * cos,
    cy + (pos + halfW) * sin
  )
  grad.addColorStop(0, `rgba(${rgba},0)`)
  grad.addColorStop(0.5, `rgba(${rgba},${alpha})`)
  grad.addColorStop(1, `rgba(${rgba},0)`)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H)
}
// 金气横流（从中心向外扩散的柔光丝）
function drawStreams() {
  const maxR = Math.hypot(W, H) * 0.5
  for (const s of streams) {
    s.t += s.speed
    if (s.t >= 1) {
      s.t = 0
      s.ang = Math.random() * Math.PI * 2
      s.color = PAL[pick()]
      s.len = 0.05 + Math.random() * 0.08
    }
    const a = s.t
    const bx = Math.cos(s.ang) * maxR * Math.max(0, a - s.len) + cx
    const by = Math.sin(s.ang) * maxR * Math.max(0, a - s.len) + cy
    const ex = Math.cos(s.ang) * maxR * a + cx
    const ey = Math.sin(s.ang) * maxR * a + cy
    const alpha = Math.max(0, 1 - a) * 0.4
    ctx.strokeStyle = `rgba(${s.color.c},${alpha})`
    ctx.lineWidth = 1.6
    ctx.lineCap = 'round'
    ctx.shadowColor = s.color.hex
    ctx.shadowBlur = 8
    ctx.beginPath()
    ctx.moveTo(bx, by)
    ctx.lineTo(ex, ey)
    ctx.stroke()
    ctx.shadowBlur = 0
  }
}
// 金屑 + 织线
function drawDust() {
  for (const p of dust) {
    p.phase += p.speed
    p.sway += 0.006
    p.x += p.vx + Math.sin(p.sway) * 0.16
    p.y += p.vy
    if (p.y < -12) { p.y = H + 10; p.x = Math.random() * W }
    if (p.x < -12) p.x = W + 10
    if (p.x > W + 12) p.x = -10
    const tw = 0.62 + 0.38 * Math.sin(p.phase)
    ctx.fillStyle = `rgba(${p.color.c},${Math.max(0.06, Math.min(0.9, p.alpha * tw))})`
    ctx.shadowColor = p.color.hex
    ctx.shadowBlur = 7
    ctx.beginPath()
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
    ctx.fill()
    ctx.shadowBlur = 0
  }
  // 金屑之间的细金线（疏）
  ctx.lineWidth = 0.6
  for (let i = 0; i < dust.length; i++) {
    const a = dust[i]
    for (let j = i + 1; j < dust.length; j++) {
      const b = dust[j]
      const dx = a.x - b.x
      const dy = a.y - b.y
      const d2 = dx * dx + dy * dy
      if (d2 < 96 * 96) {
        const alpha = (1 - Math.sqrt(d2) / 96) * 0.12
        ctx.strokeStyle = `rgba(201, 153, 47,${alpha})`
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
        ctx.stroke()
      }
    }
  }
}
// 掠影金痕（少量）
function drawGlints() {
  if (Math.random() < 0.004) spawnGlint()
  for (let i = glints.length - 1; i >= 0; i--) {
    const m = glints[i]
    m.life++
    m.x += m.vx
    m.y += m.vy
    if (m.life >= m.maxLife || m.x > W + 90 || m.y > H + 90) {
      glints.splice(i, 1)
      continue
    }
    const fade = 1 - m.life / m.maxLife
    const tail = 20
    const grad = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * tail * 0.6, m.y - m.vy * tail * 0.6)
    grad.addColorStop(0, `rgba(${m.color.c},${0.7 * fade})`)
    grad.addColorStop(1, `rgba(${m.color.c},0)`)
    ctx.strokeStyle = grad
    ctx.lineWidth = 1.8
    ctx.lineCap = 'round'
    ctx.shadowColor = m.color.hex
    ctx.shadowBlur = 12
    ctx.beginPath()
    ctx.moveTo(m.x, m.y)
    ctx.lineTo(m.x - m.vx * tail * 0.6, m.y - m.vy * tail * 0.6)
    ctx.stroke()
    ctx.shadowBlur = 0
    ctx.fillStyle = `rgba(${m.color.c},${0.85 * fade})`
    ctx.shadowBlur = 10
    ctx.beginPath()
    ctx.arc(m.x, m.y, 1.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.shadowBlur = 0
  }
}
function onVisibility() {
  running = document.visibilityState === 'visible'
  if (running) {
    cancelAnimationFrame(raf)
    raf = requestAnimationFrame(draw)
  }
}
onMounted(() => {
  resize()
  window.addEventListener('resize', resize)
  document.addEventListener('visibilitychange', onVisibility)
  raf = requestAnimationFrame(draw)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  window.removeEventListener('resize', resize)
  document.removeEventListener('visibilitychange', onVisibility)
})
</script>
<style scoped>
.particle-bg {
  position: fixed;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
  background:
    radial-gradient(ellipse at 50% 18%, #fdf6e6 0%, #f5ead2 38%, #f5ecdb 68%, #ead9b8 100%);
}
/* 底图：铺满视口，动图照常播放 */
.bg-photo {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  display: block;
}
/* 柔纱：压在底图上，保证前景文字/卡片可读 */
.bg-scrim {
  position: absolute;
  inset: 0;
  background: var(--scrim, rgba(249, 242, 226, 0.6));
}
/* 有底图时，织金暗纹与祥云只当极轻的质感层 */
.particle-bg.has-photo .weave {
  opacity: 0.3;
}
.particle-bg.has-photo .cloud {
  opacity: 0.18;
}
.particle-bg.has-photo .vignette {
  background: radial-gradient(ellipse at center, transparent 42%, rgba(120, 92, 40, 0.22) 100%);
}
/* 织金暗纹：细密斜纹交叉 */
.weave {
  position: absolute;
  inset: 0;
  background-image:
    repeating-linear-gradient(45deg, rgba(138, 98, 8, 0.045) 0 1px, transparent 1px 13px),
    repeating-linear-gradient(-45deg, rgba(138, 98, 8, 0.045) 0 1px, transparent 1px 13px);
  opacity: 0.75;
}
/* 祥云雾团 */
.cloud {
  position: absolute;
  border-radius: 50%;
  filter: blur(90px);
  pointer-events: none;
  opacity: 0.3;
}
.c1 {
  width: 560px; height: 380px;
  top: -120px; left: -120px;
  background: radial-gradient(ellipse, rgba(201, 153, 47, 0.4), transparent 70%);
  animation: cloudDrift 46s ease-in-out infinite alternate;
}
.c2 {
  width: 620px; height: 420px;
  bottom: -160px; right: -140px;
  background: radial-gradient(ellipse, rgba(184, 35, 47, 0.4), transparent 70%);
  animation: cloudDrift 58s ease-in-out infinite alternate-reverse;
}
.c3 {
  width: 460px; height: 320px;
  top: 40%; left: 46%;
  background: radial-gradient(ellipse, rgba(138, 98, 8, 0.32), transparent 70%);
  animation: cloudDrift 38s ease-in-out infinite alternate;
}
@keyframes cloudDrift {
  0% { transform: translate(0, 0) scale(1); }
  100% { transform: translate(70px, -46px) scale(1.14); }
}
canvas {
  display: block;
  position: absolute;
  inset: 0;
}
/* 上下金气横带 */
.gold-band {
  position: absolute;
  left: 0; right: 0;
  height: 110px;
  pointer-events: none;
}
.gold-band.top {
  top: 0;
  background: linear-gradient(180deg, rgba(201, 153, 47, 0.11), rgba(138, 43, 30, 0.04), transparent);
  animation: bandBreathT 7s ease-in-out infinite;
}
.gold-band.bottom {
  bottom: 0;
  background: linear-gradient(0deg, rgba(184, 35, 47, 0.11), rgba(138, 98, 8, 0.04), transparent);
  animation: bandBreathB 8s ease-in-out infinite;
}
@keyframes bandBreathT {
  0%, 100% { opacity: 0.5; }
  50% { opacity: 1; }
}
@keyframes bandBreathB {
  0%, 100% { opacity: 0.45; }
  50% { opacity: 1; }
}
.vignette {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(ellipse at center, transparent 46%, rgba(168, 140, 92, 0.13) 100%);
}
</style>
