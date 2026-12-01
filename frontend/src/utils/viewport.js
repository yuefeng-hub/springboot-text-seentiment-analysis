/*
 * viewport —— 全局视口断点（响应式镜像）
 *
 * 为什么要这个：仅靠 CSS 媒体查询能改样式，但改不了「渲染成什么 DOM」。
 * 手机上的数据表格必须换成卡片列表（9 列挤在 312px 里没法看），
 * 这需要在模板里分支，模板分支就需要 JS 侧的响应式布尔值。
 *
 * 用 matchMedia 而不是 resize 监听 window.innerWidth：
 * 1) matchMedia 只在跨过断点时才回调，滚动/缩放不会每帧触发；
 * 2) resize 在手机浏览器地址栏收起时会因视口高度变化误触发，
 *    而这些断点全是宽度断的，跟高度无关。
 *
 * 断点取 640：与 styles/mobile.css 里的主断点保持一致。
 * 两侧各只有一份定义，改的时候两边一起改。
 */
import { ref } from 'vue'

const QUERY = '(max-width: 640px)'
const mq = typeof window !== 'undefined' ? window.matchMedia(QUERY) : null

/** 是否手机竖屏（≤640px）。模块级单例，所有组件共享同一个值。 */
export const isMobile = ref(mq ? mq.matches : false)

if (mq) {
  const onChange = (e) => { isMobile.value = e.matches }
  // Safari 14 以前只有 addListener，桌面上早已废弃 removeEventListener 版本
  if (mq.addEventListener) mq.addEventListener('change', onChange)
  else if (mq.addListener) mq.addListener(onChange)
}
