<template>
  <page-shell show-back back-title="菜品管理" :back-fallback-url="ADMIN_HUB_ROUTE" :scrollable="false">
    <template #headerAction>
      <button class="adm-header-pill" hover-class="adm-btn--pressed" @tap="openCategories">
        <line-icon name="menu" size="24rpx" />
        <text>分类</text>
      </button>
    </template>

    <view class="adm-fixed-page">
      <!-- 搜索与横向分类筛选 -->
      <view class="adm-toolbar">
        <view class="adm-search">
          <line-icon name="search" size="28rpx" />
          <input
            v-model="keyword"
            class="adm-search__input"
            confirm-type="search"
            maxlength="30"
            placeholder="搜菜名、简介或标签"
          />
          <view v-if="keyword" class="adm-search__clear" @tap="keyword = ''">
            <line-icon name="close" size="20rpx" />
          </view>
        </view>

        <scroll-view :scroll-x="true" class="adm-chip-scroll">
          <view class="adm-chip-track">
            <button
              :class="['adm-chip', { 'adm-chip--active': categoryFilter === 'all' }]"
              hover-class="adm-btn--pressed"
              @tap="selectFilter('all')"
            >
              <text>全部</text>
              <text class="adm-chip__count">{{ activeDishes.length }}</text>
            </button>

            <button
              :class="['adm-chip', { 'adm-chip--active': categoryFilter === 'hidden' }]"
              hover-class="adm-btn--pressed"
              @tap="selectFilter('hidden')"
            >
              <text>已下架</text>
              <text class="adm-chip__count">{{ hiddenCount }}</text>
            </button>

            <button
              v-for="cat in activeCategories"
              :key="cat.id"
              :class="['adm-chip', { 'adm-chip--active': categoryFilter === cat.id }]"
              hover-class="adm-btn--pressed"
              @tap="selectFilter(cat.id)"
            >
              <text>{{ cat.name }}</text>
              <text class="adm-chip__count">{{ countByCategory(cat.id) }}</text>
            </button>
          </view>
        </scroll-view>
      </view>

      <!-- 菜品列表 -->
      <scroll-view
        :scroll-y="true"
        :refresher-enabled="true"
        :refresher-triggered="isRefreshing"
        refresher-background="transparent"
        class="adm-scroll"
        @refresherrefresh="handleRefresh"
      >
        <view class="adm-stack">
          <template v-if="isLoading && activeDishes.length === 0">
            <view v-for="idx in 4" :key="idx" class="adm-card adm-card--compact journal-card ad-skel">
              <view class="skeleton-block ad-skel__thumb" />
              <view class="ad-skel__body">
                <view class="skeleton-block ad-skel__title" />
                <view class="skeleton-block ad-skel__desc" />
              </view>
            </view>
          </template>

          <view v-else-if="loadError && activeDishes.length === 0" class="adm-state journal-card">
            <view class="adm-icon-tray adm-icon-tray--warm">
              <line-icon name="info" size="38rpx" />
            </view>
            <text class="adm-state__title">加载失败</text>
            <text class="adm-state__desc">{{ loadError }}</text>
            <button class="adm-btn adm-btn--solid adm-btn--compact" hover-class="adm-btn--pressed" @tap="loadData">
              重新加载
            </button>
          </view>

          <view v-else-if="filteredDishes.length === 0" class="adm-state journal-card">
            <view class="adm-icon-tray">
              <line-icon name="hot-dish" size="38rpx" />
            </view>
            <text class="adm-state__title">
              {{ activeDishes.length === 0 ? '还没有菜品' : '没有匹配菜品' }}
            </text>
            <button
              v-if="activeDishes.length > 0"
              class="adm-btn adm-btn--primary adm-btn--compact"
              hover-class="adm-btn--pressed"
              @tap="resetFilters"
            >
              查看全部
            </button>
          </view>

          <view
            v-for="(dish, index) in filteredDishes"
            :key="dish.id"
            :class="['adm-card adm-card--compact journal-card', { 'ad-card--off': !dish.isActive }]"
          >
            <view
              class="ad-card__main"
              hover-class="adm-row--pressed"
              @tap="openEditDish(dish.id)"
            >
              <view class="ad-card__thumb">
                <image
                  v-if="coverOf(dish)"
                  class="ad-card__img"
                  :src="coverOf(dish)"
                  mode="aspectFill"
                />
                <view v-else class="ad-card__placeholder">
                  <line-icon name="photo-frame" size="40rpx" />
                </view>
                <text v-if="!dish.isActive" class="ad-card__off-badge">暂离</text>
              </view>

              <view class="ad-card__body">
                <view class="ad-card__head">
                  <text class="ad-card__name">{{ dish.name }}</text>
                </view>
                <view class="ad-card__badges">
                  <text class="adm-badge">{{ categoryNameOf(dish.categoryId) }}</text>
                  <text v-if="dish.hasRecipe" class="adm-badge adm-badge--accent">有菜谱</text>
                  <text v-for="tag in dish.tags.slice(0, 2)" :key="tag" class="adm-badge adm-badge--primary">
                    {{ tag }}
                  </text>
                </view>
                <text v-if="dish.description" class="ad-card__desc">{{ dish.description }}</text>
              </view>

              <view class="ad-card__switch-wrap" @tap.stop>
                <switch
                  :checked="dish.isActive"
                  :disabled="togglingIds.has(dish.id)"
                  :color="themeStore.chrome.switchOn"
                  class="ad-card__switch"
                  @change="handleToggleActive(dish, $event)"
                />
                <text class="ad-card__switch-label">{{ dish.isActive ? '在售' : '下架' }}</text>
              </view>
            </view>

            <view class="adm-card__actions ad-card__actions" @tap.stop>
              <view class="ad-actions-group">
                <button
                  v-if="canReorderDishes"
                  class="adm-btn adm-btn--sm"
                  hover-class="adm-btn--pressed"
                  :disabled="isReordering || index === 0"
                  @tap="moveDish(index, -1)"
                >
                  上移
                </button>
                <button
                  v-if="canReorderDishes"
                  class="adm-btn adm-btn--sm"
                  hover-class="adm-btn--pressed"
                  :disabled="isReordering || index === filteredDishes.length - 1"
                  @tap="moveDish(index, 1)"
                >
                  下移
                </button>
              </view>

              <view class="ad-actions-group">
                <button
                  class="adm-btn adm-btn--sm"
                  hover-class="adm-btn--pressed"
                  @tap="openCloneDish(dish.id)"
                >
                  复制
                </button>
                <button
                  class="adm-btn adm-btn--sm adm-btn--primary"
                  hover-class="adm-btn--pressed"
                  @tap="openEditDish(dish.id)"
                >
                  编辑
                </button>
              </view>
            </view>
          </view>

          <view class="adm-spacer" />
        </view>
      </scroll-view>

      <view class="adm-foot">
        <button class="adm-cta" hover-class="adm-btn--pressed" @tap="openCreateDish">
          <line-icon name="plus" size="28rpx" />
          <text>新增菜品</text>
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
import {
  ADMIN_CATEGORIES_ROUTE,
  ADMIN_HUB_ROUTE,
  buildAdminDishEditorRoute
} from '../../constants/navigation'
import { listAdminCategories, listAdminDishes, updateAdminDish } from '../../services/admin'
import { useAuthStore } from '../../stores/auth'
import { useMenuStore } from '../../stores/menu'
import { useThemeStore } from '../../stores/theme'
import type { AdminCategory, AdminDish } from '../../types/admin'
import { buildDishSwapUpdates, filterManageDishes } from '../../utils/admin-menu-helpers'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic } from '../../utils/haptics'
import { getDisplayImageUrl } from '../../utils/image-url'

