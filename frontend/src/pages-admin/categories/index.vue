<template>
  <page-shell show-back back-title="分类管理" :back-fallback-url="ADMIN_HUB_ROUTE" :scrollable="false">
    <view class="ac-page">
      <scroll-view :scroll-y="true" class="ac-scroll">
        <view class="ac-list">
          <view v-if="isLoading && activeCategories.length === 0" class="ac-state journal-card">
            <line-icon name="menu" size="64rpx" />
            <text class="ac-state__title">正在加载分类…</text>
          </view>

          <view v-else-if="loadError && activeCategories.length === 0" class="ac-state journal-card">
            <line-icon name="info" size="64rpx" />
            <text class="ac-state__title">加载失败</text>
            <text class="ac-state__desc">{{ loadError }}</text>
            <button class="ac-state__btn" hover-class="ac-btn--pressed" @tap="loadCategories">
              重新加载
            </button>
          </view>

          <view v-else-if="activeCategories.length === 0" class="ac-state journal-card">
            <line-icon name="menu" size="64rpx" />
            <text class="ac-state__title">还没有菜品分类</text>
            <text class="ac-state__desc">先建几个常用分类，例如 家常热菜、汤羹、甜点饮品</text>
          </view>

          <template v-else>
            <text class="ac-tip">用「上移 / 下移」直接调整点菜页左侧分类栏顺序</text>

            <view
              v-for="(cat, index) in activeCategories"
              :key="cat.id"
              class="ac-card journal-card"
            >
              <view class="ac-card__head">
                <view class="ac-card__title-wrap">
                  <text class="ac-card__order">{{ index + 1 }}</text>
                  <view class="ac-card__info">
                    <text class="ac-card__name">{{ cat.name }}</text>
                    <text class="ac-card__meta">
                      {{ activeDishCountOf(cat) }} 道菜 · 排序 {{ cat.sortOrder }}
                    </text>
                  </view>
                </view>

                <view class="ac-card__move">
                  <button
                    class="ac-pill"
                    hover-class="ac-btn--pressed"
                    :disabled="index === 0 || isMutating"
                    @tap="moveCategory(index, -1)"
                  >
                    上移
                  </button>
                  <button
                    class="ac-pill"
                    hover-class="ac-btn--pressed"
                    :disabled="index === activeCategories.length - 1 || isMutating"
                    @tap="moveCategory(index, 1)"
                  >
                    下移
                  </button>
                </view>
              </view>

              <view class="ac-card__actions">
                <button
                  class="ac-act"
                  hover-class="ac-btn--pressed"
                  :disabled="isMutating"
                  @tap="openRenameSheet(cat)"
                >
                  改名
                </button>
                <button
                  class="ac-act ac-act--danger"
                  hover-class="ac-btn--pressed"
                  :disabled="isMutating"
                  @tap="confirmArchiveCategory(cat)"
                >
                  归档
                </button>
              </view>
            </view>
          </template>

          <view class="ac-spacer" />
        </view>
      </scroll-view>

      <view class="ac-foot">
        <button class="ac-foot__btn" hover-class="ac-btn--pressed" @tap="openCreateSheet">
          <line-icon name="plus" size="28rpx" />
          <text>新建分类</text>
        </button>
      </view>
    </view>

    <template #floating>
      <app-bottom-sheet
        :open="isEditorOpen"
        :title="editingCategoryId ? '修改分类名称' : '新建分类'"
        description="名称会直接显示在点菜页左侧分类栏"
        icon="menu"
        variant="floating"
        :busy="isSaving"
        @close="closeEditor"
      >
        <view class="ac-sheet">
          <view class="ac-sheet__box">
            <text class="ac-sheet__label">分类名称</text>
            <input
              v-model="editorName"
              class="ac-sheet__input"
              maxlength="40"
              :disabled="isSaving"
              placeholder="例如 家常热菜"
              @confirm="submitEditor"
            />
            <text v-if="editorError" class="ac-sheet__error">{{ editorError }}</text>
          </view>
        </view>

        <template #footer>
          <button
            class="ac-sheet__submit"
            hover-class="ac-btn--pressed"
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
      ? `「${category.name}」下还有 ${count} 道菜，归档后该分类不会出现在点菜页，之后可在归档回收站恢复。`
      : `归档后「${category.name}」会移入归档回收站，随时可以恢复。`,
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
.ac-state__btn::after,
.ac-pill::after,
.ac-act::after,
.ac-foot__btn::after,
.ac-sheet__submit::after {
  border: 0;
}

.ac-btn--pressed {
  transform: scale(0.97);
  opacity: 0.9;
}

.ac-page {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  padding: 12rpx 24rpx 0;
  box-sizing: border-box;
}

.ac-scroll {
  flex: 1;
  min-height: 0;
}

.ac-list {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.ac-spacer {
  height: 20rpx;
}

.ac-tip {
  display: block;
  padding: 4rpx 6rpx;
  color: var(--text-tertiary);
  font-size: 21rpx;
}

.ac-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  margin-top: 24rpx;
  padding: 56rpx 32rpx;
  text-align: center;
}

.ac-state__title {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.ac-state__desc {
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.5;
}

.ac-state__btn {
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

.ac-card {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  padding: 20rpx;
  border: 1rpx solid var(--border-soft);
  box-shadow: var(--card-shadow-sm);
}

.ac-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.ac-card__title-wrap {
  display: flex;
  min-width: 0;
  flex: 1;
  align-items: center;
  gap: 14rpx;
}

.ac-card__order {
  display: flex;
  width: 48rpx;
  height: 48rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 23rpx;
  font-weight: 700;
}

.ac-card__info {
  min-width: 0;
  flex: 1;
}

.ac-card__name {
  display: block;
  overflow: hidden;
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ac-card__meta {
  display: block;
  margin-top: 4rpx;
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.ac-card__move {
  display: flex;
  flex-shrink: 0;
  gap: 8rpx;
}

.ac-pill {
  display: inline-flex;
  height: 50rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--paper);
  color: var(--text);
  font-size: 21rpx;
  font-weight: 700;
  line-height: 1;
}

.ac-pill[disabled] {
  opacity: 0.35;
}

.ac-card__actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10rpx;
  padding-top: 12rpx;
  border-top: 1rpx dashed var(--border-soft);
}

.ac-act {
  display: flex;
  height: 58rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper);
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1;
}

.ac-act--danger {
  border-color: transparent;
  background: var(--danger-bg);
  color: var(--danger);
}

.ac-foot {
  flex-shrink: 0;
  padding: 12rpx 0 calc(20rpx + env(safe-area-inset-bottom));
}

.ac-foot__btn {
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

/* 弹窗 */
.ac-sheet {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.ac-sheet__box {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  padding: 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 20rpx;
  background: var(--paper);
}

.ac-sheet__label {
  color: var(--text);
  font-size: 24rpx;
  font-weight: 700;
}

.ac-sheet__input {
  width: 100%;
  height: 78rpx;
  padding: 0 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--card);
  color: var(--text);
  font-size: 26rpx;
  box-sizing: border-box;
}

.ac-sheet__error {
  color: var(--danger);
  font-size: 21rpx;
  font-weight: 700;
}

.ac-sheet__submit {
  display: flex;
  width: 100%;
  height: 82rpx;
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

.ac-sheet__submit[disabled] {
  opacity: 0.5;
  box-shadow: none;
}
</style>
