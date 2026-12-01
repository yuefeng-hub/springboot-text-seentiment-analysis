<script setup>
/**
 * 3D 手机渲染 —— 纯 three.js 几何体搭建，不依赖外部 glb
 * ---------------------------------------------------------------
 * 为什么手搓而不是加载模型：模型文件动辄几 MB，答辩现场要能离线打开；
 * 而手机外形规则，用 RoundedBoxGeometry 拼出来反射质量反而更可控。
 *
 * 屏幕内容用 Canvas 2D 现画（不是截图），文字清晰、随时能改数据。
 *
 * 交互：pointer 拖拽旋转 + 松手阻尼回弹 + 空闲自转。
 * 只在滚动到视口内时才 true 初始化（见 <template> 的 v-show + 父组件开关），
 * 避免首屏白下 three 的体积。
 */
import { ref, onMounted, onBeforeUnmount } from 'vue'

const props = defineProps({
  /** 高处 1.35 倍：屏幕里那一屏的判定结果 */
  score: { type: Number, default: 0.86 }
})

// 降级时告诉父级，好把「拖动旋转」那行提示换掉
const emit = defineEmits(['fallback'])

const host = ref(null)
const dragging = ref(false)
const inited = ref(false)
const failed = ref('')
/** WebGL 不可用时用这张静态屏幕图兜底 —— 和三维版共用同一个绘制函数，画面一致 */
const fallbackImg = ref('')

let THREE = null
let renderer = null
let scene = null
let camera = null
let phone = null
let raf = 0
let ro = null
let disposed = false

// 目标旋转 / 当前旋转（弧度）：x 轴俯仰、y 轴水平
const rot = { tx: -0.15, ty: 0.2, x: -0.15, y: 0.2, vx: 0, vy: 0 }
let lastPointer = null

