<template>
  <page-shell show-back back-title="审计日志" :back-fallback-url="ADMIN_HUB_ROUTE" :scrollable="false">
    <view class="pl-page">
      <view class="pl-toolbar">
        <scroll-view :scroll-x="true" class="pl-filter-scroll">
          <view class="pl-filter-track">
            <view
              v-for="opt in PLATFORM_AUDIT_ACTION_OPTIONS"
              :key="opt.value || 'all'"
              :class="['pl-filter-tab', { 'pl-filter-tab--active': actionFilter === opt.value }]"
              @tap="selectAction(opt.value)"
            >
              <text class="pl-filter-tab__text">{{ opt.label }}</text>
            </view>
          </view>
        </scroll-view>

        <text class="pl-summary">共 {{ total }} 条操作审计记录</text>
      </view>

      <scroll-view :scroll-y="true" class="pl-scroll">
        <view class="pl-list">
          <view v-if="isLoading && logs.length === 0" class="pl-state journal-card">
            <line-icon name="history-file" size="64rpx" />
            <text class="pl-state__title">正在加载审计日志…</text>
          </view>

          <view v-else-if="loadError && logs.length === 0" class="pl-state journal-card">
            <line-icon name="info" size="64rpx" />
            <text class="pl-state__title">加载失败</text>
            <text class="pl-state__desc">{{ loadError }}</text>
            <button class="pl-state__btn" hover-class="pl-btn--pressed" @tap="loadLogs">
              重新加载
            </button>
          </view>

          <view v-else-if="logs.length === 0" class="pl-state journal-card">
            <line-icon name="history-file" size="64rpx" />
            <text class="pl-state__title">暂无匹配的审计记录</text>
          </view>

          <view v-for="log in logs" :key="log.id" class="pl-card journal-card">
            <view class="pl-card__head">
              <text class="pl-card__action">{{ actionLabelOf(log.action) }}</text>
              <text class="pl-card__time">{{ formatDateTime(log.createdAt) }}</text>
            </view>

            <text class="pl-card__line">
              操作人：{{ partyLabelOf(log.actor) }}
            </text>
            <text v-if="log.target" class="pl-card__line">
              目标对象：{{ partyLabelOf(log.target) }}
            </text>
            <text v-if="log.fromValue || log.toValue" class="pl-card__change">
              变更：{{ log.fromValue || '空' }} → {{ log.toValue || '空' }}
            </text>
            <text v-if="log.ip" class="pl-card__ip">来源地址：{{ log.ip }}</text>
          </view>

          <view v-if="totalPages > 1" class="pl-pager">
            <button
              class="pl-pager__btn"
              hover-class="pl-btn--pressed"
              :disabled="page <= 1 || isLoading"
              @tap="changePage(page - 1)"
            >
              上一页
            </button>
            <text class="pl-pager__info">{{ page }} / {{ totalPages }}</text>
            <button
              class="pl-pager__btn"
              hover-class="pl-btn--pressed"
              :disabled="page >= totalPages || isLoading"
              @tap="changePage(page + 1)"
            >
              下一页
            </button>
          </view>

          <view class="pl-spacer" />
        </view>
      </scroll-view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import { useDidShow } from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { ADMIN_HUB_ROUTE } from '../../constants/navigation'
import { listPlatformAuditLogs } from '../../services/admin'
import { useAuthStore } from '../../stores/auth'
import {
  PLATFORM_AUDIT_ACTION_OPTIONS,
  type PlatformAuditLog,
  type PlatformAuditParty
} from '../../types/admin'
import { ensurePlatformAdminAccess } from '../../utils/admin-platform-guard'
import { triggerLightHaptic } from '../../utils/haptics'

const PAGE_SIZE = 20
const ACTION_LABEL_MAP = new Map<string, string>(
  PLATFORM_AUDIT_ACTION_OPTIONS.map(item => [item.value, item.label])
)

const authStore = useAuthStore()

const actionFilter = ref('')
const logs = ref<PlatformAuditLog[]>([])
const total = ref(0)
const page = ref(1)
const isLoading = ref(false)
const loadError = ref('')

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))

useDidShow(() => {
  void loadLogs()
})

