import { createApp } from 'vue'
import { ElLoading } from 'element-plus'
import 'element-plus/dist/index.css'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import './styles/index.css'
import './styles/shell.css'
// 深色主题放在最后：它整层覆盖 index.css / shell.css 的浅色材质
import './styles/theme-ink.css'
// 手机端适配层必须最后引入：它要压过上面两层的间距与字号（特异性已用 .shell 前缀抬高）
import './styles/mobile.css'
import { initTheme } from './utils/theme'
import App from './App.vue'
import router from './router'

const app = createApp(App)

/*
 * 主题：gold（沉稳描金）/ glory（富丽亮金）/ ink（墨夜描金·深色）
 * 入口：导航栏「风格」按钮、自在居 · 布景 · 主题卡。改 dataset 即时生效，不用刷新。
 * 白名单校验与切换逻辑都在 utils/theme.js —— 三处入口共用一份，别在这里另写。
 * 必须在 mount 之前执行，否则首帧是默认浅色、随后闪一下再变深。
 */
initTheme()

/*
 * 组件已改为按需引入（见 vite.config.js 的 Components 插件），
 * 所以这里不能再 app.use(ElementPlus) —— 那会把整库拽进包里，前面就白拆了。
 * 但有两样东西是插件管不到、必须手动补的：
 * 1) v-loading 指令（模板里的指令不走组件解析）
 * 2) 中文语言包（分页「共 20 条」这类文案），在 App.vue 用 el-config-provider 提供
 * 图标也已取消全局注册，各组件里按需 import。
 */
app.use(ElLoading)
app.use(router)
app.mount('#app')
