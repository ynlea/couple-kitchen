<template>
  <page-shell
    show-back
    immersive
    :back-title="dish?.name || '菜品详情'"
    :back-fallback-url="MENU_ROUTE"
    :compact-title-threshold="heroCompactThreshold"
  >
    <template #headerAction>
      <button
        v-if="dish && !isSampleDish && authStore.isAuthenticated"
        class="detail-header-edit"
        hover-class="detail-btn--pressed"
        aria-label="编辑菜品"
        @tap="openEditDish"
      >
        <line-icon name="edit" size="26rpx" />
        <text class="detail-header-edit__text">编辑</text>
      </button>
    </template>
    <view v-if="isDishLoading" class="detail-state detail-state--hero">
      <line-icon name="hot-dish" size="92rpx" />
      <text class="detail-state__title">菜品详情加载中</text>
    </view>

    <view v-else-if="dishError || !dish" class="detail-state detail-state--hero">
      <line-icon name="info" size="92rpx" />
      <text class="detail-state__title">这道菜暂时无法查看</text>
      <text class="detail-state__desc">{{ dishError || '菜品可能已下架或不存在' }}</text>
      <button class="detail-state__action" @tap="retryDish">重新加载</button>
    </view>

    <view v-else class="dish-detail-page">
      <!-- 顶部画廊 -->
      <view class="dish-hero">
        <swiper
          v-if="gallery.length > 0"
          class="dish-hero__swiper"
          :current="activeImageIndex"
          :circular="false"
          @change="handleSwiperChange"
        >
          <swiper-item v-for="(imageItem, index) in gallery" :key="imageItem.id">
            <image
              v-if="!hasImageFailed(getOfficialImageKey(imageItem))"
              class="dish-hero__image"
              :src="getOfficialImageSrc(imageItem)"
              mode="aspectFill"
              :aria-label="`预览第 ${index + 1} 张菜品图片`"
              role="button"
              @tap="previewGallery(index)"
              @error="markImageFailed(getOfficialImageKey(imageItem))"
            />
            <view v-else class="dish-hero__empty">
              <line-icon name="photo-frame" size="88rpx" />
              <text>图片暂时无法显示</text>
            </view>
          </swiper-item>
        </swiper>
        <view v-else class="dish-hero__empty">
          <line-icon name="photo-frame" size="96rpx" />
          <text>还没有上传菜品图片</text>
        </view>
        <text v-if="gallery.length > 1" class="dish-hero__counter">{{ activeImageIndex + 1 }} / {{ gallery.length }}</text>
      </view>

      <!-- 缩略图条 -->
      <scroll-view v-if="gallery.length > 1" class="dish-thumbnails" :scroll-x="true" :show-scrollbar="false">
        <view class="dish-thumbnails__row">
          <view
            v-for="(imageItem, index) in gallery"
            :key="imageItem.id"
            class="dish-thumbnail"
            :class="{ 'dish-thumbnail--active': index === activeImageIndex }"
            :aria-label="`查看第 ${index + 1} 张菜品图片`"
            :aria-selected="index === activeImageIndex"
            role="button"
            @tap="selectGalleryIndex(index)"
          >
            <image
              v-if="!hasImageFailed(getOfficialImageKey(imageItem))"
              class="dish-thumbnail__image"
              :src="getOfficialImageSrc(imageItem)"
              mode="aspectFill"
              @error="markImageFailed(getOfficialImageKey(imageItem))"
            />
            <line-icon v-else name="photo-frame" size="42rpx" />
          </view>
        </view>
      </scroll-view>

      <!-- 菜品介绍卡 -->
      <view class="dish-intro journal-card">
        <view class="washi-strip" />
        <line-icon class="dish-intro__flower" name="deco-dish" size="108rpx" />
        <line-icon class="dish-intro__petal" name="deco-petal" size="36rpx" />

        <view class="dish-intro__head">
          <text class="dish-intro__name">{{ dish.name }}</text>
          <text v-if="dishCount > 0" class="dish-intro__in-cart">已选 {{ dishCount }} 份</text>
        </view>
        <view v-if="dish.tags.length > 0" class="dish-intro__tags">
          <text v-for="tag in dish.tags" :key="tag" class="dish-intro__tag">{{ tag }}</text>
        </view>
        <text class="dish-intro__description">{{ dish.description || '还没有添加菜品介绍' }}</text>
      </view>

      <!-- 真实菜谱卡 -->
      <view v-if="!isSampleDish && dish.recipe" class="recipe-section journal-card">
        <view class="washi-strip" />
        <view class="recipe-section__head">
          <view class="recipe-section__title-row">
            <line-icon name="kitchen" size="38rpx" />
            <text class="recipe-section__title">菜谱做法</text>
          </view>
          <button
            v-if="authStore.isAuthenticated"
            class="recipe-section__edit"
            hover-class="detail-btn--pressed"
            @tap="openEditRecipe"
          >
            <line-icon name="edit" size="24rpx" />
            <text>编辑菜谱</text>
          </button>
        </view>

        <!-- 上次需调整评价轻量提示 -->
        <view v-if="dish.latestAdjustReview" class="recipe-adjust-tip">
          <line-icon name="info" size="28rpx" />
          <text class="recipe-adjust-tip__text">上次复盘提示：{{ dish.latestAdjustReview.note }}</text>
        </view>

        <!-- 菜谱元信息与份数缩放 -->
        <view class="recipe-meta-row">
          <view class="recipe-meta-pills">
            <text v-if="dish.recipe.totalMinutes" class="recipe-meta-pill">
              约 {{ formatMinutesLabel(dish.recipe.totalMinutes) }}
            </text>
            <text v-if="dish.recipe.difficulty" class="recipe-meta-pill">
              难度 {{ RECIPE_DIFFICULTY_LABELS[dish.recipe.difficulty] }}
            </text>
          </view>
          <view class="recipe-servings">
            <button class="recipe-servings__btn" @tap="stepDisplayServings(-1)">-</button>
            <text class="recipe-servings__val">{{ displayServings }} 人份</text>
            <button class="recipe-servings__btn" @tap="stepDisplayServings(1)">+</button>
          </view>
        </view>

        <!-- 快捷操作条：开始做菜 / 加入买菜清单 / 复制做法 -->
        <view class="recipe-actions">
          <button
            class="recipe-action-btn recipe-action-btn--primary"
            hover-class="detail-btn--pressed"
            @tap="openCookingMode"
          >
            <line-icon name="kitchen" size="28rpx" />
            <text>开始做菜</text>
          </button>
          <button
            v-if="dish.recipe.ingredients.length > 0"
            class="recipe-action-btn"
            hover-class="detail-btn--pressed"
            @tap="openShoppingImport"
          >
            <line-icon name="cart" size="26rpx" />
            <text>加入买菜清单</text>
          </button>
          <button
            class="recipe-action-btn recipe-action-btn--ghost"
            hover-class="detail-btn--pressed"
            @tap="copyRecipeText"
          >
            <text>复制</text>
          </button>
        </view>

        <!-- 食材列表 -->
        <view v-if="groupedIngredients.length > 0" class="recipe-block">
          <text class="recipe-block__heading">食材用料</text>
          <view v-for="group in groupedIngredients" :key="group.title || '__default'" class="recipe-ing-group">
            <text v-if="group.title" class="recipe-ing-group__title">{{ group.title }}</text>
            <view v-for="ing in group.items" :key="ing.id" class="recipe-ing-row">
              <view class="recipe-ing-row__left">
                <text class="recipe-ing-row__name">
                  {{ ing.name }}<text v-if="ing.isOptional" class="recipe-ing-row__opt">（可选）</text>
                </text>
                <text v-if="ing.prepNote" class="recipe-ing-row__note">{{ ing.prepNote }}</text>
              </view>
              <text class="recipe-ing-row__amount">{{ formatIngredientAmount(ing, recipeScale) || '适量' }}</text>
            </view>
          </view>
        </view>

        <!-- 烹饪步骤 -->
        <view v-if="dish.recipe.steps.length > 0" class="recipe-block">
          <text class="recipe-block__heading">做法步骤</text>
          <view v-for="(step, idx) in dish.recipe.steps" :key="step.id" class="recipe-step-item">
            <text
              v-if="step.sectionName && (idx === 0 || dish.recipe.steps[idx - 1].sectionName !== step.sectionName)"
              class="recipe-step-section"
            >
              {{ step.sectionName }}
            </text>
            <view class="recipe-step-item__head">
              <text class="recipe-step-item__num">步骤 {{ idx + 1 }}</text>
              <text v-if="step.durationSeconds" class="recipe-step-item__timer">
                ⏱ {{ formatDurationSeconds(step.durationSeconds) }}
              </text>
            </view>
            <text class="recipe-step-item__text">{{ step.instruction }}</text>
            <image
              v-if="step.imageUrl"
              class="recipe-step-item__img"
              :src="getDisplayImageUrl(step.imageUrl, step.imageObjectKey || step.id)"
              mode="aspectFill"
              @tap="previewStepPhoto(step.imageUrl, step.imageObjectKey || step.id)"
            />
            <view v-if="step.tip" class="recipe-step-item__tip">
              <text>小贴士：{{ step.tip }}</text>
            </view>
          </view>
        </view>

        <!-- 整体备注与来源 -->
        <view v-if="dish.recipe.notes" class="recipe-notes">
          <text class="recipe-notes__label">整体备注</text>
          <text class="recipe-notes__text">{{ dish.recipe.notes }}</text>
        </view>

        <view v-if="dish.recipe.sourceName || dish.recipe.sourceUrl" class="recipe-source">
          <text class="recipe-source__text">
            来源：{{ dish.recipe.sourceName || dish.recipe.sourceUrl }}
          </text>
          <button
            v-if="dish.recipe.sourceUrl"
            class="recipe-source__copy"
            @tap="copySourceUrl"
          >
            复制链接
          </button>
        </view>
      </view>

      <!-- 未写菜谱时的轻引导 -->
      <view v-else-if="!isSampleDish && authStore.isAuthenticated" class="recipe-empty journal-card">
        <view class="washi-strip" />
        <view class="recipe-empty__body">
          <view class="recipe-empty__head">
            <line-icon name="note" size="34rpx" />
            <text class="recipe-empty__title">还没有记录这道菜的做法</text>
          </view>
          <text class="recipe-empty__desc">补充食材和步骤后，就能一键生成买菜清单和进入烹饪模式</text>
        </view>
        <button class="recipe-empty__btn" hover-class="detail-btn--pressed" @tap="openEditRecipe">
          添加菜谱
        </button>
      </view>

      <!-- 游客示例做法 -->
      <view v-else-if="isSampleDish && sampleDetailInfo" class="sample-recipe journal-card">
        <view class="washi-strip" />
        <view class="sample-recipe__head">
          <line-icon name="note" size="36rpx" />
          <text class="sample-recipe__title">示例做法</text>
        </view>
        <view class="sample-recipe__steps">
          <text
            v-for="(step, index) in sampleDetailInfo.steps"
            :key="step"
            class="sample-recipe__step"
          >
            {{ index + 1 }}. {{ step }}
          </text>
        </view>
        <text class="sample-recipe__tips">小贴士：{{ sampleDetailInfo.tips }}</text>
      </view>

      <!-- 历史评价与好评分布卡 -->
      <view class="review-section journal-card">
        <view class="washi-strip" />
        <view class="review-section__head">
          <view class="review-section__heading-copy">
            <line-icon name="deco-rating" size="44rpx" />
            <view>
              <text class="review-section__title">历史评价</text>
              <text v-if="reviewSummary" class="review-section__total">
                共 {{ reviewSummary.summary.total }} 条记录
                <template v-if="reviewSummary.summary.total > 0"> · 喜欢率 {{ likePercent }}%</template>
              </text>
            </view>
          </view>
          <view
            v-if="reviewSummary && reviewSummary.summary.total > 0"
            class="review-section__all"
            aria-label="查看全部历史评价"
            role="button"
            @tap="openAllReviews()"
          >
            <text>全部评价</text>
            <line-icon name="arrow-right" size="26rpx" />
          </view>
        </view>

        <!-- 比例进度条 -->
        <view v-if="reviewSummary && reviewSummary.summary.total > 0" class="review-ratio-bar">
          <view
            v-if="ratingRatios.like > 0"
            class="review-ratio-bar__seg review-ratio-bar__seg--like"
            :style="{ width: `${ratingRatios.like}%` }"
          />
          <view
            v-if="ratingRatios.normal > 0"
            class="review-ratio-bar__seg review-ratio-bar__seg--normal"
            :style="{ width: `${ratingRatios.normal}%` }"
          />
          <view
            v-if="ratingRatios.adjust > 0"
            class="review-ratio-bar__seg review-ratio-bar__seg--adjust"
            :style="{ width: `${ratingRatios.adjust}%` }"
          />
        </view>

        <view v-if="reviewSummary" class="review-stats">
          <view
            v-for="item in ratingStats"
            :key="item.rating"
            class="review-stat"
            hover-class="review-stat--pressed"
            :aria-label="`${item.label} ${item.count} 条，查看对应评价`"
            role="button"
            @tap="openAllReviews(item.rating)"
          >
            <line-icon :name="getRatingIcon(item.rating)" size="38rpx" />
            <text class="review-stat__count">{{ item.count }}</text>
            <text class="review-stat__label">{{ item.label }}</text>
          </view>
        </view>

        <view v-if="isSampleDish" class="review-state review-state--empty">
          <line-icon name="deco-cluster" size="78rpx" />
          <text>登录后可以看到你们的真实评价</text>
        </view>
        <view v-else-if="isReviewLoading" class="review-state">
          <text>正在加载最近评价…</text>
        </view>
        <view v-else-if="reviewError" class="review-state">
          <line-icon name="info" size="52rpx" />
          <text>{{ reviewError }}</text>
          <button class="review-state__action" @tap="retryReviewSummary">重试</button>
        </view>
        <view v-else-if="reviewSummary && reviewSummary.recent.length > 0" class="review-list">
          <dish-review-item
            v-for="review in reviewSummary.recent"
            :key="review.id"
            :review="review"
            @preview="previewReviewPhoto"
          />
        </view>
        <view v-else class="review-state review-state--empty">
          <line-icon name="deco-cluster" size="78rpx" />
          <text>还没有这道菜的评价，做完记得来写一句</text>
        </view>
      </view>
    </view>

    <!-- 底部常驻加菜与菜篮直达栏 -->
    <template v-if="dish" #floating>
      <view class="detail-cart-action">
        <view class="detail-stepper">
          <view
            class="detail-stepper__button"
            :class="{ 'detail-stepper__button--disabled': dishCount <= 0 }"
            aria-label="减少一份"
            :aria-disabled="dishCount <= 0"
            role="button"
            @tap="decreaseDish"
          >
            <line-icon name="quantity-minus-deco" size="54rpx" />
          </view>
          <text class="detail-stepper__count" :aria-label="`当前数量 ${dishCount}`">{{ dishCount }}</text>
          <view class="detail-stepper__button" aria-label="增加一份" role="button" @tap="addDish">
            <line-icon name="quantity-add-deco" size="54rpx" />
          </view>
        </view>

        <button
          v-if="cartStore.totalCount > 0 && !isSampleDish"
          class="detail-cart-action__basket"
          hover-class="detail-btn--pressed"
          @tap="goToMenuBasket"
        >
          <line-icon name="cart" size="28rpx" />
          <text>菜篮({{ cartStore.totalCount }})</text>
        </button>

        <button
          class="detail-cart-action__button"
          hover-class="detail-btn--pressed"
          @tap="addDish"
        >
          {{ dishCount > 0 ? '再加一份' : '加入菜篮' }}
        </button>
      </view>

      <shopping-import-sheet
        :open="isShoppingImportOpen"
        :dish-id="dish?.id"
        :servings="displayServings"
        @close="isShoppingImportOpen = false"
      />
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import ShoppingImportSheet from '../../components/shopping-import-sheet/index.vue'
import { DISH_REVIEW_RATING_LABELS } from '../../constants/dish-reviews'
import type { IconName } from '../../constants/icons'
import {
  buildAdminDishEditorRoute,
  buildAdminRecipeEditorRoute,
  buildDishCookingRoute,
  buildDishReviewsRoute,
  MENU_ROUTE
} from '../../constants/navigation'
import { SAMPLE_DISH_DETAILS, SAMPLE_MENU_CATEGORIES, type SampleDishDetailInfo } from '../../constants/sample-menu'
import { useImageLoadFailures } from '../../hooks/use-image-load-failures'
import { ApiError } from '../../services/http'
import { useAuthStore } from '../../stores/auth'
import { useCartStore } from '../../stores/cart'
import { useDishContentStore } from '../../stores/dish-content'
import type { DishDetail, DishImage } from '../../types/dish'
import type { DishReview, DishReviewRating, DishReviewSummary } from '../../types/dish-review'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic } from '../../utils/haptics'
import { getDisplayImageUrl, getImageCacheKey } from '../../utils/image-url'
import { switchPrimaryTab } from '../../utils/navigation'
import { requireLogin } from '../../utils/require-login'
import {
  buildRecipeShareText,
  formatDurationSeconds,
  formatIngredientAmount,
  formatMinutesLabel,
  RECIPE_DIFFICULTY_LABELS
} from '../../utils/recipe-helpers'
import type { DishRecipeIngredient } from '../../types/recipe'
import DishReviewItem from '../components/dish-review-item.vue'

