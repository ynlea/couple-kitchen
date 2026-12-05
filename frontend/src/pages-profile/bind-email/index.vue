<template>
  <page-shell show-back :back-title="pageTitle">
    <view class="bind-email-page">
      <view class="bind-heading journal-card">
        <view class="washi-strip" />
        <view class="bind-heading__icon">
          <line-icon name="email-bind" size="64rpx" />
        </view>
        <view class="bind-heading__copy">
          <text class="bind-heading__title">{{ headingTitle }}</text>
          <text class="bind-heading__desc">{{ headingDesc }}</text>
        </view>
        <line-icon class="bind-heading__petal" name="deco-petal" size="42rpx" />
      </view>

      <view v-if="!pageReady" class="bind-paper journal-card">
        <view class="washi-strip" />
        <view class="bind-loading">
          <text class="bind-loading__title">正在读取邮箱账号</text>
          <text class="bind-loading__desc">稍等片刻，马上就好</text>
        </view>
      </view>

      <view v-else-if="mode === 'bound'" class="bind-paper journal-card">
        <view class="washi-strip" />
        <view class="bind-status">
          <view class="bind-status__badge">
            <line-icon name="check-done" size="34rpx" />
            <text>已绑定</text>
          </view>
          <text class="bind-status__label">当前邮箱</text>
          <text class="bind-status__email">{{ boundEmail }}</text>
          <text class="bind-status__meta">可用于 Web 后台邮箱登录；换绑后旧邮箱立即失效。</text>
        </view>

        <view class="bind-note">
          <line-icon name="note" size="32rpx" />
          <text>绑定到微信昵称「{{ nickname }}」。如需更换邮箱或重置密码，请重新验证。</text>
        </view>

        <view
          class="bind-submit"
          role="button"
          hover-class="bind-submit--hover"
          @tap="startRebind"
        >
          <text class="bind-submit__text">换绑邮箱</text>
        </view>
      </view>

      <view v-else class="bind-paper journal-card">
        <view class="washi-strip" />
        <text class="bind-paper__label">将绑定到微信昵称</text>
        <text class="bind-paper__nickname">{{ nickname }}</text>
        <text v-if="boundEmail && mode === 'rebind'" class="bind-paper__hint">
          当前已绑定 {{ boundEmail }}，验证通过后将替换为新邮箱。
        </text>

        <view class="bind-field">
          <text class="bind-field__label">邮箱</text>
          <input
            class="bind-input"
            type="text"
            maxlength="254"
            placeholder="请输入邮箱"
            :value="email"
            :disabled="submitting"
            confirm-type="next"
            @input="onEmailInput"
          />
        </view>

        <view class="bind-field">
          <view class="bind-field__label">
            <line-icon name="email-verification" size="28rpx" />
            <text>验证码</text>
          </view>
          <view class="bind-code-row">
            <input
              class="bind-input bind-input--code"
              type="number"
              maxlength="6"
              placeholder="6 位验证码"
              :value="code"
              :disabled="submitting"
              @input="onCodeInput"
            />
            <button
              class="bind-code-btn"
              :class="{
                'bind-code-btn--countdown': countdown > 0,
                'bind-code-btn--busy': sendingCode
              }"
              :disabled="sendingCode || countdown > 0 || !email.trim() || submitting"
              hover-class="bind-code-btn--hover"
              @tap.stop="sendCode"
            >
              {{ codeButtonLabel }}
            </button>
          </view>
        </view>

        <view class="bind-field">
          <text class="bind-field__label">登录密码</text>
          <view class="bind-password-row">
            <input
              class="bind-input bind-input--password"
              type="text"
              :password="!showPassword"
              maxlength="64"
              placeholder="至少 6 位"
              :value="password"
              :disabled="submitting"
              @input="onPasswordInput"
            />
            <button
              class="bind-password-toggle"
              aria-label="切换密码可见"
              hover-class="bind-password-toggle--hover"
              @tap.stop="toggleShowPassword"
            >
              <line-icon :name="showPassword ? 'hide-password' : 'show-password'" size="36rpx" />
            </button>
          </view>
        </view>

        <view class="bind-field">
          <text class="bind-field__label">确认密码</text>
          <view class="bind-password-row">
            <input
              class="bind-input bind-input--password"
              type="text"
              :password="!showPasswordConfirm"
              maxlength="64"
              placeholder="请再次输入密码"
              :value="passwordConfirm"
              :disabled="submitting"
              @input="onPasswordConfirmInput"
            />
            <button
              class="bind-password-toggle"
              aria-label="切换确认密码可见"
              hover-class="bind-password-toggle--hover"
              @tap.stop="toggleShowPasswordConfirm"
            >
              <line-icon
                :name="showPasswordConfirm ? 'hide-password' : 'show-password'"
                size="36rpx"
              />
            </button>
          </view>
        </view>

        <text v-if="errorMessage" class="bind-error">{{ errorMessage }}</text>
        <view v-else class="bind-note">
          <line-icon name="note" size="32rpx" />
          <text>绑定后可用邮箱与密码登录 Web 后台；需先加入家庭。</text>
        </view>

        <view
          class="bind-submit"
          :class="{ 'bind-submit--busy': submitting, 'bind-submit--disabled': submitting }"
          role="button"
          hover-class="bind-submit--hover"
          @tap="onSubmitTap"
        >
          <text class="bind-submit__text">
            {{ submitting ? '保存中...' : (mode === 'rebind' ? '确认换绑' : '确认绑定') }}
          </text>
        </view>

        <view
          v-if="mode === 'rebind' && boundEmail"
          class="bind-secondary"
          role="button"
          hover-class="bind-secondary--hover"
          @tap="cancelRebind"
        >
          <text class="bind-secondary__text">取消换绑</text>
        </view>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import Taro, { useDidShow } from '@tarojs/taro'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { confirmBindEmail, sendBindEmailCode } from '../../services/auth'
