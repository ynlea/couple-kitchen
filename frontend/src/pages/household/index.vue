<template>
  <page-shell>
    <view class="household-page">
      <view class="household-card">
        <view class="household-card__head">
          <line-icon name="heart" size="54rpx" />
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
            <line-icon name="plus" size="32rpx" />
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
            <line-icon name="check" size="32rpx" />
            <text>{{ authStore.isLoading ? '加入中' : '加入并进入' }}</text>
          </button>
        </view>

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
    Taro.redirectTo({ url: MENU_ROUTE })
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
    Taro.redirectTo({ url: MENU_ROUTE })
  } catch {
    Taro.showToast({
      title: '邀请码不可用',
      icon: 'none'
    })
  }
}

function handleLogout () {
  authStore.logout()
  Taro.redirectTo({ url: LOGIN_ROUTE })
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
  position: relative;
  width: 100%;
  overflow: hidden;
  padding: 36rpx 32rpx 30rpx;
  background:
    linear-gradient(135deg, rgba(255, 240, 244, 0.46), transparent 56%),
    var(--card);
  border-radius: 16rpx 48rpx 48rpx 16rpx;
}

.household-card::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 4rpx solid var(--border);
  border-radius: 16rpx 48rpx 48rpx 16rpx;
  box-shadow: 8rpx 8rpx 0 var(--sakura-shadow);
  pointer-events: none;
}

.household-card::after {
  content: '';
  position: absolute;
  right: 16rpx;
  bottom: 12rpx;
  width: 118rpx;
  height: 88rpx;
  border: 4rpx solid rgba(223, 111, 145, 0.12);
  border-radius: 18rpx 36rpx 36rpx 18rpx;
  background:
    radial-gradient(circle at 36% 44%, rgba(247, 168, 189, 0.28) 0 14rpx, transparent 15rpx),
    linear-gradient(135deg, rgba(255, 240, 244, 0.42), transparent 62%);
  opacity: 0.42;
  pointer-events: none;
}

.household-card__head,
.household-tabs,
.household-form,
.household-logout {
  position: relative;
  z-index: 1;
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
  padding: 8rpx;
  border: 3rpx solid var(--border);
  border-radius: 18rpx;
  background: rgba(255, 250, 250, 0.76);
}

.household-tab {
  height: 64rpx;
  border-radius: 14rpx;
  color: var(--text-secondary);
  font-size: 25rpx;
  font-family: var(--font-body);
}

.household-tab--active {
  background: var(--card);
  color: var(--primary);
  font-weight: 700;
  box-shadow: 3rpx 3rpx 0 var(--sakura-shadow);
}

.household-form {
  margin-top: 30rpx;
}

.household-label {
  margin-bottom: 14rpx;
  color: var(--text);
  font-size: 26rpx;
  font-weight: 700;
}

.household-input {
  width: 100%;
  height: 84rpx;
  padding: 0 24rpx;
  border: 4rpx solid var(--border);
  border-radius: 16rpx 30rpx 30rpx 16rpx;
  background: rgba(255, 250, 250, 0.8);
  color: var(--text);
  font-size: 28rpx;
}

.household-input--code {
  font-size: 34rpx;
  font-weight: 700;
  letter-spacing: 0;
}

.household-submit {
  display: flex;
  width: 100%;
  height: 86rpx;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  margin-top: 24rpx;
  border: 5rpx solid var(--primary);
  border-radius: 18rpx 32rpx 32rpx 18rpx;
  background: var(--primary);
  color: #fff;
  font-size: 28rpx;
  font-weight: 700;
  font-family: var(--font-body);
  box-shadow: 5rpx 5rpx 0 var(--sakura-shadow);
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
