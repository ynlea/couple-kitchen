<template>
  <app-bottom-sheet
    :open="open"
    title="加入买菜清单"
    :description="sheetDescription"
    icon="cart"
    variant="floating"
    @close="handleClose"
  >
    <view class="sis-body">
      <view v-if="isLoading" class="sis-state">
        <text class="sis-state__text">正在汇总食材…</text>
      </view>

      <view v-else-if="loadError" class="sis-state">
        <text class="sis-state__error">{{ loadError }}</text>
        <button class="sis-retry-btn" @tap="loadPreview">重试</button>
      </view>

      <view v-else-if="!preview || preview.items.length === 0" class="sis-state">
        <line-icon name="note" size="64rpx" />
        <text class="sis-state__title">暂无可导入的食材</text>
        <text class="sis-state__text">
          {{ emptyHint }}
        </text>
      </view>

      <template v-else>
        <view v-if="preview.alreadyImportedOrder" class="sis-notice sis-notice--warn">
          <line-icon name="info" size="28rpx" />
          <text class="sis-notice__text">这份订单已有食材在买菜清单里，可按需勾选补加</text>
        </view>

        <view v-if="preview.dishesWithoutRecipe.length > 0" class="sis-notice">
          <line-icon name="note" size="28rpx" />
          <text class="sis-notice__text">
            暂未写菜谱：{{ preview.dishesWithoutRecipe.join('、') }}
          </text>
        </view>

        <view class="sis-quick-bar">
          <text class="sis-quick-bar__count">已选 {{ selectedCount }} / {{ preview.items.length }} 项</text>
          <view class="sis-quick-bar__actions">
            <button class="sis-chip-btn" @tap="selectRecommended">仅选主料</button>
            <button class="sis-chip-btn" @tap="selectAll">全选</button>
          </view>
        </view>

        <scroll-view :scroll-y="true" class="sis-scroll">
          <!-- 主料/建议购买 -->
          <view v-if="primaryItems.length > 0" class="sis-group">
            <text class="sis-group__title">建议购买（{{ primaryItems.length }}）</text>
            <view
              v-for="item in primaryItems"
              :key="item.key"
              :class="['sis-row', { 'sis-row--selected': isSelected(item.key) }]"
              @tap="toggleKey(item.key)"
            >
              <view :class="['sis-check', { 'sis-check--on': isSelected(item.key) }]">
                <text v-if="isSelected(item.key)" class="sis-check__mark">✓</text>
              </view>
              <view class="sis-row__main">
                <view class="sis-row__top">
                  <text class="sis-row__name">{{ item.name }}</text>
                  <text class="sis-row__amount">{{ formatAmount(item) }}</text>
                </view>
                <view class="sis-row__sub">
                  <text class="sis-row__cat">{{ INGREDIENT_CATEGORY_LABELS[item.category] }}</text>
                  <text v-if="item.prepNote" class="sis-row__note">· {{ item.prepNote }}</text>
                  <text v-if="item.sourceEntries.length > 1" class="sis-row__source">
                    · 合并 {{ item.sourceEntries.length }} 道菜
                  </text>
                </view>
              </view>
            </view>
          </view>

          <!-- 调料与可选（默认不勾） -->
          <view v-if="seasoningItems.length > 0" class="sis-group">
            <text class="sis-group__title">调料与可选（默认不勾，缺了可补选）</text>
            <view
              v-for="item in seasoningItems"
              :key="item.key"
              :class="['sis-row', { 'sis-row--selected': isSelected(item.key) }]"
              @tap="toggleKey(item.key)"
            >
              <view :class="['sis-check', { 'sis-check--on': isSelected(item.key) }]">
                <text v-if="isSelected(item.key)" class="sis-check__mark">✓</text>
              </view>
              <view class="sis-row__main">
                <view class="sis-row__top">
                  <text class="sis-row__name">
                    {{ item.name }}<text v-if="item.isOptional" class="sis-row__opt">（可选）</text>
                  </text>
                  <text class="sis-row__amount">{{ formatAmount(item) }}</text>
                </view>
                <view class="sis-row__sub">
                  <text class="sis-row__cat">{{ INGREDIENT_CATEGORY_LABELS[item.category] }}</text>
                  <text v-if="item.prepNote" class="sis-row__note">· {{ item.prepNote }}</text>
                </view>
              </view>
            </view>
          </view>
        </scroll-view>

        <view class="sis-footer">
          <button
            class="sis-submit-btn"
            :disabled="isSubmitting || selectedCount === 0"
            @tap="confirmImport"
          >
            {{ isSubmitting ? '正在加入…' : `加入买菜清单（${selectedCount} 项）` }}
          </button>
        </view>
      </template>
    </view>
  </app-bottom-sheet>