/* ---------------- 屏幕贴图：一屏真实的分析界面 ---------------- */
function paintScreen () {
  const W = 720
  const H = 1548
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')

  // 底色：比机身再深一档，屏幕才「陷」进去
  g.fillStyle = '#08090a'
  g.fillRect(0, 0, W, H)

  // 顶部柔光
  const halo = g.createRadialGradient(W * 0.5, -H * 0.05, 0, W * 0.5, -H * 0.05, H * 0.62)
  halo.addColorStop(0, 'rgba(217,178,90,0.30)')
  halo.addColorStop(0.55, 'rgba(120,96,40,0.06)')
  halo.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = halo
  g.fillRect(0, 0, W, H * 0.62)

  const SANS = '"PingFang SC","Microsoft YaHei",system-ui,sans-serif'
  const MONO = 'ui-monospace,"Cascadia Code",Consolas,monospace'

  /* 状态栏 */
  g.fillStyle = 'rgba(232,230,224,0.55)'
  g.font = `500 22px ${MONO}`
  g.textAlign = 'left'
  g.fillText('9:41', 44, 62)
  g.textAlign = 'right'
  g.fillText('▮▮▮  ⌁  86', W - 44, 62)
  g.textAlign = 'left'

  /* 胶囊标题栏 */
  g.fillStyle = 'rgba(255,255,255,0.045)'
  roundRect(g, 34, 96, W - 68, 92, 24)
  g.fill()
  g.strokeStyle = 'rgba(255,255,255,0.07)'
  g.lineWidth = 1.5
  g.stroke()
  g.fillStyle = '#e8e6e0'
  g.font = `600 30px ${SANS}`
  g.fillText('析言台', 62, 154)
  g.fillStyle = 'rgba(217,178,90,0.95)'
  g.font = `400 19px ${MONO}`
  g.textAlign = 'right'
  g.fillText('ANALYZE', W - 62, 152)
  g.textAlign = 'left'

  /* 输入文本卡 */
  g.fillStyle = 'rgba(255,255,255,0.038)'
  roundRect(g, 34, 216, W - 68, 250, 26)
  g.fill()
  g.strokeStyle = 'rgba(255,255,255,0.06)'
  g.stroke()
  g.fillStyle = 'rgba(232,230,224,0.86)'
  g.font = `400 27px ${SANS}`
  const lines = ['手机做工很扎实，系统流畅，拍照也', '比想象中好，唯一的遗憾是续航一般。']
  lines.forEach((t, i) => g.fillText(t, 62, 282 + i * 44))
  g.fillStyle = 'rgba(232,230,224,0.34)'
  g.font = `400 20px ${MONO}`
  g.fillText('商品分析 · 共 38 字', 62, 400)

  /* 结果卡：大分数 */
  const cardY = 496
  const cardH = 470
  const grad = g.createLinearGradient(34, cardY, W - 34, cardY + cardH)
  grad.addColorStop(0, 'rgba(217,178,90,0.16)')
  grad.addColorStop(0.55, 'rgba(217,178,90,0.045)')
  grad.addColorStop(1, 'rgba(79,191,149,0.05)')
  g.fillStyle = grad
  roundRect(g, 34, cardY, W - 68, cardH, 30)
  g.fill()
  g.strokeStyle = 'rgba(217,178,90,0.28)'
  g.lineWidth = 1.5
  g.stroke()

  g.fillStyle = 'rgba(232,230,224,0.42)'
  g.font = `400 19px ${MONO}`
  g.fillText('RESULT / 判定', 66, cardY + 52)

  g.fillStyle = '#e6c860'
  g.font = `700 132px ${SANS}`
  g.fillText('正向', 62, cardY + 196)

  g.fillStyle = 'rgba(232,230,224,0.5)'
  g.font = `400 24px ${SANS}`
  g.fillText('整体倾向 · 褒贬交织，褒为主', 66, cardY + 242)

  // 置信度条
  const barY = cardY + 300
  g.fillStyle = 'rgba(255,255,255,0.08)'
  roundRect(g, 66, barY, W - 200, 14, 7)
  g.fill()
  const p = 0.86
  const bg = g.createLinearGradient(66, 0, 66 + (W - 200) * p, 0)
  bg.addColorStop(0, '#4fbf95')
  bg.addColorStop(1, '#e6c860')
  g.fillStyle = bg
  roundRect(g, 66, barY, (W - 200) * p, 14, 7)
  g.fill()
  g.fillStyle = 'rgba(232,230,224,0.6)'
  g.font = `500 21px ${MONO}`
  g.textAlign = 'right'
  g.fillText('0.86', W - 66, barY + 16)
  g.textAlign = 'left'

  // 拆分：褒 / 贬 / 否定 —— 与页面正文那句示例严格对齐（3 / 2 / 0）
  const cols = [
    { k: '正向词', v: '3', c: '#4fbf95' },
    { k: '负向词', v: '2', c: '#d9736b' },
    { k: '否定', v: '0', c: '#8f8c85' }
  ]
  cols.forEach((it, i) => {
    const x = 66 + i * 210
    g.fillStyle = it.c
    g.font = `700 40px ${MONO}`
    g.fillText(it.v, x, cardY + 400)
    g.fillStyle = 'rgba(232,230,224,0.4)'
    g.font = `400 19px ${SANS}`
    g.fillText(it.k, x, cardY + 430)
  })

  /* 命中词 chips */
  g.fillStyle = 'rgba(232,230,224,0.34)'
  g.font = `400 19px ${MONO}`
  g.fillText('MATCHED / 命中词', 36, 1024)

  const chips = [
    ['扎实', '#4fbf95'], ['流畅', '#4fbf95'], ['比想象中好', '#4fbf95'],
    ['遗憾', '#d9736b'], ['一般', '#d9736b']
  ]
  let cx = 36
  let cy = 1052
  chips.forEach(([t, col]) => {
    g.font = `500 23px ${SANS}`
    const w = g.measureText(t).width + 40
    if (cx + w > W - 36) { cx = 36; cy += 62 }
    g.fillStyle = 'rgba(255,255,255,0.05)'
    roundRect(g, cx, cy, w, 48, 24)
    g.fill()
    g.strokeStyle = col + '55'
    g.lineWidth = 1.2
    g.stroke()
    g.fillStyle = col
    g.fillText(t, cx + 20, cy + 33)
    cx += w + 12
  })

  /* 底部入口 */
  g.fillStyle = 'rgba(217,178,90,0.94)'
  roundRect(g, 34, 1236, W - 68, 96, 26)
  g.fill()
  g.fillStyle = '#0b0c0c'
  g.font = `700 30px ${SANS}`
  g.textAlign = 'center'
  g.fillText('再次分析', W / 2, 1298)
  g.textAlign = 'left'

  /* tab bar */
  g.fillStyle = 'rgba(255,255,255,0.03)'
  roundRect(g, 34, 1364, W - 68, 108, 30)
  g.fill()
  const tabs = ['分析', '对话', '存照', '察势']
  tabs.forEach((t, i) => {
    const x = 34 + (W - 68) / 4 * (i + 0.5)
    g.fillStyle = i === 0 ? '#e6c860' : 'rgba(232,230,224,0.28)'
    g.font = `500 22px ${SANS}`
    g.textAlign = 'center'
    g.fillText(t, x, 1420)
    g.beginPath()
    g.arc(x, 1440, 4, 0, Math.PI * 2)
    g.fill()
  })
  g.textAlign = 'left'

  // 底部小黑条（iPhone 那根）
  g.fillStyle = 'rgba(232,230,224,0.5)'
  roundRect(g, W / 2 - 90, H - 26, 180, 7, 4)
  g.fill()

  return c
}

