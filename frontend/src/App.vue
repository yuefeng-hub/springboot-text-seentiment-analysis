<template>
  <!-- el-config-provider 只往下 provide 配置，不产生包裹元素（render 就是 renderSlot）；
       没有它，分页会退回英文「Total 20」 -->
  <el-config-provider :locale="zhCn">
    <div class="app-root">
      <router-view />
      <SplashScreen v-if="showSplash" @done="showSplash = false" />
      <!-- 全局漂浮霓虹光点 -->
      <span class="cyber-spark" style="left:12%;top:65%;--dx:220px;--dy:-430px;--sd:13s;--dl:0s"></span>
      <span class="cyber-spark sp-pink" style="left:78%;top:20%;--dx:-260px;--dy:380px;--sd:15s;--dl:2s"></span>
      <span class="cyber-spark sp-gold" style="left:45%;top:82%;--dx:200px;--dy:-360px;--sd:12s;--dl:5s"></span>
      <span class="cyber-spark" style="left:88%;top:70%;--dx:-180px;--dy:-320px;--sd:16s;--dl:8s"></span>
      <span class="cyber-spark sp-pink" style="left:30%;top:12%;--dx:260px;--dy:320px;--sd:14s;--dl:11s"></span>
    </div>
  </el-config-provider>
</template>

<script setup>
import { ref } from 'vue'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import SplashScreen from './components/SplashScreen.vue'

const showSplash = ref(true)
// 首页（长滚动 Landing）跳过古风启动动画：它是另一套视觉语言，
// 中间插一段 3.6s 金卷动画反而割裂；内页保持原样。
if (window.location.pathname === '/') showSplash.value = false
</script>

<style scoped>
.app-root {
  position: relative;
  min-height: 100vh;
}
</style>
