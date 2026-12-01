/**
 * 商品库 · 数据层（localStorage 单例）
 * ---------------------------------------------------------------
 * 析言台「商品分析」下面的商品数据库：批量上架商品、给商品挂评论、
 * 逐条/整批扫描评论情感。扫描结果落在 review.sentiment 上，页面与列表共用。
 *
 * 为什么放本地而不是后端：
 *   1. 商品本身是用户的私有品类目录（像个人空间的日记），后端没有对应表；
 *   2. 扫描评论仍然走既有 `/analysis/analyze`，结果照样落 sentiment_record，
 *      所以存照楼、察势堂看到的记录与单条分析完全一致 —— 只是多了一层
 *      「这条评论属于哪个商品」的本地索引。
 *   代价：换浏览器/清缓存就没了 → 因此必须提供整体导出/导入（CSV + JSON）。
 *
 * 数据契约（改结构一定要升 SCHEMA_VERSION 并在 migrate 里补迁移）：
 *   product = { id, name, cat, price, note, createdAt, updatedAt }
 *   review  = { id, productId, text, sentiment, scannedAt }
 *   sentiment = null | { type: 1|0|-1, label, score, confidence, keywords: [], engineType }
 *               —— 与后端 SentimentResult 同构，页面直接拿 result 渲染
 *
 * 上限：400 个商品 / 4000 条评论。localStorage 单域约 5MB，按平均 40 字评论算
 * 4000 条约 600KB，留足余量。超限一律拒绝并提示，绝不静默丢数据。
 */
import { reactive, computed, watch } from 'vue'

export const PRODUCT_KEY = 'sentiment_product_db'
const SCHEMA_VERSION = 1

export const MAX_PRODUCTS = 400
export const MAX_REVIEWS = 4000
export const MAX_TEXT = 2000          // 与后端 AnalyzeDTO @Size(max=2000) 对齐
const MAX_NAME = 60
const MAX_CAT = 20
const MAX_PRICE = 20
const MAX_NOTE = 200

/* ---------------- 工具 ---------------- */
export function uid(prefix = 'p') {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
}
function cut(s, n) {
  return String(s == null ? '' : s).trim().slice(0, n)
}

/* ---------------- 状态 ---------------- */
function defaults() {
  return { version: SCHEMA_VERSION, products: [], reviews: [] }
}

/** 把任意对象洗成合法结构：脏字段丢弃、越界截断，保证渲染层不用再防御 */
function sanitizeProduct(p) {
  if (!p || typeof p !== 'object') return null
  const id = cut(p.id, 40)
  const name = cut(p.name, MAX_NAME)
  if (!id || !name) return null
  return {
    id,
    name,
    cat: cut(p.cat, MAX_CAT),
    price: cut(p.price, MAX_PRICE),
    note: cut(p.note, MAX_NOTE),
    createdAt: Number(p.createdAt) || Date.now(),
    updatedAt: Number(p.updatedAt) || Number(p.createdAt) || Date.now()
  }
}
function sanitizeReview(r, productIds) {
  if (!r || typeof r !== 'object') return null
  const id = cut(r.id, 40)
  const productId = cut(r.productId, 40)
  const text = cut(r.text, MAX_TEXT)
  if (!id || !productId || !text || !productIds.has(productId)) return null
  const s = r.sentiment
  return {
    id,
    productId,
    text,
    scannedAt: Number(r.scannedAt) || 0,
    sentiment: s && typeof s === 'object' && (s.type === 1 || s.type === 0 || s.type === -1)
      ? {
        type: s.type,
        label: cut(s.label, 12),
        score: Number(s.score) || 0,
        confidence: Number(s.confidence) || 0,
        keywords: Array.isArray(s.keywords) ? s.keywords.slice(0, 20).map(k => cut(k, 20)) : [],
        engineType: cut(s.engineType, 20)
      }
      : null
  }
}

function load() {
  const base = defaults()
  try {
    const raw = localStorage.getItem(PRODUCT_KEY)
    if (!raw) return base
    const data = JSON.parse(raw)
    const products = (Array.isArray(data.products) ? data.products : [])
      .map(sanitizeProduct).filter(Boolean).slice(0, MAX_PRODUCTS)
    const ids = new Set(products.map(p => p.id))
    const reviews = (Array.isArray(data.reviews) ? data.reviews : [])
      .map(r => sanitizeReview(r, ids)).filter(Boolean).slice(0, MAX_REVIEWS)
    return { version: SCHEMA_VERSION, products, reviews }
  } catch (e) {
    console.warn('[productStore] 本地商品库解析失败，已重置', e)
    return base
  }
}

export const db = reactive(load())