function roundRect (g, x, y, w, h, r) {
  g.beginPath()
  g.moveTo(x + r, y)
  g.arcTo(x + w, y, x + w, y + h, r)
  g.arcTo(x + w, y + h, x, y + h, r)
  g.arcTo(x, y + h, x, y, r)
  g.arcTo(x, y, x + w, y, r)
  g.closePath()
}

/* ---------------- three 初始化 ---------------- */
async function init () {
  if (inited.value || disposed) return
  const el = host.value
  if (!el) return

  try {
    THREE = await import('three')
    const [{ RoundedBoxGeometry }, { RoomEnvironment }] = await Promise.all([
      import('three/examples/jsm/geometries/RoundedBoxGeometry.js'),
      import('three/examples/jsm/environments/RoomEnvironment.js')
    ])
    if (disposed) return

    const W = el.clientWidth || 560
    const H = el.clientHeight || 660

    scene = new THREE.Scene()

    camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 100)
    camera.position.set(0, 0.05, 9.4)

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(W, H)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05
    renderer.outputColorSpace = THREE.SRGBColorSpace
    el.appendChild(renderer.domElement)

    /* 环境反射：室内环境贴图，金属才有东西可反 */
    const pmrem = new THREE.PMREMGenerator(renderer)
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.06).texture
    scene.environment = envTex

    phone = new THREE.Group()
    phone.position.y = 0.02
    scene.add(phone)

    const BW = 1.52
    const BH = 3.16
    const BD = 0.20
    const R = 0.21

    // 金色中框：xy 比机身略大、z 比机身略薄 → 正面露出一圈细金边
    const frameMat = new THREE.MeshPhysicalMaterial({
      color: 0x9a7b34, metalness: 1, roughness: 0.22,
      clearcoat: 0.5, clearcoatRoughness: 0.2, envMapIntensity: 1.5
    })
    const frame = new THREE.Mesh(new RoundedBoxGeometry(BW + 0.045, BH + 0.045, BD - 0.04, 4, R + 0.02), frameMat)
    phone.add(frame)

    // 机身：深色玻璃 / 钛灰
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0x191a1d, metalness: 0.92, roughness: 0.3,
      clearcoat: 0.8, clearcoatRoughness: 0.22, envMapIntensity: 1.1
    })
    const body = new THREE.Mesh(new RoundedBoxGeometry(BW, BH, BD, 6, R), bodyMat)
    phone.add(body)

    // 背板（略哑一档，形成两段质感）
    const backMat = new THREE.MeshPhysicalMaterial({
      color: 0x121316, metalness: 0.55, roughness: 0.55, envMapIntensity: 0.7
    })
    const back = new THREE.Mesh(new RoundedBoxGeometry(BW - 0.05, BH - 0.05, 0.015, 4, R - 0.02), backMat)
    back.position.z = -BD / 2 - 0.004
    phone.add(back)

    // 摄像头模组
    const camGroup = new THREE.Group()
    const camPlate = new THREE.Mesh(
      new RoundedBoxGeometry(0.52, 0.52, 0.05, 3, 0.12),
      new THREE.MeshPhysicalMaterial({ color: 0x141518, metalness: 0.9, roughness: 0.28, envMapIntensity: 1.1 })
    )
    camGroup.add(camPlate)
    ;[[-0.115, 0.115], [0.115, -0.115]].forEach(([x, y], i) => {
      const lensRing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.088, 0.088, 0.045, 32),
        new THREE.MeshPhysicalMaterial({ color: 0x807048, metalness: 1, roughness: 0.18, envMapIntensity: 1.6 })
      )
      lensRing.rotation.x = Math.PI / 2
      lensRing.position.set(x, y, 0.03)
      camGroup.add(lensRing)
      const lens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.062, 0.062, 0.02, 32),
        new THREE.MeshPhysicalMaterial({ color: 0x05060a, metalness: 0.2, roughness: 0.05, envMapIntensity: 2.2 })
      )
      lens.rotation.x = Math.PI / 2
      lens.position.set(x, y, 0.048)
      camGroup.add(lens)
    })
    camGroup.position.set(-BW / 2 + 0.42, BH / 2 - 0.46, -BD / 2 - 0.02)
    camGroup.rotation.y = Math.PI
    phone.add(camGroup)

    // 侧键
    const btnMat = new THREE.MeshPhysicalMaterial({ color: 0x8c7440, metalness: 1, roughness: 0.25, envMapIntensity: 1.5 })
    const mkBtn = (h, y) => {
      const b = new THREE.Mesh(new RoundedBoxGeometry(0.03, h, 0.07, 3, 0.014), btnMat)
      b.position.set(BW / 2 + 0.012, y, 0)
      phone.add(b)
    }
    mkBtn(0.42, 0.62)
    mkBtn(0.26, 0.06)
    const mkBtnL = (h, y) => {
      const b = new THREE.Mesh(new RoundedBoxGeometry(0.03, h, 0.07, 3, 0.014), btnMat)
      b.position.set(-BW / 2 - 0.012, y, 0)
      phone.add(b)
    }
    mkBtnL(0.16, 0.9)

    /* 屏幕：黑底 + canvas 贴图 + 一层玻璃高光
       ⚠️ 三层必须拉开 z，间距不能小于 0.004。
       原先 screenBase 前表面 = 0.094 + 0.015 = 0.109，屏幕平面也在 BD/2+0.009 = 0.109，
       两者**精确共面** → 深度值相同，相机一转就整片闪（z-fighting）。
       现在：底盘前沿 0.105 / 屏幕 0.112 / 玻璃后沿 0.122，各留 7~10mm 等效间隙。 */
    const screenBase = new THREE.Mesh(
      new RoundedBoxGeometry(BW - 0.11, BH - 0.13, 0.03, 4, R - 0.035),
      new THREE.MeshPhysicalMaterial({ color: 0x050608, metalness: 0.1, roughness: 0.35 })
    )
    screenBase.position.z = BD / 2 - 0.010
    phone.add(screenBase)

    const tex = new THREE.CanvasTexture(paintScreen())
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy()

    // 屏幕用 Basic 材质 + toneMapped:false：屏幕是自发光的，
    // 不该被场景灯光和 ACES 色调映射再提亮一遍 —— 用 Physical 会整片过曝成白板。
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(BW - 0.16, BH - 0.17),
      new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })
    )
    screen.position.z = BD / 2 + 0.012
    phone.add(screen)

    // 玻璃面：极淡反光，让屏幕有「盖了一层玻璃」的层次
    const glass = new THREE.Mesh(
      new RoundedBoxGeometry(BW - 0.08, BH - 0.10, 0.008, 3, R - 0.03),
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff, metalness: 0, roughness: 0.03,
        transparent: true, opacity: 0.06, envMapIntensity: 1.6,
        clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false
      })
    )
    glass.position.z = BD / 2 + 0.026
    phone.add(glass)

    /* 灯光 */
    scene.add(new THREE.AmbientLight(0xffffff, 0.55))
    const key = new THREE.DirectionalLight(0xffffff, 3.4)
    key.position.set(3.2, 5, 6)
    scene.add(key)
    const rim = new THREE.DirectionalLight(0xffd98a, 3.0)
    rim.position.set(-4.2, -1.6, 3.2)
    scene.add(rim)
    const rim2 = new THREE.DirectionalLight(0xa9c6ff, 1.6)
    rim2.position.set(3.4, -3.4, -2.6)
    scene.add(rim2)

    phone.rotation.set(rot.x, rot.y, 0)
    inited.value = true
    tick()

    ro = new ResizeObserver(() => {
      if (!renderer || !host.value) return
      const w = host.value.clientWidth
      const h = host.value.clientHeight
      if (!w || !h) return
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    })
    ro.observe(el)
  } catch (e) {
    // 降级：机房禁用 WebGL / 老显卡驱动 / 远程桌面 都会走到这里。
    // 不留一行技术报错，直接换成静态手机 —— 画面来自同一个 paintScreen()，
    // 除了不能拖拽，看起来和三维版一致。
    failed.value = String(e && e.message ? e.message : e)
    emit('fallback')
    try {
      fallbackImg.value = paintScreen().toDataURL('image/png')
    } catch (_) { /* 连 2D 都拿不到就只留提示文案 */ }
  }
}

