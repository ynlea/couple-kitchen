<template>
  <page-shell show-back back-title="用户管理" :back-fallback-url="ADMIN_HUB_ROUTE" :scrollable="false">
    <view class="pu-page">
      <view class="pu-toolbar">
        <view class="pu-search-row">
          <view class="pu-search">
            <line-icon class="pu-search__icon" name="search" size="28rpx" />
            <input
              v-model="keyword"
              class="pu-search__input"
              confirm-type="search"
              maxlength="60"
              placeholder="搜昵称"
              @confirm="handleSearch"
            />
            <view v-if="keyword" class="pu-search__clear" @tap="clearSearch">
              <line-icon name="close" size="20rpx" />
            </view>
          </view>
          <button class="pu-search-btn" hover-class="pu-btn--pressed" @tap="handleSearch">
            搜索
          </button>
        </view>

        <view class="pu-summary">
          <text class="pu-summary__text">共 {{ total }} 位用户 · 点卡片管理平台角色</text>
        </view>
      </view>

      <scroll-view :scroll-y="true" class="pu-scroll">
        <view class="pu-list">
          <view v-if="isLoading && users.length === 0" class="pu-state journal-card">
            <line-icon name="user-family" size="64rpx" />
            <text class="pu-state__title">正在加载用户列表…</text>
          </view>

          <view v-else-if="loadError && users.length === 0" class="pu-state journal-card">
            <line-icon name="info" size="64rpx" />
            <text class="pu-state__title">加载失败</text>
            <text class="pu-state__desc">{{ loadError }}</text>
            <button class="pu-state__btn" hover-class="pu-btn--pressed" @tap="loadUsers">
              重新加载
            </button>
          </view>

          <view v-else-if="users.length === 0" class="pu-state journal-card">
            <line-icon name="user" size="64rpx" />
            <text class="pu-state__title">没有找到匹配用户</text>
          </view>

          <view
            v-for="user in users"
            :key="user.id"
            class="pu-card journal-card"
            hover-class="pu-card--pressed"
            @tap="openUserActions(user)"
          >
            <view class="pu-card__head">
              <text class="pu-card__name">{{ user.nickname?.trim() || '微信用户' }}</text>
              <view class="pu-card__badges">
                <text
                  v-if="user.effectivePlatformRole === 'admin'"
                  class="pu-badge pu-badge--primary"
                >
                  {{ user.revocable ? '管理员' : '白名单管理员' }}
                </text>
              </view>
            </view>

            <text class="pu-card__line">
              家庭：{{ user.household?.name?.trim() || (user.household ? '未命名家庭' : '未加入家庭') }} ·
              注册于 {{ formatDate(user.createdAt) }}
            </text>
          </view>

          <view v-if="totalPages > 1" class="pu-pager">
            <button
              class="pu-pager__btn"
              hover-class="pu-btn--pressed"
              :disabled="page <= 1 || isLoading"
              @tap="changePage(page - 1)"
            >
              上一页
            </button>
            <text class="pu-pager__info">{{ page }} / {{ totalPages }}</text>
            <button
              class="pu-pager__btn"
              hover-class="pu-btn--pressed"
              :disabled="page >= totalPages || isLoading"
              @tap="changePage(page + 1)"
            >
              下一页
            </button>
          </view>

          <view class="pu-spacer" />
        </view>
      </scroll-view>
    </view>

    <!-- 用户处置底部弹层 -->
    <template #floating>
      <app-bottom-sheet
        :open="Boolean(selectedUser)"
        :title="selectedUser?.nickname?.trim() || '微信用户'"
        :description="selectedUser?.household?.name?.trim() || (selectedUser?.household ? '未命名家庭' : '未加入家庭')"
        icon="security-check"
        variant="floating"
        :busy="isMutating"
        @close="closeUserActions"
      >
        <view v-if="selectedUser" class="pu-sheet">
          <view class="pu-sheet__meta">
            <text class="pu-sheet__meta-line">用户 ID：{{ selectedUser.id }}</text>
            <text class="pu-sheet__meta-line">
              当前角色：{{ selectedUser.effectivePlatformRole === 'admin' ? '平台管理员' : '普通用户' }}
            </text>
            <text class="pu-sheet__meta-line">
              注册日期：{{ formatDate(selectedUser.createdAt) }}
            </text>
          </view>

          <view class="pu-sheet__actions">
            <button
              class="pu-action-btn"
              hover-class="pu-btn--pressed"
              :disabled="isMutating || !canToggleRole(selectedUser)"
              @tap="handleTogglePlatformRole(selectedUser)"
            >
              {{
                selectedUser.effectivePlatformRole === 'admin'
                  ? (selectedUser.revocable ? '撤销平台管理员' : '白名单管理员不可撤销')
                  : '授予平台管理员'
              }}
            </button>
          </view>
        </view>
      </app-bottom-sheet>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, ref } from 'vue'
