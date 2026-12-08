<template>
  <page-shell
    show-back
    :back-title="pageTitle"
    :back-fallback-url="fallbackUrl"
  >
    <template #headerAction>
      <button
        v-if="!isSharedPreview && dish && !isSampleDish && authStore.isAuthenticated"
        class="dr-header-edit"
        hover-class="dr-btn--pressed"
        aria-label="编辑菜谱"
        @tap="openEditRecipe"
      >
        <line-icon name="edit" size="24rpx" />
        <text class="dr-header-edit__text">{{ dish.recipe ? '编辑' : '添加' }}</text>
      </button>
    </template>

    <view class="dr-page">
      <view v-if="isLoading" class="dr-state journal-card">
        <line-icon name="kitchen" size="72rpx" />
        <text class="dr-state__title">正在加载菜谱…</text>
      </view>

      <view v-else-if="loadError || !dish" class="dr-state journal-card">
        <line-icon name="info" size="72rpx" />
        <text class="dr-state__title">{{ isShareInvalid ? '分享链接已失效' : '菜谱暂时无法查看' }}</text>
        <text class="dr-state__desc">{{ loadError || '菜品可能已下架或不存在' }}</text>
        <button v-if="isShareInvalid" class="dr-state__btn" @tap="openMenuHome">逛逛小家菜单</button>
        <button v-else class="dr-state__btn" @tap="loadCurrentRecipe(true)">重新加载</button>
      </view>

      <view v-else-if="!dish.recipe" class="dr-state journal-card">
        <line-icon name="note" size="76rpx" />
        <text class="dr-state__title">还没有记录「{{ dish.name }}」的做法</text>
        <text class="dr-state__desc">补充食材和步骤后，就能一键生成买菜清单和进入烹饪模式</text>
        <button
          v-if="!isSharedPreview && !isSampleDish && authStore.isAuthenticated"
          class="dr-state__btn"
          hover-class="dr-btn--pressed"
          @tap="openEditRecipe"
        >
          立即添加菜谱
        </button>
      </view>

      <template v-else>
        <!-- 临时分享预览提示横幅（未注册微信好友也可直接浏览与跟着做） -->
        <view v-if="isSharedPreview" class="dr-share-banner journal-card">
          <view class="dr-share-banner__copy">
            <text class="dr-share-banner__title">好友分享的菜谱 · 临时预览</text>
            <text class="dr-share-banner__desc">
              {{ shareExpiryLabel ? `无需注册即可查看 · 有效期至 ${shareExpiryLabel}` : '无需注册即可查看与跟着做菜' }}
            </text>
          </view>
          <button
            class="dr-share-banner__btn"
            hover-class="dr-btn--pressed"
            @tap="openMenuHome"
          >
            逛逛菜单
          </button>
        </view>

        <!-- 菜谱概览与快捷操作卡 -->
        <view class="dr-card journal-card">
          <view class="dr-overview">
            <image
              v-if="coverImageSrc && !hasImageFailed(coverImageKey)"
              class="dr-overview__cover"
              :src="coverImageSrc"
              mode="aspectFill"
              @tap="previewCoverPhoto"
              @error="markImageFailed(coverImageKey)"
            />
            <view class="dr-overview__copy">
              <text class="dr-overview__name">{{ dish.name }}</text>
              <view class="dr-meta-pills">
                <text v-if="dish.recipe.totalMinutes" class="dr-meta-pill">
                  约 {{ formatMinutesLabel(dish.recipe.totalMinutes) }}
                </text>
                <text v-if="dish.recipe.difficulty" class="dr-meta-pill">
                  难度 {{ RECIPE_DIFFICULTY_LABELS[dish.recipe.difficulty] }}
                </text>
                <text class="dr-meta-pill">
                  {{ dish.recipe.ingredients.length }} 项食材 · {{ dish.recipe.steps.length }} 步
                </text>
              </view>
            </view>
          </view>

          <!-- 上次需调整评价轻量提示 -->
          <view v-if="dish.latestAdjustReview" class="dr-adjust-tip">
            <line-icon name="info" size="28rpx" />
            <text class="dr-adjust-tip__text">上次复盘提示：{{ dish.latestAdjustReview.note }}</text>
          </view>

          <!-- 份数缩放 -->
          <view class="dr-servings-bar">
            <view class="dr-servings-bar__copy">
              <text class="dr-servings-bar__label">按份数自动换算用料</text>
              <text class="dr-servings-bar__sub">原方默认 {{ dish.recipe.servings }} 人份</text>
            </view>
            <view class="dr-servings">
              <button class="dr-servings__btn" @tap="stepDisplayServings(-1)">-</button>
              <text class="dr-servings__val">{{ displayServings }} 人份</text>
              <button class="dr-servings__btn" @tap="stepDisplayServings(1)">+</button>
            </view>
          </view>

          <!-- 快捷操作条：开始做菜 / 加入买菜清单 + 微信卡片分享 / 复制菜谱 -->
          <view class="dr-actions">
            <button
              class="dr-action-btn dr-action-btn--primary"
              hover-class="dr-btn--pressed"
              @tap="openCookingMode"
            >
              <line-icon name="kitchen" size="28rpx" />
              <text>开始做菜</text>
            </button>
            <button
              v-if="!isSharedPreview && dish.recipe.ingredients.length > 0"
              class="dr-action-btn"
              hover-class="dr-btn--pressed"
              @tap="openShoppingImport"
            >
              <line-icon name="cart" size="26rpx" />
              <text>加入买菜清单</text>
            </button>
          </view>

          <view v-if="authStore.sharingEnabled" class="dr-actions-sub">
            <button
              v-if="canShareRecipe"
              class="dr-sub-btn dr-sub-btn--share"
              open-type="share"
              hover-class="dr-btn--pressed"
            >
              <line-icon name="heart" size="24rpx" />
              <text>分享给微信好友</text>
            </button>
            <button
              class="dr-sub-btn"
              hover-class="dr-btn--pressed"
              @tap="copyRecipeText"
            >
              <text>复制文字</text>
            </button>
          </view>
        </view>

        <!-- 食材用料卡 -->
        <view v-if="groupedIngredients.length > 0" class="dr-card journal-card">
          <view class="dr-section-head">
            <text class="dr-section-head__title">食材用料</text>
            <text class="dr-section-head__count">{{ dish.recipe.ingredients.length }} 项</text>
          </view>

          <view
            v-for="group in groupedIngredients"
            :key="group.title || '__default'"
            class="dr-ing-group"
          >
            <text v-if="group.title" class="dr-ing-group__title">{{ group.title }}</text>
            <view v-for="ing in group.items" :key="ing.id" class="dr-ing-row">
              <view class="dr-ing-row__left">
                <text class="dr-ing-row__name">
                  {{ ing.name }}<text v-if="ing.isOptional" class="dr-ing-row__opt">（可选）</text>
                </text>
                <text v-if="ing.prepNote" class="dr-ing-row__note">{{ ing.prepNote }}</text>
              </view>
              <text class="dr-ing-row__amount">{{ formatIngredientAmount(ing, recipeScale) || '适量' }}</text>
            </view>
          </view>
        </view>

        <!-- 做法步骤卡 -->
        <view v-if="dish.recipe.steps.length > 0" class="dr-card journal-card">
          <view class="dr-section-head">
            <text class="dr-section-head__title">做法步骤</text>
            <text class="dr-section-head__count">共 {{ dish.recipe.steps.length }} 步</text>
          </view>

          <view v-for="(step, idx) in dish.recipe.steps" :key="step.id" class="dr-step-item">
            <text
              v-if="step.sectionName && (idx === 0 || dish.recipe.steps[idx - 1].sectionName !== step.sectionName)"
              class="dr-step-section"
            >
              {{ step.sectionName }}
            </text>
            <view class="dr-step-item__head">
              <text class="dr-step-item__num">步骤 {{ idx + 1 }}</text>
              <text v-if="step.durationSeconds" class="dr-step-item__timer">
                ⏱ {{ formatDurationSeconds(step.durationSeconds) }}
              </text>
            </view>
            <text class="dr-step-item__text">{{ step.instruction }}</text>
            <image
              v-if="step.imageUrl"
              class="dr-step-item__img"
              :src="getDisplayImageUrl(step.imageUrl, step.imageObjectKey || step.id)"
              mode="widthFix"
              :lazy-load="true"
              @tap="previewStepPhoto(step.imageUrl, step.imageObjectKey || step.id)"
            />
            <view v-if="step.tip" class="dr-step-item__tip">
              <text>小贴士：{{ step.tip }}</text>
            </view>
          </view>
        </view>

        <!-- 整体备注与来源卡 -->
        <view
          v-if="dish.recipe.notes || dish.recipe.sourceName || dish.recipe.sourceUrl"
          class="dr-card journal-card"
        >
          <view v-if="dish.recipe.notes" class="dr-notes">
            <text class="dr-notes__label">整体备注</text>
            <text class="dr-notes__text">{{ dish.recipe.notes }}</text>
          </view>

          <view
            v-if="dish.recipe.sourceName || dish.recipe.sourceUrl"
            class="dr-source"
            :class="{ 'dr-source--with-notes': Boolean(dish.recipe.notes) }"
          >
            <text class="dr-source__text">
              来源：{{ dish.recipe.sourceName || dish.recipe.sourceUrl }}
            </text>
            <button
              v-if="dish.recipe.sourceUrl"
              class="dr-source__copy"
              @tap="copySourceUrl"
            >
              复制链接
            </button>
          </view>
        </view>
      </template>
    </view>

    <template v-if="dish?.recipe && !isSharedPreview" #floating>
      <shopping-import-sheet
        :open="isShoppingImportOpen"
        :dish-id="dish.id"
        :servings="displayServings"
        @close="isShoppingImportOpen = false"
      />
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow, useLoad, useShareAppMessage } from '@tarojs/taro'
import { computed, ref, watch } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import ShoppingImportSheet from '../../components/shopping-import-sheet/index.vue'
import {
  buildAdminRecipeEditorRoute,
  buildDishCookingRoute,
  buildDishDetailRoute,
  buildSharedDishCookingRoute,
  buildSharedDishRecipeRoute,
  MENU_ROUTE
} from '../../constants/navigation'
import { useImageLoadFailures } from '../../hooks/use-image-load-failures'
import { ApiError } from '../../services/http'
import { createDishRecipeShare, getSharedDishRecipe } from '../../services/menu'
import { useAuthStore } from '../../stores/auth'
import { useDishContentStore } from '../../stores/dish-content'
import type { DishDetail } from '../../types/dish'
import type { DishRecipeIngredient } from '../../types/recipe'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic } from '../../utils/haptics'
import { getDisplayImageUrl, getImageCacheKey } from '../../utils/image-url'
import { replaceAppRoute } from '../../utils/navigation'
import {
  buildRecipeShareCardTitle,
  buildRecipeShareText,
  formatDurationSeconds,
  formatIngredientAmount,
  formatMinutesLabel,
  formatShareExpiryDate,
  RECIPE_DIFFICULTY_LABELS
} from '../../utils/recipe-helpers'

