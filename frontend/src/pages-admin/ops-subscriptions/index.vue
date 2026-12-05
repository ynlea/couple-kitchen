<template>
  <page-shell show-back back-title="微信订阅额度" :back-fallback-url="ADMIN_OPS_ROUTE" :scrollable="false">
    <template #headerAction>
      <button class="adm-header-pill" hover-class="adm-btn--pressed" @tap="openReminders">
        <line-icon name="settings" size="24rpx" />
        <text>提醒设置</text>
      </button>
    </template>

    <view class="adm-fixed-page">
      <scroll-view :scroll-y="true" class="adm-scroll">
        <view class="adm-stack">
          <!-- 顶部汇总指标 + 覆盖率条 -->
          <view class="adm-hero journal-card">
            <view class="adm-metric-grid">
              <view class="adm-metric">
                <view class="adm-metric__head">
                  <text class="adm-metric__label">总剩余次数</text>
                  <line-icon name="wechat-reminder-bell" size="26rpx" />
                </view>
                <text :class="['adm-metric__num', totalGrantCount > 0 ? 'adm-metric__num--primary' : 'adm-metric__num--danger']">
                  {{ totalGrantCount }}
                </text>
                <text class="adm-metric__sub">可立即推送消息</text>
              </view>

              <view class="adm-metric">
                <view class="adm-metric__head">
                  <text class="adm-metric__label">已授权模板</text>
                  <line-icon name="check-done" size="26rpx" />
                </view>
                <text class="adm-metric__num adm-metric__num--accent">
                  {{ acceptedGrantCount }}/{{ grants.length }}
                </text>
                <text class="adm-metric__sub">微信一次性订阅</text>
              </view>
            </view>

            <view class="adm-chart-block">
              <view class="adm-chart-block__head">
                <text class="adm-chart-block__title">模板授权覆盖率</text>
                <text class="adm-chart-block__val">{{ coverageRate }}%</text>
              </view>
              <view class="adm-bar">
                <view
                  v-if="coverageRate > 0"
                  class="adm-bar__seg adm-bar__seg--accent"
                  :style="{ width: `${coverageRate}%` }"
                />
                <view
                  v-if="coverageRate < 100"
                  class="adm-bar__seg adm-bar__seg--muted"
                  :style="{ width: `${100 - coverageRate}%` }"
                />
              </view>
            </view>
          </view>

          <!-- 加载 / 错误态 -->
          <view v-if="isLoading && grants.length === 0" class="adm-state journal-card">
            <view class="adm-icon-tray">
              <line-icon name="wechat-reminder-bell" size="38rpx" />
            </view>
            <text class="adm-state__title">正在读取订阅额度…</text>
          </view>

          <view v-else-if="loadError && grants.length === 0" class="adm-state journal-card">
            <view class="adm-icon-tray adm-icon-tray--warm">
              <line-icon name="info" size="38rpx" />
            </view>
            <text class="adm-state__title">加载失败</text>
            <text class="adm-state__desc">{{ loadError }}</text>
            <button class="adm-btn adm-btn--solid adm-btn--compact" hover-class="adm-btn--pressed" @tap="loadGrants">
              重新加载
            </button>
          </view>

          <!-- 各类提醒模板卡片 -->
          <view v-for="grant in grants" :key="grant.kind" class="adm-card adm-card--compact journal-card">
            <view class="adm-card__head">
              <view class="adm-card__title-wrap">
                <view class="adm-icon-tray adm-icon-tray--sm">
                  <line-icon :name="kindIcon(grant.kind)" size="28rpx" />
                </view>
                <view>
                  <text class="adm-card__title">{{ kindLabel(grant.kind) }}</text>
                  <view class="ops-sub-meta">
                    <text :class="['adm-badge', statusBadgeClass(grant.status)]">
                      {{ statusLabel(grant.status) }}
                    </text>
                  </view>
                </view>
              </view>
              <view class="ops-sub-count">
                <text :class="['ops-sub-count__num', grant.availableCount === 0 ? 'ops-sub-count__num--zero' : '']">
                  {{ grant.availableCount }}
                </text>
                <text class="ops-sub-count__unit">次</text>
              </view>
            </view>

            <view class="adm-bar">
              <view
                v-if="grant.availableCount > 0"
                :class="['adm-bar__seg', grant.availableCount >= 3 ? 'adm-bar__seg--accent' : 'adm-bar__seg--primary']"
                :style="{ width: `${quotaBarPercent(grant.availableCount)}%` }"
              />
            </view>
          </view>

          <view class="adm-spacer" />
        </view>
      </scroll-view>

      <view class="adm-foot ops-sub-foot">
        <button
          class="adm-cta ops-sub-foot__main"
          hover-class="adm-btn--pressed"
          :disabled="grants.length === 0"
          @tap="handleTopUp"
        >
          <line-icon name="wechat-reminder-bell" size="28rpx" />
          <text>补充订阅授权</text>
        </button>
        <button
          class="adm-btn adm-btn--compact ops-sub-foot__refresh"
          hover-class="adm-btn--pressed"
          :disabled="isLoading"
          @tap="loadGrants"
        >
          <line-icon name="refresh" size="28rpx" />
        </button>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import type { IconName } from '../../constants/icons'