const authStore = useAuthStore()
const menuStore = useMenuStore()
const themeStore = useThemeStore()

const categories = ref<AdminCategory[]>([])
const dishes = ref<AdminDish[]>([])
const categoryFilter = ref('all')
const keyword = ref('')
const isLoading = ref(false)
const isRefreshing = ref(false)
const loadError = ref('')
const togglingIds = ref<Set<string>>(new Set())
const isReordering = ref(false)

const activeCategories = computed(() =>
  categories.value
    .filter(item => !item.archivedAt)
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
)

const categoryNameMap = computed(() => {
  const map = new Map<string, string>()
  categories.value.forEach(item => map.set(item.id, item.name))
  return map
})

const activeDishes = computed(() => dishes.value.filter(item => !item.archivedAt))
const hiddenCount = computed(() => activeDishes.value.filter(item => !item.isActive).length)

const filteredDishes = computed(() =>
  filterManageDishes(dishes.value, {
    categoryFilter: categoryFilter.value,
    keyword: keyword.value
  })
)

const canReorderDishes = computed(() =>
  categoryFilter.value !== 'all' &&
  categoryFilter.value !== 'hidden' &&
  !keyword.value.trim() &&
  filteredDishes.value.length > 1
)

useDidShow(() => {
  void loadData()
})

async function loadData () {
  const allowed = await ensureMainPageAccess()
  if (!allowed || !authStore.accessToken) return

  isLoading.value = true
  loadError.value = ''
  try {
    const [nextCategories, nextDishes] = await Promise.all([
      listAdminCategories(authStore.accessToken),
      listAdminDishes(authStore.accessToken)
    ])
    categories.value = nextCategories
    dishes.value = nextDishes
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '加载菜品失败'
  } finally {
    isLoading.value = false
  }
}

async function handleRefresh () {
  if (isRefreshing.value) return
  isRefreshing.value = true
  try {
    await loadData()
  } finally {
    isRefreshing.value = false
  }
}

function selectFilter (value: string) {
  if (categoryFilter.value === value) return
  triggerLightHaptic()
  categoryFilter.value = value
}

function resetFilters () {
  categoryFilter.value = 'all'
  keyword.value = ''
}

function countByCategory (categoryId: string) {
  return activeDishes.value.filter(item => item.categoryId === categoryId).length
}

function categoryNameOf (categoryId: string) {
  return categoryNameMap.value.get(categoryId) || '未分类'
}

