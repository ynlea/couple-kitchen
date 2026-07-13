<template>
  <page-shell show-back back-title="管理端密码">
    <view class="admin-credential-page">
      <view class="admin-heading">
        <view class="admin-heading__icon">
          <line-icon name="password-lock" size="86rpx" />
        </view>
        <view class="admin-heading__copy">
          <text class="admin-heading__eyebrow">SECURITY NOTE</text>
          <text class="admin-heading__title">Web 管理密码</text>
          <text class="admin-heading__desc">用于 Web 管理端登录的小家密码</text>
        </view>
        <line-icon class="admin-heading__petal" name="sakura-petal" size="46rpx" />
      </view>

      <view v-if="isLoading" class="admin-state journal-card">
        <view class="washi-strip" />
        <line-icon name="password-lock" size="82rpx" />
        <text>正在翻开安全页</text>
      </view>

      <view v-else class="admin-paper journal-card">
        <view class="washi-strip" />
        <line-icon class="admin-paper__deco" name="security-check" size="86rpx" />
        <text class="admin-paper__desc">{{ hasAdminCredential ? '修改管理端登录密码' : '首次设置管理端登录密码' }}</text>
        <view class="credential-field">
          <line-icon class="credential-field__icon" name="key-change-password" size="38rpx" />
          <input
            v-model="credentialValue"
            class="credential-input"
            password
            maxlength="64"
            placeholder="请输入 4-64 位密码"
          />
        </view>
        <view class="credential-field">
          <line-icon class="credential-field__icon" name="security-check" size="38rpx" />
          <input
            v-model="credentialConfirm"
            class="credential-input"
            password
            maxlength="64"
            placeholder="请再次输入密码"
          />
        </view>
        <text v-if="credentialError" class="credential-error">{{ credentialError }}</text>
        <view v-else class="credential-note">
          <line-icon name="note" size="32rpx" />
          <text>{{ hasAdminCredential ? '修改密码后，Web 管理端需要使用新密码登录。' : '设置后，可使用邀请码和该密码进入 Web 管理端。' }}</text>
        </view>
        <button
          class="credential-submit"
          :disabled="householdSpaceStore.isSettingAdminCredential || !credentialValue.trim()"
          @tap="submitCredential"
        >
          {{ householdSpaceStore.isSettingAdminCredential ? '保存中...' : (hasAdminCredential ? '更新密码' : '设置密码') }}
        </button>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import Taro from '@tarojs/taro'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { useHouseholdSpaceStore } from '../../stores/household-space'
import { ensureMainPageAccess } from '../../utils/auth-routing'

const householdSpaceStore = useHouseholdSpaceStore()
const credentialValue = ref('')
const credentialConfirm = ref('')
const credentialError = ref('')
const isLoading = ref(false)

const space = computed(() => householdSpaceStore.space)
const hasAdminCredential = computed(() => space.value?.household.hasAdminCredential ?? false)

async function loadData () {
  if (space.value) return
  isLoading.value = true
  try {
    await ensureMainPageAccess()
    await householdSpaceStore.loadSpace()
  } catch {
    Taro.showToast({ title: '加载失败，请重试', icon: 'none' })
  } finally {
    isLoading.value = false
  }
}

async function submitCredential () {
  const credential = credentialValue.value.trim()
  if (credential.length < 4 || credential.length > 64) {
    credentialError.value = '密码需要 4-64 个字符'
    return
  }
  if (credential !== credentialConfirm.value.trim()) {
    credentialError.value = '两次输入的密码不一致'
    return
  }

  credentialError.value = ''
  try {
    await householdSpaceStore.saveAdminCredential(credential)
    credentialValue.value = ''
    credentialConfirm.value = ''
    Taro.showToast({ title: hasAdminCredential.value ? '密码已更新' : '密码已设置', icon: 'success' })
  } catch {
    credentialError.value = '保存失败，请重试'
  }
}

void loadData()
</script>

<style lang="scss">
.admin-credential-page {
  min-height: 100%;
  box-sizing: border-box;
  padding: 12rpx 30rpx calc(52rpx + env(safe-area-inset-bottom));
}

.admin-heading {
  position: relative;
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 10rpx 4rpx 28rpx;
}

.admin-heading__icon {
  display: flex;
  width: 116rpx;
  height: 116rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 2rpx solid rgba(83, 153, 118, 0.24);
  border-radius: 34rpx 12rpx 34rpx 12rpx;
  background: #eaf6f0;
  color: var(--green);
}

.admin-heading__copy {
  min-width: 0;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6rpx;
}

.admin-heading__eyebrow {
  color: var(--green);
  font-size: 20rpx;
  font-weight: 800;
  letter-spacing: 0;
}

.admin-heading__title {
  color: var(--text);
  font-size: 38rpx;
  font-weight: 800;
  line-height: 1.2;
}

.admin-heading__desc {
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.45;
}

.admin-heading__petal {
  position: absolute;
  right: 12rpx;
  top: 10rpx;
  opacity: 0.58;
  pointer-events: none;
}

.admin-state,
.admin-paper {
  position: relative;
  box-sizing: border-box;
  overflow: hidden;
}

.admin-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
  padding: 72rpx 32rpx;
  color: var(--text-secondary);
  font-size: 26rpx;
}

.admin-paper {
  padding: 34rpx 28rpx 30rpx;
}

.admin-paper__deco {
  position: absolute;
  right: 16rpx;
  top: 18rpx;
  z-index: 1;
  color: var(--green);
  opacity: 0.18;
  pointer-events: none;
}

.admin-paper__desc {
  position: relative;
  z-index: 2;
  display: block;
  margin-bottom: 24rpx;
  color: var(--text);
  font-size: 28rpx;
  font-weight: 800;
}

.credential-field,
.credential-note,
.credential-error,
.credential-submit {
  position: relative;
  z-index: 2;
}

.credential-field {
  display: flex;
  align-items: center;
  gap: 14rpx;
  margin-top: 18rpx;
  padding: 0 20rpx;
  border: 2rpx solid rgba(201, 115, 150, 0.18);
  border-radius: 6rpx 22rpx 22rpx 6rpx;
  background: #fff;
}

.credential-field__icon {
  flex-shrink: 0;
  color: var(--text-secondary);
}

.credential-input {
  min-width: 0;
  flex: 1;
  height: 86rpx;
  color: var(--text);
  font-size: 26rpx;
}

.credential-note {
  display: flex;
  align-items: flex-start;
  gap: 10rpx;
  margin-top: 18rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.55;
}

.credential-error {
  display: block;
  margin-top: 18rpx;
  color: #c1485d;
  font-size: 23rpx;
}

.credential-submit {
  width: 100%;
  height: 88rpx;
  margin-top: 28rpx;
  border: 0;
  border-radius: 6rpx 26rpx 26rpx 6rpx;
  background: var(--primary);
  color: #fff;
  font-size: 28rpx;
  font-weight: 800;
  line-height: 88rpx;
}

.credential-submit::after {
  border: 0;
}

.credential-submit[disabled] {
  background: rgba(201, 115, 150, 0.36);
  color: #fff;
}
</style>
