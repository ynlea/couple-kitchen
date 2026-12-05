<template>
  <page-shell show-back back-title="菜品管理" :back-fallback-url="ADMIN_HUB_ROUTE" :scrollable="false">
    <template #headerAction>
      <button
        class="ad-header-pill"
        hover-class="ad-btn--pressed"
        @tap="openCategories"
      >
        <line-icon name="menu" size="26rpx" />
        <text class="ad-header-pill__text">分类</text>
      </button>
    </template>

    <view class="ad-page">
      <!-- 顶部搜索与横向分类条 -->
      <view class="ad-toolbar">
        <view class="ad-search">
          <line-icon class="ad-search__icon" name="search" size="28rpx" />
          <input
            v-model="keyword"
            class="ad-search__input"
            confirm-type="search"
            maxlength="30"
            placeholder="搜菜名、简介或标签"
          />
          <view v-if="keyword" class="ad-search__clear" @tap="keyword = ''">
            <line-icon name="close" size="20rpx" />
          </view>
        </view>

        <scroll-view :scroll-x="true" class="ad-filter-scroll">
          <view class="ad-filter-track">
            <view
              :class="['ad-filter-tab', { 'ad-filter-tab--active': categoryFilter === 'all' }]"
              @tap="selectFilter('all')"
            >
              <text class="ad-filter-tab__name">全部</text>
              <text class="ad-filter-tab__count">{{ activeDishes.length }}</text>
            </view>

            <view
              :class="['ad-filter-tab', { 'ad-filter-tab--active': categoryFilter === 'hidden' }]"
              @tap="selectFilter('hidden')"
            >
              <text class="ad-filter-tab__name">已下架</text>
              <text class="ad-filter-tab__count">{{ hiddenCount }}</text>
            </view>

            <view
              v-for="cat in activeCategories"
              :key="cat.id"
              :class="['ad-filter-tab', { 'ad-filter-tab--active': categoryFilter === cat.id }]"
              @tap="selectFilter(cat.id)"
            >
              <text class="ad-filter-tab__name">{{ cat.name }}</text>
              <text class="ad-filter-tab__count">{{ countByCategory(cat.id) }}</text>
            </view>
          </view>
        </scroll-view>
      </view>

      <!-- 菜品列表 -->
      <scroll-view
        :scroll-y="true"
        :refresher-enabled="true"
        :refresher-triggered="isRefreshing"
        refresher-background="transparent"
        class="ad-scroll"
        @refresherrefresh="handleRefresh"
      >
        <view class="ad-list">
          <view v-if="isLoading && activeDishes.length === 0" class="ad-skeleton">
            <view v-for="idx in 4" :key="idx" class="ad-skeleton__card journal-card">
              <view class="skeleton-block ad-skeleton__thumb" />
              <view class="ad-skeleton__body">
                <view class="skeleton-block ad-skeleton__title" />
                <view class="skeleton-block ad-skeleton__desc" />
              </view>
            </view>
          </view>

          <view v-else-if="loadError && activeDishes.length === 0" class="ad-empty journal-card">
            <line-icon name="info" size="72rpx" />
            <text class="ad-empty__title">菜品加载失败</text>
            <text class="ad-empty__desc">{{ loadError }}</text>
            <button class="ad-empty__btn" hover-class="ad-btn--pressed" @tap="loadData">
              重新加载
            </button>
          </view>

          <view v-else-if="filteredDishes.length === 0" class="ad-empty journal-card">
            <line-icon name="hot-dish" size="72rpx" />
            <text class="ad-empty__title">
              {{ activeDishes.length === 0 ? '还没有添加菜品' : '没有符合条件的菜品' }}
            </text>
            <text class="ad-empty__desc">
              {{
                activeDishes.length === 0
                  ? '点下方按钮新建第一道拿手菜，手机可直接拍照上传'
                  : '换个分类或清空关键词试试'
              }}
            </text>
            <button
              v-if="activeDishes.length > 0"
              class="ad-empty__btn"
              hover-class="ad-btn--pressed"
              @tap="resetFilters"
            >
              查看全部菜品
            </button>
          </view>

          <view
            v-if="filteredDishes.length > 1"
            class="ad-sort-hint"
          >
            <text class="ad-sort-hint__text">
              {{ canReorderDishes ? '点卡片下方「上移 / 下移」即可调整本分类内菜品顺序' : '先点选单个分类（清空搜索），可调整该分类内菜品顺序' }}
            </text>
          </view>

          <view
            v-for="(dish, index) in filteredDishes"
            :key="dish.id"
            :class="['ad-card journal-card', { 'ad-card--off': !dish.isActive }]"
          >
            <view
              class="ad-card__main"
              hover-class="ad-card--pressed"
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
                  <line-icon name="photo-frame" size="42rpx" />
                </view>
                <text v-if="!dish.isActive" class="ad-card__off-badge">暂离</text>
              </view>

              <view class="ad-card__body">
                <view class="ad-card__head">
                  <text class="ad-card__name">{{ dish.name }}</text>
                  <text class="ad-card__cat">{{ categoryNameOf(dish.categoryId) }}</text>
                </view>
                <text v-if="dish.description" class="ad-card__desc">{{ dish.description }}</text>
                <view v-if="dish.tags.length > 0" class="ad-card__tags">
                  <text v-for="tag in dish.tags.slice(0, 3)" :key="tag" class="ad-card__tag">
                    {{ tag }}
                  </text>
                </view>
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

            <view class="ad-card__actions" @tap.stop>
              <view class="ad-card__actions-left">
                <button
                  v-if="canReorderDishes"
                  class="ad-act"
                  hover-class="ad-btn--pressed"
                  :disabled="isReordering || index === 0"
                  @tap="moveDish(index, -1)"
                >
                  上移
                </button>
                <button
                  v-if="canReorderDishes"
                  class="ad-act"
                  hover-class="ad-btn--pressed"
                  :disabled="isReordering || index === filteredDishes.length - 1"
                  @tap="moveDish(index, 1)"
                >
                  下移
                </button>
              </view>
              <view class="ad-card__actions-right">
                <button
                  class="ad-act"
                  hover-class="ad-btn--pressed"
                  @tap="openCloneDish(dish.id)"
                >
                  复制菜品
                </button>
                <button
                  class="ad-act ad-act--primary"
                  hover-class="ad-btn--pressed"
                  @tap="openEditDish(dish.id)"
                >
                  编辑
                </button>
              </view>
            </view>
          </view>

          <view class="ad-spacer" />
        </view>
      </scroll-view>

      <view class="ad-foot">
        <button class="ad-foot__btn" hover-class="ad-btn--pressed" @tap="openCreateDish">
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
.ad-header-pill {
  display: inline-flex;
  height: 58rpx;
  flex-shrink: 0;
  align-items: center;
  gap: 6rpx;
  margin: 0 12rpx 0 0;
  padding: 0 18rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text);
  line-height: 1;
  box-shadow: var(--shadow-sm);
}

