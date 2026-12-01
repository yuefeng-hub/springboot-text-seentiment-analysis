/*
 * 长卷章节跳转的唯一入口（给页面组件用）。
 *
 * 为什么不能直接 router.push('/analyze')：
 *   内页八章现在同处 /app 一条滚动流，旧地址 /analyze 只会 redirect 成 /app#analyze。
 *   如果当前 hash 恰好**已经**是 #analyze（用户先点了导航，又自己滚到了别处 ——
 *   滚动不会改 hash，地址栏是滞后的），这次 push 解析出的目标与当前路由完全一致，
 *   vue-router 判定「重复导航」直接丢弃，表现为按钮点了没反应。
 *
 * 所以把请求交给 Layout：同 hash 时由它就地重新定位，不同则由它改 hash。
 * 组件不再关心外壳用 hash 还是别的机制做锚点。
 */
let handler = null

/** Layout 挂载时注册（返回值用于卸载时反注册） */
export function registerSectionNav(fn) {
  handler = typeof fn === 'function' ? fn : null
  return () => {
    if (handler === fn) handler = null
  }
}

/** 滚到某一章（id 同 sections[].id：analyze/quiz/chat/history/stats/batch/dict/profile） */
export function goSection(id) {
  if (!id) return
  if (handler) {
    handler(id)
    return
  }
  // 外壳还没起来（理论上不会发生）：退回原生锚点，至少别什么都不做
  const el = document.getElementById(id)
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
