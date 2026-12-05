<template>
  <page-shell
    show-back
    back-title="家庭买菜清单"
    :back-fallback-url="ORDERS_ROUTE"
    :scrollable="false"
  >
    <template #headerAction>
      <button
        v-if="shoppingListStore.uncheckedCount > 0"
        class="sl-header-copy"
        @tap="copyListText"
      >
        复制清单
      </button>
    </template>

    <view class="sl-page">
      <!-- 顶部快捷手补区 -->
      <view class="sl-add-card journal-card">
        <view class="sl-add-row">
          <input
            v-model="manualName"
            class="sl-add-input"
            maxlength="60"
            confirm-type="done"
            placeholder="顺手补一项，如 牛奶 / 抽纸 / 香菜"
            @confirm="handleAddManual"
          />
          <button
            class="sl-add-btn"
            :disabled="!manualName.trim() || isAdding"
            @tap="handleAddManual"
          >
            {{ isAdding ? '添加中' : '添加' }}
          </button>
        </view>
        <view class="sl-add-extra">
          <input
            v-model="manualQtyText"
            class="sl-qty-input"
            maxlength="30"
            placeholder="用量/备注（选填，如 2盒）"
          />
          <scroll-view :scroll-x="true" :show-scrollbar="false" class="sl-cat-strip">
            <view class="sl-cat-strip__row">
              <button
                v-for="cat in INGREDIENT_CATEGORY_ORDER"
                :key="cat"
                :class="['sl-cat-chip', { 'sl-cat-chip--on': manualCategory === cat }]"
                @tap="manualCategory = cat"
              >
                {{ INGREDIENT_CATEGORY_LABELS[cat] }}
              </button>
            </view>
          </scroll-view>
        </view>
      </view>

      <!-- 视角切换 + 计数 -->
      <view class="sl-toolbar">
        <view class="sl-view-tabs">
          <button
            :class="['sl-view-tab', { 'sl-view-tab--on': viewMode === 'category' }]"
            @tap="setViewMode('category')"
          >
            按品类看
          </button>
          <button
            :class="['sl-view-tab', { 'sl-view-tab--on': viewMode === 'dish' }]"
            @tap="setViewMode('dish')"
          >
            按菜品看
          </button>
        </view>
        <text class="sl-count-text">
          待买 {{ shoppingListStore.uncheckedCount }} · 已买 {{ shoppingListStore.checkedCount }}
        </text>
      </view>

      <!-- 列表滚动区 -->
      <scroll-view
        :scroll-y="true"
        :refresher-enabled="true"
        :refresher-triggered="isRefreshing"
        refresher-background="transparent"
        class="sl-scroll"
        @refresherrefresh="handlePullRefresh"
      >
        <view class="sl-list">
          <view v-if="shoppingListStore.isLoading && !shoppingListStore.hasLoaded" class="sl-state journal-card">
            <line-icon name="cart" size="64rpx" />
            <text class="sl-state__title">正在同步家庭买菜清单…</text>
          </view>

          <view v-else-if="shoppingListStore.items.length === 0" class="sl-state journal-card">
            <line-icon name="cart" size="72rpx" />
            <text class="sl-state__title">买菜清单空空的</text>
            <text class="sl-state__desc">可以在订单或菜品详情里一键导入菜谱食材，也可以在上方直接手补</text>
          </view>

          <template v-else>
            <!-- 待买分组 -->
            <view
              v-for="group in uncheckedGroups"
              :key="group.key"
              class="sl-group journal-card"
            >
              <view class="sl-group__head">
                <text class="sl-group__title">{{ group.title }}</text>
                <text class="sl-group__count">{{ group.items.length }}</text>
              </view>

              <view
                v-for="item in group.items"
                :key="item.id"
                class="sl-item"
              >
                <view class="sl-item__main" @tap="handleToggleItem(item.id)">
                  <view class="sl-check" />
                  <view class="sl-item__body">
                    <view class="sl-item__top">
                      <text class="sl-item__name">{{ item.name }}</text>
                      <text class="sl-item__amount">{{ formatAmount(item) }}</text>
                    </view>
                    <view class="sl-item__sub">
                      <text v-if="item.note" class="sl-item__note">{{ item.note }}</text>
                      <text v-if="item.sourceEntries.length > 0" class="sl-item__src-tag">
                        {{ summarizeSources(item) }}
                      </text>
                      <text v-else-if="item.isManual" class="sl-item__src-tag">手动补充</text>
                    </view>
                  </view>
                </view>
                <view class="sl-item__ops">
                  <button
                    v-if="item.sourceEntries.length > 1"
                    class="sl-item__op"
                    @tap="toggleExpanded(item.id)"
                  >
                    {{ expandedIds.includes(item.id) ? '收起' : '明细' }}
                  </button>
                  <button class="sl-item__op sl-item__op--del" @tap="handleDeleteItem(item.id)">
                    删
                  </button>
                </view>

                <view v-if="expandedIds.includes(item.id)" class="sl-sources">
                  <text
                    v-for="(src, idx) in item.sourceEntries"
                    :key="`${item.id}-src-${idx}`"
                    class="sl-sources__row"
                  >
                    · {{ src.dishName }}{{ formatSourceAmount(src) ? `：${formatSourceAmount(src)}` : '' }}
                  </text>
                </view>
              </view>
            </view>

            <!-- 已买区 -->
            <view v-if="checkedItems.length > 0" class="sl-group sl-group--checked journal-card">
              <view class="sl-group__head">
                <text class="sl-group__title">已买好（{{ checkedItems.length }}）</text>
                <button class="sl-clear-inline" @tap="confirmClearChecked">一键清空</button>
              </view>

              <view
                v-for="item in checkedItems"
                :key="item.id"
                class="sl-item sl-item--checked"
              >
                <view class="sl-item__main" @tap="handleToggleItem(item.id)">
                  <view class="sl-check sl-check--on">
                    <text class="sl-check__mark">✓</text>
                  </view>
                  <view class="sl-item__body">
                    <view class="sl-item__top">
                      <text class="sl-item__name">{{ item.name }}</text>
                      <text class="sl-item__amount">{{ formatAmount(item) }}</text>
                    </view>
                  </view>
                </view>
                <button class="sl-item__op sl-item__op--del" @tap="handleDeleteItem(item.id)">删</button>
              </view>
            </view>
          </template>
          <view class="sl-spacer" />
        </view>
      </scroll-view>

      <!-- 底部便捷操作条 -->
      <view v-if="shoppingListStore.items.length > 0" class="sl-foot">
        <button class="sl-foot__btn sl-foot__btn--ghost" @tap="copyListText">
          复制待买清单发微信
        </button>
        <button
          v-if="shoppingListStore.checkedCount > 0"
          class="sl-foot__btn sl-foot__btn--primary"
          @tap="confirmClearChecked"
        >
          清理已买 ({{ shoppingListStore.checkedCount }})
        </button>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { ORDERS_ROUTE } from '../../constants/navigation'