const cartStore = useCartStore()
const authStore = useAuthStore()
const dishContentStore = useDishContentStore()
const { hasImageFailed, markImageFailed } = useImageLoadFailures()

const dishId = getDishIdFromRoute()
const dish = ref<DishDetail | null>(dishId ? dishContentStore.getCachedDish(dishId) : null)
const reviewSummary = ref<DishReviewSummary | null>(dishId ? dishContentStore.getCachedSummary(dishId, 3) : null)
const isDishLoading = ref(Boolean(dishId) && !dish.value)
const isReviewLoading = ref(Boolean(dishId) && !reviewSummary.value)
const dishError = ref('')
const reviewError = ref('')
const activeImageIndex = ref(0)
const displayServings = ref(2)
const isShoppingImportOpen = ref(false)

const isSampleDish = computed(() => Boolean(dish.value?.id.startsWith('sample-')))
const sampleDetailInfo = computed<SampleDishDetailInfo | null>(() => {
  return isSampleDish.value && dish.value ? SAMPLE_DISH_DETAILS[dish.value.id] ?? null : null
})
const heroCompactThreshold = getHeroCompactThreshold()

const gallery = computed<DishImage[]>(() => {
  if (!dish.value) return []
  const images = dish.value.images
    .filter(imageItem => Boolean(imageItem.imageUrl?.trim()))
    .slice()
    .sort((left, right) => left.sortOrder - right.sortOrder)
    .slice(0, 6)

  if (images.length > 0 || !dish.value.imageUrl) return images
  return [{ id: `cover-${dish.value.id}`, imageUrl: dish.value.imageUrl, sortOrder: 0 }]
})