const authStore = useAuthStore()
const dishContentStore = useDishContentStore()
const { hasImageFailed, markImageFailed } = useImageLoadFailures()

const incomingShareToken = ref('')
const routeDishId = ref('')
const isSharedPreview = ref(false)
const dishId = ref('')
const dish = ref<DishDetail | null>(null)
const isLoading = ref(true)
const loadError = ref('')
const isShareInvalid = ref(false)
const displayServings = ref(2)
const isShoppingImportOpen = ref(false)
const shareToken = ref('')
const shareExpiresAt = ref('')
let shareTokenPromise: Promise<string> | null = null

const isSampleDish = computed(() => Boolean(dish.value?.id.startsWith('sample-')))
const pageTitle = computed(() => (dish.value ? `${dish.value.name} · 菜谱` : '菜谱做法'))
const fallbackUrl = computed(() => {
  if (isSharedPreview.value) return MENU_ROUTE
  return dishId.value ? buildDishDetailRoute(dishId.value) : MENU_ROUTE
})
const shareExpiryLabel = computed(() => formatShareExpiryDate(shareExpiresAt.value))
const canShareRecipe = computed(() => (
  authStore.sharingEnabled &&
  Boolean(dish.value?.recipe) &&
  !isSampleDish.value &&
  (isSharedPreview.value || authStore.isAuthenticated)
))

