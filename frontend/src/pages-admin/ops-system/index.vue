<template>
  <page-shell show-back back-title="版本与服务探测" :back-fallback-url="ADMIN_OPS_ROUTE" :scrollable="false">
    <view class="adm-fixed-page">
      <scroll-view :scroll-y="true" class="adm-scroll">
        <view class="adm-stack">
          <!-- 在线状态与响应质量可视卡 -->
          <view class="adm-hero journal-card">
            <view class="adm-card__head">
              <view class="adm-card__title-wrap">
                <view :class="['adm-icon-tray', healthState === 'ok' ? 'adm-icon-tray--accent' : 'adm-icon-tray--warm']">
                  <line-icon :name="healthState === 'error' ? 'info' : 'security-check'" size="36rpx" />
                </view>
                <view>
                  <text class="adm-card__title">{{ statusHeadline }}</text>
                  <text class="adm-card__sub">{{ versionComparisonText }}</text>
                </view>
              </view>
              <text :class="['adm-badge', healthBadgeClass]">{{ healthBadgeText }}</text>
            </view>

            <view class="adm-metric-grid">
              <view class="adm-metric">
                <text class="adm-metric__label">小程序版本</text>
                <text class="adm-metric__num adm-metric__num--primary">v{{ appVersion }}</text>
              </view>
              <view class="adm-metric">
                <text class="adm-metric__label">接口耗时</text>
                <text :class="['adm-metric__num', latencyNumClass]">
                  {{ healthLatencyMs !== null ? `${healthLatencyMs}ms` : '—' }}
                </text>
              </view>
            </view>

            <view class="adm-chart-block">
              <view class="adm-chart-block__head">
                <text class="adm-chart-block__title">服务响应质量</text>
                <text class="adm-chart-block__val">{{ latencyQuality.label }}</text>
              </view>
              <view class="adm-bar">
                <view
                  v-if="latencyQuality.pct > 0"
                  :class="['adm-bar__seg', `adm-bar__seg--${latencyQuality.tone}`]"
                  :style="{ width: `${latencyQuality.pct}%` }"
                />
              </view>
            </view>
          </view>

          <!-- 详细版本与构建参数 -->
          <view class="adm-card journal-card">
            <view class="adm-card__head">
              <text class="adm-card__title">运行明细</text>
              <text v-if="isVersionMatched !== null" :class="['adm-badge', isVersionMatched ? 'adm-badge--accent' : 'adm-badge--primary']">
                {{ isVersionMatched ? '版本一致' : '版本差异' }}
              </text>
            </view>

            <view class="adm-kv-list">
              <view class="adm-kv-row">
                <text class="adm-kv-row__label">小程序版本</text>
                <text class="adm-kv-row__val">v{{ appVersion }}</text>
              </view>
              <view class="adm-kv-row">
                <text class="adm-kv-row__label">后端版本</text>
                <text class="adm-kv-row__val">{{ health?.version ? `v${health.version}` : '—' }}</text>
              </view>
              <view v-if="health?.gitSha" class="adm-kv-row">
                <text class="adm-kv-row__label">提交编号</text>
                <text class="adm-kv-row__val">{{ health.gitSha.slice(0, 7) }}</text>
              </view>
              <view v-if="health?.builtAt" class="adm-kv-row">
                <text class="adm-kv-row__label">构建时间</text>
                <text class="adm-kv-row__val">{{ formatDateTime(health.builtAt) }}</text>
              </view>
              <view v-if="healthError" class="adm-kv-row">
                <text class="adm-kv-row__label">异常信息</text>
                <text class="adm-kv-row__val adm-kv-row__val--danger">{{ healthError }}</text>
              </view>
            </view>
          </view>

          <view class="adm-spacer" />
        </view>
      </scroll-view>

      <view class="adm-foot">
        <button
          class="adm-cta"
          hover-class="adm-btn--pressed"
          :disabled="isProbing"
          @tap="probeHealth"
        >
          <line-icon name="refresh" size="28rpx" />
          <text>{{ isProbing ? '正在探测…' : '重新探测后端' }}</text>
        </button>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import { useDidShow } from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { ADMIN_OPS_ROUTE } from '../../constants/navigation'
import { getBackendHealth } from '../../services/admin'
import type { BackendHealthStatus } from '../../types/admin'
import { triggerLightHaptic } from '../../utils/haptics'

/* global __APP_VERSION__ */
const appVersion = __APP_VERSION__

const health = ref<BackendHealthStatus | null>(null)
const healthLatencyMs = ref<number | null>(null)
const isProbing = ref(false)
const healthError = ref('')

const healthState = computed<'idle' | 'ok' | 'error'>(() => {
  if (healthError.value) return 'error'
  if (health.value?.status === 'ok') return 'ok'
  return 'idle'
})

const isVersionMatched = computed<boolean | null>(() => {
  if (!health.value?.version) return null
  return health.value.version === appVersion
})

const statusHeadline = computed(() => {
  if (isProbing.value) return '正在探测后端服务…'
  if (healthState.value === 'ok') return '后端服务连接正常'
  if (healthState.value === 'error') return '后端服务连接异常'
  return '等待探测'
})

const versionComparisonText = computed(() => {
  if (isVersionMatched.value === true) return '前后端版本号完全一致'
  if (isVersionMatched.value === false) return `后端运行 v${health.value?.version}，与当前端不一致`
  return '实时检测线上健康状态'
})

const healthBadgeText = computed(() => {
  if (isProbing.value) return '探测中'
  if (healthState.value === 'ok') return '在线'
  if (healthState.value === 'error') return '异常'
  return '待探测'
})

const healthBadgeClass = computed(() => {
  if (healthState.value === 'ok') return 'adm-badge--accent'
  if (healthState.value === 'error') return 'adm-badge--danger'
  return ''
})

const latencyNumClass = computed(() => {
  if (healthLatencyMs.value === null) return ''
  if (healthLatencyMs.value <= 250) return 'adm-metric__num--accent'
  if (healthLatencyMs.value <= 600) return 'adm-metric__num--primary'
  return 'adm-metric__num--danger'
})

const latencyQuality = computed(() => {
  if (healthError.value) return { label: '连接中断', tone: 'warn', pct: 18 }
  const ms = healthLatencyMs.value
  if (ms === null) return { label: '待检测', tone: 'muted', pct: 0 }
  if (ms <= 200) return { label: '极快', tone: 'accent', pct: 95 }
  if (ms <= 450) return { label: '良好', tone: 'primary', pct: 72 }
  return { label: '偏慢', tone: 'warn', pct: 40 }
})

useDidShow(() => {
  void probeHealth()
})

async function probeHealth () {
  triggerLightHaptic()
  isProbing.value = true
  healthError.value = ''
  const startedAt = Date.now()
  try {
    health.value = await getBackendHealth()
    healthLatencyMs.value = Math.max(1, Date.now() - startedAt)
  } catch (error) {
    healthError.value = error instanceof Error ? error.message : '后端健康检查失败'
    healthLatencyMs.value = null
  } finally {
    isProbing.value = false
  }
}

function formatDateTime (iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
</script>
