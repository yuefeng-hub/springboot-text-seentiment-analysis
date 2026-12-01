<template>
  <div class="login-page">
    <ParticleBackground :image="currentBg.src" :scrim="currentBg.scrim" />
    <!-- 左侧品牌区 -->
    <div class="brand-panel">
      <div class="brand-scan"></div>
      <div class="brand-inner">
        <div class="logo">
          <svg viewBox="0 0 48 48" width="60" height="60" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="24" cy="24" r="21" stroke="#c09a2c" stroke-width="1.4" fill="#c09a2c" fill-opacity="0.08" />
            <circle cx="24" cy="24" r="17" stroke="#b8961f" stroke-width="0.9" stroke-dasharray="2.5 3" opacity="0.75" />
            <rect x="13" y="13" width="22" height="22" rx="4" fill="#b8232f" fill-opacity="0.9" stroke="#fff6cf" stroke-width="1.2" />
            <text x="24" y="32" text-anchor="middle" font-family="STKaiti, KaiTi, serif" font-size="20" font-weight="700" fill="#fff6cf">情</text>
          </svg>
        </div>
        <h1 class="brand-title">在线文本情感分析系统</h1>
        <p class="en">金声玉振 · 观情鉴心</p>
        <p class="desc">基于 SpringBoot + Vue3 的中文文本情感分析平台<br />实时判定 · 历史留存 · 可视化统计</p>
      </div>
      <div class="features">
        <div class="feature"><el-icon><CircleCheckFilled /></el-icon><span>情感词典法 · 秒级实时分析</span></div>
        <div class="feature"><el-icon><CircleCheckFilled /></el-icon><span>正向 / 中性 / 负向 多维判定</span></div>
        <div class="feature"><el-icon><CircleCheckFilled /></el-icon><span>ECharts 情感可视化统计</span></div>
        <div class="feature"><el-icon><CircleCheckFilled /></el-icon><span>自定义情感词典 · 实时生效</span></div>
      </div>
      <!-- 实时情感数据流 -->
      <div class="data-stream">
        <div class="stream-head">
          <span class="stream-title">世 间 心 语</span>
          <span class="stream-live"><i></i>实 时</span>
        </div>
        <div class="stream-window">
          <div class="stream-track">
            <div v-for="(row, i) in streamRows" :key="'a' + i" class="stream-row">
              <span class="sr-sent" :class="'s-' + row.type">{{ row.type === 1 ? '正向' : row.type === -1 ? '负向' : '中性' }}</span>
              <span class="sr-score" :class="'s-' + row.type">{{ row.type === 1 ? '+' : '' }}{{ row.score }}</span>
              <span class="sr-text">“{{ row.text }}”</span>
            </div>
            <div v-for="(row, i) in streamRows" :key="'b' + i" class="stream-row">
              <span class="sr-sent" :class="'s-' + row.type">{{ row.type === 1 ? '正向' : row.type === -1 ? '负向' : '中性' }}</span>
              <span class="sr-score" :class="'s-' + row.type">{{ row.type === 1 ? '+' : '' }}{{ row.score }}</span>
              <span class="sr-text">“{{ row.text }}”</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 右侧登录表单 -->
    <div class="form-panel">
      <div class="cyber-panel form-card">
        <div class="form-corner-tl"></div>
        <div class="form-corner-br"></div>
        <h2 class="form-title">{{ activeTab === 'login' ? '欢迎回来' : '创建账号' }}</h2>
        <p class="form-sub">{{ activeTab === 'login' ? '登录以继续使用情感分析服务' : '注册一个账号，开始体验' }}</p>
        <el-tabs v-model="activeTab" stretch class="auth-tabs">
          <el-tab-pane label="登录" name="login">
            <el-form :model="loginForm" :rules="loginRules" ref="loginRef" size="large">
              <el-form-item prop="username">
                <el-input v-model="loginForm.username" placeholder="用户名" :prefix-icon="User" />
              </el-form-item>
              <el-form-item prop="password">
                <el-input v-model="loginForm.password" type="password" show-password
                          placeholder="密码" :prefix-icon="Lock" @keyup.enter="handleLogin" />
              </el-form-item>
              <el-button type="primary" size="large" class="submit-btn" :loading="loading" @click="handleLogin">
                登 录
              </el-button>
              <div class="login-switch">
                或 <a class="switch-link" @click="loginMode = 'email'">邮箱验证码登录</a>
                <template v-if="loginMode === 'email'"> · <a class="switch-link" @click="loginMode = 'pwd'">账号密码登录</a></template>
              </div>
            </el-form>
            <el-form v-if="loginMode === 'email'" :model="emailLoginForm" :rules="emailLoginRules" ref="emailLoginRef" size="large">
              <el-form-item prop="email">
                <el-input v-model="emailLoginForm.email" placeholder="邮箱" :prefix-icon="Message" />
              </el-form-item>
              <el-form-item prop="code">
                <div class="code-row">
                  <el-input v-model="emailLoginForm.code" placeholder="验证码" :prefix-icon="Key" @keyup.enter="handleEmailLogin" />
                  <el-button class="code-btn" :disabled="codeCountdown > 0" @click="sendEmailCode('LOGIN')">
                    {{ codeCountdown > 0 ? codeCountdown + 's' : '获取验证码' }}
                  </el-button>
                </div>
              </el-form-item>
              <el-button type="primary" size="large" class="submit-btn" :loading="loading" @click="handleEmailLogin">
                验证码登录
              </el-button>
            </el-form>
          </el-tab-pane>
          <el-tab-pane label="注册" name="register">
            <el-form :model="regForm" :rules="regRules" ref="regRef" size="large">
              <el-form-item prop="username">
                <el-input v-model="regForm.username" placeholder="用户名（3-20位）" :prefix-icon="User" />
              </el-form-item>
              <el-form-item prop="password">
                <el-input v-model="regForm.password" type="password" show-password
                          placeholder="密码（6-32位）" :prefix-icon="Lock" />
              </el-form-item>
              <el-form-item prop="email">
                <el-input v-model="regForm.email" placeholder="邮箱" :prefix-icon="Message" />
              </el-form-item>
              <el-form-item prop="code">
                <div class="code-row">
                  <el-input v-model="regForm.code" placeholder="验证码" :prefix-icon="Key" />
                  <el-button class="code-btn" :disabled="codeCountdown > 0" @click="sendEmailCode('REGISTER')">
                    {{ codeCountdown > 0 ? codeCountdown + 's' : '获取验证码' }}
                  </el-button>
                </div>
              </el-form-item>
              <el-form-item prop="nickname">
                <el-input v-model="regForm.nickname" placeholder="昵称（可选）" :prefix-icon="Postcard" />
              </el-form-item>
              <el-button type="primary" size="large" class="submit-btn" :loading="loading" @click="handleRegister">
                注册并登录
              </el-button>
            </el-form>
          </el-tab-pane>
        </el-tabs>
      </div>
      <p class="copyright">毕业设计 · 在线文本情感分析系统</p>
    </div>
  </div>