const dishCount = computed(() => dish.value ? cartStore.countMap[dish.value.id] ?? 0 : 0)
const ratingStats = computed(() => {
  const summary = reviewSummary.value?.summary
  return (['like', 'normal', 'adjust'] as DishReviewRating[]).map(rating => ({
    rating,
    label: DISH_REVIEW_RATING_LABELS[rating],
    count: summary?.[rating] ?? 0
  }))
})

const ratingRatios = computed(() => {
  const summary = reviewSummary.value?.summary
  const total = summary?.total ?? 0
  if (total <= 0) return { like: 0, normal: 0, adjust: 0 }
  return {
    like: Math.round(((summary?.like ?? 0) / total) * 100),
    normal: Math.round(((summary?.normal ?? 0) / total) * 100),
    adjust: Math.round(((summary?.adjust ?? 0) / total) * 100)
  }
})

const likePercent = computed(() => ratingRatios.value.like)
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

void initializePage()

useDidShow(() => {
  if (!pendingEditRefresh) return
  pendingEditRefresh = false
  if (authStore.isAuthenticated && !isSampleDish.value) {
    void loadDish(true)
  }
})

function openEditDish () {
  if (!dish.value || isSampleDish.value) return
  triggerLightHaptic()
  pendingEditRefresh = true
  Taro.navigateTo({ url: buildAdminDishEditorRoute({ dishId: dish.value.id }) })
}

