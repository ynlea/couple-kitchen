<template>
  <page-shell
    show-back
    :back-title="pageTitle"
    :back-fallback-url="backFallbackUrl"
    :scrollable="false"
  >
    <template #headerAction>
      <view v-if="screenAwake" class="cm-awake-pill">
        <text>常亮中</text>
      </view>
    </template>

    <view class="cm-page">
      <view v-if="isLoading" class="cm-state journal-card">
        <line-icon name="kitchen" size="72rpx" />
        <text class="cm-state__title">正在准备烹饪台…</text>
      </view>

      <view v-else-if="loadError" class="cm-state journal-card">
        <line-icon name="info" size="72rpx" />
        <text class="cm-state__title">加载失败</text>
        <text class="cm-state__desc">{{ loadError }}</text>
        <button class="cm-state__btn" @tap="loadInitial">重新加载</button>
      </view>

      <template v-else-if="activeItem">
        <!-- 订单多菜快速切换条 -->
        <scroll-view
          v-if="cookingItems.length > 1"
          :scroll-x="true"
          :show-scrollbar="false"
          class="cm-switcher"
        >
          <view class="cm-switcher__row">
            <button
              v-for="(item, idx) in cookingItems"
              :key="item.key"
              :class="[
                'cm-dish-pill',
                { 'cm-dish-pill--active': idx === activeDishIndex }
              ]"
              @tap="switchDish(idx)"
            >
              <text class="cm-dish-pill__name">{{ item.dishName }}</text>
              <text v-if="item.orderQuantity > 1" class="cm-dish-pill__qty">x{{ item.orderQuantity }}</text>
              <text v-if="!item.recipe" class="cm-dish-pill__norecipe">无谱</text>
            </button>
          </view>
        </scroll-view>

        <!-- 顶栏：模式切换 + 份数缩放 -->
        <view v-if="activeItem.recipe" class="cm-topbar">
          <view class="cm-mode-switch">
            <button
              :class="['cm-mode-btn', { 'cm-mode-btn--on': viewMode === 'step' }]"
              @tap="setViewMode('step')"
            >
              大字分步
            </button>
            <button
              :class="['cm-mode-btn', { 'cm-mode-btn--on': viewMode === 'overview' }]"
              @tap="setViewMode('overview')"
            >
              全览清单
            </button>
          </view>

          <view class="cm-scale-box">
            <button class="cm-scale-btn" @tap="stepScale(-0.5)">-</button>
            <text class="cm-scale-val">{{ formatScaleLabel(currentScale) }}</text>
            <button class="cm-scale-btn" @tap="stepScale(0.5)">+</button>
          </view>
        </view>

        <!-- 模式 A（有步骤）：顶栏提示/食材抽屉 + 原生左右滑动步骤卡 -->
        <template v-if="activeItem.recipe && viewMode === 'step' && activeItem.recipe.steps.length > 0">
          <view
            v-if="activeItem.latestAdjustReview || orderNote || activeItem.recipe.ingredients.length > 0"
            class="cm-step-top"
          >
            <!-- 上次需调整评价轻提示 -->
            <view v-if="activeItem.latestAdjustReview" class="cm-adjust-banner">
              <line-icon name="info" size="30rpx" />
              <text class="cm-adjust-banner__text">
                上次复盘提示：{{ activeItem.latestAdjustReview.note }}
              </text>
            </view>

            <!-- 订单备注（仅订单模式且有备注） -->
            <view v-if="orderNote" class="cm-order-note">
              <text>本单备注：{{ orderNote }}</text>
            </view>

            <!-- 可折叠食材进度条 -->
            <view v-if="activeItem.recipe.ingredients.length > 0" class="cm-ing-drawer journal-card">
              <view class="cm-ing-drawer__head" @tap="isIngExpanded = !isIngExpanded">
                <text class="cm-ing-drawer__title">
                  本菜食材（已划 {{ checkedIngredientCount }} / {{ activeItem.recipe.ingredients.length }}）
                </text>
                <text class="cm-ing-drawer__toggle">{{ isIngExpanded ? '收起' : '展开核对' }}</text>
              </view>
              <scroll-view v-if="isIngExpanded" :scroll-y="true" class="cm-ing-list-scroll">
                <view
                  v-for="ing in activeItem.recipe.ingredients"
                  :key="ing.id"
                  :class="['cm-ing-row', { 'cm-ing-row--done': isIngredientChecked(ing.id) }]"
                  @tap="toggleIngredient(ing.id)"
                >
                  <view :class="['cm-ing-check', { 'cm-ing-check--on': isIngredientChecked(ing.id) }]">
                    <text v-if="isIngredientChecked(ing.id)" class="cm-ing-check__mark">✓</text>
                  </view>
                  <view class="cm-ing-row__body">
                    <text class="cm-ing-row__name">
                      {{ ing.name }}<text v-if="ing.prepNote" class="cm-ing-row__note">（{{ ing.prepNote }}）</text>
                    </text>
                  </view>
                  <text class="cm-ing-row__amount">
                    {{ formatIngredientAmount(ing, currentScale) || '适量' }}
                  </text>
                </view>
              </scroll-view>
            </view>
          </view>

          <!-- 左右滑动切换步骤 -->
          <view class="cm-step-stage">
            <swiper
              :key="activeItem.key"
              class="cm-step-swiper"
              :current="activeStepIndex"
              :duration="260"
              :circular="false"
              @change="handleStepSwiperChange"
            >
              <swiper-item
                v-for="(step, idx) in activeItem.recipe.steps"
                :key="step.id"
                class="cm-step-slide"
              >
                <scroll-view :scroll-y="true" class="cm-step-slide__scroll">
                  <view class="cm-step-slide__inner">
                    <view class="cm-step-focus journal-card">
                      <view class="cm-step-focus__meta">
                        <text class="cm-step-focus__badge">
                          第 {{ idx + 1 }} / {{ activeItem.recipe.steps.length }} 步
                        </text>
                        <text v-if="step.sectionName" class="cm-step-focus__sec">
                          {{ step.sectionName }}
                        </text>
                      </view>

                      <text class="cm-step-focus__text">{{ step.instruction }}</text>

                      <image
                        v-if="step.imageUrl"
                        class="cm-step-focus__img"
                        :src="getDisplayImageUrl(step.imageUrl, step.imageObjectKey || step.id)"
                        mode="widthFix"
                        :lazy-load="true"
                        @tap="previewStepPhoto(step.imageUrl, step.imageObjectKey || step.id)"
                      />

                      <view v-if="step.tip" class="cm-step-focus__tip">
                        <text>小贴士：{{ step.tip }}</text>
                      </view>

                      <button
                        v-if="resolveStepDuration(step)"
                        class="cm-timer-start-btn"
                        @tap="startTimerForStep(activeItem.dishName, idx + 1, resolveStepDuration(step)!)"
                      >
                        <line-icon name="clock" size="30rpx" />
                        <text>启动倒计时（{{ formatDurationSeconds(resolveStepDuration(step)) }}）</text>
                      </button>

                      <text
                        v-if="activeItem.recipe.steps.length > 1"
                        class="cm-step-focus__hint"
                      >
                        左右滑动可切换步骤
                      </text>
                    </view>

                    <!-- 整体备注 -->
                    <view v-if="activeItem.recipe.notes" class="cm-notes-card journal-card">
                      <text class="cm-notes-card__title">整体备注</text>
                      <text class="cm-notes-card__text">{{ activeItem.recipe.notes }}</text>
                    </view>

                    <view class="cm-bottom-pad" />
                  </view>
                </scroll-view>
              </swiper-item>
            </swiper>
          </view>
        </template>

        <!-- 无菜谱 / 暂无步骤 / 模式 B 全览清单 -->
        <scroll-view v-else :scroll-y="true" class="cm-scroll">
          <view class="cm-content">
            <!-- 上次需调整评价轻提示 -->
            <view v-if="activeItem.latestAdjustReview" class="cm-adjust-banner">
              <line-icon name="info" size="30rpx" />
              <text class="cm-adjust-banner__text">
                上次复盘提示：{{ activeItem.latestAdjustReview.note }}
              </text>
            </view>

            <!-- 订单备注（仅订单模式且有备注） -->
            <view v-if="orderNote" class="cm-order-note">
              <text>本单备注：{{ orderNote }}</text>
            </view>

            <!-- 无菜谱兜底卡片 -->
            <view v-if="!activeItem.recipe" class="cm-norecipe journal-card">
              <line-icon name="note" size="76rpx" />
              <text class="cm-norecipe__title">「{{ activeItem.dishName }}」还没有菜谱</text>
              <text v-if="activeItem.dishDescription" class="cm-norecipe__desc">
                {{ activeItem.dishDescription }}
              </text>
              <view v-if="activeItem.dishTags.length > 0" class="cm-norecipe__tags">
                <text v-for="tag in activeItem.dishTags" :key="tag" class="cm-norecipe__tag">{{ tag }}</text>
              </view>
              <button
                v-if="!isSharedPreview"
                class="cm-norecipe__btn"
                @tap="openRecipeEditor(activeItem.dishId)"
              >
                去补充这道菜的做法
              </button>
            </view>

            <!-- 模式 A 暂无步骤兜底 -->
            <template v-else-if="viewMode === 'step'">
              <view v-if="activeItem.recipe.ingredients.length > 0" class="cm-ing-drawer journal-card">
                <view class="cm-ing-drawer__head" @tap="isIngExpanded = !isIngExpanded">
                  <text class="cm-ing-drawer__title">
                    本菜食材（已划 {{ checkedIngredientCount }} / {{ activeItem.recipe.ingredients.length }}）
                  </text>
                  <text class="cm-ing-drawer__toggle">{{ isIngExpanded ? '收起' : '展开核对' }}</text>
                </view>
                <view v-if="isIngExpanded" class="cm-ing-list">
                  <view
                    v-for="ing in activeItem.recipe.ingredients"
                    :key="ing.id"
                    :class="['cm-ing-row', { 'cm-ing-row--done': isIngredientChecked(ing.id) }]"
                    @tap="toggleIngredient(ing.id)"
                  >
                    <view :class="['cm-ing-check', { 'cm-ing-check--on': isIngredientChecked(ing.id) }]">
                      <text v-if="isIngredientChecked(ing.id)" class="cm-ing-check__mark">✓</text>
                    </view>
                    <view class="cm-ing-row__body">
                      <text class="cm-ing-row__name">
                        {{ ing.name }}<text v-if="ing.prepNote" class="cm-ing-row__note">（{{ ing.prepNote }}）</text>
                      </text>
                    </view>
                    <text class="cm-ing-row__amount">
                      {{ formatIngredientAmount(ing, currentScale) || '适量' }}
                    </text>
                  </view>
                </view>
              </view>

              <view class="cm-norecipe journal-card">
                <text class="cm-norecipe__title">这道菜暂未填写具体步骤</text>
                <button
                  v-if="!isSharedPreview"
                  class="cm-norecipe__btn"
                  @tap="openRecipeEditor(activeItem.dishId)"
                >
                  去补充步骤
                </button>
              </view>

              <view v-if="activeItem.recipe.notes" class="cm-notes-card journal-card">
                <text class="cm-notes-card__title">整体备注</text>
                <text class="cm-notes-card__text">{{ activeItem.recipe.notes }}</text>
              </view>
            </template>

            <!-- 模式 B：全览清单（食材 + 全部步骤含步骤图） -->
            <template v-else>
              <view v-if="activeItem.recipe.ingredients.length > 0" class="cm-overview-card journal-card">
                <text class="cm-overview-card__title">
                  食材清单（轻点划掉已投食材）
                </text>
                <view
                  v-for="ing in activeItem.recipe.ingredients"
                  :key="ing.id"
                  :class="['cm-ing-row', { 'cm-ing-row--done': isIngredientChecked(ing.id) }]"
                  @tap="toggleIngredient(ing.id)"
                >
                  <view :class="['cm-ing-check', { 'cm-ing-check--on': isIngredientChecked(ing.id) }]">
                    <text v-if="isIngredientChecked(ing.id)" class="cm-ing-check__mark">✓</text>
                  </view>
                  <view class="cm-ing-row__body">
                    <text class="cm-ing-row__name">
                      {{ ing.name }}<text v-if="ing.prepNote" class="cm-ing-row__note">（{{ ing.prepNote }}）</text>
                    </text>
                  </view>
                  <text class="cm-ing-row__amount">
                    {{ formatIngredientAmount(ing, currentScale) || '适量' }}
                  </text>
                </view>
              </view>

              <view v-if="activeItem.recipe.steps.length > 0" class="cm-overview-card journal-card">
                <text class="cm-overview-card__title">全部步骤（点选高亮当前步）</text>
                <view
                  v-for="(step, idx) in activeItem.recipe.steps"
                  :key="step.id"
                  :class="['cm-all-step', { 'cm-all-step--active': idx === activeStepIndex }]"
                  @tap="setActiveStep(idx)"
                >
                  <view class="cm-all-step__head">
                    <view class="cm-all-step__meta">
                      <text class="cm-all-step__num">第 {{ idx + 1 }} 步</text>
                      <text v-if="step.sectionName" class="cm-all-step__sec">{{ step.sectionName }}</text>
                    </view>
                    <button
                      v-if="resolveStepDuration(step)"
                      class="cm-all-step__timer"
                      @tap.stop="startTimerForStep(activeItem.dishName, idx + 1, resolveStepDuration(step)!)"
                    >
                      ⏱ {{ formatDurationSeconds(resolveStepDuration(step)) }}
                    </button>
                  </view>
                  <text class="cm-all-step__text">{{ step.instruction }}</text>
                  <image
                    v-if="step.imageUrl"
                    class="cm-all-step__img"
                    :src="getDisplayImageUrl(step.imageUrl, step.imageObjectKey || step.id)"
                    mode="widthFix"
                    :lazy-load="true"
                    @tap.stop="previewStepPhoto(step.imageUrl, step.imageObjectKey || step.id)"
                  />
                  <text v-if="step.tip" class="cm-all-step__tip">小贴士：{{ step.tip }}</text>
                </view>
              </view>

              <view v-if="activeItem.recipe.notes" class="cm-notes-card journal-card">
                <text class="cm-notes-card__title">整体备注</text>
                <text class="cm-notes-card__text">{{ activeItem.recipe.notes }}</text>
              </view>
            </template>

            <view class="cm-bottom-pad" />
          </view>
        </scroll-view>

        <!-- 底部运行中倒计时栏 -->
        <view v-if="timers.length > 0" class="cm-timers-bar">
          <scroll-view :scroll-x="true" :show-scrollbar="false" class="cm-timers-scroll">
            <view class="cm-timers-row">
              <view
                v-for="timer in timers"
                :key="timer.id"
                :class="['cm-timer-pill', { 'cm-timer-pill--done': timer.remainingSeconds === 0 }]"
              >
                <view class="cm-timer-pill__info" @tap="toggleTimerPause(timer.id)">
                  <text class="cm-timer-pill__label">{{ timer.label }}</text>
                  <text class="cm-timer-pill__clock">
                    {{ timer.remainingSeconds === 0 ? '时间到!' : formatTimerClock(timer.remainingSeconds) }}
                  </text>
                </view>
                <button class="cm-timer-pill__close" @tap="removeTimer(timer.id)">×</button>
              </view>
            </view>
          </scroll-view>
        </view>

        <!-- 大字分步模式底部大按钮导航 -->
        <view
          v-if="activeItem.recipe && viewMode === 'step' && activeItem.recipe.steps.length > 0"
          class="cm-step-nav"
        >
          <button
            class="cm-nav-btn cm-nav-btn--ghost"
            :disabled="activeStepIndex <= 0"
            @tap="stepIndexBy(-1)"
          >
            上一步
          </button>
          <button
            v-if="activeStepIndex < activeItem.recipe.steps.length - 1"
            class="cm-nav-btn cm-nav-btn--primary"
            @tap="stepIndexBy(1)"
          >
            下一步
          </button>
          <button
            v-else-if="activeDishIndex < cookingItems.length - 1"
            class="cm-nav-btn cm-nav-btn--primary"
            @tap="switchDish(activeDishIndex + 1)"
          >
            下一道菜 →
          </button>
          <button
            v-else
            class="cm-nav-btn cm-nav-btn--done"
            @tap="finishCooking"
          >
            本顿完成
          </button>
        </view>
      </template>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidHide, useDidShow, useLoad, useUnload } from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { buildAdminRecipeEditorRoute, buildSharedDishRecipeRoute, MENU_ROUTE } from '../../constants/navigation'
