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
        <view class="hm-heading journal-card">
          <view class="washi-strip" />
          <view class="hm-heading__icon">
            <line-icon name="home-family" size="64rpx" />
          </view>
          <view class="hm-heading__copy">
            <text class="hm-heading__title">小家成员册</text>
            <text class="hm-heading__desc">把家庭邀请码、角色和成员资料收在这一页</text>
          </view>
        </view>

        <view class="hm-house-card journal-card">
          <view class="washi-strip" />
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

        <view v-if="storage" class="hm-storage-card journal-card">
          <view class="washi-strip" />
          <view class="card-header">
            <view class="card-header__stamp">
              <line-icon name="photo-frame" size="48rpx" />
            </view>
            <view class="card-header__copy">
              <text class="card-header__caption">共享存储配额</text>
              <text class="card-header__title">家庭图片空间</text>
            </view>
            <text
              :class="[
                'card-header__badge',
                storage.isOverLimit ? 'card-header__badge--danger' : ''
              ]"
            >
              {{ storage.tierLabel }}
            </text>
          </view>

          <view class="storage-body">
            <view class="storage-metrics">
              <view class="storage-metrics__main">
                <text class="storage-metrics__used">{{ formatStorageBytes(storage.usedBytes) }}</text>
                <text class="storage-metrics__sep">/</text>
                <text class="storage-metrics__limit">{{ formatStorageBytes(storage.limitBytes) }}</text>
              </view>
              <text
                :class="[
                  'storage-metrics__percent',
                  storage.isOverLimit || storage.isNearLimit ? 'storage-metrics__percent--warn' : ''
                ]"
              >
                {{ storagePercentDisplay }}
              </text>
            </view>

            <view class="storage-bar">
              <view
                :class="[
                  'storage-bar__fill',
                  storage.isOverLimit ? 'storage-bar__fill--danger' : ''
                ]"
                :style="{ width: storageBarWidth }"
              />
            </view>

            <view class="storage-meta-row">
              <text class="storage-meta-text">共 {{ storage.imageCount }} 张业务图片</text>
              <text v-if="storage.bonusBytes > 0" class="storage-meta-tag">
                含赠送 +{{ formatStorageBytes(storage.bonusBytes) }}
              </text>
            </view>

            <text v-if="storageStatusHint" class="storage-status-hint">
              {{ storageStatusHint }}
            </text>
            <text class="storage-recycle-hint">
              删除菜品、菜谱或手账后的闲置图片会在 24 小时后自动清理并释放空间。
            </text>

            <view class="storage-actions">
              <button class="invite-row__btn" @tap="openPlansSheet">
                查看扩容档位
              </button>
            </view>
          </view>
        </view>

        <view class="hm-members-card journal-card">
          <view class="washi-strip" />
          <view class="card-header">
            <view class="card-header__stamp card-header__stamp--members">
              <line-icon name="user-family" size="48rpx" />
            </view>
            <view class="card-header__copy">
              <text class="card-header__caption">家庭成员</text>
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

    <template #floating>
      <app-bottom-sheet
        :open="isPlansSheetOpen"
        title="家庭图片空间扩容"
        description="全家成员共享 · 所有主题永久免费 · 到期不删旧图"
        icon="photo-frame"
        variant="sheet"
        @close="closePlansSheet"
      >
        <view class="plans-sheet">
          <view v-if="storage" class="plans-sheet__current">
            <text class="plans-sheet__current-label">当前状态</text>
            <text class="plans-sheet__current-value">
              {{ storage.tierLabel }} · 已用 {{ formatStorageBytes(storage.usedBytes) }} / {{ formatStorageBytes(storage.limitBytes) }}
            </text>
          </view>

          <view class="plans-list">
            <view
              v-for="plan in storagePlans"
              :key="plan.tier"
              :class="[
                'plan-card',
                storage?.tier === plan.tier ? 'plan-card--active' : ''
              ]"
            >
              <view class="plan-card__head">
                <text class="plan-card__title">{{ plan.label }}</text>
                <text v-if="storage?.tier === plan.tier" class="plan-card__tag">当前生效</text>
              </view>
              <view class="plan-card__prices">
                <text class="plan-card__price">月卡 {{ formatStoragePriceYuan(plan.monthlyPriceCents) }}/月</text>
                <text class="plan-card__dot">·</text>
                <text class="plan-card__price plan-card__price--strong">年卡 {{ formatStoragePriceYuan(plan.yearlyPriceCents) }}/年</text>
              </view>
            </view>
          </view>

          <view class="plans-sheet__notice">
            <text class="plans-sheet__notice-title">规则说明</text>
            <text class="plans-sheet__notice-text">
              1. 免费家庭默认享有 200 MB 图片空间，足够日常保存上千张压缩图。
            </text>
            <text class="plans-sheet__notice-text">
              2. 扩容会员到期后绝不删除历史图片，仅暂停新增上传；低档升高档会按剩余价值折算天数叠加。
            </text>
            <text class="plans-sheet__notice-text">
              3. 在线自助开通正在接入微信虚拟支付，上线后可在此页直接购买。
            </text>
          </view>
        </view>
      </app-bottom-sheet>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import Taro, { useDidShow } from '@tarojs/taro'