/* 防抖持久化（与 personalStore 同为 160ms，两处节奏一致） */
let saveTimer = null
watch(db, () => {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(flushNow, 160)
}, { deep: true })

/** 立刻落盘（导出前、关页前调用，避免防抖窗口内丢改动） */
export function flushNow() {
  try {
    localStorage.setItem(PRODUCT_KEY, JSON.stringify(db))
    return true
  } catch (e) {
    console.warn('[productStore] 保存失败（本地存储可能已满）', e)
    return false
  }
}

/* ---------------- 读 ---------------- */
export const products = computed(() => db.products)

/** 按商品聚合：评论数 / 已扫 / 正负中计数 / 平均分（未扫描按 0 分不参与均值） */
export const productStats = computed(() => {
  const map = new Map()
  db.products.forEach(p => map.set(p.id, { total: 0, scanned: 0, pos: 0, neu: 0, neg: 0, scoreSum: 0 }))
  db.reviews.forEach(r => {
    const s = map.get(r.productId)
    if (!s) return
    s.total++
    if (!r.sentiment) return
    s.scanned++
    s.scoreSum += r.sentiment.score
    if (r.sentiment.type === 1) s.pos++
    else if (r.sentiment.type === -1) s.neg++
    else s.neu++
  })
  map.forEach(s => { s.avg = s.scanned ? s.scoreSum / s.scanned : 0 })
  return map
})

export function reviewsOf(productId) {
  return db.reviews.filter(r => r.productId === productId)
}

export function productById(id) {
  return db.products.find(p => p.id === id) || null
}

/** 全库汇总，供商品库头部读数与「全部商品」视图使用 */
export const overview = computed(() => {
  const o = { products: db.products.length, reviews: db.reviews.length, scanned: 0, pos: 0, neu: 0, neg: 0 }
  db.reviews.forEach(r => {
    if (!r.sentiment) return
    o.scanned++
    if (r.sentiment.type === 1) o.pos++
    else if (r.sentiment.type === -1) o.neg++
    else o.neu++
  })
  return o
})

/* ---------------- 写：商品 ---------------- */
/**
 * 新增商品。重名（同分类下同名）直接拒绝，避免批量上架时同一份表格贴两遍。
 * @returns {{ok:boolean, id?:string, error?:string, duplicates?:number}}
 */
export function addProduct({ name, cat, price, note } = {}) {
  const nm = cut(name, MAX_NAME)
  if (!nm) return { ok: false, error: '商品名不能为空' }
  if (db.products.length >= MAX_PRODUCTS) {
    return { ok: false, error: `商品库已满（上限 ${MAX_PRODUCTS} 个），请先删除一些商品` }
  }
  const c = cut(cat, MAX_CAT)
  if (db.products.some(p => p.name === nm && p.cat === c)) {
    return { ok: false, error: `「${nm}」已存在（${c || '未分类'}）` }
  }
  const id = uid('p')
  const now = Date.now()
  db.products.unshift({ id, name: nm, cat: c, price: cut(price, MAX_PRICE), note: cut(note, MAX_NOTE), createdAt: now, updatedAt: now })
  return { ok: true, id }
}

export function updateProduct(id, patch = {}) {
  const p = productById(id)
  if (!p) return { ok: false, error: '商品不存在' }
  const nm = patch.name !== undefined ? cut(patch.name, MAX_NAME) : p.name
  if (!nm) return { ok: false, error: '商品名不能为空' }
  const c = patch.cat !== undefined ? cut(patch.cat, MAX_CAT) : p.cat
  if (db.products.some(o => o.id !== id && o.name === nm && o.cat === c)) {
    return { ok: false, error: `「${nm}」已存在（${c || '未分类'}）` }
  }
  p.name = nm
  p.cat = c
  if (patch.price !== undefined) p.price = cut(patch.price, MAX_PRICE)
  if (patch.note !== undefined) p.note = cut(patch.note, MAX_NOTE)
  p.updatedAt = Date.now()
  return { ok: true }
}

export function removeProduct(id) {
  const i = db.products.findIndex(p => p.id === id)
  if (i < 0) return { ok: false, error: '商品不存在' }
  const removed = db.products.splice(i, 1)[0]
  const keep = db.reviews.filter(r => r.productId !== id)
  const dropped = db.reviews.length - keep.length
  db.reviews.splice(0, db.reviews.length, ...keep)
  return { ok: true, name: removed.name, droppedReviews: dropped }
}

/* ---------------- 写：评论 ---------------- */
/**
 * 批量上架评论。
 * 同一商品内正文完全相同的视为重复，默认跳过（批量贴表格时同一份数据贴两遍很常见）。
 * @param {string} productId
 * @param {string[]} texts
 * @param {{ allowDup?: boolean }} opt
 * @returns {{ok:boolean, added:number, dup:number, invalid:number, error?:string}}
 */