import { getMenuDishDetail, getSharedDishRecipe } from '../../services/menu'
import { getOrderCookingPack } from '../../services/recipes'
import { useAuthStore } from '../../stores/auth'
import type { DishRecipe, DishRecipeStep, LatestAdjustReview } from '../../types/recipe'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'
import { getDisplayImageUrl } from '../../utils/image-url'
import {
  extractInlineDurationSeconds,
  formatDurationSeconds,
  formatIngredientAmount,
  formatQuantityValue,
  formatTimerClock
} from '../../utils/recipe-helpers'

interface CookingDishState {
  key: string
  dishId: string
  dishName: string
  dishDescription: string
  dishTags: string[]
  orderQuantity: number
  scale: number
  recipe: DishRecipe | null
  latestAdjustReview: LatestAdjustReview | null
  activeStepIndex: number
  checkedIngredientIds: string[]
}

interface ActiveTimer {
  id: string
  label: string
  remainingSeconds: number
  paused: boolean
}

const authStore = useAuthStore()

const orderId = ref('')
const initialDishId = ref('')
const shareToken = ref('')
const requestedServings = ref<number | null>(null)
const isSharedPreview = computed(() => Boolean(shareToken.value))
const backFallbackUrl = computed(() => (
  shareToken.value ? buildSharedDishRecipeRoute(shareToken.value) : MENU_ROUTE
))

