<template>
  <page-shell current-tab="profile" :page-title="authStore.sharingEnabled ? '我们' : '我的'" :embedded="true" :scrollable="false">
    <!-- 游客态 -->
    <view v-if="isGuestMode" class="profile-page">
      <view class="guest-card journal-card">
        <view class="washi-strip" />
        <view class="couple-cover__orb couple-cover__orb--a" />
        <line-icon class="guest-card__petal" name="deco-petal" size="46rpx" />
        <view class="guest-card__icon">
          <line-icon name="home-family" size="68rpx" />
        </view>
        <text class="guest-card__title">欢迎来逛逛</text>
        <text class="guest-card__desc">
          {{
            authStore.sharingEnabled
              ? '登录后创建你们的小家，一起点菜、记录每一餐和值得纪念的日子'
              : '登录后管理你的私房菜单、日常点餐与生活记录'
          }}
        </text>
        <button class="guest-card__action" hover-class="pf-btn--pressed" @tap="handleGuestLogin">
          微信登录，开始使用
        </button>
      </view>

      <text class="guest-features__title">登录后可以使用</text>
      <view class="nav-groups">
        <view class="nav-group journal-card">
          <button
            v-for="feature in guestFeatures"
            :key="feature.title"
            class="nav-row"
            hover-class="nav-row--pressed"
            @tap="handleGuestFeature(feature.title)"
          >
            <view class="nav-row__icon">
              <line-icon :name="feature.icon" size="38rpx" />
            </view>
            <view class="nav-row__body">
              <text class="nav-row__title">{{ feature.title }}</text>
              <text class="nav-row__desc">{{ feature.description }}</text>
            </view>
            <line-icon class="nav-row__arrow" name="arrow-right" size="26rpx" />
          </button>
        </view>
      </view>

      <view class="profile-footer">
        <text class="profile-version">版本 v{{ appVersion }}</text>
      </view>
    </view>

    <!-- 骨架屏 -->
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

    <!-- 错误态 -->
    <view v-else-if="isInitialError" class="profile-state">
      <view class="profile-state__card journal-card">
        <view class="washi-strip" />
        <line-icon class="profile-state__icon" name="info" size="92rpx" />
        <text class="profile-state__title">家庭空间加载失败</text>
        <text class="profile-state__desc">{{ householdSpaceStore.spaceError }}</text>
        <button class="profile-state__action" @tap="refreshSpace">重新加载</button>
      </view>
    </view>

    <!-- 正常主视图 -->
    <view v-else-if="space" class="profile-page">
      <!-- 顶部情侣樱花丝绒封面卡 -->
      <view class="couple-cover journal-card">
        <view class="washi-strip" />
        <view class="couple-cover__orb couple-cover__orb--a" />
        <view class="couple-cover__orb couple-cover__orb--b" />
        <line-icon class="couple-cover__petal" name="deco-petal" size="38rpx" />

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
                <line-icon name="profile" size="70rpx" />
              </view>
              <view class="couple-avatar__badge">{{ roleLabel }}</view>
            </view>
            <text class="couple-avatar__name">{{ userName }}</text>
          </view>

          <template v-if="authStore.sharingEnabled">
            <view class="couple-cover__heart">
              <line-icon name="heart" size="28rpx" />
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
                  <line-icon name="profile" size="70rpx" />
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
          </template>
        </view>

        <view class="couple-cover__meta" @tap="openProfileEditor">
          <text class="couple-cover__home">{{ householdName }}</text>
          <text class="couple-cover__sub">
            {{ authStore.sharingEnabled ? `${memberCountText} · 点头像可编辑资料` : '点头像可编辑个人资料' }}
          </text>
        </view>

        <view class="couple-cover__stats" hover-class="couple-cover__stats--pressed" @tap="goToRecords">
          <view class="couple-stat">
            <text class="couple-stat__num">{{ space.stats.totalOrders }}</text>
            <text class="couple-stat__label">{{ authStore.sharingEnabled ? '一起点餐' : '点餐记录' }}</text>
          </view>
          <view class="couple-stat__divider" />
          <view class="couple-stat">
            <text class="couple-stat__num">{{ space.stats.totalReviews }}</text>
            <text class="couple-stat__label">写下记录</text>
          </view>
          <view class="couple-stat__divider" />
          <view class="couple-stat">
            <text class="couple-stat__num">{{ space.stats.photoReviews }}</text>
            <text class="couple-stat__label">留存照片</text>
          </view>
        </view>
      </view>

      <!-- 功能分组（带实时状态胶囊） -->
      <view class="nav-groups">
        <view class="nav-group journal-card">
          <button class="nav-row" hover-class="nav-row--pressed" @tap="goToRecords">
            <view class="nav-row__icon">
              <line-icon name="photo-frame" size="38rpx" />
            </view>
            <view class="nav-row__body">
              <text class="nav-row__title">我们的记录</text>
              <text class="nav-row__desc">一起留下的点餐与照片统计</text>
            </view>
            <text class="nav-row__pill">{{ space.stats.totalOrders }} 餐</text>
            <line-icon class="nav-row__arrow" name="arrow-right" size="26rpx" />
          </button>

          <button class="nav-row" hover-class="nav-row--pressed" @tap="goToHousehold">
            <view class="nav-row__icon">
              <line-icon name="home" size="38rpx" />
            </view>
            <view class="nav-row__body">
              <text class="nav-row__title">{{ authStore.sharingEnabled ? '家庭管理' : '存储空间' }}</text>
              <text class="nav-row__desc">{{ authStore.sharingEnabled ? '邀请码、角色与成员' : '图片配额与空间占用明细' }}</text>
            </view>
            <text v-if="authStore.sharingEnabled" class="nav-row__pill">{{ space.members.length }} 人</text>
            <line-icon class="nav-row__arrow" name="arrow-right" size="26rpx" />
          </button>

          <button class="nav-row" hover-class="nav-row--pressed" @tap="goToPreferences">
            <view class="nav-row__icon">
              <line-icon name="settings" size="38rpx" />
            </view>
            <view class="nav-row__body">
              <text class="nav-row__title">偏好设置</text>
              <text class="nav-row__desc">主题 / 微信提醒 / 邮箱账号</text>
            </view>
            <text class="nav-row__pill nav-row__pill--primary">
              {{ themeStore.currentThemeOption.label }}
            </text>
            <line-icon class="nav-row__arrow" name="arrow-right" size="26rpx" />
          </button>
        </view>

        <view class="nav-group journal-card">
          <button class="nav-row" hover-class="nav-row--pressed" @tap="goToAdminHub">
            <view class="nav-row__icon">
              <line-icon name="menu" size="38rpx" />
            </view>
            <view class="nav-row__body">
              <text class="nav-row__title">管理中心</text>
              <text class="nav-row__desc">菜品、分类、归档与密钥维护</text>
            </view>
            <line-icon class="nav-row__arrow" name="arrow-right" size="26rpx" />
          </button>

          <button class="nav-row" hover-class="nav-row--pressed" @tap="goToKitchen">
            <view class="nav-row__icon">
              <line-icon name="kitchen" size="38rpx" />
            </view>
            <view class="nav-row__body">
              <text class="nav-row__title">进入厨房管理端</text>
              <text class="nav-row__desc">接单与做菜进度看板</text>
            </view>
            <line-icon class="nav-row__arrow" name="arrow-right" size="26rpx" />
          </button>

          <button class="nav-row" hover-class="nav-row--pressed" @tap="goToAnnouncements">
            <view class="nav-row__icon">
              <line-icon name="note" size="38rpx" />
            </view>
            <view class="nav-row__body">
              <text class="nav-row__title">更新公告</text>
              <text class="nav-row__desc">查看每个版本的新变化</text>
            </view>
            <text class="nav-row__pill">v{{ appVersion }}</text>
            <line-icon class="nav-row__arrow" name="arrow-right" size="26rpx" />
          </button>
        </view>
      </view>

      <view class="profile-footer">
        <button class="profile-logout" hover-class="profile-logout--pressed" @tap="confirmLogout">
          <line-icon name="logout" size="30rpx" />
          <text>退出登录</text>
        </button>

        <text class="profile-version">版本 v{{ appVersion }}</text>
      </view>
    </view>

    <view v-else class="profile-state">
      <view class="profile-state__card journal-card">
        <view class="washi-strip" />
        <line-icon class="profile-state__icon" name="info" size="92rpx" />
        <text class="profile-state__title">家庭空间暂不可用</text>
        <text class="profile-state__desc">当前没有拿到家庭空间数据，请重新加载。</text>
        <button class="profile-state__action" @tap="refreshSpace">重新加载</button>
      </view>
    </view>

    <!-- 统一全局弹窗：编辑资料（悬浮卡）/ 菜单管理（居中卡） -->
    <template #floating>
      <app-bottom-sheet
        :open="isProfileEditorOpen"
        title="编辑个人资料"
        description="可使用微信头像或相册裁剪上传，头像与昵称都可单独保存"
        icon="profile"
        variant="floating"
        :busy="isSavingProfile"
        @close="closeProfileEditor"
      >
        <view class="pf-sheet">
          <view class="pf-sheet-group pf-sheet-group--center">
            <button
              class="profile-editor__avatar-picker"
              open-type="chooseAvatar"
              hover-class="pf-btn--pressed"
              :disabled="isSavingProfile"
              @chooseavatar="onChooseWechatAvatar"
            >
              <image
                v-if="profileEditorAvatarPreview"
                class="profile-editor__avatar"
                :src="profileEditorAvatarPreview"
                mode="aspectFill"
              />
              <view v-else class="profile-editor__avatar profile-editor__avatar--empty">
                <line-icon name="profile" size="88rpx" />
              </view>
            </button>
            <view class="profile-editor__avatar-actions">
              <button
                class="profile-editor__avatar-btn profile-editor__avatar-btn--primary"
                open-type="chooseAvatar"
                hover-class="pf-btn--pressed"
                :disabled="isSavingProfile"
                @chooseavatar="onChooseWechatAvatar"
              >
                使用微信头像
              </button>
              <button
                class="profile-editor__avatar-btn"
                hover-class="pf-btn--pressed"
                :disabled="isSavingProfile"
                @tap="chooseAvatarImage"
              >
                相册裁剪
              </button>
            </view>
          </view>

          <view class="pf-sheet-group">
            <text class="pf-field__label">昵称</text>
            <input
              v-model="profileEditorNickname"
              class="pf-field__input"
              type="nickname"
              maxlength="64"
              :disabled="isSavingProfile"
              placeholder="请输入昵称"
              @blur="onNicknameBlur"
              @input="onNicknameInput"
              @nicknamereview="onNicknameReview"
            />
            <text v-if="profileEditorError" class="pf-sheet__error">{{ profileEditorError }}</text>
            <text v-else class="pf-sheet__note">只改其中一项也可以直接保存。</text>
          </view>
        </view>

        <template #footer>
          <button
            class="pf-sheet__submit"
            hover-class="pf-btn--pressed"
            :disabled="isSavingProfile || !canSaveProfile"
            @tap="submitProfileEditor"
          >
            {{ isSavingProfile ? '保存中…' : '保存资料' }}
          </button>
        </template>
      </app-bottom-sheet>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