const coverImageSrc = computed(() => {
  if (!dish.value) return ''
  const firstImage = dish.value.images?.[0]
  if (firstImage?.imageUrl) return getDisplayImageUrl(firstImage.imageUrl, firstImage.id)
  if (dish.value.imageUrl) return getDisplayImageUrl(dish.value.imageUrl, dish.value.id)
  return ''
})

const coverImageKey = computed(() => {
  if (!dish.value) return ''
  return getImageCacheKey('dish-recipe-cover', dish.value.id, coverImageSrc.value)
})

const recipeScale = computed(() => {
  const base = dish.value?.recipe?.servings ?? 2
  return displayServings.value / Math.max(1, base)
})

const groupedIngredients = computed(() => {
  const list = dish.value?.recipe?.ingredients ?? []
  const groups: Array<{ title: string; items: DishRecipeIngredient[] }> = []
  for (const item of list) {
    const title = item.groupName?.trim() || ''
    const last = groups[groups.length - 1]
    if (last && last.title === title) {
      last.items.push(item)
    } else {
      groups.push({ title, items: [item] })
    }
  }
  return groups
})

let pendingEditRefresh = false

useLoad(options => {
  const routerParams = Taro.getCurrentInstance().router?.params
  const rawToken = typeof options?.shareToken === 'string'
    ? options.shareToken
    : (typeof routerParams?.shareToken === 'string' ? routerParams.shareToken : '')
  const rawDishId = typeof options?.dishId === 'string'
    ? options.dishId
    : (typeof routerParams?.dishId === 'string' ? routerParams.dishId : '')

  incomingShareToken.value = decodeRouteValue(rawToken)
  routeDishId.value = decodeRouteValue(rawDishId)
  dishId.value = incomingShareToken.value ? '' : routeDishId.value
  shareToken.value = incomingShareToken.value

  if (dishId.value) {
    const cached = dishContentStore.getCachedDish(dishId.value)
    if (cached) {
      dish.value = cached
      displayServings.value = cached.recipe?.servings ?? 2
      isLoading.value = false
    }
  }

  void initializePage()
})