const isLoading = ref(true)
const loadError = ref('')
const mealLabel = ref('')
const orderNote = ref('')
const cookingItems = ref<CookingDishState[]>([])
const activeDishIndex = ref(0)
const viewMode = ref<'step' | 'overview'>('step')
const isIngExpanded = ref(false)
const screenAwake = ref(false)
const timers = ref<ActiveTimer[]>([])
let timerInterval: ReturnType<typeof setInterval> | null = null

const activeItem = computed(() => cookingItems.value[activeDishIndex.value] ?? null)

const pageTitle = computed(() => {
  if (mealLabel.value) return `${mealLabel.value} · 烹饪模式`
  return activeItem.value ? `${activeItem.value.dishName} · 烹饪` : '烹饪模式'
})

const currentScale = computed(() => activeItem.value?.scale ?? 1)
const activeStepIndex = computed(() => activeItem.value?.activeStepIndex ?? 0)

const checkedIngredientCount = computed(() =>
  activeItem.value?.checkedIngredientIds.length ?? 0
)

useLoad(options => {
  orderId.value = typeof options?.orderId === 'string' ? decodeURIComponent(options.orderId) : ''
  initialDishId.value = typeof options?.dishId === 'string' ? decodeURIComponent(options.dishId) : ''
  shareToken.value = typeof options?.shareToken === 'string' ? decodeURIComponent(options.shareToken).trim() : ''
  if (typeof options?.servings === 'string' && Number(options.servings) > 0) {
    requestedServings.value = Number(options.servings)
  }
  void loadInitial()
})

