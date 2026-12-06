<template>
  <page-shell
    show-back
    :back-title="pageTitle"
    :back-fallback-url="ADMIN_DISHES_ROUTE"
    :scrollable="false"
  >
    <template #headerAction>
      <button
        v-if="hasExistingRecipe && !isLoading"
        class="adm-header-pill re-header-clear"
        hover-class="adm-btn--pressed"
        :disabled="isSaving"
        @tap="confirmDeleteRecipe"
      >
        清空
      </button>
    </template>

    <view class="adm-fixed-page">
      <view v-if="isLoading" class="adm-state journal-card">
        <view class="adm-icon-tray">
          <line-icon name="note" size="38rpx" />
        </view>
        <text class="adm-state__title">正在加载菜谱…</text>
      </view>

      <view v-else-if="loadError" class="adm-state journal-card">
        <view class="adm-icon-tray adm-icon-tray--warm">
          <line-icon name="info" size="38rpx" />
        </view>
        <text class="adm-state__title">加载失败</text>
        <text class="adm-state__desc">{{ loadError }}</text>
        <button class="adm-btn adm-btn--solid adm-btn--compact" hover-class="adm-btn--pressed" @tap="loadInitial">
          重新加载
        </button>
      </view>

      <template v-else>
        <view class="adm-toolbar">
          <!-- 未保存草稿提示 -->
          <view v-if="pendingDraft" class="re-draft-banner">
            <text class="re-draft-banner__text">检测到上次未保存草稿</text>
            <view class="re-draft-banner__actions">
              <button class="adm-btn adm-btn--sm adm-btn--solid" hover-class="adm-btn--pressed" @tap="restorePendingDraft">
                恢复
              </button>
              <button class="adm-btn adm-btn--sm" hover-class="adm-btn--pressed" @tap="discardPendingDraft">
                忽略
              </button>
            </view>
          </view>

          <!-- 三段切换条 -->
          <view class="adm-tabs">
            <button
              :class="['adm-tab', { 'adm-tab--active': activeTab === 'basic' }]"
              hover-class="adm-btn--pressed"
              @tap="selectTab('basic')"
            >
              基础信息
            </button>
            <button
              :class="['adm-tab', { 'adm-tab--active': activeTab === 'ingredients' }]"
              hover-class="adm-btn--pressed"
              @tap="selectTab('ingredients')"
            >
              食材（{{ ingredients.length }}）
            </button>
            <button
              :class="['adm-tab', { 'adm-tab--active': activeTab === 'steps' }]"
              hover-class="adm-btn--pressed"
              @tap="selectTab('steps')"
            >
              步骤（{{ steps.length }}）
            </button>
          </view>
        </view>

        <scroll-view :scroll-y="true" class="adm-scroll">
          <view class="adm-stack">
            <!-- 1. 基础信息 -->
            <template v-if="activeTab === 'basic'">
              <view class="adm-card journal-card">
                <view class="adm-card__head">
                  <text class="adm-card__title">{{ dishName || '未命名菜品' }}</text>
                  <text v-if="currentVersion > 0" class="adm-badge adm-badge--mono">v{{ currentVersion }}</text>
                </view>

                <view class="re-field">
                  <text class="re-label">默认份数</text>
                  <view class="re-stepper">
                    <button class="re-step-btn" hover-class="adm-btn--pressed" @tap="changeServings(-1)">-</button>
                    <text class="re-stepper__val">{{ form.servings }} 人份</text>
                    <button class="re-step-btn" hover-class="adm-btn--pressed" @tap="changeServings(1)">+</button>
                  </view>
                </view>

                <view class="re-row-2">
                  <view class="re-field re-field--half">
                    <text class="re-label">备菜（分钟）</text>
                    <input
                      v-model="form.prepMinutes"
                      class="adm-input"
                      type="number"
                      maxlength="4"
                      placeholder="如 10"
                    />
                  </view>
                  <view class="re-field re-field--half">
                    <text class="re-label">烹饪（分钟）</text>
                    <input
                      v-model="form.cookMinutes"
                      class="adm-input"
                      type="number"
                      maxlength="4"
                      placeholder="如 15"
                    />
                  </view>
                </view>

                <view class="re-field">
                  <text class="re-label">难度</text>
                  <view class="re-chip-row">
                    <button
                      v-for="opt in DIFFICULTY_OPTIONS"
                      :key="opt.key"
                      :class="['adm-chip', { 'adm-chip--active': form.difficulty === opt.key }]"
                      hover-class="adm-btn--pressed"
                      @tap="toggleDifficulty(opt.key)"
                    >
                      {{ opt.label }}
                    </button>
                  </view>
                </view>
              </view>

              <view class="adm-card journal-card">
                <text class="adm-card__title">来源与备注</text>
                <view class="re-field">
                  <text class="re-label">菜谱来源（选填）</text>
                  <input
                    v-model="form.sourceName"
                    class="adm-input"
                    maxlength="80"
                    placeholder="例如：私房做法、视频教程"
                  />
                </view>
                <view class="re-field">
                  <text class="re-label">原链接（选填）</text>
                  <input
                    v-model="form.sourceUrl"
                    class="adm-input"
                    maxlength="512"
                    placeholder="https://..."
                  />
                </view>
                <view class="re-field">
                  <text class="re-label">小贴士（选填）</text>
                  <textarea
                    v-model="form.notes"
                    class="adm-textarea"
                    maxlength="1000"
                    placeholder="火候、口味偏好或避坑提醒"
                  />
                </view>
              </view>
            </template>

            <!-- 2. 食材清单 -->
            <template v-else-if="activeTab === 'ingredients'">
              <view class="re-toolbar">
                <button class="adm-btn adm-btn--solid" hover-class="adm-btn--pressed" @tap="addIngredientRow">
                  + 添加食材
                </button>
                <button class="adm-btn adm-btn--primary" hover-class="adm-btn--pressed" @tap="openBatchSheet">
                  批量粘贴用料
                </button>
              </view>

              <view v-if="ingredients.length === 0" class="adm-state journal-card">
                <view class="adm-icon-tray">
                  <line-icon name="note" size="38rpx" />
                </view>
                <text class="adm-state__title">暂无食材</text>
                <text class="adm-state__desc">逐条添加或使用批量粘贴快速录入</text>
              </view>

              <view
                v-for="(item, index) in ingredients"
                :key="item.clientId"
                class="adm-card journal-card"
              >
                <view class="adm-card__head">
                  <text class="adm-card__title">食材 {{ index + 1 }}</text>
                  <view class="re-item-card__ops">
                    <button v-if="index > 0" class="adm-btn adm-btn--sm" hover-class="adm-btn--pressed" @tap="moveIngredient(index, -1)">上移</button>
                    <button v-if="index < ingredients.length - 1" class="adm-btn adm-btn--sm" hover-class="adm-btn--pressed" @tap="moveIngredient(index, 1)">下移</button>
                    <button class="adm-btn adm-btn--sm adm-btn--danger" hover-class="adm-btn--pressed" @tap="removeIngredient(index)">删除</button>
                  </view>
                </view>

                <view class="re-row-2">
                  <view class="re-field re-field--grow">
                    <text class="re-label">食材名 *</text>
                    <input
                      v-model="item.name"
                      class="adm-input"
                      maxlength="60"
                      placeholder="如 番茄 / 鸡蛋"
                      @blur="autoGuessCategory(item)"
                    />
                  </view>
                  <view class="re-field re-field--group">
                    <text class="re-label">分组</text>
                    <input
                      v-model="item.groupName"
                      class="adm-input"
                      maxlength="40"
                      placeholder="主料/料汁"
                    />
                  </view>
                </view>

                <view class="re-row-3">
                  <view class="re-field re-field--third">
                    <text class="re-label">数值</text>
                    <input
                      v-model="item.quantity"
                      class="adm-input"
                      type="digit"
                      maxlength="10"
                      placeholder="如 2"
                    />
                  </view>
                  <view class="re-field re-field--third">
                    <text class="re-label">单位</text>
                    <input
                      v-model="item.unit"
                      class="adm-input"
                      maxlength="20"
                      placeholder="个/克"
                    />
                  </view>
                  <view class="re-field re-field--third">
                    <text class="re-label">模糊量</text>
                    <input
                      v-model="item.quantityText"
                      class="adm-input"
                      maxlength="40"
                      placeholder="适量"
                    />
                  </view>
                </view>

                <!-- 常用单位与模糊用量快捷点选 -->
                <scroll-view :scroll-x="true" :show-scrollbar="false" class="re-unit-strip">
                  <view class="re-unit-strip__row">
                    <button
                      v-for="u in COMMON_INGREDIENT_UNITS"
                      :key="u"
                      :class="['re-unit-pill', { 're-unit-pill--on': item.unit === u }]"
                      @tap="pickUnit(item, u)"
                    >
                      {{ u }}
                    </button>
                    <button
                      v-for="txt in COMMON_TEXT_QUANTITIES"
                      :key="txt"
                      :class="['re-unit-pill', 're-unit-pill--text', { 're-unit-pill--on': item.quantityText === txt }]"
                      @tap="pickQuantityText(item, txt)"
                    >
                      {{ txt }}
                    </button>
                  </view>
                </scroll-view>

                <view class="re-field">
                  <text class="re-label">备菜备注（选填）</text>
                  <input
                    v-model="item.prepNote"
                    class="adm-input"
                    maxlength="80"
                    placeholder="例如：去皮切块、冷水浸泡"
                  />
                </view>

                <view class="re-item-card__meta">
                  <view class="re-chip-row re-chip-row--tight">
                    <button
                      v-for="cat in INGREDIENT_CATEGORY_ORDER"
                      :key="cat"
                      :class="['re-cat-pill', { 're-cat-pill--on': item.category === cat }]"
                      @tap="item.category = cat"
                    >
                      {{ INGREDIENT_CATEGORY_LABELS[cat] }}
                    </button>
                  </view>
                  <button
                    :class="['re-opt-toggle', { 're-opt-toggle--on': item.isOptional }]"
                    @tap="item.isOptional = !item.isOptional"
                  >
                    {{ item.isOptional ? '✓ 可选料' : '标为可选' }}
                  </button>
                </view>
              </view>
            </template>

            <!-- 3. 烹饪步骤 -->
            <template v-else>
              <view class="re-toolbar">
                <button class="adm-btn adm-btn--solid" hover-class="adm-btn--pressed" @tap="addStepRow">
                  + 添加步骤
                </button>
              </view>

              <view v-if="steps.length === 0" class="adm-state journal-card">
                <view class="adm-icon-tray adm-icon-tray--accent">
                  <line-icon name="kitchen" size="38rpx" />
                </view>
                <text class="adm-state__title">暂无烹饪步骤</text>
                <text class="adm-state__desc">每步支持配图、小贴士与计时</text>
              </view>

              <view
                v-for="(step, index) in steps"
                :key="step.clientId"
                class="adm-card journal-card"
              >
                <view class="adm-card__head">
                  <text class="adm-card__title">第 {{ index + 1 }} 步</text>
                  <view class="re-item-card__ops">
                    <button v-if="index > 0" class="adm-btn adm-btn--sm" hover-class="adm-btn--pressed" @tap="moveStep(index, -1)">上移</button>
                    <button v-if="index < steps.length - 1" class="adm-btn adm-btn--sm" hover-class="adm-btn--pressed" @tap="moveStep(index, 1)">下移</button>
                    <button class="adm-btn adm-btn--sm adm-btn--danger" hover-class="adm-btn--pressed" @tap="removeStep(index)">删除</button>
                  </view>
                </view>

                <view class="re-row-2">
                  <view class="re-field re-field--grow">
                    <text class="re-label">阶段（选填）</text>
                    <input
                      v-model="step.sectionName"
                      class="adm-input"
                      maxlength="40"
                      placeholder="备菜 / 炒制"
                    />
                  </view>
                  <view class="re-field re-field--timer">
                    <text class="re-label">计时（分钟）</text>
                    <input
                      v-model="step.durationMinutes"
                      class="adm-input"
                      type="digit"
                      maxlength="6"
                      placeholder="如 5"
                    />
                  </view>
                </view>

                <view class="re-field">
                  <text class="re-label">步骤说明 *</text>
                  <textarea
                    v-model="step.instruction"
                    class="adm-textarea"
                    maxlength="1000"
                    placeholder="这一步的操作与火候"
                  />
                </view>

                <view class="re-field">
                  <text class="re-label">小贴士（选填）</text>
                  <input
                    v-model="step.tip"
                    class="adm-input"
                    maxlength="300"
                    placeholder="例如：热锅冷油防粘锅"
                  />
                </view>

                <view class="re-step-photo">
                  <view v-if="step.imageUrl || step.localPreview" class="re-step-photo__preview">
                    <image
                      class="re-step-photo__img"
                      :src="stepImageSrc(step)"
                      mode="aspectFill"
                      @tap="previewStepImage(step)"
                    />
                    <text v-if="step.uploading" class="re-step-photo__mask">上传中…</text>
                    <button class="adm-btn adm-btn--sm adm-btn--danger" hover-class="adm-btn--pressed" @tap="clearStepImage(step)">
                      移除图片
                    </button>
                  </view>
                  <button
                    v-else
                    class="re-step-photo__add"
                    hover-class="adm-btn--pressed"
                    :disabled="step.uploading"
                    @tap="pickStepImage(step)"
                  >
                    <line-icon name="upload-image" size="30rpx" />
                    <text>添加步骤配图</text>
                  </button>
                </view>
              </view>
            </template>

            <text v-if="formError" class="adm-error">{{ formError }}</text>
            <view class="adm-spacer" />
          </view>
        </scroll-view>

        <view class="adm-foot">
          <button
            class="adm-cta"
            hover-class="adm-btn--pressed"
            :disabled="isSaving || hasUploadingStep"
            @tap="submitRecipe"
          >
            {{ isSaving ? '保存中…' : '保存菜谱' }}
          </button>
        </view>
      </template>
    </view>

    <!-- 批量粘贴用料弹层 -->
    <template #floating>
      <app-bottom-sheet
        :open="isBatchSheetOpen"
        title="批量粘贴用料"
        description="每行一项，支持 # 分组名与括号备注"
        icon="note"
        variant="floating"
        @close="isBatchSheetOpen = false"
      >
        <view class="adm-sheet">
          <textarea
            v-model="batchText"
            class="adm-textarea re-batch__textarea"
            maxlength="2000"
            placeholder="# 主料&#10;鸡蛋 3个（打散）&#10;番茄 2个（切块）&#10;# 调料&#10;生抽 1勺&#10;盐 适量"
          />
          <text class="adm-card__sub">已识别 {{ batchPreviewCount }} 项食材</text>
          <button
            class="adm-cta"
            hover-class="adm-btn--pressed"
            :disabled="batchPreviewCount === 0"
            @tap="confirmBatchParse"
          >
            导入 {{ batchPreviewCount }} 项食材
          </button>
        </view>
      </app-bottom-sheet>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useLoad } from '@tarojs/taro'
