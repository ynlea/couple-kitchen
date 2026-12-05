<template>
  <page-shell
    show-back
    :back-title="pageTitle"
    :back-fallback-url="ADMIN_DISHES_ROUTE"
    :scrollable="false"
  >
    <template #headerAction>
      <button
        v-if="isEditMode && !isLoading"
        class="de-header-archive"
        hover-class="de-btn--pressed"
        :disabled="isSaving"
        @tap="confirmArchiveDish"
      >
        归档
      </button>
    </template>

    <view class="de-page">
      <view v-if="isLoading" class="de-state journal-card">
        <line-icon name="hot-dish" size="64rpx" />
        <text class="de-state__title">正在加载菜品信息…</text>
      </view>

      <view v-else-if="loadError" class="de-state journal-card">
        <line-icon name="info" size="64rpx" />
        <text class="de-state__title">加载失败</text>
        <text class="de-state__desc">{{ loadError }}</text>
        <button class="de-state__btn" hover-class="de-btn--pressed" @tap="loadInitial">
          重新加载
        </button>
      </view>

      <template v-else>
        <scroll-view :scroll-y="true" class="de-scroll">
          <view class="de-form">
            <!-- 1. 菜品照片 -->
            <view class="de-section journal-card">
              <view class="de-section__head">
                <text class="de-section__title">菜品照片</text>
                <text class="de-section__hint">{{ images.length }}/{{ MAX_DISH_IMAGES }} · 首图为封面，点图可调整</text>
              </view>

              <view class="de-photo-grid">
                <view
                  v-for="(item, index) in images"
                  :key="item.clientId"
                  class="de-photo-tile"
                  @tap="openImageActions(index)"
                >
                  <image
                    class="de-photo-tile__img"
                    :src="displayImageOf(item)"
                    mode="aspectFill"
                  />
                  <text v-if="index === 0" class="de-photo-tile__cover">封面</text>
                  <view v-if="item.uploading" class="de-photo-tile__mask">
                    <text class="de-photo-tile__mask-text">上传中</text>
                  </view>
                </view>

                <button
                  v-if="images.length < MAX_DISH_IMAGES"
                  class="de-photo-add"
                  hover-class="de-btn--pressed"
                  :disabled="isUploadingImage || isSaving"
                  @tap="handlePickImages"
                >
                  <line-icon name="upload-image" size="40rpx" />
                  <text class="de-photo-add__text">
                    {{ isUploadingImage ? '上传中…' : '添加照片' }}
                  </text>
                </button>
              </view>
            </view>

            <!-- 2. 基本信息 -->
            <view class="de-section journal-card">
              <text class="de-section__title">基本信息</text>

              <view class="de-field">
                <text class="de-field__label">菜品名称 *</text>
                <input
                  v-model="form.name"
                  class="de-input"
                  maxlength="50"
                  placeholder="例如 番茄牛腩"
                />
              </view>

              <view class="de-field">
                <text class="de-field__label">所属分类 *</text>
                <button
                  class="de-picker-row"
                  hover-class="de-btn--pressed"
                  @tap="isCategorySheetOpen = true"
                >
                  <text :class="['de-picker-row__text', { 'de-picker-row__text--empty': !selectedCategoryName }]">
                    {{ selectedCategoryName || '点击选择或新建分类' }}
                  </text>
                  <line-icon name="arrow-right" size="24rpx" />
                </button>
              </view>

              <view class="de-field">
                <text class="de-field__label">菜品简介</text>
                <textarea
                  v-model="form.description"
                  class="de-textarea"
                  maxlength="200"
                  placeholder="写点口味特点、做法或小备注（选填）"
                />
              </view>
            </view>

            <!-- 3. 口味与标签 -->
            <view class="de-section journal-card">
              <view class="de-section__head">
                <text class="de-section__title">标签</text>
                <text class="de-section__hint">{{ form.tags.length }}/{{ MAX_DISH_TAGS }}</text>
              </view>

              <view v-if="form.tags.length > 0" class="de-tag-list">
                <button
                  v-for="tag in form.tags"
                  :key="tag"
                  class="de-tag de-tag--selected"
                  hover-class="de-btn--pressed"
                  @tap="removeTag(tag)"
                >
                  <text>{{ tag }}</text>
                  <text class="de-tag__x">×</text>
                </button>
              </view>

              <view class="de-tag-input-row">
                <input
                  v-model="customTag"
                  class="de-input de-tag-input-row__input"
                  maxlength="24"
                  placeholder="输入自定义标签"
                  @confirm="addCustomTag"
                />
                <button
                  class="de-tag-input-row__btn"
                  hover-class="de-btn--pressed"
                  :disabled="!customTag.trim() || form.tags.length >= MAX_DISH_TAGS"
                  @tap="addCustomTag"
                >
                  添加
                </button>
              </view>

              <view class="de-tag-presets">
                <button
                  v-for="preset in DISH_TAG_PRESETS"
                  :key="preset"
                  :class="['de-tag', { 'de-tag--preset-on': form.tags.includes(preset) }]"
                  hover-class="de-btn--pressed"
                  @tap="togglePresetTag(preset)"
                >
                  {{ preset }}
                </button>
              </view>
            </view>

            <!-- 4. 上架状态与排序 -->
            <view class="de-section journal-card">
              <view class="de-switch-row">
                <view class="de-switch-row__body">
                  <text class="de-field__label">立即上架展示</text>
                  <text class="de-switch-row__desc">关闭后菜品暂离点菜页，随时可重新打开</text>
                </view>
                <switch
                  :checked="form.isActive"
                  :color="themeStore.chrome.switchOn"
                  @change="handleActiveChange"
                />
              </view>

              <view class="de-sort-row">
                <view class="de-sort-row__head">
                  <text class="de-field__label">排序值（越小越靠前）</text>
                  <button
                    class="de-pin-btn"
                    hover-class="de-btn--pressed"
                    @tap="pinToTop"
                  >
                    一键置顶
                  </button>
                </view>
                <view class="de-sort-stepper">
                  <button class="de-step-btn" hover-class="de-btn--pressed" @tap="stepSortOrder(-10)">
                    -10
                  </button>
                  <input
                    v-model="form.sortOrder"
                    class="de-input de-sort-stepper__input"
                    type="number"
                    placeholder="10"
                  />
                  <button class="de-step-btn" hover-class="de-btn--pressed" @tap="stepSortOrder(10)">
                    +10
                  </button>
                </view>
              </view>
            </view>

            <!-- 5. 菜谱做法快捷入口（编辑已有菜品时显示） -->
            <view v-if="isEditMode && dishId" class="de-section journal-card">
              <view class="de-recipe-row" @tap="openRecipeEditor">
                <view class="de-recipe-row__body">
                  <text class="de-section__title">菜谱做法</text>
                  <text class="de-switch-row__desc">
                    {{ hasRecipe ? '已录入食材与步骤，点此修改或补充细节' : '暂未录入菜谱，点此补充食材、步骤和计时' }}
                  </text>
                </view>
                <view class="de-recipe-row__action">
                  <text class="de-recipe-row__badge">{{ hasRecipe ? '编辑菜谱' : '添加菜谱' }}</text>
                  <line-icon name="arrow-right" size="24rpx" />
                </view>
              </view>
            </view>

            <text v-if="formError" class="de-error">{{ formError }}</text>
            <view class="de-spacer" />
          </view>
        </scroll-view>

        <view class="de-foot">
          <button
            class="de-foot__btn"
            hover-class="de-btn--pressed"
            :disabled="isSaving || isUploadingImage"
            @tap="submitForm"
          >
            {{ isSaving ? '保存中…' : (isEditMode ? '保存修改' : '保存菜品') }}
          </button>
        </view>
      </template>
    </view>

    <!-- 分类选择与就地新建弹层 -->
    <template #floating>
      <app-bottom-sheet
        :open="isCategorySheetOpen"
        title="选择菜品分类"
        description="点选现有分类，或直接新建一个分类"
        icon="menu"
        variant="floating"
        @close="isCategorySheetOpen = false"
      >
        <view class="de-cat-sheet">
          <view class="de-cat-create">
            <input
              v-model="newCategoryName"
              class="de-input de-cat-create__input"
              maxlength="40"
              placeholder="新建分类名，如 家常热菜"
              @confirm="handleQuickCreateCategory"
            />
            <button
              class="de-cat-create__btn"
              hover-class="de-btn--pressed"
              :disabled="!newCategoryName.trim() || isCreatingCategory"
              @tap="handleQuickCreateCategory"
            >
              {{ isCreatingCategory ? '新建中' : '新建' }}
            </button>
          </view>

          <view v-if="activeCategories.length === 0" class="de-cat-empty">
            <text class="de-cat-empty__text">还没有分类，先在上方新建一个吧</text>
          </view>

          <view v-else class="de-cat-list">
            <button
              v-for="cat in activeCategories"
              :key="cat.id"
              :class="['de-cat-item', { 'de-cat-item--active': form.categoryId === cat.id }]"
              hover-class="de-btn--pressed"
              @tap="selectCategory(cat.id)"
            >
              <text class="de-cat-item__name">{{ cat.name }}</text>
              <text v-if="form.categoryId === cat.id" class="de-cat-item__check">✓</text>
            </button>
          </view>
        </view>
      </app-bottom-sheet>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useLoad } from '@tarojs/taro'
