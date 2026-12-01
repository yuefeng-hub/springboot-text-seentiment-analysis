/**
 * 个人空间数据层
 * ------------------------------------------------------------
 * 全部数据存在浏览器 localStorage（key: sentiment_personal），不依赖后端。
 * 好处：用户对自己的数据有完全控制权 —— 随时增删改、可整体导出/导入。
 * 所有页面（个人页、顶栏头像）共享同一个 reactive 对象，改动实时同步。
 */
import { reactive, computed, watch } from 'vue'
import { CUSTOM_BG_KEY, DEFAULT_CUSTOM_SCRIM, BUILTIN_BACKGROUNDS } from './backgrounds'

export const STORAGE_KEY = 'sentiment_personal'
const SCHEMA_VERSION = 1

/* ---------------- 按用户隔离的存储键 ----------------
 * 自在居（日记/情事/头像/布景）原本全存在同一个 localStorage key 里，
 * 换账号登录看到的是同一份数据。现在 key 带用户名后缀：
 *   sentiment_personal            —— 未登录时的兜底
 *   sentiment_personal:<username> —— 每个账号各一份
 */
export function storageKeyFor(username) {
  return username ? `${STORAGE_KEY}:${username}` : STORAGE_KEY
}

/* ---------------- 头像预设（古风徽记，纯 CSS 渲染） ---------------- */
export const AVATAR_PRESETS = [
  { id: 'seal', char: '情', bg: 'linear-gradient(135deg, #c9302b, #8a1a22)', fg: '#fff6cf' },
  { id: 'moon', char: '月', bg: 'linear-gradient(135deg, #5d6a8f, #2c3654)', fg: '#f2e7cd' },
  { id: 'bamboo', char: '竹', bg: 'linear-gradient(135deg, #3f9e78, #2f6f63)', fg: '#f2fbf6' },
  { id: 'gold', char: '金', bg: 'linear-gradient(135deg, #c09a2c, #7d5a0c)', fg: '#fffbee' },
  { id: 'ink', char: '墨', bg: 'linear-gradient(135deg, #55524d, #221f1c)', fg: '#f2e7cd' },
  { id: 'cloud', char: '云', bg: 'linear-gradient(135deg, #8ea3c7, #4c5f85)', fg: '#fbfdff' },
  { id: 'plum', char: '梅', bg: 'linear-gradient(135deg, #d9455f, #9c1f36)', fg: '#fff2f4' },
  { id: 'jade', char: '玉', bg: 'linear-gradient(135deg, #9ed9c0, #3f9e78)', fg: '#0f3b2c' }
]

/* ---------------- 心情 / 情感选项 ---------------- */
export const MOODS = [
  { label: '欣喜', color: '#c09a2c' },
  { label: '平静', color: '#3f9e78' },
  { label: '思念', color: '#8e7cc3' },
  { label: '低落', color: '#5d7fa8' },
  { label: '烦躁', color: '#c9302b' },
  { label: '迷茫', color: '#7d6540' }
]

export const WEATHERS = ['晴', '多云', '阴', '雨', '雪', '风']

export const EMOTIONS = [
  { value: '正向', color: '#3f9e78' },
  { value: '负向', color: '#c9302b' },
  { value: '复杂', color: '#a8791a' }
]

export const SHARE_STYLES = [
  { id: 'plain', name: '素笺', desc: '米白宣纸 · 描金细边', paper: '#fffdf6', edge: '#c09a2c', text: '#43301a' },
  { id: 'vermilion', name: '朱笺', desc: '朱漆底 · 金线回纹', paper: '#8a1a22', edge: '#e6c860', text: '#fff3d6' },
  { id: 'jade', name: '青笺', desc: '青玉底 · 素白落款', paper: '#2f6f63', edge: '#cfeee0', text: '#f2fbf6' }
]