import AppBottomSheet from '../../components/app-bottom-sheet/index.vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { HOUSEHOLD_ROUTE } from '../../constants/navigation'
import { useHouseholdSpaceStore } from '../../stores/household-space'
import { useThemeStore } from '../../stores/theme'
import { useVariantImage } from '../../hooks/use-variant-image'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import {
  formatStorageBytes,
  formatStoragePriceYuan
} from '../../utils/storage-quota'

const householdSpaceStore = useHouseholdSpaceStore()
const themeStore = useThemeStore()
const { getSrc: getVariantAvatarSrc, markFailed: markMemberAvatarFailed } = useVariantImage('thumbnail')
const isLoading = ref(false)
const isPlansSheetOpen = ref(false)

const space = computed(() => householdSpaceStore.space)
const storage = computed(() => space.value?.storage ?? null)
const storagePlans = computed(() => storage.value?.plans ?? [])
const storagePercentDisplay = computed(() => {
  if (!storage.value) return '0%'
  return `${Math.min(999, Math.round(storage.value.usagePercent))}%`
})
const storageBarWidth = computed(() => {
  if (!storage.value) return '0%'
  const clamped = Math.max(0, Math.min(100, storage.value.usagePercent))
  return `${clamped}%`
})
const storageStatusHint = computed(() => {
  const current = storage.value
  if (!current) return ''
  if (current.isExpired && current.expiresAt) {
    return `扩容套餐已于 ${formatJoinedAt(current.expiresAt)} 到期，当前按 200 MB 免费额度计算，历史图片已保留。`
  }
  if (current.tier !== 'free' && current.expiresAt) {
    return `当前扩容有效期至 ${formatJoinedAt(current.expiresAt)}，到期不删旧图。`
  }
  if (current.isOverLimit) {
    return '当前图片空间已满，请先清理闲置图片或等待扩容后继续上传。'
  }
  if (current.isNearLimit) {
    return '图片空间已使用超过 80%，建议及时整理闲置图片。'
  }
  return ''
})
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

async function loadData (options: { force?: boolean; silent?: boolean } = {}) {
  if (!options.silent) {
    isLoading.value = true
  }
  try {
    await ensureMainPageAccess()
    await householdSpaceStore.loadSpace({ force: options.force })
  } catch {
    // handled by state display
  } finally {
    isLoading.value = false
  }
}

function openPlansSheet () {
  isPlansSheetOpen.value = true
}

