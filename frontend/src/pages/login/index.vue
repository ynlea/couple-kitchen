<template>
  <page-shell>
    <view class="login-page">
      <view class="login-card">
        <view class="login-card__mark">
          <line-icon name="heart" size="64rpx" />
        </view>
        <text class="login-card__title">先确认是你</text>
        <text class="login-card__desc">登录后会把菜单、订单和菜品记录放进你们的小家。</text>

        <button
          class="login-primary"
          :disabled="authStore.isLoading"
          @tap="handleWechatLogin"
        >
          <line-icon name="profile" size="36rpx" />
          <text>{{ authStore.isLoading ? '进入中' : '微信一键进入' }}</text>
        </button>

        <button
          v-if="mockLoginAction"
          class="login-secondary"
          :disabled="authStore.isLoading"
          @tap="handleMockLogin"
        >
          <line-icon name="check" size="30rpx" />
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
  position: relative;
  width: 100%;
  overflow: hidden;
  padding: 56rpx 36rpx 44rpx;
  background:
    linear-gradient(135deg, rgba(255, 240, 244, 0.46), transparent 56%),
    var(--card);
  border-radius: 18rpx 52rpx 52rpx 18rpx;
  text-align: center;
}

.login-card::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 4rpx solid var(--border);
  border-radius: 18rpx 52rpx 52rpx 18rpx;
  box-shadow: 8rpx 8rpx 0 var(--sakura-shadow);
  pointer-events: none;
}

.login-card::after {
  content: '';
  position: absolute;
  right: 18rpx;
  bottom: 14rpx;
  width: 120rpx;
  height: 90rpx;
  border-radius: 52% 48% 58% 42%;
  background:
    radial-gradient(circle at 32% 46%, rgba(247, 168, 189, 0.42) 0 14rpx, transparent 15rpx),
    radial-gradient(circle at 62% 34%, rgba(255, 226, 232, 0.78) 0 16rpx, transparent 17rpx);
  opacity: 0.62;
  pointer-events: none;
}

.login-card__mark,
.login-card__title,
.login-card__desc,
.login-primary,
.login-secondary {
  position: relative;
  z-index: 1;
}

.login-card__mark {
  display: inline-flex;
  width: 112rpx;
  height: 112rpx;
  align-items: center;
  justify-content: center;
  border: 5rpx solid var(--border);
  border-radius: 18rpx 38rpx 38rpx 18rpx;
  background: var(--primary-bg);
  color: var(--primary);
}

.login-card__title,
.login-card__desc {
  display: block;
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
  border-radius: 18rpx 32rpx 32rpx 18rpx;
  font-family: var(--font-body);
}

.login-primary {
  border: 5rpx solid var(--primary);
  background: var(--primary);
  color: #fff;
  font-size: 30rpx;
  font-weight: 700;
  box-shadow: 5rpx 5rpx 0 var(--sakura-shadow);
}

.login-secondary {
  margin-top: 18rpx;
  border: 4rpx solid var(--border);
  background: var(--gray-bg);
  color: var(--text-secondary);
  font-size: 25rpx;
}

.login-primary[disabled],
.login-secondary[disabled] {
  opacity: 0.68;
}
</style>