function syncWechatShareMenu (enabled: boolean) {
  try {
    if (enabled) {
      void Taro.showShareMenu({ withShareTicket: true })
    } else {
      void Taro.hideShareMenu()
    }
  } catch {
    // 非微信小程序环境忽略
  }
}

watch(() => authStore.sharingEnabled, (enabled) => {
  syncWechatShareMenu(enabled)
  if (enabled && dish.value?.recipe && !isSharedPreview.value && !isSampleDish.value && authStore.accessToken) {
    void ensureShareToken()
  }
}, { immediate: true })

useDidShow(() => {
  syncWechatShareMenu(authStore.sharingEnabled)
  if (!pendingEditRefresh) return
  pendingEditRefresh = false
  if (!isSharedPreview.value && authStore.isAuthenticated && !isSampleDish.value) {
    void loadDish(true)
  }
})

useShareAppMessage(() => {
  const currentDish = dish.value
  const title = buildRecipeShareCardTitle(currentDish?.name ?? '', currentDish?.recipe?.totalMinutes)
  const imageUrl = getShareCardImageUrl()
  const readyToken = shareToken.value

  if (readyToken) {
    return {
      title,
      path: buildSharedDishRecipeRoute(readyToken, currentDish?.id),
      ...(imageUrl ? { imageUrl } : {})
    }
  }

  if (!isSharedPreview.value && currentDish?.recipe && authStore.accessToken) {
    return {
      title,
      path: MENU_ROUTE,
      ...(imageUrl ? { imageUrl } : {}),
      promise: ensureShareToken().then(token => ({
        title,
        path: token ? buildSharedDishRecipeRoute(token, currentDish?.id) : MENU_ROUTE,
        ...(imageUrl ? { imageUrl } : {})
      }))
    }
  }

  return {
    title,
    path: MENU_ROUTE,
    ...(imageUrl ? { imageUrl } : {})
  }
})