import { computed, reactive, ref, watch } from 'vue'
import AppBottomSheet from '../../components/app-bottom-sheet/index.vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { ADMIN_DISHES_ROUTE } from '../../constants/navigation'
import { ApiError } from '../../services/http'
import {
  deleteAdminDishRecipe,
  getAdminDishRecipe,
  upsertAdminDishRecipe
} from '../../services/recipes'
import { uploadAdminDishImage } from '../../services/uploads'
import { isStorageQuotaExceededError } from '../../utils/storage-quota'
import { useAuthStore } from '../../stores/auth'
import { useDishContentStore } from '../../stores/dish-content'
import { useMenuStore } from '../../stores/menu'
import { useThemeStore } from '../../stores/theme'
import type {
  DishRecipe,
  IngredientCategory,
  RecipeDifficulty,
  UpsertDishRecipePayload
} from '../../types/recipe'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'
import { pickAndCropImages } from '../../utils/image-picker'
import { getDisplayImageUrl } from '../../utils/image-url'
import {
  COMMON_INGREDIENT_UNITS,
  COMMON_TEXT_QUANTITIES,
  guessIngredientCategory,
  INGREDIENT_CATEGORY_LABELS,
  INGREDIENT_CATEGORY_ORDER,
  parseBatchIngredientsText
} from '../../utils/recipe-helpers'

