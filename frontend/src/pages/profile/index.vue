<template>
  <page-shell current-tab="profile">
    <view v-if="isInitialLoading" class="profile-state">
      <line-icon class="profile-state__icon" name="profile" size="100rpx" />
      <text class="profile-state__title">&#23478;&#24237;&#31354;&#38388;&#21152;&#36733;&#20013;</text>
      <text class="profile-state__desc">&#27491;&#22312;&#21516;&#27493;&#20320;&#20204;&#30340;&#23567;&#23478;&#36164;&#26009;</text>
    </view>

    <view v-else-if="isInitialError" class="profile-state">
      <line-icon class="profile-state__icon" name="info" size="100rpx" />
      <text class="profile-state__title">&#23478;&#24237;&#31354;&#38388;&#21152;&#36733;&#22833;&#36133;</text>
      <text class="profile-state__desc">{{ householdSpaceStore.spaceError }}</text>
      <button class="profile-state__action" @tap="loadSpace">&#37325;&#26032;&#21152;&#36733;</button>
    </view>

    <view v-else-if="space" class="profile-page">
      <view class="profile-hero">
        <view class="profile-hero__avatar-wrap">
          <image
            v-if="space.user.avatarUrl"
            class="profile-hero__avatar profile-hero__avatar--image"
            :src="space.user.avatarUrl"
            mode="aspectFill"
          />
          <view v-else class="profile-hero__avatar">
            <line-icon name="profile" size="80rpx" />
          </view>
          <view class="profile-hero__role">{{ roleLabel }}</view>
        </view>
        <text class="profile-hero__nickname">{{ userName }}</text>
        <text class="profile-hero__signature">{{ householdName }} · {{ memberCountText }}</text>
      </view>

      <view class="stats-card journal-card">
        <view class="washi-strip" />
        <view class="stats-card__header">
          <view class="stats-card__title">
            <line-icon name="heart" size="40rpx" />
            <text>&#25105;&#20204;&#19968;&#36215;&#30041;&#19979;&#30340;&#35760;&#24405;</text>
          </view>
        </view>
        <view class="stats-row">
          <view v-for="stat in stats" :key="stat.label" class="stats-item">
            <text class="stats-item__num">{{ stat.value }}</text>
            <text class="stats-item__label">{{ stat.label }}</text>
          </view>
        </view>
      </view>

      <view class="household-card journal-card">
        <view class="washi-strip" />
        <view class="household-card__head">
          <view>
            <text class="household-card__title">&#23478;&#24237;&#31354;&#38388;</text>
            <text class="household-card__desc">{{ householdName }}</text>
          </view>
          <text class="household-card__badge">{{ roleLabel }}</text>
        </view>

        <view class="invite-row">
          <view>
            <text class="invite-row__label">&#36992;&#35831;&#30721;</text>
            <text class="invite-row__code">{{ space.household.inviteCode }}</text>
          </view>
          <view class="invite-row__actions">
            <button class="invite-row__btn" @tap="copyInviteCode">&#22797;&#21046;</button>
            <button
              v-if="isOwner"
              class="invite-row__btn invite-row__btn--primary"
              :disabled="householdSpaceStore.isRefreshingInviteCode"
              @tap="refreshInviteCode"
            >
              {{ householdSpaceStore.isRefreshingInviteCode ? '&#21047;&#26032;&#20013;' : '&#21047;&#26032;' }}
            </button>
          </view>
        </view>
      </view>

      <view class="member-card journal-card">
        <view class="washi-strip" />
        <view class="member-card__head">
          <text class="member-card__title">&#25104;&#21592;</text>
          <text class="member-card__count">{{ space.members.length }} &#20154;</text>
        </view>
        <view v-for="member in space.members" :key="member.id" class="member-row">
          <image
            v-if="member.avatarUrl"
            class="member-row__avatar"
            :src="member.avatarUrl"
            mode="aspectFill"
          />
          <view v-else class="member-row__avatar member-row__avatar--empty">
            <line-icon name="profile" size="40rpx" />
          </view>
          <view class="member-row__body">
            <text class="member-row__name">{{ member.nickname || '&#24494;&#20449;&#29992;&#25143;' }}</text>
            <text class="member-row__meta">{{ formatJoinedAt(member.joinedAt) }} &#21152;&#20837;</text>
          </view>
          <text class="member-row__role">{{ getRoleLabel(member.role) }}</text>
        </view>
      </view>

      <view class="menu-group journal-card">
        <view class="washi-strip" />
        <text class="menu-group__header">&#35774;&#32622;</text>
        <button class="menu-item menu-item--highlight" @tap="openToolbox">
          <line-icon class="menu-item__icon" name="toolbox" size="48rpx" />
          <text class="menu-item__label">&#30334;&#23453;&#31665;</text>
          <line-icon class="menu-item__arrow" name="arrow-right" size="36rpx" />
        </button>
        <button class="menu-item" @tap="openThemeSheet">
          <line-icon class="menu-item__icon" name="sun" size="48rpx" />
          <text class="menu-item__label">&#20559;&#22909;&#35774;&#32622;</text>
          <line-icon class="menu-item__arrow" name="arrow-right" size="36rpx" />
        </button>
        <button v-if="isOwner" class="menu-item" @tap="openAdminCredentialSheet">
          <line-icon class="menu-item__icon" name="note" size="48rpx" />
          <view class="menu-item__body">
            <text class="menu-item__label">Web &#31649;&#29702;&#23494;&#30721;</text>
            <text class="menu-item__hint">{{ adminCredentialHint }}</text>
          </view>
          <line-icon class="menu-item__arrow" name="arrow-right" size="36rpx" />
        </button>
        <button class="menu-item menu-item--highlight" @tap="openKitchen">
          <line-icon class="menu-item__icon" name="kitchen" size="48rpx" />
          <text class="menu-item__label">&#36827;&#20837;&#21416;&#25151;&#31649;&#29702;&#31471;</text>
          <line-icon class="menu-item__arrow" name="arrow-right" size="36rpx" />
        </button>
      </view>

      <button class="profile-logout" @tap="handleLogout">
        <line-icon name="logout" size="38rpx" />
        <text>&#36864;&#20986;&#30331;&#24405;</text>
      </button>
    </view>

    <view v-else class="profile-state">
      <line-icon class="profile-state__icon" name="info" size="100rpx" />
      <text class="profile-state__title">&#23478;&#24237;&#31354;&#38388;&#26242;&#19981;&#21487;&#29992;</text>
      <text class="profile-state__desc">&#24403;&#21069;&#27809;&#26377;&#25343;&#21040;&#23478;&#24237;&#31354;&#38388;&#25968;&#25454;&#65292;&#35831;&#37325;&#26032;&#21152;&#36733;&#12290;</text>
      <button class="profile-state__action" @tap="loadSpace">&#37325;&#26032;&#21152;&#36733;</button>
    </view>

    <theme-sheet
      :open="isThemeSheetOpen"
      :current-theme="themeStore.currentTheme"
      @close="isThemeSheetOpen = false"
      @select="changeTheme"
    />

    <view v-if="isAdminCredentialSheetOpen" class="credential-overlay" @tap="closeAdminCredentialSheet">
      <view class="credential-sheet journal-card" @tap.stop>
        <view class="washi-strip" />
        <view class="credential-sheet__head">
          <view class="credential-sheet__heading">
            <text class="credential-sheet__title">Web &#31649;&#29702;&#23494;&#30721;</text>
            <text class="credential-sheet__desc">{{ adminCredentialSheetDescription }}</text>
          </view>
          <button class="credential-sheet__close" @tap="closeAdminCredentialSheet">
            <line-icon name="close" size="34rpx" />
          </button>
        </view>
        <view class="credential-field">
          <text class="credential-field__label">&#26032;&#23494;&#30721;</text>
          <input
            v-model="adminCredentialValue"
            class="credential-field__input"
            password
            maxlength="64"
            placeholder="&#35831;&#36755;&#20837; 4-64 &#20301;&#23494;&#30721;"
          />
        </view>
        <view class="credential-field">
          <text class="credential-field__label">&#30830;&#35748;&#23494;&#30721;</text>
          <input
            v-model="adminCredentialConfirmValue"
            class="credential-field__input"
            password
            maxlength="64"
            placeholder="&#35831;&#20877;&#27425;&#36755;&#20837;&#23494;&#30721;"
          />
        </view>
        <text v-if="adminCredentialError" class="credential-sheet__error">{{ adminCredentialError }}</text>
        <text v-else class="credential-sheet__note">Web &#31649;&#29702;&#31471;&#30331;&#24405;&#20351;&#29992;&#36992;&#35831;&#30721;&#21644;&#31649;&#29702;&#23494;&#30721;&#12290;</text>
        <button
          class="credential-sheet__submit"
          :disabled="householdSpaceStore.isSettingAdminCredential"
          @tap="submitAdminCredential"
        >
          {{ householdSpaceStore.isSettingAdminCredential ? '&#20445;&#23384;&#20013;...' : adminCredentialSubmitText }}
        </button>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import ThemeSheet from '../../components/theme-sheet/index.vue'
