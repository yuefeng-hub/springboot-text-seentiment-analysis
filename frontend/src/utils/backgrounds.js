/**
 * 背景布景注册表
 * ------------------------------------------------------------
 * 全站背景分两类：
 *   1) 内置布景（BUILTIN_BACKGROUNDS）：随应用打包，每张自带专属「柔纱」，
 *      柔纱用来压亮度/统一色调，保证前景 UI 可读。
 *   2) 用户自定义布景：存在 localStorage（personalStore.prefs.bgCustom），
 *      柔纱统一用米白、浓度由用户调节（bgScrim）。
 *
 * 调用方只需 resolveBackground(store.prefs) 拿到 { src, scrim, name } 直接喂给
 * <ParticleBackground :image :scrim>，不用关心是内置还是自定义。
 *
 * ⚠️ 柔纱从 2026-11-12 起是**结构化**的（主色 + 三段透明度 + 出厂浓度 base），
 *    不再是写死的一行 linear-gradient。原因是浓淡滑块要对每幅布景都有效：
 *    字符串没法按比例调，只能整体换一份；结构化之后 pct/base 一乘就得到新的一行。
 */
import sakura from '../assets/app-bg.gif'
import petal from '../assets/bg-petal.webp'
import sky from '../assets/bg-sky.webp'
import skyThumb from '../assets/bg-sky-thumb.jpg'

/** 自定义背景在 prefs.bgKey 里的保留值 */
export const CUSTOM_BG_KEY = 'custom'

export const BUILTIN_BACKGROUNDS = [
  {
    id: 'sakura',
    name: '樱枝',
    sub: '落樱纷飞 · 静中观心',
    src: sakura,
    // 米白半透：把粉樱压成背景里的淡霞
    scrim: { tint: [251, 245, 233], stops: [[0, 0.56], [40, 0.44], [100, 0.6]], base: 56 },
    // 深色主题：白纱压深色实拍必然是灰的，换成暗紫纱把粉樱压成暮色
    darkScrim: { tint: [26, 16, 36], stops: [[0, 0.64], [40, 0.48], [100, 0.6]], base: 60 },
    // 登录页用暗紫柔纱：把明艳的樱花压成暮色，浅色卡片才浮得起来
    loginScrim:
      'linear-gradient(180deg, rgba(30, 18, 40, 0.62) 0%, rgba(24, 15, 36, 0.44) 42%, rgba(54, 28, 32, 0.58) 100%)'
  },
  {
    id: 'petal',
    name: '花径',
    sub: '繁花满径 · 心之所往',
    src: petal,
    // 这张底色更艳，柔纱留得更透一点，保住花径的红粉气
    scrim: { tint: [253, 247, 240], stops: [[0, 0.42], [42, 0.32], [100, 0.5]], base: 42 },
    darkScrim: { tint: [30, 16, 28], stops: [[0, 0.6], [42, 0.44], [100, 0.56]], base: 56 },
    loginScrim:
      'linear-gradient(180deg, rgba(34, 16, 30, 0.6) 0%, rgba(27, 14, 28, 0.42) 42%, rgba(58, 26, 28, 0.56) 100%)'
  },
  {
    id: 'sky',
    name: '夜空',
    sub: '云海流虹 · 星野长明',
    // 介绍页首屏那张 10MB 动图的「内页版」：720 宽 / 50 帧 / 800KB。
    // 全屏铺开本来就吃不到原画质，抽帧到 11fps 换下来的体积更值。
    src: sky,
    // ⚠️ 布景画廊与切换菜单一律用静帧缩略图。它们对每个布景都有一张 <img>，
    //    直接把 src 塞进去等于打开一次菜单就白下 800KB 动图。
    thumb: skyThumb,
    // 浅色主题：夜空本身是高对比的深色画面，白纱得压到 0.8 往上，
    // 否则深墨正文落在云层暗部上读不清（--panel 只有 0.95 的遮挡力）。
    // 但别压成 0.9 的纯白 —— 切换底图时用户得看得出来换的是哪张。
    scrim: { tint: [243, 247, 253], stops: [[0, 0.87], [44, 0.8], [100, 0.88]], base: 88 },
    // 深色主题（默认）：反过来，夜空就是底色本身，只需轻轻压一档把亮度收住，
    // 免得最亮的云顶盖过前景的描金标题。米白纱在这里会把整页糊成灰雾。
    darkScrim: { tint: [9, 12, 20], stops: [[0, 0.46], [46, 0.28], [100, 0.52]], base: 52 },
    // 登录页本来就是暗封面，只要一层薄纱压高光，底部带一点暖色收口
    loginScrim:
      'linear-gradient(180deg, rgba(6, 10, 22, 0.36) 0%, rgba(5, 9, 18, 0.18) 46%, rgba(22, 13, 22, 0.46) 100%)'
  }
]