function decodeRouteValue (raw: string) {
  if (!raw) return ''
  try {
    return decodeURIComponent(raw).trim()
  } catch {
    return raw.trim()
  }
}

async function bootstrapOptionalSession () {
  try {
    await authStore.bootstrap()
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 401) {
      authStore.clearSession()
    }
  }
}

async function initializePage () {
  if (incomingShareToken.value) {
    await loadSharedRecipe()
    return
  }

  if (!dishId.value) {
    loadError.value = '缺少菜品参数'
    isLoading.value = false
    return
  }

  try {
    const allowed = await ensureMainPageAccess()
    if (!allowed) return
    await loadDish(!dish.value)
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '菜谱加载失败'
    isLoading.value = false
  }
}

async function loadCurrentRecipe (force = false) {
  if (incomingShareToken.value && (isSharedPreview.value || !dishId.value)) {
    await loadSharedRecipe()
    return
  }
  await loadDish(force)
}

async function loadSharedRecipe () {
  const token = incomingShareToken.value
  if (!token) return
  isLoading.value = !dish.value
  loadError.value = ''
  isShareInvalid.value = false
  try {
    await bootstrapOptionalSession()
    const viewerToken = authStore.isAuthenticated && authStore.hasHousehold
      ? authStore.accessToken
      : null
    const shared = await getSharedDishRecipe(token, viewerToken)

    if (shared.viewerScope === 'household') {
      // 同家庭已注册成员：直接进入正式菜谱页（含编辑、买菜清单与上次复盘提示）
      isSharedPreview.value = false
      dishId.value = shared.id
      dish.value = shared
      shareToken.value = token
      shareExpiresAt.value = shared.expiresAt
      displayServings.value = shared.recipe?.servings ?? 2
      return
    }

    isSharedPreview.value = true
    dishId.value = ''
    dish.value = shared
    shareToken.value = token
    shareExpiresAt.value = shared.expiresAt
    displayServings.value = shared.recipe?.servings ?? 2
  } catch (error) {
    // 分享令牌过期后，若同家庭成员点开旧卡片且路由带有 dishId，直接兜底打开正式菜谱页
    if (
      error instanceof ApiError &&
      error.statusCode === 410 &&
      routeDishId.value &&
      authStore.isAuthenticated &&
      authStore.hasHousehold
    ) {
      try {
        const loaded = await dishContentStore.loadDish(routeDishId.value, { force: true })
        isSharedPreview.value = false
        dishId.value = loaded.id
        dish.value = loaded
        shareToken.value = ''
        shareExpiresAt.value = ''
        displayServings.value = loaded.recipe?.servings ?? 2
        if (loaded.recipe && !isSampleDish.value && authStore.accessToken) {
          void ensureShareToken()
        }
        return
      } catch {
        // 非同家庭或菜品已下架，继续按分享失效态提示
      }
    }

    isSharedPreview.value = true
    dish.value = null
    if (error instanceof ApiError && (error.statusCode === 404 || error.statusCode === 410)) {
      isShareInvalid.value = true
      loadError.value = error.message || '分享链接已过期或菜谱已下架'
    } else {
      loadError.value = error instanceof Error ? error.message : '菜谱预览加载失败'
    }
  } finally {
    isLoading.value = false
  }
}

async function loadDish (force = false) {
  const targetId = dishId.value
  if (!targetId) return
  isLoading.value = !dish.value
  loadError.value = ''
  try {
    dish.value = await dishContentStore.loadDish(targetId, { force })
    displayServings.value = dish.value?.recipe?.servings ?? 2
    if (authStore.sharingEnabled && dish.value?.recipe && !isSampleDish.value && authStore.accessToken) {
      void ensureShareToken()
    } else {
      shareToken.value = ''
      shareExpiresAt.value = ''
    }
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 404) {
      dish.value = null
      loadError.value = '菜品可能已下架或不存在'
    } else {
      loadError.value = error instanceof Error ? error.message : '菜谱加载失败'
    }
  } finally {
    isLoading.value = false
  }
}