</template>

<script setup lang="ts">
import Taro from '@tarojs/taro'
import { computed, ref, watch } from 'vue'
import AppBottomSheet from '../app-bottom-sheet/index.vue'
import LineIcon from '../line-icon/index.vue'
import { SHOPPING_LIST_ROUTE } from '../../constants/navigation'
import { previewShoppingListImport } from '../../services/shopping-list'
import { useAuthStore } from '../../stores/auth'
import { useShoppingListStore } from '../../stores/shopping-list'
import type {
  ImportShoppingListItemInput,
  PreviewShoppingListCandidate,
  PreviewShoppingListResponse
} from '../../types/recipe'
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'
import {
  formatIngredientAmount,
  INGREDIENT_CATEGORY_LABELS
} from '../../utils/recipe-helpers'

const props = defineProps<{
  open: boolean
  orderId?: string | null
  dishId?: string | null
  servings?: number
}>()

const emit = defineEmits<{
  close: []
  imported: [count: number]
}>()

const authStore = useAuthStore()
const shoppingListStore = useShoppingListStore()

const isLoading = ref(false)
const isSubmitting = ref(false)
const loadError = ref('')
const preview = ref<PreviewShoppingListResponse | null>(null)
const selectedKeys = ref<string[]>([])

const sheetDescription = computed(() => {
  if (!preview.value) return '确认本次需要采购的食材'
  return `${preview.value.sourceLabel} · 调料类默认不勾`
})

const primaryItems = computed(() =>
  (preview.value?.items ?? []).filter(item => item.defaultSelected)
)

const seasoningItems = computed(() =>
  (preview.value?.items ?? []).filter(item => !item.defaultSelected)
)

const selectedCount = computed(() => selectedKeys.value.length)

const emptyHint = computed(() => {
  if (preview.value && preview.value.dishesWithoutRecipe.length > 0) {
    return `${preview.value.dishesWithoutRecipe.join('、')} 还没有录入食材，先补充菜谱后再一键加入`
  }
  return '这道菜还没有录入食材清单'
})

watch(
  () => props.open,
  opened => {
    if (opened) {
      void loadPreview()
    }
  }
)

async function loadPreview () {
  const token = authStore.accessToken
  if (!token) {
    loadError.value = '请先登录后使用买菜清单'
    return
  }
  if (!props.orderId && !props.dishId) {
    loadError.value = '缺少菜品或订单参数'
    return
  }

  isLoading.value = true
  loadError.value = ''
  try {
    const res = await previewShoppingListImport(token, {
      orderId: props.orderId ?? undefined,
      dishId: props.dishId ?? undefined,
      servings: props.servings
    })
    preview.value = res
    selectedKeys.value = res.items
      .filter(item => item.defaultSelected)
      .map(item => item.key)
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '食材汇总失败'
  } finally {
    isLoading.value = false
  }
}

function isSelected (key: string) {
  return selectedKeys.value.includes(key)
}

function toggleKey (key: string) {
  triggerLightHaptic()
  if (selectedKeys.value.includes(key)) {
    selectedKeys.value = selectedKeys.value.filter(item => item !== key)
  } else {
    selectedKeys.value = [...selectedKeys.value, key]
  }
}

function selectRecommended () {
  if (!preview.value) return
  triggerLightHaptic()
  selectedKeys.value = preview.value.items
    .filter(item => item.defaultSelected)
    .map(item => item.key)
}

function selectAll () {
  if (!preview.value) return
  triggerLightHaptic()
  selectedKeys.value = preview.value.items.map(item => item.key)
}

function formatAmount (item: PreviewShoppingListCandidate) {
  return formatIngredientAmount(item, 1) || '未填用量'
}

function handleClose () {
  if (isSubmitting.value) return
  emit('close')
}

