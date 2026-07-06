<template>
  <page-shell current-tab="profile">
    <view v-if="isInitialLoading" class="profile-state">
      <line-icon class="profile-state__icon" name="profile" size="72rpx" />
      <text class="profile-state__title">家庭空间加载中</text>
      <text class="profile-state__desc">正在同步你们的小家资料</text>
    </view>

    <view v-else-if="isInitialError" class="profile-state">
      <line-icon class="profile-state__icon" name="info" size="72rpx" />
      <text class="profile-state__title">家庭空间加载失败</text>
      <text class="profile-state__desc">{{ householdSpaceStore.spaceError }}</text>
      <button class="profile-state__action" @tap="loadSpace">重新加载</button>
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
            <line-icon name="profile" size="70rpx" />
          </view>
          <view class="profile-hero__role">{{ roleLabel }}</view>
        </view>
        <text class="profile-hero__nickname">{{ userName }}</text>
        <text class="profile-hero__signature">{{ householdName }} · {{ memberCountText }}</text>
      </view>

      <view class="stats-card">
        <view class="stats-card__header">
          <view class="stats-card__title">
            <line-icon name="heart" size="34rpx" />
            <text>我们一起留下的记录</text>
          </view>
        </view>
        <view class="stats-row">
          <view v-for="stat in stats" :key="stat.label" class="stats-item">
            <text class="stats-item__num">{{ stat.value }}</text>
            <text class="stats-item__label">{{ stat.label }}</text>
          </view>
        </view>
      </view>

      <view class="household-card">
        <view class="household-card__head">
          <view>
            <text class="household-card__title">家庭空间</text>
            <text class="household-card__desc">{{ householdName }}</text>
          </view>
          <text class="household-card__badge">{{ roleLabel }}</text>
        </view>

        <view class="invite-row">
          <view>
            <text class="invite-row__label">邀请码</text>
            <text class="invite-row__code">{{ space.household.inviteCode }}</text>
          </view>
          <view class="invite-row__actions">
            <button class="invite-row__btn" @tap="copyInviteCode">
              复制
            </button>
            <button
              v-if="isOwner"
              class="invite-row__btn invite-row__btn--primary"
              :disabled="householdSpaceStore.isRefreshingInviteCode"
              @tap="refreshInviteCode"
            >
              {{ householdSpaceStore.isRefreshingInviteCode ? '刷新中' : '刷新' }}
            </button>
          </view>
        </view>
      </view>

      <view class="member-card">
        <view class="member-card__head">
          <text class="member-card__title">成员</text>
          <text class="member-card__count">{{ space.members.length }} 人</text>
        </view>
        <view v-for="member in space.members" :key="member.id" class="member-row">
          <image
            v-if="member.avatarUrl"
            class="member-row__avatar"
            :src="member.avatarUrl"
            mode="aspectFill"
          />
          <view v-else class="member-row__avatar member-row__avatar--empty">
            <line-icon name="profile" size="34rpx" />
          </view>
          <view class="member-row__body">
            <text class="member-row__name">{{ member.nickname || '微信用户' }}</text>
            <text class="member-row__meta">{{ formatJoinedAt(member.joinedAt) }} 加入</text>
          </view>
          <text class="member-row__role">{{ getRoleLabel(member.role) }}</text>
        </view>
      </view>

      <view class="menu-group">
        <text class="menu-group__header">设置</text>
        <button class="menu-item" @tap="openThemeSheet">
          <line-icon class="menu-item__icon" name="sun" size="40rpx" />
          <text class="menu-item__label">偏好设置</text>
          <line-icon class="menu-item__arrow" name="arrow-right" size="32rpx" />
        </button>
        <button class="menu-item menu-item--highlight" @tap="openKitchen">
          <line-icon class="menu-item__icon" name="kitchen" size="40rpx" />
          <text class="menu-item__label">进入厨房管理端</text>
          <line-icon class="menu-item__arrow" name="arrow-right" size="32rpx" />
        </button>
      </view>

      <button class="profile-logout" @tap="handleLogout">
        <line-icon name="logout" size="32rpx" />
        <text>退出登录</text>
      </button>
    </view>

    <theme-sheet
      :open="isThemeSheetOpen"
      :current-theme="themeStore.currentTheme"
      @close="isThemeSheetOpen = false"
      @select="changeTheme"
    />
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import ThemeSheet from '../../components/theme-sheet/index.vue'
import { KITCHEN_ROUTE, LOGIN_ROUTE } from '../../constants/navigation'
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