/* global __APP_VERSION__ */
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, onMounted, ref, watch } from 'vue'
import AppBottomSheet from '../../components/app-bottom-sheet/index.vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import type { IconName } from '../../constants/icons'
import {
  ADMIN_HUB_ROUTE,
  HOUSEHOLD_MANAGEMENT_ROUTE,
  KITCHEN_ROUTE,
  LOGIN_ROUTE,
  OUR_RECORDS_ROUTE,
  PREFERENCES_ROUTE,
  PROFILE_ANNOUNCEMENTS_ROUTE
} from '../../constants/navigation'
import { useVariantImage } from '../../hooks/use-variant-image'
import { uploadAvatar } from '../../services/uploads'
import { useAuthStore } from '../../stores/auth'
import { useHouseholdSpaceStore } from '../../stores/household-space'
import { useThemeStore } from '../../stores/theme'
import type { HouseholdRole } from '../../types/auth'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'
import { extractChosenAvatarPath, pickAndCropImages } from '../../utils/image-picker'
import { getDisplayImageUrl } from '../../utils/image-url'
import { replaceAppRoute } from '../../utils/navigation'
import { requireLogin } from '../../utils/require-login'
import { prefetchSubscriptionGrants, topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'

const PROFILE_PROMPT_STORAGE_KEY = 'profile.complete-prompt.dismissed'

const props = defineProps<{
  active: boolean
}>()

const authStore = useAuthStore()
const householdSpaceStore = useHouseholdSpaceStore()
const themeStore = useThemeStore()
const isGuestMode = computed(() => !authStore.isAuthenticated)

interface GuestFeature {
  icon: IconName
  title: string
  description: string
}

const guestFeatures = computed<GuestFeature[]>(() => (
  authStore.sharingEnabled
    ? [
        { icon: 'home-family', title: '家庭空间', description: '和另一半共享一个小家' },
        { icon: 'orders', title: '点单与订单', description: '记录你们一起吃的每一餐' },
        { icon: 'period-tracker', title: '周期记录', description: '关心彼此的健康周期' },
        { icon: 'note-journal', title: '手账与纪念日', description: '留住值得纪念的日子' },
        { icon: 'toolbox', title: '百宝箱工具', description: '用药计算器、小药箱等' }
      ]
    : [
        { icon: 'home-family', title: '私房菜单', description: '分类整理日常菜品与步骤做法' },
        { icon: 'orders', title: '点单与订单', description: '记录日常每一餐与复盘心得' },
        { icon: 'period-tracker', title: '周期记录', description: '记录与查看健康周期趋势' },
        { icon: 'note-journal', title: '手账与纪念日', description: '留住值得纪念的重要日子' },
        { icon: 'toolbox', title: '百宝箱工具', description: '用药计算器、小药箱等' }
      ]
))
const { getSrc: getVariantAvatarSrc, markFailed: markAvatarImageFailed } = useVariantImage('display')
const { getSrc: getPartnerAvatarSrc, markFailed: markPartnerAvatarFailed } = useVariantImage('display')
const isProfileEditorOpen = ref(false)
const isSavingProfile = ref(false)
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

let lastActivatedAt = 0

function activateView () {
  const now = Date.now()
  if (now - lastActivatedAt < 120) return
  lastActivatedAt = now
  if (!authStore.isAuthenticated) {
    void authStore.refreshPublicConfig()
  }
  void loadSpace()
  if (authStore.isAuthenticated) {
    void prefetchSubscriptionGrants()
  }
}

onMounted(() => {
  if (props.active) activateView()
})

watch(() => props.active, (next, prev) => {
  if (next && prev === false) activateView()
})

useDidShow(() => {
  if (props.active) activateView()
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
  triggerLightHaptic()
  profileEditorNickname.value = authStore.user?.nickname || ''
  profileEditorAvatarLocalPath.value = null
  profileEditorError.value = ''
  isProfileEditorOpen.value = true
}

function closeProfileEditor () {
  if (isSavingProfile.value) return
  isProfileEditorOpen.value = false
}

function onChooseWechatAvatar (event: unknown) {
  if (isSavingProfile.value) return

  const avatarPath = extractChosenAvatarPath(event)
  if (!avatarPath) {
    profileEditorError.value = '未获取到微信头像，请重试'
    return
  }

  triggerLightHaptic()
  profileEditorAvatarLocalPath.value = avatarPath
  profileEditorError.value = ''
}

async function chooseAvatarImage () {
  if (isSavingProfile.value) return
  triggerLightHaptic()

  try {
    const paths = await pickAndCropImages({
      count: 1,
      cropScale: '1:1',
      sizeType: ['compressed'],
      sourceType: ['album', 'camera']
    })
    const filePath = paths[0]
    if (!filePath) return

    profileEditorAvatarLocalPath.value = filePath
    profileEditorError.value = ''
  } catch {
    // 用户取消选图时保持当前预览不变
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
      uploadedAvatarUrl = getDisplayImageUrl(uploaded.url || uploaded.objectKey, uploaded.id)
      if (!uploadedAvatarUrl) {
        throw new Error('头像上传成功，但未拿到可访问地址')
      }
    }

    const session = await authStore.updateProfile({
      ...(nicknameChanged ? { nickname: nextNickname } : {}),
      ...(uploadedAvatarUrl ? { avatarUrl: uploadedAvatarUrl } : {})
    })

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

    try {
      await householdSpaceStore.loadSpace()
    } catch {
      // 下次进入页面会再拉
    }

    isProfileEditorOpen.value = false
    profileEditorAvatarLocalPath.value = null
    triggerMediumHaptic()
    Taro.showToast({ title: '资料已更新', icon: 'success' })
  } catch (error) {
    profileEditorError.value = error instanceof Error ? error.message : '资料保存失败'
    Taro.showToast({ title: profileEditorError.value, icon: 'none' })
  } finally {
    isSavingProfile.value = false
  }
}

function goToRecords () {
  triggerLightHaptic()
  topUpSubscriptionsOnUserGesture()
  Taro.navigateTo({ url: OUR_RECORDS_ROUTE })
}

function goToHousehold () {
  triggerLightHaptic()
  topUpSubscriptionsOnUserGesture()
  Taro.navigateTo({ url: HOUSEHOLD_MANAGEMENT_ROUTE })
}

function goToPreferences () {
  triggerLightHaptic()
  topUpSubscriptionsOnUserGesture()
  Taro.navigateTo({ url: PREFERENCES_ROUTE })
}

function goToAnnouncements () {
  triggerLightHaptic()
  topUpSubscriptionsOnUserGesture()
  Taro.navigateTo({ url: PROFILE_ANNOUNCEMENTS_ROUTE })
}

function goToAdminHub () {
  triggerLightHaptic()
  topUpSubscriptionsOnUserGesture()
  Taro.navigateTo({ url: ADMIN_HUB_ROUTE })
}

function goToKitchen () {
  triggerLightHaptic()
  topUpSubscriptionsOnUserGesture()
  Taro.navigateTo({ url: KITCHEN_ROUTE })
}

async function confirmLogout () {
  triggerLightHaptic()
  const { confirm } = await Taro.showModal({
    title: '退出当前账号？',
    content: '退出后可以重新微信登录，数据仍安全保存在云端。',
    confirmText: '确认退出',
    confirmColor: themeStore.chrome.danger
  })
  if (!confirm) return
  authStore.logout()
  void replaceAppRoute(LOGIN_ROUTE)
}
</script>

<style lang="scss">
.profile-page {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  overflow: hidden;
  padding: 10rpx 28rpx 14rpx;
  box-sizing: border-box;
}

.pf-btn--pressed {
  transform: scale(0.96);
  opacity: 0.92;
}

.guest-card__action::after,
.nav-row::after,
.profile-logout::after,
.profile-state__action::after,
.profile-editor__avatar-picker::after,
.profile-editor__avatar-btn::after,
.pf-sheet__submit::after {
  border: 0;
}

/* 游客态 */
.guest-card {
  position: relative;
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  align-items: center;
  gap: 10rpx;
  padding: 30rpx 30rpx 26rpx;
  overflow: hidden;
  border: 1rpx solid var(--border);
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper-warm) 100%);
  box-shadow: var(--card-shadow);
}