export function addReviews(productId, texts, opt = {}) {
  if (!productById(productId)) return { ok: false, added: 0, dup: 0, invalid: 0, error: '商品不存在' }
  const existing = new Set(db.reviews.filter(r => r.productId === productId).map(r => r.text))
  const out = { ok: true, added: 0, dup: 0, invalid: 0 }
  const room = MAX_REVIEWS - db.reviews.length
  const list = Array.isArray(texts) ? texts : []
  for (const t of list) {
    const body = cut(t, MAX_TEXT)
    if (!body) { out.invalid++; continue }
    if (!opt.allowDup && existing.has(body)) { out.dup++; continue }
    if (out.added >= room) { out.ok = false; out.error = `评论总数已达上限 ${MAX_REVIEWS} 条`; break }
    existing.add(body)
    db.reviews.unshift({ id: uid('r'), productId, text: body, sentiment: null, scannedAt: 0 })
    out.added++
  }
  const p = productById(productId)
  if (p && out.added) p.updatedAt = Date.now()
  return out
}

export function updateReviewText(id, text) {
  const r = db.reviews.find(x => x.id === id)
  if (!r) return { ok: false, error: '评论不存在' }
  const body = cut(text, MAX_TEXT)
  if (!body) return { ok: false, error: '评论不能为空' }
  r.text = body
  r.sentiment = null      // 正文一改，旧判定立刻作废
  r.scannedAt = 0
  return { ok: true }
}

export function removeReview(id) {
  const i = db.reviews.findIndex(r => r.id === id)
  if (i < 0) return false
  db.reviews.splice(i, 1)
  return true
}

export function removeReviewsOf(productId) {
  const keep = db.reviews.filter(r => r.productId !== productId)
  const n = db.reviews.length - keep.length
  db.reviews.splice(0, db.reviews.length, ...keep)
  return n
}

/** 写入扫描结果（sentiment 为 null 时表示清空判定） */
export function saveSentiment(reviewId, sentiment) {
  const r = db.reviews.find(x => x.id === reviewId)
  if (!r) return false
  r.sentiment = sentiment
  r.scannedAt = sentiment ? Date.now() : 0
  return true
}

/** 某商品下尚未扫描的评论（按上架顺序，即从旧到新扫描，进度条读起来更自然） */
export function pendingReviewsOf(productId) {
  return db.reviews.filter(r => r.productId === productId && !r.sentiment).reverse()
}

export function clearSentimentsOf(productId) {
  let n = 0
  db.reviews.forEach(r => {
    if (r.productId !== productId && productId !== '*') return
    if (!r.sentiment) return
    r.sentiment = null
    r.scannedAt = 0
    n++
  })
  return n
}

/* ---------------- 导入 / 导出 ---------------- */
/**
 * CSV 切分（支持双引号包裹与 "" 转义）—— 与聚议堂的同名实现一致，
 * 保证本页导出的文件能被 Excel 打开、也能原样读回来。
 */
export function splitCsv(text) {
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++ } else { quoted = false }
      } else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') { row.push(cell); cell = '' }
    else if (ch === '\n') { row.push(cell); cell = ''; rows.push(row); row = [] }
    else if (ch !== '\r') cell += ch
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row) }
  return rows.filter(r => r.some(c => String(c).trim() !== ''))
}

function csvCell(v) {
  const s = String(v == null ? '' : v)
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}

/** 导出商品清单 CSV（不含评论，适合当上架模板/存档） */
export function exportProductsCsv() {
  const head = ['商品名', '分类', '价格', '备注', '评论数']
  const stats = productStats.value
  const lines = [head.join(',')]
  db.products.forEach(p => {
    const s = stats.get(p.id)
    lines.push([p.name, p.cat, p.price, p.note, s ? s.total : 0].map(csvCell).join(','))
  })
  return lines.join('\r\n')
}

/** 导出评论 CSV（带扫描结果，一商品多行，商品名重复出现在每行便于 Excel 透视） */
export function exportReviewsCsv(productId) {
  const head = ['商品名', '分类', '评论', '情感', '得分', '置信度', '命中词', '扫描时间']
  const lines = [head.join(',')]
  const targets = productId ? db.reviews.filter(r => r.productId === productId) : db.reviews
  targets.forEach(r => {
    const p = productById(r.productId)
    const s = r.sentiment
    lines.push([
      p ? p.name : '（已删除）', p ? p.cat : '', r.text,
      s ? s.label : '未扫描', s ? s.score : '', s ? Math.round(s.confidence * 100) + '%' : '',
      s && s.keywords.length ? s.keywords.join(' ') : '',
      r.scannedAt ? new Date(r.scannedAt).toLocaleString('zh-CN') : ''
    ].map(csvCell).join(','))
  })
  return lines.join('\r\n')
}