function ensureShareToken (): Promise<string> {
  if (shareToken.value) return Promise.resolve(shareToken.value)
  const targetDishId = dish.value?.id
  const token = authStore.accessToken
  if (!targetDishId || !dish.value?.recipe || !token || isSampleDish.value) {
    return Promise.resolve('')
  }
  if (shareTokenPromise) return shareTokenPromise

  shareTokenPromise = createDishRecipeShare(token, targetDishId)
    .then(result => {
      shareToken.value = result.shareToken
      shareExpiresAt.value = result.expiresAt
      return result.shareToken
    })
    .catch(() => '')
    .finally(() => {
      shareTokenPromise = null
    })

  return shareTokenPromise
}

function getShareCardImageUrl () {
  const candidates: string[] = []
  if (coverImageSrc.value && !hasImageFailed(coverImageKey.value)) {
    candidates.push(coverImageSrc.value)
  }
  for (const step of dish.value?.recipe?.steps ?? []) {
    if (!step.imageUrl) continue
    const resolved = getDisplayImageUrl(step.imageUrl, step.imageObjectKey || step.id)
    if (resolved) candidates.push(resolved)
  }
  return candidates.find(url => /^https?:\/\//i.test(url)) ?? ''
}

function openMenuHome () {
  triggerLightHaptic()
  void replaceAppRoute(MENU_ROUTE)
}

function openEditRecipe () {
  if (isSharedPreview.value || !dish.value || isSampleDish.value) return
  triggerLightHaptic()
  pendingEditRefresh = true
  Taro.navigateTo({ url: buildAdminRecipeEditorRoute(dish.value.id) })
}

function openCookingMode () {
  if (!dish.value) return
  triggerLightHaptic()
  if (isSharedPreview.value && incomingShareToken.value) {
    Taro.navigateTo({ url: buildSharedDishCookingRoute(incomingShareToken.value, displayServings.value) })
    return
  }
  Taro.navigateTo({ url: buildDishCookingRoute(dish.value.id, displayServings.value) })
}

function openShoppingImport () {
  if (!dish.value) return
  triggerLightHaptic()
  isShoppingImportOpen.value = true
}

function stepDisplayServings (delta: number) {
  triggerLightHaptic()
  displayServings.value = Math.min(50, Math.max(1, displayServings.value + delta))
}

function copyRecipeText () {
  if (!dish.value?.recipe) return
  triggerLightHaptic()
  const text = buildRecipeShareText(dish.value.name, dish.value.recipe, displayServings.value)
  Taro.setClipboardData({
    data: text,
    success: () => {
      Taro.showToast({ title: '已复制菜谱文本', icon: 'success' })
    }
  })
}

function copySourceUrl () {
  const url = dish.value?.recipe?.sourceUrl
  if (!url) return
  triggerLightHaptic()
  Taro.setClipboardData({
    data: url,
    success: () => {
      Taro.showToast({ title: '已复制来源链接', icon: 'success' })
    }
  })
}

function previewCoverPhoto () {
  if (!coverImageSrc.value) return
  Taro.previewImage({ current: coverImageSrc.value, urls: [coverImageSrc.value] })
}

function previewStepPhoto (imageUrl: string, cacheKey: string) {
  const resolved = getDisplayImageUrl(imageUrl, cacheKey)
  if (!resolved) return
  const allUrls = (dish.value?.recipe?.steps ?? [])
    .filter(step => Boolean(step.imageUrl))
    .map(step => getDisplayImageUrl(step.imageUrl!, step.imageObjectKey || step.id))
    .filter((url): url is string => Boolean(url))
  Taro.previewImage({ current: resolved, urls: allUrls.length > 0 ? allUrls : [resolved] })
}
</script>

<style lang="scss">
.dr-header-edit {
  display: inline-flex;
  height: 60rpx;
  flex-shrink: 0;
  align-items: center;
  gap: 6rpx;
  margin: 0 12rpx 0 0;
  padding: 0 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--surface);
  color: var(--text);
  line-height: 1;
  box-shadow: var(--card-shadow-sm);
}