.guest-card__petal {
  position: absolute;
  top: 20rpx;
  right: 24rpx;
  opacity: 0.72;
  pointer-events: none;
}

.guest-card__icon {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100rpx;
  height: 100rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 50%;
  background: var(--card);
}

.guest-card__title {
  position: relative;
  z-index: 2;
  color: var(--text);
  font-size: 31rpx;
  font-weight: 700;
}

.guest-card__desc {
  position: relative;
  z-index: 2;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.5;
  text-align: center;
}

.guest-card__action {
  position: relative;
  z-index: 2;
  display: flex;
  height: 72rpx;
  align-items: center;
  justify-content: center;
  margin-top: 8rpx;
  padding: 0 44rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 25rpx;
  font-weight: 700;
  line-height: 1;
  box-shadow: var(--cta-shadow);
}

.guest-features__title {
  display: block;
  flex-shrink: 0;
  margin: 18rpx 8rpx 10rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 700;
}

/* 顶部樱花丝绒情侣封面卡 */
.couple-cover {
  position: relative;
  flex-shrink: 0;
  overflow: hidden;
  padding: 20rpx 22rpx 16rpx;
  border: 1rpx solid var(--border);
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 56%, var(--paper-warm) 100%);
  box-shadow: var(--card-shadow);
}

