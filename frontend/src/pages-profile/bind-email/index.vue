<template>
  <page-shell show-back back-title="绑定邮箱">
    <view class="bind-email-page">
        <view class="bind-heading">
        <view class="bind-heading__icon">
          <line-icon name="email-bind" size="86rpx" />
        </view>
        <view class="bind-heading__copy">
          <text class="bind-heading__eyebrow">WEB ACCOUNT</text>
          <text class="bind-heading__title">绑定邮箱与密码</text>
          <text class="bind-heading__desc">用于「月牙的厨房日记」Web 后台登录</text>
        </view>
        <line-icon class="bind-heading__petal" name="sakura-petal" size="46rpx" />
      </view>

      <view class="bind-paper journal-card">
        <view class="washi-strip" />
        <text class="bind-paper__label">将绑定到微信昵称</text>
        <text class="bind-paper__nickname">{{ nickname }}</text>

        <view class="bind-field">
          <text class="bind-field__label">邮箱</text>
          <input
            v-model="email"
            class="bind-input"
            type="text"
            maxlength="254"
            placeholder="请输入邮箱"
          />
        </view>

        <view class="bind-field">
          <view class="bind-field__label">
            <line-icon name="email-verification" size="28rpx" />
            <text>验证码</text>
          </view>
          <view class="bind-code-row">
            <input
              v-model="code"
              class="bind-input bind-input--code"
              type="number"
              maxlength="6"
              placeholder="6 位验证码"
            />
            <button
              class="bind-code-btn"
              :disabled="sendingCode || countdown > 0 || !email.trim()"
              @tap="sendCode"
            >
              {{ countdown > 0 ? `${countdown}s` : (sendingCode ? '发送中' : '发送验证码') }}
            </button>
          </view>
        </view>

        <view class="bind-field">
          <text class="bind-field__label">登录密码</text>
          <input
            v-model="password"
            class="bind-input"
            password
            maxlength="64"
            placeholder="至少 6 位"
          />
        </view>

        <view class="bind-field">
          <text class="bind-field__label">确认密码</text>
          <input
            v-model="passwordConfirm"
            class="bind-input"
            password
            maxlength="64"
            placeholder="请再次输入密码"
          />
        </view>

        <text v-if="errorMessage" class="bind-error">{{ errorMessage }}</text>
        <view v-else class="bind-note">
          <line-icon name="note" size="32rpx" />
          <text>绑定后可用邮箱与密码登录 Web 后台；需先加入家庭。</text>
        </view>

        <button class="bind-submit" :disabled="submitting" @tap="submitBind">
          {{ submitting ? '保存中...' : '确认绑定' }}
        </button>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import Taro from '@tarojs/taro'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { confirmBindEmail, sendBindEmailCode } from '../../services/auth'
import { useAuthStore } from '../../stores/auth'
import { ensureMainPageAccess } from '../../utils/auth-routing'

const authStore = useAuthStore()
const email = ref('')
const code = ref('')
const password = ref('')
const passwordConfirm = ref('')
const errorMessage = ref('')
const sendingCode = ref(false)
const submitting = ref(false)
const countdown = ref(0)
let countdownTimer: ReturnType<typeof setInterval> | null = null

const nickname = computed(() => authStore.user?.nickname?.trim() || '微信用户')

function clearCountdown () {
  if (countdownTimer) {
    clearInterval(countdownTimer)
    countdownTimer = null
  }
}

function startCountdown (seconds: number) {
  clearCountdown()
  countdown.value = seconds
  countdownTimer = setInterval(() => {
    countdown.value -= 1
    if (countdown.value <= 0) {
      clearCountdown()
      countdown.value = 0
    }
  }, 1000)
}

async function sendCode () {
  errorMessage.value = ''
  const target = email.value.trim()
  if (!target.includes('@')) {
    errorMessage.value = '请输入有效邮箱'
    return
  }

  sendingCode.value = true
  try {
    const token = authStore.accessToken
    if (!token) {
      throw new Error('请先登录')
    }
    const result = await sendBindEmailCode(token, target)
    startCountdown(Math.min(result.expiresInSeconds, 60))
    Taro.showToast({ title: '验证码已发送', icon: 'success' })
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '发送失败，请稍后重试'
  } finally {
    sendingCode.value = false
  }
}