import { KITCHEN_ROUTE, LOGIN_ROUTE, TOOLBOX_ROUTE } from '../../constants/navigation'
import type { ThemeName } from '../../constants/theme'
import { useAuthStore } from '../../stores/auth'
import { useHouseholdSpaceStore } from '../../stores/household-space'
import { useThemeStore } from '../../stores/theme'
import type { HouseholdRole } from '../../types/auth'
import { ensureMainPageAccess } from '../../utils/auth-routing'

const authStore = useAuthStore()
const householdSpaceStore = useHouseholdSpaceStore()
const themeStore = useThemeStore()
const isThemeSheetOpen = ref(false)
const isAdminCredentialSheetOpen = ref(false)
const adminCredentialValue = ref('')
const adminCredentialConfirmValue = ref('')
const adminCredentialError = ref('')

const space = computed(() => householdSpaceStore.space)
const isInitialLoading = computed(() => householdSpaceStore.isSpaceLoading && !space.value)
const isInitialError = computed(() => Boolean(householdSpaceStore.spaceError) && !space.value)
const userName = computed(() => space.value?.user.nickname || '\u5fae\u4fe1\u7528\u6237')
const householdName = computed(() => space.value?.household.name || '\u6211\u4eec\u7684\u5c0f\u5bb6')
const roleLabel = computed(() => getRoleLabel(space.value?.household.role ?? 'member'))
const isOwner = computed(() => space.value?.household.role === 'owner')
const memberCountText = computed(() => `${space.value?.members.length ?? 0} \u4f4d\u6210\u5458`)
const hasAdminCredential = computed(() => Boolean(space.value?.household.hasAdminCredential))
const adminCredentialHint = computed(() => hasAdminCredential.value ? '\u4fee\u6539\u7ba1\u7406\u7aef\u767b\u5f55\u5bc6\u7801' : '\u9996\u6b21\u8bbe\u7f6e\u7ba1\u7406\u7aef\u767b\u5f55\u5bc6\u7801')
const adminCredentialSheetDescription = computed(() => hasAdminCredential.value
  ? '\u4fee\u6539\u540e\uff0cWeb \u7ba1\u7406\u7aef\u9700\u8981\u4f7f\u7528\u65b0\u5bc6\u7801\u767b\u5f55\u3002'
  : '\u8bbe\u7f6e\u540e\uff0c\u53ef\u7528\u9080\u8bf7\u7801\u548c\u8be5\u5bc6\u7801\u8fdb\u5165 Web \u7ba1\u7406\u7aef\u3002')