.couple-cover__orb {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
}

.couple-cover__orb--a {
  top: -54rpx;
  right: -36rpx;
  width: 200rpx;
  height: 200rpx;
  background: radial-gradient(circle, var(--deco-petal-soft) 0%, transparent 72%);
}

.couple-cover__orb--b {
  bottom: -64rpx;
  left: -36rpx;
  width: 170rpx;
  height: 170rpx;
  background: radial-gradient(circle, var(--deco-petal) 0%, transparent 72%);
  opacity: 0.45;
}

.couple-cover__petal {
  position: absolute;
  top: 18rpx;
  left: 20rpx;
  opacity: 0.72;
  pointer-events: none;
}

.couple-cover__avatars {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 26rpx;
}

.couple-avatar {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
}

.couple-avatar__ring {
  position: relative;
  width: 96rpx;
  height: 96rpx;
  padding: 4rpx;
  border: 2rpx solid var(--primary);
  border-radius: 50%;
  background: var(--card);
  box-shadow: var(--card-shadow-sm);
}

.couple-avatar__ring--partner {
  border-color: var(--accent);
}

.couple-avatar__ring--invite {
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2rpx dashed var(--border-strong);
  background: var(--paper);
}

.couple-avatar__img,
.couple-avatar__fallback {
  width: 100%;
  height: 100%;
  border-radius: 50%;
}

