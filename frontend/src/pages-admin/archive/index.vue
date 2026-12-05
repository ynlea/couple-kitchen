<template>
  <page-shell show-back back-title="归档回收站" :back-fallback-url="ADMIN_HUB_ROUTE" :scrollable="false">
    <view class="aa-page">
      <view class="aa-tabs">
        <button
          :class="['aa-tab', { 'aa-tab--active': activeTab === 'dishes' }]"
          @tap="switchTab('dishes')"
        >
          已归档菜品 {{ archivedDishes.length }}
        </button>
        <button
          :class="['aa-tab', { 'aa-tab--active': activeTab === 'categories' }]"
          @tap="switchTab('categories')"
        >
          已归档分类 {{ archivedCategories.length }}
        </button>
      </view>

      <scroll-view :scroll-y="true" class="aa-scroll">
        <view class="aa-list">
          <view v-if="isLoading" class="aa-empty journal-card">
            <line-icon name="history-file" size="64rpx" />
            <text class="aa-empty__title">正在读取归档记录…</text>
          </view>

          <view v-else-if="loadError" class="aa-empty journal-card">
            <line-icon name="info" size="64rpx" />
            <text class="aa-empty__title">加载失败</text>
            <text class="aa-empty__desc">{{ loadError }}</text>
            <button class="aa-empty__btn" hover-class="aa-btn--pressed" @tap="loadArchive">
              重新加载
            </button>
          </view>

          <template v-else-if="activeTab === 'dishes'">
            <view v-if="archivedDishes.length === 0" class="aa-empty journal-card">
              <line-icon name="check-done" size="64rpx" />
              <text class="aa-empty__title">没有已归档菜品</text>
              <text class="aa-empty__desc">平时归档的菜品都会收在这里，随时可以恢复</text>
            </view>

            <view
              v-for="dish in archivedDishes"
              :key="dish.id"
              class="aa-card journal-card"
            >
              <view class="aa-card__body">
                <text class="aa-card__title">{{ dish.name }}</text>
                <text class="aa-card__meta">
                  {{ categoryNameOf(dish.categoryId) }} · 归档于 {{ formatDate(dish.archivedAt) }}
                </text>
              </view>
              <button
                class="aa-restore-btn"
                hover-class="aa-btn--pressed"
                :disabled="restoringId === dish.id"
                @tap="restoreDish(dish)"
              >
                {{ restoringId === dish.id ? '恢复中' : '恢复' }}
              </button>
            </view>
          </template>

          <template v-else>
            <view v-if="archivedCategories.length === 0" class="aa-empty journal-card">
              <line-icon name="check-done" size="64rpx" />
              <text class="aa-empty__title">没有已归档分类</text>
              <text class="aa-empty__desc">已归档的菜品分类会收在这里，随时可以恢复</text>
            </view>

            <view
              v-for="cat in archivedCategories"
              :key="cat.id"
              class="aa-card journal-card"
            >
              <view class="aa-card__body">
                <text class="aa-card__title">{{ cat.name }}</text>
                <text class="aa-card__meta">
                  下属 {{ cat.dishes.length }} 道菜 · 归档于 {{ formatDate(cat.archivedAt) }}
                </text>
              </view>
              <button
                class="aa-restore-btn"
                hover-class="aa-btn--pressed"
                :disabled="restoringId === cat.id"
                @tap="restoreCategory(cat)"
              >
                {{ restoringId === cat.id ? '恢复中' : '恢复' }}
              </button>
            </view>
          </template>

          <view class="aa-spacer" />
        </view>
      </scroll-view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { ADMIN_HUB_ROUTE } from '../../constants/navigation'
import {
  listAdminCategories,
  listAdminDishes,
  updateAdminCategory,
  updateAdminDish
} from '../../services/admin'
import { useAuthStore } from '../../stores/auth'
import { useMenuStore } from '../../stores/menu'
import type { AdminCategory, AdminDish } from '../../types/admin'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'

type ArchiveTab = 'dishes' | 'categories'

const authStore = useAuthStore()
const menuStore = useMenuStore()

const activeTab = ref<ArchiveTab>('dishes')
const categories = ref<AdminCategory[]>([])
const dishes = ref<AdminDish[]>([])
const isLoading = ref(false)
const loadError = ref('')
const restoringId = ref<string | null>(null)