import { useAuthStore } from '../../stores/auth'
import { ensureMainPageAccess } from '../../utils/auth-routing'

type PageMode = 'bound' | 'bind' | 'rebind'

const authStore = useAuthStore()
const email = ref('')
const code = ref('')
const password = ref('')
const passwordConfirm = ref('')
const showPassword = ref(false)
const showPasswordConfirm = ref(false)
const errorMessage = ref('')
const sendingCode = ref(false)
const submitting = ref(false)
const countdown = ref(0)
const pageReady = ref(false)
const mode = ref<PageMode>(resolveInitialMode())
let countdownTimer: ReturnType<typeof setInterval> | null = null
let submitLock = false
let pageLoadSeq = 0

const nickname = computed(() => authStore.user?.nickname?.trim() || '微信用户')
const boundEmail = computed(() => authStore.user?.email?.trim() || '')
const pageTitle = computed(() => {
  if (!pageReady.value) return '邮箱账号'
  if (mode.value === 'rebind') return '换绑邮箱'
  if (mode.value === 'bound') return '邮箱账号'
  return '绑定邮箱'
})
const headingTitle = computed(() => {
  if (!pageReady.value) return '邮箱账号'
  if (mode.value === 'bound') return '邮箱已绑定'
  if (mode.value === 'rebind') return '换绑邮箱与密码'
  return '绑定邮箱与密码'
})
const headingDesc = computed(() => {
  if (!pageReady.value) return '正在同步当前绑定状态'
  if (mode.value === 'bound') return '可使用该邮箱登录 Web 后台'
  if (mode.value === 'rebind') return '验证新邮箱后会替换当前绑定'
  return '用于「月牙的厨房日记」Web 后台登录'
})
const codeButtonLabel = computed(() => {
  if (countdown.value > 0) return `${countdown.value}s 后重发`
  if (sendingCode.value) return '发送中'
  return '发送验证码'
})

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

function hideKeyboardSafe () {
  try {
    Taro.hideKeyboard()
  } catch {
    // ignore platforms without keyboard API
  }
}

function readInputValue (event: { detail?: { value?: string } } | string) {
  if (typeof event === 'string') return event
  return event?.detail?.value ?? ''
}

function onEmailInput (event: { detail?: { value?: string } }) {
  email.value = readInputValue(event)
}

