<template>
  <app-bottom-sheet
    :open="open"
    variant="center"
    :show-header="false"
    :no-padding="true"
    :content-key="contentKey"
    @close="handleClose"
  >
    <view class="oracle-card">
      <!-- 顶部氛围区：柔光光晕 + 手账花瓣点缀 + 模式切换 -->
      <view class="oracle-hero">
        <view class="oracle-hero__orb" />
        <line-icon class="oracle-hero__petal" name="deco-petal" size="46rpx" />

        <view class="oracle-hero__top">
          <view class="oracle-hero__badge">
            <line-icon name="star" size="26rpx" />
            <text>今天吃什么</text>
          </view>

          <view class="oracle-mode">
            <button
              :class="['oracle-mode__btn', { 'oracle-mode__btn--active': mode === 'single' }]"
              :disabled="isRolling"
              @tap="switchMode('single')"
            >
              抽 1 道
            </button>
            <button
              :class="['oracle-mode__btn', { 'oracle-mode__btn--active': mode === 'combo' }]"
              :disabled="isRolling || currentPool.length < 2"
              @tap="switchMode('combo')"
            >
              配一桌
            </button>
          </view>
        </view>

        <text class="oracle-hero__subtitle">
          {{ isRolling ? '正在摇出一份今日好胃口…' : heroSubtitle }}
        </text>

        <!-- 分类筛选横滑条（多于一个分类时展示） -->
        <scroll-view
          v-if="categoryOptions.length > 2"
          class="oracle-cats"
          :scroll-x="true"
          :show-scrollbar="false"
        >
          <view class="oracle-cats__row">
            <button
              v-for="item in categoryOptions"
              :key="item.id"
              :class="['oracle-cat', { 'oracle-cat--active': selectedCategoryId === item.id }]"
              :disabled="isRolling"
              @tap="selectCategory(item.id)"
            >
              <text>{{ item.name }}</text>
            </button>
          </view>
        </scroll-view>
      </view>

      <!-- 核心美食滚筒舞台 -->
      <view class="oracle-stage">
        <!-- 停稳瞬间绽放的主题色微光花瓣粒子 -->
        <view v-if="phase === 'revealed'" :key="revealBurstKey" class="oracle-sparks">
          <view v-for="n in 8" :key="n" :class="['oracle-spark', `oracle-spark--${n}`]" />
        </view>

        <!-- 单道滚筒模式 -->
        <view
          v-if="effectiveMode === 'single'"
          :class="['oracle-window', 'oracle-window--single', { 'oracle-window--revealed': phase === 'revealed' }]"
        >
          <view class="oracle-window__fade oracle-window__fade--top" />
          <view class="oracle-window__fade oracle-window__fade--bottom" />

          <view
            v-if="phase === 'revealed' && primaryDish"
            :key="`stamp-${revealBurstKey}`"
            class="oracle-stamp"
          >
            <text class="oracle-stamp__text">今日天选</text>
          </view>

          <view class="oracle-reel" :style="primaryReelStyle">
            <view
              v-for="(dish, index) in primaryStrip"
              :key="`s-${index}-${dish.id}`"
              class="oracle-slot oracle-slot--single"
            >
              <view class="oracle-slot__media">
                <image
                  v-if="resolveDishImage(dish)"
                  class="oracle-slot__img"
                  :src="resolveDishImage(dish)"
                  mode="aspectFill"
                  @error="markImageFailed(dish)"
                />
                <view v-else class="oracle-slot__empty">
                  <line-icon name="hot-dish" size="64rpx" />
                </view>
                <view v-if="getDishCartCount(dish.id) > 0" class="oracle-slot__cart-tag">
                  菜篮 ×{{ getDishCartCount(dish.id) }}
                </view>
              </view>

              <view class="oracle-slot__meta">
                <text class="oracle-slot__name">{{ dish.name }}</text>
                <view v-if="dish.tags.length > 0" class="oracle-slot__tags">
                  <text v-for="tag in dish.tags.slice(0, 3)" :key="tag" class="oracle-slot__tag">{{ tag }}</text>
                </view>
                <text v-if="dish.description" class="oracle-slot__desc">{{ dish.description }}</text>
                <text v-else class="oracle-slot__desc oracle-slot__desc--soft">热气腾腾的好选择，今晚就安排上吧</text>
              </view>
            </view>
          </view>
        </view>

        <!-- 配一桌双滚筒错峰停稳模式 -->
        <view
          v-else
          :class="['oracle-combo', { 'oracle-combo--revealed': phase === 'revealed' }]"
        >
          <view
            v-if="phase === 'revealed' && pickedDishes.length >= 2"
            :key="`combo-stamp-${revealBurstKey}`"
            class="oracle-stamp oracle-stamp--combo"
          >
            <text class="oracle-stamp__text">绝佳搭配</text>
          </view>

          <view class="oracle-combo__col">
            <text class="oracle-combo__label">主灵感</text>
            <view :class="['oracle-window', 'oracle-window--pair', { 'oracle-window--revealed': phase === 'revealed' }]">
              <view class="oracle-window__fade oracle-window__fade--top" />
              <view class="oracle-window__fade oracle-window__fade--bottom" />
              <view class="oracle-reel" :style="primaryReelStyle">
                <view
                  v-for="(dish, index) in primaryStrip"
                  :key="`c1-${index}-${dish.id}`"
                  class="oracle-slot oracle-slot--pair"
                >
                  <view class="oracle-slot__media oracle-slot__media--pair">
                    <image
                      v-if="resolveDishImage(dish)"
                      class="oracle-slot__img"
                      :src="resolveDishImage(dish)"
                      mode="aspectFill"
                      @error="markImageFailed(dish)"
                    />
                    <view v-else class="oracle-slot__empty">
                      <line-icon name="hot-dish" size="52rpx" />
                    </view>
                  </view>
                  <text class="oracle-slot__name oracle-slot__name--pair">{{ dish.name }}</text>
                  <text v-if="dish.tags[0]" class="oracle-slot__tag oracle-slot__tag--mini">{{ dish.tags[0] }}</text>
                </view>
              </view>
            </view>
          </view>

          <view class="oracle-combo__plus">+</view>

          <view class="oracle-combo__col">
            <text class="oracle-combo__label">好搭档</text>
            <view :class="['oracle-window', 'oracle-window--pair', { 'oracle-window--revealed': phase === 'revealed' }]">
              <view class="oracle-window__fade oracle-window__fade--top" />
              <view class="oracle-window__fade oracle-window__fade--bottom" />
              <view class="oracle-reel" :style="secondaryReelStyle">
                <view
                  v-for="(dish, index) in secondaryStrip"
                  :key="`c2-${index}-${dish.id}`"
                  class="oracle-slot oracle-slot--pair"
                >
                  <view class="oracle-slot__media oracle-slot__media--pair">
                    <image
                      v-if="resolveDishImage(dish)"
                      class="oracle-slot__img"
                      :src="resolveDishImage(dish)"
                      mode="aspectFill"
                      @error="markImageFailed(dish)"
                    />
                    <view v-else class="oracle-slot__empty">
                      <line-icon name="hot-dish" size="52rpx" />
                    </view>
                  </view>
                  <text class="oracle-slot__name oracle-slot__name--pair">{{ dish.name }}</text>
                  <text v-if="dish.tags[0]" class="oracle-slot__tag oracle-slot__tag--mini">{{ dish.tags[0] }}</text>
                </view>
              </view>
            </view>
          </view>
        </view>
      </view>

      <!-- 底部操作区 -->
      <view class="oracle-actions">
        <button
          class="oracle-actions__reroll"
          hover-class="oracle-btn--pressed"
          :disabled="isRolling || currentPool.length === 0"
          @tap="startRoll"
        >
          {{ isRolling ? '摇签中…' : (effectiveMode === 'combo' ? '换一组' : '再摇一次') }}
        </button>
        <button
          class="oracle-actions__pick"
          hover-class="oracle-btn--pressed"
          :disabled="isRolling || pickedDishes.length === 0"
          @tap="confirmPick"
        >
          <line-icon name="cart" size="30rpx" />
          <text>{{ effectiveMode === 'combo' ? '两道一起加入' : '加入今晚菜单' }}</text>
        </button>
      </view>
    </view>
  </app-bottom-sheet>