function openEditRecipe () {
  if (!dish.value || isSampleDish.value) return
  triggerLightHaptic()
  pendingEditRefresh = true
  Taro.navigateTo({ url: buildAdminRecipeEditorRoute(dish.value.id) })
}

function openCookingMode () {
  if (!dish.value || isSampleDish.value) return
  triggerLightHaptic()
  Taro.navigateTo({ url: buildDishCookingRoute(dish.value.id, displayServings.value) })
}

function openShoppingImport () {
  if (!dish.value || isSampleDish.value) return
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

function previewStepPhoto (imageUrl: string, cacheKey: string) {
  const resolved = getDisplayImageUrl(imageUrl, cacheKey)
  if (!resolved) return
  Taro.previewImage({ current: resolved, urls: [resolved] })
}

async function initializePage () {
  if (!dishId) {
    dishError.value = '菜品参数无效'
    isDishLoading.value = false
    isReviewLoading.value = false
    return
  }

  try {
    const allowed = await ensureMainPageAccess({ allowGuest: true })
    if (!allowed) return

    if (!authStore.isAuthenticated) {
      loadSampleDish()
      return
    }

    void loadDish()
    void loadReviewSummary()
  } catch (error) {
    const message = error instanceof Error ? error.message : '访问状态校验失败'
    dishError.value = message
    reviewError.value = message
    isDishLoading.value = false
    isReviewLoading.value = false
  }
}

async function loadDish (force = false) {
  if (!dishId) return
  isDishLoading.value = !dish.value
  dishError.value = ''
  try {
    dish.value = await dishContentStore.loadDish(dishId, { force })
    displayServings.value = dish.value?.recipe?.servings ?? 2
    activeImageIndex.value = 0
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 404) dish.value = null
    dishError.value = getDishErrorMessage(error)
  } finally {
    isDishLoading.value = false
  }
}