/* ---------------- 动画循环 ---------------- */
let prev = 0
/** 空闲摆动幅度：松手后从 0 平滑涨到目标值，避免手一停就跳一下 */
let swayAmp = 0
function tick (now) {
  if (disposed) return
  raf = requestAnimationFrame(tick)
  const t = (now || 0) / 1000
  const dt = prev ? Math.min(t - prev, 0.05) : 0.016
  prev = t

  if (!dragging.value) {
    // 阻尼回到目标角度（目标角只由用户拖拽决定）
    rot.x += (rot.tx - rot.x) * Math.min(1, dt * 4)
    rot.y += (rot.ty - rot.y) * Math.min(1, dt * 4)
  } else {
    rot.x += (rot.tx - rot.x) * Math.min(1, dt * 14)
    rot.y += (rot.ty - rot.y) * Math.min(1, dt * 14)
  }

  // 限制俯仰，避免翻过头
  rot.x = Math.max(-0.85, Math.min(0.85, rot.x))

  /* 空闲摆动：原来是 rot.ty += dt * 0.055 的无限累加，转满一圈要 114 秒，
     手机最终会整个转到背面去、屏幕消失 —— 看上去就是「屏幕闪来闪去」。
     改成在固定角度上来回摆 ±0.11rad（约 ±6°），正面永远朝观众。 */
  swayAmp += ((dragging.value ? 0 : 0.11) - swayAmp) * Math.min(1, dt * 2.2)
  const sway = Math.sin(t * 0.34) * swayAmp

  if (phone) {
    phone.rotation.y = rot.y + sway
    phone.rotation.x = rot.x
    // 轻微呼吸浮动
    phone.position.y = 0.02 + Math.sin(t * 0.9) * 0.022
    // 极轻的侧倾（原来 0.012 幅度太大，会跟着摆动一起显得「晃」）
    phone.rotation.z = Math.sin(t * 0.5) * 0.005
  }
  if (renderer && scene && camera) renderer.render(scene, camera)
}