</template>

<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import type { Dish, DishCategory } from '../../types/dish'
import { useVariantImage } from '../../hooks/use-variant-image'
import {
  ALL_ORACLE_CATEGORY_ID,
  buildOracleCategoryOptions,
  buildReelStrip,
  getOraclePool,
  pickOracleDishes,
  type OracleMode
} from '../../utils/dish-oracle'
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'
import AppBottomSheet from '../app-bottom-sheet/index.vue'
import LineIcon from '../line-icon/index.vue'

const SINGLE_SLOT_HEIGHT_RPX = 344
const PAIR_SLOT_HEIGHT_RPX = 276
const SINGLE_ROLL_DURATION_MS = 1240
const COMBO_FIRST_DURATION_MS = 1100
const COMBO_SECOND_DURATION_MS = 1380

const props = defineProps<{
  open: boolean
  categories: DishCategory[]
  cartCountMap?: Record<string, number>
}>()

const emit = defineEmits<{
  close: []
  pick: [dishes: Dish[]]
}>()

const { getSrc: getDishImageSrc, markFailed: markDishImageFailed } = useVariantImage('thumbnail')

const mode = ref<OracleMode>('single')
const selectedCategoryId = ref<string>(ALL_ORACLE_CATEGORY_ID)
const phase = ref<'idle' | 'rolling' | 'revealed'>('idle')
const revealBurstKey = ref(0)