useDidShow(() => {
  setKeepScreenOnSafe(true)
})

useDidHide(() => {
  setKeepScreenOnSafe(false)
})

useUnload(() => {
  setKeepScreenOnSafe(false)
  if (timerInterval) {
    clearInterval(timerInterval)
    timerInterval = null
  }
})

function setKeepScreenOnSafe (keep: boolean) {
  try {
    Taro.setKeepScreenOn({
      keepScreenOn: keep,
      success: () => {
        screenAwake.value = keep
      },
      fail: () => {
        screenAwake.value = false
      }
    })
  } catch {
    screenAwake.value = false
  }
}

async function loadInitial () {
  isLoading.value = true
  loadError.value = ''

  try {
    if (shareToken.value) {
      const detail = await getSharedDishRecipe(shareToken.value)
      const baseServings = Math.max(1, detail.recipe?.servings ?? 2)
      const targetServings = requestedServings.value ?? baseServings
      cookingItems.value = [{
        key: detail.id,
        dishId: detail.id,
        dishName: detail.name,
        dishDescription: detail.description,
        dishTags: detail.tags,
        orderQuantity: 1,
        scale: Math.round((targetServings / baseServings) * 100) / 100,
        recipe: detail.recipe ?? null,
        latestAdjustReview: null,
        activeStepIndex: 0,
        checkedIngredientIds: []
      }]
      activeDishIndex.value = 0
      return
    }

    const allowed = await ensureMainPageAccess()
    if (!allowed || !authStore.accessToken) return

    if (orderId.value) {
      const pack = await getOrderCookingPack(authStore.accessToken, orderId.value)
      mealLabel.value = pack.mealLabel
      orderNote.value = pack.note ?? ''
      cookingItems.value = pack.items.map(item => ({
        key: item.orderItemId,
        dishId: item.dishId,
        dishName: item.dishName,
        dishDescription: item.dishDescription,
        dishTags: item.dishTags,
        orderQuantity: item.quantity,
        scale: Math.max(1, item.quantity),
        recipe: item.recipe,
        latestAdjustReview: item.latestAdjustReview,
        activeStepIndex: 0,
        checkedIngredientIds: []
      }))

      if (initialDishId.value) {
        const idx = cookingItems.value.findIndex(item => item.dishId === initialDishId.value)
        activeDishIndex.value = idx >= 0 ? idx : 0
      } else {
        activeDishIndex.value = 0
      }
      return
    }

    if (initialDishId.value) {
      const detail = await getMenuDishDetail(authStore.accessToken, initialDishId.value)
      const baseServings = Math.max(1, detail.recipe?.servings ?? 2)
      const targetServings = requestedServings.value ?? baseServings
      cookingItems.value = [{
        key: detail.id,
        dishId: detail.id,
        dishName: detail.name,
        dishDescription: detail.description,
        dishTags: detail.tags,
        orderQuantity: 1,
        scale: Math.round((targetServings / baseServings) * 100) / 100,
        recipe: detail.recipe ?? null,
        latestAdjustReview: detail.latestAdjustReview ?? null,
        activeStepIndex: 0,
        checkedIngredientIds: []
      }]
      activeDishIndex.value = 0
      return
    }

    loadError.value = '缺少菜品或订单参数'
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '烹饪模式加载失败'
  } finally {
    isLoading.value = false
  }
}