import { useShoppingListStore } from '../../stores/shopping-list'
import { useThemeStore } from '../../stores/theme'
import type {
  IngredientCategory,
  ShoppingListItem,
  ShoppingListSourceEntry
} from '../../types/recipe'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'
import {
  buildShoppingListShareText,
  formatIngredientAmount,
  guessIngredientCategory,
  INGREDIENT_CATEGORY_LABELS,
  INGREDIENT_CATEGORY_ORDER
} from '../../utils/recipe-helpers'

const shoppingListStore = useShoppingListStore()
const themeStore = useThemeStore()

const manualName = ref('')
const manualQtyText = ref('')
const manualCategory = ref<IngredientCategory>('other')
const isAdding = ref(false)
const isRefreshing = ref(false)
const viewMode = ref<'category' | 'dish'>('category')
const expandedIds = ref<string[]>([])

const uncheckedItems = computed(() =>
  shoppingListStore.items.filter(item => !item.isChecked)
)

const checkedItems = computed(() =>
  shoppingListStore.items.filter(item => item.isChecked)
)

const uncheckedGroups = computed(() => {
  if (viewMode.value === 'category') {
    return INGREDIENT_CATEGORY_ORDER
      .map(cat => ({
        key: cat,
        title: INGREDIENT_CATEGORY_LABELS[cat],
        items: uncheckedItems.value.filter(item => item.category === cat)
      }))
      .filter(group => group.items.length > 0)
  }

  // 按来源菜品分组
  const dishMap = new Map<string, ShoppingListItem[]>()
  const manualList: ShoppingListItem[] = []

  for (const item of uncheckedItems.value) {
    if (item.sourceEntries.length === 0) {
      manualList.push(item)
      continue
    }
    const dishNames = [...new Set(item.sourceEntries.map(src => src.dishName))]
    for (const dishName of dishNames) {
      const bucket = dishMap.get(dishName) ?? []
      bucket.push(item)
      dishMap.set(dishName, bucket)
    }
  }

  const groups: Array<{ key: string; title: string; items: ShoppingListItem[] }> = []
  dishMap.forEach((items, title) => {
    groups.push({ key: `dish-${title}`, title, items })
  })
  if (manualList.length > 0) {
    groups.push({ key: 'dish-manual', title: '手动补充 / 杂项', items: manualList })
  }
  return groups
})