const primaryStrip = ref<Dish[]>([])
const secondaryStrip = ref<Dish[]>([])
const primaryOffsetRpx = ref(0)
const secondaryOffsetRpx = ref(0)
const primaryAnimating = ref(false)
const secondaryAnimating = ref(false)
const pickedDishes = ref<Dish[]>([])

const activeTimers: Array<ReturnType<typeof setTimeout>> = []

const categoryOptions = computed(() => buildOracleCategoryOptions(props.categories))
const currentPool = computed(() => getOraclePool(props.categories, selectedCategoryId.value))
const effectiveMode = computed<OracleMode>(() => (
  mode.value === 'combo' && currentPool.value.length >= 2 ? 'combo' : 'single'
))
const isRolling = computed(() => phase.value === 'rolling')
const primaryDish = computed(() => pickedDishes.value[0] ?? null)
const contentKey = computed(() => `${effectiveMode.value}-${selectedCategoryId.value}-${categoryOptions.value.length}`)

const heroSubtitle = computed(() => {
  const poolSize = currentPool.value.length
  if (effectiveMode.value === 'combo') {
    return `从 ${poolSize} 道美味里摇出一对绝佳搭配`
  }
  return `从 ${poolSize} 道菜里抽一支今日灵感签`
})

const primaryReelStyle = computed(() => {
  const duration = effectiveMode.value === 'combo' ? COMBO_FIRST_DURATION_MS : SINGLE_ROLL_DURATION_MS
  return {
    transform: `translate3d(0, -${primaryOffsetRpx.value}rpx, 0)`,
    transition: primaryAnimating.value
      ? `transform ${duration}ms cubic-bezier(0.12, 0.90, 0.22, 1)`
      : 'none'
  }
})

const secondaryReelStyle = computed(() => ({
  transform: `translate3d(0, -${secondaryOffsetRpx.value}rpx, 0)`,
  transition: secondaryAnimating.value
    ? `transform ${COMBO_SECOND_DURATION_MS}ms cubic-bezier(0.12, 0.90, 0.22, 1)`
    : 'none'
}))

function clearAllTimers () {
  while (activeTimers.length > 0) {
    const timer = activeTimers.pop()
    if (timer) clearTimeout(timer)
  }
}

function scheduleTimer (fn: () => void, delayMs: number) {
  const timer = setTimeout(fn, delayMs)
  activeTimers.push(timer)
}

function resolveDishImage (dish: Dish) {
  return getDishImageSrc(dish.imageUrl, dish.id)
}

function markImageFailed (dish: Dish) {
  markDishImageFailed(dish.imageUrl, dish.id)
}