function switchDish (idx: number) {
  if (idx < 0 || idx >= cookingItems.value.length) return
  triggerLightHaptic()
  activeDishIndex.value = idx
}

function setViewMode (mode: 'step' | 'overview') {
  triggerLightHaptic()
  viewMode.value = mode
}

function stepScale (delta: number) {
  const item = activeItem.value
  if (!item) return
  triggerLightHaptic()
  item.scale = Math.min(10, Math.max(0.5, Math.round((item.scale + delta) * 10) / 10))
}

function formatScaleLabel (scale: number) {
  const base = activeItem.value?.recipe?.servings ?? 2
  const scaledServings = formatQuantityValue(base * scale)
  return `${formatQuantityValue(scale)}x（约${scaledServings}人）`
}

function isIngredientChecked (ingId: string) {
  return activeItem.value?.checkedIngredientIds.includes(ingId) ?? false
}

function toggleIngredient (ingId: string) {
  const item = activeItem.value
  if (!item) return
  triggerLightHaptic()
  if (item.checkedIngredientIds.includes(ingId)) {
    item.checkedIngredientIds = item.checkedIngredientIds.filter(id => id !== ingId)
  } else {
    item.checkedIngredientIds = [...item.checkedIngredientIds, ingId]
  }
}

function setActiveStep (idx: number) {
  const item = activeItem.value
  if (!item) return
  triggerLightHaptic()
  item.activeStepIndex = idx
}