/* 内页「纸色」：浅色主题退位纱必须够实（照片透上来就脏），所以「换底图看得出来变了」
   不能靠照片透明度，得让纸本身带上这张图的色调 —— 换樱枝是微粉、换花径是暖玫瑰、
   换夜空是冷蓝。这样纸面依旧干净，但用户一眼知道换过了。 */
const PAPER_TINT = {
  /* 2026-11-18：从「洋红粉」（253,234,241 / B>G 会显出发灰的藕紫）
     改成「暖米白 + 一点樱粉」（R>G>B）。
     日间整页原先是一片低饱和的粉雾，和夜间的深蓝星空完全不是一个语汇；
     纸色回到宣纸的暖白之后，描金标题才立得住。
     ⚠️ 三色要保住互相之间的差值（纸色是浅色主题下「换底图看得出来」的唯一信号，
        纱已经压到 0.90~0.96，照片基本不参与）：樱枝微粉 / 花径偏金 / 夜空冷蓝。 */
  sakura: [253, 238, 232],
  petal: [253, 247, 220],
  sky: [236, 242, 251]
}
const PAPER_TINT_DEFAULT = [252, 242, 230]
const tintCssOf = (id) => (PAPER_TINT[id] || PAPER_TINT_DEFAULT).join(', ')

/** 自定义背景的默认柔纱浓度 */
export const DEFAULT_CUSTOM_SCRIM = 0.55

/** 自定义背景在登录页用的暗色柔纱（保持封面那种夜樱般的戏剧感） */
export const LOGIN_CUSTOM_SCRIM =
  'linear-gradient(180deg, rgba(34, 22, 52, 0.56) 0%, rgba(26, 17, 42, 0.38) 42%, rgba(52, 28, 34, 0.52) 100%)'

/** 浓淡滑块的范围（百分比）。上限不到 100：全不透明就只剩一张纯色板了。 */
export const SCRIM_MIN = 0
export const SCRIM_MAX = 92

const clampA = (n) => Math.max(0, Math.min(0.95, n))
const f3 = (n) => clampA(n).toFixed(3)

/**
 * 取某幅布景在某个主题下的柔纱规格。
 * 深色主题优先 darkScrim，没配的回落浅色那份（自定义背景另走 customScrim）。
 */
export function scrimSpecOf(bg, dark) {
  if (!bg) return null
  return (dark && bg.darkScrim) || bg.scrim || null
}

/** 出厂浓度：滑块的默认落点，也是「浓淡」百分比的基准 */
export function defaultScrimPct(bg, dark) {
  const spec = scrimSpecOf(bg, dark)
  return spec && Number.isFinite(spec.base) ? spec.base : 55
}

/**
 * 把柔纱规格 + 浓度渲染成一行 linear-gradient。
 * k = pct / base：出厂值原样，往上加浓、往下变透，三个停靠点等比缩放。
 */
export function renderScrim(spec, pct) {
  if (!spec) return 'transparent'
  const base = Number.isFinite(spec.base) && spec.base > 0 ? spec.base : 55
  const k = Math.max(0, Number(pct) || 0) / base
  const [r, g, b] = spec.tint
  const stops = spec.stops.map(([pos, a]) => `rgba(${r}, ${g}, ${b}, ${f3(a * k)}) ${pos}%`)
  return `linear-gradient(180deg, ${stops.join(', ')})`
}

/**
 * 用户给这幅布景调过的浓度（百分比）；没调过就返回 null。
 * 键带场景后缀：同一幅图在深色下配的是暗纱、浅色下配的是白纱，
 * 共用一个数字会在切主题时把另一种纱拧到全黑或全白。
 */
export function savedScrimPct(prefs, id, dark) {
  const m = prefs && prefs.bgScrims
  if (!m || !id) return null
  const v = m[id + (dark ? ':d' : ':l')]
  return Number.isFinite(v) ? v : null
}

/** 实际使用的浓度：用户调过的优先，否则出厂值 */
export function scrimPctOf(prefs, bg, dark) {
  const saved = savedScrimPct(prefs, bg && bg.id, dark)
  return saved == null ? defaultScrimPct(bg, dark) : saved
}