import AppBottomSheet from '../../components/app-bottom-sheet/index.vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { ADMIN_HUB_ROUTE } from '../../constants/navigation'
import {
  listPlatformUsers,
  setPlatformUserRole
} from '../../services/admin'
import { useAuthStore } from '../../stores/auth'
import { useThemeStore } from '../../stores/theme'
import type { PlatformUserItem } from '../../types/admin'
import { ensurePlatformAdminAccess } from '../../utils/admin-platform-guard'
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'

const PAGE_SIZE = 20

const authStore = useAuthStore()
const themeStore = useThemeStore()

const users = ref<PlatformUserItem[]>([])
const total = ref(0)
const page = ref(1)
const keyword = ref('')
const isLoading = ref(false)
const loadError = ref('')

const selectedUser = ref<PlatformUserItem | null>(null)
const isMutating = ref(false)

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))

useDidShow(() => {
  void loadUsers()
})

async function loadUsers () {
  const allowed = await ensurePlatformAdminAccess()
  if (!allowed || !authStore.accessToken) return

  isLoading.value = true
  loadError.value = ''
  try {
    const res = await listPlatformUsers(authStore.accessToken, {
      query: keyword.value.trim() || undefined,
      page: page.value,
      pageSize: PAGE_SIZE
    })
    users.value = res.items
    total.value = res.total
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '加载用户失败'
  } finally {
    isLoading.value = false
  }
}

function handleSearch () {
  triggerLightHaptic()
  page.value = 1
  void loadUsers()
}

function clearSearch () {
  keyword.value = ''
  page.value = 1
  void loadUsers()
}

function changePage (nextPage: number) {
  if (nextPage < 1 || nextPage > totalPages.value) return
  triggerLightHaptic()
  page.value = nextPage
  void loadUsers()
}