/* ---------------- 拖拽 ---------------- */
function onDown (e) {
  dragging.value = true
  lastPointer = { x: e.clientX, y: e.clientY }
  host.value?.setPointerCapture?.(e.pointerId)
}
function onMove (e) {
  if (!dragging.value || !lastPointer) return
  const dx = e.clientX - lastPointer.x
  const dy = e.clientY - lastPointer.y
  lastPointer = { x: e.clientX, y: e.clientY }
  rot.ty += dx * 0.0075
  rot.tx += dy * 0.006
  rot.tx = Math.max(-0.85, Math.min(0.85, rot.tx))
}
function onUp (e) {
  dragging.value = false
  lastPointer = null
  host.value?.releasePointerCapture?.(e.pointerId)
}

onMounted(() => {
  // 攒一帧再初始化，保证容器已经有尺寸
  requestAnimationFrame(init)
})

onBeforeUnmount(() => {
  disposed = true
  cancelAnimationFrame(raf)
  try { ro?.disconnect() } catch {}
  if (renderer) {
    renderer.dispose()
    try { scene?.traverse(o => { o.geometry?.dispose?.(); if (o.material) { Array.isArray(o.material) ? o.material.forEach(m => m.dispose()) : o.material.dispose() } }) } catch {}
    renderer.domElement?.remove()
  }
  renderer = null; scene = null; camera = null; phone = null
})

defineExpose({ inited, failed })
</script>