import { computed, reactive, ref } from 'vue'
import AppBottomSheet from '../../components/app-bottom-sheet/index.vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { ADMIN_DISHES_ROUTE, buildAdminRecipeEditorRoute } from '../../constants/navigation'
import {
  createAdminCategory,
  createAdminDish,
  listAdminCategories,
  listAdminDishes,
  updateAdminDish
} from '../../services/admin'
import { uploadAdminDishImage } from '../../services/uploads'
import { useAuthStore } from '../../stores/auth'
import { useMenuStore } from '../../stores/menu'
import { useThemeStore } from '../../stores/theme'
import type { AdminCategory, AdminDishImageInput } from '../../types/admin'
import {
  buildClonedDishName,
  DISH_TAG_PRESETS,
  MAX_DISH_IMAGES,
  MAX_DISH_TAGS,
  normalizeDishTags
} from '../../utils/admin-menu-helpers'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'
import { pickAndCropImages } from '../../utils/image-picker'
import { getDisplayImageUrl } from '../../utils/image-url'

interface DishPhotoDraft {
  clientId: string
  imageUrl: string
  imageObjectKey: string | null
  localPreview?: string
  uploading?: boolean
}

const authStore = useAuthStore()
const menuStore = useMenuStore()
const themeStore = useThemeStore()