.dr-header-edit__text {
  color: var(--text);
  font-size: 22rpx;
  font-weight: 700;
}

.dr-page {
  min-height: 100%;
  padding: 20rpx 28rpx calc(64rpx + env(safe-area-inset-bottom));
}

.dr-share-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 20rpx;
  padding: 20rpx 22rpx;
  border: 1rpx solid var(--border);
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 65%, var(--paper-warm) 100%);
}

.dr-share-banner__copy {
  flex: 1;
  min-width: 0;
}

.dr-share-banner__title {
  display: block;
  color: var(--text);
  font-size: 25rpx;
  font-weight: 700;
}

.dr-share-banner__desc {
  display: block;
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 21rpx;
}

.dr-share-banner__btn {
  flex-shrink: 0;
  margin: 0;
  padding: 12rpx 22rpx;
  border: 1rpx solid var(--border-strong);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--primary-strong);
  font-size: 22rpx;
  font-weight: 700;
  line-height: 1.2;
}

.dr-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
  padding: 64rpx 32rpx;
  text-align: center;
}

.dr-state__title {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 700;
}

.dr-state__desc {
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.55;
}

.dr-state__btn {
  margin-top: 8rpx;
  padding: 16rpx 36rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #ffffff;
  font-size: 25rpx;
  font-weight: 700;
  line-height: 1.2;
  box-shadow: var(--cta-shadow);
}

.dr-card {
  position: relative;
  margin-bottom: 20rpx;
  padding: 26rpx 24rpx;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
}

.dr-overview {
  display: flex;
  align-items: center;
  gap: 18rpx;
  margin-bottom: 18rpx;
}

.dr-overview__cover {
  width: 108rpx;
  height: 108rpx;
  flex-shrink: 0;
  border-radius: 18rpx;
  border: 1rpx solid var(--border-soft);
  background: var(--paper-warm);
}

.dr-overview__copy {
  flex: 1;
  min-width: 0;
}

.dr-overview__name {
  display: block;
  color: var(--text);
  font-size: 34rpx;
  font-weight: 700;
  line-height: 1.3;
}

.dr-meta-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
  margin-top: 10rpx;
}

.dr-meta-pill {
  padding: 5rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-size: 21rpx;
  font-weight: 500;
}

.dr-adjust-tip {
  display: flex;
  align-items: flex-start;
  gap: 10rpx;
  padding: 14rpx 18rpx;
  margin-bottom: 18rpx;
  border-radius: var(--radius-sm);
  background: var(--danger-bg);
  color: var(--danger);
  font-size: 23rpx;
  line-height: 1.45;
}

.dr-adjust-tip__text {
  flex: 1;
}

.dr-servings-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14rpx;
  padding: 14rpx 16rpx;
  margin-bottom: 18rpx;
  border-radius: var(--radius-sm);
  background: var(--paper);
  border: 1rpx solid var(--border-soft);
}

.dr-servings-bar__copy {
  flex: 1;
  min-width: 0;
}

.dr-servings-bar__label {
  display: block;
  color: var(--text);
  font-size: 24rpx;
  font-weight: 600;
}

.dr-servings-bar__sub {
  display: block;
  margin-top: 4rpx;
  color: var(--text-tertiary);
  font-size: 21rpx;
}

.dr-servings {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 12rpx;
  padding: 4rpx 8rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
}

.dr-servings__btn {
  width: 46rpx;
  height: 46rpx;
  margin: 0;
  padding: 0;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 26rpx;
  font-weight: 700;
  line-height: 46rpx;
  text-align: center;
}

.dr-servings__val {
  min-width: 84rpx;
  color: var(--text);
  font-size: 24rpx;
  font-weight: 600;
  text-align: center;
}

.dr-actions {
  display: flex;
  gap: 12rpx;
}

.dr-action-btn {
  display: inline-flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  margin: 0;
  padding: 18rpx 14rpx;
  border: 1rpx solid var(--border-strong);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--primary-strong);
  font-size: 24rpx;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
}

.dr-action-btn--primary {
  border-color: transparent;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #ffffff;
  box-shadow: var(--cta-shadow);
}