export function findBackground(id) {
  return BUILTIN_BACKGROUNDS.find((b) => b.id === id) || null
}

/** 用户是否从未主动选过布景（用于"登录页保持夜樱"这条兼容规则） */
export function isBackgroundUnset(prefs) {
  return !prefs || !prefs.bgKey
}

/** 自定义背景的柔纱：米白渐变，浓度可调（0 ~ 0.9） */
export function customScrim(alpha) {
  const a = Math.max(0, Math.min(0.92, Number(alpha)))
  const f = (n) => Math.max(0, Math.min(0.95, n)).toFixed(3)
  return (
    `linear-gradient(180deg, rgba(252, 246, 236, ${f(a + 0.06)}) 0%, ` +
    `rgba(251, 244, 234, ${f(a - 0.1)}) 42%, ` +
    `rgba(249, 238, 228, ${f(a + 0.08)}) 100%)`
  )
}

/**
 * 由偏好解析出当前应当使用的背景。
 *
 * 注意柔纱是**分场景**的：同一张图放在内页（宣纸浅色 UI）和登录页（暗色封面）需要
 * 完全不同的柔纱，所以内置布景各带 `scrim`（内页浅色）与 `loginScrim`（登录页），
 * 深色主题另用 `darkScrim`。
 *
 * @param {object} prefs personalStore.prefs
 * @param {'app'|'login'} context 使用场景
 * @param {{dark?:boolean}} opts 深色主题改用 darkScrim（默认主题就是墨夜，别再传漏了）
 * @returns {{ id:string, name:string, sub:string, src:string, scrim:string, pct:number, custom:boolean }}
 */
export function resolveBackground(prefs, context = 'app', opts = {}) {
  const p = prefs || {}
  const isLogin = context === 'login'
  const dark = !!opts.dark

  if (p.bgKey === CUSTOM_BG_KEY && p.bgCustom) {
    // 自定义图的浓淡仍存在 bgScrim（0~1），滑块展示时换成百分比
    const alpha = p.bgScrim != null ? p.bgScrim : DEFAULT_CUSTOM_SCRIM
    return {
      id: CUSTOM_BG_KEY,
      name: '自定义',
      sub: '我自己的布景',
      src: p.bgCustom,
      scrim: isLogin ? LOGIN_CUSTOM_SCRIM : customScrim(alpha),
      pct: Math.round(alpha * 100),
      // 登录页的柔纱是写死的一行，滑块对它无效 —— 拿这个标记在 UI 上说清楚
      pctAdjustable: !isLogin,
      custom: true,
      tintCss: PAPER_TINT_DEFAULT.join(', ')
    }
  }

  const b = findBackground(p.bgKey) || BUILTIN_BACKGROUNDS[0]
  // 深色主题下取 darkScrim：同一张布景在墨底上只需要轻压，
  // 套用浅色那份米白纱会把整页糊成灰雾（白纱压在深色底上必然是灰的）。
  const pct = scrimPctOf(p, b, dark)
  const scrim = isLogin
    ? b.loginScrim || LOGIN_CUSTOM_SCRIM
    : renderScrim(scrimSpecOf(b, dark), pct)
  return { ...b, scrim, pct, pctAdjustable: !isLogin, custom: false, tintCss: tintCssOf(b.id) }
}

/**
 * 把用户选的图片压成适合当背景的 dataURL（默认最长边 1920 / JPEG 0.82）。
 * 全屏铺开没必要存原图，否则 localStorage 秒满。
 */
export function fileToBackground(file, maxW = 1920, quality = 0.82) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) return reject(new Error('请选择图片文件'))
    if (file.size > 12 * 1024 * 1024) return reject(new Error('图片请小于 12MB'))
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('读取图片失败'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('图片解析失败'))
      img.onload = () => {
        try {
          const ratio = Math.min(1, maxW / img.width)
          const w = Math.max(1, Math.round(img.width * ratio))
          const h = Math.max(1, Math.round(img.height * ratio))
          const canvas = document.createElement('canvas')
          canvas.width = w
          canvas.height = h
          const ctx = canvas.getContext('2d')
          ctx.fillStyle = '#f9f2e2' // 透明图转 JPEG 会变黑底，先铺纸色
          ctx.fillRect(0, 0, w, h)
          ctx.imageSmoothingQuality = 'high'
          ctx.drawImage(img, 0, 0, w, h)
          resolve(canvas.toDataURL('image/jpeg', quality))
        } catch (e) {
          reject(new Error('图片处理失败'))
        }
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}