/* ---------------- 工具 ---------------- */
export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
}
export function today() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
export function fmtTime(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

/* ---------------- 初始状态 ---------------- */
function defaults() {
  return {
    version: SCHEMA_VERSION,
    profile: {
      nickname: '',
      signature: '且听风吟，且观己心',
      avatar: { type: 'preset', value: 'seal' },
      joinedAt: Date.now()
    },
    diaries: [],
    memories: [],
    shares: [],
    prefs: {
      diaryMood: '',
      shareStyle: 'plain',
      // ---- 背景布景 ----
      bgKey: '',         // 内置布景 id / 'custom'；空串 = 用户未选过（登录页保持夜樱）
      bgCustom: '',      // 自定义背景的 dataURL
      bgScrim: 0.55,     // 自定义背景的柔纱浓度
      // 每幅布景各自记住的浓淡（百分比 0~92）。
      // 键带场景后缀 `id:l` / `id:d`：同一张图在浅色主题配白纱、深色主题配暗纱，
      // 共用一个数字会让切主题时把另一种纱拧到全黑或全白。
      bgScrims: {}
    }
  }
}

function load() {
  const base = defaults()
  try {
    const key = storageKeyFor(storeUsername)
    let raw = localStorage.getItem(key)
    // 迁移：改造前所有账号共用 `sentiment_personal` 这个全局 key。
    // ⚠️ 这份旧数据是「无主」的共享数据，只能迁给**第一个**登录的账号，
    //    迁完立刻删掉全局 key —— 否则第二个账号登录时又会把同一份旧数据
    //    再拷一份过去，造成「换账号还是看到同一个自在居」的串号。
    if (!raw && storeUsername) {
      const legacy = localStorage.getItem(STORAGE_KEY)
      if (legacy) {
        localStorage.setItem(key, legacy)
        localStorage.removeItem(STORAGE_KEY)
        raw = legacy
      }
    }
    if (!raw) return base
    const data = JSON.parse(raw)
    if (!data || typeof data !== 'object') return base
    return {
      ...base,
      ...data,
      profile: {
        ...base.profile,
        ...(data.profile || {}),
        avatar: { ...base.profile.avatar, ...((data.profile && data.profile.avatar) || {}) }
      },
      prefs: { ...base.prefs, ...(data.prefs || {}) },
      diaries: Array.isArray(data.diaries) ? data.diaries : [],
      memories: Array.isArray(data.memories) ? data.memories : [],
      shares: Array.isArray(data.shares) ? data.shares : []
    }
  } catch (e) {
    console.warn('[personalStore] 本地数据解析失败，已重置为默认值', e)
    return base
  }
}

/* 当前数据归属的账号（null = 未登录，用兜底 key） */
let storeUsername = null
try {
  storeUsername = JSON.parse(localStorage.getItem('user') || 'null')?.username || null
} catch {
  storeUsername = null
}

export const store = reactive(load())

/* 防抖持久化 */
let saveTimer = null
watch(store, () => {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(storageKeyFor(storeUsername), JSON.stringify(store))
    } catch (e) {
      console.warn('[personalStore] 保存失败（可能是本地存储已满）', e)
    }
  }, 160)
}, { deep: true })

/* ---------------- 账号切换时重载数据 ----------------
 * 登录/登出后调用：把 store 的所有字段换成该账号名下的数据。
 * 必须在写入前调用，否则旧账号的数据会被防抖写进新账号的 key 里。
 */
export function reloadForUser(username) {
  storeUsername = username || null
  const next = load()
  // 逐字段替换，保持 store 这个 reactive 对象的引用不变（各组件已持有它）
  store.version = next.version
  store.profile = next.profile
  store.diaries = next.diaries
  store.memories = next.memories
  store.shares = next.shares
  store.prefs = next.prefs
}

/* ---------------- 头像 helpers ---------------- */
export function presetOf(avatar) {
  return AVATAR_PRESETS.find((p) => p.id === (avatar && avatar.value)) || AVATAR_PRESETS[0]
}
/** 图片头像返回 dataURL，预设头像返回 '' */
export function avatarSrc(avatar) {
  return avatar && avatar.type === 'image' && avatar.value ? avatar.value : ''
}
/** 预设头像的底色样式（图片头像不需要） */
export function avatarStyle(avatar) {
  if (avatarSrc(avatar)) return {}
  const p = presetOf(avatar)
  return { background: p.bg, color: p.fg }
}

/**
 * 把用户选的图片压成方形头像 dataURL（默认 256×256 JPEG）。
 * 直接存原图会撑爆 localStorage（5MB 上限），所以必须压缩。
 */
export function fileToAvatar(file, size = 256) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) return reject(new Error('请选择图片文件'))
    if (file.size > 8 * 1024 * 1024) return reject(new Error('图片请小于 8MB'))
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('读取图片失败'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('图片解析失败'))
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas')
          canvas.width = size
          canvas.height = size
          const ctx = canvas.getContext('2d')
          const side = Math.min(img.width, img.height)
          const sx = (img.width - side) / 2
          const sy = (img.height - side) / 2
          ctx.fillStyle = '#fffdf6' // 透明 PNG 转 JPEG 会变黑底，先铺纸色
          ctx.fillRect(0, 0, size, size)
          ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size)
          resolve(canvas.toDataURL('image/jpeg', 0.84))
        } catch (e) {
          reject(new Error('图片处理失败'))
        }
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}

export function setAvatar(avatar) {
  store.profile.avatar = avatar
}
export function updateProfile(patch) {
  Object.assign(store.profile, patch)
}

