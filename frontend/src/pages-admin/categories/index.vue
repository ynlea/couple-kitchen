<template>
  <page-shell show-back back-title="分类管理" :back-fallback-url="ADMIN_HUB_ROUTE" :scrollable="false">
    <view class="adm-fixed-page">
      <scroll-view :scroll-y="true" class="adm-scroll">
        <view class="adm-stack">
          <view v-if="isLoading && activeCategories.length === 0" class="adm-state journal-card">
            <view class="adm-icon-tray">
              <line-icon name="menu" size="38rpx" />
            </view>
            <text class="adm-state__title">正在加载分类…</text>
          </view>

          <view v-else-if="loadError && activeCategories.length === 0" class="adm-state journal-card">
            <view class="adm-icon-tray adm-icon-tray--warm">
              <line-icon name="info" size="38rpx" />
            </view>
            <text class="adm-state__title">加载失败</text>
            <text class="adm-state__desc">{{ loadError }}</text>
            <button class="adm-btn adm-btn--solid adm-btn--compact" hover-class="adm-btn--pressed" @tap="loadCategories">
              重新加载
            </button>
          </view>

          <view v-else-if="activeCategories.length === 0" class="adm-state journal-card">
            <view class="adm-icon-tray">
              <line-icon name="menu" size="38rpx" />
            </view>
            <text class="adm-state__title">还没有菜品分类</text>
            <text class="adm-state__desc">点下方按钮创建首个点菜分类</text>
          </view>

          <view
            v-for="(cat, index) in activeCategories"
            :key="cat.id"
            class="adm-card adm-card--compact journal-card"
          >
            <view class="adm-card__head">
              <view class="adm-card__title-wrap">
                <view class="adm-icon-tray adm-icon-tray--sm">
                  <text class="ac-order-num">{{ index + 1 }}</text>
                </view>
                <view class="ac-info">
                  <text class="adm-card__title ac-name">{{ cat.name }}</text>
                  <text class="adm-card__sub">{{ activeDishCountOf(cat) }} 道菜</text>
                </view>
              </view>

              <view class="ac-move">
                <button
                  class="adm-btn adm-btn--sm"
                  hover-class="adm-btn--pressed"
                  :disabled="index === 0 || isMutating"
                  @tap="moveCategory(index, -1)"
                >
                  上移
                </button>
                <button
                  class="adm-btn adm-btn--sm"
                  hover-class="adm-btn--pressed"
                  :disabled="index === activeCategories.length - 1 || isMutating"
                  @tap="moveCategory(index, 1)"
                >
                  下移
                </button>
              </view>
            </view>

            <view class="adm-card__actions">
              <button
                class="adm-btn adm-btn--primary"
                hover-class="adm-btn--pressed"
                :disabled="isMutating"
                @tap="openRenameSheet(cat)"
              >
                重命名
              </button>
              <button
                class="adm-btn adm-btn--danger"
                hover-class="adm-btn--pressed"
                :disabled="isMutating"
                @tap="confirmArchiveCategory(cat)"
              >
                归档
              </button>
            </view>
          </view>

          <view class="adm-spacer" />
        </view>
      </scroll-view>

      <view class="adm-foot">
        <button class="adm-cta" hover-class="adm-btn--pressed" @tap="openCreateSheet">
          <line-icon name="plus" size="28rpx" />
          <text>新建分类</text>
        </button>
      </view>
    </view>

    <template #floating>
      <app-bottom-sheet
        :open="isEditorOpen"
        :title="editingCategoryId ? '重命名分类' : '新建分类'"
        icon="menu"
        variant="floating"
        :busy="isSaving"
        @close="closeEditor"
      >
        <view class="adm-sheet">
          <view class="adm-sheet-box">
            <text class="adm-sheet-label">分类名称</text>
            <input
              v-model="editorName"
              class="adm-input"
              maxlength="40"
              :disabled="isSaving"
              placeholder="例如 家常热菜"
              @confirm="submitEditor"
            />
            <text v-if="editorError" class="adm-error">{{ editorError }}</text>
          </view>
        </view>

        <template #footer>
          <button
            class="adm-cta"
            hover-class="adm-btn--pressed"
            :disabled="isSaving"
            @tap="submitEditor"
          >
            {{ isSaving ? '保存中…' : (editingCategoryId ? '保存修改' : '确认新建') }}
          </button>
        </template>
      </app-bottom-sheet>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, ref } from 'vue'
import AppBottomSheet from '../../components/app-bottom-sheet/index.vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { ADMIN_HUB_ROUTE } from '../../constants/navigation'
import {
  createAdminCategory,
  listAdminCategories,
  updateAdminCategory
} from '../../services/admin'
import { useAuthStore } from '../../stores/auth'
import { useMenuStore } from '../../stores/menu'
import { useThemeStore } from '../../stores/theme'
import type { AdminCategory } from '../../types/admin'
import { buildCategorySwapUpdates } from '../../utils/admin-menu-helpers'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'