.ad-header-pill__text {
  color: var(--text);
  font-size: 21rpx;
  font-weight: 700;
}

.ad-header-pill::after,
.ad-act::after,
.ad-empty__btn::after,
.ad-foot__btn::after {
  border: 0;
}

.ad-btn--pressed {
  transform: scale(0.97);
  opacity: 0.9;
}

.ad-page {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  padding: 12rpx 24rpx 0;
  box-sizing: border-box;
}

.ad-toolbar {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  gap: 12rpx;
  padding-bottom: 10rpx;
}

.ad-search {
  display: flex;
  height: 70rpx;
  align-items: center;
  gap: 12rpx;
  padding: 0 20rpx 0 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  box-shadow: var(--card-shadow-sm);
}

.ad-search__icon {
  flex-shrink: 0;
  color: var(--text-muted);
}

.ad-search__input {
  min-width: 0;
  flex: 1;
  height: 100%;
  color: var(--text);
  font-size: 24rpx;
}

.ad-search__clear {
  display: flex;
  width: 40rpx;
  height: 40rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--paper-warm);
}

.ad-filter-scroll {
  width: 100%;
  white-space: nowrap;
}

.ad-filter-track {
  display: inline-flex;
  align-items: center;
  gap: 10rpx;
  padding: 2rpx 2rpx 4rpx;
}