async function loadReviewSummary (force = false) {
  if (!dishId) return
  isReviewLoading.value = !reviewSummary.value
  reviewError.value = ''
  try {
    reviewSummary.value = await dishContentStore.loadSummary(dishId, 3, { force })
  } catch (error) {
    reviewError.value = error instanceof Error ? error.message : '评价加载失败'
  } finally {
    isReviewLoading.value = false
  }
}

function retryDish () {
  if (isSampleDish.value) {
    loadSampleDish()
    return
  }
  void loadDish(true)
}

function loadSampleDish () {
  if (!dishId) return
  const category = SAMPLE_MENU_CATEGORIES.find(item => item.dishes.some(dishItem => dishItem.id === dishId))
  const sampleDish = category?.dishes.find(dishItem => dishItem.id === dishId)
  if (!sampleDish) {
    dishError.value = '示例菜品不存在'
    isDishLoading.value = false
    isReviewLoading.value = false
    return
  }

  dish.value = { ...sampleDish, images: [] }
  reviewSummary.value = null
  isDishLoading.value = false
  isReviewLoading.value = false
}

function retryReviewSummary () {
  void loadReviewSummary(true)
}

function getDishIdFromRoute () {
  const value = Taro.getCurrentInstance().router?.params?.dishId
  return typeof value === 'string' ? value.trim() : ''
}

function getHeroCompactThreshold () {
  try {
    return Taro.getSystemInfoSync().windowWidth * 0.74
  } catch {
    return 280
  }
}

function getDishErrorMessage (error: unknown) {
  if (error instanceof ApiError && error.statusCode === 404) {
    return '菜品可能已下架或不存在'
  }
  return error instanceof Error ? error.message : '菜品加载失败'
}

function handleSwiperChange (event: { detail?: { current?: number } }) {
  const current = event.detail?.current
  if (typeof current === 'number') activeImageIndex.value = current
}

function selectGalleryIndex (index: number) {
  triggerLightHaptic()
  activeImageIndex.value = index
}