async function submitBind () {
  errorMessage.value = ''
  const target = email.value.trim()
  const nextPassword = password.value
  if (!target.includes('@')) {
    errorMessage.value = '请输入有效邮箱'
    return
  }
  if (code.value.trim().length < 4) {
    errorMessage.value = '请输入验证码'
    return
  }
  if (nextPassword.length < 6) {
    errorMessage.value = '密码至少 6 位'
    return
  }
  if (nextPassword !== passwordConfirm.value) {
    errorMessage.value = '两次输入的密码不一致'
    return
  }

  submitting.value = true
  try {
    const token = authStore.accessToken
    if (!token) {
      throw new Error('请先登录')
    }
    await confirmBindEmail(token, {
      email: target,
      code: code.value.trim(),
      password: nextPassword
    })
    Taro.showToast({ title: '邮箱已绑定', icon: 'success' })
    setTimeout(() => {
      Taro.navigateBack()
    }, 500)
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '绑定失败，请稍后重试'
  } finally {
    submitting.value = false
  }
}

void ensureMainPageAccess()
onUnmounted(clearCountdown)
</script>

<style lang="scss">
.bind-email-page {
  min-height: 100%;
  box-sizing: border-box;
  padding: 12rpx 30rpx calc(52rpx + env(safe-area-inset-bottom));
}

.bind-heading {
  position: relative;
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 10rpx 4rpx 28rpx;
}

.bind-heading__icon {
  display: flex;
  width: 124rpx;
  height: 124rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 2rpx solid rgba(201, 115, 150, 0.2);
  border-radius: 36rpx 14rpx 36rpx 14rpx;
  background: var(--primary-bg);
  color: var(--primary);
}

.bind-heading__copy {
  min-width: 0;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6rpx;
}

.bind-heading__eyebrow {
  color: var(--primary);
  font-size: 20rpx;
  font-weight: 800;
}

.bind-heading__title {
  color: var(--text);
  font-size: 40rpx;
  font-weight: 800;
  line-height: 1.2;
}

.bind-heading__desc {
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.45;
}

.bind-heading__petal {
  position: absolute;
  right: 10rpx;
  top: 6rpx;
  opacity: 0.6;
  pointer-events: none;
}

.bind-paper {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 18rpx;
  padding: 28rpx 24rpx 32rpx;
  overflow: hidden;
}

.bind-paper__label {
  color: var(--text-secondary);
  font-size: 22rpx;
}

.bind-paper__nickname {
  color: var(--text);
  font-size: 34rpx;
  font-weight: 700;
  margin-bottom: 8rpx;
}

.bind-field {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.bind-field__label {
  display: flex;
  align-items: center;
  gap: 6rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.bind-input {
  height: 84rpx;
  padding: 0 22rpx;
  border-radius: 18rpx;
  background: rgba(255, 248, 244, 0.9);
  border: 2rpx solid rgba(201, 115, 150, 0.14);
  color: var(--text);
  font-size: 28rpx;
}

.bind-code-row {
  display: flex;
  gap: 12rpx;
  align-items: center;
}

.bind-input--code {
  flex: 1;
}

.bind-code-btn {
  margin: 0;
  height: 84rpx;
  min-width: 180rpx;
  padding: 0 18rpx;
  border: 0;
  border-radius: 18rpx;
  background: var(--primary-bg);
  color: var(--primary);
  font-size: 24rpx;
  font-weight: 700;
  line-height: 84rpx;
}

.bind-code-btn::after {
  border: 0;
}

.bind-code-btn[disabled] {
  opacity: 0.55;
}

.bind-error {
  color: #c44b63;
  font-size: 24rpx;
}

.bind-note {
  display: flex;
  gap: 10rpx;
  align-items: flex-start;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.5;
}

.bind-submit {
  margin: 8rpx 0 0;
  height: 88rpx;
  border: 0;
  border-radius: 22rpx;
  background: linear-gradient(135deg, #f0a0b8, #df6f91);
  color: #fff;
  font-size: 30rpx;
  font-weight: 700;
  line-height: 88rpx;
}

.bind-submit::after {
  border: 0;
}

.bind-submit[disabled] {
  opacity: 0.6;
}
</style>
