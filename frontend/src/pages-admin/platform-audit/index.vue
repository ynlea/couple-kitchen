<template>
  <page-shell show-back back-title="审计日志" :back-fallback-url="ADMIN_HUB_ROUTE" :scrollable="false">
    <view class="adm-fixed-page">
      <view class="adm-toolbar">
        <scroll-view :scroll-x="true" class="adm-chip-scroll">
          <view class="adm-chip-track">
            <button
              v-for="opt in PLATFORM_AUDIT_ACTION_OPTIONS"
              :key="opt.value || 'all'"
              :class="['adm-chip', { 'adm-chip--active': actionFilter === opt.value }]"
              hover-class="adm-btn--pressed"
              @tap="selectAction(opt.value)"
            >
              {{ opt.label }}
            </button>
          </view>
        </scroll-view>
      </view>

      <scroll-view :scroll-y="true" class="adm-scroll">
        <view class="adm-stack">
          <view v-if="isLoading && logs.length === 0" class="adm-state journal-card">
            <view class="adm-icon-tray">
              <line-icon name="history-file" size="38rpx" />
            </view>
            <text class="adm-state__title">正在加载审计日志…</text>
          </view>

          <view v-else-if="loadError && logs.length === 0" class="adm-state journal-card">
            <view class="adm-icon-tray adm-icon-tray--warm">
              <line-icon name="info" size="38rpx" />
            </view>
            <text class="adm-state__title">加载失败</text>
            <text class="adm-state__desc">{{ loadError }}</text>
            <button class="adm-btn adm-btn--solid adm-btn--compact" hover-class="adm-btn--pressed" @tap="loadLogs">
              重新加载
            </button>
          </view>

          <view v-else-if="logs.length === 0" class="adm-state journal-card">
            <view class="adm-icon-tray">
              <line-icon name="history-file" size="38rpx" />
            </view>
            <text class="adm-state__title">暂无匹配审计记录</text>
          </view>

          <template v-else>
            <view class="adm-section__head">
              <text class="adm-section__title">共 {{ total }} 条操作记录</text>
            </view>

            <view class="adm-timeline">
              <view v-for="log in logs" :key="log.id" class="adm-timeline__item">
                <view class="adm-timeline__rail">
                  <view :class="['adm-timeline__dot', actionDotClass(log.action)]" />
                  <view class="adm-timeline__line" />
                </view>

                <view class="adm-timeline__body journal-card">
                  <view class="adm-card__head">
                    <text :class="['adm-badge', actionBadgeClass(log.action)]">
                      {{ actionLabelOf(log.action) }}
                    </text>
                    <text class="pl-time">{{ formatDateTime(log.createdAt) }}</text>
                  </view>

                  <text class="pl-line">操作人：{{ partyLabelOf(log.actor) }}</text>
                  <text v-if="log.target" class="pl-line">目标：{{ partyLabelOf(log.target) }}</text>

                  <view v-if="log.fromValue || log.toValue" class="adm-code-box">
                    <text class="adm-code-box__text">{{ log.fromValue || '空' }} → {{ log.toValue || '空' }}</text>
                  </view>

                  <text v-if="log.ip" class="pl-ip">{{ log.ip }}</text>
                </view>
              </view>
            </view>
          </template>

          <view v-if="totalPages > 1" class="adm-pager">
            <button
              class="adm-btn adm-btn--sm"
              hover-class="adm-btn--pressed"
              :disabled="page <= 1 || isLoading"
              @tap="changePage(page - 1)"
            >
              上一页
            </button>
            <text class="adm-pager__info">{{ page }} / {{ totalPages }}</text>
            <button
              class="adm-btn adm-btn--sm"
              hover-class="adm-btn--pressed"
              :disabled="page >= totalPages || isLoading"
              @tap="changePage(page + 1)"
            >
              下一页
            </button>
          </view>

          <view class="adm-spacer" />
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

function isDangerAction (action: string) {
  return action.includes('revoke') || action.includes('disable') || action.includes('unbind') || action.includes('withdraw')
}

function actionDotClass (action: string) {
  if (isDangerAction(action)) return 'adm-timeline__dot--warn'
  if (action.includes('publish') || action.includes('grant') || action.includes('enable')) {
    return 'adm-timeline__dot--accent'
  }
  return ''
}

function actionBadgeClass (action: string) {
  if (isDangerAction(action)) return 'adm-badge--danger'
  if (action.includes('publish') || action.includes('grant') || action.includes('enable')) {
    return 'adm-badge--accent'
  }
  return 'adm-badge--primary'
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
.pl-time {
  color: var(--text-tertiary);
  font-family: var(--font-num);
  font-size: 20rpx;
}

.pl-line {
  color: var(--text);
  font-size: 22rpx;
  line-height: 1.4;
  word-break: break-all;
}

.pl-ip {
  color: var(--text-tertiary);
  font-family: var(--font-num);
  font-size: 19rpx;
}
</style>