const adminCredentialSubmitText = computed(() => hasAdminCredential.value ? '\u66f4\u65b0\u5bc6\u7801' : '\u8bbe\u7f6e\u5bc6\u7801')
const stats = computed(() => {
  const currentStats = space.value?.stats
  return [
    { label: '\u603b\u8ba2\u5355', value: String(currentStats?.totalOrders ?? 0) },
    { label: '\u5df2\u5b8c\u6210', value: String(currentStats?.completedOrders ?? 0) },
    { label: '\u83dc\u54c1\u8bb0\u5f55', value: String(currentStats?.totalReviews ?? 0) },
    { label: '\u7167\u7247\u8bb0\u5f55', value: String(currentStats?.photoReviews ?? 0) }
  ]
})
useDidShow(() => {
  void loadSpace()
})

async function loadSpace () {
  const allowed = await ensureMainPageAccess()
  if (!allowed) return

  try {
    await householdSpaceStore.loadSpace()
  } catch {
    return
  }
}

function copyInviteCode () {
  const inviteCode = space.value?.household.inviteCode
  if (!inviteCode) return

  Taro.setClipboardData({
    data: inviteCode
  }).then(() => {
    Taro.showToast({
      title: '\u9080\u8bf7\u7801\u5df2\u590d\u5236',
      icon: 'success'
    })
  })
}