/* ---------------- 背景布景 ---------------- */
/** 切到某个内置布景 */
export function setBgKey(key) {
  store.prefs.bgKey = key
}
/** 存下自定义背景并立即启用 */
export function setCustomBg(dataUrl) {
  if (!dataUrl) return
  store.prefs.bgCustom = dataUrl
  store.prefs.bgKey = CUSTOM_BG_KEY
}
/** 删掉自定义背景，回落到内置第一张 */
export function clearCustomBg() {
  store.prefs.bgCustom = ''
  if (store.prefs.bgKey === CUSTOM_BG_KEY) {
    store.prefs.bgKey = (BUILTIN_BACKGROUNDS[0] && BUILTIN_BACKGROUNDS[0].id) || 'sakura'
  }
}
/** 自定义背景的柔纱浓度 */
export function setBgScrim(v) {
  // 上限对齐滑块 SCRIM_MAX(92%)：卡在 0.9 的话，滑块已经拉到 92 了背景却不再变，
  // 看着像滑块坏了
  const n = Math.max(0, Math.min(0.92, Number(v)))
  store.prefs.bgScrim = Number.isFinite(n) ? n : DEFAULT_CUSTOM_SCRIM
}
/**
 * 某幅内置布景的柔纱浓淡（百分比）。
 * 不用 bgScrim 那个字段：那个 0~1 是自定义图的专属值，
 * 而且内置布景要按主题分开记（白纱/暗纱的同一个百分比不是同一个观感）。
 */
export function setScrimPct(id, dark, pct) {
  if (!id) return
  if (!store.prefs.bgScrims || typeof store.prefs.bgScrims !== 'object') store.prefs.bgScrims = {}
  const n = Math.round(Math.max(0, Math.min(92, Number(pct) || 0)))
  store.prefs.bgScrims[id + (dark ? ':d' : ':l')] = n
}

/* ---------------- 日记 ---------------- */
export function saveDiary(payload) {
  const now = Date.now()
  if (payload.id) {
    const i = store.diaries.findIndex((d) => d.id === payload.id)
    if (i > -1) {
      store.diaries[i] = { ...store.diaries[i], ...payload, updatedAt: now }
      return store.diaries[i]
    }
  }
  const item = {
    id: uid(),
    date: payload.date || today(),
    mood: payload.mood || '平静',
    weather: payload.weather || '',
    title: payload.title || '',
    content: payload.content || '',
    tags: payload.tags || [],
    visibility: payload.visibility || 'private',
    createdAt: now,
    updatedAt: now
  }
  store.diaries.unshift(item)
  return item
}
export function deleteDiary(id) {
  const i = store.diaries.findIndex((d) => d.id === id)
  if (i > -1) store.diaries.splice(i, 1)
}

/* ---------------- 情感经历 ---------------- */
export function saveMemory(payload) {
  const now = Date.now()
  if (payload.id) {
    const i = store.memories.findIndex((m) => m.id === payload.id)
    if (i > -1) {
      store.memories[i] = { ...store.memories[i], ...payload, updatedAt: now }
      return store.memories[i]
    }
  }
  const item = {
    id: uid(),
    date: payload.date || today(),
    title: payload.title || '未命名',
    emotion: payload.emotion || '复杂',
    intensity: payload.intensity || 3,
    desc: payload.desc || '',
    lesson: payload.lesson || '',
    tags: payload.tags || [],
    createdAt: now,
    updatedAt: now
  }
  store.memories.push(item)
  return item
}
export function deleteMemory(id) {
  const i = store.memories.findIndex((m) => m.id === id)
  if (i > -1) store.memories.splice(i, 1)
}
/** 调整时间线顺序（自由度：用户自己排先后） */
export function moveMemory(id, dir) {
  const i = store.memories.findIndex((m) => m.id === id)
  const j = i + dir
  if (i < 0 || j < 0 || j >= store.memories.length) return false
  const [item] = store.memories.splice(i, 1)
  store.memories.splice(j, 0, item)
  return true
}

/* ---------------- 分享记录 ---------------- */
export function addShare(payload) {
  const item = { id: uid(), createdAt: Date.now(), views: 0, ...payload }
  store.shares.unshift(item)
  return item
}
export function deleteShare(id) {
  const i = store.shares.findIndex((s) => s.id === id)
  if (i > -1) store.shares.splice(i, 1)
}

/* ---------------- 统计 ---------------- */
export const stats = computed(() => ({
  diaries: store.diaries.length,
  memories: store.memories.length,
  shares: store.shares.length,
  words: store.diaries.reduce((n, d) => n + String(d.content || '').length, 0),
  days: Math.max(1, Math.ceil((Date.now() - (store.profile.joinedAt || Date.now())) / 86400000))
}))

/* ---------------- 整体导出 / 导入（数据自主权） ---------------- */
export function exportAll() {
  const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  a.href = url
  a.download = `个人空间备份_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

export function importAll(text) {
  const data = JSON.parse(text)
  if (!data || typeof data !== 'object') throw new Error('文件内容不是有效的备份')
  if (Array.isArray(data.diaries)) store.diaries = data.diaries
  if (Array.isArray(data.memories)) store.memories = data.memories
  if (Array.isArray(data.shares)) store.shares = data.shares
  if (data.profile && typeof data.profile === 'object') {
    store.profile = {
      ...store.profile,
      ...data.profile,
      avatar: { ...store.profile.avatar, ...(data.profile.avatar || {}) }
    }
  }
  if (data.prefs && typeof data.prefs === 'object') store.prefs = { ...store.prefs, ...data.prefs }
}
