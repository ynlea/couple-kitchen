<template>
  <page-shell current-tab="profile">
    <view v-if="isGuestMode" class="profile-page">
      <view class="guest-card journal-card">
        <line-icon class="guest-card__petal" name="deco-petal" size="46rpx" />
        <view class="guest-card__icon">
          <line-icon name="home-family" size="88rpx" />
        </view>
        <text class="guest-card__title">欢迎来逛逛</text>
        <text class="guest-card__desc">登录后创建你们的小家，一起点菜、记录每一餐和值得纪念的日子</text>
        <button class="guest-card__action" @tap="handleGuestLogin">微信登录，开始使用</button>
      </view>

      <text class="guest-features__title">登录后可以使用</text>
      <view class="nav-groups">
        <view class="nav-group journal-card">
          <button
            v-for="feature in GUEST_FEATURES"
            :key="feature.title"
            class="nav-row"
            hover-class="nav-row--pressed"
            @tap="handleGuestFeature(feature.title)"
          >
            <view class="nav-row__icon">
              <line-icon :name="feature.icon" size="50rpx" />
            </view>
            <view class="nav-row__body">
              <text class="nav-row__title">{{ feature.title }}</text>
              <text class="nav-row__desc">{{ feature.description }}</text>
            </view>
            <line-icon class="nav-row__arrow" name="arrow-right" size="28rpx" />
          </button>
        </view>
      </view>

      <text class="profile-version">版本 v{{ appVersion }}</text>
    </view>

    <view v-else-if="isInitialLoading" class="profile-page">
      <view class="profile-skeleton__cover journal-card">
        <view class="profile-skeleton__avatars">
          <view class="skeleton-block profile-skeleton__circle" />
          <view class="skeleton-block profile-skeleton__circle" />
        </view>
        <view class="skeleton-block profile-skeleton__title" />
        <view class="skeleton-block profile-skeleton__sub" />
        <view class="profile-skeleton__stats">
          <view v-for="idx in 3" :key="idx" class="skeleton-block profile-skeleton__stat" />
        </view>
      </view>
      <view class="nav-groups">
        <view class="nav-group journal-card profile-skeleton__group">
          <view v-for="idx in 3" :key="idx" class="profile-skeleton__row">
            <view class="skeleton-block profile-skeleton__icon" />
            <view class="skeleton-block profile-skeleton__text" />
          </view>
        </view>
      </view>
    </view>

    <view v-else-if="isInitialError" class="profile-state">
      <line-icon class="profile-state__icon" name="info" size="100rpx" />
      <text class="profile-state__title">家庭空间加载失败</text>
      <text class="profile-state__desc">{{ householdSpaceStore.spaceError }}</text>
      <button class="profile-state__action" @tap="refreshSpace">重新加载</button>
    </view>

    <view v-else-if="space" class="profile-page">
      <view class="couple-cover journal-card">
        <button
          class="couple-cover__scan"
          hover-class="none"
          :disabled="isScanningWebLogin"
          @tap.stop="scanWebLogin"
        >
          <line-icon name="web-login-scan" size="34rpx" />
        </button>
        <line-icon class="couple-cover__petal" name="deco-petal" size="44rpx" />

        <view class="couple-cover__avatars">
          <view class="couple-avatar" @tap="openProfileEditor">
            <view class="couple-avatar__ring">
              <image
                v-if="displayUserAvatarImageSrc"
                class="couple-avatar__img"
                :src="displayUserAvatarImageSrc"
                mode="aspectFill"
                @error="markAvatarImageFailed(authStore.user?.avatarUrl, authStore.user?.avatarUrl)"
              />
              <view v-else class="couple-avatar__fallback">
                <line-icon name="profile" size="96rpx" />
              </view>
              <view class="couple-avatar__badge">{{ roleLabel }}</view>
            </view>
            <text class="couple-avatar__name">{{ userName }}</text>
          </view>

          <view class="couple-cover__heart">
            <line-icon name="heart" size="34rpx" />
          </view>

          <view v-if="partnerMember" class="couple-avatar" @tap="goToHousehold">
            <view class="couple-avatar__ring couple-avatar__ring--partner">
              <image
                v-if="displayPartnerAvatarImageSrc"
                class="couple-avatar__img"
                :src="displayPartnerAvatarImageSrc"
                mode="aspectFill"
                @error="markPartnerAvatarFailed(partnerMember.avatarUrl, partnerMember.userId)"
              />
              <view v-else class="couple-avatar__fallback">
                <line-icon name="profile" size="96rpx" />
              </view>
            </view>
            <text class="couple-avatar__name">{{ partnerName }}</text>
          </view>

          <view v-else class="couple-avatar" @tap="goToHousehold">
            <view class="couple-avatar__ring couple-avatar__ring--invite">
              <line-icon name="plus" size="34rpx" />
            </view>
            <text class="couple-avatar__name couple-avatar__name--muted">等 TA 加入</text>
          </view>
        </view>

        <view class="couple-cover__meta" @tap="openProfileEditor">
          <text class="couple-cover__home">{{ householdName }}</text>
          <text class="couple-cover__sub">{{ memberCountText }} · 点头像可编辑资料</text>
        </view>

        <view class="couple-cover__stats" hover-class="couple-cover__stats--pressed" @tap="goToRecords">
          <view class="couple-stat">
            <text class="couple-stat__num">{{ space.stats.totalOrders }}</text>
            <text class="couple-stat__label">一起点餐</text>
          </view>
          <view class="couple-stat">
            <text class="couple-stat__num">{{ space.stats.totalReviews }}</text>
            <text class="couple-stat__label">写下记录</text>
          </view>
          <view class="couple-stat">
            <text class="couple-stat__num">{{ space.stats.photoReviews }}</text>
            <text class="couple-stat__label">留存照片</text>
          </view>
        </view>
      </view>

      <view class="nav-groups">
        <view class="nav-group journal-card">
          <button class="nav-row" hover-class="nav-row--pressed" @tap="goToRecords">
            <view class="nav-row__icon">
              <line-icon name="photo-frame" size="50rpx" />
            </view>
            <view class="nav-row__body">
              <text class="nav-row__title">我们的记录</text>
              <text class="nav-row__desc">一起留下的统计</text>
            </view>
            <line-icon class="nav-row__arrow" name="arrow-right" size="28rpx" />
          </button>
          <button class="nav-row" hover-class="nav-row--pressed" @tap="goToHousehold">
            <view class="nav-row__icon">
              <line-icon name="home" size="50rpx" />
            </view>
            <view class="nav-row__body">
              <text class="nav-row__title">家庭管理</text>
              <text class="nav-row__desc">邀请码与成员</text>
            </view>
            <line-icon class="nav-row__arrow" name="arrow-right" size="28rpx" />
          </button>
          <button class="nav-row" hover-class="nav-row--pressed" @tap="goToPreferences">
            <view class="nav-row__icon">
              <line-icon name="settings" size="50rpx" />
            </view>
            <view class="nav-row__body">
              <text class="nav-row__title">偏好设置</text>
              <text class="nav-row__desc">主题 / 提醒 / 密码</text>
            </view>
            <line-icon class="nav-row__arrow" name="arrow-right" size="28rpx" />
          </button>
        </view>

        <view class="nav-group journal-card">
          <button class="nav-row" hover-class="nav-row--pressed" @tap.stop="openMenuManagement">
            <view class="nav-row__icon">
              <line-icon name="menu" size="50rpx" />
            </view>
            <view class="nav-row__body">
              <text class="nav-row__title">菜单管理</text>
              <text class="nav-row__desc">在网页端设置菜单</text>
            </view>
            <line-icon class="nav-row__arrow" name="arrow-right" size="28rpx" />
          </button>
          <button class="nav-row" hover-class="nav-row--pressed" @tap="goToKitchen">
            <view class="nav-row__icon">
              <line-icon name="kitchen" size="50rpx" />
            </view>
            <view class="nav-row__body">
              <text class="nav-row__title">进入厨房管理端</text>
              <text class="nav-row__desc">Web 管理后台</text>
            </view>
            <line-icon class="nav-row__arrow" name="arrow-right" size="28rpx" />
          </button>
          <button class="nav-row" hover-class="nav-row--pressed" @tap="goToAnnouncements">
            <view class="nav-row__icon">
              <line-icon name="note" size="50rpx" />
            </view>
            <view class="nav-row__body">
              <text class="nav-row__title">更新公告</text>
              <text class="nav-row__desc">查看版本更新内容</text>
            </view>
            <line-icon class="nav-row__arrow" name="arrow-right" size="28rpx" />
          </button>
        </view>
      </view>

      <button class="profile-logout" hover-class="profile-logout--pressed" @tap="handleLogout">
        <line-icon name="logout" size="34rpx" />
        <text>退出登录</text>
      </button>

      <text class="profile-version">版本 v{{ appVersion }}</text>
    </view>

    <view v-else class="profile-state">
      <line-icon class="profile-state__icon" name="info" size="100rpx" />
      <text class="profile-state__title">家庭空间暂不可用</text>
      <text class="profile-state__desc">当前没有拿到家庭空间数据，请重新加载。</text>
      <button class="profile-state__action" @tap="refreshSpace">重新加载</button>
    </view>

    <template #floating>
      <view v-if="isProfileEditorOpen" class="credential-overlay" @tap="closeProfileEditor">
        <view class="credential-sheet credential-sheet--above-tab journal-card" @tap.stop>
          <view class="credential-sheet__handle" />
          <view class="credential-sheet__head">
            <view class="credential-sheet__heading">
              <text class="credential-sheet__title">编辑资料</text>
              <text class="credential-sheet__desc">点下方按钮选择头像，昵称可单独保存。</text>
            </view>
            <button class="credential-sheet__close" :disabled="isSavingProfile" @tap="closeProfileEditor">
              <line-icon name="close" size="30rpx" />
            </button>
          </view>

          <view class="profile-editor__avatar-block">
            <view class="profile-editor__avatar-stage">
              <button
                class="profile-editor__avatar-picker"
                hover-class="none"
                :disabled="isSavingProfile"
                @tap="chooseAvatarImage"
              >
                <image
                  v-if="profileEditorAvatarPreview"
                  class="profile-editor__avatar profile-editor__avatar--image"
                  :src="profileEditorAvatarPreview"
                  mode="aspectFill"
                />
                <view v-else class="profile-editor__avatar">
                  <line-icon name="profile" size="96rpx" />
                </view>
                <text class="profile-editor__avatar-btn">选择头像</text>
              </button>
            </view>
          </view>

          <view class="credential-field">
            <text class="credential-field__label">昵称</text>
            <input
              v-model="profileEditorNickname"
              class="credential-field__input"
              type="nickname"
              maxlength="64"
              :disabled="isSavingProfile"
              placeholder="请输入昵称"
              @blur="onNicknameBlur"
              @input="onNicknameInput"
              @nicknamereview="onNicknameReview"
            />
          </view>

          <text v-if="profileEditorError" class="credential-sheet__error">{{ profileEditorError }}</text>
          <text v-else class="credential-sheet__note">只改其中一项也可以保存。</text>

          <button
            class="credential-sheet__submit"
            :disabled="isSavingProfile || !canSaveProfile"
            @tap="submitProfileEditor"
          >
            {{ isSavingProfile ? '保存中...' : '保存' }}
          </button>
        </view>
      </view>

      <view v-if="isMenuManagementOpen" class="credential-overlay menu-management-overlay" @tap="closeMenuManagement">
        <view class="menu-management-dialog journal-card" @tap.stop>
          <view class="credential-sheet__head">
            <view class="credential-sheet__heading">
              <text class="credential-sheet__title">菜单管理</text>
              <text class="credential-sheet__desc">复制地址后，打开手机浏览器进入管理网页。</text>
            </view>
            <button class="credential-sheet__close" hover-class="none" @tap="closeMenuManagement">
              <line-icon name="close" size="30rpx" />
            </button>
          </view>

          <text class="menu-management__hint">可使用绑定邮箱登录，也可以在网页左上角扫码登录。</text>
          <text class="menu-management__url" user-select="true">{{ MENU_ADMIN_WEB_URL }}</text>

          <button
            class="credential-sheet__submit menu-management__copy"
            hover-class="none"
            @tap="copyMenuManagementUrl"
          >
            复制链接
          </button>
          <button class="menu-management__cancel" hover-class="none" @tap="closeMenuManagement">暂不打开</button>
        </view>
      </view>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
