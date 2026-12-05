<template>
  <page-shell show-back back-title="纪念日">
    <template #headerAction>
      <button
        class="ann-header-add"
        hover-class="ann-header-add--pressed"
        aria-label="添加纪念日"
        @tap="openEditor(null)"
      >
        <line-icon name="plus" size="42rpx" />
      </button>
    </template>

    <view class="ann-page">
      <!-- 页头概览 -->
      <view class="ann-heading">
        <view class="ann-heading__icon">
          <line-icon name="calendar-date" size="64rpx" />
        </view>
        <view class="ann-heading__copy">
          <text class="ann-heading__title">我们的纪念日</text>
          <text class="ann-heading__desc">
            {{ items.length > 0 ? `已收藏 ${items.length} 个特别日子，按最近的期待排序` : '把想一起记住的日子收成一页手帐' }}
          </text>
        </view>
      </view>

      <!-- 状态卡片 -->
      <view v-if="loading" class="ann-state journal-card">
        <view class="washi-strip" />
        <line-icon name="calendar-date" size="72rpx" />
        <text class="ann-state__title">正在翻开纪念日…</text>
      </view>

      <view v-else-if="error" class="ann-state journal-card">
        <view class="washi-strip" />
        <line-icon name="info" size="72rpx" />
        <text class="ann-state__title">{{ error }}</text>
        <button class="ann-state__btn" @tap="refresh">重新加载</button>
      </view>

      <view v-else-if="!items.length" class="ann-state journal-card">
        <view class="washi-strip" />
        <line-icon name="heart" size="76rpx" />
        <text class="ann-state__title">还没有纪念日</text>
        <text class="ann-state__desc">从第一次见面、在一起、生日或下一次旅行开始记录吧</text>
        <button class="ann-state__btn" @tap="openEditor(null)">收藏第一个日子</button>
      </view>

      <view v-else class="ann-content">
        <!-- 分类与状态筛选条（多于 1 条时展示） -->
        <scroll-view
          v-if="items.length > 1"
          class="ann-filters"
          :scroll-x="true"
          :show-scrollbar="false"
        >
          <view class="ann-filters__track">
            <button
              v-for="tab in filterOptions"
              :key="tab.key"
              class="ann-filter"
              :class="{ 'ann-filter--active': activeFilter === tab.key }"
              hover-class="ann-filter--pressed"
              @tap="selectFilter(tab.key)"
            >
              {{ tab.label }}
            </button>
          </view>
        </scroll-view>

        <!-- 顶部精选主卡（仅在“全部”视图且存在未来/今日纪念日时展示，不在下方列表重复） -->
        <view
          v-if="showFeaturedHero && featuredItem"
          class="ann-hero journal-card"
          :class="rowStateClass(featuredItem)"
          hover-class="ann-card--pressed"
          @tap="openEditor(featuredItem)"
        >
          <view class="washi-strip" />
          <view class="ann-hero__orb ann-hero__orb--a" />
          <view class="ann-hero__orb ann-hero__orb--b" />
          <line-icon class="ann-hero__tape" name="deco-journal-tape" size="104rpx" />

          <view class="ann-hero__top">
            <view class="ann-hero__pills">
              <text class="ann-hero__eyebrow">{{ featuredEyebrow(featuredItem) }}</text>
              <text class="ann-hero__pill">{{ featuredItem.category }}</text>
              <text class="ann-hero__pill">{{ recurrenceLabel(featuredItem) }}</text>
            </view>
            <view :class="['ann-hero__remind', { 'ann-hero__remind--off': !featuredItem.reminderEnabled }]">
              <line-icon name="wechat-reminder-bell" size="24rpx" />
              <text>{{ featuredItem.reminderEnabled ? '提醒已开' : '已静音' }}</text>
            </view>
          </view>

          <view class="ann-hero__body">
            <view class="ann-hero__main">
              <text class="ann-hero__title">{{ featuredItem.title }}</text>
              <text class="ann-hero__date">
                {{ formatCompactDate(featuredDate(featuredItem)) }}
              </text>
              <text class="ann-hero__milestone">{{ milestoneSentence(featuredItem) }}</text>
              <text v-if="featuredItem.description" class="ann-hero__desc">
                {{ featuredItem.description }}
              </text>
            </view>

            <view class="ann-hero__badge">
              <template v-if="featuredItem.daysUntil === 0">
                <text class="ann-hero__badge-today">今日</text>
                <text class="ann-hero__badge-sub">就是今天</text>
              </template>
              <template v-else>
                <text class="ann-hero__badge-label">还有</text>
                <view class="ann-hero__badge-num-row">
                  <text class="ann-hero__badge-num">{{ featuredItem.daysUntil }}</text>
                  <text class="ann-hero__badge-unit">天</text>
                </view>
              </template>
            </view>
          </view>
        </view>

        <!-- 票券列表区 -->
        <view v-if="displayedTickets.length > 0" class="ann-list">
          <view v-if="showFeaturedHero && featuredItem" class="ann-section-head">
            <text class="ann-section-head__title">更多收藏的日子</text>
            <text class="ann-section-head__count">{{ displayedTickets.length }} 个</text>
          </view>

          <view
            v-for="item in displayedTickets"
            :key="item.id"
            class="ann-ticket journal-card"
            :class="rowStateClass(item)"
            hover-class="ann-card--pressed"
            @tap="openEditor(item)"
          >
            <view class="washi-strip" />
            <view class="ann-ticket__stamp">
              <text class="ann-ticket__month">{{ dateStamp(item).month }}月</text>
              <text class="ann-ticket__day">{{ dateStamp(item).day }}</text>
            </view>

            <view class="ann-ticket__body">
              <view class="ann-ticket__head">
                <text class="ann-ticket__title">{{ item.title }}</text>
                <line-icon
                  v-if="item.reminderEnabled"
                  class="ann-ticket__bell"
                  name="wechat-reminder-bell"
                  size="24rpx"
                />
              </view>

              <view class="ann-ticket__meta-row">
                <text class="ann-ticket__tag">{{ item.category }}</text>
                <text class="ann-ticket__tag ann-ticket__tag--soft">{{ recurrenceLabel(item) }}</text>
                <text v-if="ticketCompanionText(item)" class="ann-ticket__since">
                  {{ ticketCompanionText(item) }}
                </text>
              </view>

              <text v-if="item.description" class="ann-ticket__desc">{{ item.description }}</text>
            </view>

            <view class="ann-ticket__right">
              <template v-if="item.daysUntil === 0">
                <text class="ann-ticket__today-pill">就是今天</text>
              </template>
              <template v-else-if="isPastOnce(item)">
                <text class="ann-ticket__right-label">已过去</text>
                <view class="ann-ticket__right-num-row">
                  <text class="ann-ticket__right-num ann-ticket__right-num--past">
                    {{ Math.abs(item.daysUntil) }}
                  </text>
                  <text class="ann-ticket__right-unit">天</text>
                </view>
              </template>
              <template v-else>
                <text class="ann-ticket__right-label">还有</text>
                <view class="ann-ticket__right-num-row">
                  <text class="ann-ticket__right-num">{{ item.daysUntil }}</text>
                  <text class="ann-ticket__right-unit">天</text>
                </view>
                <text v-if="upcomingYearNumber(item) > 0" class="ann-ticket__year-hint">
                  第{{ upcomingYearNumber(item) }}周年
                </text>
              </template>
            </view>
          </view>
        </view>

        <!-- 仅有 1 条且已展示在顶部主卡时的温柔提示 -->
        <view v-else-if="showFeaturedHero && featuredItem" class="ann-only-tip journal-card">
          <line-icon name="deco-petal" size="34rpx" />
          <text class="ann-only-tip__text">点右上角 + 可以继续收藏更多纪念日</text>
        </view>

        <!-- 筛选无结果 -->
        <view v-else class="ann-state journal-card">
          <view class="washi-strip" />
          <line-icon name="deco-petal" size="64rpx" />
          <text class="ann-state__title">这个分类下还没有纪念日</text>
          <button class="ann-state__btn ann-state__btn--soft" @tap="selectFilter('all')">查看全部</button>
        </view>
      </view>
    </view>

    <!-- 统一全局自适应底部抽屉编辑器 -->
    <template #floating>
      <app-bottom-sheet
        :open="editorOpen"
        :title="editing ? '编辑纪念日' : '收藏新日子'"
        :description="editing ? '随时调整日期、分类与提醒节点' : '记下值得期待的日子，到期会温柔提醒你们'"
        icon="calendar-date"
        variant="sheet"
        :content-key="`${editing?.id ?? 'new'}-${form.reminderEnabled ? 1 : 0}`"
        :busy="isSaving"
        @close="requestCloseEditor"
      >
        <view class="ann-sheet">
          <!-- 基本信息 -->
          <view class="ann-sheet-group">
            <text class="ann-sheet-group__title">基本信息</text>

            <view class="ann-field">
              <text class="ann-field__label">纪念日名称</text>
              <input
                v-model="form.title"
                class="ann-field__input"
                maxlength="80"
                placeholder="例如：我们在一起、他的生日"
              />
            </view>

            <view class="ann-field-row">
              <view class="ann-field ann-field--half">
                <text class="ann-field__label">日期</text>
                <picker mode="date" :value="form.eventDate" @change="changeDate">
                  <view :class="['ann-field__picker', { 'ann-field__picker--empty': !form.eventDate }]">
                    <text>{{ form.eventDate || '选择日期' }}</text>
                    <line-icon name="calendar-date" size="28rpx" />
                  </view>
                </picker>
              </view>

              <view class="ann-field ann-field--half">
                <text class="ann-field__label">重复方式</text>
                <view class="ann-segmented">
                  <view
                    :class="['ann-segmented__item', { 'ann-segmented__item--active': form.recurrence === 'yearly' }]"
                    role="button"
                    @tap="selectRecurrence('yearly')"
                  >
                    每年重复
                  </view>
                  <view
                    :class="['ann-segmented__item', { 'ann-segmented__item--active': form.recurrence === 'once' }]"
                    role="button"
                    @tap="selectRecurrence('once')"
                  >
                    仅此一次
                  </view>
                </view>
              </view>
            </view>
          </view>

          <!-- 分类快捷标签 -->
          <view class="ann-sheet-group">
            <text class="ann-sheet-group__title">分类标签</text>
            <view class="ann-presets">
              <button
                v-for="preset in CATEGORY_PRESETS"
                :key="preset"
                class="ann-preset"
                :class="{ 'ann-preset--active': form.category.trim() === preset }"
                hover-class="ann-preset--pressed"
                @tap="selectCategoryPreset(preset)"
              >
                {{ preset }}
              </button>
            </view>
            <input
              v-model="form.category"
              class="ann-field__input ann-field__input--compact"
              maxlength="32"
              placeholder="也可以输入自定义分类"
            />
          </view>

          <!-- 提醒设置（原生开关 + 多选提醒节点） -->
          <view class="ann-sheet-group">
            <view class="ann-remind-row">
              <view class="ann-remind-row__copy">
                <text class="ann-sheet-group__title ann-sheet-group__title--inline">开启到期提醒</text>
                <text class="ann-remind-row__sub">按所选节点发送微信提醒，不错过重要日子</text>
              </view>
              <switch
                :color="themeStore.chrome.switchOn"
                :checked="form.reminderEnabled"
                @change="handleReminderSwitch"
              />
            </view>

            <view v-if="form.reminderEnabled" class="ann-offsets">
              <button
                v-for="option in REMINDER_OFFSET_OPTIONS"
                :key="option.days"
                class="ann-offset"
                :class="{ 'ann-offset--active': form.reminderOffsets.includes(option.days) }"
                hover-class="ann-preset--pressed"
                @tap="toggleReminderOffset(option.days)"
              >
                {{ option.label }}
              </button>
            </view>
          </view>

          <!-- 故事说明 -->
          <view class="ann-sheet-group">
            <text class="ann-sheet-group__title">小记与故事（选填）</text>
            <textarea
              v-model="form.description"
              class="ann-field__textarea"
              maxlength="500"
              placeholder="写下一点属于这天的故事、回忆或庆祝计划"
            />
          </view>
        </view>

        <template #footer>
          <text v-if="editorError" class="ann-sheet-error">{{ editorError }}</text>
          <view class="ann-sheet-actions">
            <button
              v-if="editing"
              class="ann-sheet-btn ann-sheet-btn--delete"
              hover-class="ann-sheet-btn--pressed"
              :disabled="isSaving"
              @tap="remove"
            >
              删除
            </button>
            <button
              class="ann-sheet-btn ann-sheet-btn--save"
              hover-class="ann-sheet-btn--pressed"
              :disabled="isSaving"
              @tap="save"
            >
              {{ isSaving ? '保存中…' : (editing ? '保存修改' : '收藏这一天') }}
            </button>
          </view>
        </template>
      </app-bottom-sheet>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, reactive, ref } from 'vue'