type EditorTab = 'basic' | 'ingredients' | 'steps'

interface IngredientDraft {
  clientId: string
  groupName: string
  name: string
  quantity: string
  unit: string
  quantityText: string
  prepNote: string
  category: IngredientCategory
  isOptional: boolean
}

interface StepDraft {
  clientId: string
  sectionName: string
  instruction: string
  imageUrl: string
  imageObjectKey: string | null
  localPreview?: string
  uploading?: boolean
  tip: string
  durationMinutes: string
}

interface StoredRecipeDraft {
  savedAt: number
  baseVersion: number
  form: {
    servings: number
    prepMinutes: string
    cookMinutes: string
    difficulty: RecipeDifficulty | null
    sourceName: string
    sourceUrl: string
    notes: string
  }
  ingredients: IngredientDraft[]
  steps: StepDraft[]
}

const DIFFICULTY_OPTIONS: Array<{ key: RecipeDifficulty; label: string }> = [
  { key: 'easy', label: '简单' },
  { key: 'medium', label: '适中' },
  { key: 'hard', label: '进阶' }
]

const authStore = useAuthStore()
const menuStore = useMenuStore()
const dishContentStore = useDishContentStore()
const themeStore = useThemeStore()

const dishId = ref('')
const dishName = ref('')
const activeTab = ref<EditorTab>('ingredients')
const isLoading = ref(true)
const loadError = ref('')
const isSaving = ref(false)
const formError = ref('')
const currentVersion = ref(0)
const hasExistingRecipe = ref(false)
const isHydrating = ref(true)