</template>
<script setup>
import { ref, reactive, computed } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { User, Lock, Postcard, Message, Key, CircleCheckFilled } from '@element-plus/icons-vue'
import request from '../utils/request'
import ParticleBackground from '../components/ParticleBackground.vue'
import skyBg from '../assets/bg-sky.webp'
import { reloadForUser } from '../utils/personalStore'
const router = useRouter()
/* 登录页背景固定用「夜空」动图（bg-sky.webp，50 帧）。
   之前 currentBg 会跟随用户在内页选过的布景：一旦选过「花径」（纯静态 1 帧）
   或「樱枝」（app-bg.gif 仅 5 帧，几乎看不出动），登录页就从动图变成静图。
   登录页是「封面」，应始终保流动感，不再跟随内页布景选择。
   夜空自带 loginScrim（暗色薄纱压高光），见 backgrounds.js 的 sky 条目。 */
const NIGHT_SKY = {
  name: '夜空',
  src: skyBg,
  scrim:
    'linear-gradient(180deg, rgba(6, 10, 22, 0.36) 0%, rgba(5, 9, 18, 0.18) 46%, rgba(22, 13, 22, 0.46) 100%)'
}
const currentBg = computed(() => NIGHT_SKY)
const activeTab = ref('login')
const loading = ref(false)
// 实时情感数据流（模拟展示）
const streamRows = [
  { type: 1, score: 128, text: '这个商品质量非常好，强烈推荐！' },
  { type: -1, score: 76, text: '发货太慢了，客服态度也差。' },
  { type: 0, score: 12, text: '今天天气不错，出门走走。' },
  { type: 1, score: 96, text: '客服小姐姐很有耐心，五星好评。' },
  { type: -1, score: 58, text: '系统老是崩溃，体验糟糕。' },
  { type: 1, score: 82, text: '电影太燃了，全程无尿点！' },
  { type: 0, score: 6, text: '这本书的内容一般般。' },
  { type: 1, score: 141, text: '奖学金终于到账了，开心！' },
  { type: -1, score: 45, text: '食堂涨价了，还不怎么好吃。' },
  { type: 0, score: 20, text: '会议改到下周了。' }
]
const loginForm = reactive({ username: '', password: '' })
const loginRules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
}
// 登录方式：pwd 账号密码 / email 邮箱验证码
const loginMode = ref('pwd')
const emailLoginForm = reactive({ email: '', code: '' })
const emailLoginRules = {
  email: [
    { required: true, message: '请输入邮箱', trigger: 'blur' },
    { type: 'email', message: '邮箱格式不正确', trigger: 'blur' }
  ],
  code: [{ required: true, message: '请输入验证码', trigger: 'blur' }]
}
const regForm = reactive({ username: '', password: '', email: '', code: '', nickname: '' })
const regRules = {
  username: [{ required: true, min: 3, max: 20, message: '用户名长度需 3-20', trigger: 'blur' }],
  password: [{ required: true, min: 6, max: 32, message: '密码长度需 6-32', trigger: 'blur' }],
  email: [
    { required: true, message: '请输入邮箱', trigger: 'blur' },
    { type: 'email', message: '邮箱格式不正确', trigger: 'blur' }
  ],
  code: [{ required: true, message: '请输入验证码', trigger: 'blur' }]
}
// 验证码倒计时（登录/注册共用）
const codeCountdown = ref(0)
let countdownTimer = null
const emailLoginRef = ref(null)
const regRef = ref(null)

