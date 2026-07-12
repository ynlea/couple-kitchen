<template>
  <page-shell show-back back-title="偏好设置">
    <view class="pref-page">
      <view v-if="!space" class="pref-state">
        <view class="pref-state__paper journal-card">
          <view class="washi-strip" />
          <line-icon class="pref-state__icon" name="settings" size="92rpx" />
          <text class="pref-state__title">正在整理偏好簿</text>
          <text class="pref-state__desc">把小家的样子和管理方式放好</text>
        </view>
      </view>

      <view v-else class="pref-content">
        <view class="pref-heading">
          <view class="pref-heading__icon">
            <line-icon name="settings" size="92rpx" />
          </view>
          <view class="pref-heading__copy">
            <text class="pref-heading__eyebrow">PREFERENCES</text>
            <text class="pref-heading__title">小家偏好簿</text>
            <text class="pref-heading__desc">把喜欢的样子与重要设置收好</text>
          </view>
          <line-icon class="pref-heading__flower" name="sakura-cluster" size="56rpx" />
        </view>

        <view class="pref-theme-card journal-card">
          <view class="washi-strip" />
          <line-icon class="pref-theme-card__branch" name="sakura-branch" size="128rpx" />
          <view class="card-header">
            <view class="card-header__stamp">
              <line-icon name="theme-sun" size="48rpx" />
            </view>
            <view class="card-header__copy">
              <text class="card-header__caption">APPEARANCE</text>
              <text class="card-header__title">小家的样子</text>
            </view>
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
                <line-icon name="check-done" size="34rpx" />
              </view>
            </view>
            <view class="theme-note">
              <line-icon name="sakura-petal" size="38rpx" />
              <text>图标、卡片和底部导航已统一为手绘樱花风格。</text>
            </view>
          </view>
        </view>

        <view class="pref-reminder-card journal-card">
          <view class="washi-strip" />
          <line-icon class="pref-reminder-card__deco" name="sakura-petal" size="64rpx" />
          <view class="card-header">
            <view class="card-header__stamp card-header__stamp--reminder">
              <line-icon name="calendar-date" size="48rpx" />
            </view>
            <view class="card-header__copy">
              <text class="card-header__caption">REMINDER PERMISSIONS</text>
              <text class="card-header__title">提醒授权</text>
            </view>
          </view>
          <view class="card-body">
            <view class="reminder-note">
              <line-icon name="heart" size="46rpx" />
              <view>
                <text class="reminder-note__title">一次申请三类提醒</text>
                <text class="reminder-note__desc">可同时选择纪念日、经期和补药提醒；每条消息会消耗对应模板的一次授权。</text>
              </view>
            </view>
            <button class="reminder-submit" :disabled="Boolean(subscriptionLoading)" @tap="requestAllSubscriptions">
              <line-icon name="calendar-date" size="36rpx" />
              <text>{{ subscriptionLoading === 'all_grants' ? '正在申请...' : '申请全部提醒授权' }}</text>
            </button>
            <view class="reminder-tests">
              <view class="reminder-tests__head"><text>临时消息测试</text><text>每次测试会消耗一次授权</text></view>
              <view v-for="item in testTemplates" :key="item.kind" class="reminder-test-row">
                <view><line-icon :name="item.icon" size="34rpx" /><text>{{ item.label }}</text></view>
                <button :disabled="Boolean(subscriptionLoading)" @tap="sendTemplateTest(item.kind)">{{ subscriptionLoading === item.kind ? '发送中...' : '授权并测试' }}</button>
              </view>
            </view>
          </view>
        </view>

        <view class="pref-security-card journal-card">
          <view class="washi-strip" />
          <line-icon class="pref-security-card__deco" name="security-check" size="86rpx" />
          <view class="card-header">
            <view class="card-header__stamp card-header__stamp--security">
              <line-icon name="password-lock" size="48rpx" />
            </view>
            <view class="card-header__copy">
              <text class="card-header__caption">SECURITY NOTE</text>
              <text class="card-header__title">Web 管理密码</text>
            </view>
          </view>
          <view class="card-body">
            <text class="credential-desc">{{ hasAdminCredential ? '修改管理端登录密码' : '首次设置管理端登录密码' }}</text>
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
import type { IconName } from '../../constants/icons'
import sakuraClusterImage from '../../assets/theme/sakura/icons/sakura-cluster.png'
import { getNotificationTemplateConfig, saveNotificationSubscriptionGrant, sendTestNotification } from '../../services/notifications'
import type { NotificationKind } from '../../services/notifications'
import { useAuthStore } from '../../stores/auth'
import { useHouseholdSpaceStore } from '../../stores/household-space'
import { ensureMainPageAccess } from '../../utils/auth-routing'