async function loadLogs () {
  const allowed = await ensurePlatformAdminAccess()
  if (!allowed || !authStore.accessToken) return

  isLoading.value = true
  loadError.value = ''
  try {
    const res = await listPlatformAuditLogs(authStore.accessToken, {
      action: actionFilter.value || undefined,
      page: page.value,
      pageSize: PAGE_SIZE
    })
    logs.value = res.items
    total.value = res.total
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '加载审计日志失败'
  } finally {
    isLoading.value = false
  }
}

function selectAction (action: string) {
  if (actionFilter.value === action) return
  triggerLightHaptic()
  actionFilter.value = action
  page.value = 1
  void loadLogs()
}

function changePage (nextPage: number) {
  if (nextPage < 1 || nextPage > totalPages.value) return
  triggerLightHaptic()
  page.value = nextPage
  void loadLogs()
}

function actionLabelOf (action: string) {
  return ACTION_LABEL_MAP.get(action) || action
}

function partyLabelOf (party: PlatformAuditParty) {
  const name = party.nickname?.trim()
  if (name && party.email) return `${name}（${party.email}）`
  return name || party.email || party.id
}

function formatDateTime (iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getMonth() + 1}月${date.getDate()}日 ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
</script>

<style lang="scss">
.pl-state__btn::after,
.pl-pager__btn::after {
  border: 0;
}

.pl-btn--pressed {
  transform: scale(0.97);
  opacity: 0.9;
}

.pl-page {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  padding: 12rpx 24rpx 0;
  box-sizing: border-box;
}

.pl-toolbar {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  gap: 10rpx;
  padding-bottom: 10rpx;
}

.pl-filter-scroll {
  width: 100%;
  white-space: nowrap;
}

.pl-filter-track {
  display: inline-flex;
  align-items: center;
  gap: 10rpx;
  padding: 2rpx 2rpx 4rpx;
}

.pl-filter-tab {
  display: inline-flex;
  height: 54rpx;
  flex-shrink: 0;
  align-items: center;
  padding: 0 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  box-sizing: border-box;
}

.pl-filter-tab--active {
  border-color: transparent;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  box-shadow: var(--cta-shadow);
}

.pl-filter-tab__text {
  color: var(--text);
  font-size: 21rpx;
  font-weight: 700;
}

.pl-filter-tab--active .pl-filter-tab__text {
  color: #fff;
}

.pl-summary {
  padding: 0 6rpx;
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.pl-scroll {
  flex: 1;
  min-height: 0;
}

.pl-list {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.pl-spacer {
  height: calc(28rpx + env(safe-area-inset-bottom));
}

.pl-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  margin-top: 24rpx;
  padding: 56rpx 32rpx;
  text-align: center;
}

.pl-state__title {
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
}

.pl-state__desc {
  color: var(--text-secondary);
  font-size: 22rpx;
}

.pl-state__btn {
  display: inline-flex;
  height: 64rpx;
  align-items: center;
  justify-content: center;
  margin-top: 8rpx;
  padding: 0 32rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 23rpx;
  font-weight: 700;
  line-height: 1;
}

.pl-card {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  padding: 18rpx 20rpx;
  border: 1rpx solid var(--border-soft);
  box-shadow: var(--card-shadow-sm);
}

.pl-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
}

.pl-card__action {
  padding: 3rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 20rpx;
  font-weight: 700;
}

.pl-card__time {
  color: var(--text-tertiary);
  font-family: var(--font-num);
  font-size: 20rpx;
}

.pl-card__line {
  color: var(--text);
  font-size: 22rpx;
  line-height: 1.4;
  word-break: break-all;
}

.pl-card__change {
  padding: 8rpx 12rpx;
  border-radius: 12rpx;
  background: var(--paper);
  color: var(--text-secondary);
  font-size: 20rpx;
  line-height: 1.45;
  word-break: break-all;
}

.pl-card__ip {
  color: var(--text-tertiary);
  font-family: var(--font-num);
  font-size: 19rpx;
}

.pl-pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 20rpx;
  padding: 12rpx 0;
}

.pl-pager__btn {
  display: inline-flex;
  height: 54rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 22rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text);
  font-size: 21rpx;
  font-weight: 700;
  line-height: 1;
}

.pl-pager__btn[disabled] {
  opacity: 0.4;
}

.pl-pager__info {
  color: var(--text-secondary);
  font-family: var(--font-num);
  font-size: 22rpx;
  font-weight: 700;
}
</style>
