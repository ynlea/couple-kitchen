<template>
  <page-shell show-back back-title="家庭管理">
    <view class="hm-page">

      <view v-if="isLoading" class="hm-state">
        <line-icon class="hm-state__icon" name="home" size="72rpx" />
        <text>加载中…</text>
      </view>

      <view v-else-if="!space" class="hm-state">
        <line-icon class="hm-state__icon" name="info" size="72rpx" />
        <text>家庭空间数据不可用</text>
        <button class="hm-state__action" @tap="loadData">重试</button>
      </view>

      <view v-else class="hm-content">
        <!-- 家庭信息 -->
        <view class="journal-card">
          <view class="washi-strip" />
          <view class="card-header">
            <line-icon name="home" size="40rpx" />
            <text class="card-header__title">{{ space.household.name || '我们的家' }}</text>
            <text class="card-header__badge">{{ roleLabel }}</text>
          </view>

          <view class="invite-section">
            <view class="invite-section__head">
              <line-icon name="gift" size="36rpx" />
              <text class="invite-section__label">邀请码</text>
            </view>
            <view class="invite-row">
              <text class="invite-row__code">{{ space.household.inviteCode }}</text>
              <view class="invite-row__actions">
                <button class="invite-row__btn" @tap="copyInviteCode">复制</button>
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
        </view>

        <!-- 成员列表 -->
        <view class="journal-card">
          <view class="washi-strip" />
          <view class="card-header">
            <line-icon name="user" size="40rpx" />
            <text class="card-header__title">成员</text>
            <text class="card-header__count">{{ space.members.length }} 人</text>
          </view>

          <view v-for="member in space.members" :key="member.id" class="member-row">
            <image
              v-if="getMemberAvatarUrl(member.avatarUrl)"
              class="member-row__avatar"
              :src="getMemberAvatarUrl(member.avatarUrl)"
              mode="aspectFill"
            />
            <view v-else class="member-row__avatar member-row__avatar--empty">
              <line-icon name="profile" size="48rpx" />
            </view>
            <view class="member-row__body">
              <text class="member-row__name">{{ member.nickname || '微信用户' }}</text>
              <text class="member-row__meta">{{ formatJoinedAt(member.joinedAt) }} 加入</text>
            </view>
            <text class="member-row__role">{{ getRoleLabel(member.role) }}</text>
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
import { useHouseholdSpaceStore } from '../../stores/household-space'
import { getDisplayImageUrl } from '../../utils/image-url'
import { ensureMainPageAccess } from '../../utils/auth-routing'

const householdSpaceStore = useHouseholdSpaceStore()
const isLoading = ref(false)

const space = computed(() => householdSpaceStore.space)
const isOwner = computed(() => space.value?.household.role === 'owner')
const roleLabel = computed(() => getRoleLabel(space.value?.household.role ?? 'member'))

function getRoleLabel (role: string) {
  return role === 'owner' ? '家主' : '成员'
}

function getMemberAvatarUrl (avatarUrl: string | null | undefined) {
  return getDisplayImageUrl(avatarUrl)
}

function formatJoinedAt (dateStr: string) {
  try {
    const date = new Date(dateStr)
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  } catch {
    return dateStr
  }
}

async function loadData () {
  isLoading.value = true
  try {
    await ensureMainPageAccess()
    await householdSpaceStore.loadSpace()
  } catch {
    // handled by state display
  } finally {
    isLoading.value = false
  }
}

function copyInviteCode () {
  const code = space.value?.household.inviteCode
  if (!code) return
  Taro.setClipboardData({ data: code }).then(() => {
    Taro.showToast({ title: '邀请码已复制', icon: 'success' })
  })
}

async function refreshInviteCode () {
  if (!isOwner.value || householdSpaceStore.isRefreshingInviteCode) return
  try {
    await householdSpaceStore.refreshInviteCode()
    Taro.showToast({ title: '邀请码已刷新', icon: 'success' })
  } catch {
    Taro.showToast({ title: '刷新失败', icon: 'none' })
  }
}

if (!space.value) {
  void loadData()
}
</script>

<style lang="scss">
.hm-page {
  min-height: 100vh;
  padding: 0 32rpx 40rpx;
  background: var(--bg);
}

.hm-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
  padding: 120rpx 0;
  color: var(--text-secondary);
  font-size: 28rpx;
}

.hm-state__icon {
  color: var(--text-tertiary);
}

.hm-state__action {
  margin-top: 16rpx;
  padding: 16rpx 48rpx;
  border: none;
  border-radius: 32rpx;
  background: var(--primary);
  color: #fff;
  font-size: 26rpx;
}

.hm-content {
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
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-header__badge {
  padding: 6rpx 18rpx;
  border-radius: 20rpx;
  background: var(--primary-bg);
  color: var(--primary);
  font-size: 22rpx;
  font-weight: 500;
}

.card-header__count {
  color: var(--text-secondary);
  font-size: 24rpx;
}

.invite-section {
  padding: 32rpx;
}

.invite-section__head {
  display: flex;
  align-items: center;
  gap: 10rpx;
  margin-bottom: 16rpx;
}

.invite-section__label {
  display: block;
  color: var(--text-secondary);
  font-size: 26rpx;
}

.invite-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.invite-row__code {
  font-size: 36rpx;
  font-weight: 700;
  letter-spacing: 4rpx;
  color: var(--primary);
  font-family: monospace;
}

.invite-row__actions {
  display: flex;
  gap: 12rpx;
}

.invite-row__btn {
  padding: 12rpx 28rpx;
  border: none;
  border-radius: 24rpx;
  background: var(--gray-bg);
  color: var(--text);
  font-size: 24rpx;
}

.invite-row__btn--primary {
  background: var(--primary);
  color: #fff;
}

.member-row {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 24rpx 32rpx;
}

.member-row__avatar {
  width: 72rpx;
  height: 72rpx;
  border-radius: 50%;
  flex-shrink: 0;
  overflow: hidden;
  background: var(--gray-bg);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-tertiary);
}

.member-row__body {
  flex: 1;
  min-width: 0;
}

.member-row__name {
  display: block;
  font-size: 28rpx;
  color: var(--text);
  font-weight: 500;
}

.member-row__meta {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: var(--text-secondary);
}

.member-row__role {
  font-size: 24rpx;
  color: var(--primary);
  flex-shrink: 0;
}
</style>