function closePlansSheet () {
  isPlansSheetOpen.value = false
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

useDidShow(() => {
  void loadData({ force: true, silent: Boolean(space.value) })
})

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
  padding: 56rpx 32rpx 44rpx;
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
  border-radius: 999rpx;
  background: var(--primary);
  color: #fff;
  font-size: 26rpx;
  font-weight: 600;
  box-shadow: var(--cta-shadow);
}

.hm-state__action::after {
  border: 0;
}

.hm-content {
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}

.hm-heading {
  position: relative;
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 18rpx;
  padding: 24rpx 22rpx;
  overflow: hidden;
  border: 1rpx solid var(--border);
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper-warm) 100%);
  box-shadow: var(--card-shadow);
}

.hm-heading__icon {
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
}

.hm-heading__copy,
.card-header__copy {
  position: relative;
  z-index: 2;
  min-width: 0;
  flex: 1;
}

.card-header__caption {
  display: block;
  color: var(--text-tertiary);
  font-size: 20rpx;
  font-weight: 600;
}

.hm-heading__title {
  display: block;
  color: var(--text);
  font-size: 32rpx;
  font-weight: 700;
}

.hm-heading__desc {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.hm-house-card,
.hm-storage-card,
.hm-members-card {
  position: relative;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
  box-shadow: var(--card-shadow-sm);
}

.card-header__badge--danger {
  border-color: var(--danger);
  background: var(--danger-bg);
  color: var(--danger);
}

.storage-body {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  margin: 22rpx 26rpx 26rpx;
  padding: 22rpx;
  border: 1rpx dashed var(--border);
  border-radius: 20rpx;
  background: var(--paper-warm);
}

.storage-metrics {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16rpx;
}

.storage-metrics__main {
  display: flex;
  align-items: baseline;
  gap: 8rpx;
  min-width: 0;
  font-family: var(--font-num);
}

.storage-metrics__used {
  color: var(--text);
  font-size: 34rpx;
  font-weight: 700;
}

.storage-metrics__sep,
.storage-metrics__limit {
  color: var(--text-secondary);
  font-size: 24rpx;
}

.storage-metrics__percent {
  color: var(--primary);
  font-size: 26rpx;
  font-weight: 700;
  font-family: var(--font-num);
  flex-shrink: 0;
}

.storage-metrics__percent--warn {
  color: var(--danger);
}

.storage-bar {
  width: 100%;
  height: 14rpx;
  overflow: hidden;
  border-radius: 999rpx;
  background: var(--border-soft);
}

.storage-bar__fill {
  height: 100%;
  border-radius: 999rpx;
  background: var(--primary);
  transition: width 0.25s ease;
}

.storage-bar__fill--danger {
  background: var(--danger);
}

.storage-meta-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10rpx;
}

.storage-meta-text {
  color: var(--text-secondary);
  font-size: 22rpx;
}

.storage-meta-tag {
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  background: var(--primary-bg);
  color: var(--primary);
  font-size: 20rpx;
  font-weight: 600;
}

.storage-status-hint {
  color: var(--danger);
  font-size: 22rpx;
  line-height: 1.45;
}

.storage-recycle-hint {
  color: var(--text-tertiary);
  font-size: 21rpx;
  line-height: 1.45;
}

.storage-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 4rpx;
}

.plans-sheet {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  padding-bottom: 12rpx;
}

.plans-sheet__current {
  padding: 18rpx 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 18rpx;
  background: var(--paper-warm);
}