.couple-avatar__fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--paper-warm);
}

.couple-avatar__badge {
  position: absolute;
  right: -6rpx;
  bottom: -4rpx;
  padding: 2rpx 10rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 17rpx;
  font-weight: 700;
}

.couple-avatar__name {
  max-width: 150rpx;
  overflow: hidden;
  color: var(--text);
  font-size: 22rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.couple-avatar__name--muted {
  color: var(--text-tertiary);
  font-weight: 500;
}

.couple-cover__heart {
  display: flex;
  width: 48rpx;
  height: 48rpx;
  align-items: center;
  justify-content: center;
  margin-bottom: 24rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 50%;
  background: var(--card);
  box-shadow: var(--shadow-sm);
}

.couple-cover__meta {
  position: relative;
  z-index: 2;
  margin-top: 10rpx;
  text-align: center;
}

.couple-cover__home {
  display: block;
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
  line-height: 1.2;
}

.couple-cover__sub {
  display: block;
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 19rpx;
}

.couple-cover__stats {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 14rpx;
  padding: 12rpx 10rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 18rpx;
  background: var(--card);
}

.couple-cover__stats--pressed {
  background: var(--paper-warm);
}

.couple-stat {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  gap: 4rpx;
}

.couple-stat__divider {
  width: 1rpx;
  height: 34rpx;
  background: var(--border-soft);
}

.couple-stat__num {
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 32rpx;
  font-weight: 700;
  line-height: 1;
}

.couple-stat__label {
  color: var(--text-secondary);
  font-size: 19rpx;
}

/* 入口分组 */
.nav-groups {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  gap: 12rpx;
  margin-top: 14rpx;
}

.nav-group {
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
  box-shadow: var(--card-shadow-sm);
}

.nav-row {
  position: relative;
  display: flex;
  width: 100%;
  align-items: center;
  gap: 16rpx;
  margin: 0;
  padding: 15rpx 20rpx;
  border-radius: 0;
  background: transparent;
  line-height: 1.25;
  text-align: left;
}

.nav-row + .nav-row::before {
  content: '';
  position: absolute;
  top: 0;
  right: 20rpx;
  left: 90rpx;
  height: 1rpx;
  background: var(--border-soft);
}

.nav-row--pressed {
  background: var(--paper-warm);
}

.nav-row__icon {
  display: flex;
  width: 54rpx;
  height: 54rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 16rpx;
  background: var(--primary-bg);
}

.nav-row__body {
  min-width: 0;
  flex: 1;
}

.nav-row__title {
  display: block;
  color: var(--text);
  font-size: 25rpx;
  font-weight: 700;
}

.nav-row__desc {
  display: block;
  margin-top: 2rpx;
  color: var(--text-tertiary);
  font-size: 19rpx;
}

.nav-row__pill {
  flex-shrink: 0;
  padding: 4rpx 12rpx;
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-family: var(--font-num);
  font-size: 19rpx;
  font-weight: 600;
}

.nav-row__pill--primary {
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-family: var(--font-body);
  font-weight: 700;
}

.nav-row__arrow {
  flex-shrink: 0;
  opacity: 0.5;
}

.profile-footer {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  gap: 10rpx;
  margin-top: auto;
  padding-top: 14rpx;
}

.profile-logout {
  display: flex;
  height: 68rpx;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  margin: 0;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--danger);
  font-size: 24rpx;
  font-weight: 700;
  line-height: 1;
}