/* global __APP_VERSION__ */
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import type { IconName } from '../../constants/icons'
import {
  HOUSEHOLD_MANAGEMENT_ROUTE,
  KITCHEN_ROUTE,
  LOGIN_ROUTE,
  OUR_RECORDS_ROUTE,
  PREFERENCES_ROUTE,
  PROFILE_ANNOUNCEMENTS_ROUTE,
  PROFILE_WEB_LOGIN_CONFIRM_ROUTE
} from '../../constants/navigation'
import { MENU_ADMIN_WEB_URL } from '../../constants/external-links'
import { uploadAvatar } from '../../services/uploads'
import { useAuthStore } from '../../stores/auth'
import { useHouseholdSpaceStore } from '../../stores/household-space'
import { useVariantImage } from '../../hooks/use-variant-image'
import type { HouseholdRole } from '../../types/auth'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { requireLogin } from '../../utils/require-login'
import { prefetchSubscriptionGrants, topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'
import { pickAndCropImages } from '../../utils/image-picker'
import { getDisplayImageUrl } from '../../utils/image-url'
import { replaceAppRoute, syncCustomTabBar } from '../../utils/navigation'

const PROFILE_PROMPT_STORAGE_KEY = 'profile.complete-prompt.dismissed'
const WEB_LOGIN_PREFIX = 'web-login:'

const authStore = useAuthStore()
const householdSpaceStore = useHouseholdSpaceStore()
// 游客态:展示登录引导卡片 + 功能清单,不请求家庭空间数据
const isGuestMode = computed(() => !authStore.isAuthenticated)

interface GuestFeature {
  icon: IconName
  title: string
  description: string
}

const GUEST_FEATURES: GuestFeature[] = [
  { icon: 'home-family', title: '家庭空间', description: '和另一半共享一个小家' },
  { icon: 'orders', title: '点单与订单', description: '记录你们一起吃的每一餐' },
  { icon: 'period-tracker', title: '周期记录', description: '关心彼此的健康周期' },
  { icon: 'note-journal', title: '手账与纪念日', description: '留住值得纪念的日子' },
  { icon: 'toolbox', title: '百宝箱工具', description: '用药计算器、小药箱等' }
]
const { getSrc: getVariantAvatarSrc, markFailed: markAvatarImageFailed } = useVariantImage('display')
const { getSrc: getPartnerAvatarSrc, markFailed: markPartnerAvatarFailed } = useVariantImage('display')
const isProfileEditorOpen = ref(false)
const isSavingProfile = ref(false)
const isScanningWebLogin = ref(false)
const isMenuManagementOpen = ref(false)
const profileEditorNickname = ref('')
const profileEditorAvatarLocalPath = ref<string | null>(null)
const profileEditorError = ref('')
let hasAskedProfileCompletion = false

const appVersion = __APP_VERSION__
const space = computed(() => householdSpaceStore.space)
const isInitialLoading = computed(() => householdSpaceStore.isSpaceLoading && !space.value)
const isInitialError = computed(() => Boolean(householdSpaceStore.spaceError) && !space.value)
const userName = computed(() => authStore.user?.nickname || '微信用户')
const householdName = computed(() => space.value?.household.name || '我们的小家')
const roleLabel = computed(() => getRoleLabel(space.value?.household.role ?? 'member'))
const memberCountText = computed(() => `${space.value?.members.length ?? 0} 位成员`)
const partnerMember = computed(() => {
  const members = space.value?.members ?? []
  const selfId = authStore.user?.id
  return members.find(member => member.userId !== selfId) ?? null
})
const partnerName = computed(() => partnerMember.value?.nickname?.trim() || '另一半')
const displayUserAvatarUrl = computed(() => {
  const avatarUrl = authStore.user?.avatarUrl
  return getDisplayImageUrl(avatarUrl, avatarUrl)
})
const displayUserAvatarImageSrc = computed(() => {
  const avatarUrl = authStore.user?.avatarUrl
  return getVariantAvatarSrc(avatarUrl, avatarUrl)
})
const displayPartnerAvatarImageSrc = computed(() => {
  const partner = partnerMember.value
  if (!partner?.avatarUrl) return null
  return getPartnerAvatarSrc(partner.avatarUrl, partner.userId)
})
const profileEditorAvatarPreview = computed(() => {
  if (profileEditorAvatarLocalPath.value) {
    return profileEditorAvatarLocalPath.value
  }
  return displayUserAvatarUrl.value || null
})
const canSaveProfile = computed(() => {
  const nextNickname = profileEditorNickname.value.trim()
  const currentNickname = (authStore.user?.nickname || '').trim()
  const nicknameChanged = nextNickname.length > 0 && nextNickname !== currentNickname
  const avatarChanged = Boolean(profileEditorAvatarLocalPath.value)
  return nicknameChanged || avatarChanged
})

useDidShow(() => {
  syncCustomTabBar('profile')
  void loadSpace()
  if (authStore.isAuthenticated) {
    void prefetchSubscriptionGrants()
  }
})

function getRoleLabel (role: HouseholdRole) {
  return role === 'owner' ? '户主' : '成员'
}

function isProfileIncomplete () {
  const user = authStore.user
  if (!user) return false
  return !user.nickname?.trim() || !user.avatarUrl?.trim()
}

function wasProfilePromptDismissed () {
  try {
    return Taro.getStorageSync(PROFILE_PROMPT_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function markProfilePromptDismissed () {
  try {
    Taro.setStorageSync(PROFILE_PROMPT_STORAGE_KEY, '1')
  } catch {
    // ignore storage failures
  }
}

async function maybePromptProfileCompletion () {
  if (hasAskedProfileCompletion || isProfileEditorOpen.value) return
  if (!isProfileIncomplete() || wasProfilePromptDismissed()) return

  hasAskedProfileCompletion = true
  const { confirm } = await Taro.showModal({
    title: '完善个人资料',
    content: '还没有头像或昵称，现在去设置吗？',
    confirmText: '去设置',
    cancelText: '稍后再说'
  })

  if (confirm) {
    openProfileEditor()
    return
  }

  markProfilePromptDismissed()
}

async function loadSpace (force = false) {
  const allowed = await ensureMainPageAccess({ allowGuest: true })
  if (!allowed) return
  // 游客态不发任何鉴权请求
  if (isGuestMode.value) return

  try {
    await householdSpaceStore.loadSpace({ force })
    void maybePromptProfileCompletion()
  } catch {
    return
  }
}

function refreshSpace () {
  if (isGuestMode.value) return
  void loadSpace(true)
}

function handleGuestLogin () {
  void requireLogin('开始使用')
}

function handleGuestFeature (title: string) {
  void requireLogin(`使用「${title}」`)
}

function openProfileEditor () {
  profileEditorNickname.value = authStore.user?.nickname || ''
  profileEditorAvatarLocalPath.value = null
  profileEditorError.value = ''
  isProfileEditorOpen.value = true
}

function closeProfileEditor () {
  if (isSavingProfile.value) return
  isProfileEditorOpen.value = false
}

async function chooseAvatarImage () {
  if (isSavingProfile.value) return

  try {
    const paths = await pickAndCropImages({
      count: 1,
      cropScale: '1:1',
      sizeType: ['compressed'],
      sourceType: ['album', 'camera']
    })
    const filePath = paths[0]
    if (!filePath) return

    // 本地临时路径：预览直用，保存时再上传。
    profileEditorAvatarLocalPath.value = filePath
    profileEditorError.value = ''
  } catch {
    // 用户取消选图时保持当前预览不变。
  }
}

function onNicknameInput (event: { detail?: { value?: string } }) {
  if (typeof event.detail?.value === 'string') {
    profileEditorNickname.value = event.detail.value
  }
}

function onNicknameBlur (event: { detail?: { value?: string } }) {
  if (typeof event.detail?.value === 'string') {
    profileEditorNickname.value = event.detail.value
  }
}

function onNicknameReview (event: { detail?: { value?: string, pass?: boolean, timeout?: boolean } }) {
  if (event.detail?.pass === false) {
    profileEditorError.value = '昵称未通过微信审核，请换一个'
    return
  }
  if (typeof event.detail?.value === 'string') {
    profileEditorNickname.value = event.detail.value
  }
}

async function submitProfileEditor () {
  if (isSavingProfile.value || !canSaveProfile.value) return

  const nextNickname = profileEditorNickname.value.trim()
  const currentNickname = (authStore.user?.nickname || '').trim()
  const nicknameChanged = nextNickname.length > 0 && nextNickname !== currentNickname
  const localAvatarPath = profileEditorAvatarLocalPath.value

  if (!nicknameChanged && !localAvatarPath) {
    profileEditorError.value = '请先修改头像或昵称'
    return
  }

  if (nicknameChanged && (nextNickname.length < 1 || nextNickname.length > 64)) {
    profileEditorError.value = '昵称需要 1-64 个字符'
    return
  }

  isSavingProfile.value = true
  profileEditorError.value = ''

  try {
    const token = authStore.accessToken
    if (!token) {
      throw new Error('请先登录后再编辑资料')
    }

    let uploadedAvatarUrl: string | undefined
    if (localAvatarPath) {
      const uploaded = await uploadAvatar(token, localAvatarPath)
      // 存可被小程序读取的公开代理 URL（避免直接写 MinIO/localhost:9000）。
      uploadedAvatarUrl = getDisplayImageUrl(uploaded.url || uploaded.objectKey, uploaded.id)
      if (!uploadedAvatarUrl) {
        throw new Error('头像上传成功，但未拿到可访问地址')
      }
    }

    // 先完成资料写入；session 会在 authStore.updateProfile 内同步。
    const session = await authStore.updateProfile({
      ...(nicknameChanged ? { nickname: nextNickname } : {}),
      ...(uploadedAvatarUrl ? { avatarUrl: uploadedAvatarUrl } : {})
    })

    // 先本地同步本人信息，保证个人页立刻可见；成员列表再走完整 space 刷新。
    const currentSpace = householdSpaceStore.space
    if (currentSpace) {
      householdSpaceStore.space = {
        ...currentSpace,
        user: {
          ...currentSpace.user,
          nickname: session.user.nickname,
          avatarUrl: session.user.avatarUrl
        },
        members: currentSpace.members.map((member) => {
          if (member.userId !== session.user.id) return member
          return {
            ...member,
            nickname: session.user.nickname,
            avatarUrl: session.user.avatarUrl
          }
        })
      }
    }

    // 完整 space 刷新失败不回滚已保存资料。
    try {
      await householdSpaceStore.loadSpace()
    } catch {
      // 下次进入页面会再拉。
    }

    isProfileEditorOpen.value = false
    profileEditorAvatarLocalPath.value = null
    Taro.showToast({
      title: '资料已更新',
      icon: 'success'
    })
  } catch (error) {
    profileEditorError.value = error instanceof Error ? error.message : '资料保存失败'
    Taro.showToast({
      title: profileEditorError.value,
      icon: 'none'
    })
  } finally {
    isSavingProfile.value = false
  }
}

function goToRecords () {
  topUpSubscriptionsOnUserGesture()
  Taro.navigateTo({ url: OUR_RECORDS_ROUTE })
}

function goToHousehold () {
  topUpSubscriptionsOnUserGesture()
  Taro.navigateTo({ url: HOUSEHOLD_MANAGEMENT_ROUTE })
}

function goToPreferences () {
  topUpSubscriptionsOnUserGesture()
  Taro.navigateTo({ url: PREFERENCES_ROUTE })
}

function goToAnnouncements () {
  topUpSubscriptionsOnUserGesture()
  Taro.navigateTo({ url: PROFILE_ANNOUNCEMENTS_ROUTE })
}

function openMenuManagement () {
  isMenuManagementOpen.value = true
}

function closeMenuManagement () {
  isMenuManagementOpen.value = false
}

async function copyMenuManagementUrl () {
  try {
    await Taro.setClipboardData({ data: MENU_ADMIN_WEB_URL })
    Taro.showToast({ title: '链接已复制，请打开浏览器', icon: 'none', duration: 2500 })
    closeMenuManagement()
  } catch {
    Taro.showToast({ title: '复制失败，请长按地址手动复制', icon: 'none', duration: 2500 })
  }
}

function goToKitchen () {
  topUpSubscriptionsOnUserGesture()
  Taro.navigateTo({ url: KITCHEN_ROUTE })
}

function normalizeWebLoginTicket (raw: string) {
  const value = raw.trim()
  if (!value) return ''
  if (value.startsWith(WEB_LOGIN_PREFIX)) {
    return value.slice(WEB_LOGIN_PREFIX.length).trim()
  }
  try {
    if (value.includes('ticket=')) {
      const query = value.includes('?') ? value.split('?')[1] : value
      const params = new URLSearchParams(query)
      const fromQuery = params.get('ticket') || params.get('ticketId') || params.get('scene')
      if (fromQuery) return normalizeWebLoginTicket(decodeURIComponent(fromQuery))
    }
  } catch {
    // fall through
  }
  return value
}

async function scanWebLogin () {
  if (isScanningWebLogin.value) return
  isScanningWebLogin.value = true
  try {
    const result = await Taro.scanCode({
      onlyFromCamera: false,
      scanType: ['qrCode']
    })
    const ticketId = normalizeWebLoginTicket(String(result?.result || ''))
    if (!ticketId) {
      Taro.showToast({ title: '未识别到登录码', icon: 'none' })
      return
    }
    await Taro.navigateTo({
      url: `${PROFILE_WEB_LOGIN_CONFIRM_ROUTE}?ticket=${encodeURIComponent(ticketId)}`
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error || '')
    if (/cancel|取消/i.test(message)) return
    Taro.showToast({ title: '扫码失败，请重试', icon: 'none' })
  } finally {
    isScanningWebLogin.value = false
  }
}

function handleLogout () {
  authStore.logout()
  void replaceAppRoute(LOGIN_ROUTE)
}
</script>

<style lang="scss">
.profile-page {
  padding-bottom: 36rpx;
}

.guest-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14rpx;
  margin: 28rpx 28rpx 0;
  padding: 46rpx 36rpx 40rpx;
  overflow: hidden;
}

.guest-card__petal {
  position: absolute;
  top: 22rpx;
  right: 26rpx;
  opacity: 0.72;
  pointer-events: none;
}

.guest-card__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 132rpx;
  height: 132rpx;
  border-radius: 50%;
  color: var(--primary);
  background: var(--primary-bg);
}

.guest-card__title {
  margin-top: 6rpx;
  color: var(--text);
  font-size: 34rpx;
  font-weight: 600;
}

.guest-card__desc {
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.6;
  text-align: center;
}

.guest-card__action {
  margin-top: 18rpx;
  height: 80rpx;
  padding: 0 52rpx;
  border: 0;
  border-radius: var(--radius-pill);
  color: #fff;
  font-size: 27rpx;
  font-weight: 600;
  line-height: 80rpx;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  box-shadow: var(--cta-shadow);
}

.guest-features__title {
  display: block;
  margin: 34rpx 34rpx 14rpx;
  color: var(--text-muted);
  font-size: 23rpx;
  font-weight: 500;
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
  font-weight: 600;
}

.profile-state__desc {
  margin-top: 10rpx;
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.55;
}

.profile-state__action {
  margin-top: 28rpx;
  height: 74rpx;
  padding: 0 38rpx;
  border: 0;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 24rpx;
  font-weight: 600;
  line-height: 74rpx;
  font-family: var(--font-body);
  box-shadow: var(--cta-shadow);
}

.couple-cover {
  position: relative;
  margin: 24rpx 28rpx 26rpx;
  padding: 40rpx 28rpx 26rpx;
  text-align: center;
}

.couple-cover__petal {
  position: absolute;
  top: 22rpx;
  right: 26rpx;
  opacity: 0.72;
  pointer-events: none;
}

.couple-cover__scan {
  position: absolute;
  top: 22rpx;
  left: 22rpx;
  z-index: 3;
  display: flex;
  width: 64rpx;
  height: 64rpx;
  margin: 0;
  padding: 0;
  align-items: center;
  justify-content: center;
  border: 1rpx solid var(--border-soft);
  border-radius: 50%;
  background: var(--paper-warm);
  color: var(--primary);
}

.couple-cover__scan::after {
  border: 0;
}

.couple-cover__scan[disabled] {
  opacity: 0.56;
}

.couple-cover__avatars {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  gap: 20rpx;
  margin-top: 8rpx;
}

.couple-avatar {
  display: flex;
  width: 164rpx;
  flex-direction: column;
  align-items: center;
}

.couple-avatar__ring {
  position: relative;
  display: flex;
  width: 124rpx;
  height: 124rpx;
  align-items: center;
  justify-content: center;
  border: 4rpx solid var(--card);
  border-radius: 50%;
  background: var(--primary-bg);
  color: var(--primary);
  box-shadow: 0 0 0 1.5rpx var(--border-soft), var(--card-shadow);
}

.couple-avatar__ring--partner {
  background: var(--accent-bg);
}

.couple-avatar__ring--invite {
  border: 1.5rpx dashed var(--border-strong);
  background: var(--paper-warm);
  color: var(--primary);
  box-shadow: none;
}

.couple-avatar__img {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: var(--paper-warm);
}

.couple-avatar__fallback {
  display: flex;
  width: 100%;
  height: 100%;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  overflow: hidden;
}

.couple-avatar__badge {
  position: absolute;
  right: -10rpx;
  bottom: -2rpx;
  padding: 4rpx 12rpx;
  border: 3rpx solid var(--card);
  border-radius: var(--radius-pill);
  background: var(--accent-bg);
  color: var(--accent-strong);
  font-size: 18rpx;
  font-weight: 600;
  line-height: 1.2;
}

.couple-avatar__name {
  max-width: 156rpx;
  margin-top: 12rpx;
  overflow: hidden;
  color: var(--text);
  font-size: 24rpx;
  font-weight: 600;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.couple-avatar__name--muted {
  color: var(--text-muted);
  font-weight: 500;
}

.couple-cover__heart {
  display: flex;
  width: 52rpx;
  height: 52rpx;
  margin-top: 36rpx;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--primary-bg);
}

.couple-cover__meta {
  position: relative;
  z-index: 2;
  margin-top: 22rpx;
}

.couple-cover__home,
.couple-cover__sub {
  display: block;
}

.couple-cover__home {
  color: var(--text);
  font-size: 32rpx;
  font-weight: 600;
  line-height: 1.3;
}

.couple-cover__sub {
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.couple-cover__stats {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-top: 26rpx;
  padding-top: 22rpx;
  border-top: 1rpx dashed var(--border-soft);
  transition: opacity 120ms ease;
}

.couple-cover__stats--pressed {
  opacity: 0.72;
}

.couple-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
}

.couple-stat__num {
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 38rpx;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}

.couple-stat__label {
  color: var(--text-secondary);
  font-size: 21rpx;
}

/* Grouped stationery cards */
.nav-groups {
  display: flex;
  flex-direction: column;
  gap: 22rpx;
  padding: 0 28rpx;
}

.nav-group {
  padding: 6rpx 0;
}

.nav-row {
  position: relative;
  display: flex;
  width: 100%;
  align-items: center;
  gap: 20rpx;
  padding: 22rpx 24rpx;
  border: 0;
  border-radius: 0;
  background: transparent;
  color: var(--text);
  text-align: left;
  transition: background-color 120ms ease;
}

.nav-row::after {
  border: 0;
}

.nav-row::before {
  content: '';
  position: absolute;
  right: 24rpx;
  bottom: 0;
  left: 116rpx;
  height: 0;
  border-bottom: 1rpx dashed var(--border-soft);
  pointer-events: none;
}

.nav-row:last-child::before {
  display: none;
}

.nav-row--pressed {
  background: var(--paper-warm);
}

.nav-row__icon {
  display: flex;
  width: 72rpx;
  height: 72rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 20rpx;
  background: var(--paper-warm);
  color: var(--primary);
}

.nav-row__body {
  flex: 1;
  min-width: 0;
}

.nav-row__title,
.nav-row__desc {
  display: block;
}

.nav-row__title {
  min-width: 0;
  overflow: hidden;
  color: var(--text);
  font-size: 28rpx;
  font-weight: 600;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.nav-row__desc {
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.4;
}

.nav-row__arrow {
  flex-shrink: 0;
  color: var(--text-muted);
}

/* Logout */
.profile-logout {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  width: 100%;
  margin: 0;
  padding: 36rpx 0 24rpx;
  border: 0;
  border-radius: 0;
  background: transparent;
  color: var(--text-muted);
  font-size: 24rpx;
  line-height: 1.2;
}

.profile-logout::after {
  border: 0;
}

.profile-logout--pressed {
  opacity: 0.62;
  background: transparent;
}

.profile-skeleton__cover {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin: 24rpx 28rpx 26rpx;
  padding: 40rpx 28rpx 28rpx;
}

.profile-skeleton__avatars {
  display: flex;
  gap: 56rpx;
}

.profile-skeleton__circle {
  width: 124rpx;
  height: 124rpx;
  border-radius: 50%;
}

.profile-skeleton__title {
  width: 220rpx;
  height: 32rpx;
  margin-top: 24rpx;
}

.profile-skeleton__sub {
  width: 300rpx;
  height: 22rpx;
  margin-top: 12rpx;
}

.profile-skeleton__stats {
  display: grid;
  width: 100%;
  grid-template-columns: repeat(3, 1fr);
  gap: 24rpx;
  margin-top: 28rpx;
  padding-top: 22rpx;
  border-top: 1rpx dashed var(--border-soft);
}

.profile-skeleton__stat {
  height: 62rpx;
}

.profile-skeleton__group {
  padding: 12rpx 24rpx;
}

.profile-skeleton__row {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 18rpx 0;
}

.profile-skeleton__icon {
  width: 72rpx;
  height: 72rpx;
  flex-shrink: 0;
  border-radius: 20rpx;
}

.profile-skeleton__text {
  flex: 1;
  height: 32rpx;
}

.profile-version {
  display: block;
  margin: 0 0 24rpx;
  color: var(--text-muted);
  font-size: 21rpx;
  line-height: 1.4;
  text-align: center;
}

/* Profile editor overlay */
.profile-editor__avatar-block {
  display: flex;
  justify-content: center;
  margin-bottom: 28rpx;
}

.profile-editor__avatar-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
}

.profile-editor__avatar-picker {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  padding: 0;
  margin: 0;
  background: transparent;
  line-height: 1.2;
}

.profile-editor__avatar-picker::after {
  border: 0;
}

.profile-editor__avatar-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 54rpx;
  padding: 0 24rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--primary);
  font-size: 22rpx;
  font-weight: 600;
  font-family: var(--font-body);
  line-height: 1.2;
}

.profile-editor__avatar {
  display: flex;
  width: 144rpx;
  height: 144rpx;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 4rpx solid var(--card);
  border-radius: 50%;
  background: var(--primary-bg);
  color: var(--primary);
  box-shadow: var(--card-shadow);
}

.profile-editor__avatar--image {
  display: block;
  width: 144rpx;
  height: 144rpx;
  background: var(--paper-warm);
}

/* Bottom sheet / overlay shared styles */
.credential-overlay {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: var(--overlay);
  box-sizing: border-box;
  animation: sheet-fade-in 180ms ease-out;
}

.credential-sheet {
  width: 100%;
  padding: 20rpx 32rpx calc(40rpx + env(safe-area-inset-bottom));
  border: 0;
  border-radius: 32rpx 32rpx 0 0;
  box-shadow: var(--shadow-lg);
  box-sizing: border-box;
  animation: sheet-slide-up 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.credential-sheet__handle {
  width: 68rpx;
  height: 8rpx;
  margin: 0 auto 22rpx;
  border-radius: 999rpx;
  background: var(--border);
}

.credential-sheet--above-tab {
  /* Lift above the fixed tab bar (tab height already includes its own layout box). */
  margin-bottom: calc(var(--tab-height) + env(safe-area-inset-bottom));
  padding-bottom: 40rpx;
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
  font-size: 32rpx;
  font-weight: 600;
}

.credential-sheet__desc {
  margin-top: 8rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.5;
}

.credential-sheet__close {
  display: flex;
  width: 58rpx;
  height: 58rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--paper-warm);
  color: var(--text-secondary);
}

.credential-field {
  margin-bottom: 20rpx;
}

.credential-field__label {
  display: block;
  margin-bottom: 10rpx;
  color: var(--text);
  font-size: 24rpx;
  font-weight: 500;
}

.credential-field__input {
  width: 100%;
  height: 84rpx;
  padding: 0 24rpx;
  border: 2rpx solid var(--border-soft);
  border-radius: var(--radius-control);
  background: var(--paper-warm);
  color: var(--text);
  font-size: 27rpx;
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
  color: var(--danger);
}

.credential-sheet__submit {
  display: flex;
  width: 100%;
  height: 86rpx;
  align-items: center;
  justify-content: center;
  margin-top: 28rpx;
  border: 0;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 27rpx;
  font-weight: 600;
  font-family: var(--font-body);
  box-shadow: var(--cta-shadow);
}

.credential-sheet__submit[disabled] {
  opacity: 0.56;
  box-shadow: none;
}

.menu-management-overlay {
  align-items: center;
  padding: 48rpx;
}

.menu-management-dialog {
  position: relative;
  width: 100%;
  padding: 36rpx 32rpx 28rpx;
  border-radius: 28rpx;
  box-shadow: var(--shadow-lg);
  box-sizing: border-box;
  animation: dialog-pop-in 200ms cubic-bezier(0.22, 1, 0.36, 1);
}

.menu-management__hint {
  display: block;
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.5;
}

.menu-management__url {
  display: block;
  margin-top: 22rpx;
  padding: 20rpx 22rpx;
  border: 1rpx dashed var(--border);
  border-radius: var(--radius-control);
  background: var(--paper-warm);
  color: var(--primary-strong);
  font-size: 24rpx;
  line-height: 1.45;
  user-select: text;
  word-break: break-all;
}

.menu-management__copy {
  margin-top: 24rpx;
}

.menu-management__cancel {
  display: flex;
  width: 100%;
  height: 68rpx;
  align-items: center;
  justify-content: center;
  margin-top: 10rpx;
  border: 0;
  background: transparent;
  color: var(--text-secondary);
  font-size: 24rpx;
}

.menu-management__cancel::after {
  border: 0;
}
</style>
