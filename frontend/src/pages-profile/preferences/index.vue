<template>
  <page-shell show-back back-title="偏好设置">
    <view class="pref-page">

      <view v-if="!space" class="pref-state">
        <line-icon class="pref-state__icon" name="settings" size="72rpx" />
        <text>加载中…</text>
      </view>

      <view v-else class="pref-content">
        <!-- 主题设置 -->
        <view class="journal-card">
          <view class="washi-strip" />
          <view class="card-header">
            <line-icon name="sun" size="40rpx" />
            <text class="card-header__title">主题</text>
          </view>
          <view class="card-body">
            <view class="theme-opt theme-opt--active">
              <image
                class="theme-opt__preview"
                :src="sakuraClusterImage"
                mode="aspectFit"
              />
              <view class="theme-opt__info">
                <text class="theme-opt__name">{{ themeOption.label }}</text>
                <text class="theme-opt__text">{{ themeOption.description }}</text>
              </view>
              <view class="theme-opt__check">
                <line-icon name="check" size="30rpx" />
              </view>
            </view>
            <view class="theme-note">
              <line-icon name="heart" size="40rpx" />
              <text>图标、卡片和底部导航已统一为手绘樱花风格。</text>
            </view>
          </view>
        </view>

        <!-- 管理密码 -->
        <view class="journal-card">
          <view class="washi-strip" />
          <view class="card-header">
            <line-icon name="note" size="40rpx" />
            <text class="card-header__title">Web 管理密码</text>
          </view>
          <view class="card-body">
            <text class="credential-desc">{{ hasAdminCredential ? '修改管理端登录密码' : '首次设置管理端登录密码' }}</text>
            <view class="credential-field">
              <input
                v-model="credentialValue"
                class="credential-input"
                password
                maxlength="64"
                placeholder="请输入 4-64 位密码"
              />
            </view>
            <view class="credential-field">
              <input
                v-model="credentialConfirm"
                class="credential-input"
                password
                maxlength="64"
                placeholder="请再次输入密码"
              />
            </view>
            <text v-if="credentialError" class="credential-error">{{ credentialError }}</text>
            <text v-else class="credential-note">
              {{ hasAdminCredential ? '修改密码后，Web 管理端需要使用新密码登录。' : '设置后，可使用邀请码和该密码进入 Web 管理端。' }}
            </text>
            <button
              class="credential-submit"
              :disabled="householdSpaceStore.isSettingAdminCredential || !credentialValue.trim()"
              @tap="submitCredential"
            >
              {{ householdSpaceStore.isSettingAdminCredential ? '保存中...' : (hasAdminCredential ? '更新密码' : '设置密码') }}
            </button>
          </view>
        </view>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import Taro from '@tarojs/taro'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { DEFAULT_THEME, THEME_OPTIONS } from '../../constants/theme'
import sakuraClusterImage from '../../assets/theme/sakura/icons/sakura-cluster.png'
import { useHouseholdSpaceStore } from '../../stores/household-space'
import { useThemeStore } from '../../stores/theme'
import { ensureMainPageAccess } from '../../utils/auth-routing'

const householdSpaceStore = useHouseholdSpaceStore()
const themeStore = useThemeStore()
const credentialValue = ref('')
const credentialConfirm = ref('')
const credentialError = ref('')

const space = computed(() => householdSpaceStore.space)
const hasAdminCredential = computed(() => space.value?.household.hasAdminCredential ?? false)
const themeOption = THEME_OPTIONS.find(o => o.name === DEFAULT_THEME) ?? THEME_OPTIONS[0]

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

// ensure data is loaded
if (!space.value) {
  void ensureMainPageAccess().then(() => householdSpaceStore.loadSpace())
}
</script>

<style lang="scss">
.pref-page {
  min-height: 100vh;
  padding: 0 32rpx 40rpx;
  background: var(--bg);
}

.pref-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
  padding: 120rpx 0;
  color: var(--text-secondary);
  font-size: 28rpx;
}

.pref-state__icon {
  color: var(--text-tertiary);
}

.pref-content {
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding: 32rpx 32rpx 0;
  color: var(--text);
}

.card-header__title {
  font-size: 30rpx;
  font-weight: 600;
}

.card-body {
  padding: 24rpx 32rpx 32rpx;
}

.theme-opt {
  display: flex;
  align-items: center;
  gap: 24rpx;
  padding: 28rpx 24rpx;
  border-radius: 12rpx 32rpx 32rpx 12rpx;
  background: var(--paper-warm);
  position: relative;
}

.theme-opt::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 2rpx solid var(--primary);
  border-radius: 12rpx 32rpx 32rpx 12rpx;
  pointer-events: none;
  box-shadow: 4rpx 4rpx 0 var(--sakura-shadow);
}

.theme-opt__preview {
  width: 96rpx;
  height: 96rpx;
  flex-shrink: 0;
  border-radius: 24rpx;
  background: var(--primary-bg);
}

.theme-opt__info {
  flex: 1;
  min-width: 0;
}

.theme-opt__name {
  display: block;
  color: var(--text);
  font-size: 30rpx;
  font-weight: 600;
}

.theme-opt__text {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.theme-opt__check {
  display: flex;
  width: 52rpx;
  height: 52rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 2rpx solid var(--primary);
  border-radius: 50%;
  background: var(--primary);
  color: #fff;
}

.theme-note {
  display: flex;
  align-items: center;
  gap: 14rpx;
  margin-top: 20rpx;
  padding: 18rpx 20rpx;
  border: 2rpx dashed var(--border);
  border-radius: 14rpx 28rpx 28rpx 14rpx;
  background: var(--gray-bg);
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.45;
}

.credential-desc {
  display: block;
  margin-bottom: 20rpx;
  color: var(--text-secondary);
  font-size: 26rpx;
}

.credential-field {
  margin-bottom: 16rpx;
}

.credential-input {
  width: 100%;
  height: 84rpx;
  padding: 0 24rpx;
  border: 2rpx solid var(--border);
  border-radius: 12rpx 24rpx 24rpx 12rpx;
  background: var(--paper);
  color: var(--text);
  font-size: 28rpx;
  box-sizing: border-box;
}

.credential-error {
  display: block;
  color: #e74c3c;
  font-size: 24rpx;
  margin-bottom: 12rpx;
}

.credential-note {
  display: block;
  color: var(--text-secondary);
  font-size: 24rpx;
  margin-bottom: 20rpx;
  line-height: 1.45;
}

.credential-submit {
  width: 100%;
  padding: 20rpx 0;
  border: none;
  border-radius: 16rpx 32rpx 32rpx 16rpx;
  background: var(--primary);
  color: #fff;
  font-size: 28rpx;
  font-weight: 600;
  text-align: center;
}

.credential-submit[disabled] {
  opacity: 0.5;
}
</style>