function getOfficialImageKey (imageItem: DishImage) {
  return getImageCacheKey('dish-image', imageItem.id, imageItem.imageUrl)
}

function getOfficialImageSrc (imageItem: DishImage) {
  return getDisplayImageUrl(imageItem.imageUrl, imageItem.id)
}

function previewGallery (index: number) {
  const urls = gallery.value.map(getOfficialImageSrc).filter(Boolean)
  if (urls.length === 0) return
  Taro.previewImage({ current: urls[index] ?? urls[0], urls })
}

function previewReviewPhoto (review: DishReview) {
  if (!review.photoUrl || !reviewSummary.value) return
  const urls = reviewSummary.value.recent
    .map(item => getDisplayImageUrl(item.photoUrl, item.updatedAt || item.id))
    .filter(Boolean)
  Taro.previewImage({ current: getDisplayImageUrl(review.photoUrl, review.updatedAt || review.id), urls })
}

function openAllReviews (rating?: DishReviewRating) {
  if (!dish.value) return
  triggerLightHaptic()
  if (isSampleDish.value) {
    void requireLogin('查看评价')
    return
  }
  Taro.navigateTo({ url: buildDishReviewsRoute(dish.value.id, rating) })
}

function getRatingIcon (rating: DishReviewRating): IconName {
  if (rating === 'like') return 'heart'
  if (rating === 'normal') return 'star'
  return 'edit'
}

async function addDish () {
  if (!dish.value) return
  triggerLightHaptic()
  const wasGuest = !authStore.isAuthenticated
  if (wasGuest && !(await requireLogin('点单'))) return
  if (wasGuest) return
  cartStore.addDish(dish.value)
}

function decreaseDish () {
  if (dish.value && dishCount.value > 0) {
    triggerLightHaptic()
    cartStore.changeQuantity(dish.value.id, -1)
  }
}

function goToMenuBasket () {
  triggerLightHaptic()
  void switchPrimaryTab(MENU_ROUTE)
}
</script>

<style lang="scss">
.detail-state {
  display: flex;
  min-height: 62vh;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14rpx;
  padding: 40rpx 36rpx;
  text-align: center;
}

.detail-state--hero {
  padding-top: 200rpx;
}

.detail-state__title {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 700;
}

.detail-state__desc {
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.5;
}

.detail-state__action {
  display: flex;
  height: 70rpx;
  align-items: center;
  justify-content: center;
  margin-top: 8rpx;
  padding: 0 36rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 24rpx;
  font-weight: 700;
  line-height: 1;
}

.detail-header-edit {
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

.detail-header-edit__text {
  color: var(--text);
  font-size: 21rpx;
  font-weight: 700;
}

.detail-header-edit::after,
.detail-state__action::after,
.review-state__action::after,
.detail-cart-action__basket::after,
.detail-cart-action__button::after {
  border: 0;
}

.dish-detail-page {
  min-height: 100%;
  padding-bottom: calc(180rpx + env(safe-area-inset-bottom));
  background: var(--bg);
}

.dish-hero {
  position: relative;
  width: 100%;
  height: 600rpx;
  overflow: hidden;
  background: var(--paper-warm);
}

.dish-hero__swiper,
.dish-hero__image {
  width: 100%;
  height: 100%;
}

.dish-hero__empty {
  display: flex;
  width: 100%;
  height: 100%;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14rpx;
  color: var(--text-tertiary);
  font-size: 24rpx;
}

.dish-hero__counter {
  position: absolute;
  right: 24rpx;
  bottom: 48rpx;
  padding: 6rpx 16rpx;
  border-radius: var(--radius-pill);
  background: var(--overlay-strong);
  color: #fff;
  font-family: var(--font-num);
  font-size: 21rpx;
  font-weight: 600;
}

.dish-thumbnails {
  margin: 16rpx 28rpx 0;
  white-space: nowrap;
}

.dish-thumbnails__row {
  display: inline-flex;
  gap: 12rpx;
  padding: 4rpx 0;
}

.dish-thumbnail {
  display: flex;
  width: 104rpx;
  height: 104rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 2rpx solid transparent;
  border-radius: 16rpx;
  background: var(--card);
  opacity: 0.72;
}

.dish-thumbnail--active {
  border-color: var(--primary);
  opacity: 1;
  box-shadow: var(--card-shadow-sm);
}

.dish-thumbnail__image {
  width: 100%;
  height: 100%;
}

.dish-intro {
  position: relative;
  z-index: 3;
  margin: -28rpx 28rpx 20rpx;
  padding: 28rpx 26rpx 26rpx;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
  box-shadow: var(--card-shadow);
}

.dish-intro__flower {
  position: absolute;
  right: -12rpx;
  bottom: -14rpx;
  opacity: 0.22;
  pointer-events: none;
}

.dish-intro__petal {
  position: absolute;
  top: 20rpx;
  right: 22rpx;
  opacity: 0.75;
  pointer-events: none;
}

.dish-intro__head {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding-right: 48rpx;
}

.dish-intro__name {
  color: var(--text);
  font-size: 36rpx;
  font-weight: 700;
  line-height: 1.3;
}

.dish-intro__in-cart {
  flex-shrink: 0;
  padding: 4rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 20rpx;
  font-weight: 700;
}

.dish-intro__tags {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 14rpx;
}

.dish-intro__tag {
  padding: 5rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--primary-strong);
  font-size: 21rpx;
  font-weight: 600;
}

