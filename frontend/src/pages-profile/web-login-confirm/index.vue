<template>
  <page-shell show-back back-title="确认 Web 登录">
    <view class="web-login-page">
      <view class="web-login-heading journal-card">
        <view class="washi-strip" />
        <view class="web-login-heading__icon">
          <line-icon name="web-login-confirm" size="64rpx" />
        </view>
        <view class="web-login-heading__copy">
          <text class="web-login-heading__title">确认网页登录</text>
          <text class="web-login-heading__desc">确认后将登录「月牙的厨房日记」Web 后台</text>
        </view>
      </view>

      <view class="web-login-card journal-card">
        <view class="washi-strip" />
        <text class="web-login-card__label">当前微信</text>
        <text class="web-login-card__value">{{ nickname }}</text>
        <text class="web-login-card__label">当前家庭</text>
        <text class="web-login-card__value">{{ householdName }}</text>

        <text v-if="errorMessage" class="web-login-error">{{ errorMessage }}</text>
        <view v-else class="web-login-note">
          <line-icon name="note" size="32rpx" />
          <text>请确认这是你本人在电脑上发起的登录请求。</text>
        </view>

        <button class="web-login-submit" :disabled="submitting || !ticketId" @tap="confirmLogin">
          {{ submitting ? '确认中...' : '确认登录' }}
        </button>
        <button class="web-login-cancel" :disabled="submitting" @tap="cancel">
          取消
        </button>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import Taro, { useLoad } from '@tarojs/taro'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { confirmWebLoginTicket } from '../../services/auth'
import { useAuthStore } from '../../stores/auth'
import { ensureMainPageAccess } from '../../utils/auth-routing'

const authStore = useAuthStore()
const ticketId = ref('')
const errorMessage = ref('')
const submitting = ref(false)

const nickname = computed(() => authStore.user?.nickname?.trim() || '微信用户')
const householdName = computed(() => authStore.household?.name?.trim() || '未命名家庭')

function normalizeTicket (raw: string) {
  const value = raw.trim()
  if (!value) return ''
  if (value.startsWith('web-login:')) {
    return value.slice('web-login:'.length).trim()
  }
  try {
    if (value.includes('ticket=')) {
      const query = value.includes('?') ? value.split('?')[1] : value
      const params = new URLSearchParams(query)
      const fromQuery = params.get('ticket') || params.get('ticketId') || params.get('scene')
      if (fromQuery) return normalizeTicket(decodeURIComponent(fromQuery))
    }
  } catch {
    // fall through
  }
  return value
}

async function confirmLogin () {
  errorMessage.value = ''
  const id = normalizeTicket(ticketId.value)
  if (!id) {
    errorMessage.value = '未识别到登录码，请返回重新扫码'
    return
  }
  ticketId.value = id

  submitting.value = true
  try {
    const token = authStore.accessToken
    if (!token) {
      throw new Error('请先登录小程序')
    }
    await confirmWebLoginTicket(token, id)
    Taro.showToast({ title: '已确认登录', icon: 'success' })
    setTimeout(() => {
      Taro.navigateBack({
        fail: () => {
          void Taro.switchTab({ url: '/pages/profile/index' })
        }
      })
    }, 500)
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '确认失败，请重试'
  } finally {
    submitting.value = false
  }
}

function cancel () {
  Taro.navigateBack({
    fail: () => {
      void Taro.switchTab({ url: '/pages/profile/index' })
    }
  })
}

useLoad((query) => {
  const fromQuery = typeof query?.ticket === 'string'
    ? query.ticket
    : typeof query?.ticketId === 'string'
      ? query.ticketId
      : typeof query?.scene === 'string'
        ? query.scene
        : ''
  if (fromQuery) {
    ticketId.value = normalizeTicket(decodeURIComponent(fromQuery))
  } else {
    errorMessage.value = '未识别到登录码，请返回重新扫码'
  }
})

void ensureMainPageAccess()
</script>

<style lang="scss">
.web-login-page {
  min-height: 100%;
  box-sizing: border-box;
  padding: 12rpx 30rpx calc(52rpx + env(safe-area-inset-bottom));
}

.web-login-heading {
  position: relative;
  display: flex;
  align-items: center;
  gap: 18rpx;
  margin-bottom: 20rpx;
  padding: 24rpx 22rpx;
  overflow: hidden;
  border: 1rpx solid var(--border);
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper-warm) 100%);
  box-shadow: var(--card-shadow);
}

.web-login-heading__icon {
  position: relative;
  z-index: 2;
  display: flex;
  width: 84rpx;
  height: 84rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 1rpx solid var(--border-soft);
  border-radius: 24rpx;
  background: var(--card);
  color: var(--primary);
}

.web-login-heading__copy {
  position: relative;
  z-index: 2;
  min-width: 0;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6rpx;
}

.web-login-heading__title {
  color: var(--text);
  font-size: 32rpx;
  font-weight: 700;
}

.web-login-heading__desc {
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.45;
}

.web-login-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  padding: 28rpx 24rpx 30rpx;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
  box-shadow: var(--card-shadow-sm);
}

.web-login-card__label {
  color: var(--text-secondary);
  font-size: 22rpx;
}

.web-login-card__value {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 700;
  margin-bottom: 8rpx;
}

.web-login-error {
  color: var(--danger);
  font-size: 24rpx;
}

.web-login-note {
  display: flex;
  gap: 10rpx;
  align-items: flex-start;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.5;
}

.web-login-submit,
.web-login-cancel {
  margin: 0;
  height: 86rpx;
  border: 0;
  border-radius: var(--radius-pill);
  font-size: 28rpx;
  font-weight: 600;
  line-height: 86rpx;
}

.web-login-submit {
  margin-top: 8rpx;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  box-shadow: var(--cta-shadow);
}

.web-login-cancel {
  background: var(--paper-warm);
  color: var(--text-secondary);
  border: 1rpx solid var(--border-soft);
}

.web-login-submit::after,
.web-login-cancel::after {
  border: 0;
}

.web-login-submit[disabled],
.web-login-cancel[disabled] {
  opacity: 0.6;
}
</style>