import AppBottomSheet from '../../components/app-bottom-sheet/index.vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { CACHE_STALE_TIME } from '../../constants/cache'
import { queryKeys } from '../../constants/query-keys'
import { createAnniversary, deleteAnniversary, listAnniversaries, updateAnniversary } from '../../services/anniversaries'
import { useAuthStore } from '../../stores/auth'
import { useSessionQueryStore } from '../../stores/session-queries'
import { useThemeStore } from '../../stores/theme'
import type { Anniversary, AnniversaryInput, AnniversaryRecurrence } from '../../types/anniversary'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'
import { topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'

const CATEGORY_PRESETS = ['我们', '恋爱', '生日', '旅行', '家庭', '纪念'] as const
const REMINDER_OFFSET_OPTIONS = [
  { days: 30, label: '提前 30 天' },
  { days: 7, label: '提前 7 天' },
  { days: 1, label: '提前 1 天' },
  { days: 0, label: '当天提醒' }
] as const

const queryStore = useSessionQueryStore()
const auth = useAuthStore()
const themeStore = useThemeStore()

const items = ref<Anniversary[]>(sortAnniversaries(queryStore.peek<Anniversary[]>(queryKeys.anniversaries()) ?? []))
const loading = ref(false)
const error = ref('')
const activeFilter = ref<string>('all')

const editorOpen = ref(false)
const editing = ref<Anniversary | null>(null)
const isSaving = ref(false)
const editorError = ref('')
const initialSnapshot = ref('')

const form = reactive<AnniversaryInput>({
  title: '',
  description: '',
  category: '我们',
  eventDate: '',
  recurrence: 'yearly',
  reminderOffsets: [30, 7, 1, 0],
  reminderEnabled: true
})

const featuredItem = computed(() =>
  items.value.find(item => !isPastOnce(item)) ?? null
)

const showFeaturedHero = computed(() =>
  activeFilter.value === 'all' && featuredItem.value !== null
)

const filterOptions = computed(() => {
  const upcomingCount = items.value.filter(item => !isPastOnce(item)).length
  const pastCount = items.value.length - upcomingCount
  const options: Array<{ key: string; label: string }> = [
    { key: 'all', label: `全部 ${items.value.length}` }
  ]

  if (upcomingCount > 0 && pastCount > 0) {
    options.push({ key: 'upcoming', label: `即将到来 ${upcomingCount}` })
    options.push({ key: 'past', label: `已留存 ${pastCount}` })
  }

  const seenCategories = new Set<string>()
  for (const item of items.value) {
    const category = item.category.trim()
    if (!category || seenCategories.has(category)) continue
    seenCategories.add(category)
    options.push({ key: `cat:${category}`, label: category })
  }

  return options
})

const displayedTickets = computed(() => {
  if (activeFilter.value === 'all') {
    const featuredId = featuredItem.value?.id ?? null
    return featuredId
      ? items.value.filter(item => item.id !== featuredId)
      : items.value
  }

  if (activeFilter.value === 'upcoming') {
    return items.value.filter(item => !isPastOnce(item))
  }

  if (activeFilter.value === 'past') {
    return items.value.filter(item => isPastOnce(item))
  }

  if (activeFilter.value.startsWith('cat:')) {
    const targetCategory = activeFilter.value.slice(4)
    return items.value.filter(item => item.category.trim() === targetCategory)
  }

  return items.value
})

useDidShow(() => {
  void load()
})

async function token () {
  if (!auth.accessToken) await auth.bootstrap()
  if (!auth.accessToken) throw new Error('请先登录')
  return auth.accessToken
}

async function load (force = false) {
  const key = queryKeys.anniversaries()
  const cached = queryStore.peek<Anniversary[]>(key)
  if (cached) items.value = sortAnniversaries(cached)
  loading.value = !cached
  error.value = ''
  try {
    if (!await ensureMainPageAccess()) return
    const anniversaries = await queryStore.ensure(
      key,
      CACHE_STALE_TIME.journal,
      async () => listAnniversaries(await token()),
      { force }
    )
    items.value = sortAnniversaries(anniversaries)
    ensureActiveFilterValid()
  } catch (reason) {
    error.value = message(reason)
  } finally {
    loading.value = false
  }
}

function ensureActiveFilterValid () {
  if (activeFilter.value === 'all') return
  const exists = filterOptions.value.some(option => option.key === activeFilter.value)
  if (!exists) activeFilter.value = 'all'
}

function refresh () {
  void load(true)
}

function selectFilter (key: string) {
  if (activeFilter.value === key) return
  triggerLightHaptic()
  activeFilter.value = key
}

function snapshotForm () {
  return JSON.stringify({
    title: form.title.trim(),
    description: (form.description ?? '').trim(),
    category: form.category.trim(),
    eventDate: form.eventDate,
    recurrence: form.recurrence,
    reminderEnabled: form.reminderEnabled,
    reminderOffsets: form.reminderOffsets.slice().sort((a, b) => b - a)
  })
}

function openEditor (item: Anniversary | null) {
  triggerLightHaptic()
  topUpSubscriptionsOnUserGesture()
  editing.value = item
  Object.assign(form, {
    title: item?.title ?? '',
    description: item?.description ?? '',
    category: item?.category ?? '我们',
    eventDate: item?.eventDate.slice(0, 10) ?? '',
    recurrence: item?.recurrence ?? 'yearly',
    reminderOffsets: item?.reminderOffsets.slice().sort((a, b) => b - a) ?? [30, 7, 1, 0],
    reminderEnabled: item?.reminderEnabled ?? true
  })
  editorError.value = ''
  initialSnapshot.value = snapshotForm()
  editorOpen.value = true
}

async function requestCloseEditor () {
  if (isSaving.value) return
  if (snapshotForm() !== initialSnapshot.value) {
    const { confirm } = await Taro.showModal({
      title: '放弃未保存的改动？',
      content: '当前编辑内容尚未保存，关闭后不会保留。',
      confirmText: '放弃',
      confirmColor: themeStore.chrome.danger
    })
    if (!confirm) return
  }
  editorOpen.value = false
}

function changeDate (event: { detail: { value: string } }) {
  form.eventDate = event.detail.value
  editorError.value = ''
}

function selectRecurrence (value: AnniversaryRecurrence) {
  if (form.recurrence === value) return
  triggerLightHaptic()
  form.recurrence = value
}

function selectCategoryPreset (category: string) {
  triggerLightHaptic()
  form.category = category
  editorError.value = ''
}

function handleReminderSwitch (event: { detail: { value: boolean } }) {
  const enabled = Boolean(event.detail.value)
  triggerLightHaptic()
  form.reminderEnabled = enabled
  if (enabled && form.reminderOffsets.length === 0) {
    form.reminderOffsets = [7, 1, 0]
  }
  editorError.value = ''
}

function toggleReminderOffset (days: number) {
  triggerLightHaptic()
  const exists = form.reminderOffsets.includes(days)
  if (exists) {
    form.reminderOffsets = form.reminderOffsets.filter(item => item !== days)
  } else {
    form.reminderOffsets = [...form.reminderOffsets, days].sort((a, b) => b - a)
  }
  editorError.value = ''
}

async function save () {
  if (isSaving.value) return
  const title = form.title.trim()
  const category = form.category.trim()
  if (!title || !category || !form.eventDate) {
    editorError.value = '请填写名称、分类和日期'
    return
  }
  if (form.reminderEnabled && form.reminderOffsets.length === 0) {
    editorError.value = '开启提醒时请至少选择一个提醒节点'
    return
  }

  topUpSubscriptionsOnUserGesture()
  isSaving.value = true
  editorError.value = ''

  const payload: AnniversaryInput = {
    title,
    description: (form.description ?? '').trim() || undefined,
    category,
    eventDate: form.eventDate,
    recurrence: form.recurrence,
    reminderEnabled: form.reminderEnabled,
    reminderOffsets: form.reminderEnabled
      ? form.reminderOffsets.slice().sort((a, b) => b - a)
      : []
  }

  try {
    const isEditing = editing.value !== null
    if (editing.value) {
      await updateAnniversary(await token(), editing.value, payload)
    } else {
      await createAnniversary(await token(), payload)
    }
    queryStore.invalidate(queryKeys.anniversaries())
    editorOpen.value = false
    triggerMediumHaptic()
    Taro.showToast({ title: isEditing ? '已保存修改' : '已收藏纪念日', icon: 'success' })
    await load(true)
  } catch (reason) {
    editorError.value = message(reason)
  } finally {
    isSaving.value = false
  }
}

async function remove () {
  if (!editing.value || isSaving.value) return
  triggerLightHaptic()
  const { confirm } = await Taro.showModal({
    title: '删除纪念日？',
    content: `删除「${editing.value.title}」后会停止未来所有相关提醒。`,
    confirmText: '确认删除',
    confirmColor: themeStore.chrome.danger
  })
  if (!confirm) return

  isSaving.value = true
  editorError.value = ''
  try {
    await deleteAnniversary(await token(), editing.value)
    queryStore.invalidate(queryKeys.anniversaries())
    editorOpen.value = false
    triggerMediumHaptic()
    Taro.showToast({ title: '已删除纪念日', icon: 'success' })
    await load(true)
  } catch (reason) {
    editorError.value = message(reason)
  } finally {
    isSaving.value = false
  }
}

function formatCompactDate (value: string) {
  return `${value.slice(0, 4)}.${value.slice(5, 7)}.${value.slice(8, 10)}`
}

function isPastOnce (item: Anniversary) {
  return item.recurrence === 'once' && item.daysUntil < 0
}

function recurrenceLabel (item: Anniversary) {
  return item.recurrence === 'yearly' ? '每年' : '一次'
}

function featuredDate (item: Anniversary) {
  return item.nextOccurrenceDate || item.eventDate
}

function featuredEyebrow (item: Anniversary) {
  if (item.daysUntil === 0) return '就是今天'
  if (item.daysUntil <= 7) return '即将到来'
  return '最近的期待'
}

function upcomingYearNumber (item: Anniversary) {
  if (item.recurrence !== 'yearly') return 0
  const eventYear = Number(item.eventDate.slice(0, 4))
  const nextYear = Number((item.nextOccurrenceDate || item.eventDate).slice(0, 4))
  const diff = nextYear - eventYear
  return Number.isFinite(diff) && diff > 0 ? diff : 0
}

function milestoneSentence (item: Anniversary) {
  const yearNum = upcomingYearNumber(item)
  if (item.recurrence === 'yearly') {
    if (yearNum > 0) {
      const lead = item.daysUntil === 0 ? `今天满第 ${yearNum} 周年` : `即将迎来第 ${yearNum} 周年`
      return item.daysSince > 0 ? `${lead} · 已相伴 ${item.daysSince} 天` : lead
    }
    if (item.daysUntil === 0) return '属于你们的新起点'
    return item.daysSince > 0 ? `已相伴 ${item.daysSince} 天` : '期待共同开启这一天'
  }

  if (item.daysUntil === 0) return '就是今天 · 记得好好庆祝'
  if (isPastOnce(item)) return `留存在 ${formatCompactDate(item.eventDate)} 的回忆`
  return `目标日期 ${formatCompactDate(item.eventDate)}`
}

function ticketCompanionText (item: Anniversary) {
  if (item.daysSince > 0) {
    return item.recurrence === 'once' && isPastOnce(item)
      ? formatCompactDate(item.eventDate)
      : `已相伴 ${item.daysSince} 天`
  }
  return formatCompactDate(item.eventDate)
}

function dateStamp (item: Anniversary) {
  const source = isPastOnce(item) ? item.eventDate : (item.nextOccurrenceDate || item.eventDate)
  return {
    month: String(Number(source.slice(5, 7)) || source.slice(5, 7)),
    day: source.slice(8, 10)
  }
}

function rowStateClass (item: Anniversary) {
  if (item.daysUntil === 0) return 'is-today'
  if (isPastOnce(item)) return 'is-past'
  if (item.daysUntil > 0 && item.daysUntil <= 7) return 'is-soon'
  return ''
}

function countdownRank (item: Anniversary) {
  return isPastOnce(item) ? 1_000_000 + Math.abs(item.daysUntil) : item.daysUntil
}

function sortAnniversaries (values: Anniversary[]) {
  return values.slice().sort((left, right) => countdownRank(left) - countdownRank(right))
}

function message (reason: unknown) {
  return reason instanceof Error ? reason.message : '操作失败，请重试'
}
</script>

<style lang="scss">
.ann-page {
  min-height: 100%;
  padding: 12rpx 28rpx calc(48rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.ann-header-add {
  display: flex;
  width: 68rpx;
  height: 68rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0 18rpx 0 12rpx;
  padding: 0;
  border: 1rpx solid var(--border-soft);
  border-radius: 50%;
  background: var(--primary-bg);
  color: var(--primary-strong);
  line-height: 1;
}

.ann-header-add--pressed {
  transform: scale(0.94);
  background: var(--primary-light);
}

.ann-header-add::after,
.ann-state__btn::after,
.ann-filter::after,
.ann-preset::after,
.ann-offset::after,
.ann-sheet-btn::after {
  border: 0;
}

/* 页头概览 */
.ann-heading {
  display: flex;
  align-items: center;
  gap: 18rpx;
  padding: 6rpx 6rpx 18rpx;
}

.ann-heading__icon {
  display: flex;
  width: 84rpx;
  height: 84rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 1rpx solid var(--border-soft);
  border-radius: 24rpx;
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 100%);
  box-shadow: var(--card-shadow-sm);
}

.ann-heading__copy {
  min-width: 0;
  flex: 1;
}

.ann-heading__title {
  display: block;
  color: var(--text);
  font-size: 34rpx;
  font-weight: 700;
  line-height: 1.25;
}

.ann-heading__desc {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.4;
}

/* 状态卡 */
.ann-state {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14rpx;
  padding: 62rpx 28rpx 46rpx;
  border: 1rpx solid var(--border-soft);
  color: var(--text-secondary);
  text-align: center;
}

.ann-state__title {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.ann-state__desc {
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.5;
}

.ann-state__btn {
  display: flex;
  height: 70rpx;
  align-items: center;
  justify-content: center;
  margin-top: 6rpx;
  padding: 0 34rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 24rpx;
  font-weight: 600;
  line-height: 1;
  box-shadow: var(--cta-shadow);
}

.ann-state__btn--soft {
  background: var(--primary-bg);
  color: var(--primary-strong);
  box-shadow: none;
}

.ann-content {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

/* 筛选条 */
.ann-filters {
  width: 100%;
  white-space: nowrap;
}

.ann-filters__track {
  display: inline-flex;
  align-items: center;
  gap: 12rpx;
  padding: 4rpx 2rpx;
}

.ann-filter {
  display: inline-flex;
  height: 58rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 500;
  line-height: 1;
}

.ann-filter--active {
  border-color: var(--border-strong);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.ann-filter--pressed {
  transform: scale(0.96);
}

/* 精选主卡 */
.ann-hero {
  position: relative;
  overflow: hidden;
  padding: 34rpx 26rpx 28rpx;
  border: 1rpx solid var(--border-strong);
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper-warm) 100%);
  box-shadow: var(--card-shadow);
  box-sizing: border-box;
}

.ann-hero.is-today {
  border-color: var(--primary);
  box-shadow: 0 12rpx 30rpx var(--brand-shadow);
}

.ann-hero__orb {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
}

.ann-hero__orb--a {
  top: -54rpx;
  right: -30rpx;
  width: 210rpx;
  height: 210rpx;
  background: radial-gradient(circle, var(--deco-petal-soft) 0%, transparent 72%);
}

.ann-hero__orb--b {
  bottom: -64rpx;
  left: -34rpx;
  width: 180rpx;
  height: 180rpx;
  background: radial-gradient(circle, var(--deco-petal) 0%, transparent 72%);
  opacity: 0.45;
}

.ann-hero__tape {
  position: absolute;
  left: 24rpx;
  top: -12rpx;
  opacity: 0.72;
  transform: rotate(-6deg);
  pointer-events: none;
}

.ann-hero__top {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.ann-hero__pills {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8rpx;
  min-width: 0;
}

.ann-hero__eyebrow {
  padding: 5rpx 14rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 20rpx;
  font-weight: 700;
  line-height: 1.2;
}

.ann-hero__pill {
  padding: 5rpx 12rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 20rpx;
  font-weight: 500;
  line-height: 1.2;
}

.ann-hero__remind {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 6rpx;
  padding: 5rpx 12rpx;
  border-radius: var(--radius-pill);
  background: var(--accent-bg);
  color: var(--accent-strong);
  font-size: 19rpx;
  font-weight: 600;
}

.ann-hero__remind--off {
  background: var(--gray-bg);
  color: var(--text-tertiary);
}

.ann-hero__body {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
  margin-top: 20rpx;
}

.ann-hero__main {
  flex: 1;
  min-width: 0;
}

.ann-hero__title {
  display: block;
  overflow: hidden;
  color: var(--text);
  font-size: 34rpx;
  font-weight: 700;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ann-hero__date {
  display: block;
  margin-top: 8rpx;
  color: var(--text-secondary);
  font-family: var(--font-num);
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.3;
}

.ann-hero__milestone {
  display: block;
  margin-top: 10rpx;
  color: var(--primary-strong);
  font-size: 23rpx;
  font-weight: 600;
  line-height: 1.4;
}

.ann-hero__desc {
  display: -webkit-box;
  margin-top: 10rpx;
  overflow: hidden;
  color: var(--text-tertiary);
  font-size: 21rpx;
  line-height: 1.45;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.ann-hero__badge {
  display: flex;
  min-width: 148rpx;
  flex-shrink: 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 18rpx 18rpx 16rpx;
  border: 1rpx solid var(--border);
  border-radius: 24rpx;
  background: var(--card);
  box-shadow: var(--card-shadow-sm);
  text-align: center;
}

.ann-hero__badge-label {
  color: var(--text-secondary);
  font-size: 20rpx;
  font-weight: 500;
  line-height: 1.2;
}

.ann-hero__badge-num-row {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 4rpx;
  margin-top: 4rpx;
}

.ann-hero__badge-num {
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 54rpx;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.ann-hero__badge-unit {
  color: var(--primary);
  font-size: 22rpx;
  font-weight: 600;
}

.ann-hero__badge-today {
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 40rpx;
  font-weight: 700;
  line-height: 1.1;
}

.ann-hero__badge-sub {
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 19rpx;
}

/* 列表区 */
.ann-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.ann-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 2rpx 6rpx;
}

.ann-section-head__title {
  color: var(--text-secondary);
  font-size: 23rpx;
  font-weight: 600;
}

.ann-section-head__count {
  color: var(--text-tertiary);
  font-family: var(--font-num);
  font-size: 21rpx;
}

.ann-ticket {
  position: relative;
  display: flex;
  width: 100%;
  align-items: center;
  gap: 18rpx;
  overflow: hidden;
  padding: 22rpx;
  border: 1rpx solid var(--border-soft);
  color: var(--text);
  box-sizing: border-box;
}

.ann-card--pressed {
  transform: scale(0.99);
  opacity: 0.94;
}

.ann-ticket.is-today {
  border-color: var(--border-strong);
  background: var(--primary-bg);
}

.ann-ticket.is-soon {
  border: 1rpx dashed var(--border-strong);
}

.ann-ticket.is-past {
  opacity: 0.76;
}

.ann-ticket__stamp {
  position: relative;
  z-index: 1;
  display: flex;
  width: 88rpx;
  height: 96rpx;
  flex-shrink: 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4rpx;
  border: 1rpx dashed var(--border-soft);
  border-radius: 18rpx;
  background: var(--paper-warm);
  box-sizing: border-box;
}

.ann-ticket.is-today .ann-ticket__stamp,
.ann-ticket.is-soon .ann-ticket__stamp {
  border-color: var(--border-strong);
  background: var(--primary-bg);
}

.ann-ticket.is-past .ann-ticket__stamp {
  background: var(--gray-bg);
}

.ann-ticket__month {
  color: var(--text-secondary);
  font-size: 19rpx;
  font-weight: 600;
  line-height: 1;
}

.ann-ticket__day {
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 34rpx;
  font-weight: 700;
  line-height: 1.1;
}

.ann-ticket.is-past .ann-ticket__day {
  color: var(--text-secondary);
}

.ann-ticket__body {
  position: relative;
  z-index: 1;
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.ann-ticket__head {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.ann-ticket__title {
  min-width: 0;
  overflow: hidden;
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ann-ticket__bell {
  flex-shrink: 0;
  opacity: 0.85;
}

.ann-ticket__meta-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8rpx;
}

.ann-ticket__tag {
  padding: 3rpx 10rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 19rpx;
  font-weight: 600;
  line-height: 1.25;
}

.ann-ticket__tag--soft {
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-weight: 500;
}

.ann-ticket__since {
  color: var(--text-tertiary);
  font-family: var(--font-num);
  font-size: 20rpx;
  line-height: 1.25;
}

.ann-ticket__desc {
  display: -webkit-box;
  overflow: hidden;
  color: var(--text-tertiary);
  font-size: 20rpx;
  line-height: 1.4;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
}

.ann-ticket__right {
  position: relative;
  z-index: 1;
  display: flex;
  min-width: 112rpx;
  flex-shrink: 0;
  flex-direction: column;
  align-items: flex-end;
  justify-content: center;
  gap: 2rpx;
  text-align: right;
}

.ann-ticket__right-label {
  color: var(--text-tertiary);
  font-size: 19rpx;
  line-height: 1.2;
}

.ann-ticket__right-num-row {
  display: flex;
  align-items: baseline;
  gap: 3rpx;
}

.ann-ticket__right-num {
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 36rpx;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}

.ann-ticket__right-num--past {
  color: var(--text-secondary);
  font-size: 30rpx;
}

.ann-ticket__right-unit {
  color: var(--text-secondary);
  font-size: 20rpx;
}

.ann-ticket__year-hint {
  margin-top: 2rpx;
  padding: 2rpx 8rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary);
  font-size: 18rpx;
  font-weight: 600;
}

.ann-ticket__today-pill {
  padding: 8rpx 16rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 21rpx;
  font-weight: 700;
}

.ann-only-tip {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  padding: 22rpx 24rpx;
  border: 1rpx dashed var(--border-soft);
}

.ann-only-tip__text {
  color: var(--text-secondary);
  font-size: 22rpx;
}

/* 统一底部弹窗表单 */
.ann-sheet {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.ann-sheet-group {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  padding: 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 22rpx;
  background: var(--paper);
}

.ann-sheet-group__title {
  color: var(--text);
  font-size: 25rpx;
  font-weight: 700;
  line-height: 1.3;
}

.ann-sheet-group__title--inline {
  display: block;
}

.ann-field {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.ann-field--half {
  flex: 1;
  min-width: 0;
}

.ann-field-row {
  display: flex;
  gap: 14rpx;
}

.ann-field__label {
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 600;
}

.ann-field__input,
.ann-field__picker,
.ann-field__textarea {
  width: 100%;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--card);
  box-sizing: border-box;
  color: var(--text);
  font-size: 25rpx;
}

.ann-field__input {
  height: 78rpx;
  padding: 0 20rpx;
}

.ann-field__input--compact {
  height: 72rpx;
  font-size: 24rpx;
}

.ann-field__picker {
  display: flex;
  height: 78rpx;
  align-items: center;
  justify-content: space-between;
  padding: 0 18rpx;
  font-family: var(--font-num);
  font-weight: 600;
}

.ann-field__picker--empty {
  color: var(--text-tertiary);
  font-family: var(--font-body);
  font-weight: 400;
}

.ann-field__textarea {
  height: 136rpx;
  min-height: 136rpx;
  padding: 18rpx 20rpx;
  line-height: 1.5;
}

.ann-segmented {
  display: grid;
  height: 78rpx;
  grid-template-columns: 1fr 1fr;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--card);
  box-sizing: border-box;
}

.ann-segmented__item {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 500;
}

.ann-segmented__item + .ann-segmented__item {
  border-left: 1rpx solid var(--border-soft);
}

.ann-segmented__item--active {
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.ann-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.ann-preset {
  display: flex;
  height: 56rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 500;
  line-height: 1;
}

.ann-preset--active {
  border-color: var(--border-strong);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.ann-preset--pressed {
  transform: scale(0.96);
}

.ann-remind-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.ann-remind-row__copy {
  flex: 1;
  min-width: 0;
}

.ann-remind-row__sub {
  display: block;
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 21rpx;
  line-height: 1.4;
}

.ann-offsets {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
  padding-top: 4rpx;
}

.ann-offset {
  display: flex;
  height: 66rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 12rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--card);
  color: var(--text-secondary);
  font-size: 23rpx;
  font-weight: 500;
  line-height: 1;
}

.ann-offset--active {
  border-color: var(--border-strong);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

/* 弹窗底部常驻操作区 */
.ann-sheet-error {
  display: block;
  margin-bottom: 12rpx;
  color: var(--danger);
  font-size: 22rpx;
  line-height: 1.4;
}

.ann-sheet-actions {
  display: flex;
  gap: 14rpx;
}

.ann-sheet-btn {
  display: flex;
  height: 82rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  border-radius: var(--radius-pill);
  font-size: 26rpx;
  font-weight: 700;
  line-height: 1;
}

.ann-sheet-btn--delete {
  flex: 1;
  border: 1rpx solid var(--border-soft);
  background: var(--danger-bg);
  color: var(--danger);
}

.ann-sheet-btn--save {
  flex: 2;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  box-shadow: var(--cta-shadow);
}

.ann-sheet-btn--pressed {
  transform: scale(0.98);
  opacity: 0.92;
}

.ann-sheet-btn[disabled] {
  opacity: 0.56;
  box-shadow: none;
}

@media (max-width: 360px) {
  .ann-page {
    padding-right: 20rpx;
    padding-left: 20rpx;
  }

  .ann-hero,
  .ann-ticket {
    padding-right: 18rpx;
    padding-left: 18rpx;
  }

  .ann-hero__badge {
    min-width: 128rpx;
    padding: 14rpx 14rpx 12rpx;
  }

  .ann-hero__badge-num {
    font-size: 46rpx;
  }
}
</style>