.profile-logout--pressed {
  background: var(--danger-bg);
}

.profile-version {
  display: block;
  margin-top: 4rpx;
  color: var(--text-tertiary);
  font-family: var(--font-num);
  font-size: 19rpx;
  text-align: center;
}

/* 状态与骨架 */
.profile-state {
  padding: 48rpx 28rpx;
}

.profile-state__card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  padding: 64rpx 32rpx 52rpx;
  border: 1rpx solid var(--border-soft);
  text-align: center;
}

.profile-state__title {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 700;
}

.profile-state__desc {
  color: var(--text-secondary);
  font-size: 23rpx;
}

.profile-state__action {
  height: 70rpx;
  margin-top: 10rpx;
  padding: 0 36rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 24rpx;
  font-weight: 700;
  line-height: 70rpx;
}

.profile-skeleton__cover {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 36rpx 26rpx;
  border: 1rpx solid var(--border-soft);
}

.profile-skeleton__avatars {
  display: flex;
  gap: 44rpx;
}

.profile-skeleton__circle {
  width: 120rpx;
  height: 120rpx;
  border-radius: 50%;
}

.profile-skeleton__title {
  width: 200rpx;
  height: 34rpx;
  margin-top: 22rpx;
  border-radius: 12rpx;
}

.profile-skeleton__sub {
  width: 260rpx;
  height: 22rpx;
  margin-top: 10rpx;
  border-radius: 10rpx;
}