.ad-filter-tab {
  display: inline-flex;
  height: 54rpx;
  flex-shrink: 0;
  align-items: center;
  gap: 6rpx;
  padding: 0 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  box-sizing: border-box;
}

.ad-filter-tab--active {
  border-color: transparent;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  box-shadow: var(--cta-shadow);
}

.ad-filter-tab__name {
  color: var(--text);
  font-size: 22rpx;
  font-weight: 700;
}

.ad-filter-tab__count {
  color: var(--text-tertiary);
  font-family: var(--font-num);
  font-size: 19rpx;
  font-weight: 700;
}

.ad-filter-tab--active .ad-filter-tab__name,
.ad-filter-tab--active .ad-filter-tab__count {
  color: #fff;
}

.ad-scroll {
  flex: 1;
  min-height: 0;
}

.ad-list {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  padding-top: 4rpx;
}

.ad-spacer {
  height: 20rpx;
}

.ad-sort-hint {
  padding: 2rpx 6rpx 4rpx;
}

.ad-sort-hint__text {
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.ad-card {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  padding: 16rpx;
  border: 1rpx solid var(--border-soft);
  box-shadow: var(--card-shadow-sm);
}

.ad-card__main {
  display: flex;
  align-items: center;
  gap: 16rpx;
  border-radius: 16rpx;
}

.ad-card__actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
  padding-top: 10rpx;
  border-top: 1rpx solid var(--border-soft);
}

.ad-card__actions-left,
.ad-card__actions-right {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.ad-act {
  display: inline-flex;
  height: 50rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-size: 20rpx;
  font-weight: 600;
  line-height: 1;
}

.ad-act--primary {
  border-color: var(--border-strong);
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.ad-act[disabled] {
  opacity: 0.4;
}

.ad-card--off {
  background: var(--paper);
  opacity: 0.82;
}

.ad-card--pressed {
  background: var(--paper-warm);
}

.ad-card__thumb {
  position: relative;
  width: 112rpx;
  height: 112rpx;
  flex-shrink: 0;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
  border-radius: 18rpx;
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
  color: #fff;
  font-size: 18rpx;
  font-weight: 700;
  text-align: center;
}

.ad-card__body {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 6rpx;
}

.ad-card__head {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.ad-card__name {
  min-width: 0;
  overflow: hidden;
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ad-card__cat {
  flex-shrink: 0;
  padding: 2rpx 10rpx;
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-size: 18rpx;
  font-weight: 600;
}

.ad-card__desc {
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 21rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ad-card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6rpx;
}

.ad-card__tag {
  padding: 2rpx 10rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 18rpx;
  font-weight: 600;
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

.ad-skeleton {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.ad-skeleton__card {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 16rpx;
}

.ad-skeleton__thumb {
  width: 112rpx;
  height: 112rpx;
  border-radius: 18rpx;
}

.ad-skeleton__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 10rpx;
}

.ad-skeleton__title {
  width: 55%;
  height: 28rpx;
}

.ad-skeleton__desc {
  width: 82%;
  height: 22rpx;
}

.ad-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  margin-top: 20rpx;
  padding: 56rpx 32rpx;
  text-align: center;
}

.ad-empty__title {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.ad-empty__desc {
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.5;
}

.ad-empty__btn {
  display: inline-flex;
  height: 64rpx;
  align-items: center;
  justify-content: center;
  margin-top: 8rpx;
  padding: 0 32rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 23rpx;
  font-weight: 700;
  line-height: 1;
}

.ad-foot {
  flex-shrink: 0;
  padding: 12rpx 0 calc(20rpx + env(safe-area-inset-bottom));
}

.ad-foot__btn {
  display: flex;
  width: 100%;
  height: 84rpx;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  margin: 0;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 27rpx;
  font-weight: 700;
  line-height: 1;
  box-shadow: var(--cta-shadow);
}
</style>