const householdSpaceStore = useHouseholdSpaceStore()
const authStore = useAuthStore()
const credentialValue = ref('')
const credentialConfirm = ref('')
const credentialError = ref('')
const subscriptionLoading = ref<NotificationKind | 'all_grants' | null>(null)
const testTemplates: Array<{ kind: NotificationKind; label: string; icon: IconName }> = [
  { kind: 'anniversary_reminder', label: '纪念日提醒', icon: 'calendar-date' },
  { kind: 'health_cycle_reminder', label: '经期提醒', icon: 'period-tracker' },
  { kind: 'medicine_restock_reminder', label: '补药提醒', icon: 'medicine-calculator' }
]

const space = computed(() => householdSpaceStore.space)
const hasAdminCredential = computed(() => space.value?.household.hasAdminCredential ?? false)
const themeOption = THEME_OPTIONS.find(o => o.name === DEFAULT_THEME) ?? THEME_OPTIONS[0]

async function getAccessToken () {
  if (!authStore.accessToken) await authStore.bootstrap()
  if (!authStore.accessToken) throw new Error('请先登录')
  return authStore.accessToken
}

async function requestAllSubscriptions () {
  if (subscriptionLoading.value) return
  subscriptionLoading.value = 'all_grants'
  try {
    const accessToken = await getAccessToken()
    const configs = await Promise.all(testTemplates.map(item => getNotificationTemplateConfig(accessToken, item.kind)))
    if (configs.some(config => !config.templateId)) throw new Error('部分订阅消息模板尚未配置')
    const templateIds = configs.map(config => config.templateId as string)
    const result = await Taro.requestSubscribeMessage({ tmplIds: templateIds })
    const statuses = testTemplates.map((item, index) => ({ kind: item.kind, status: result[templateIds[index]] === 'accept' ? 'accepted' as const : 'rejected' as const }))
    await Promise.all(statuses.map(item => saveNotificationSubscriptionGrant(accessToken, item.kind, item.status)))
    const acceptedCount = statuses.filter(item => item.status === 'accepted').length
    Taro.showToast({ title: acceptedCount ? `已授权 ${acceptedCount} 类提醒` : '未开启微信提醒', icon: 'none' })
  } catch (reason) {
    Taro.showToast({ title: reason instanceof Error ? reason.message : '授权失败，请重试', icon: 'none' })
  } finally {
    subscriptionLoading.value = null
  }
}

async function sendTemplateTest (kind: NotificationKind) {
  if (subscriptionLoading.value) return
  subscriptionLoading.value = kind
  try {
    const accessToken = await getAccessToken()
    const accepted = await requestTemplateGrant(accessToken, kind)
    if (!accepted) {
      Taro.showToast({ title: '未获得本次订阅授权', icon: 'none' })
      return
    }
    await sendTestNotification(accessToken, kind)
    Taro.showToast({ title: '测试消息已提交', icon: 'success' })
  } catch (reason) {
    Taro.showToast({ title: reason instanceof Error ? reason.message : '测试发送失败', icon: 'none' })
  } finally {
    subscriptionLoading.value = null
  }
}