function saveLogin(data) {
  localStorage.setItem('token', data.token)
  localStorage.setItem('user', JSON.stringify(data.user))
  // 切换到该账号名下的自在居数据（不同账号各存各的）
  reloadForUser(data.user && data.user.username)
  router.push('/analyze')
}
async function handleLogin() {
  loading.value = true
  try {
    const res = await request.post('/auth/login', loginForm)
    if (res.code === 200) {
      ElMessage.success('登录成功，欢迎回来')
      saveLogin(res.data)
    } else {
      ElMessage.error(res.message)
    }
  } finally {
    loading.value = false
  }
}
// 发送验证码：purpose = LOGIN / REGISTER
async function sendEmailCode(purpose) {
  const email = purpose === 'LOGIN' ? emailLoginForm.email : regForm.email
  if (!email) {
    ElMessage.warning('请先输入邮箱')
    return
  }
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRe.test(email)) {
    ElMessage.warning('邮箱格式不正确')
    return
  }
  try {
    const res = await request.post('/auth/email/code', { email, purpose })
    if (res.code === 200) {
      ElMessage.success('验证码已发送，请查收邮件')
      startCountdown()
    } else {
      ElMessage.error(res.message)
    }
  } catch (e) {
    // request 拦截器已弹错，这里不再重复
  }
}
function startCountdown() {
  codeCountdown.value = 60
  clearInterval(countdownTimer)
  countdownTimer = setInterval(() => {
    codeCountdown.value -= 1
    if (codeCountdown.value <= 0) {
      clearInterval(countdownTimer)
      codeCountdown.value = 0
    }
  }, 1000)
}
async function handleEmailLogin() {
  if (!emailLoginRef.value) return
  const valid = await emailLoginRef.value.validate().catch(() => false)
  if (!valid) return
  loading.value = true
  try {
    const res = await request.post('/auth/email/login', emailLoginForm)
    if (res.code === 200) {
      ElMessage.success('登录成功，欢迎回来')
      saveLogin(res.data)
    } else {
      ElMessage.error(res.message)
    }
  } finally {
    loading.value = false
  }
}
async function handleRegister() {
  if (!regRef.value) return
  const valid = await regRef.value.validate().catch(() => false)
  if (!valid) return
  loading.value = true
  try {
    const res = await request.post('/auth/register', regForm)
    if (res.code === 200) {
      ElMessage.success('注册成功，正在进入系统')
      saveLogin(res.data)
    } else {
      ElMessage.error(res.message)
    }
  } finally {
    loading.value = false
  }
}
</script>
<style scoped>
.login-page {
  position: relative;
  display: flex;
  min-height: 100vh;
  background: #f5ecdb;
}
.brand-panel,
.form-panel {
  position: relative;
  z-index: 1;
}