const form = reactive({
  servings: 2,
  prepMinutes: '',
  cookMinutes: '',
  difficulty: null as RecipeDifficulty | null,
  sourceName: '',
  sourceUrl: '',
  notes: ''
})

const ingredients = ref<IngredientDraft[]>([])
const steps = ref<StepDraft[]>([])
const pendingDraft = ref<StoredRecipeDraft | null>(null)

const isBatchSheetOpen = ref(false)
const batchText = ref('')
let draftTimer: ReturnType<typeof setTimeout> | null = null

const pageTitle = computed(() =>
  hasExistingRecipe.value ? '编辑菜谱' : '添加菜谱'
)

const hasUploadingStep = computed(() =>
  steps.value.some(step => Boolean(step.uploading))
)

const batchPreviewCount = computed(() =>
  batchText.value.trim() ? parseBatchIngredientsText(batchText.value).length : 0
)

useLoad(options => {
  dishId.value = typeof options?.dishId === 'string' ? decodeURIComponent(options.dishId) : ''
  void loadInitial()
})

watch(
  [
    () => form.servings,
    () => form.prepMinutes,
    () => form.cookMinutes,
    () => form.difficulty,
    () => form.sourceName,
    () => form.sourceUrl,
    () => form.notes,
    ingredients,
    steps
  ],
  () => {
    if (isHydrating.value || !dishId.value) return
    scheduleDraftSave()
  },
  { deep: true }
)