useDidShow(() => {
  void refreshList(false)
})

async function refreshList (silent = false) {
  const allowed = await ensureMainPageAccess()
  if (!allowed) return
  try {
    await shoppingListStore.load({ force: true, silent })
  } catch {
    Taro.showToast({ title: '清单刷新失败', icon: 'none' })
  }
}

async function handlePullRefresh () {
  if (isRefreshing.value) return
  isRefreshing.value = true
  triggerLightHaptic()
  try {
    await refreshList(true)
  } finally {
    isRefreshing.value = false
  }
}

function setViewMode (mode: 'category' | 'dish') {
  triggerLightHaptic()
  viewMode.value = mode
}

async function handleAddManual () {
  const name = manualName.value.trim()
  if (!name || isAdding.value) return
  const category = manualCategory.value === 'other'
    ? guessIngredientCategory(name)
    : manualCategory.value

  isAdding.value = true
  try {
    await shoppingListStore.addManualItem({
      name,
      category,
      quantityText: manualQtyText.value.trim() || null
    })
    manualName.value = ''
    manualQtyText.value = ''
    manualCategory.value = 'other'
    triggerMediumHaptic()
  } catch (error) {
    Taro.showToast({
      title: error instanceof Error ? error.message : '添加失败',
      icon: 'none'
    })
  } finally {
    isAdding.value = false
  }
}

async function handleToggleItem (itemId: string) {
  triggerLightHaptic()
  try {
    await shoppingListStore.toggleChecked(itemId)
  } catch {
    Taro.showToast({ title: '更新失败，请重试', icon: 'none' })
  }
}

async function handleDeleteItem (itemId: string) {
  triggerLightHaptic()
  try {
    await shoppingListStore.removeItem(itemId)
  } catch {
    Taro.showToast({ title: '删除失败', icon: 'none' })
  }
}

function toggleExpanded (itemId: string) {
  triggerLightHaptic()
  if (expandedIds.value.includes(itemId)) {
    expandedIds.value = expandedIds.value.filter(id => id !== itemId)
  } else {
    expandedIds.value = [...expandedIds.value, itemId]
  }
}

function confirmClearChecked () {
  if (shoppingListStore.checkedCount === 0) return
  Taro.showModal({
    title: '清理已买项目',
    content: `确定移除全部 ${shoppingListStore.checkedCount} 项已买好的食材吗？`,
    confirmText: '清理',
    confirmColor: themeStore.chrome.confirm,
    success: async res => {
      if (!res.confirm) return
      try {
        await shoppingListStore.clearChecked()
        triggerMediumHaptic()
        Taro.showToast({ title: '已清理', icon: 'success' })
      } catch {
        Taro.showToast({ title: '清理失败', icon: 'none' })
      }
    }
  })
}

function copyListText () {
  triggerLightHaptic()
  const text = buildShoppingListShareText(shoppingListStore.items)
  Taro.setClipboardData({
    data: text,
    success: () => {
      Taro.showToast({ title: '已复制清单，可发给微信好友', icon: 'none' })
    }
  })
}

function formatAmount (item: ShoppingListItem) {
  return formatIngredientAmount(item, 1)
}

function formatSourceAmount (entry: ShoppingListSourceEntry) {
  return formatIngredientAmount(
    {
      quantity: entry.quantity ?? null,
      unit: entry.unit ?? null,
      quantityText: entry.quantityText ?? null
    },
    1
  )
}

function summarizeSources (item: ShoppingListItem) {
  const names = [...new Set(item.sourceEntries.map(entry => entry.dishName))]
  if (names.length <= 2) return names.join('、')
  return `${names.slice(0, 2).join('、')} 等 ${names.length} 道菜`
}
</script>

<style lang="scss">
.sl-page {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
}

.sl-header-copy {
  margin: 0;
  padding: 8rpx 20rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.3;
}

.sl-add-card {
  margin: 14rpx 28rpx 12rpx;
  padding: 20rpx;
}

.sl-add-row {
  display: flex;
  gap: 12rpx;
  align-items: center;
}

.sl-add-input {
  flex: 1;
  height: 70rpx;
  padding: 0 20rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--paper);
  color: var(--text);
  font-size: 25rpx;
}

.sl-add-btn {
  flex-shrink: 0;
  margin: 0;
  padding: 0 28rpx;
  height: 70rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #ffffff;
  font-size: 25rpx;
  font-weight: 600;
  line-height: 70rpx;
}

.sl-add-btn[disabled] {
  opacity: 0.45;
}

