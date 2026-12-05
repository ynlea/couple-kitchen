<template>
  <page-shell show-back back-title="用户管理" :back-fallback-url="ADMIN_HUB_ROUTE" :scrollable="false">
    <view class="adm-fixed-page">
      <view class="adm-toolbar">
        <view class="adm-search-row">
          <view class="adm-search">
            <line-icon name="search" size="28rpx" />
            <input
              v-model="keyword"
              class="adm-search__input"
              confirm-type="search"
              maxlength="60"
              placeholder="搜索用户昵称"
              @confirm="handleSearch"
            />
            <view v-if="keyword" class="adm-search__clear" @tap="clearSearch">
              <line-icon name="close" size="20rpx" />
            </view>
          </view>
          <button class="adm-btn adm-btn--solid adm-btn--compact pu-search-btn" hover-class="adm-btn--pressed" @tap="handleSearch">
            搜索
          </button>
        </view>
      </view>

      <scroll-view :scroll-y="true" class="adm-scroll">
        <view class="adm-stack">
          <view v-if="isLoading && users.length === 0" class="adm-state journal-card">
            <view class="adm-icon-tray">
              <line-icon name="user-family" size="38rpx" />
            </view>
            <text class="adm-state__title">正在加载用户…</text>
          </view>

          <view v-else-if="loadError && users.length === 0" class="adm-state journal-card">
            <view class="adm-icon-tray adm-icon-tray--warm">
              <line-icon name="info" size="38rpx" />
            </view>
            <text class="adm-state__title">加载失败</text>
            <text class="adm-state__desc">{{ loadError }}</text>
            <button class="adm-btn adm-btn--solid adm-btn--compact" hover-class="adm-btn--pressed" @tap="loadUsers">
              重新加载
            </button>
          </view>

          <view v-else-if="users.length === 0" class="adm-state journal-card">
            <view class="adm-icon-tray">
              <line-icon name="user" size="38rpx" />
            </view>
            <text class="adm-state__title">没有匹配用户</text>
          </view>

          <template v-else>
            <view class="adm-section__head">
              <text class="adm-section__title">共 {{ total }} 位用户</text>
            </view>

            <view class="adm-nav-group journal-card">
              <button
                v-for="user in users"
                :key="user.id"
                class="adm-nav-row"
                hover-class="adm-row--pressed"
                @tap="openUserActions(user)"
              >
                <view :class="['adm-icon-tray adm-icon-tray--sm', user.effectivePlatformRole === 'admin' ? '' : 'adm-icon-tray--warm']">
                  <line-icon :name="user.effectivePlatformRole === 'admin' ? 'security-check' : 'user'" size="28rpx" />
                </view>
                <view class="adm-nav-row__body">
                  <text class="adm-nav-row__title">{{ user.nickname?.trim() || '微信用户' }}</text>
                  <text class="adm-nav-row__sub">
                    {{ user.household?.name?.trim() || (user.household ? '未命名家庭' : '未加入家庭') }} · {{ formatDate(user.createdAt) }}
                  </text>
                </view>
                <text
                  v-if="user.effectivePlatformRole === 'admin'"
                  class="adm-badge adm-badge--primary"
                >
                  {{ user.revocable ? '管理员' : '白名单' }}
                </text>
                <line-icon name="arrow-right" size="24rpx" class="adm-nav-row__arrow" />
              </button>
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

    <!-- 用户角色管理弹层 -->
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
        <view v-if="selectedUser" class="adm-sheet">
          <view class="adm-sheet-box">
            <view class="adm-kv-list">
              <view class="adm-kv-row">
                <text class="adm-kv-row__label">用户 ID</text>
                <text class="adm-kv-row__val">{{ selectedUser.id }}</text>
              </view>
              <view class="adm-kv-row">
                <text class="adm-kv-row__label">当前角色</text>
                <text class="adm-kv-row__val">
                  {{ selectedUser.effectivePlatformRole === 'admin' ? '平台管理员' : '普通用户' }}
                </text>
              </view>
              <view class="adm-kv-row">
                <text class="adm-kv-row__label">注册日期</text>
                <text class="adm-kv-row__val">{{ formatDate(selectedUser.createdAt) }}</text>
              </view>
            </view>
          </view>
        </view>

        <template #footer>
          <button
            v-if="selectedUser"
            :class="[
              'adm-btn pu-sheet-btn',
              selectedUser.effectivePlatformRole === 'admin' ? 'adm-btn--danger' : 'adm-btn--solid'
            ]"
            hover-class="adm-btn--pressed"
            :disabled="isMutating || !canToggleRole(selectedUser)"
            @tap="handleTogglePlatformRole(selectedUser)"
          >
            {{
              selectedUser.effectivePlatformRole === 'admin'
                ? (selectedUser.revocable ? '撤销平台管理员' : '白名单管理员不可撤销')
                : '授予平台管理员'
            }}
          </button>
        </template>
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
.pu-search-btn {
  height: 76rpx;
  padding: 0 28rpx;
}

.pu-sheet-btn {
  width: 100%;
  height: 82rpx;
  font-size: 26rpx;
}
</style>
