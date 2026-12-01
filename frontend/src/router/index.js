import { createRouter, createWebHistory } from 'vue-router'

/*
 * 路由结构说明
 * ---------------------------------------------------------------
 * '/' 是公开的长滚动首页（Landing），不需要登录；
 * '/app' 是**唯一的内页路由** —— 八个功能不再各占一条路由，
 * 而是同一张长页面里的八个章节，滚轮往下就能依次看到全部功能。
 *
 * 旧地址（/analyze /history …）保留为 redirect，落到 '/app#xxx'，
 * 老书签与文档里的链接不会失效，进来直接停在对应章节。
 */
const routes = [
  { path: '/', component: () => import('../views/Landing.vue') },
  { path: '/login', component: () => import('../views/Login.vue') },
  { path: '/app', component: () => import('../views/Layout.vue'), meta: { title: '析言' } },

  /* 旧路径兼容：一条不落，全部指向长滚动页的对应章节 */
  { path: '/analyze', redirect: '/app#analyze' },
  { path: '/quiz', redirect: '/app#quiz' },
  { path: '/chat', redirect: '/app#chat' },
  { path: '/history', redirect: '/app#history' },
  { path: '/stats', redirect: '/app#stats' },
  { path: '/batch', redirect: '/app#batch' },
  { path: '/dict', redirect: '/app#dict' },
  { path: '/profile', redirect: '/app#profile' },

  /* 其余一律回首页，避免白屏 */
  { path: '/:pathMatch(.*)*', redirect: '/' }
]

const router = createRouter({
  history: createWebHistory(),
  // 章节定位由 Layout 自己接管（要等异步组件渲染完才能测高度），
  // 所以这里不要让 vue-router 去抢滚动行为
  scrollBehavior: () => false,
  routes
})

// 登录守卫：首页与登录页公开，其余需登录
const PUBLIC = ['/', '/login']
router.beforeEach((to, from, next) => {
  const token = localStorage.getItem('token')
  if (!PUBLIC.includes(to.path) && !token) {
    next('/login')
  } else {
    next()
  }
})

export default router