export function exportJson() {
  return JSON.stringify({ version: SCHEMA_VERSION, exportedAt: Date.now(), ...db }, null, 2)
}

/**
 * 导入 CSV 评论：表格里每行一个商品一节。
 * 支持的列（中文/英文表头均可）：商品名 name / 分类 cat / 价格 price / 评论 review|评论|正文
 * 认不出表头时按「第一列商品名、最后一列正文」处理。
 * @returns {{ok:boolean, products:number, reviews:number, skipped:number, error?:string}}
 */
export function importReviewsCsv(text) {
  const table = splitCsv(String(text || '').replace(/^\uFEFF/, ''))
  if (!table.length) return { ok: false, products: 0, reviews: 0, skipped: 0, error: '文件是空的' }
  const HEAD = {
    name: /^(商品名|商品|品名|name|product)$/i,
    cat: /^(分类|品类|类别|cat|category)$/i,
    price: /^(价格|单价|price)$/i,
    body: /^(评论|正文|内容|评论内容|review|content|text|comment)$/i
  }
  const head = table[0].map(c => String(c).trim())
  const col = { name: -1, cat: -1, price: -1, body: -1 }
  head.forEach((c, i) => {
    Object.keys(HEAD).forEach(k => { if (col[k] < 0 && HEAD[k].test(c)) col[k] = i })
  })
  const hasHead = col.name >= 0 || col.body >= 0
  if (!hasHead) {
    // 无表头：第一列商品名、最后一列正文；两列时就是「商品名, 评论」
    col.name = 0
    col.body = head.length - 1
  }
  const start = hasHead ? 1 : 0
  if (col.name === col.body) return { ok: false, products: 0, reviews: 0, skipped: 0, error: '表头里「商品名」和「评论」指到了同一列' }
  let newProducts = 0
  let newReviews = 0
  let skipped = 0
  const pending = new Map()          // 商品名 → 本轮新增评论（末尾一次性写入，避免逐条 watch）
  for (let i = start; i < table.length; i++) {
    const row = table[i].map(c => String(c).trim())
    const name = cut(row[col.name], MAX_NAME)
    const body = cut(row[col.body], MAX_TEXT)
    if (!name || !body) { skipped++; continue }
    const cat = col.cat >= 0 ? cut(row[col.cat], MAX_CAT) : ''
    let p = db.products.find(x => x.name === name && x.cat === cat)
    if (!p) {
      const r = addProduct({ name, cat, price: col.price >= 0 ? row[col.price] : '' })
      if (!r.ok) { skipped++; continue }
      newProducts++
      p = productById(r.id)
    }
    if (!pending.has(p.id)) pending.set(p.id, [])
    pending.get(p.id).push(body)
  }
  pending.forEach((texts, pid) => {
    const r = addReviews(pid, texts)
    newReviews += r.added
    skipped += r.dup
  })
  return { ok: true, products: newProducts, reviews: newReviews, skipped }
}

/** 导入 JSON 备份：整体覆盖（含扫描结果） */
export function importJson(text) {
  try {
    const data = JSON.parse(String(text || ''))
    if (!data || !Array.isArray(data.products)) return { ok: false, error: '不是本系统导出的商品库文件' }
    const ps = data.products.map(sanitizeProduct).filter(Boolean).slice(0, MAX_PRODUCTS)
    const ids = new Set(ps.map(p => p.id))
    const rs = (Array.isArray(data.reviews) ? data.reviews : [])
      .map(r => sanitizeReview(r, ids)).filter(Boolean).slice(0, MAX_REVIEWS)
    db.products.splice(0, db.products.length, ...ps)
    db.reviews.splice(0, db.reviews.length, ...rs)
    flushNow()
    return { ok: true, products: ps.length, reviews: rs.length }
  } catch (e) {
    return { ok: false, error: '文件解析失败：' + (e && e.message) }
  }
}

/** 浏览器端触发下载（桌面/手机通用） */
export function downloadText(filename, text, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob([mime.startsWith('text/csv') ? '\ufeff' + text : text], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default {
  db, products, productStats, overview,
  addProduct, updateProduct, removeProduct,
  addReviews, updateReviewText, removeReview, removeReviewsOf,
  saveSentiment, pendingReviewsOf, reviewsOf, productById, clearSentimentsOf,
  exportProductsCsv, exportReviewsCsv, exportJson, importReviewsCsv, importJson, downloadText
}