async function requestTemplateGrant (accessToken: string, kind: NotificationKind) {
  const config = await getNotificationTemplateConfig(accessToken, kind)
  if (!config.templateId) throw new Error('订阅消息模板尚未配置')
  const result = await Taro.requestSubscribeMessage({ tmplIds: [config.templateId] })
  const accepted = result[config.templateId] === 'accept'
  await saveNotificationSubscriptionGrant(accessToken, kind, accepted ? 'accepted' : 'rejected')
  return accepted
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

// ensure data is loaded
if (!space.value) {
  void ensureMainPageAccess().then(() => householdSpaceStore.loadSpace())
}
</script>

<style lang="scss">
.pref-page {
  min-height: 100%;
  padding: 12rpx 30rpx calc(52rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.pref-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 72rpx 0;
}

.pref-state__paper {
  position: relative;
  display: flex;
  width: 100%;
  box-sizing: border-box;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  padding: 76rpx 32rpx 44rpx;
  overflow: hidden;
}

.pref-state__title {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 700;
}

.pref-state__desc {
  color: var(--text-secondary);
  font-size: 24rpx;
  text-align: center;
}

.pref-state__icon {
  color: var(--text-tertiary);
}

.pref-content {
  display: flex;
  flex-direction: column;
  gap: 28rpx;
}

.pref-heading {
  position: relative;
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 20rpx;
  padding: 4rpx 12rpx 12rpx;
}

.pref-heading__icon {
  display: flex;
  width: 104rpx;
  height: 104rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  transform: rotate(-3deg);
}

.pref-heading__copy,
.card-header__copy {
  min-width: 0;
  flex: 1;
}

.pref-heading__eyebrow,
.card-header__caption {
  display: block;
  color: var(--primary);
  font-size: 19rpx;
  font-weight: 700;
}

.pref-heading__title {
  display: block;
  margin-top: 2rpx;
  color: var(--text);
  font-size: 38rpx;
  font-weight: 800;
}

.pref-heading__desc {
  display: block;
  margin-top: 5rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.pref-heading__flower {
  position: absolute;
  right: -4rpx;
  top: -8rpx;
  opacity: 0.82;
  transform: rotate(10deg);
  pointer-events: none;
}

.pref-theme-card,
.pref-reminder-card,
.pref-security-card {
  position: relative;
  overflow: hidden;
}

.pref-theme-card {
  transform: rotate(-0.25deg);
}

.pref-security-card {
  transform: rotate(0.2deg);
}

.pref-reminder-card {
  transform: rotate(-0.15deg);
}

.pref-theme-card__branch,
.pref-reminder-card__deco,
.pref-security-card__deco {
  position: absolute;
  z-index: 0;
  pointer-events: none;
}

.pref-theme-card__branch {
  right: -20rpx;
  top: 8rpx;
  opacity: 0.25;
  transform: rotate(8deg);
}

.pref-security-card__deco {
  right: 20rpx;
  top: 18rpx;
  opacity: 0.2;
  transform: rotate(6deg);
}

.pref-reminder-card__deco {
  right: 24rpx;
  top: 22rpx;
  opacity: 0.32;
  transform: rotate(12deg);
}

.card-header {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 34rpx 30rpx 0;
  color: var(--text);
}

.card-header__stamp {
  display: flex;
  width: 66rpx;
  height: 66rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 2rpx dashed rgba(215, 102, 137, 0.46);
  border-radius: 18rpx 12rpx 20rpx 14rpx;
  background: var(--primary-bg);
  transform: rotate(-3deg);
}

.card-header__stamp--security {
  transform: rotate(3deg);
}

.card-header__stamp--reminder {
  transform: rotate(-2deg);
}

.card-header__title {
  font-size: 30rpx;
  font-weight: 600;
}

.card-body {
  position: relative;
  z-index: 1;
  padding: 24rpx 30rpx 32rpx;
}

.theme-opt {
  display: flex;
  align-items: center;
  gap: 24rpx;
  padding: 28rpx 24rpx;
  border-radius: 10rpx 28rpx 20rpx 14rpx;
  background: var(--paper-warm);
  position: relative;
}

.theme-opt::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 2rpx solid var(--primary);
  border-radius: 10rpx 28rpx 20rpx 14rpx;
  pointer-events: none;
  box-shadow: 4rpx 4rpx 0 var(--sakura-shadow);
}

.theme-opt__preview {
  width: 96rpx;
  height: 96rpx;
  flex-shrink: 0;
  border: 2rpx dashed rgba(215, 102, 137, 0.34);
  border-radius: 18rpx 12rpx 22rpx 14rpx;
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
  border-radius: 10rpx 24rpx 18rpx 12rpx;
  background: var(--gray-bg);
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.45;
}

.reminder-note {
  display: flex;
  align-items: flex-start;
  gap: 16rpx;
  padding: 22rpx 20rpx;
  border: 2rpx dashed var(--border);
  border-radius: 12rpx 24rpx 18rpx 10rpx;
  background: var(--paper-warm);
}

.reminder-note > view {
  min-width: 0;
  flex: 1;
}

.reminder-note__title {
  display: block;
  color: var(--text);
  font-size: 26rpx;
  font-weight: 600;
}

.reminder-note__desc {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.5;
}

.reminder-submit {
  display: flex;
  width: 100%;
  height: 78rpx;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  margin-top: 18rpx;
  padding: 0 20rpx;
  border: none;
  border-radius: 10rpx 28rpx 20rpx 12rpx;
  background: var(--primary);
  box-shadow: 3rpx 5rpx 0 var(--sakura-shadow);
  color: #fff;
  font-size: 25rpx;
  font-weight: 600;
  line-height: 1;
  box-sizing: border-box;
}

.reminder-submit::after {
  border: 0;
}

.reminder-submit[disabled] {
  opacity: .55;
}

.reminder-tests {
  margin-top: 24rpx;
  padding-top: 18rpx;
  border-top: 2rpx dashed var(--border);
}

.reminder-tests__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12rpx;
  margin-bottom: 8rpx;
  color: var(--text);
  font-size: 23rpx;
  font-weight: 700;
}

.reminder-tests__head text:last-child {
  color: var(--text-tertiary);
  font-size: 18rpx;
  font-weight: 400;
}

.reminder-test-row {
  display: flex;
  min-height: 72rpx;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  border-bottom: 2rpx dashed rgba(215, 102, 137, .18);
}

.reminder-test-row:last-child {
  border-bottom: 0;
}

.reminder-test-row > view {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 10rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.reminder-test-row button {
  flex-shrink: 0;
  margin: 0;
  padding: 10rpx 18rpx;
  border: 2rpx solid var(--primary);
  border-radius: 10rpx 20rpx 16rpx 12rpx;
  background: var(--paper);
  color: var(--primary);
  font-size: 20rpx;
  font-weight: 700;
  line-height: 1.2;
}

.reminder-test-row button::after {
  border: 0;
}

.reminder-test-row button[disabled] {
  opacity: .48;
}

.credential-desc {
  display: block;
  margin-bottom: 18rpx;
  color: var(--text-secondary);
  font-size: 26rpx;
}

.credential-field {
  position: relative;
  display: flex;
  align-items: center;
  margin-bottom: 16rpx;
}

.credential-field__icon {
  position: absolute;
  z-index: 1;
  left: 20rpx;
  pointer-events: none;
}

.credential-input {
  width: 100%;
  height: 84rpx;
  padding: 0 24rpx 0 70rpx;
  border: 2rpx solid var(--border);
  border-radius: 10rpx 24rpx 18rpx 12rpx;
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
  display: flex;
  align-items: flex-start;
  gap: 10rpx;
  color: var(--text-secondary);
  font-size: 24rpx;
  margin-bottom: 20rpx;
  line-height: 1.45;
}

.credential-submit {
  width: 100%;
  padding: 20rpx 0;
  border: none;
  border-radius: 10rpx 28rpx 20rpx 12rpx;
  background: var(--primary);
  color: #fff;
  font-size: 28rpx;
  font-weight: 600;
  text-align: center;
}

.credential-submit[disabled] {
  opacity: 0.5;
}

@media (max-width: 360px) {
  .pref-page {
    padding-right: 24rpx;
    padding-left: 24rpx;
  }

  .theme-opt {
    gap: 16rpx;
    padding-right: 18rpx;
    padding-left: 18rpx;
  }

  .theme-opt__preview {
    width: 82rpx;
    height: 82rpx;
  }
}
</style>
