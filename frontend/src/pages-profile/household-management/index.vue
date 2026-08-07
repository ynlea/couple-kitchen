<template>
  <page-shell show-back back-title="家庭管理">
    <view class="hm-page">
      <view v-if="isLoading" class="hm-state">
        <view class="hm-state__paper journal-card">
          <view class="washi-strip" />
          <line-icon class="hm-state__icon" name="home-family" size="92rpx" />
          <text class="hm-state__title">正在翻开成员册</text>
          <text class="hm-state__desc">稍等一下，小家的资料马上就好</text>
        </view>
      </view>

      <view v-else-if="!space" class="hm-state">
        <view class="hm-state__paper journal-card">
          <view class="washi-strip" />
          <line-icon class="hm-state__icon" name="info" size="84rpx" />
          <text class="hm-state__title">成员册暂时没有打开</text>
          <text class="hm-state__desc">家庭空间数据不可用，请稍后重试</text>
          <button class="hm-state__action" @tap="loadData">重新翻开</button>
        </view>
      </view>

      <view v-else class="hm-content">
        <view class="hm-heading">
          <view class="hm-heading__icon">
            <line-icon name="home-family" size="92rpx" />
          </view>
          <view class="hm-heading__copy">
            <text class="hm-heading__eyebrow">OUR LITTLE HOME</text>
            <text class="hm-heading__title">小家成员册</text>
            <text class="hm-heading__desc">把邀请码和家人资料收在这一页</text>
          </view>
          <line-icon class="hm-heading__petal" name="deco-petal" size="42rpx" />
        </view>

        <view class="hm-house-card journal-card">
          <view class="washi-strip" />
          <line-icon class="hm-house-card__corner" name="deco-corner" size="116rpx" />
          <view class="card-header">
            <view class="card-header__stamp">
              <line-icon name="home-family" size="48rpx" />
            </view>
            <view class="card-header__copy">
              <text class="card-header__caption">家庭空间</text>
              <text class="card-header__title">{{ space.household.name || '我们的家' }}</text>
            </view>
            <text class="card-header__badge">{{ roleLabel }}</text>
          </view>

          <view class="invite-section">
            <view class="invite-section__head">
              <view>
                <text class="invite-section__label">家庭邀请码</text>
                <text class="invite-section__hint">分享给想邀请回家的人</text>
              </view>
              <line-icon class="invite-section__gift" name="gift" size="66rpx" />
            </view>
            <view class="invite-row">
              <text class="invite-row__code">{{ space.household.inviteCode }}</text>
              <view class="invite-row__actions">
                <button class="invite-row__btn" @tap="copyInviteCode">复制邀请码</button>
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

        <view class="hm-members-card journal-card">
          <view class="washi-strip" />
          <line-icon class="hm-members-card__deco" name="gift" size="76rpx" />
          <view class="card-header">
            <view class="card-header__stamp card-header__stamp--members">
              <line-icon name="user-family" size="48rpx" />
            </view>
            <view class="card-header__copy">
              <text class="card-header__caption">MEMBERS</text>
              <text class="card-header__title">住在这里的人</text>
            </view>
            <text class="card-header__count">{{ space.members.length }} 人</text>
          </view>

          <view class="member-list">
            <view v-for="member in space.members" :key="member.id" class="member-row">
              <view class="member-row__photo-frame">
                <image
                  v-if="getMemberAvatarUrl(member.avatarUrl, member.id)"
                  class="member-row__avatar"
                  :src="getMemberAvatarUrl(member.avatarUrl, member.id)"
                  mode="aspectFill"
                  @error="markMemberAvatarFailed(member.avatarUrl, member.id)"
                />
                <view v-else class="member-row__avatar member-row__avatar--empty">
                  <line-icon name="profile" size="50rpx" />
                </view>
              </view>
              <view class="member-row__body">
                <text class="member-row__name">{{ member.nickname || '微信用户' }}</text>
                <text class="member-row__meta">{{ formatJoinedAt(member.joinedAt) }} 加入小家</text>
              </view>
              <text class="member-row__role">{{ getRoleLabel(member.role) }}</text>
            </view>
          </view>
        </view>

        <view class="hm-exit-section">
          <view>
            <text class="hm-exit-section__title">{{ isOwner && isSingleMember ? '解散当前小家' : '退出当前小家' }}</text>
            <text class="hm-exit-section__desc">{{ exitDescription }}</text>
          </view>
          <button
            v-if="isOwner && isSingleMember"
            class="hm-exit-section__button hm-exit-section__button--danger"
            :disabled="householdSpaceStore.isDissolvingHousehold"
            @tap="confirmDissolveHousehold"
          >
            {{ householdSpaceStore.isDissolvingHousehold ? '解散中...' : '解散小家' }}
          </button>
          <button
            v-else-if="isOwner"
            class="hm-exit-section__button"
            :disabled="householdSpaceStore.isTransferringOwnership"
            @tap="chooseTransferTarget"
          >
            {{ householdSpaceStore.isTransferringOwnership ? '转让中...' : '转让户主' }}
          </button>
          <button
            v-else
            class="hm-exit-section__button"
            :disabled="householdSpaceStore.isLeavingHousehold"
            @tap="confirmLeaveHousehold"
          >
            {{ householdSpaceStore.isLeavingHousehold ? '退出中...' : '退出小家' }}
          </button>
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
import { HOUSEHOLD_ROUTE } from '../../constants/navigation'
import { useHouseholdSpaceStore } from '../../stores/household-space'
import { useThemeStore } from '../../stores/theme'
import { useVariantImage } from '../../hooks/use-variant-image'
import { ensureMainPageAccess } from '../../utils/auth-routing'