function onCodeInput (event: { detail?: { value?: string } }) {
  code.value = readInputValue(event)
}

function onPasswordInput (event: { detail?: { value?: string } }) {
  password.value = readInputValue(event)
}

function onPasswordConfirmInput (event: { detail?: { value?: string } }) {
  passwordConfirm.value = readInputValue(event)
}

function toggleShowPassword () {
  showPassword.value = !showPassword.value
}

function toggleShowPasswordConfirm () {
  showPasswordConfirm.value = !showPasswordConfirm.value
}

function resolveInitialMode (): PageMode {
  return authStore.user?.email?.trim() ? 'bound' : 'bind'
}

function resetForm (nextEmail = '') {
  email.value = nextEmail
  code.value = ''
  password.value = ''
  passwordConfirm.value = ''
  showPassword.value = false
  showPasswordConfirm.value = false
  errorMessage.value = ''
  clearCountdown()
  countdown.value = 0
}

function syncModeFromSession () {
  if (boundEmail.value) {
    mode.value = 'bound'
    resetForm()
    return
  }
  mode.value = 'bind'
}

function startRebind () {
  if (!pageReady.value) return
  mode.value = 'rebind'
  resetForm('')
}

function cancelRebind () {
  mode.value = 'bound'
  resetForm()
}

function showInlineError (message: string) {
  errorMessage.value = message
  void Taro.hideLoading()
  Taro.showToast({ title: message, icon: 'none', duration: 2400 })
}

async function refreshSession () {
  try {
    await authStore.bootstrap({ force: true })
  } catch {
    // keep local success state if refresh fails transiently
  }
}

async function sendCode () {
  if (sendingCode.value || countdown.value > 0 || submitting.value) return

  hideKeyboardSafe()
  errorMessage.value = ''
  const target = email.value.trim()
  if (!target.includes('@')) {
    showInlineError('请输入有效邮箱')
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
    showInlineError(error instanceof Error ? error.message : '发送失败，请稍后重试')
  } finally {
    sendingCode.value = false
  }
}

function onSubmitTap () {
  void submitBind()
}

async function submitBind () {
  if (submitLock || submitting.value) return
  submitLock = true
  hideKeyboardSafe()

  errorMessage.value = ''
  const target = email.value.trim()
  const nextCode = code.value.trim()
  const nextPassword = password.value
  const nextPasswordConfirm = passwordConfirm.value

  if (!target.includes('@')) {
    submitLock = false
    showInlineError('请输入有效邮箱')
    return
  }
  if (nextCode.length < 4) {
    submitLock = false
    showInlineError('请输入验证码')
    return
  }
  if (nextPassword.length < 6) {
    submitLock = false
    showInlineError('密码至少 6 位')
    return
  }
  if (nextPassword !== nextPasswordConfirm) {
    submitLock = false
    showInlineError('两次输入的密码不一致')
    return
  }

  const token = authStore.accessToken
  if (!token) {
    submitLock = false
    showInlineError('请先登录')
    return
  }

  submitting.value = true
  void Taro.showLoading({ title: mode.value === 'rebind' ? '换绑中...' : '绑定中...', mask: true })
  try {
    const result = await confirmBindEmail(token, {
      email: target,
      code: nextCode,
      password: nextPassword
    })
    const successTitle = mode.value === 'rebind' ? '换绑成功' : '绑定成功'

    if (authStore.user) {
      authStore.setSessionSummary({
        user: {
          ...authStore.user,
          email: result.email,
          emailVerifiedAt: result.emailVerifiedAt
        },
        household: authStore.household
      })
    }

    await refreshSession()
    mode.value = 'bound'
    resetForm()
    void Taro.hideLoading()
    Taro.showToast({
      title: successTitle,
      icon: 'success'
    })
  } catch (error) {
    showInlineError(error instanceof Error ? error.message : '绑定失败，请稍后重试')
  } finally {
    submitting.value = false
    submitLock = false
    void Taro.hideLoading()
  }
}