const dishId = ref<string | null>(null)
const cloneFromId = ref<string | null>(null)
const presetCategoryId = ref<string | null>(null)
const categories = ref<AdminCategory[]>([])
const images = ref<DishPhotoDraft[]>([])
const isLoading = ref(true)
const loadError = ref('')
const isSaving = ref(false)
const isUploadingImage = ref(false)
const formError = ref('')
const customTag = ref('')

const isCategorySheetOpen = ref(false)
const newCategoryName = ref('')
const isCreatingCategory = ref(false)
const hasRecipe = ref(false)

const form = reactive({
  name: '',
  categoryId: '',
  description: '',
  tags: [] as string[],
  isActive: true,
  sortOrder: '10'
})

const isEditMode = computed(() => Boolean(dishId.value))
const pageTitle = computed(() => {
  if (dishId.value) return '编辑菜品'
  if (cloneFromId.value) return '复制菜品'
  return '新增菜品'
})

const activeCategories = computed(() =>
  categories.value
    .filter(item => !item.archivedAt)
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
)

const selectedCategoryName = computed(() => {
  const match = categories.value.find(item => item.id === form.categoryId)
  return match?.name ?? ''
})

useLoad(params => {
  dishId.value = typeof params?.dishId === 'string' && params.dishId ? params.dishId : null
  cloneFromId.value = !dishId.value && typeof params?.cloneFromId === 'string' && params.cloneFromId
    ? params.cloneFromId
    : null
  presetCategoryId.value = typeof params?.categoryId === 'string' && params.categoryId
    ? params.categoryId
    : null
  void loadInitial()
})