function stepIndexBy (delta: number) {
  const item = activeItem.value
  const total = item?.recipe?.steps.length ?? 0
  if (!item || total === 0) return
  const next = item.activeStepIndex + delta
  if (next < 0 || next >= total) return
  triggerLightHaptic()
  item.activeStepIndex = next
}

function handleStepSwiperChange (event: { detail?: { current?: number; source?: string } }) {
  const item = activeItem.value
  const next = event.detail?.current
  const total = item?.recipe?.steps.length ?? 0
  if (!item || typeof next !== 'number' || next < 0 || next >= total) return
  if (next === item.activeStepIndex) return
  if (event.detail?.source === 'touch') {
    triggerLightHaptic()
  }
  item.activeStepIndex = next
}

function resolveStepDuration (step: DishRecipeStep): number | null {
  if (step.durationSeconds && step.durationSeconds > 0) return step.durationSeconds
  return extractInlineDurationSeconds(step.instruction)
}

function startTimerForStep (dishName: string, stepNum: number, seconds: number) {
  triggerMediumHaptic()
  const shortDish = dishName.length > 5 ? `${dishName.slice(0, 5)}…` : dishName
  const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  timers.value = [
    ...timers.value,
    {
      id,
      label: `${shortDish} 步${stepNum}`,
      remainingSeconds: seconds,
      paused: false
    }
  ]
  ensureTimerLoop()
  Taro.showToast({ title: `已开始 ${formatDurationSeconds(seconds)} 计时`, icon: 'none' })
}

function ensureTimerLoop () {
  if (timerInterval) return
  timerInterval = setInterval(() => {
    let hasRunning = false
    for (const timer of timers.value) {
      if (timer.paused || timer.remainingSeconds <= 0) continue
      hasRunning = true
      timer.remainingSeconds -= 1
      if (timer.remainingSeconds === 0) {
        try {
          Taro.vibrateLong()
        } catch {
          // noop
        }
        Taro.showToast({
          title: `${timer.label} 时间到了！`,
          icon: 'none',
          duration: 3000
        })
      }
    }
    if (!hasRunning && timerInterval) {
      clearInterval(timerInterval)
      timerInterval = null
    }
  }, 1000)
}

function toggleTimerPause (timerId: string) {
  const target = timers.value.find(item => item.id === timerId)
  if (!target || target.remainingSeconds === 0) return
  triggerLightHaptic()
  target.paused = !target.paused
  if (!target.paused) ensureTimerLoop()
}

function removeTimer (timerId: string) {
  triggerLightHaptic()
  timers.value = timers.value.filter(item => item.id !== timerId)
}

function previewStepPhoto (imageUrl: string, cacheKey: string) {
  const current = getDisplayImageUrl(imageUrl, cacheKey)
  if (!current) return
  const allUrls = (activeItem.value?.recipe?.steps ?? [])
    .filter(step => Boolean(step.imageUrl))
    .map(step => getDisplayImageUrl(step.imageUrl!, step.imageObjectKey || step.id))
    .filter((url): url is string => Boolean(url))
  Taro.previewImage({
    current,
    urls: allUrls.length > 0 ? allUrls : [current]
  })
}

function openRecipeEditor (targetDishId: string) {
  triggerLightHaptic()
  Taro.navigateTo({ url: buildAdminRecipeEditorRoute(targetDishId) })
}

function finishCooking () {
  triggerMediumHaptic()
  Taro.showToast({ title: '辛苦主厨，开饭啦！', icon: 'success' })
  setTimeout(() => {
    Taro.navigateBack()
  }, 600)
}
</script>

<style lang="scss">
.cm-page {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
}

.cm-awake-pill {
  padding: 6rpx 18rpx;
  border-radius: var(--radius-pill);
  background: var(--green-bg);
  color: var(--accent-strong);
  font-size: 21rpx;
  font-weight: 600;
}

.cm-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
  margin: 48rpx 32rpx;
  padding: 56rpx 28rpx;
  text-align: center;
}

.cm-state__title {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 600;
}

.cm-state__desc {
  color: var(--text-secondary);
  font-size: 24rpx;
}

.cm-state__btn {
  padding: 14rpx 36rpx;
  border-radius: var(--radius-pill);
  background: var(--primary);
  color: #ffffff;
  font-size: 25rpx;
}

.cm-switcher {
  padding: 14rpx 28rpx 6rpx;
  white-space: nowrap;
}

.cm-switcher__row {
  display: inline-flex;
  gap: 12rpx;
}

.cm-dish-pill {
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
  margin: 0;
  padding: 12rpx 22rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 24rpx;
  font-weight: 500;
  line-height: 1.2;
}

.cm-dish-pill--active {
  border-color: var(--primary);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #ffffff;
  font-weight: 600;
}

