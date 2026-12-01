/**
 * 观心阁 → 解语轩 的一次性草稿桥。
 *
 * 为什么不用路由 query：
 *   query 会留在地址栏里，刷新页面还会再灌一次；而自测结果只该生效一次。
 * 所以这里用「取走即清空」的模块级单例。
 *
 * ⚠️ 2026-11-11 改：内页变成一条长卷后，**解语轩是常驻的**（进 /app 就挂载了），
 * 「跳转必然重新挂载、onMounted 里取一次就够」这个前提不再成立 ——
 * 观心阁写完草稿再 push('/chat')，解语轩并不会重新挂载，草稿永远没人取。
 * 所以加了订阅：有监听者（解语轩已挂载）就当场投递并消费掉；
 * 没有（还没滚到解语轩 / 单页时代）就留在 draft 等挂载时取。
 */

let draft = null
const listeners = new Set()

/** 存一份待发送的草稿（会被后一次覆盖）；已有监听者时即时投递 */
export function setChatDraft(text, from = '') {
  const t = String(text || '').trim()
  draft = t ? { text: t, from, ts: Date.now() } : null

  if (draft && listeners.size) {
    // 有人接就当场消费，避免下次挂载再灌一遍
    const d = draft
    draft = null
    listeners.forEach((fn) => { try { fn(d) } catch { /* 单个订阅者出错不影响别人 */ } })
  }
}

/** 取走草稿，取完即清空 —— 保证只被消费一次 */
export function takeChatDraft() {
  const d = draft
  draft = null
  return d
}

/** 只看一眼，不消费（调试/预览用） */
export function peekChatDraft() {
  return draft
}

/**
 * 订阅草稿：解语轩挂载后调用，返回取消订阅函数。
 * 长卷里解语轩常驻，不订阅就只能靠挂载时机，草稿会丢。
 */
export function onChatDraft(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