.dr-actions-sub {
  display: flex;
  gap: 12rpx;
  margin-top: 12rpx;
}

.dr-sub-btn {
  display: inline-flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  margin: 0;
  padding: 15rpx 16rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper);
  color: var(--text-secondary);
  font-size: 23rpx;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
}

.dr-sub-btn--share {
  border-color: var(--border);
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.dr-header-edit::after,
.dr-state__btn::after,
.dr-share-banner__btn::after,
.dr-servings__btn::after,
.dr-action-btn::after,
.dr-sub-btn::after,
.dr-source__copy::after {
  border: 0;
}

.dr-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16rpx;
}

.dr-section-head__title {
  color: var(--text);
  font-size: 29rpx;
  font-weight: 700;
}

.dr-section-head__count {
  padding: 4rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-size: 21rpx;
  font-weight: 600;
}

.dr-ing-group {
  margin-bottom: 14rpx;
}

.dr-ing-group:last-child {
  margin-bottom: 0;
}

.dr-ing-group__title {
  display: block;
  margin-bottom: 8rpx;
  color: var(--primary-strong);
  font-size: 23rpx;
  font-weight: 700;
}

.dr-ing-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16rpx;
  padding: 12rpx 0;
  border-bottom: 1rpx solid var(--border-soft);
}

.dr-ing-row:last-child {
  border-bottom: none;
}

.dr-ing-row__left {
  flex: 1;
  min-width: 0;
}

.dr-ing-row__name {
  color: var(--text);
  font-size: 26rpx;
  font-weight: 500;
}

.dr-ing-row__opt {
  color: var(--text-tertiary);
  font-size: 22rpx;
}

.dr-ing-row__note {
  display: block;
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.dr-ing-row__amount {
  flex-shrink: 0;
  color: var(--primary-strong);
  font-size: 25rpx;
  font-weight: 600;
}

.dr-step-section {
  display: inline-block;
  margin: 4rpx 0 10rpx;
  padding: 4rpx 16rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 22rpx;
  font-weight: 600;
}

.dr-step-item {
  margin-bottom: 24rpx;
  padding-bottom: 20rpx;
  border-bottom: 1rpx dashed var(--border-soft);
}

.dr-step-item:last-child {
  margin-bottom: 0;
  padding-bottom: 0;
  border-bottom: none;
}

.dr-step-item__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8rpx;
}

.dr-step-item__num {
  color: var(--primary-strong);
  font-size: 25rpx;
  font-weight: 700;
}

.dr-step-item__timer {
  padding: 4rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--green-bg);
  color: var(--accent-strong);
  font-size: 21rpx;
  font-weight: 600;
}

.dr-step-item__text {
  display: block;
  color: var(--text);
  font-size: 27rpx;
  line-height: 1.68;
}

.dr-step-item__img {
  display: block;
  width: 100%;
  height: auto;
  margin-top: 12rpx;
  border-radius: var(--radius-sm);
  border: 1rpx solid var(--border-soft);
  background: var(--paper-warm);
}

.dr-step-item__tip {
  margin-top: 12rpx;
  padding: 12rpx 16rpx;
  border-radius: var(--radius-sm);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.5;
}

.dr-notes {
  padding: 16rpx 18rpx;
  border-radius: var(--radius-sm);
  background: var(--paper-warm);
}

.dr-notes__label {
  display: block;
  margin-bottom: 6rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 600;
}

.dr-notes__text {
  color: var(--text);
  font-size: 24rpx;
  line-height: 1.58;
}

.dr-source {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.dr-source--with-notes {
  margin-top: 16rpx;
  padding-top: 14rpx;
  border-top: 1rpx dashed var(--border-soft);
}

.dr-source__text {
  flex: 1;
  overflow: hidden;
  color: var(--text-tertiary);
  font-size: 22rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dr-source__copy {
  flex-shrink: 0;
  margin: 0;
  padding: 6rpx 16rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--paper);
  color: var(--text-secondary);
  font-size: 21rpx;
  line-height: 1.3;
}

.dr-btn--pressed {
  transform: scale(0.96);
  opacity: 0.9;
}
</style>