function formatDate (iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function isSelf (user: PlatformUserItem) {
  return authStore.user?.id === user.id
}

function canToggleRole (user: PlatformUserItem) {
  if (isSelf(user)) return false
  if (user.effectivePlatformRole === 'admin' && !user.revocable) return false
  return true
}

function openUserActions (user: PlatformUserItem) {
  triggerLightHaptic()
  selectedUser.value = user
}

function closeUserActions () {
  if (isMutating.value) return
  selectedUser.value = null
}

function replaceUser (updated: PlatformUserItem) {
  users.value = users.value.map(item => (item.id === updated.id ? updated : item))
  if (selectedUser.value?.id === updated.id) {
    selectedUser.value = updated
  }
}

async function handleTogglePlatformRole (user: PlatformUserItem) {
  if (!authStore.accessToken || isMutating.value || !canToggleRole(user)) return
  const nextRole = user.effectivePlatformRole === 'admin' ? 'none' : 'admin'
  const { confirm } = await Taro.showModal({
    title: nextRole === 'admin' ? '授予平台管理员？' : '撤销平台管理员？',
    content: `确定将「${user.nickname || user.email || user.id}」${nextRole === 'admin' ? '设为平台管理员' : '降为普通用户'}吗？`,
    confirmText: '确认',
    confirmColor: nextRole === 'none' ? themeStore.chrome.danger : themeStore.chrome.confirm
  })
  if (!confirm) return

  isMutating.value = true
  try {
    const res = await setPlatformUserRole(authStore.accessToken, user.id, nextRole)
    replaceUser(res.user)
    triggerMediumHaptic()
    Taro.showToast({ title: '角色已更新', icon: 'success' })
  } catch (error) {
    Taro.showToast({
      title: error instanceof Error ? error.message : '操作失败',
      icon: 'none'
    })
  } finally {
    isMutating.value = false
  }
}
</script>

<style lang="scss">
.pu-search-btn::after,
.pu-state__btn::after,
.pu-pager__btn::after,
.pu-action-btn::after {
  border: 0;
}

.pu-btn--pressed {
  transform: scale(0.97);
  opacity: 0.9;
}

.pu-page {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  padding: 12rpx 24rpx 0;
  box-sizing: border-box;
}

.pu-toolbar {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  gap: 10rpx;
  padding-bottom: 10rpx;
}

.pu-search-row {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.pu-search {
  display: flex;
  min-width: 0;
  flex: 1;
  height: 70rpx;
  align-items: center;
  gap: 10rpx;
  padding: 0 18rpx 0 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  box-shadow: var(--card-shadow-sm);
}

.pu-search__icon {
  flex-shrink: 0;
  color: var(--text-muted);
}

.pu-search__input {
  min-width: 0;
  flex: 1;
  height: 100%;
  color: var(--text);
  font-size: 24rpx;
}

.pu-search__clear {
  display: flex;
  width: 38rpx;
  height: 38rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--paper-warm);
}

.pu-search-btn {
  display: inline-flex;
  height: 70rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 26rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 23rpx;
  font-weight: 700;
  line-height: 1;
  box-shadow: var(--cta-shadow);
}

.pu-summary {
  padding: 0 6rpx;
}

.pu-summary__text {
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.pu-scroll {
  flex: 1;
  min-height: 0;
}

.pu-list {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.pu-spacer {
  height: calc(28rpx + env(safe-area-inset-bottom));
}

.pu-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  margin-top: 24rpx;
  padding: 56rpx 32rpx;
  text-align: center;
}

.pu-state__title {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.pu-state__desc {
  color: var(--text-secondary);
  font-size: 22rpx;
}

.pu-state__btn {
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

.pu-card {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  padding: 20rpx;
  border: 1rpx solid var(--border-soft);
  box-shadow: var(--card-shadow-sm);
}

.pu-card--pressed {
  background: var(--paper-warm);
}

.pu-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
}

.pu-card__name {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pu-card__badges {
  display: flex;
  flex-shrink: 0;
  gap: 6rpx;
}

.pu-badge {
  padding: 3rpx 12rpx;
  border-radius: var(--radius-pill);
  font-size: 19rpx;
  font-weight: 700;
}

.pu-badge--primary {
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.pu-badge--danger {
  background: var(--danger-bg);
  color: var(--danger);
}

.pu-card__line {
  color: var(--text-secondary);
  font-size: 21rpx;
  line-height: 1.4;
}

.pu-pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 20rpx;
  padding: 12rpx 0;
}

.pu-pager__btn {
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

.pu-pager__btn[disabled] {
  opacity: 0.4;
}

.pu-pager__info {
  color: var(--text-secondary);
  font-family: var(--font-num);
  font-size: 22rpx;
  font-weight: 700;
}

/* 弹层 */
.pu-sheet {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.pu-sheet__meta {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  padding: 16rpx 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 18rpx;
  background: var(--paper);
}

.pu-sheet__meta-line {
  color: var(--text-secondary);
  font-size: 21rpx;
  word-break: break-all;
}

.pu-sheet__actions {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.pu-action-btn {
  display: flex;
  width: 100%;
  height: 76rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text);
  font-size: 24rpx;
  font-weight: 700;
  line-height: 1;
}

.pu-action-btn--danger {
  border-color: transparent;
  background: var(--danger-bg);
  color: var(--danger);
}

.pu-action-btn[disabled] {
  opacity: 0.45;
}
</style>