function createClientId () {
  return `r-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function getDraftStorageKey () {
  return `couple-kitchen-recipe-draft-${dishId.value}`
}

function scheduleDraftSave () {
  if (draftTimer) clearTimeout(draftTimer)
  draftTimer = setTimeout(() => {
    try {
      const payload: StoredRecipeDraft = {
        savedAt: Date.now(),
        baseVersion: currentVersion.value,
        form: { ...form },
        ingredients: ingredients.value.map(item => ({ ...item })),
        steps: steps.value.map(step => ({
          ...step,
          localPreview: undefined,
          uploading: false
        }))
      }
      Taro.setStorageSync(getDraftStorageKey(), payload)
    } catch {
      // 忽略存储空间不足等非阻断错误
    }
  }, 500)
}

function clearLocalDraft () {
  if (!dishId.value) return
  try {
    Taro.removeStorageSync(getDraftStorageKey())
  } catch {
    // noop
  }
}

async function loadInitial () {
  isLoading.value = true
  loadError.value = ''
  formError.value = ''
  isHydrating.value = true

  try {
    const allowed = await ensureMainPageAccess()
    if (!allowed || !authStore.accessToken) return

    if (!dishId.value) {
      loadError.value = '缺少菜品编号'
      return
    }

    const envelope = await getAdminDishRecipe(authStore.accessToken, dishId.value)
    dishName.value = envelope.dishName
    applyRecipeToForm(envelope.recipe)
    checkStoredDraft(envelope.recipe?.version ?? 0)
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '菜谱加载失败'
  } finally {
    isLoading.value = false
    setTimeout(() => {
      isHydrating.value = false
    }, 50)
  }
}

function applyRecipeToForm (recipe: DishRecipe | null) {
  hasExistingRecipe.value = Boolean(recipe)
  currentVersion.value = recipe?.version ?? 0
  form.servings = recipe?.servings ?? 2
  form.prepMinutes = recipe?.prepMinutes != null ? String(recipe.prepMinutes) : ''
  form.cookMinutes = recipe?.cookMinutes != null ? String(recipe.cookMinutes) : ''
  form.difficulty = recipe?.difficulty ?? null
  form.sourceName = recipe?.sourceName ?? ''
  form.sourceUrl = recipe?.sourceUrl ?? ''
  form.notes = recipe?.notes ?? ''

  ingredients.value = (recipe?.ingredients ?? []).map(item => ({
    clientId: createClientId(),
    groupName: item.groupName ?? '',
    name: item.name,
    quantity: item.quantity != null ? String(item.quantity) : '',
    unit: item.unit ?? '',
    quantityText: item.quantityText ?? '',
    prepNote: item.prepNote ?? '',
    category: item.category,
    isOptional: item.isOptional
  }))

  steps.value = (recipe?.steps ?? []).map(step => ({
    clientId: createClientId(),
    sectionName: step.sectionName ?? '',
    instruction: step.instruction,
    imageUrl: step.imageUrl ?? '',
    imageObjectKey: step.imageObjectKey ?? null,
    tip: step.tip ?? '',
    durationMinutes: step.durationSeconds
      ? String(Math.round((step.durationSeconds / 60) * 100) / 100)
      : ''
  }))
}

function checkStoredDraft (serverVersion: number) {
  try {
    const stored = Taro.getStorageSync(getDraftStorageKey()) as StoredRecipeDraft | undefined
    if (stored && typeof stored === 'object' && Array.isArray(stored.ingredients)) {
      const hasContent = stored.ingredients.length > 0 || stored.steps.length > 0
      if (hasContent && stored.baseVersion === serverVersion) {
        pendingDraft.value = stored
      }
    }
  } catch {
    pendingDraft.value = null
  }
}

function restorePendingDraft () {
  if (!pendingDraft.value) return
  triggerLightHaptic()
  const draft = pendingDraft.value
  isHydrating.value = true
  form.servings = draft.form.servings
  form.prepMinutes = draft.form.prepMinutes
  form.cookMinutes = draft.form.cookMinutes
  form.difficulty = draft.form.difficulty
  form.sourceName = draft.form.sourceName
  form.sourceUrl = draft.form.sourceUrl
  form.notes = draft.form.notes
  ingredients.value = draft.ingredients.map(item => ({ ...item, clientId: createClientId() }))
  steps.value = draft.steps.map(step => ({ ...step, clientId: createClientId() }))
  pendingDraft.value = null
  setTimeout(() => {
    isHydrating.value = false
  }, 50)
}

function discardPendingDraft () {
  pendingDraft.value = null
  clearLocalDraft()
}

function selectTab (tab: EditorTab) {
  triggerLightHaptic()
  activeTab.value = tab
}

function changeServings (delta: number) {
  triggerLightHaptic()
  form.servings = Math.min(50, Math.max(1, form.servings + delta))
}

function toggleDifficulty (key: RecipeDifficulty) {
  triggerLightHaptic()
  form.difficulty = form.difficulty === key ? null : key
}

function addIngredientRow () {
  triggerLightHaptic()
  ingredients.value = [
    ...ingredients.value,
    {
      clientId: createClientId(),
      groupName: '',
      name: '',
      quantity: '',
      unit: '',
      quantityText: '',
      prepNote: '',
      category: 'other',
      isOptional: false
    }
  ]
}

function removeIngredient (index: number) {
  triggerLightHaptic()
  ingredients.value = ingredients.value.filter((_, idx) => idx !== index)
}

function moveIngredient (index: number, delta: number) {
  const target = index + delta
  if (target < 0 || target >= ingredients.value.length) return
  triggerLightHaptic()
  const next = [...ingredients.value]
  const [moved] = next.splice(index, 1)
  next.splice(target, 0, moved)
  ingredients.value = next
}

function autoGuessCategory (item: IngredientDraft) {
  if (item.category === 'other' && item.name.trim()) {
    item.category = guessIngredientCategory(item.name)
  }
}

function pickUnit (item: IngredientDraft, unit: string) {
  triggerLightHaptic()
  item.unit = item.unit === unit ? '' : unit
  if (item.unit) item.quantityText = ''
}

function pickQuantityText (item: IngredientDraft, txt: string) {
  triggerLightHaptic()
  item.quantityText = item.quantityText === txt ? '' : txt
  if (item.quantityText) {
    item.quantity = ''
    item.unit = ''
  }
}

function openBatchSheet () {
  triggerLightHaptic()
  batchText.value = ''
  isBatchSheetOpen.value = true
}

function confirmBatchParse () {
  const parsed = parseBatchIngredientsText(batchText.value)
  if (parsed.length === 0) return
  triggerMediumHaptic()
  const nextRows: IngredientDraft[] = parsed.map(item => ({
    clientId: createClientId(),
    groupName: item.groupName ?? '',
    name: item.name,
    quantity: item.quantity != null ? String(item.quantity) : '',
    unit: item.unit ?? '',
    quantityText: item.quantityText ?? '',
    prepNote: item.prepNote ?? '',
    category: item.category ?? 'other',
    isOptional: Boolean(item.isOptional)
  }))
  ingredients.value = [...ingredients.value, ...nextRows]
  isBatchSheetOpen.value = false
  batchText.value = ''
  Taro.showToast({ title: `已追加 ${nextRows.length} 项食材`, icon: 'success' })
}

function addStepRow () {
  triggerLightHaptic()
  steps.value = [
    ...steps.value,
    {
      clientId: createClientId(),
      sectionName: '',
      instruction: '',
      imageUrl: '',
      imageObjectKey: null,
      tip: '',
      durationMinutes: ''
    }
  ]
}

function removeStep (index: number) {
  triggerLightHaptic()
  steps.value = steps.value.filter((_, idx) => idx !== index)
}

function moveStep (index: number, delta: number) {
  const target = index + delta
  if (target < 0 || target >= steps.value.length) return
  triggerLightHaptic()
  const next = [...steps.value]
  const [moved] = next.splice(index, 1)
  next.splice(target, 0, moved)
  steps.value = next
}

function stepImageSrc (step: StepDraft) {
  if (step.localPreview) return step.localPreview
  return getDisplayImageUrl(step.imageUrl, step.imageObjectKey || step.clientId) || step.imageUrl
}

function previewStepImage (step: StepDraft) {
  const url = stepImageSrc(step)
  if (url) {
    void Taro.previewImage({ current: url, urls: [url] })
  }
}

function clearStepImage (step: StepDraft) {
  triggerLightHaptic()
  step.imageUrl = ''
  step.imageObjectKey = null
  step.localPreview = undefined
}

async function pickStepImage (step: StepDraft) {
  if (step.uploading || !authStore.accessToken) return
  triggerLightHaptic()
  const paths = await pickAndCropImages({
    count: 1,
    cropScale: '4:3',
    sizeType: ['compressed'],
    sourceType: ['album', 'camera']
  })
  const localPath = paths[0]
  if (!localPath) return

  step.localPreview = localPath
  step.uploading = true
  try {
    const uploaded = await uploadAdminDishImage(authStore.accessToken, localPath)
    step.imageUrl = uploaded.url || getDisplayImageUrl(uploaded.objectKey, uploaded.id) || ''
    step.imageObjectKey = uploaded.objectKey
  } catch (error) {
    step.localPreview = undefined
    if (!isStorageQuotaExceededError(error)) {
      Taro.showToast({
        title: error instanceof Error ? error.message : '图片上传失败',
        icon: 'none'
      })
    }
  } finally {
    step.uploading = false
  }
}

function buildPayload (): UpsertDishRecipePayload | null {
  formError.value = ''

  const normalizedIngredients = ingredients.value
    .filter(item => item.name.trim() || item.quantity.trim() || item.quantityText.trim())
    .map(item => {
      const name = item.name.trim()
      if (!name) {
        formError.value = '有食材行缺少名称，请补全或删除空行'
        return null
      }
      const qtyRaw = item.quantity.trim()
      let quantity: number | null = null
      if (qtyRaw) {
        const num = Number(qtyRaw)
        if (!Number.isFinite(num) || num < 0) {
          formError.value = `食材「${name}」的数值用量格式不正确`
          return null
        }
        quantity = Math.round(num * 100) / 100
      }
      return {
        groupName: item.groupName.trim() || null,
        name,
        quantity,
        unit: item.unit.trim() || null,
        quantityText: item.quantityText.trim() || null,
        prepNote: item.prepNote.trim() || null,
        category: item.category,
        isOptional: item.isOptional
      }
    })

  if (formError.value) {
    activeTab.value = 'ingredients'
    return null
  }

  const normalizedSteps = steps.value
    .filter(step => step.instruction.trim() || step.tip.trim() || step.imageUrl)
    .map(step => {
      const instruction = step.instruction.trim()
      if (!instruction) {
        formError.value = '有步骤缺少说明文字，请补全或删除空步骤'
        return null
      }
      let durationSeconds: number | null = null
      if (step.durationMinutes.trim()) {
        const mins = Number(step.durationMinutes.trim())
        if (!Number.isFinite(mins) || mins <= 0) {
          formError.value = '步骤计时分钟数需大于 0'
          return null
        }
        durationSeconds = Math.round(mins * 60)
      }
      return {
        sectionName: step.sectionName.trim() || null,
        instruction,
        imageUrl: step.imageUrl.trim() || null,
        imageObjectKey: step.imageObjectKey ?? null,
        tip: step.tip.trim() || null,
        durationSeconds
      }
    })

  if (formError.value) {
    activeTab.value = 'steps'
    return null
  }

  const validIngredients = normalizedIngredients.filter((item): item is NonNullable<typeof item> => item !== null)
  const validSteps = normalizedSteps.filter((step): step is NonNullable<typeof step> => step !== null)

  if (validIngredients.length === 0 && validSteps.length === 0) {
    formError.value = '请至少填写一项食材或一个烹饪步骤'
    return null
  }

  const prepMinutes = form.prepMinutes.trim() ? Number(form.prepMinutes.trim()) : null
  const cookMinutes = form.cookMinutes.trim() ? Number(form.cookMinutes.trim()) : null

  if (prepMinutes !== null && (!Number.isInteger(prepMinutes) || prepMinutes < 0)) {
    formError.value = '备菜耗时需为非负整数'
    activeTab.value = 'basic'
    return null
  }
  if (cookMinutes !== null && (!Number.isInteger(cookMinutes) || cookMinutes < 0)) {
    formError.value = '烹饪耗时需为非负整数'
    activeTab.value = 'basic'
    return null
  }

  return {
    expectedVersion: currentVersion.value,
    servings: form.servings,
    prepMinutes,
    cookMinutes,
    difficulty: form.difficulty,
    sourceName: form.sourceName.trim() || null,
    sourceUrl: form.sourceUrl.trim() || null,
    notes: form.notes.trim() || null,
    ingredients: validIngredients,
    steps: validSteps
  }
}

async function submitRecipe () {
  if (isSaving.value || hasUploadingStep.value || !authStore.accessToken || !dishId.value) return
  const payload = buildPayload()
  if (!payload) return

  isSaving.value = true
  try {
    const saved = await upsertAdminDishRecipe(authStore.accessToken, dishId.value, payload)
    currentVersion.value = saved.version
    hasExistingRecipe.value = true
    clearLocalDraft()
    dishContentStore.invalidateDish(dishId.value)
    void menuStore.loadMenu({ force: true })
    triggerMediumHaptic()
    Taro.showToast({ title: '菜谱已保存', icon: 'success' })
    setTimeout(() => {
      Taro.navigateBack()
    }, 350)
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 409) {
      Taro.showModal({
        title: '菜谱有新版本',
        content: '另一位成员刚更新了这道菜谱。是否重新加载最新版本（当前草稿仍会暂存在本地）？',
        confirmText: '加载最新',
        cancelText: '稍后再说',
        confirmColor: themeStore.chrome.confirm,
        success: res => {
          if (res.confirm) {
            void loadInitial()
          }
        }
      })
      return
    }
    formError.value = error instanceof Error ? error.message : '保存失败，请重试'
  } finally {
    isSaving.value = false
  }
}

function confirmDeleteRecipe () {
  if (!authStore.accessToken || !dishId.value || isSaving.value) return
  Taro.showModal({
    title: '清空菜谱',
    content: '清空后仅删除这道菜的食材和步骤记录，不会影响菜品本身和历史订单。',
    confirmText: '确认清空',
    confirmColor: themeStore.chrome.confirm,
    success: async res => {
      if (!res.confirm || !authStore.accessToken) return
      isSaving.value = true
      try {
        await deleteAdminDishRecipe(authStore.accessToken, dishId.value)
        clearLocalDraft()
        dishContentStore.invalidateDish(dishId.value)
        void menuStore.loadMenu({ force: true })
        Taro.showToast({ title: '已清空菜谱', icon: 'success' })
        setTimeout(() => {
          Taro.navigateBack()
        }, 300)
      } catch (error) {
        Taro.showToast({
          title: error instanceof Error ? error.message : '清空失败',
          icon: 'none'
        })
      } finally {
        isSaving.value = false
      }
    }
  })
}
</script>

<style lang="scss">
.re-step-btn::after,
.re-unit-pill::after,
.re-cat-pill::after,
.re-opt-toggle::after,
.re-step-photo__add::after {
  border: 0;
}

.re-header-clear {
  border-color: transparent;
  background: var(--danger-bg);
  color: var(--danger);
}

.re-draft-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  padding: 14rpx 18rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-control);
  background: var(--primary-bg);
}

.re-draft-banner__text {
  color: var(--text);
  font-size: 22rpx;
  font-weight: 600;
}

.re-draft-banner__actions {
  display: flex;
  gap: 8rpx;
}

.re-item-card__ops {
  display: flex;
  gap: 8rpx;
}

.re-field {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.re-field--half,
.re-field--group,
.re-field--third {
  flex: 1;
  min-width: 0;
}

.re-field--grow {
  flex: 1.4;
  min-width: 0;
}

.re-field--timer {
  width: 190rpx;
  flex-shrink: 0;
}

.re-row-2,
.re-row-3 {
  display: flex;
  gap: 12rpx;
}

.re-label {
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 600;
}

.re-stepper {
  display: flex;
  align-items: center;
  gap: 20rpx;
}

.re-step-btn {
  display: flex;
  width: 64rpx;
  height: 64rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0;
  border: 1rpx solid var(--border-strong);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--primary-strong);
  font-size: 32rpx;
  line-height: 1;
}

.re-stepper__val {
  color: var(--text);
  font-family: var(--font-num);
  font-size: 28rpx;
  font-weight: 700;
}

.re-chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.re-chip-row--tight {
  gap: 8rpx;
}

.re-toolbar {
  display: flex;
  gap: 12rpx;
}

.re-unit-strip {
  white-space: nowrap;
}

.re-unit-strip__row {
  display: inline-flex;
  gap: 8rpx;
}

.re-unit-pill {
  margin: 0;
  padding: 6rpx 16rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper);
  color: var(--text-secondary);
  font-size: 21rpx;
  line-height: 1.4;
}

.re-unit-pill--text {
  background: var(--paper-warm);
}

.re-unit-pill--on {
  border-color: var(--primary);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.re-item-card__meta {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  padding-top: 10rpx;
  border-top: 1rpx dashed var(--border-soft);
}

.re-cat-pill {
  margin: 0;
  padding: 6rpx 14rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper);
  color: var(--text-secondary);
  font-size: 20rpx;
  line-height: 1.3;
}

.re-cat-pill--on {
  border-color: var(--primary);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.re-opt-toggle {
  align-self: flex-start;
  margin: 0;
  padding: 6rpx 16rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 21rpx;
  line-height: 1.3;
}

.re-opt-toggle--on {
  border-color: var(--accent);
  background: var(--accent-bg);
  color: var(--accent-strong);
  font-weight: 700;
}

.re-step-photo__add {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  margin: 0;
  padding: 18rpx;
  border: 1rpx dashed var(--border-strong);
  border-radius: var(--radius-sm);
  background: var(--paper);
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.3;
}

.re-step-photo__preview {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.re-step-photo__img {
  width: 160rpx;
  height: 120rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-sm);
}

.re-step-photo__mask {
  color: var(--text-secondary);
  font-size: 22rpx;
}

.re-batch__textarea {
  height: 280rpx;
}
</style>