function getDishCartCount (dishId: string) {
  return props.cartCountMap?.[dishId] ?? 0
}

function startRoll () {
  const pool = currentPool.value
  if (pool.length === 0) return

  clearAllTimers()

  const previousIds = pickedDishes.value.map(dish => dish.id)
  const nextPicks = pickOracleDishes(props.categories, {
    categoryId: selectedCategoryId.value,
    mode: effectiveMode.value,
    excludeIds: previousIds
  })
  if (nextPicks.length === 0) return

  const prevFirst = pickedDishes.value[0] ?? null
  const prevSecond = pickedDishes.value[1] ?? null

  // 仅 1 道菜时跳过滚动，直接揭晓
  if (pool.length === 1) {
    primaryAnimating.value = false
    secondaryAnimating.value = false
    primaryStrip.value = [nextPicks[0]]
    secondaryStrip.value = []
    primaryOffsetRpx.value = 0
    secondaryOffsetRpx.value = 0
    pickedDishes.value = nextPicks
    phase.value = 'revealed'
    revealBurstKey.value += 1
    triggerMediumHaptic()
    return
  }

  phase.value = 'rolling'
  primaryAnimating.value = false
  secondaryAnimating.value = false
  primaryOffsetRpx.value = 0
  secondaryOffsetRpx.value = 0

  const firstStrip = buildReelStrip(pool, nextPicks[0], {
    length: effectiveMode.value === 'combo' ? 10 : 12,
    startDish: prevFirst
  })
  primaryStrip.value = firstStrip

  const secondStrip = effectiveMode.value === 'combo' && nextPicks[1]
    ? buildReelStrip(pool, nextPicks[1], {
        length: 13,
        startDish: prevSecond
      })
    : []
  secondaryStrip.value = secondStrip
  pickedDishes.value = nextPicks

  // 递减震动节奏模拟机械滚筒由快变慢
  triggerLightHaptic()
  const hapticSchedule = effectiveMode.value === 'combo'
    ? [95, 220, 380, 580, 840, COMBO_FIRST_DURATION_MS + 20]
    : [95, 220, 380, 590, 860]
  for (const delay of hapticSchedule) {
    scheduleTimer(() => {
      triggerLightHaptic()
    }, delay)
  }

  const slotHeight = effectiveMode.value === 'combo' ? PAIR_SLOT_HEIGHT_RPX : SINGLE_SLOT_HEIGHT_RPX
  const finishDelay = effectiveMode.value === 'combo'
    ? COMBO_SECOND_DURATION_MS + 40
    : SINGLE_ROLL_DURATION_MS + 40

  nextTick(() => {
    scheduleTimer(() => {
      primaryAnimating.value = true
      primaryOffsetRpx.value = (firstStrip.length - 1) * slotHeight
      if (secondStrip.length > 0) {
        secondaryAnimating.value = true
        secondaryOffsetRpx.value = (secondStrip.length - 1) * slotHeight
      }
    }, 36)
  })

  scheduleTimer(() => {
    phase.value = 'revealed'
    revealBurstKey.value += 1
    triggerMediumHaptic()
  }, finishDelay)
}

function switchMode (nextMode: OracleMode) {
  if (isRolling.value || mode.value === nextMode) return
  if (nextMode === 'combo' && currentPool.value.length < 2) return
  mode.value = nextMode
  startRoll()
}

function selectCategory (categoryId: string) {
  if (isRolling.value || selectedCategoryId.value === categoryId) return
  selectedCategoryId.value = categoryId
  if (mode.value === 'combo' && getOraclePool(props.categories, categoryId).length < 2) {
    mode.value = 'single'
  }
  startRoll()
}

function confirmPick () {
  if (isRolling.value || pickedDishes.value.length === 0) return
  triggerMediumHaptic()
  emit('pick', [...pickedDishes.value])
}

function handleClose () {
  clearAllTimers()
  phase.value = 'idle'
  emit('close')
}