function createClientId () {
  return `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function openRecipeEditor () {
  if (!dishId.value) return
  triggerLightHaptic()
  Taro.navigateTo({ url: buildAdminRecipeEditorRoute(dishId.value) })
}

async function loadInitial () {
  const allowed = await ensureMainPageAccess()
  if (!allowed || !authStore.accessToken) return

  isLoading.value = true
  loadError.value = ''
  try {
    const sourceDishId = dishId.value ?? cloneFromId.value
    const [nextCategories, allDishes] = await Promise.all([
      listAdminCategories(authStore.accessToken),
      sourceDishId ? listAdminDishes(authStore.accessToken) : Promise.resolve([])
    ])
    categories.value = nextCategories

    if (sourceDishId) {
      const target = allDishes.find(item => item.id === sourceDishId)
      if (!target) {
        loadError.value = '未找到该菜品，可能已被删除'
        return
      }
      const isCloning = !dishId.value && Boolean(cloneFromId.value)
      form.name = isCloning ? buildClonedDishName(target.name) : target.name
      form.categoryId = target.categoryId
      form.description = target.description || ''
      form.tags = [...target.tags]
      form.isActive = target.isActive
      hasRecipe.value = Boolean(target.hasRecipe)
      form.sortOrder = String(isCloning ? target.sortOrder + 10 : target.sortOrder)

      if (target.images.length > 0) {
        images.value = target.images
          .slice()
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map(img => ({
            clientId: isCloning ? createClientId() : (img.id || createClientId()),
            imageUrl: img.imageUrl,
            imageObjectKey: img.imageObjectKey ?? null
          }))
      } else if (target.imageUrl) {
        images.value = [{
          clientId: createClientId(),
          imageUrl: target.imageUrl,
          imageObjectKey: target.imageObjectKey ?? null
        }]
      } else {
        images.value = []
      }
    } else {
      const validPreset = presetCategoryId.value &&
        activeCategories.value.some(item => item.id === presetCategoryId.value)
      form.categoryId = validPreset
        ? (presetCategoryId.value ?? '')
        : (activeCategories.value[0]?.id ?? '')
    }
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '加载失败，请重试'
  } finally {
    isLoading.value = false
  }
}

function displayImageOf (item: DishPhotoDraft) {
  if (item.localPreview) return item.localPreview
  return getDisplayImageUrl(item.imageUrl, item.imageObjectKey || item.clientId) || item.imageUrl
}

async function handlePickImages () {
  if (isUploadingImage.value || !authStore.accessToken) return
  const remaining = MAX_DISH_IMAGES - images.value.length
  if (remaining <= 0) return

  triggerLightHaptic()
  const paths = await pickAndCropImages({
    count: remaining,
    cropScale: '4:3',
    sizeType: ['compressed'],
    sourceType: ['album', 'camera']
  })
  if (paths.length === 0) return

  isUploadingImage.value = true
  try {
    for (const localPath of paths) {
      const draft: DishPhotoDraft = {
        clientId: createClientId(),
        imageUrl: '',
        imageObjectKey: null,
        localPreview: localPath,
        uploading: true
      }
      images.value = [...images.value, draft]
      try {
        const uploaded = await uploadAdminDishImage(authStore.accessToken, localPath)
        const resolvedUrl = uploaded.url || getDisplayImageUrl(uploaded.objectKey, uploaded.id) || ''
        images.value = images.value.map(item =>
          item.clientId === draft.clientId
            ? {
                clientId: item.clientId,
                imageUrl: resolvedUrl,
                imageObjectKey: uploaded.objectKey,
                localPreview: localPath,
                uploading: false
              }
            : item
        )
      } catch (error) {
        images.value = images.value.filter(item => item.clientId !== draft.clientId)
        Taro.showToast({
          title: error instanceof Error ? error.message : '图片上传失败',
          icon: 'none'
        })
      }
    }
  } finally {
    isUploadingImage.value = false
  }
}

function openImageActions (index: number) {
  const item = images.value[index]
  if (!item || item.uploading) return

  const actions: Array<{ label: string; run: () => void }> = [
    {
      label: '预览大图',
      run: () => {
        const urls = images.value.map(displayImageOf).filter(Boolean)
        const current = displayImageOf(item)
        if (urls.length > 0 && current) {
          void Taro.previewImage({ current, urls })
        }
      }
    }
  ]

  if (index > 0) {
    actions.push({
      label: '设为封面',
      run: () => {
        const next = [...images.value]
        const [picked] = next.splice(index, 1)
        next.unshift(picked)
        images.value = next
      }
    })
    actions.push({
      label: '向前移一位',
      run: () => {
        const next = [...images.value]
        const [picked] = next.splice(index, 1)
        next.splice(index - 1, 0, picked)
        images.value = next
      }
    })
  }

  if (index < images.value.length - 1) {
    actions.push({
      label: '向后移一位',
      run: () => {
        const next = [...images.value]
        const [picked] = next.splice(index, 1)
        next.splice(index + 1, 0, picked)
        images.value = next
      }
    })
  }

  actions.push({
    label: '删除这张照片',
    run: () => {
      images.value = images.value.filter((_, idx) => idx !== index)
    }
  })

  Taro.showActionSheet({
    itemList: actions.map(entry => entry.label)
  }).then(res => {
    const selected = actions[res.tapIndex]
    if (selected) {
      triggerLightHaptic()
      selected.run()
    }
  }).catch(() => {
    // 用户取消操作菜单
  })
}

function selectCategory (categoryId: string) {
  triggerLightHaptic()
  form.categoryId = categoryId
  formError.value = ''
  isCategorySheetOpen.value = false
}

async function handleQuickCreateCategory () {
  const name = newCategoryName.value.trim()
  if (!name || isCreatingCategory.value || !authStore.accessToken) return

  isCreatingCategory.value = true
  try {
    const nextOrder = (activeCategories.value.length + 1) * 10
    const created = await createAdminCategory(authStore.accessToken, {
      name,
      sortOrder: nextOrder
    })
    categories.value = [...categories.value, created]
    form.categoryId = created.id
    newCategoryName.value = ''
    formError.value = ''
    menuStore.invalidateMenu()
    triggerMediumHaptic()
    isCategorySheetOpen.value = false
    Taro.showToast({ title: `已新建分类「${created.name}」`, icon: 'none' })
  } catch (error) {
    Taro.showToast({
      title: error instanceof Error ? error.message : '新建分类失败',
      icon: 'none'
    })
  } finally {
    isCreatingCategory.value = false
  }
}

function togglePresetTag (tag: string) {
  triggerLightHaptic()
  if (form.tags.includes(tag)) {
    form.tags = form.tags.filter(item => item !== tag)
    return
  }
  if (form.tags.length >= MAX_DISH_TAGS) {
    Taro.showToast({ title: `最多选 ${MAX_DISH_TAGS} 个标签`, icon: 'none' })
    return
  }
  form.tags = normalizeDishTags([...form.tags, tag])
}

function addCustomTag () {
  const raw = customTag.value.trim()
  if (!raw) return
  if (form.tags.length >= MAX_DISH_TAGS) {
    Taro.showToast({ title: `最多添加 ${MAX_DISH_TAGS} 个标签`, icon: 'none' })
    return
  }
  triggerLightHaptic()
  form.tags = normalizeDishTags([...form.tags, raw])
  customTag.value = ''
}

function removeTag (tag: string) {
  triggerLightHaptic()
  form.tags = form.tags.filter(item => item !== tag)
}

function handleActiveChange (event: { detail?: { value?: boolean } }) {
  form.isActive = Boolean(event.detail?.value)
}

function pinToTop () {
  triggerLightHaptic()
  form.sortOrder = '0'
  Taro.showToast({ title: '已设为最靠前（排序值 0）', icon: 'none' })
}

function stepSortOrder (delta: number) {
  triggerLightHaptic()
  const current = Number(form.sortOrder)
  const base = Number.isFinite(current) && current >= 0 ? Math.round(current) : 10
  form.sortOrder = String(Math.max(0, base + delta))
}

async function submitForm () {
  if (isSaving.value || isUploadingImage.value || !authStore.accessToken) return

  formError.value = ''
  const name = form.name.trim()
  if (!name) {
    formError.value = '请先填写菜品名称'
    return
  }
  if (!form.categoryId) {
    formError.value = '请先选择所属分类'
    return
  }

  const parsedSort = Number(String(form.sortOrder).trim() || '10')
  const sortOrder = Number.isFinite(parsedSort) && parsedSort >= 0 ? Math.round(parsedSort) : 10
  const readyImages: AdminDishImageInput[] = images.value
    .filter(item => !item.uploading && item.imageUrl)
    .map(item => ({
      imageUrl: item.imageUrl,
      ...(item.imageObjectKey ? { imageObjectKey: item.imageObjectKey } : {})
    }))

  const payload = {
    categoryId: form.categoryId,
    name,
    description: form.description.trim(),
    tags: normalizeDishTags(form.tags),
    images: readyImages,
    imageUrl: readyImages[0]?.imageUrl ?? '',
    ...(readyImages[0]?.imageObjectKey ? { imageObjectKey: readyImages[0].imageObjectKey } : {}),
    sortOrder,
    isActive: form.isActive
  }

  isSaving.value = true
  try {
    if (dishId.value) {
      await updateAdminDish(authStore.accessToken, dishId.value, payload)
    } else {
      await createAdminDish(authStore.accessToken, payload)
    }
    menuStore.invalidateMenu()
    triggerMediumHaptic()
    Taro.showToast({
      title: dishId.value ? '菜品已更新' : '菜品已添加',
      icon: 'success',
      duration: 1400
    })
    setTimeout(() => {
      Taro.navigateBack()
    }, 350)
  } catch (error) {
    formError.value = error instanceof Error ? error.message : '保存失败，请重试'
  } finally {
    isSaving.value = false
  }
}

async function confirmArchiveDish () {
  if (!dishId.value || !authStore.accessToken || isSaving.value) return
  triggerLightHaptic()
  const { confirm } = await Taro.showModal({
    title: '归档这道菜？',
    content: `归档后「${form.name || '该菜品'}」会从菜单隐藏，之后随时可以在归档回收站恢复。`,
    confirmText: '确认归档',
    confirmColor: themeStore.chrome.danger
  })
  if (!confirm) return

  isSaving.value = true
  try {
    await updateAdminDish(authStore.accessToken, dishId.value, { archived: true })
    menuStore.invalidateMenu()
    triggerMediumHaptic()
    Taro.showToast({ title: '已移入归档回收站', icon: 'none' })
    setTimeout(() => {
      Taro.navigateBack()
    }, 350)
  } catch (error) {
    Taro.showToast({
      title: error instanceof Error ? error.message : '归档失败',
      icon: 'none'
    })
  } finally {
    isSaving.value = false
  }
}
</script>

<style lang="scss">
.de-header-archive {
  display: inline-flex;
  height: 56rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0 12rpx 0 0;
  padding: 0 20rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--danger-bg);
  color: var(--danger);
  font-size: 21rpx;
  font-weight: 700;
  line-height: 1;
}

.de-header-archive::after,
.de-state__btn::after,
.de-photo-add::after,
.de-picker-row::after,
.de-tag::after,
.de-tag-input-row__btn::after,
.de-pin-btn::after,
.de-step-btn::after,
.de-foot__btn::after,
.de-cat-create__btn::after,
.de-cat-item::after {
  border: 0;
}

.de-btn--pressed {
  transform: scale(0.97);
  opacity: 0.9;
}

.de-page {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  padding: 12rpx 24rpx 0;
  box-sizing: border-box;
}

.de-scroll {
  flex: 1;
  min-height: 0;
}

.de-form {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  padding-top: 2rpx;
}

.de-spacer {
  height: 20rpx;
}

.de-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  margin-top: 24rpx;
  padding: 60rpx 32rpx;
  text-align: center;
}

.de-state__title {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.de-state__desc {
  color: var(--text-secondary);
  font-size: 22rpx;
}

.de-state__btn {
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

.de-section {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  padding: 22rpx;
  border: 1rpx solid var(--border-soft);
  box-shadow: var(--card-shadow-sm);
}

.de-section__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10rpx;
}

.de-section__title {
  color: var(--text);
  font-size: 26rpx;
  font-weight: 700;
}

.de-section__hint {
  color: var(--text-tertiary);
  font-size: 20rpx;
}

/* 图片九宫格 */
.de-photo-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12rpx;
}

.de-photo-tile,
.de-photo-add {
  position: relative;
  height: 186rpx;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
  border-radius: 18rpx;
  background: var(--paper);
  box-sizing: border-box;
}

.de-photo-tile__img {
  width: 100%;
  height: 100%;
}

.de-photo-tile__cover {
  position: absolute;
  top: 8rpx;
  left: 8rpx;
  padding: 3rpx 10rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 18rpx;
  font-weight: 700;
}

.de-photo-tile__mask {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--overlay-strong);
}

.de-photo-tile__mask-text {
  color: #fff;
  font-size: 20rpx;
  font-weight: 700;
}

.de-photo-add {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  margin: 0;
  padding: 0;
  border-style: dashed;
  border-color: var(--border-strong);
  background: var(--primary-bg);
}

.de-photo-add__text {
  color: var(--primary-strong);
  font-size: 21rpx;
  font-weight: 700;
}

/* 表单项 */
.de-field {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.de-field__label {
  color: var(--text);
  font-size: 23rpx;
  font-weight: 700;
}

.de-input {
  width: 100%;
  height: 76rpx;
  padding: 0 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--paper);
  color: var(--text);
  font-size: 25rpx;
  box-sizing: border-box;
}

.de-textarea {
  width: 100%;
  height: 148rpx;
  padding: 16rpx 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--paper);
  color: var(--text);
  font-size: 24rpx;
  line-height: 1.5;
  box-sizing: border-box;
}

.de-picker-row {
  display: flex;
  width: 100%;
  height: 76rpx;
  align-items: center;
  justify-content: space-between;
  margin: 0;
  padding: 0 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--paper);
  box-sizing: border-box;
}

.de-picker-row__text {
  color: var(--text);
  font-size: 25rpx;
  font-weight: 600;
}

.de-picker-row__text--empty {
  color: var(--text-tertiary);
  font-weight: 500;
}

/* 标签 */
.de-tag-list,
.de-tag-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.de-tag {
  display: inline-flex;
  height: 52rpx;
  align-items: center;
  gap: 6rpx;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper);
  color: var(--text-secondary);
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1;
}

.de-tag--selected {
  border-color: transparent;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-weight: 700;
}

.de-tag--preset-on {
  border-color: var(--primary);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.de-tag__x {
  font-size: 22rpx;
}

.de-tag-input-row {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.de-tag-input-row__input {
  flex: 1;
  min-width: 0;
  height: 66rpx;
}

.de-tag-input-row__btn {
  display: inline-flex;
  height: 66rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 26rpx;
  border: 1rpx solid var(--border-strong);
  border-radius: 16rpx;
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 22rpx;
  font-weight: 700;
  line-height: 1;
}

.de-tag-input-row__btn[disabled] {
  opacity: 0.45;
}

/* 开关与排序 */
.de-switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.de-switch-row__body {
  min-width: 0;
  flex: 1;
}

.de-switch-row__desc {
  display: block;
  margin-top: 4rpx;
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.de-sort-row {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  padding-top: 14rpx;
  border-top: 1rpx dashed var(--border-soft);
}

.de-sort-row__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
}

.de-pin-btn {
  display: inline-flex;
  height: 46rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid var(--border-strong);
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 20rpx;
  font-weight: 700;
  line-height: 1;
}

.de-sort-stepper {
  display: grid;
  grid-template-columns: 110rpx minmax(0, 1fr) 110rpx;
  gap: 10rpx;
}

.de-step-btn {
  display: flex;
  height: 68rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--paper);
  color: var(--text);
  font-family: var(--font-num);
  font-size: 24rpx;
  font-weight: 700;
  line-height: 1;
}

.de-sort-stepper__input {
  height: 68rpx;
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 28rpx;
  font-weight: 700;
  text-align: center;
}

.de-error {
  display: block;
  padding: 0 8rpx;
  color: var(--danger);
  font-size: 22rpx;
  font-weight: 700;
}

.de-foot {
  flex-shrink: 0;
  padding: 12rpx 0 calc(20rpx + env(safe-area-inset-bottom));
}

.de-foot__btn {
  display: flex;
  width: 100%;
  height: 84rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 27rpx;
  font-weight: 700;
  line-height: 1;
  box-shadow: var(--cta-shadow);
}

.de-foot__btn[disabled] {
  opacity: 0.5;
  box-shadow: none;
}

/* 分类选择弹窗 */
.de-cat-sheet {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.de-cat-create {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.de-cat-create__input {
  flex: 1;
  min-width: 0;
  height: 68rpx;
}

.de-cat-create__btn {
  display: inline-flex;
  height: 68rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 26rpx;
  border-radius: 16rpx;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 22rpx;
  font-weight: 700;
  line-height: 1;
}

.de-cat-create__btn[disabled] {
  opacity: 0.45;
}

.de-cat-empty {
  padding: 32rpx 16rpx;
  text-align: center;
}

.de-cat-empty__text {
  color: var(--text-tertiary);
  font-size: 22rpx;
}

.de-cat-list {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.de-cat-item {
  display: flex;
  width: 100%;
  height: 74rpx;
  align-items: center;
  justify-content: space-between;
  margin: 0;
  padding: 0 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--paper);
  color: var(--text);
  font-size: 25rpx;
  font-weight: 600;
  box-sizing: border-box;
}

.de-cat-item--active {
  border-color: var(--primary);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.de-recipe-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.de-recipe-row__body {
  flex: 1;
  min-width: 0;
}

.de-recipe-row__action {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 6rpx;
  padding: 10rpx 18rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 23rpx;
  font-weight: 600;
}

.de-cat-item__check {
  font-size: 26rpx;
  font-weight: 700;
}
</style>