/* ===== 左侧品牌区 ===== */
.brand-panel {
  /* 左栏占屏幕 1/3（原 1/4 用户嫌窄），右栏占 2/3 */
  flex: 0 0 33.333%;
  max-width: 460px;
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 48px 24px;
  /* ⚠️ 这里原先是 color:#fffdf6（给深色封面用的近白字）。内页换成宣纸之后，
     这个声明成了陷阱：任何没写 color 的子元素都会变成白字压白纱 = 隐形。
     改成墨褐，和全站统一。 */
  color: var(--text-1);
  /* ⚠️ 这层不能用「半透明白纱」：登录页的布景是夜樱（深色底），
     白纱 0.44 合成出来是一块灰紫雾，0.6 也还是灰 —— 半透明只会让深底透上来发灰。
     左栏要的是「一扇纸屏风」，所以底色接近不透明（0.9 上下），
     布景由右半边透出来即可，两边一纸一夜反而更有层次。 */
  background: linear-gradient(160deg,
    rgba(255, 253, 246, 0.94) 0%,
    rgba(252, 244, 229, 0.9) 54%,
    rgba(248, 238, 219, 0.92) 100%);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  border-right: 1px solid rgba(201, 153, 47, 0.22);
}
.brand-scan {
  position: absolute; top: 0; left: 0; right: 0;
  height: 3px;
  background: linear-gradient(90deg, transparent, #c09a2c, #8a2b1e, #b8232f, transparent);
  animation: scanX 3s linear infinite;
  box-shadow: 0 0 12px rgba(201, 153, 47, 0.8);
}
@keyframes scanX {
  0% { transform: translateX(-100%); }
  100% { transform: translateX(100%); }
}
.brand-panel::before,
.brand-panel::after {
  content: '';
  position: absolute;
  border-radius: 50%;
  filter: blur(80px);
  opacity: 0.15;
}
.brand-panel::before {
  width: 360px; height: 360px;
  background: #c09a2c;
  top: -100px; right: -90px;
}
.brand-panel::after {
  width: 300px; height: 300px;
  background: #8a2b1e;
  bottom: -80px; left: -70px;
}
.brand-inner, .features { position: relative; z-index: 1; }
.logo {
  margin-bottom: 14px;
  filter: drop-shadow(0 0 18px rgba(201, 153, 47, 0.5));
}
.logo svg { width: 48px; height: 48px; }
.brand-title {
  margin: 0;
  /* 左栏 1/3（约 460px）：28px + 2px 字距的 10 字标题约 300px，栏内放得下不折行 */
  font-size: 28px; letter-spacing: 2px; line-height: 1.3;
  background: linear-gradient(100deg, #7d5a0c, #b8860b 38%, #d4b45c 54%, #96690a 78%, #7d5a0c);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 0 18px rgba(184, 134, 11, 0.35));
}
/* 「金声玉振 · 观情鉴心」原来用 rgba(201,153,47,.6)：0.6 的描金压在灰粉雾上，
   合成出来只有 1.4:1，等于没写。改实色深金，仍弱于主标题，但读得出。 */
.brand-inner .en {
  margin: 8px 0 16px;
  font-size: 13px;
  letter-spacing: 3px;
  /* 2026-11-17：原来写死 #96700e。墨夜下左栏是深玻璃，深金压上去几乎看不见 ——
     改走令牌，浅色仍是同一档暗金，深色自动换成亮金。 */
  color: var(--gold-3);
}
.brand-inner .desc {
  font-size: 13px;
  line-height: 1.8;
  color: var(--text-2);
}
.features {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.feature {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: var(--text-1);
  background: rgba(201, 153, 47, 0.06);
  border: 1px solid rgba(201, 153, 47, 0.22);
  border-radius: 4px;
  padding: 10px 14px;
  backdrop-filter: blur(4px);
  transition: all 0.2s;
}
.feature:hover {
  border-color: rgba(201, 153, 47, 0.55);
  box-shadow: 0 0 14px rgba(201, 153, 47, 0.15);
  transform: translateX(4px);
}
.feature .el-icon { font-size: 20px; color: #c09a2c; filter: drop-shadow(0 0 6px rgba(201, 153, 47, 0.6)); }

/* ===== 实时情感数据流 ===== */
.data-stream {
  position: relative;
  z-index: 1;
  margin-top: 22px;
  max-width: 420px;
}
.stream-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}
.stream-title {
  font-family: var(--font-num);
  font-size: 12px;
  letter-spacing: 2px;
  color: var(--text-2);
}
.stream-live {
  display: flex;
  align-items: center;
  gap: 5px;
  font-family: var(--font-num);
  font-size: 11px;
  letter-spacing: 2px;
  color: #b8232f;
}
.stream-live i {
  width: 6px; height: 6px;
  border-radius: 50%;
  background: #b8232f;
  box-shadow: 0 0 8px #b8232f;
  animation: statusPulse 1.2s ease-in-out infinite;
}
.stream-window {
  position: relative;
  height: 168px;
  overflow: hidden;
  border: 1px solid rgba(201, 153, 47, 0.22);
  border-radius: 4px;
  /* 2026-11-17：原来写死米白 .6，墨夜下左栏里浮出一块灰白玻璃，
     里面的字（已改令牌=浅色）压上去反而看不见 —— 改走 --panel 跟主题翻。 */
  background: var(--panel);
  backdrop-filter: blur(4px);
}
.stream-window::after {
  content: '';
  position: absolute;
  left: 0; right: 0; top: 0;
  height: 40px;
  /* 掩膜颜色必须跟窗口自身底一致，否则墨夜下会在深底上盖一条白雾（原来写死米白 .9） */
  background: linear-gradient(180deg, var(--panel), transparent);
  pointer-events: none;
  z-index: 2;
}
.stream-window::before {
  content: '';
  position: absolute;
  left: 0; right: 0; bottom: 0;
  height: 40px;
  background: linear-gradient(0deg, var(--panel), transparent);
  pointer-events: none;
  z-index: 2;
}
.stream-track {
  animation: streamUp 16s linear infinite;
}
@keyframes streamUp {
  0% { transform: translateY(0); }
  100% { transform: translateY(-50%); }
}
.stream-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  font-size: 12px;
  border-bottom: 1px solid rgba(201, 153, 47, 0.08);
  white-space: nowrap;
  overflow: hidden;
}
.sr-sent {
  flex: 0 0 34px;
  text-align: center;
  font-size: 10px;
  padding: 1px 0;
  border-radius: 4px;
}
.sr-score {
  flex: 0 0 38px;
  font-family: var(--font-num);
  font-size: 12px;
  font-weight: 700;
}
.sr-text {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--text-2);
}
.s-1 { color: #3f9e78; text-shadow: 0 0 8px rgba(63, 158, 120, 0.5); }
.s--1 { color: #c0503f; text-shadow: 0 0 8px rgba(224, 112, 95, 0.5); }
.s-0 { color: var(--gold-2); text-shadow: 0 0 8px rgba(168, 112, 10, 0.5); }
/* ===== 右侧表单区 ===== */
.form-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 32px;
  background: transparent;
}
.form-card {
  width: 400px;
  max-width: 100%;
  position: relative;
  padding: 36px 38px 30px;
  animation: cardEnter 0.7s cubic-bezier(0.22, 1, 0.36, 1);
}
@keyframes cardEnter {
  from { opacity: 0; transform: translateY(26px) scale(0.96); filter: blur(6px); }
  to { opacity: 1; transform: translateY(0) scale(1); filter: blur(0); }
}
/* 登录卡旋转流光边框 */
.form-card::before {
  content: '';
  position: absolute;
  inset: -1px;
  border-radius: 4px;
  padding: 1px;
  /* 原来是五秒一圈的彩虹锥形渐变描边 —— 霓虹感太重，和宣纸描金不是一路。
     换成静态三段金：左上亮、中段淡、右下收深，像金属框受一道光。 */
  background: linear-gradient(135deg,
    rgba(192, 154, 44, 0.9) 0%,
    rgba(184, 134, 11, 0.24) 34%,
    rgba(212, 180, 92, 0.5) 56%,
    rgba(150, 105, 10, 0.85) 100%);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  mask-composite: exclude;
  pointer-events: none;
}
.form-corner-tl,
.form-corner-br {
  position: absolute;
  width: 26px; height: 26px;
  border: 2px solid #c09a2c;
  filter: drop-shadow(0 0 6px rgba(201, 153, 47, 0.8));
  opacity: 0.85;
}
.form-corner-tl { top: -2px; left: -2px; border-right: none; border-bottom: none; border-radius: 4px 0 0 0; }
.form-corner-br { bottom: -2px; right: -2px; border-left: none; border-top: none; border-radius: 0 0 16px 0; }
.form-title {
  margin: 0; font-size: 24px; color: var(--text-1);
  text-shadow: 0 0 14px rgba(201, 153, 47, 0.3);
}
.form-sub { margin: 8px 0 20px; font-size: 14px; color: var(--cyber-text-dim); }
.auth-tabs :deep(.el-tabs__item) { font-size: 15px; }
.submit-btn {
  width: 100%;
  margin-top: 6px;
  border-radius: 4px;
  letter-spacing: 2px;
  font-weight: 600;
}
/* 邮箱验证码：输入框 + 发送按钮并排 */
.code-row {
  display: flex;
  gap: 10px;
  width: 100%;
}
.code-row .el-input {
  flex: 1;
}
.code-btn {
  flex: 0 0 112px;
  border-radius: 4px;
  letter-spacing: 1px;
  white-space: nowrap;
}
/* 登录方式切换 */
.login-switch {
  margin-top: 14px;
  text-align: center;
  font-size: 13px;
  color: var(--text-3);
}
.switch-link {
  color: var(--gold-2);
  cursor: pointer;
  transition: color 0.2s;
}
.switch-link:hover {
  color: var(--gold-1);
  text-decoration: underline;
}
/* 右栏是布景本身，深浅不定：深墨字在夜樱上看不见，浅字在浅底上又会消失。
   给一枚半透明深色小药丸兜住，两种底都读得出。 */
.copyright {
  margin-top: 26px;
  padding: 4px 13px;
  border-radius: 999px;
  font-size: 12px;
  letter-spacing: 1px;
  color: rgba(255, 253, 246, 0.9);
  background: rgba(44, 30, 22, 0.34);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
}

/* ===== 移动端适配 ===== */
@media (max-width: 860px) {
  .login-page { flex-direction: column; }
  .brand-panel { flex: none; padding: 40px 28px; min-height: 240px; }
  /* 窄屏上左栏会占掉半屏，登录表单被挤到折叠线以下。
     特性条目和数据流是「展示用」的，先让位给能操作的部分。 */
  .features, .data-stream { display: none; }
  .form-panel { padding: 32px 20px; }
  .form-card { padding: 28px 24px; }
}
/* 手机：标题 33px + 4px 字距 = 每字 37px，10 个字要 370px，
   而 390 屏减去左右 28px 内边距只剩 334 —— 一定会把「系统」折到第二行。
   收到 24px/1.5 字距后单行放得下，同时保住标题的仪式感。 */
@media (max-width: 640px) {
  .brand-panel { padding: 30px 18px 26px; min-height: 0; }
  .brand-title { font-size: 24px; letter-spacing: 1.5px; line-height: 1.35; }
  .brand-inner .en { font-size: 11.5px; letter-spacing: 2px; margin: 6px 0 12px; }
  .brand-inner .desc { font-size: 13px; line-height: 1.8; }
  .logo { margin-bottom: 12px; }
  .form-panel { padding: 20px 12px 28px; }
  .form-card { padding: 22px 16px; }
  /* 表单标题与页签也收一档，否则「登录 / 注册」两枚页签会贴边 */
  .form-title { font-size: 21px; }
  /* 页签是 el-tabs（类名 .auth-tabs），内部节点要 :deep 才够得着 */
  .auth-tabs :deep(.el-tabs__item) { font-size: 14px; height: 42px; line-height: 42px; padding: 0 6px; }
  .login-btn, .submit-btn { height: 46px; font-size: 15px; }
}
</style>