import {
  ADMIN_OPS_ROUTE,
  PROFILE_REMINDERS_ROUTE
} from '../../constants/navigation'
import {
  getNotificationPreferences,
  type NotificationGrantSummary,
  type NotificationKind,
  type NotificationPreferencesResponse
} from '../../services/notifications'
import { useAuthStore } from '../../stores/auth'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic } from '../../utils/haptics'
import {
  rememberSubscriptionGrants,
  topUpSubscriptionsOnUserGesture
} from '../../utils/subscription-topup'

const KIND_LABELS: Record<NotificationKind, string> = {
  anniversary_reminder: '纪念日提醒',
  health_cycle_reminder: '健康周期提醒',
  medicine_restock_reminder: '药品补货提醒',
  couple_note_reminder: '小事备忘提醒',
  work_task_completion: '工作任务完成'
}

const KIND_ICONS: Record<NotificationKind, IconName> = {
  anniversary_reminder: 'heart-like',
  health_cycle_reminder: 'period-tracker',
  medicine_restock_reminder: 'medicine-restock-reminder',
  couple_note_reminder: 'note-journal',
  work_task_completion: 'check-done'
}

const STATUS_LABELS: Record<NotificationGrantSummary['status'], string> = {
  accepted: '已授权',
  rejected: '已拒绝',
  none: '未授权'
}

const authStore = useAuthStore()

const notificationPref = ref<NotificationPreferencesResponse | null>(null)
const isLoading = ref(false)
const loadError = ref('')

const grants = computed(() =>
  (notificationPref.value?.grants ?? []).map(item => ({
    ...item,
    availableCount: Math.max(0, Math.trunc(Number(item.availableCount) || 0))
  }))
)

const totalGrantCount = computed(() =>
  grants.value.reduce((sum, item) => sum + item.availableCount, 0)
)

const acceptedGrantCount = computed(() =>
  grants.value.filter(item => item.status === 'accepted').length
)

const coverageRate = computed(() => {
  if (grants.value.length === 0) return 0
  return Math.round((acceptedGrantCount.value / grants.value.length) * 100)
})

useDidShow(() => {
  void loadGrants()
})

async function loadGrants () {
  const allowed = await ensureMainPageAccess()
  if (!allowed || !authStore.accessToken) return

  isLoading.value = true
  loadError.value = ''
  try {
    const pref = await getNotificationPreferences(authStore.accessToken)
    notificationPref.value = pref
    rememberSubscriptionGrants(pref.grants, authStore.accessToken)
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '订阅额度加载失败'
  } finally {
    isLoading.value = false
  }
}

function handleTopUp () {
  triggerLightHaptic()
  topUpSubscriptionsOnUserGesture()
  setTimeout(() => {
    void loadGrants()
  }, 1500)
}

function openReminders () {
  triggerLightHaptic()
  Taro.navigateTo({ url: PROFILE_REMINDERS_ROUTE })
}

function kindLabel (kind: NotificationKind) {
  return KIND_LABELS[kind] || kind
}

function kindIcon (kind: NotificationKind): IconName {
  return KIND_ICONS[kind] || 'wechat-reminder-bell'
}

function statusLabel (status: NotificationGrantSummary['status']) {
  return STATUS_LABELS[status] || status
}

function statusBadgeClass (status: NotificationGrantSummary['status']) {
  if (status === 'accepted') return 'adm-badge--accent'
  if (status === 'rejected') return 'adm-badge--danger'
  return ''
}

function quotaBarPercent (count: number) {
  return Math.min(100, Math.max(12, Math.round((count / 5) * 100)))
}
</script>

<style lang="scss">
.ops-sub-meta {
  margin-top: 6rpx;
}

.ops-sub-count {
  display: inline-flex;
  align-items: baseline;
  gap: 4rpx;
  flex-shrink: 0;
}

.ops-sub-count__num {
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 36rpx;
  font-weight: 700;
  line-height: 1;
}

.ops-sub-count__num--zero {
  color: var(--text-tertiary);
}

.ops-sub-count__unit {
  color: var(--text-tertiary);
  font-size: 20rpx;
  font-weight: 600;
}

.ops-sub-foot {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.ops-sub-foot__main {
  flex: 1;
}

.ops-sub-foot__refresh {
  width: 84rpx;
  height: 84rpx;
  padding: 0;
}
</style>