function coverOf (dish: AdminDish) {
  const first = dish.images[0]
  const raw = first?.imageUrl || dish.imageUrl
  const key = first?.imageObjectKey || dish.imageObjectKey || dish.id
  return getDisplayImageUrl(raw, key)
}

async function handleToggleActive (dish: AdminDish, event: { detail?: { value?: boolean } }) {
  const nextActive = Boolean(event.detail?.value)
  if (nextActive === dish.isActive || !authStore.accessToken) return

  triggerLightHaptic()
  const prevActive = dish.isActive
  dish.isActive = nextActive
  togglingIds.value = new Set([...togglingIds.value, dish.id])

  try {
    const updated = await updateAdminDish(authStore.accessToken, dish.id, {
      isActive: nextActive
    })
    dish.isActive = updated.isActive
    menuStore.invalidateMenu()
  } catch (error) {
    dish.isActive = prevActive
    Taro.showToast({
      title: error instanceof Error ? error.message : '更新状态失败',
      icon: 'none'
    })
  } finally {
    const next = new Set(togglingIds.value)
    next.delete(dish.id)
    togglingIds.value = next
  }
}

function openCreateDish () {
  triggerLightHaptic()
  const presetCategory = categoryFilter.value !== 'all' && categoryFilter.value !== 'hidden'
    ? categoryFilter.value
    : undefined
  Taro.navigateTo({ url: buildAdminDishEditorRoute({ categoryId: presetCategory }) })
}

function openEditDish (dishId: string) {
  triggerLightHaptic()
  Taro.navigateTo({ url: buildAdminDishEditorRoute({ dishId }) })
}

function openCloneDish (dishId: string) {
  triggerLightHaptic()
  Taro.navigateTo({ url: buildAdminDishEditorRoute({ cloneFromId: dishId }) })
}

async function moveDish (index: number, direction: -1 | 1) {
  if (isReordering.value || !authStore.accessToken || !canReorderDishes.value) return
  const updates = buildDishSwapUpdates(filteredDishes.value, index, direction)
  if (updates.length === 0) return

  triggerLightHaptic()
  isReordering.value = true
  const prevOrders = new Map(dishes.value.map(item => [item.id, item.sortOrder]))
  const orderMap = new Map(updates.map(item => [item.id, item.sortOrder]))
  dishes.value = dishes.value.map(item =>
    orderMap.has(item.id)
      ? { ...item, sortOrder: orderMap.get(item.id) ?? item.sortOrder }
      : item
  )

  try {
    const token = authStore.accessToken
    await Promise.all(
      updates.map(item => updateAdminDish(token, item.id, { sortOrder: item.sortOrder }))
    )
    menuStore.invalidateMenu()
  } catch (error) {
    dishes.value = dishes.value.map(item => ({
      ...item,
      sortOrder: prevOrders.get(item.id) ?? item.sortOrder
    }))
    Taro.showToast({
      title: error instanceof Error ? error.message : '排序更新失败',
      icon: 'none'
    })
  } finally {
    isReordering.value = false
  }
}

function openCategories () {
  triggerLightHaptic()
  Taro.navigateTo({ url: ADMIN_CATEGORIES_ROUTE })
}
</script>

<style lang="scss">
.ad-card--off {
  opacity: 0.78;
}

.ad-card__main {
  display: flex;
  align-items: center;
  gap: 16rpx;
  border-radius: var(--radius-control);
}

.ad-card__thumb {
  position: relative;
  width: 112rpx;
  height: 112rpx;
  flex-shrink: 0;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-control);
  background: var(--paper-warm);
}

.ad-card__img {
  width: 100%;
  height: 100%;
}

.ad-card__placeholder {
  display: flex;
  width: 100%;
  height: 100%;
  align-items: center;
  justify-content: center;
}

.ad-card__off-badge {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  padding: 3rpx 0;
  background: var(--overlay-strong);
  color: #ffffff;
  font-size: 18rpx;
  font-weight: 700;
  text-align: center;
}

.ad-card__body {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 8rpx;
}

.ad-card__head {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.ad-card__name {
  overflow: hidden;
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ad-card__badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6rpx;
}

.ad-card__desc {
  overflow: hidden;
  color: var(--text-tertiary);
  font-size: 21rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ad-card__switch-wrap {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  align-items: center;
  gap: 4rpx;
}

.ad-card__switch {
  transform: scale(0.76);
}

.ad-card__switch-label {
  color: var(--text-tertiary);
  font-size: 18rpx;
  font-weight: 600;
}

.ad-card__actions {
  justify-content: space-between;
}

.ad-actions-group {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.ad-skel {
  flex-direction: row;
  align-items: center;
}

.ad-skel__thumb {
  width: 112rpx;
  height: 112rpx;
  flex-shrink: 0;
  border-radius: var(--radius-control);
}

.ad-skel__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 12rpx;
}

.ad-skel__title {
  width: 54%;
  height: 28rpx;
  border-radius: 10rpx;
}

.ad-skel__desc {
  width: 82%;
  height: 22rpx;
  border-radius: 10rpx;
}
</style>