async function refreshInviteCode () {
  if (!isOwner.value || householdSpaceStore.isRefreshingInviteCode) return

  try {
    await householdSpaceStore.refreshInviteCode()
    Taro.showToast({
      title: '\u9080\u8bf7\u7801\u5df2\u5237\u65b0',
      icon: 'success'
    })
  } catch {
    Taro.showToast({
      title: '\u5237\u65b0\u5931\u8d25',
      icon: 'none'
    })
  }
}

function openThemeSheet () {
  isThemeSheetOpen.value = true
}

function openAdminCredentialSheet () {
  adminCredentialValue.value = ''
  adminCredentialConfirmValue.value = ''
  adminCredentialError.value = ''
  isAdminCredentialSheetOpen.value = true
}

function closeAdminCredentialSheet () {
  if (householdSpaceStore.isSettingAdminCredential) return
  isAdminCredentialSheetOpen.value = false
}

function openKitchen () {
  Taro.navigateTo({ url: KITCHEN_ROUTE })
}

function openToolbox () {
  Taro.navigateTo({ url: TOOLBOX_ROUTE })
}

function changeTheme (theme: ThemeName) {
  themeStore.setTheme(theme)
  isThemeSheetOpen.value = false
}

async function submitAdminCredential () {
  const credential = adminCredentialValue.value.trim()
  const confirmCredential = adminCredentialConfirmValue.value.trim()

  adminCredentialError.value = ''

  if (credential.length < 4) {
    adminCredentialError.value = '\u5bc6\u7801\u81f3\u5c11\u9700\u8981 4 \u4f4d'
    return
  }

  if (credential.length > 64) {
    adminCredentialError.value = '\u5bc6\u7801\u4e0d\u80fd\u8d85\u8fc7 64 \u4f4d'
    return
  }

  if (credential !== confirmCredential) {
    adminCredentialError.value = '\u4e24\u6b21\u8f93\u5165\u7684\u5bc6\u7801\u4e0d\u4e00\u81f4'
    return
  }

  const updated = hasAdminCredential.value

  try {
    await householdSpaceStore.saveAdminCredential(credential)
    closeAdminCredentialSheet()
    Taro.showToast({
      title: updated ? '\u7ba1\u7406\u5bc6\u7801\u5df2\u66f4\u65b0' : '\u7ba1\u7406\u5bc6\u7801\u5df2\u8bbe\u7f6e',
      icon: 'success'
    })
  } catch (error) {
    adminCredentialError.value = error instanceof Error ? error.message : '\u7ba1\u7406\u5bc6\u7801\u4fdd\u5b58\u5931\u8d25'
  }
}

function handleLogout () {
  authStore.logout()
  Taro.redirectTo({ url: LOGIN_ROUTE })
}

function getRoleLabel (role: HouseholdRole) {
  return role === 'owner' ? '\u6237\u4e3b' : '\u6210\u5458'
}

function formatJoinedAt (value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '\u6700\u8fd1'
  return `${date.getMonth() + 1}\u6708${date.getDate()}\u65e5`
}</script>

<style lang="scss">
.profile-page {
  padding-bottom: 28rpx;
}

.profile-state {
  display: flex;
  min-height: 720rpx;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 80rpx 56rpx;
  text-align: center;
}

.profile-state__icon {
  color: var(--text-muted);
}

.profile-state__title,
.profile-state__desc {
  display: block;
}

.profile-state__title {
  margin-top: 18rpx;
  color: var(--text);
  font-size: 30rpx;
  font-weight: 700;
}

.profile-state__desc {
  margin-top: 10rpx;
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.5;
}

.profile-state__action {
  margin-top: 28rpx;
  padding: 14rpx 30rpx;
  border: 2rpx solid var(--primary);
  border-radius: 16rpx;
  background: var(--card);
  color: var(--primary);
  font-size: 24rpx;
  font-weight: 700;
  font-family: var(--font-body);
  box-shadow: 3rpx 3rpx 0 rgba(240, 150, 180, 0.12);
}

