<template>
  <page-shell>
    <view class="household-page">
      <view class="household-card journal-card">
        <view class="washi-strip" />
        <view class="household-card__head">
          <line-icon name="heart" size="60rpx" />
          <view>
            <text class="household-card__title">准备你们的小家</text>
            <text class="household-card__desc">创建一个小家，或输入邀请码加入对方的小家。</text>
          </view>
        </view>

        <view class="household-tabs">
          <button
            class="household-tab"
            :class="{ 'household-tab--active': mode === 'create' }"
            @tap="mode = 'create'"
          >
            创建小家
          </button>
          <button
            class="household-tab"
            :class="{ 'household-tab--active': mode === 'join' }"
            @tap="mode = 'join'"
          >
            加入小家
          </button>
        </view>

        <view v-if="mode === 'create'" class="household-form">
          <text class="household-label">小家名称</text>
          <input
            class="household-input"
            maxlength="64"
            placeholder="比如：今天也好好吃饭"
            :value="householdName"
            @input="handleHouseholdNameInput"
          />
          <button
            class="household-submit"
            :disabled="authStore.isLoading"
            @tap="handleCreateHousehold"
          >
            <line-icon name="plus" size="36rpx" />
            <text>{{ authStore.isLoading ? '创建中' : '创建并进入' }}</text>
          </button>
        </view>

        <view v-else class="household-form">
          <text class="household-label">邀请码</text>
          <input
            class="household-input household-input--code"
            maxlength="12"
            placeholder="输入对方给你的邀请码"
            :value="inviteCode"
            @input="handleInviteCodeInput"
          />
          <button
            class="household-submit"
            :disabled="authStore.isLoading || !inviteCode"
            @tap="handleJoinHousehold"
          >
            <line-icon name="check" size="36rpx" />
            <text>{{ authStore.isLoading ? '加入中' : '加入并进入' }}</text>
          </button>
        </view>

        <button class="household-logout" @tap="handleBrowseAsGuest">
          先随便逛逛
        </button>
        <button class="household-logout" @tap="handleLogout">
          换个账号登录
        </button>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { LOGIN_ROUTE, MENU_ROUTE } from '../../constants/navigation'
import { useAuthStore } from '../../stores/auth'
import { ensureHouseholdPageAccess } from '../../utils/auth-routing'
import { replaceAppRoute, switchPrimaryTab } from '../../utils/navigation'

type OnboardingMode = 'create' | 'join'

interface InputEvent {
  detail: {
    value: string
  }
}

const authStore = useAuthStore()
const mode = ref<OnboardingMode>('create')
const householdName = ref('')
const inviteCode = ref('')

useDidShow(() => {
  void ensureHouseholdPageAccess()
})

function handleHouseholdNameInput (event: InputEvent) {
  householdName.value = event.detail.value
}

function handleInviteCodeInput (event: InputEvent) {
  inviteCode.value = event.detail.value.trim().toUpperCase()
}

async function handleCreateHousehold () {
  try {
    await authStore.createCurrentHousehold(householdName.value)
    await switchPrimaryTab(MENU_ROUTE)
  } catch {
    Taro.showToast({
      title: '创建失败',
      icon: 'none'
    })
  }
}

async function handleJoinHousehold () {
  if (!inviteCode.value) return

  try {
    await authStore.joinCurrentHousehold(inviteCode.value)
    await switchPrimaryTab(MENU_ROUTE)
  } catch {
    Taro.showToast({
      title: '邀请码不可用',
      icon: 'none'
    })
  }
}

function handleBrowseAsGuest () {
  // 保持未登录游客态,回主界面浏览示例内容
  void switchPrimaryTab(MENU_ROUTE)
}

function handleLogout () {
  authStore.logout()
  void replaceAppRoute(LOGIN_ROUTE)
}
</script>

<style lang="scss">
.household-page {
  min-height: calc(100vh - var(--status-safe-top));
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 48rpx 32rpx;
}

.household-card {
  width: 100%;
  padding: 36rpx 32rpx 30rpx;
  border-radius: var(--radius-card);
}

.household-card__head,
.household-tabs,
.household-form,
.household-logout {
  position: relative;
  z-index: 2;
}

.household-card__head {
  display: flex;
  align-items: center;
  gap: 20rpx;
  color: var(--primary);
}

.household-card__title,
.household-card__desc,
.household-label {
  display: block;
}

.household-card__title {
  color: var(--text);
  font-size: 36rpx;
  font-weight: 700;
}

.household-card__desc {
  margin-top: 8rpx;
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.5;
}

.household-tabs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
  margin-top: 34rpx;
  padding: 6rpx;
  border: 2rpx solid var(--border);
  border-radius: 16rpx;
  background: var(--gray-bg);
}

.household-tab {
  height: 64rpx;
  border-radius: var(--radius-pill);
  color: var(--text-secondary);
  font-size: 25rpx;
  font-family: var(--font-body);
}

.household-tab--active {
  background: var(--card);
  color: var(--primary-strong);
  font-weight: 600;
  box-shadow: var(--card-shadow-sm);
}

.household-form {
  margin-top: 30rpx;
}

.household-label {
  margin-bottom: 14rpx;
  color: var(--text);
  font-size: 25rpx;
  font-weight: 600;
}

.household-input {
  width: 100%;
  height: 84rpx;
  padding: 0 24rpx;
  border: 2rpx solid var(--border-soft);
  border-radius: var(--radius-control);
  background: var(--paper-warm);
  color: var(--text);
  font-size: 27rpx;
}

.household-input--code {
  font-family: var(--font-num);
  font-size: 34rpx;
  font-weight: 600;
  letter-spacing: 2rpx;
}

.household-submit {
  display: flex;
  width: 100%;
  height: 86rpx;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  margin-top: 24rpx;
  border: 0;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 27rpx;
  font-weight: 600;
  font-family: var(--font-body);
  box-shadow: var(--cta-shadow);
}

.household-submit[disabled] {
  opacity: 0.68;
}

.household-logout {
  width: 100%;
  margin-top: 24rpx;
  padding: 18rpx 0 6rpx;
  color: var(--text-muted);
  font-size: 24rpx;
}
</style>
