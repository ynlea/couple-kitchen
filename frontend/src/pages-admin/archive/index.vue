<template>
  <page-shell show-back back-title="归档回收站" :back-fallback-url="ADMIN_HUB_ROUTE" :scrollable="false">
    <view class="adm-fixed-page">
      <view class="adm-toolbar">
        <view class="adm-tabs">
          <button
            :class="['adm-tab', { 'adm-tab--active': activeTab === 'dishes' }]"
            hover-class="adm-btn--pressed"
            @tap="switchTab('dishes')"
          >
            已归档菜品（{{ archivedDishes.length }}）
          </button>
          <button
            :class="['adm-tab', { 'adm-tab--active': activeTab === 'categories' }]"
            hover-class="adm-btn--pressed"
            @tap="switchTab('categories')"
          >
            已归档分类（{{ archivedCategories.length }}）
          </button>
        </view>
      </view>

      <scroll-view :scroll-y="true" class="adm-scroll">
        <view class="adm-stack">
          <view v-if="isLoading" class="adm-state journal-card">
            <view class="adm-icon-tray">
              <line-icon name="history-file" size="38rpx" />
            </view>
            <text class="adm-state__title">正在读取归档记录…</text>
          </view>

          <view v-else-if="loadError" class="adm-state journal-card">
            <view class="adm-icon-tray adm-icon-tray--warm">
              <line-icon name="info" size="38rpx" />
            </view>
            <text class="adm-state__title">加载失败</text>
            <text class="adm-state__desc">{{ loadError }}</text>
            <button class="adm-btn adm-btn--solid adm-btn--compact" hover-class="adm-btn--pressed" @tap="loadArchive">
              重新加载
            </button>
          </view>

          <template v-else-if="activeTab === 'dishes'">
            <view v-if="archivedDishes.length === 0" class="adm-state journal-card">
              <view class="adm-icon-tray adm-icon-tray--accent">
                <line-icon name="check-done" size="38rpx" />
              </view>
              <text class="adm-state__title">没有已归档菜品</text>
            </view>

            <view
              v-for="dish in archivedDishes"
              :key="dish.id"
              class="adm-card adm-card--compact journal-card"
            >
              <view class="adm-card__head">
                <view class="adm-card__title-wrap">
                  <view class="adm-icon-tray adm-icon-tray--sm">
                    <line-icon name="hot-dish" size="28rpx" />
                  </view>
                  <view class="aa-info">
                    <text class="adm-card__title aa-title">{{ dish.name }}</text>
                    <text class="adm-card__sub">
                      {{ categoryNameOf(dish.categoryId) }} · {{ formatDate(dish.archivedAt) }}
                    </text>
                  </view>
                </view>
                <button
                  class="adm-btn adm-btn--primary adm-btn--compact"
                  hover-class="adm-btn--pressed"
                  :disabled="restoringId === dish.id"
                  @tap="restoreDish(dish)"
                >
                  {{ restoringId === dish.id ? '恢复中' : '恢复' }}
                </button>
              </view>
            </view>
          </template>

          <template v-else>
            <view v-if="archivedCategories.length === 0" class="adm-state journal-card">
              <view class="adm-icon-tray adm-icon-tray--accent">
                <line-icon name="check-done" size="38rpx" />
              </view>
              <text class="adm-state__title">没有已归档分类</text>
            </view>

            <view
              v-for="cat in archivedCategories"
              :key="cat.id"
              class="adm-card adm-card--compact journal-card"
            >
              <view class="adm-card__head">
                <view class="adm-card__title-wrap">
                  <view class="adm-icon-tray adm-icon-tray--sm adm-icon-tray--accent">
                    <line-icon name="menu" size="28rpx" />
                  </view>
                  <view class="aa-info">
                    <text class="adm-card__title aa-title">{{ cat.name }}</text>
                    <text class="adm-card__sub">
                      {{ cat.dishes.length }} 道菜 · {{ formatDate(cat.archivedAt) }}
                    </text>
                  </view>
                </view>
                <button
                  class="adm-btn adm-btn--primary adm-btn--compact"
                  hover-class="adm-btn--pressed"
                  :disabled="restoringId === cat.id"
                  @tap="restoreCategory(cat)"
                >
                  {{ restoringId === cat.id ? '恢复中' : '恢复' }}
                </button>
              </view>
            </view>
          </template>

          <view class="adm-spacer" />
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
.aa-info {
  min-width: 0;
  flex: 1;
}

.aa-title {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