.dish-intro__description {
  position: relative;
  z-index: 2;
  display: block;
  margin-top: 16rpx;
  color: var(--text-secondary);
  font-size: 25rpx;
  line-height: 1.65;
}

.sample-recipe {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  margin: 0 28rpx 20rpx;
  padding: 24rpx 26rpx;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
}

.sample-recipe__head {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.sample-recipe__title {
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
}

.sample-recipe__steps {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.sample-recipe__step {
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.55;
}

.sample-recipe__tips {
  position: relative;
  z-index: 2;
  padding: 14rpx 16rpx;
  border-radius: 14rpx;
  background: var(--paper-warm);
  color: var(--primary-strong);
  font-size: 22rpx;
  line-height: 1.5;
}

/* 历史评价区 */
.review-section {
  position: relative;
  margin: 0 28rpx;
  padding: 26rpx 24rpx;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
}

.review-section__head {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14rpx;
}

.review-section__heading-copy {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.review-section__title {
  display: block;
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.review-section__total {
  display: block;
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-family: var(--font-num);
  font-size: 21rpx;
}

.review-section__all {
  display: inline-flex;
  align-items: center;
  gap: 4rpx;
  padding: 8rpx 16rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 21rpx;
  font-weight: 700;
}

.review-ratio-bar {
  position: relative;
  z-index: 2;
  display: flex;
  height: 12rpx;
  gap: 4rpx;
  margin-top: 18rpx;
  overflow: hidden;
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
}

.review-ratio-bar__seg {
  height: 100%;
  border-radius: var(--radius-pill);
}

.review-ratio-bar__seg--like {
  background: linear-gradient(90deg, var(--cta-from), var(--cta-to));
}

.review-ratio-bar__seg--normal {
  background: var(--primary-light);
}

.review-ratio-bar__seg--adjust {
  background: var(--accent);
}

.review-stats {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12rpx;
  margin-top: 16rpx;
}

.review-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
  padding: 16rpx 10rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 18rpx;
  background: var(--paper);
  text-align: center;
}

.review-stat--pressed {
  transform: scale(0.97);
  background: var(--primary-bg);
}

.review-stat__count {
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 30rpx;
  font-weight: 700;
  line-height: 1.1;
}

.review-stat__label {
  color: var(--text-secondary);
  font-size: 21rpx;
}

.review-list {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  margin-top: 20rpx;
}

.review-state {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  padding: 40rpx 20rpx 24rpx;
  color: var(--text-tertiary);
  font-size: 23rpx;
  text-align: center;
}

.review-state__action {
  height: 58rpx;
  padding: 0 28rpx;
  border: 1rpx solid var(--border-strong);
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 22rpx;
  font-weight: 700;
  line-height: 56rpx;
}

/* 底部常驻加菜栏 */
.detail-cart-action {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 40;
  display: flex;
  align-items: center;
  gap: 14rpx;
  padding: 18rpx 28rpx calc(20rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--border-soft);
  background: var(--surface);
  backdrop-filter: blur(14rpx);
  -webkit-backdrop-filter: blur(14rpx);
  box-shadow: var(--shadow-lg);
}

.detail-stepper {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 6rpx 10rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
}

.detail-stepper__button {
  display: flex;
  align-items: center;
  justify-content: center;
}

.detail-stepper__button--disabled {
  opacity: 0.35;
}

.detail-stepper__count {
  min-width: 44rpx;
  color: var(--text);
  font-family: var(--font-num);
  font-size: 30rpx;
  font-weight: 700;
  text-align: center;
}

.detail-cart-action__basket {
  display: flex;
  height: 78rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  margin: 0;
  padding: 0 22rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 23rpx;
  font-weight: 700;
  line-height: 1;
}

.detail-cart-action__button {
  display: flex;
  height: 78rpx;
  flex: 1;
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

.detail-btn--pressed {
  transform: scale(0.96);
  opacity: 0.92;
}

.recipe-section,
.recipe-empty {
  position: relative;
  margin: 0 28rpx 20rpx;
  padding: 26rpx 24rpx;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
}

.recipe-section__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 18rpx;
}

.recipe-section__title-row {
  display: flex;
  align-items: center;
  gap: 10rpx;
  color: var(--primary);
}

.recipe-section__title {
  color: var(--text);
  font-size: 31rpx;
  font-weight: 700;
}

.recipe-section__edit {
  display: inline-flex;
  align-items: center;
  gap: 6rpx;
  margin: 0;
  padding: 8rpx 18rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--paper);
  color: var(--primary-strong);
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.3;
}

.recipe-adjust-tip {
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

.recipe-adjust-tip__text {
  flex: 1;
}

.recipe-meta-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-bottom: 18rpx;
}

.recipe-meta-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.recipe-meta-pill {
  padding: 6rpx 16rpx;
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 500;
}

.recipe-servings {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 12rpx;
  margin-left: auto;
  padding: 4rpx 8rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper);
}

.recipe-servings__btn {
  width: 44rpx;
  height: 44rpx;
  margin: 0;
  padding: 0;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 26rpx;
  font-weight: 700;
  line-height: 44rpx;
  text-align: center;
}

.recipe-servings__val {
  min-width: 82rpx;
  color: var(--text);
  font-size: 23rpx;
  font-weight: 600;
  text-align: center;
}

.recipe-actions {
  display: flex;
  gap: 12rpx;
  margin-bottom: 24rpx;
}

.recipe-action-btn {
  display: inline-flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  margin: 0;
  padding: 16rpx 14rpx;
  border: 1rpx solid var(--border-strong);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--primary-strong);
  font-size: 24rpx;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
}