.cm-dish-pill__qty,
.cm-dish-pill__norecipe {
  padding: 2rpx 10rpx;
  border-radius: var(--radius-pill);
  background: rgba(255, 255, 255, 0.24);
  font-size: 20rpx;
}

.cm-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14rpx;
  padding: 14rpx 28rpx 10rpx;
}

.cm-mode-switch {
  display: flex;
  gap: 8rpx;
  padding: 4rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
}

.cm-mode-btn {
  margin: 0;
  padding: 8rpx 20rpx;
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.3;
}

.cm-mode-btn--on {
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 600;
}

.cm-scale-box {
  display: inline-flex;
  align-items: center;
  gap: 10rpx;
  padding: 4rpx 10rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
}

.cm-scale-btn {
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

.cm-scale-val {
  color: var(--text);
  font-size: 22rpx;
  font-weight: 600;
}

.cm-scroll {
  flex: 1;
  min-height: 0;
}

.cm-content {
  padding: 10rpx 28rpx 28rpx;
}

.cm-step-top {
  flex-shrink: 0;
  padding: 10rpx 28rpx 0;
}

.cm-step-stage {
  flex: 1;
  min-height: 0;
}

.cm-step-swiper {
  width: 100%;
  height: 100%;
}

.cm-step-slide {
  height: 100%;
}

.cm-step-slide__scroll {
  height: 100%;
}

.cm-step-slide__inner {
  padding: 4rpx 28rpx 28rpx;
}

.cm-adjust-banner {
  display: flex;
  align-items: flex-start;
  gap: 10rpx;
  padding: 16rpx 20rpx;
  margin-bottom: 16rpx;
  border-radius: var(--radius-sm);
  background: var(--danger-bg);
  color: var(--danger);
  font-size: 24rpx;
  font-weight: 500;
  line-height: 1.5;
}

.cm-adjust-banner__text {
  flex: 1;
}

.cm-order-note {
  padding: 12rpx 18rpx;
  margin-bottom: 16rpx;
  border-radius: var(--radius-sm);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-size: 23rpx;
}

.cm-norecipe {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
  padding: 56rpx 28rpx;
  text-align: center;
}

.cm-norecipe__title {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 700;
}

.cm-norecipe__desc {
  color: var(--text-secondary);
  font-size: 25rpx;
  line-height: 1.5;
}

.cm-norecipe__tags {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10rpx;
}

.cm-norecipe__tag {
  padding: 6rpx 16rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 22rpx;
}

.cm-norecipe__btn {
  margin-top: 8rpx;
  padding: 18rpx 36rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #ffffff;
  font-size: 26rpx;
  font-weight: 600;
  line-height: 1.2;
}

.cm-ing-drawer {
  padding: 20rpx 24rpx;
  margin-bottom: 18rpx;
}

.cm-ing-drawer__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.cm-ing-drawer__title {
  color: var(--text);
  font-size: 26rpx;
  font-weight: 600;
}

.cm-ing-drawer__toggle {
  color: var(--primary-strong);
  font-size: 23rpx;
  font-weight: 600;
}

.cm-ing-list {
  margin-top: 14rpx;
  padding-top: 10rpx;
  border-top: 1rpx dashed var(--border-soft);
}

.cm-ing-list-scroll {
  max-height: 320rpx;
  margin-top: 14rpx;
  padding-top: 10rpx;
  border-top: 1rpx dashed var(--border-soft);
}

.cm-ing-row {
  display: flex;
  align-items: center;
  gap: 14rpx;
  padding: 14rpx 0;
  border-bottom: 1rpx solid var(--border-soft);
}

.cm-ing-row:last-child {
  border-bottom: none;
}

.cm-ing-row--done {
  opacity: 0.5;
}

.cm-ing-row--done .cm-ing-row__name,
.cm-ing-row--done .cm-ing-row__amount {
  text-decoration: line-through;
}

.cm-ing-check {
  display: flex;
  flex-shrink: 0;
  width: 36rpx;
  height: 36rpx;
  align-items: center;
  justify-content: center;
  border: 2rpx solid var(--border-strong);
  border-radius: 10rpx;
  background: var(--card);
}

.cm-ing-check--on {
  border-color: var(--green);
  background: var(--green);
}

.cm-ing-check__mark {
  color: #ffffff;
  font-size: 22rpx;
  font-weight: 700;
}

.cm-ing-row__body {
  flex: 1;
  min-width: 0;
}

.cm-ing-row__name {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 500;
}

.cm-ing-row__note {
  color: var(--text-secondary);
  font-size: 23rpx;
}

.cm-ing-row__amount {
  flex-shrink: 0;
  color: var(--primary-strong);
  font-size: 27rpx;
  font-weight: 700;
}

.cm-step-focus {
  padding: 32rpx 28rpx;
  margin-bottom: 18rpx;
}

.cm-step-focus__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20rpx;
}

.cm-step-focus__badge {
  padding: 8rpx 20rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 25rpx;
  font-weight: 700;
}