.sl-add-extra {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  margin-top: 12rpx;
}

.sl-qty-input {
  width: 100%;
  height: 60rpx;
  padding: 0 18rpx;
  box-sizing: border-box;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-sm);
  background: var(--paper);
  color: var(--text);
  font-size: 23rpx;
}

.sl-cat-strip {
  white-space: nowrap;
}

.sl-cat-strip__row {
  display: inline-flex;
  gap: 8rpx;
}

.sl-cat-chip {
  margin: 0;
  padding: 6rpx 16rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper);
  color: var(--text-secondary);
  font-size: 21rpx;
  line-height: 1.3;
}

.sl-cat-chip--on {
  border-color: var(--primary);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 600;
}

.sl-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4rpx 28rpx 12rpx;
}

.sl-view-tabs {
  display: flex;
  gap: 8rpx;
}

.sl-view-tab {
  margin: 0;
  padding: 8rpx 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.3;
}

.sl-view-tab--on {
  border-color: var(--primary);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 600;
}

.sl-count-text {
  color: var(--text-tertiary);
  font-size: 22rpx;
}

.sl-scroll {
  flex: 1;
  min-height: 0;
}

.sl-list {
  padding: 6rpx 28rpx 24rpx;
}

.sl-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14rpx;
  padding: 64rpx 32rpx;
  text-align: center;
}

.sl-state__title {
  color: var(--text);
  font-size: 29rpx;
  font-weight: 600;
}

.sl-state__desc {
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.5;
}

.sl-group {
  padding: 20rpx 22rpx;
  margin-bottom: 18rpx;
}

.sl-group--checked {
  opacity: 0.78;
}

.sl-group__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12rpx;
}

.sl-group__title {
  color: var(--primary-strong);
  font-size: 25rpx;
  font-weight: 700;
}

.sl-group__count {
  padding: 2rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 21rpx;
  font-weight: 600;
}

.sl-clear-inline {
  margin: 0;
  padding: 6rpx 16rpx;
  border-radius: var(--radius-pill);
  background: var(--danger-bg);
  color: var(--danger);
  font-size: 21rpx;
  line-height: 1.3;
}

.sl-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12rpx;
  padding: 14rpx 0;
  border-bottom: 1rpx solid var(--border-soft);
}

.sl-item:last-child {
  border-bottom: none;
}

.sl-item--checked .sl-item__name,
.sl-item--checked .sl-item__amount {
  color: var(--text-tertiary);
  text-decoration: line-through;
}

.sl-item__main {
  display: flex;
  flex: 1;
  min-width: 0;
  align-items: flex-start;
  gap: 14rpx;
}

.sl-check {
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

.sl-check--on {
  border-color: var(--green);
  background: var(--green);
}

.sl-check__mark {
  color: #ffffff;
  font-size: 22rpx;
  font-weight: 700;
}

.sl-item__body {
  flex: 1;
  min-width: 0;
}

.sl-item__top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12rpx;
}

.sl-item__name {
  color: var(--text);
  font-size: 27rpx;
  font-weight: 600;
}

.sl-item__amount {
  flex-shrink: 0;
  color: var(--primary-strong);
  font-size: 25rpx;
  font-weight: 600;
}

.sl-item__sub {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
  margin-top: 4rpx;
}

.sl-item__note {
  color: var(--text-secondary);
  font-size: 21rpx;
}

.sl-item__src-tag {
  color: var(--text-tertiary);
  font-size: 21rpx;
}

.sl-item__ops {
  display: flex;
  gap: 8rpx;
}

.sl-item__op {
  margin: 0;
  padding: 6rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-size: 20rpx;
  line-height: 1.3;
}

.sl-item__op--del {
  background: var(--danger-bg);
  color: var(--danger);
}

.sl-sources {
  width: 100%;
  padding: 10rpx 16rpx 10rpx 50rpx;
  border-radius: var(--radius-sm);
  background: var(--paper-warm);
}

.sl-sources__row {
  display: block;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.5;
}

.sl-spacer {
  height: 24rpx;
}

.sl-foot {
  display: flex;
  gap: 14rpx;
  padding: 14rpx 28rpx calc(14rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--border-soft);
  background: var(--surface);
}

.sl-foot__btn {
  flex: 1;
  margin: 0;
  padding: 18rpx 16rpx;
  border-radius: var(--radius-pill);
  font-size: 25rpx;
  font-weight: 600;
  line-height: 1.3;
}

.sl-foot__btn--ghost {
  border: 1rpx solid var(--border-strong);
  background: var(--card);
  color: var(--primary-strong);
}

.sl-foot__btn--primary {
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #ffffff;
}
</style>