<template>
  <div
    ref="host"
    class="phone3d"
    :class="{ 'is-drag': dragging }"
    @pointerdown="onDown"
    @pointermove="onMove"
    @pointerup="onUp"
    @pointercancel="onUp"
    @pointerleave="onUp"
  >
    <div class="p3d-glow" aria-hidden="true"></div>
    <div v-if="!inited && !failed" class="p3d-boot">
      <span class="boot-ring"></span>
      <span class="boot-t">正在构建三维模型</span>
      <span class="boot-s">加载完成后可拖动旋转</span>
    </div>

    <!-- WebGL 不可用：静止的 CSS 手机，屏幕仍是同一张实时绘制图 -->
    <div v-if="failed" class="p3d-fallback">
      <div class="fb-phone">
        <div class="fb-screen">
          <img v-if="fallbackImg" :src="fallbackImg" alt="情感分析界面预览" />
        </div>
        <span class="fb-gloss" aria-hidden="true"></span>
      </div>
      <p class="fb-tip">
        <span class="fb-dot"></span>
        <span>当前环境未启用 WebGL，已切换为静态预览<br>换用支持 WebGL 的浏览器即可拖动旋转</span>
      </p>
    </div>
  </div>
</template>

<style scoped>
.phone3d {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 420px;
  cursor: grab;
  touch-action: pan-y;
  user-select: none;
}
.phone3d.is-drag { cursor: grabbing; }
.phone3d :deep(canvas) { display: block; position: relative; z-index: 1; }

/* 背后暖光，给金属边缘一点环境色 */
.p3d-glow {
  position: absolute;
  inset: 6% 12% 4%;
  border-radius: 50%;
  background:
    radial-gradient(60% 50% at 50% 46%, rgba(217, 178, 90, 0.20), transparent 70%),
    radial-gradient(50% 44% at 66% 62%, rgba(120, 150, 190, 0.14), transparent 72%);
  filter: blur(46px);
  pointer-events: none;
}

.p3d-boot {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  pointer-events: none;
}
.boot-ring {
  width: 26px; height: 26px;
  border: 1.5px solid rgba(230, 200, 96, 0.28);
  border-top-color: #e6c860;
  border-radius: 50%;
  animation: bootspin 0.9s linear infinite;
}
@keyframes bootspin { to { transform: rotate(360deg); } }
.boot-t { font-size: 13px; color: rgba(232, 230, 224, 0.62); letter-spacing: 0.18em; }
.boot-s { font-size: 11px; color: rgba(232, 230, 224, 0.3); letter-spacing: 0.1em; }

/* ---------- 降级：静止的 CSS 手机 ---------- */
.p3d-fallback {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 22px;
  padding: 24px;
}
.fb-phone {
  position: relative;
  width: 168px;
  aspect-ratio: 74 / 158;
  padding: 5px;
  border-radius: 26px;
  background: linear-gradient(155deg, #6d5a2c 0%, #2a2519 26%, #14150f 62%, #6d5a2c 100%);
  box-shadow:
    0 0 0 1px rgba(201, 162, 39, 0.6),
    0 30px 60px -22px rgba(0, 0, 0, 0.95),
    0 0 60px -10px rgba(201, 162, 39, 0.22),
    inset 0 1px 0 rgba(255, 255, 255, 0.18);
  transform: perspective(1000px) rotateY(-15deg) rotateX(3deg) rotateZ(-2deg);
  animation: fbFloat 6.5s ease-in-out infinite;
}
@keyframes fbFloat {
  50% {
    transform: perspective(1000px) rotateY(-11deg) rotateX(2deg) rotateZ(-1deg) translateY(-6px);
  }
}
.fb-screen {
  width: 100%;
  height: 100%;
  border-radius: 21px;
  overflow: hidden;
  background: #08090a;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.9);
}
.fb-screen img { display: block; width: 100%; height: 100%; object-fit: cover; }
.fb-gloss {
  position: absolute;
  inset: 5px;
  border-radius: 21px;
  background: linear-gradient(115deg, rgba(255, 255, 255, 0.13) 0 17%, transparent 33% 100%);
  pointer-events: none;
}
.fb-tip {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  max-width: 330px;
  text-align: left;
  font-size: 11px;
  line-height: 1.7;
  letter-spacing: 0.05em;
  color: rgba(232, 230, 224, 0.4);
}
.fb-dot { width: 5px; height: 5px; border-radius: 50%; background: #d9a441; flex: none; }

@media (prefers-reduced-motion: reduce) {
  .fb-phone { animation: none; }
}
</style>