const authStore = useAuthStore()
const menuStore = useMenuStore()
const themeStore = useThemeStore()

const categories = ref<AdminCategory[]>([])
const isLoading = ref(false)
const isMutating = ref(false)
const loadError = ref('')

const isEditorOpen = ref(false)
const editingCategoryId = ref<string | null>(null)
const editorName = ref('')
const editorError = ref('')
const isSaving = ref(false)

const activeCategories = computed(() =>
  categories.value
    .filter(item => !item.archivedAt)
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
)

useDidShow(() => {
  void loadCategories()
})

async function loadCategories () {
  const allowed = await ensureMainPageAccess()
  if (!allowed || !authStore.accessToken) return

  isLoading.value = true
  loadError.value = ''
  try {
    categories.value = await listAdminCategories(authStore.accessToken)
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '加载分类失败'
  } finally {
    isLoading.value = false
  }
}

function activeDishCountOf (category: AdminCategory) {
  return category.dishes.filter(dish => !dish.archivedAt).length
}

function openCreateSheet () {
  triggerLightHaptic()
  editingCategoryId.value = null
  editorName.value = ''
  editorError.value = ''
  isEditorOpen.value = true
}

function openRenameSheet (category: AdminCategory) {
  triggerLightHaptic()
  editingCategoryId.value = category.id
  editorName.value = category.name
  editorError.value = ''
  isEditorOpen.value = true
}

function closeEditor () {
  if (isSaving.value) return
  isEditorOpen.value = false
}

async function submitEditor () {
  if (isSaving.value || !authStore.accessToken) return
  const name = editorName.value.trim()
  if (!name) {
    editorError.value = '请填写分类名称'
    return
  }

  isSaving.value = true
  editorError.value = ''
  try {
    if (editingCategoryId.value) {
      await updateAdminCategory(authStore.accessToken, editingCategoryId.value, { name })
    } else {
      const maxOrder = activeCategories.value.reduce((max, item) => Math.max(max, item.sortOrder), 0)
      await createAdminCategory(authStore.accessToken, {
        name,
        sortOrder: maxOrder + 10
      })
    }
    menuStore.invalidateMenu()
    triggerMediumHaptic()
    isEditorOpen.value = false
    await loadCategories()
    Taro.showToast({
      title: editingCategoryId.value ? '分类已更新' : '分类已新建',
      icon: 'success'
    })
  } catch (error) {
    editorError.value = error instanceof Error ? error.message : '保存失败'
  } finally {
    isSaving.value = false
  }
}

async function moveCategory (index: number, direction: -1 | 1) {
  if (isMutating.value || !authStore.accessToken) return
  const updates = buildCategorySwapUpdates(activeCategories.value, index, direction)
  if (updates.length === 0) return

  triggerLightHaptic()
  isMutating.value = true
  try {
    const token = authStore.accessToken
    await Promise.all(
      updates.map(item => updateAdminCategory(token, item.id, { sortOrder: item.sortOrder }))
    )
    menuStore.invalidateMenu()
    await loadCategories()
  } catch (error) {
    Taro.showToast({
      title: error instanceof Error ? error.message : '调整排序失败',
      icon: 'none'
    })
  } finally {
    isMutating.value = false
  }
}

async function confirmArchiveCategory (category: AdminCategory) {
  if (isMutating.value || !authStore.accessToken) return
  triggerLightHaptic()
  const count = activeDishCountOf(category)
  const { confirm } = await Taro.showModal({
    title: '归档该分类？',
    content: count > 0
      ? `「${category.name}」下还有 ${count} 道菜，归档后可在归档回收站恢复。`
      : `归档后「${category.name}」会移入归档回收站，随时可恢复。`,
    confirmText: '确认归档',
    confirmColor: themeStore.chrome.danger
  })
  if (!confirm) return

  isMutating.value = true
  try {
    await updateAdminCategory(authStore.accessToken, category.id, { archived: true })
    menuStore.invalidateMenu()
    triggerMediumHaptic()
    await loadCategories()
    Taro.showToast({ title: '已移入归档回收站', icon: 'none' })
  } catch (error) {
    Taro.showToast({
      title: error instanceof Error ? error.message : '归档失败',
      icon: 'none'
    })
  } finally {
    isMutating.value = false
  }
}
</script>

<style lang="scss">
.ac-order-num {
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 24rpx;
  font-weight: 700;
}

.ac-info {
  min-width: 0;
  flex: 1;
}

.ac-name {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ac-move {
  display: flex;
  flex-shrink: 0;
  gap: 8rpx;
}
</style>
