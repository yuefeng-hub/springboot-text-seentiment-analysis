<template>
  <!-- 得分圆环：周长全长给 dasharray，dashoffset 留空多少就是环「画到几成」。
       角度按 |score| * 30 归一（封顶 100），与原来那条 10px 横条同一套强度，
       换个呈现方式但不改判读标准。 -->
  <div class="score-ring" :class="{ tiny }" :style="rootStyle">
    <svg class="sr-svg" viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <!-- 每个实例一条渐变：id 必须唯一，否则同页多个环会全部引用第一个的颜色 -->
        <linearGradient :id="gid" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" :stop-color="color" stop-opacity="0.3" />
          <stop offset="100%" :stop-color="color" />
        </linearGradient>
      </defs>
      <circle class="sr-track" cx="60" cy="60" r="50" />
      <circle class="sr-bar" cx="60" cy="60" r="50" :stroke="'url(#' + gid + ')'"
              :style="{ '--len': LEN, '--off': offset }" />
    </svg>
    <div class="sr-center">
      <span class="sr-num" :class="{ long: text.length > 4 }">{{ text }}</span>
      <span v-if="cap" class="sr-cap">{{ cap }}</span>
    </div>
  </div>
</template>

<script setup>
import { computed, getCurrentInstance } from 'vue'

const props = defineProps({
  score: { type: [Number, String], default: 0 },
  size: { type: Number, default: 108 },
  cap: { type: String, default: '得 分' }
})

const LEN = 2 * Math.PI * 50

/* 渐变 id 用实例 uid：写在 setup 里的 let 计数器是每个实例各一份，
   永远只会加出 1，同页多个环会全部指向第一条渐变。 */
const gid = 'srg-' + (getCurrentInstance()?.uid ?? Math.random().toString(36).slice(2, 7))

/* 配色沿用存照楼原来那套：正绿 / 负红 / 中金。
   不跟 sentimentType 走 —— 个别记录 type 是中性而 score 有微值，看颜色更准。
   null / 缺字段统一收成 0：直接 String(null) 会把「null」印在环里。 */
const val = computed(() => {
  const n = Number(props.score)
  return Number.isFinite(n) ? n : 0
})
const color = computed(() => (val.value > 0 ? '#3f9e78' : val.value < 0 ? '#c9302b' : '#a8700a'))
const text = computed(() => String(val.value))
const tiny = computed(() => props.size < 70)
const offset = computed(() => {
  const pct = Math.min(100, Math.abs(val.value) * 30)
  return LEN * (1 - pct / 100)
})

/* 字号随直径走：108 时数字 28 / 小标 10，42 时数字 11 / 不显示小标 */
const rootStyle = computed(() => ({
  width: props.size + 'px',
  height: props.size + 'px',
  '--ring-color': color.value,
  '--num-fs': (props.size * 0.259).toFixed(2) + 'px',
  '--cap-fs': Math.max(9, props.size * 0.093).toFixed(2) + 'px'
}))
</script>

<style scoped>
.score-ring {
  position: relative;
  flex: none;
  display: flex; align-items: center; justify-content: center;
  color: var(--ring-color, #a8700a);
}
/* 与析言台情绪环的一圈动静呼应：这里只留一圈静止描金，两个一起转会晃眼。
   小尺寸（表格 / 卡片）省掉这圈，否则半径外扩显得糊。 */
.score-ring:not(.tiny)::before {
  content: '';
  position: absolute; inset: -7px;
  border-radius: 50%;
  border: 1px solid currentColor;
  opacity: 0.18;
}
.sr-svg {
  position: absolute; inset: 0;
  width: 100%; height: 100%;
  transform: rotate(-90deg);   /* 从 12 点起画 */
  overflow: visible;           /* 圆头线帽别被画布裁掉 */
}
.sr-track {
  fill: none;
  /* 用令牌而不是写死棕色：深色主题下底色转深，写死的棕轨会整个消失 */
  stroke: color-mix(in srgb, var(--gold-2) 22%, transparent);
  stroke-width: 8;
}
.sr-bar {
  fill: none;
  stroke-width: 8;
  stroke-linecap: round;
  stroke-dasharray: var(--len);
  stroke-dashoffset: var(--off);
  animation: ringGrow 0.95s cubic-bezier(0.22, 0.61, 0.36, 1) both;
  filter: drop-shadow(0 0 6px currentColor);
}
/* 小环上光晕会溢出格子，收掉 */
.tiny .sr-bar { filter: none; }
/* 初值也写成 var(--off)：万一某浏览器不在 keyframes 里解析自定义属性，
   动画不生效也不会把环画错，只是少了生长过程 */
@keyframes ringGrow {
  from { stroke-dashoffset: var(--len); }
  to { stroke-dashoffset: var(--off); }
}
.sr-center {
  position: relative;
  display: flex; flex-direction: column; align-items: center;
  line-height: 1;
}
.sr-num {
  font-family: var(--font-num);
  font-size: var(--num-fs, 28px);
  font-weight: 700; line-height: 1.1;
  color: currentColor;
  text-shadow: 0 0 16px color-mix(in srgb, currentColor 45%, transparent);
}
/* 带负号或两位小数（-1.69）时收一档，别顶到环壁上 */
.sr-num.long { font-size: calc(var(--num-fs, 28px) * 0.79); }
.tiny .sr-num { text-shadow: none; }
.sr-cap {
  margin-top: 2px;
  font-size: var(--cap-fs, 10px);
  letter-spacing: 3px;
  color: var(--text-3);
  transform: translateX(1.5px);  /* 字距 3px 会让末字后多一截，视觉上偏左，补回来 */
}
</style>