watch(
  categoryOptions,
  (options) => {
    if (options.some(option => option.id === selectedCategoryId.value)) return
    selectedCategoryId.value = ALL_ORACLE_CATEGORY_ID
  }
)

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      selectedCategoryId.value = ALL_ORACLE_CATEGORY_ID
      startRoll()
    } else {
      clearAllTimers()
      phase.value = 'idle'
      primaryAnimating.value = false
      secondaryAnimating.value = false
    }
  }
)

onUnmounted(() => {
  clearAllTimers()
})
</script>

<style lang="scss">
.oracle-card {
  position: relative;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--card);
}

.oracle-hero {
  position: relative;
  padding: 28rpx 26rpx 20rpx;
  overflow: hidden;
  background: linear-gradient(155deg, var(--primary-bg) 0%, var(--paper) 64%, var(--card) 100%);
  border-bottom: 1rpx solid var(--border-soft);
}

.oracle-hero__orb {
  position: absolute;
  top: -70rpx;
  right: -46rpx;
  width: 220rpx;
  height: 220rpx;
  border-radius: 50%;
  background: radial-gradient(circle, var(--deco-petal-soft) 0%, transparent 72%);
  pointer-events: none;
}

.oracle-hero__petal {
  position: absolute;
  top: 16rpx;
  right: 18rpx;
  opacity: 0.42;
  pointer-events: none;
}

.oracle-hero__top {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14rpx;
}

.oracle-hero__badge {
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
  padding: 8rpx 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--primary-strong);
  font-size: 24rpx;
  font-weight: 700;
  box-shadow: var(--card-shadow-sm);
}

.oracle-mode {
  display: inline-flex;
  padding: 4rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
}

.oracle-mode__btn {
  display: inline-flex;
  height: 48rpx;
  padding: 0 18rpx;
  margin: 0;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--text-secondary);
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1;
  transition: background-color 160ms ease, color 160ms ease;
}

.oracle-mode__btn::after,
.oracle-cat::after,
.oracle-actions__reroll::after,
.oracle-actions__pick::after {
  border: 0;
}

.oracle-mode__btn--active {
  background: var(--card);
  color: var(--primary-strong);
  font-weight: 700;
  box-shadow: var(--card-shadow-sm);
}

.oracle-mode__btn[disabled] {
  opacity: 0.48;
}

.oracle-hero__subtitle {
  position: relative;
  z-index: 2;
  display: block;
  margin-top: 14rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.4;
}

.oracle-cats {
  position: relative;
  z-index: 2;
  margin-top: 16rpx;
  white-space: nowrap;
}

.oracle-cats__row {
  display: inline-flex;
  gap: 10rpx;
  padding-right: 12rpx;
}

.oracle-cat {
  display: inline-flex;
  height: 50rpx;
  padding: 0 20rpx;
  margin: 0;
  align-items: center;
  justify-content: center;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1;
}

.oracle-cat--active {
  border-color: var(--primary);
  background: var(--primary);
  color: #fff;
}

.oracle-cat[disabled] {
  opacity: 0.6;
}

.oracle-stage {
  position: relative;
  padding: 24rpx 24rpx 20rpx;
  background: var(--card);
}

.oracle-window {
  position: relative;
  overflow: hidden;
  border: 2rpx solid var(--border-soft);
  border-radius: 28rpx;
  background: linear-gradient(180deg, var(--paper) 0%, var(--card) 50%, var(--paper) 100%);
  box-shadow: inset 0 2rpx 12rpx rgba(0, 0, 0, 0.03);
  transition: border-color 240ms ease, box-shadow 240ms ease;
}

.oracle-window--single {
  height: 344rpx;
}

.oracle-window--pair {
  height: 276rpx;
}

.oracle-window--revealed {
  border-color: var(--border-strong);
  box-shadow: 0 8rpx 28rpx var(--brand-shadow);
}

.oracle-window__fade {
  position: absolute;
  left: 0;
  right: 0;
  z-index: 3;
  height: 34rpx;
  pointer-events: none;
}

.oracle-window__fade--top {
  top: 0;
  background: linear-gradient(180deg, var(--paper) 0%, transparent 100%);
}

.oracle-window__fade--bottom {
  bottom: 0;
  background: linear-gradient(0deg, var(--paper) 0%, transparent 100%);
}