.recipe-action-btn--primary {
  border-color: transparent;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #ffffff;
  box-shadow: var(--cta-shadow);
}

.recipe-action-btn--ghost {
  flex: 0 0 auto;
  padding: 16rpx 22rpx;
  border-color: var(--border-soft);
  color: var(--text-secondary);
}

.recipe-block {
  margin-top: 20rpx;
  padding-top: 18rpx;
  border-top: 1rpx dashed var(--border-soft);
}

.recipe-block__heading {
  display: block;
  margin-bottom: 14rpx;
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
}

.recipe-ing-group {
  margin-bottom: 12rpx;
}

.recipe-ing-group__title {
  display: block;
  margin-bottom: 8rpx;
  color: var(--primary-strong);
  font-size: 23rpx;
  font-weight: 600;
}

.recipe-ing-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16rpx;
  padding: 12rpx 0;
  border-bottom: 1rpx solid var(--border-soft);
}

.recipe-ing-row:last-child {
  border-bottom: none;
}

.recipe-ing-row__left {
  flex: 1;
  min-width: 0;
}

.recipe-ing-row__name {
  color: var(--text);
  font-size: 26rpx;
  font-weight: 500;
}

.recipe-ing-row__opt {
  color: var(--text-tertiary);
  font-size: 22rpx;
}

.recipe-ing-row__note {
  display: block;
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.recipe-ing-row__amount {
  flex-shrink: 0;
  color: var(--primary-strong);
  font-size: 25rpx;
  font-weight: 600;
}

.recipe-step-section {
  display: inline-block;
  margin: 8rpx 0 10rpx;
  padding: 4rpx 16rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 22rpx;
  font-weight: 600;
}

.recipe-step-item {
  margin-bottom: 22rpx;
}

.recipe-step-item:last-child {
  margin-bottom: 0;
}

.recipe-step-item__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8rpx;
}

.recipe-step-item__num {
  color: var(--primary-strong);
  font-size: 25rpx;
  font-weight: 700;
}

.recipe-step-item__timer {
  padding: 4rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--green-bg);
  color: var(--accent-strong);
  font-size: 21rpx;
  font-weight: 600;
}

.recipe-step-item__text {
  display: block;
  color: var(--text);
  font-size: 26rpx;
  line-height: 1.65;
}

.recipe-step-item__img {
  width: 100%;
  height: 320rpx;
  margin-top: 12rpx;
  border-radius: var(--radius-sm);
  border: 1rpx solid var(--border-soft);
}

.recipe-step-item__tip {
  margin-top: 10rpx;
  padding: 12rpx 16rpx;
  border-radius: var(--radius-sm);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.5;
}

.recipe-notes {
  margin-top: 20rpx;
  padding: 16rpx 18rpx;
  border-radius: var(--radius-sm);
  background: var(--paper-warm);
}

.recipe-notes__label {
  display: block;
  margin-bottom: 6rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 600;
}

.recipe-notes__text {
  color: var(--text);
  font-size: 24rpx;
  line-height: 1.55;
}

.recipe-source {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-top: 16rpx;
  padding-top: 14rpx;
  border-top: 1rpx dashed var(--border-soft);
}

.recipe-source__text {
  flex: 1;
  overflow: hidden;
  color: var(--text-tertiary);
  font-size: 22rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.recipe-source__copy {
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

.recipe-empty {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
}

.recipe-empty__body {
  flex: 1;
  min-width: 0;
}

.recipe-empty__head {
  display: flex;
  align-items: center;
  gap: 8rpx;
  color: var(--primary);
}

.recipe-empty__title {
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
}

.recipe-empty__desc {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.45;
}

.recipe-empty__btn {
  flex-shrink: 0;
  margin: 0;
  padding: 14rpx 24rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #ffffff;
  font-size: 24rpx;
  font-weight: 600;
  line-height: 1.2;
}
</style>