.profile-skeleton__stats {
  display: grid;
  width: 100%;
  grid-template-columns: repeat(3, 1fr);
  gap: 14rpx;
  margin-top: 24rpx;
}

.profile-skeleton__stat {
  height: 76rpx;
  border-radius: 16rpx;
}

.profile-skeleton__group {
  padding: 20rpx 22rpx;
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.profile-skeleton__row {
  display: flex;
  align-items: center;
  gap: 18rpx;
}

.profile-skeleton__icon {
  width: 68rpx;
  height: 68rpx;
  border-radius: 18rpx;
}

.profile-skeleton__text {
  flex: 1;
  height: 36rpx;
  border-radius: 12rpx;
}

/* 统一底部弹窗样式 */
.pf-sheet {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.pf-sheet-group {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  padding: 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 22rpx;
  background: var(--paper);
}

.pf-sheet-group--center {
  align-items: center;
}

.profile-editor__avatar-picker {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin: 0;
  padding: 4rpx;
  background: transparent;
  line-height: 1;
}

.profile-editor__avatar {
  width: 148rpx;
  height: 148rpx;
  border: 2rpx solid var(--primary);
  border-radius: 50%;
  background: var(--card);
}

.profile-editor__avatar--empty {
  display: flex;
  align-items: center;
  justify-content: center;
}

.profile-editor__avatar-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16rpx;
}

.profile-editor__avatar-btn {
  display: flex;
  height: 58rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 24rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 700;
  line-height: 1;
}

.profile-editor__avatar-btn--primary {
  border-color: transparent;
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.profile-editor__avatar-btn[disabled] {
  opacity: 0.5;
}

.pf-field__label {
  color: var(--text);
  font-size: 24rpx;
  font-weight: 700;
}

.pf-field__input {
  width: 100%;
  height: 80rpx;
  padding: 0 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--card);
  color: var(--text);
  font-size: 26rpx;
  box-sizing: border-box;
}

.pf-sheet__note {
  color: var(--text-tertiary);
  font-size: 21rpx;
}

.pf-sheet__error {
  color: var(--danger);
  font-size: 22rpx;
  font-weight: 600;
}

.pf-sheet__submit {
  display: flex;
  width: 100%;
  height: 82rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 26rpx;
  font-weight: 700;
  line-height: 1;
  box-shadow: var(--cta-shadow);
}

.pf-sheet__submit[disabled] {
  opacity: 0.5;
  box-shadow: none;
}
</style>
