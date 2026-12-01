/* ============================================================
   主题切换 · 单一来源
   ------------------------------------------------------------
   三处入口共用：内页顶栏（Layout）、介绍页顶栏（Landing）、
   自在居主题卡（SceneStudio）。各写一份白名单迟早会不一致
   （已经发生过一次：main.js 认 glory、SceneStudio 认 glory 之外的都算 gold）。

   ⚠️ 主题名不能有脏值。dataset.theme 挂上一个不存在的名字时，
      两套主题的规则全不命中，页面会退回裸样式 —— 所以到处都过 IDS 白名单。
   ============================================================ */

import { ref } from 'vue'

export const THEMES = [
  { id: 'gold', name: '沉稳描金', desc: '米白纸底 · 描金细线' },
  { id: 'glory', name: '富丽亮金', desc: '暖金纸底 · 金气更盛' },
  { id: 'ink', name: '墨夜描金', desc: '深墨底 · 亮金 · 毛玻璃', dark: true }
]

export const DARK_ID = 'ink'

/* ⚠️ 系统主模式是「墨夜描金」。介绍页首屏是一整屏夜空，浅色纸底接在下面
   会像两个网站拼起来，所以新用户第一眼就该是深色。
   浅色两套仍可切换、仍是完整主题，只是不再是默认。 */
const DEFAULT_ID = 'ink'

const IDS = THEMES.map(t => t.id)
/* 进深色前用的是哪一套浅色。切回浅色时还原它 ——
   富丽亮金用户点了两下切换，不该被扔回沉稳描金。 */
const LIGHT_KEY = 'themeLight'

/* 响应式镜像：导航按钮的图标、自在居主题卡的高亮都读它。
   只读 dataset 是不行的 —— DOM 属性改了不会触发组件重渲染，
   按钮图标会一直停在「月亮」，点两次看着像坏了。 */
export const themeId = ref(DEFAULT_ID)

export function readTheme() {
  const v = document.documentElement.dataset.theme
  return IDS.includes(v) ? v : DEFAULT_ID
}

export function applyTheme(id) {
  const next = IDS.includes(id) ? id : DEFAULT_ID
  document.documentElement.dataset.theme = next
  themeId.value = next
  try {
    localStorage.setItem('theme', next)
  } catch (e) { /* 隐私模式写不进去，当次仍然生效 */ }
  return next
}

export function isDark(id) {
  return (id || readTheme()) === DARK_ID
}

/** 启动时按 localStorage 挂上主题。必须在挂载前调用，否则首帧会是默认浅色再闪一下 */
export function initTheme() {
  let saved = null
  try { saved = localStorage.getItem('theme') } catch (e) { /* 无痕模式 */ }
  return applyTheme(IDS.includes(saved) ? saved : DEFAULT_ID)
}

/** 深 ⇄ 浅。返回切换后的主题 id */
export function toggleDark() {
  const cur = readTheme()
  if (cur === DARK_ID) {
    let back = 'gold'
    try { back = localStorage.getItem(LIGHT_KEY) || 'gold' } catch (e) { /* */ }
    if (!IDS.includes(back) || back === DARK_ID) back = 'gold'
    return applyTheme(back)
  }
  try { localStorage.setItem(LIGHT_KEY, cur) } catch (e) { /* */ }
  return applyTheme(DARK_ID)
}

export function themeName(id) {
  const t = THEMES.find(x => x.id === (id || readTheme()))
  return t ? t.name : '墨夜描金'
}