.profile-hero {
  position: relative;
  padding: 48rpx 32rpx 40rpx;
  text-align: center;
}

.profile-hero::after {
  content: '';
  position: absolute;
  top: 22rpx;
  left: 50%;
  width: 170rpx;
  height: 68rpx;
  border-top: 3rpx dashed rgba(223, 111, 145, 0.24);
  border-radius: 50%;
  box-shadow: 28rpx 10rpx 0 -8rpx rgba(247, 168, 189, 0.40);
  opacity: 0.62;
  transform: translateX(-50%);
  pointer-events: none;
}

.profile-hero__avatar-wrap {
  position: relative;
  display: inline-block;
  margin-bottom: 12rpx;
  z-index: 2;
}

.profile-hero__avatar {
  display: flex;
  width: 160rpx;
  height: 160rpx;
  align-items: center;
  justify-content: center;
  border: 2rpx solid var(--border);
  border-radius: 50%;
  background: var(--primary-bg);
  color: var(--primary);
  box-shadow: 0 6rpx 22rpx var(--sakura-shadow);
}

.profile-hero__avatar--image {
  display: block;
  background: var(--paper-warm);
}

.profile-hero__role {
  position: absolute;
  right: -18rpx;
  bottom: 0;
  min-width: 64rpx;
  padding: 8rpx 12rpx;
  border: 3rpx solid #fff;
  border-radius: 999rpx;
  background: var(--green);
  color: #fff;
  font-size: 20rpx;
  font-weight: 700;
}

.profile-hero__nickname {
  display: block;
  color: var(--text);
  font-size: 40rpx;
  font-weight: 700;
}

.profile-hero__signature {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 24rpx;
}

.stats-card,
.household-card,
.member-card,
.menu-group {
  margin: 0 32rpx 32rpx;
}

.stats-card {
  z-index: 2;
  margin-top: -24rpx;
  padding: 28rpx;
}

.stats-card__header,
.stats-row,
.household-card__head,
.invite-row,
.member-card__head,
.member-row,
.menu-group__header,
.menu-item {
  position: relative;
  z-index: 2;
}

.stats-card__header {
  display: flex;
  justify-content: space-between;
  gap: 20rpx;
  margin-bottom: 20rpx;
}

.stats-card__title {
  display: flex;
  align-items: center;
  gap: 10rpx;
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.stats-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12rpx;
}

.stats-item {
  min-width: 0;
  padding: 18rpx 6rpx;
  border: 2rpx solid var(--border);
  border-radius: 6rpx 22rpx 22rpx 6rpx;
  background: var(--paper-warm);
  text-align: center;
}

.stats-item__num {
  display: block;
  color: var(--primary);
  font-size: 34rpx;
  font-weight: 800;
  line-height: 1.2;
}

.stats-item__label {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 19rpx;
}

.household-card,
.member-card {
  padding: 28rpx 32rpx;
}

.household-card__head,
.member-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
}

.household-card__title,
.household-card__desc,
.member-card__title {
  display: block;
}

.household-card__title,
.member-card__title {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 700;
}

.household-card__desc {
  margin-top: 8rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
}

.household-card__badge,
.member-card__count,
.member-row__role {
  flex-shrink: 0;
  padding: 6rpx 18rpx;
  border-radius: 999rpx;
  background: var(--green-bg);
  color: var(--text);
  font-size: 20rpx;
  font-weight: 700;
}

.invite-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
  margin-top: 24rpx;
  padding: 20rpx;
  border: 2rpx dashed var(--border);
  border-radius: 14rpx 28rpx 28rpx 14rpx;
  background: var(--paper-warm);
}

.invite-row__label,
.invite-row__code {
  display: block;
}

.invite-row__label {
  color: var(--text-secondary);
  font-size: 22rpx;
}

.invite-row__code {
  margin-top: 8rpx;
  color: var(--primary);
  font-size: 34rpx;
  font-weight: 800;
  letter-spacing: 0;
}

.invite-row__actions {
  display: flex;
  flex-shrink: 0;
  gap: 12rpx;
}

.invite-row__btn {
  display: flex;
  min-width: 88rpx;
  height: 56rpx;
  align-items: center;
  justify-content: center;
  border: 2rpx solid var(--border);
  border-radius: 14rpx;
  background: var(--card);
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 700;
  font-family: var(--font-body);
}

