<template>
  <page-shell>
    <view class="login-page">
      <view class="login-card journal-card">
        <view class="washi-strip" />
        <view class="login-card__orb" />
        <line-icon class="login-card__petal" name="deco-petal" size="48rpx" />
        <view class="login-card__mark">
          <line-icon name="heart" size="128rpx" />
        </view>
        <text class="login-card__title">先确认是你</text>
        <text class="login-card__desc">
          {{
            authStore.sharingEnabled
              ? '登录后会把菜单、订单和菜品记录放进你们的小家。'
              : '登录后即可同步管理你的私房菜单与日常点餐记录。'
          }}
        </text>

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
  void authStore.refreshPublicConfig()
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
  position: relative;
  width: 100%;
  overflow: hidden;
  padding: 56rpx 36rpx 44rpx;
  border: 1rpx solid var(--border);
  border-radius: 32rpx;
  background: linear-gradient(145deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper-warm) 100%);
  box-shadow: var(--card-shadow);
  text-align: center;
}

.login-card__orb {
  position: absolute;
  top: -60rpx;
  left: -40rpx;
  width: 220rpx;
  height: 220rpx;
  border-radius: 50%;
  background: radial-gradient(circle, var(--deco-petal-soft) 0%, transparent 72%);
  pointer-events: none;
}

.login-card__petal {
  position: absolute;
  top: 24rpx;
  right: 28rpx;
  opacity: 0.72;
  pointer-events: none;
}

.login-card__mark {
  display: inline-flex;
  width: 148rpx;
  height: 148rpx;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--primary-bg);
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
  font-size: 40rpx;
  font-weight: 600;
}

.login-card__desc {
  margin: 16rpx auto 36rpx;
  max-width: 500rpx;
  color: var(--text-secondary);
  font-size: 25rpx;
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
  border-radius: var(--radius-pill);
  font-family: var(--font-body);
  position: relative;
  z-index: 2;
}

.login-primary {
  border: 0;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 29rpx;
  font-weight: 600;
  box-shadow: var(--cta-shadow);
}

.login-secondary {
  margin-top: 18rpx;
  border: 1rpx solid var(--border-soft);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 25rpx;
  font-weight: 600;
}

.login-primary::after,
.login-secondary::after {
  border: 0;
}

.login-primary[disabled],
.login-secondary[disabled] {
  opacity: 0.68;
}
</style>