.cm-step-focus__sec {
  color: var(--text-secondary);
  font-size: 24rpx;
  font-weight: 600;
}

.cm-step-focus__text {
  display: block;
  color: var(--text);
  font-size: 36rpx;
  font-weight: 500;
  line-height: 1.72;
}

.cm-step-focus__img {
  display: block;
  width: 100%;
  height: auto;
  margin-top: 22rpx;
  border-radius: var(--radius-sm);
  border: 1rpx solid var(--border-soft);
  background: var(--paper-warm);
}

.cm-step-focus__tip {
  margin-top: 22rpx;
  padding: 18rpx 20rpx;
  border-radius: var(--radius-sm);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-size: 26rpx;
  line-height: 1.55;
}

.cm-timer-start-btn {
  display: flex;
  width: 100%;
  margin-top: 26rpx;
  padding: 20rpx 24rpx;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  border: 1rpx solid var(--green);
  border-radius: var(--radius-pill);
  background: var(--green-bg);
  color: var(--accent-strong);
  font-size: 27rpx;
  font-weight: 700;
  line-height: 1.3;
}

.cm-step-focus__hint {
  display: block;
  margin-top: 20rpx;
  color: var(--text-secondary);
  opacity: 0.7;
  font-size: 22rpx;
  text-align: center;
}

.cm-notes-card,
.cm-overview-card {
  padding: 24rpx;
  margin-bottom: 18rpx;
}

.cm-notes-card__title,
.cm-overview-card__title {
  display: block;
  margin-bottom: 14rpx;
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
}

.cm-notes-card__text {
  color: var(--text-secondary);
  font-size: 25rpx;
  line-height: 1.6;
}

.cm-all-step {
  padding: 18rpx;
  margin-bottom: 14rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-sm);
  background: var(--paper);
}

.cm-all-step--active {
  border-color: var(--primary);
  background: var(--primary-bg);
}

.cm-all-step__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-bottom: 8rpx;
}

.cm-all-step__meta {
  display: flex;
  align-items: center;
  gap: 12rpx;
  min-width: 0;
}

.cm-all-step__num {
  color: var(--primary-strong);
  font-size: 25rpx;
  font-weight: 700;
}

.cm-all-step__sec {
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 500;
}

.cm-all-step__timer {
  margin: 0;
  padding: 6rpx 16rpx;
  border-radius: var(--radius-pill);
  background: var(--green-bg);
  color: var(--accent-strong);
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.2;
}

.cm-all-step__text {
  display: block;
  color: var(--text);
  font-size: 28rpx;
  line-height: 1.6;
}

.cm-all-step__img {
  display: block;
  width: 100%;
  height: auto;
  margin-top: 14rpx;
  border-radius: var(--radius-sm);
  border: 1rpx solid var(--border-soft);
  background: var(--paper-warm);
}

.cm-all-step__tip {
  display: block;
  margin-top: 8rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
}

.cm-bottom-pad {
  height: 24rpx;
}

.cm-timers-bar {
  padding: 12rpx 24rpx;
  border-top: 1rpx solid var(--border-soft);
  background: var(--surface);
}

.cm-timers-scroll {
  white-space: nowrap;
}

.cm-timers-row {
  display: inline-flex;
  gap: 12rpx;
}

.cm-timer-pill {
  display: inline-flex;
  align-items: center;
  gap: 12rpx;
  padding: 10rpx 18rpx;
  border: 1rpx solid var(--green);
  border-radius: var(--radius-pill);
  background: var(--green-bg);
  color: var(--accent-strong);
}

.cm-timer-pill--done {
  border-color: var(--danger);
  background: var(--danger-bg);
  color: var(--danger);
}

.cm-timer-pill__info {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.cm-timer-pill__label {
  font-size: 22rpx;
  font-weight: 600;
}

.cm-timer-pill__clock {
  font-family: var(--font-num);
  font-size: 26rpx;
  font-weight: 700;
}

.cm-timer-pill__close {
  margin: 0;
  padding: 0 6rpx;
  background: transparent;
  color: inherit;
  font-size: 28rpx;
  line-height: 1;
}

.cm-step-nav {
  display: flex;
  gap: 16rpx;
  padding: 16rpx 28rpx calc(16rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--border-soft);
  background: var(--surface);
}

.cm-nav-btn {
  flex: 1;
  margin: 0;
  padding: 24rpx 20rpx;
  border-radius: var(--radius-pill);
  font-size: 29rpx;
  font-weight: 700;
  line-height: 1.2;
}

.cm-nav-btn--ghost {
  border: 1rpx solid var(--border-strong);
  background: var(--card);
  color: var(--text);
}

.cm-nav-btn--primary {
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #ffffff;
  box-shadow: var(--cta-shadow);
}

.cm-nav-btn--done {
  background: var(--green);
  color: #ffffff;
}

.cm-nav-btn[disabled] {
  opacity: 0.4;
}
</style>