const archivedDishes = computed(() => dishes.value.filter(item => Boolean(item.archivedAt)))
const archivedCategories = computed(() => categories.value.filter(item => Boolean(item.archivedAt)))

const categoryNameMap = computed(() => {
  const map = new Map<string, string>()
  categories.value.forEach(item => map.set(item.id, item.name))
  return map
})

useDidShow(() => {
  void loadArchive()
})

async function loadArchive () {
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
    loadError.value = error instanceof Error ? error.message : '加载归档记录失败'
  } finally {
    isLoading.value = false
  }
}

function switchTab (tab: ArchiveTab) {
  if (activeTab.value === tab) return
  triggerLightHaptic()
  activeTab.value = tab
}

function categoryNameOf (categoryId: string) {
  return categoryNameMap.value.get(categoryId) || '未分类'
}

function formatDate (iso: string | null) {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return `${date.getMonth() + 1}月${date.getDate()}日`
}

async function restoreDish (dish: AdminDish) {
  if (restoringId.value || !authStore.accessToken) return
  restoringId.value = dish.id
  try {
    await updateAdminDish(authStore.accessToken, dish.id, { archived: false })
    menuStore.invalidateMenu()
    triggerMediumHaptic()
    await loadArchive()
    Taro.showToast({ title: `已恢复「${dish.name}」`, icon: 'success' })
  } catch (error) {
    Taro.showToast({
      title: error instanceof Error ? error.message : '恢复失败',
      icon: 'none'
    })
  } finally {
    restoringId.value = null
  }
}

async function restoreCategory (category: AdminCategory) {
  if (restoringId.value || !authStore.accessToken) return
  restoringId.value = category.id
  try {
    await updateAdminCategory(authStore.accessToken, category.id, { archived: false })
    menuStore.invalidateMenu()
    triggerMediumHaptic()
    await loadArchive()
    Taro.showToast({ title: `已恢复「${category.name}」`, icon: 'success' })
  } catch (error) {
    Taro.showToast({
      title: error instanceof Error ? error.message : '恢复失败',
      icon: 'none'
    })
  } finally {
    restoringId.value = null
  }
}
</script>

<style lang="scss">
.aa-tab::after,
.aa-empty__btn::after,
.aa-restore-btn::after {
  border: 0;
}

.aa-btn--pressed {
  transform: scale(0.97);
  opacity: 0.9;
}

.aa-page {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  padding: 12rpx 24rpx 0;
  box-sizing: border-box;
}

.aa-tabs {
  display: grid;
  flex-shrink: 0;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8rpx;
  margin-bottom: 14rpx;
  padding: 6rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
}

.aa-tab {
  display: flex;
  height: 58rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1;
}

.aa-tab--active {
  background: var(--card);
  color: var(--primary-strong);
  font-weight: 700;
  box-shadow: var(--shadow-sm);
}

.aa-scroll {
  flex: 1;
  min-height: 0;
}

.aa-list {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.aa-spacer {
  height: calc(28rpx + env(safe-area-inset-bottom));
}

.aa-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  margin-top: 24rpx;
  padding: 56rpx 32rpx;
  text-align: center;
}

.aa-empty__title {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.aa-empty__desc {
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.5;
}

.aa-empty__btn {
  display: inline-flex;
  height: 64rpx;
  align-items: center;
  justify-content: center;
  margin-top: 8rpx;
  padding: 0 32rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 23rpx;
  font-weight: 700;
  line-height: 1;
}

.aa-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14rpx;
  padding: 20rpx;
  border: 1rpx solid var(--border-soft);
  box-shadow: var(--card-shadow-sm);
}

.aa-card__body {
  min-width: 0;
  flex: 1;
}

.aa-card__title {
  display: block;
  overflow: hidden;
  color: var(--text);
  font-size: 26rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.aa-card__meta {
  display: block;
  margin-top: 6rpx;
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.aa-restore-btn {
  display: inline-flex;
  height: 58rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 24rpx;
  border: 1rpx solid var(--border-strong);
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 22rpx;
  font-weight: 700;
  line-height: 1;
}

.aa-restore-btn[disabled] {
  opacity: 0.45;
}
</style>