useDidShow(() => {
  const loadSeq = ++pageLoadSeq
  const keepRebind = mode.value === 'rebind'

  // Prefer local session immediately so a known bound account does not flash bind form.
  if (!keepRebind && boundEmail.value) {
    syncModeFromSession()
    pageReady.value = true
  } else if (!keepRebind) {
    pageReady.value = false
  }

  void (async () => {
    await ensureMainPageAccess()
    try {
      await authStore.bootstrap({ force: true })
    } catch {
      // keep local session
    }
    if (loadSeq !== pageLoadSeq) return
    if (mode.value !== 'rebind') {
      syncModeFromSession()
    }
    pageReady.value = true
  })()
})

onUnmounted(() => {
  clearCountdown()
  void Taro.hideLoading()
})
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
  gap: 18rpx;
  margin-bottom: 20rpx;
  padding: 24rpx 22rpx;
  overflow: hidden;
  border: 1rpx solid var(--border);
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper-warm) 100%);
  box-shadow: var(--card-shadow);
}

.bind-heading__icon {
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

.bind-heading__copy {
  position: relative;
  z-index: 2;
  min-width: 0;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6rpx;
}

.bind-heading__title {
  color: var(--text);
  font-size: 36rpx;
  font-weight: 600;
  line-height: 1.25;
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
}

.bind-paper__hint {
  margin-top: -4rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.45;
}

.bind-loading {
  display: flex;
  min-height: 220rpx;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 10rpx;
  padding: 18rpx 4rpx;
}

.bind-loading__title {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 700;
}

.bind-loading__desc {
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.45;
}

.bind-status {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.bind-status__badge {
  display: inline-flex;
  width: fit-content;
  align-items: center;
  gap: 8rpx;
  padding: 8rpx 16rpx;
  border-radius: 999rpx;
  background: var(--green-bg);
  color: var(--accent-strong);
  font-size: 22rpx;
  font-weight: 600;
}

.bind-status__label {
  margin-top: 8rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.bind-status__email {
  color: var(--text);
  font-size: 34rpx;
  font-weight: 700;
  word-break: break-all;
}

.bind-status__meta {
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.5;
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
  border-radius: var(--radius-control);
  background: var(--paper-warm);
  border: 2rpx solid var(--border-soft);
  color: var(--text);
  font-size: 27rpx;
}

.bind-code-row,
.bind-password-row {
  display: flex;
  gap: 12rpx;
  align-items: center;
}

.bind-input--code,
.bind-input--password {
  flex: 1;
  min-width: 0;
}

.bind-input--password {
  padding-right: 12rpx;
}

.bind-code-btn {
  margin: 0;
  height: 84rpx;
  min-width: 196rpx;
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

.bind-code-btn--hover {
  opacity: 0.88;
}

.bind-code-btn--countdown {
  min-width: 210rpx;
  background: var(--ink-shadow);
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.bind-code-btn--busy {
  color: var(--text-secondary);
}

.bind-code-btn[disabled] {
  opacity: 1;
}

.bind-code-btn[disabled]:not(.bind-code-btn--countdown) {
  background: var(--ink-shadow);
  color: var(--text-secondary);
}

.bind-password-toggle {
  margin: 0;
  display: flex;
  width: 72rpx;
  height: 72rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 2rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--card);
  color: var(--text-secondary);
}

.bind-password-toggle::after {
  border: 0;
}

.bind-password-toggle--hover {
  background: var(--primary-bg);
}

.bind-error {
  color: var(--danger);
  font-size: 24rpx;
  line-height: 1.45;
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
  display: flex;
  height: 88rpx;
  align-items: center;
  justify-content: center;
  border-radius: 22rpx;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
}

.bind-submit__text {
  color: #fff;
  font-size: 30rpx;
  font-weight: 700;
  line-height: 1;
}

.bind-submit--hover {
  opacity: 0.92;
}

.bind-submit--busy,
.bind-submit--disabled {
  opacity: 0.72;
  pointer-events: none;
}

.bind-secondary {
  display: flex;
  height: 72rpx;
  align-items: center;
  justify-content: center;
  border-radius: 18rpx;
  background: var(--ink-shadow);
}

.bind-secondary__text {
  color: var(--text-secondary);
  font-size: 26rpx;
  font-weight: 600;
}

.bind-secondary--hover {
  opacity: 0.88;
}
</style>
