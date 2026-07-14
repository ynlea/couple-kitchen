<template>
  <page-shell>
    <view class="login-page">
      <view class="login-card journal-card">
        <view class="washi-strip" />
        <view class="login-card__mark">
          <line-icon name="heart" size="138rpx" />
        </view>
        <text class="login-card__title">先确认是你</text>
        <text class="login-card__desc">登录后会把菜单、订单和菜品记录放进你们的小家。</text>

        <button
          class="login-primary"
          :disabled="authStore.isLoading"
          @tap="handleWechatLogin"
        >
          <line-icon name="profile" size="42rpx" />
          <text>{{ authStore.isLoading ? '进入中' : '微信一键进入' }}</text>
        </button>

        <button
          v-if="mockLoginAction"
          class="login-secondary"
          :disabled="authStore.isLoading"
          @tap="handleMockLogin"
        >
          <line-icon name="check" size="34rpx" />
          <text>{{ mockLoginAction.label }}</text>
        </button>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { useAuthStore } from '../../stores/auth'
import { ensureLoginPageRedirect, routeAfterAuthState } from '../../utils/auth-routing'
import { prefetchSubscriptionGrants } from '../../utils/subscription-topup'

const authStore = useAuthStore()
const mockLoginAction = __ENABLE_MOCK_LOGIN__
  ? { label: '本地调试登录' }
  : null

useDidShow(() => {
  void ensureLoginPageRedirect()
})

async function handleWechatLogin () {
  try {
    await authStore.loginWithWechat()
    void prefetchSubscriptionGrants({ force: true })
    routeAfterAuthState()
  } catch {
    Taro.showToast({
      title: '登录失败',
      icon: 'none'
    })
  }
}

async function handleMockLogin () {
  if (!__ENABLE_MOCK_LOGIN__) return

  try {
    await authStore.loginWithMock()
    void prefetchSubscriptionGrants({ force: true })
    routeAfterAuthState()
  } catch {
    Taro.showToast({
      title: '本地登录失败',
      icon: 'none'
    })
  }
}
</script>

<style lang="scss">
.login-page {
  min-height: calc(100vh - var(--status-safe-top));
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 56rpx 32rpx;
}

.login-card {
  width: 100%;
  padding: 56rpx 36rpx 44rpx;
  border-radius: 16rpx 48rpx 48rpx 16rpx;
  text-align: center;
}

.login-card__mark {
  display: inline-flex;
  width: 150rpx;
  height: 150rpx;
  align-items: center;
  justify-content: center;
  color: var(--primary);
}

.login-card__title,
.login-card__desc {
  display: block;
  position: relative;
  z-index: 2;
}

.login-card__title {
  margin-top: 28rpx;
  color: var(--text);
  font-size: 42rpx;
  font-weight: 700;
}

.login-card__desc {
  margin: 18rpx auto 36rpx;
  max-width: 520rpx;
  color: var(--text-secondary);
  font-size: 26rpx;
  line-height: 1.6;
}

.login-primary,
.login-secondary {
  display: flex;
  width: 100%;
  height: 88rpx;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  border-radius: 16rpx 30rpx 30rpx 16rpx;
  font-family: var(--font-body);
  position: relative;
  z-index: 2;
}

.login-primary {
  border: 2rpx solid var(--primary);
  background: var(--primary);
  color: #fff;
  font-size: 30rpx;
  font-weight: 700;
  box-shadow: 4rpx 4rpx 0 var(--sakura-shadow);
}

.login-secondary {
  margin-top: 18rpx;
  border: 2rpx solid var(--border);
  background: var(--gray-bg);
  color: var(--text-secondary);
  font-size: 25rpx;
}

.login-primary[disabled],
.login-secondary[disabled] {
  opacity: 0.68;
}
</style>
