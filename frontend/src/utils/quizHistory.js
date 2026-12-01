/**
 * 观心阁 · 往次测评留存
 *
 * 存的是「选项索引数组」而不是算好的结果对象 —— 结果由 computeResult 现算，
 * 这样题库文案改过之后回看也是新文案，不会出现两套说辞。
 * 只存本机（localStorage），不上传。
 */
const KEY = 'sentiment_quiz_history'
const MAX = 8

/** 读全部历史（新的在前） */
export function listQuizHistory() {
  try {
    const raw = localStorage.getItem(KEY)
    const arr = JSON.parse(raw || '[]')
    return Array.isArray(arr) ? arr : []
  } catch (e) {
    return []
  }
}

/**
 * 记一次测评
 * @param {{quizId:string,quizName:string,answers:number[],headline:string,kind:string,color:string}} entry
 */
export function saveQuizHistory(entry) {
  const list = listQuizHistory()
  const record = { ...entry, at: Date.now() }
  list.unshift(record)
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)))
  } catch (e) {
    // 配额满时静默失败：留存是附带功能，不该挡住测评本身
  }
  return record
}

/** 清空历史 */
export function clearQuizHistory() {
  try {
    localStorage.removeItem(KEY)
  } catch (e) { /* 忽略 */ }
}

/** 时间戳 -> 「10-22 15:04」 */
export function formatAt(ts) {
  const d = new Date(ts)
  const p = n => String(n).padStart(2, '0')
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}