.plans-sheet__current-label {
  display: block;
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.plans-sheet__current-value {
  display: block;
  margin-top: 6rpx;
  color: var(--text);
  font-size: 26rpx;
  font-weight: 600;
  font-family: var(--font-num);
}

.plans-list {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.plan-card {
  padding: 20rpx 22rpx;
  border: 2rpx solid var(--border-soft);
  border-radius: 18rpx;
  background: var(--card);
}

.plan-card--active {
  border-color: var(--primary);
  background: var(--primary-bg);
}

.plan-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.plan-card__title {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.plan-card__tag {
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  background: var(--primary);
  color: #fff;
  font-size: 20rpx;
  font-weight: 600;
}

.plan-card__prices {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 10rpx;
  font-family: var(--font-num);
}

.plan-card__price {
  color: var(--text-secondary);
  font-size: 24rpx;
}

.plan-card__price--strong {
  color: var(--primary);
  font-weight: 700;
}

.plan-card__dot {
  color: var(--text-tertiary);
  font-size: 22rpx;
}

.plans-sheet__notice {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  padding: 18rpx 20rpx;
  border: 1rpx dashed var(--border);
  border-radius: 18rpx;
  background: var(--paper-warm);
}

.plans-sheet__notice-title {
  color: var(--text);
  font-size: 24rpx;
  font-weight: 700;
}

.plans-sheet__notice-text {
  color: var(--text-secondary);
  font-size: 21rpx;
  line-height: 1.5;
}

.card-header {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 30rpx 28rpx 0;
  color: var(--text);
}

.card-header__stamp {
  display: flex;
  width: 64rpx;
  height: 64rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 2rpx solid var(--border-soft);
  border-radius: 18rpx;
  background: var(--primary-bg);
}

.card-header__title {
  font-size: 30rpx;
  font-weight: 700;
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-header__badge {
  padding: 6rpx 18rpx;
  border: 2rpx solid var(--border-soft);
  border-radius: 999rpx;
  background: var(--primary-bg);
  color: var(--primary);
  font-size: 22rpx;
  font-weight: 600;
}

.card-header__count {
  color: var(--text-secondary);
  font-size: 24rpx;
  font-family: var(--font-num);
}

.invite-section {
  position: relative;
  z-index: 1;
  margin: 22rpx 26rpx 26rpx;
  padding: 22rpx;
  border: 1rpx dashed var(--border);
  border-radius: 20rpx;
  background: var(--paper-warm);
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
  color: var(--text);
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
  opacity: 0.85;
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
  font-family: var(--font-num);
}

.invite-row__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.invite-row__btn {
  padding: 12rpx 28rpx;
  border: 2rpx solid var(--border-soft);
  border-radius: 999rpx;
  background: var(--card);
  color: var(--text);
  font-size: 24rpx;
  font-weight: 600;
}

.invite-row__btn::after {
  border: 0;
}

.invite-row__btn--primary {
  border-color: var(--primary);
  background: var(--primary);
  color: #fff;
  box-shadow: var(--cta-shadow);
}

.member-list {
  position: relative;
  z-index: 1;
  padding: 16rpx 26rpx 24rpx;
}

.member-row {
  display: flex;
  align-items: center;
  gap: 20rpx;
  min-width: 0;
  padding: 20rpx 6rpx;
  border-bottom: 2rpx dashed var(--border-soft);
}

.member-row:last-child {
  border-bottom: 0;
}

.member-row__photo-frame {
  width: 78rpx;
  height: 78rpx;
  flex-shrink: 0;
  padding: 4rpx;
  border: 2rpx solid var(--border-soft);
  border-radius: 50%;
  background: var(--paper);
  box-shadow: var(--card-shadow-sm);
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
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.member-row__meta {
  display: block;
  margin-top: 4rpx;
  font-size: 22rpx;
  color: var(--text-secondary);
  font-family: var(--font-num);
}

.member-row__role {
  padding: 6rpx 16rpx;
  border-radius: 999rpx;
  background: var(--primary-bg);
  font-size: 22rpx;
  font-weight: 600;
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
  font-size: 20rpx;
  line-height: 1.45;
}

.hm-exit-section__button {
  flex-shrink: 0;
  margin: 0;
  padding: 14rpx 24rpx;
  border: 2rpx solid var(--danger);
  border-radius: 999rpx;
  background: transparent;
  color: var(--danger);
  font-size: 22rpx;
  font-weight: 600;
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
