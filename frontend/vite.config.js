import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'

// Vite 配置：开发环境下将 /api 请求代理到 SpringBoot 后端，避免跨域问题
export default defineConfig(({ mode }) => {
  // 后端地址不写死：本机换端口时在 .env.local 里写 VITE_API_TARGET 即可，不用改代码
  const env = loadEnv(mode, process.cwd(), '')
  const apiTarget = env.VITE_API_TARGET || 'http://localhost:8080'

  return {
    plugins: [
      vue(),
      /*
       * Element Plus 按需引入：模板里写到的 el-xxx 由插件在编译时解析成
       * `element-plus/es/components/xxx` 的具体模块，没用到的不进包。
       * - dirs: [] 只接管 el- 组件，本地组件（ProfileHeader 等）仍走显式 import，避免误判
       * - importStyle: false 保留整份 index.css：ElMessage / ElMessageBox 这类命令式组件
       *   不在模板里，插件看不见它们的样式需求，拆开按需引很容易漏，样式全量更稳
       */
      Components({
        dirs: [],
        dts: false,
        resolvers: [ElementPlusResolver({ importStyle: false })]
      })
    ],
    server: {
      port: Number(env.VITE_DEV_PORT) || 5173,
      open: true,
      /*
       * ⚠️ 这里刻意**不写 host: true**：默认只监听 127.0.0.1，本机浏览器够用。
       *    要让同一 WiFi 下的手机打开，用 `npm run dev:lan`（等价于 vite --host）。
       *    写死在配置里等于每次开发都向整个局域网敞开，没必要。
       */
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true
        }
      }
    },
    preview: {
      port: 4173,
      /*
       * 生产预览也要有这条代理。原先只有 server 配了 proxy，`vite preview` 下
       * /api 请求会直接落到 preview 自己的 4173 上返回 404 —— 用手机看生产包时
       * 表现是「页面能开，但登录、列表全失败」，很容易误判成后端起不来。
       */
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true
        }
      }
    }
  }
})