async function confirmImport () {
  if (!preview.value || selectedKeys.value.length === 0 || isSubmitting.value) return
  const keySet = new Set(selectedKeys.value)
  const payload: ImportShoppingListItemInput[] = preview.value.items
    .filter(item => keySet.has(item.key))
    .map(item => ({
      name: item.name,
      category: item.category,
      quantity: item.quantity,
      unit: item.unit,
      quantityText: item.quantityText,
      note: item.prepNote,
      sourceEntries: item.sourceEntries
    }))

  isSubmitting.value = true
  try {
    await shoppingListStore.importSelected(payload)
    triggerMediumHaptic()
    emit('imported', payload.length)
    emit('close')
    Taro.showModal({
      title: '已加入买菜清单',
      content: `共合并加入 ${payload.length} 项食材，现在去查看清单吗？`,
      cancelText: '留在本页',
      confirmText: '看清单',
      success: res => {
        if (res.confirm) {
          Taro.navigateTo({ url: SHOPPING_LIST_ROUTE })
        }
      }
    })
  } catch (error) {
    Taro.showToast({
      title: error instanceof Error ? error.message : '加入失败，请重试',
      icon: 'none'
    })
  } finally {
    isSubmitting.value = false
  }
}
</script>

<style lang="scss">
.sis-body {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.sis-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14rpx;
  padding: 44rpx 20rpx;
  text-align: center;
}

.sis-state__title {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 600;
}

.sis-state__text {
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.5;
}

.sis-state__error {
  color: var(--danger);
  font-size: 24rpx;
}

.sis-retry-btn {
  padding: 12rpx 32rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 24rpx;
  line-height: 1.4;
}

.sis-notice {
  display: flex;
  align-items: flex-start;
  gap: 10rpx;
  padding: 14rpx 18rpx;
  border-radius: var(--radius-sm);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.45;
}

.sis-notice--warn {
  background: var(--danger-bg);
  color: var(--danger);
}

.sis-notice__text {
  flex: 1;
}

.sis-quick-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.sis-quick-bar__count {
  color: var(--text-secondary);
  font-size: 23rpx;
}

.sis-quick-bar__actions {
  display: flex;
  gap: 12rpx;
}

.sis-chip-btn {
  padding: 8rpx 18rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.3;
}

.sis-scroll {
  max-height: 52vh;
}

.sis-group {
  margin-bottom: 18rpx;
}

.sis-group__title {
  display: block;
  margin-bottom: 10rpx;
  color: var(--text-tertiary);
  font-size: 22rpx;
  font-weight: 600;
}

.sis-row {
  display: flex;
  align-items: flex-start;
  gap: 16rpx;
  padding: 16rpx 18rpx;
  margin-bottom: 10rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-sm);
  background: var(--card);
}

.sis-row--selected {
  border-color: var(--border-strong);
  background: var(--primary-bg);
}

.sis-check {
  display: flex;
  flex-shrink: 0;
  width: 36rpx;
  height: 36rpx;
  margin-top: 4rpx;
  align-items: center;
  justify-content: center;
  border: 2rpx solid var(--border-strong);
  border-radius: 10rpx;
  background: var(--card);
}

.sis-check--on {
  border-color: var(--primary);
  background: var(--primary);
}

.sis-check__mark {
  color: #ffffff;
  font-size: 22rpx;
  font-weight: 700;
}

.sis-row__main {
  flex: 1;
  min-width: 0;
}

.sis-row__top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12rpx;
}

.sis-row__name {
  color: var(--text);
  font-size: 27rpx;
  font-weight: 600;
}

.sis-row__opt {
  color: var(--text-tertiary);
  font-size: 22rpx;
  font-weight: 400;
}

.sis-row__amount {
  flex-shrink: 0;
  color: var(--primary-strong);
  font-size: 24rpx;
  font-weight: 600;
}

.sis-row__sub {
  display: flex;
  flex-wrap: wrap;
  gap: 6rpx;
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 21rpx;
}

.sis-footer {
  padding-top: 8rpx;
}

.sis-submit-btn {
  width: 100%;
  padding: 22rpx 24rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #ffffff;
  font-size: 28rpx;
  font-weight: 600;
  line-height: 1.3;
  box-shadow: var(--cta-shadow);
}

.sis-submit-btn[disabled] {
  opacity: 0.48;
  box-shadow: none;
}
</style>