const space = computed(() => householdSpaceStore.space)
const isInitialLoading = computed(() => householdSpaceStore.isSpaceLoading && !space.value)
const isInitialError = computed(() => Boolean(householdSpaceStore.spaceError) && !space.value)
const userName = computed(() => space.value?.user.nickname || '微信用户')
const householdName = computed(() => space.value?.household.name || '我们的小家')
const roleLabel = computed(() => getRoleLabel(space.value?.household.role ?? 'member'))
const isOwner = computed(() => space.value?.household.role === 'owner')
const memberCountText = computed(() => `${space.value?.members.length ?? 0} 位成员`)
const stats = computed(() => {
  const currentStats = space.value?.stats
  return [
    { label: '总订单', value: String(currentStats?.totalOrders ?? 0) },
    { label: '已完成', value: String(currentStats?.completedOrders ?? 0) },
    { label: '菜品记录', value: String(currentStats?.totalReviews ?? 0) },
    { label: '照片记录', value: String(currentStats?.photoReviews ?? 0) }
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
      title: '邀请码已复制',
      icon: 'success'
    })
  })
}

async function refreshInviteCode () {
  if (!isOwner.value || householdSpaceStore.isRefreshingInviteCode) return

  try {
    await householdSpaceStore.refreshInviteCode()
    Taro.showToast({
      title: '邀请码已刷新',
      icon: 'success'
    })
  } catch {
    Taro.showToast({
      title: '刷新失败',
      icon: 'none'
    })
  }
}

function openThemeSheet () {
  isThemeSheetOpen.value = true
}

function openKitchen () {
  Taro.navigateTo({ url: KITCHEN_ROUTE })
}

function changeTheme (theme: ThemeName) {
  themeStore.setTheme(theme)
  isThemeSheetOpen.value = false
}

function handleLogout () {
  authStore.logout()
  Taro.redirectTo({ url: LOGIN_ROUTE })
}

function getRoleLabel (role: HouseholdRole) {
  return role === 'owner' ? '户主' : '成员'
}

function formatJoinedAt (value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '最近'
  return `${date.getMonth() + 1}月${date.getDate()}日`
}
</script>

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
  border: 4rpx solid var(--primary);
  border-radius: 18rpx;
  background: var(--card);
  color: var(--primary);
  font-size: 24rpx;
  font-weight: 700;
  font-family: var(--font-body);
  box-shadow: 4rpx 4rpx 0 rgba(240, 150, 180, 0.14);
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
  border-top: 4rpx dashed rgba(223, 111, 145, 0.28);
  border-radius: 50%;
  box-shadow: 28rpx 10rpx 0 -8rpx rgba(247, 168, 189, 0.46);
  opacity: 0.72;
  transform: translateX(-50%);
  pointer-events: none;
}

.profile-hero__avatar-wrap {
  position: relative;
  display: inline-block;
  margin-bottom: 12rpx;
  z-index: 1;
}

.profile-hero__avatar {
  display: flex;
  width: 144rpx;
  height: 144rpx;
  align-items: center;
  justify-content: center;
  border: 5rpx solid var(--border);
  border-radius: 50%;
  background:
    radial-gradient(circle at 35% 40%, rgba(247, 168, 189, 0.46) 0 20rpx, transparent 21rpx),
    var(--primary-bg);
  color: #fff;
  box-shadow: 0 8rpx 24rpx var(--sakura-shadow);
}

.profile-hero__avatar--image {
  display: block;
  background: var(--gray-bg);
}

.profile-hero__role {
  position: absolute;
  right: -18rpx;
  bottom: 0;
  min-width: 64rpx;
  padding: 8rpx 12rpx;
  border: 4rpx solid #fff;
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
  position: relative;
  margin: 0 32rpx 32rpx;
  overflow: hidden;
  background:
    linear-gradient(135deg, rgba(255, 240, 244, 0.42), transparent 58%),
    var(--card);
  border-radius: 14rpx 38rpx 38rpx 14rpx;
}

.stats-card {
  z-index: 2;
  margin-top: -24rpx;
  padding: 28rpx;
}

.stats-card::before,
.household-card::before,
.member-card::before,
.menu-group::before {
  content: '';
  position: absolute;
  inset: 0;
  border: 4rpx solid var(--border);
  border-radius: 14rpx 38rpx 38rpx 14rpx;
  box-shadow: 5rpx 5rpx 0 var(--sakura-shadow);
  pointer-events: none;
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
  z-index: 1;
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
  border: 3rpx solid var(--border);
  border-radius: 8rpx 24rpx 24rpx 8rpx;
  background: rgba(255, 250, 250, 0.76);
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
  border: 3rpx dashed var(--border);
  border-radius: 16rpx 32rpx 32rpx 16rpx;
  background: var(--gray-bg);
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
  border: 3rpx solid var(--border);
  border-radius: 16rpx;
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
  width: 76rpx;
  height: 76rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--gray-bg);
  color: var(--text-muted);
}

.member-row__avatar--empty {
  border: 3rpx solid var(--border);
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
</style>