.oracle-reel {
  will-change: transform;
}

.oracle-slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  text-align: center;
}

.oracle-slot--single {
  height: 344rpx;
  padding: 22rpx 24rpx;
}

.oracle-slot--pair {
  height: 276rpx;
  padding: 18rpx 12rpx;
}

.oracle-slot__media {
  position: relative;
  width: 164rpx;
  height: 164rpx;
  flex-shrink: 0;
  overflow: hidden;
  border: 2rpx solid var(--border-soft);
  border-radius: 28rpx;
  background: var(--paper-warm);
  box-shadow: var(--card-shadow-sm);
}

.oracle-slot__media--pair {
  width: 136rpx;
  height: 136rpx;
  border-radius: 24rpx;
}

.oracle-slot__img {
  display: block;
  width: 100%;
  height: 100%;
}

.oracle-slot__empty {
  display: flex;
  width: 100%;
  height: 100%;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}

.oracle-slot__cart-tag {
  position: absolute;
  right: 6rpx;
  bottom: 6rpx;
  padding: 2rpx 10rpx;
  border-radius: var(--radius-pill);
  background: var(--overlay-strong);
  color: #fff;
  font-size: 18rpx;
  font-weight: 600;
}

.oracle-slot__meta {
  display: flex;
  width: 100%;
  margin-top: 16rpx;
  flex-direction: column;
  align-items: center;
}