const householdSpaceStore = useHouseholdSpaceStore()
const themeStore = useThemeStore()
const { getSrc: getVariantAvatarSrc, markFailed: markMemberAvatarFailed } = useVariantImage('thumbnail')
const isLoading = ref(false)

const space = computed(() => householdSpaceStore.space)
const isOwner = computed(() => space.value?.household.role === 'owner')
const isSingleMember = computed(() => (space.value?.members.length ?? 0) === 1)
const exitDescription = computed(() => {
  if (!isOwner.value) return '退出后将无法继续查看这里的共同记录'
  if (isSingleMember.value) return '解散后会清理这个家庭的订单、菜单、日记和健康周期，且无法恢复'
  return '家庭还有其他成员，请先选择一位成员转让户主'
})
const roleLabel = computed(() => getRoleLabel(space.value?.household.role ?? 'member'))

function getRoleLabel (role: string) {
  return role === 'owner' ? '家主' : '成员'
}

function getMemberAvatarUrl (avatarUrl: string | null | undefined, memberId: string) {
  return getVariantAvatarSrc(avatarUrl, memberId)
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

async function confirmLeaveHousehold () {
  if (isOwner.value || householdSpaceStore.isLeavingHousehold) return
  const result = await Taro.showModal({
    title: '退出当前小家？',
    content: '退出后将看不到这里的订单、纪念日和共同记录，之后仍可通过邀请码重新加入。',
    confirmText: '确认退出',
    confirmColor: themeStore.chrome.confirm
  })
  if (!result.confirm) return
  try {
    await householdSpaceStore.leaveHousehold()
    Taro.showToast({ title: '已退出小家', icon: 'success' })
    setTimeout(() => { Taro.reLaunch({ url: HOUSEHOLD_ROUTE }) }, 500)
  } catch (error) {
    Taro.showToast({ title: error instanceof Error ? error.message : '退出失败，请重试', icon: 'none' })
  }
}

async function confirmDissolveHousehold () {
  if (!isOwner.value || !isSingleMember.value || householdSpaceStore.isDissolvingHousehold) return
  const result = await Taro.showModal({
    title: '确定解散小家？',
    content: '解散后会清理这个家庭的订单、菜单、日记和健康周期等共享数据，无法恢复。确定继续吗？',
    confirmText: '解散小家',
    cancelText: '再想想',
    confirmColor: themeStore.chrome.danger
  })
  if (!result.confirm) return
  try {
    await householdSpaceStore.dissolveHousehold()
    Taro.showToast({ title: '小家已解散', icon: 'success' })
    setTimeout(() => { Taro.reLaunch({ url: HOUSEHOLD_ROUTE }) }, 500)
  } catch (error) {
    Taro.showToast({ title: error instanceof Error ? error.message : '解散失败，请重试', icon: 'none' })
  }
}

async function chooseTransferTarget () {
  if (!isOwner.value || isSingleMember.value || householdSpaceStore.isTransferringOwnership) return
  const members = (space.value?.members ?? []).filter(member => member.userId !== space.value?.user.id)
  if (members.length === 0) {
    Taro.showToast({ title: '暂时没有可转让的成员', icon: 'none' })
    return
  }
  let selection: { tapIndex: number }
  try {
    selection = await Taro.showActionSheet({
      itemList: members.map(member => member.nickname || '微信用户')
    })
  } catch {
    return
  }
  const target = members[selection.tapIndex]
  if (!target) return
  const result = await Taro.showModal({
    title: '转让户主？',
    content: `确认将户主转给“${target.nickname || '微信用户'}”吗？转让后你会变成普通成员，之后仍可单独退出小家。`,
    confirmText: '确认转让',
    cancelText: '取消',
    confirmColor: themeStore.chrome.confirm
  })
  if (!result.confirm) return
  try {
    await householdSpaceStore.transferOwnership(target.userId)
    Taro.showToast({ title: '户主已转让', icon: 'success' })
  } catch (error) {
    Taro.showToast({ title: error instanceof Error ? error.message : '转让失败，请刷新后重试', icon: 'none' })
    await loadData()
  }
}

if (!space.value) {
  void loadData()
}
</script>

<style lang="scss">
.hm-page {
  min-height: 100%;
  padding: 12rpx 30rpx calc(52rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.hm-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 72rpx 0;
}

.hm-state__paper {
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

.hm-state__title {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 700;
}

.hm-state__desc {
  color: var(--text-secondary);
  font-size: 24rpx;
  text-align: center;
}

.hm-state__icon {
  color: var(--text-tertiary);
}

.hm-state__action {
  margin-top: 12rpx;
  padding: 16rpx 48rpx;
  border: none;
  border-radius: 12rpx 28rpx 28rpx 12rpx;
  background: var(--primary);
  color: #fff;
  font-size: 26rpx;
}

.hm-content {
  display: flex;
  flex-direction: column;
  gap: 28rpx;
}

.hm-heading {
  position: relative;
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 20rpx;
  padding: 4rpx 12rpx 12rpx;
}

.hm-heading__icon {
  display: flex;
  width: 104rpx;
  height: 104rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  transform: rotate(-3deg);
}

.hm-heading__copy,
.card-header__copy {
  min-width: 0;
  flex: 1;
}

.hm-heading__eyebrow,
.card-header__caption {
  display: block;
  color: var(--primary);
  font-size: 19rpx;
  font-weight: 700;
}

.hm-heading__title {
  display: block;
  margin-top: 2rpx;
  color: var(--text);
  font-size: 38rpx;
  font-weight: 800;
}

.hm-heading__desc {
  display: block;
  margin-top: 5rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.hm-heading__petal {
  position: absolute;
  right: 4rpx;
  top: -2rpx;
  transform: rotate(18deg);
  pointer-events: none;
}

.hm-house-card,
.hm-members-card {
  position: relative;
  overflow: hidden;
}

.hm-house-card {
  transform: rotate(-0.35deg);
}

.hm-members-card {
  transform: rotate(0.25deg);
}

.hm-house-card__corner,
.hm-members-card__deco {
  position: absolute;
  z-index: 0;
  pointer-events: none;
}

.hm-house-card__corner {
  right: -18rpx;
  bottom: -18rpx;
  opacity: 0.38;
}

.hm-members-card__deco {
  right: 18rpx;
  top: 10rpx;
  opacity: 0.22;
  transform: rotate(10deg);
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
  border: 2rpx dashed var(--border-strong);
  border-radius: 18rpx 12rpx 20rpx 14rpx;
  background: var(--primary-bg);
  transform: rotate(-3deg);
}

.card-header__stamp--members {
  transform: rotate(3deg);
}

.card-header__title {
  font-size: 30rpx;
  font-weight: 600;
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-header__badge {
  padding: 6rpx 18rpx;
  border: 2rpx dashed var(--border-strong);
  border-radius: 8rpx 18rpx 18rpx 8rpx;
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
  position: relative;
  z-index: 1;
  margin: 24rpx 28rpx 30rpx;
  padding: 26rpx 24rpx;
  border: 2rpx dashed rgba(194, 142, 114, 0.4);
  border-radius: 8rpx 24rpx 18rpx 12rpx;
  background: var(--paper-warm);
  box-shadow: 3rpx 4rpx 0 var(--brand-shadow);
}

.invite-section__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 18rpx;
}

.invite-section__label {
  display: block;
  color: var(--text-secondary);
  font-size: 26rpx;
  font-weight: 700;
}

.invite-section__hint {
  display: block;
  margin-top: 4rpx;
  color: var(--text-tertiary);
  font-size: 21rpx;
}

.invite-section__gift {
  opacity: 0.8;
  transform: rotate(6deg);
  pointer-events: none;
}

.invite-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16rpx;
}

.invite-row__code {
  font-size: 38rpx;
  font-weight: 700;
  letter-spacing: 4rpx;
  color: var(--primary);
  font-family: monospace;
}

.invite-row__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.invite-row__btn {
  padding: 12rpx 28rpx;
  border: none;
  border: 2rpx solid var(--border);
  border-radius: 8rpx 20rpx 20rpx 8rpx;
  background: var(--gray-bg);
  color: var(--text);
  font-size: 24rpx;
}

.invite-row__btn--primary {
  border-color: var(--primary);
  background: var(--primary);
  color: #fff;
}

.member-list {
  position: relative;
  z-index: 1;
  padding: 18rpx 26rpx 28rpx;
}

.member-row {
  display: flex;
  align-items: center;
  gap: 20rpx;
  min-width: 0;
  padding: 22rpx 6rpx;
  border-bottom: 2rpx dashed rgba(194, 142, 114, 0.34);
}

.member-row:last-child {
  border-bottom: 0;
}

.member-row:nth-child(even) {
  transform: translateX(4rpx);
}

.member-row__photo-frame {
  width: 78rpx;
  height: 78rpx;
  flex-shrink: 0;
  padding: 4rpx;
  border: 2rpx solid var(--border-strong);
  border-radius: 50%;
  background: var(--paper);
  box-shadow: 2rpx 3rpx 0 var(--brand-shadow);
}

.member-row__avatar {
  width: 100%;
  height: 100%;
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
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.member-row__meta {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: var(--text-secondary);
}

.member-row__role {
  padding: 6rpx 14rpx;
  border-radius: 8rpx 16rpx 16rpx 8rpx;
  background: var(--primary-bg);
  font-size: 24rpx;
  color: var(--primary);
  flex-shrink: 0;
}

.hm-exit-section {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
  padding: 8rpx 12rpx 16rpx;
}

.hm-exit-section > view {
  min-width: 0;
  flex: 1;
}

.hm-exit-section__title,
.hm-exit-section__desc {
  display: block;
}

.hm-exit-section__title {
  color: var(--danger);
  font-size: 24rpx;
  font-weight: 700;
}

.hm-exit-section__desc {
  margin-top: 4rpx;
  color: var(--text-tertiary);
  font-size: 19rpx;
  line-height: 1.4;
}

.hm-exit-section__button {
  flex-shrink: 0;
  margin: 0;
  padding: 13rpx 22rpx;
  border: 2rpx solid rgba(193, 72, 93, .48);
  border-radius: 10rpx 22rpx 18rpx 12rpx;
  background: transparent;
  color: var(--danger);
  font-size: 21rpx;
  font-weight: 700;
  line-height: 1.2;
}

.hm-exit-section__button::after {
  border: 0;
}

.hm-exit-section__button[disabled] {
  border-color: var(--border);
  color: var(--text-tertiary);
  opacity: .62;
}

@media (max-width: 360px) {
  .hm-page {
    padding-right: 24rpx;
    padding-left: 24rpx;
  }

  .invite-row__code {
    width: 100%;
  }
}
</style>