.invite-row__btn--primary {
  border-color: var(--primary);
  color: var(--primary);
}

.invite-row__btn[disabled] {
  color: var(--text-muted);
  border-color: var(--gray);
}

.member-row {
  display: flex;
  align-items: center;
  gap: 18rpx;
  padding: 22rpx 0;
  border-bottom: 2rpx solid var(--border);
}

.member-row:last-child {
  padding-bottom: 0;
  border-bottom: none;
}

.member-row__avatar {
  display: flex;
  width: 80rpx;
  height: 80rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--paper-warm);
  color: var(--text-muted);
}

.member-row__avatar--empty {
  border: 2rpx solid var(--border);
}

.member-row__body {
  flex: 1;
  min-width: 0;
}

.member-row__name,
.member-row__meta {
  display: block;
}

.member-row__name {
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
}

.member-row__meta {
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 21rpx;
}

.menu-group {
  overflow: hidden;
}

.menu-group__header {
  display: block;
  padding: 24rpx 32rpx 16rpx;
  border-bottom: 2rpx solid var(--border);
  color: var(--text-secondary);
  font-size: 24rpx;
  font-weight: 600;
}

.menu-item {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 20rpx;
  padding: 28rpx 32rpx;
  border-bottom: 2rpx solid var(--border);
  color: var(--text);
  text-align: left;
}

.menu-item:last-child {
  border-bottom: none;
}

.menu-item__body {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 6rpx;
}

.menu-item--highlight {
  color: var(--primary);
  font-weight: 600;
}

.menu-item__icon,
.menu-item__arrow {
  flex-shrink: 0;
}

.menu-item__label {
  flex: 1;
  font-size: 28rpx;
}

.menu-item__hint {
  color: var(--text-secondary);
  font-size: 21rpx;
  line-height: 1.4;
}

.menu-item__arrow {
  color: var(--gray);
}

.profile-logout {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  width: 100%;
  padding: 16rpx 0 32rpx;
  color: var(--gray);
  font-size: 24rpx;
}

.credential-overlay {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(74, 46, 58, 0.20);
}

.credential-sheet {
  width: 100%;
  padding: 40rpx 32rpx calc(40rpx + env(safe-area-inset-bottom));
  border-radius: 24rpx 24rpx 0 0;
}

.credential-sheet__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24rpx;
  margin-bottom: 28rpx;
}

.credential-sheet__heading {
  flex: 1;
  min-width: 0;
}

.credential-sheet__title,
.credential-sheet__desc {
  display: block;
}

.credential-sheet__title {
  color: var(--text);
  font-size: 34rpx;
  font-weight: 700;
}

.credential-sheet__desc {
  margin-top: 8rpx;
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.45;
}

.credential-sheet__close {
  display: flex;
  width: 64rpx;
  height: 64rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--gray-bg);
}

.credential-field {
  margin-bottom: 20rpx;
}

.credential-field__label {
  display: block;
  margin-bottom: 10rpx;
  color: var(--text);
  font-size: 24rpx;
  font-weight: 600;
}

.credential-field__input {
  width: 100%;
  height: 84rpx;
  padding: 0 24rpx;
  border: 2rpx solid var(--border);
  border-radius: 16rpx 28rpx 28rpx 16rpx;
  background: var(--paper-warm);
  color: var(--text);
  font-size: 28rpx;
}

.credential-sheet__note,
.credential-sheet__error {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  line-height: 1.45;
}

.credential-sheet__note {
  color: var(--text-secondary);
}

.credential-sheet__error {
  color: #c45a78;
}

.credential-sheet__submit {
  display: flex;
  width: 100%;
  height: 88rpx;
  align-items: center;
  justify-content: center;
  margin-top: 28rpx;
  border: 2rpx solid var(--primary);
  border-radius: 18rpx 30rpx 30rpx 18rpx;
  background: var(--primary);
  color: #fff;
  font-size: 28rpx;
  font-weight: 700;
  font-family: var(--font-body);
  box-shadow: 4rpx 4rpx 0 var(--sakura-shadow);
}

.credential-sheet__submit[disabled] {
  opacity: 0.7;
}
</style>