.oracle-slot__name {
  display: block;
  max-width: 100%;
  overflow: hidden;
  color: var(--text);
  font-size: 32rpx;
  font-weight: 700;
  line-height: 1.25;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.oracle-slot__name--pair {
  margin-top: 14rpx;
  font-size: 25rpx;
}

.oracle-slot__tags {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8rpx;
  margin-top: 8rpx;
}

.oracle-slot__tag {
  padding: 4rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 19rpx;
  font-weight: 600;
}

.oracle-slot__tag--mini {
  margin-top: 8rpx;
  padding: 3rpx 12rpx;
  font-size: 18rpx;
}

.oracle-slot__desc {
  display: -webkit-box;
  max-width: 460rpx;
  margin-top: 8rpx;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 21rpx;
  line-height: 1.4;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
}

.oracle-slot__desc--soft {
  color: var(--text-tertiary);
}

.oracle-combo {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.oracle-combo__col {
  min-width: 0;
  flex: 1;
}

.oracle-combo__label {
  display: block;
  margin-bottom: 10rpx;
  color: var(--text-secondary);
  font-size: 21rpx;
  font-weight: 600;
  text-align: center;
}

.oracle-combo__plus {
  display: flex;
  width: 44rpx;
  height: 44rpx;
  margin-top: 28rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 1rpx solid var(--border);
  border-radius: 50%;
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 28rpx;
  font-weight: 700;
}

.oracle-stamp {
  position: absolute;
  top: 16rpx;
  right: 16rpx;
  z-index: 6;
  padding: 6rpx 16rpx;
  border: 2rpx solid var(--primary);
  border-radius: 14rpx;
  background: var(--primary-bg);
  box-shadow: var(--card-shadow-sm);
  transform: rotate(-8deg);
  animation: oracle-stamp-drop 340ms cubic-bezier(0.22, 1.32, 0.36, 1) both;
}

.oracle-stamp--combo {
  top: -6rpx;
  right: 6rpx;
}

.oracle-stamp__text {
  color: var(--primary-strong);
  font-size: 20rpx;
  font-weight: 700;
  letter-spacing: 1rpx;
}

.oracle-sparks {
  position: absolute;
  inset: 0;
  z-index: 5;
  pointer-events: none;
  overflow: hidden;
}

.oracle-spark {
  position: absolute;
  top: 46%;
  left: 50%;
  width: 14rpx;
  height: 14rpx;
  border-radius: 50% 50% 50% 2rpx;
  opacity: 0;
}

.oracle-spark--1 {
  background: var(--primary);
  animation: oracle-spark-1 680ms ease-out forwards;
}

.oracle-spark--2 {
  background: var(--primary-light);
  animation: oracle-spark-2 720ms ease-out forwards;
}

.oracle-spark--3 {
  background: var(--accent);
  animation: oracle-spark-3 660ms ease-out forwards;
}

.oracle-spark--4 {
  background: var(--primary);
  animation: oracle-spark-4 700ms ease-out forwards;
}

.oracle-spark--5 {
  background: var(--primary-light);
  animation: oracle-spark-5 690ms ease-out forwards;
}

.oracle-spark--6 {
  background: var(--accent);
  animation: oracle-spark-6 730ms ease-out forwards;
}

.oracle-spark--7 {
  background: var(--primary);
  animation: oracle-spark-7 670ms ease-out forwards;
}

.oracle-spark--8 {
  background: var(--primary-light);
  animation: oracle-spark-8 710ms ease-out forwards;
}

.oracle-actions {
  display: flex;
  gap: 14rpx;
  padding: 18rpx 24rpx 24rpx;
  border-top: 1rpx solid var(--border-soft);
  background: var(--card);
}

.oracle-actions__reroll,
.oracle-actions__pick {
  display: flex;
  height: 82rpx;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  margin: 0;
  border-radius: var(--radius-pill);
  font-size: 26rpx;
  font-weight: 700;
  line-height: 1;
  transition: transform 120ms ease, opacity 120ms ease;
}

.oracle-actions__reroll {
  flex: 1;
  border: 1rpx solid var(--border);
  background: var(--paper-warm);
  color: var(--text);
}

.oracle-actions__pick {
  flex: 1.55;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  box-shadow: var(--cta-shadow);
}

.oracle-actions__reroll[disabled],
.oracle-actions__pick[disabled] {
  opacity: 0.52;
  box-shadow: none;
}

.oracle-btn--pressed {
  transform: scale(0.96);
}

@keyframes oracle-stamp-drop {
  0% {
    opacity: 0;
    transform: scale(1.75) rotate(-18deg);
  }
  70% {
    opacity: 1;
    transform: scale(0.94) rotate(-6deg);
  }
  100% {
    opacity: 1;
    transform: scale(1) rotate(-8deg);
  }
}

@keyframes oracle-spark-1 {
  0% { opacity: 0.95; transform: translate(-50%, -50%) scale(0.5); }
  100% { opacity: 0; transform: translate(-210rpx, -130rpx) rotate(120deg) scale(1.1); }
}

@keyframes oracle-spark-2 {
  0% { opacity: 0.95; transform: translate(-50%, -50%) scale(0.5); }
  100% { opacity: 0; transform: translate(195rpx, -125rpx) rotate(-110deg) scale(1.2); }
}

@keyframes oracle-spark-3 {
  0% { opacity: 0.9; transform: translate(-50%, -50%) scale(0.5); }
  100% { opacity: 0; transform: translate(-235rpx, 20rpx) rotate(80deg) scale(1); }
}

@keyframes oracle-spark-4 {
  0% { opacity: 0.9; transform: translate(-50%, -50%) scale(0.5); }
  100% { opacity: 0; transform: translate(230rpx, 30rpx) rotate(-95deg) scale(1); }
}

@keyframes oracle-spark-5 {
  0% { opacity: 0.9; transform: translate(-50%, -50%) scale(0.5); }
  100% { opacity: 0; transform: translate(-165rpx, 125rpx) rotate(140deg) scale(1.1); }
}

@keyframes oracle-spark-6 {
  0% { opacity: 0.9; transform: translate(-50%, -50%) scale(0.5); }
  100% { opacity: 0; transform: translate(170rpx, 120rpx) rotate(-130deg) scale(1.1); }
}

@keyframes oracle-spark-7 {
  0% { opacity: 0.9; transform: translate(-50%, -50%) scale(0.5); }
  100% { opacity: 0; transform: translate(-40rpx, -165rpx) rotate(60deg) scale(0.95); }
}

@keyframes oracle-spark-8 {
  0% { opacity: 0.9; transform: translate(-50%, -50%) scale(0.5); }
  100% { opacity: 0; transform: translate(55rpx, -158rpx) rotate(-70deg) scale(0.95); }
}
</style>
