<template>
  <page-shell show-back back-title="健康周期" :back-fallback-url="DISCOVER_ROUTE">
    <view class="hc-page">
      <view class="hc-hero journal-card">
        <view class="washi-strip" />
        <view class="hc-hero__body">
          <view class="hc-hero__copy">
            <view class="hc-hero__top-row">
              <text :class="['hc-hero__badge', `hc-hero__badge--${heroSummary.statusKey}`]">
                {{ heroStatusLabel }}
              </text>
              <text v-if="heroSummary.statusKey !== 'empty'" class="hc-hero__meta">
                周期 {{ heroSummary.averageCycleDays }} 天 · 经期 {{ heroSummary.averagePeriodDays }} 天
              </text>
            </view>
            <text class="hc-hero__headline">{{ heroSummary.headline }}</text>
            <text class="hc-hero__subtext">{{ heroSummary.subtext }}</text>
          </view>
          <health-cycle-icon class="hc-hero__icon" :name="heroIconName" size="64rpx" />
        </view>
      </view>

      <view class="hc-calendar journal-card">
        <view class="washi-strip" />
        <view class="hc-calendar__toolbar">
          <button class="hc-icon-btn" aria-label="上个月" @tap="stepMonth(-1)">
            <line-icon name="arrow-left" size="38rpx" />
          </button>
          <picker class="hc-calendar__picker" mode="date" fields="month" :value="displayMonth" @change="handleMonthPickerChange">
            <view class="hc-calendar__title">
              <view class="hc-calendar__month-row">
                <text class="hc-calendar__month">{{ monthTitle }}</text>
                <line-icon name="calendar-date" size="24rpx" />
              </view>
              <text class="hc-calendar__sub">{{ selectedDateContext }}</text>
            </view>
          </picker>
          <button class="hc-icon-btn" aria-label="下个月" @tap="stepMonth(1)">
            <line-icon class="hc-icon--mirror" name="arrow-left" size="38rpx" />
          </button>
        </view>

        <view class="hc-calendar__quick">
          <button :class="['hc-soft-btn', { 'hc-soft-btn--accent': !isViewingToday }]" @tap="goToday">
            <line-icon name="calendar-date" size="28rpx" />
            <text>{{ isViewingToday ? '今天' : '回到今天' }}</text>
          </button>
          <button :class="['hc-soft-btn', { 'hc-soft-btn--active': activeSheet === 'trends' }]" :disabled="isOpeningSheet" @tap="openSheet('trends')">
            <health-cycle-icon name="hc-trend-cycle" size="28rpx" />
            <text>趋势</text>
          </button>
          <button :class="['hc-soft-btn', { 'hc-soft-btn--active': activeSheet === 'settings' }]" :disabled="isOpeningSheet" @tap="openSheet('settings')">
            <health-cycle-icon name="hc-settings-smart" size="28rpx" />
            <text>设置</text>
          </button>
        </view>

        <view v-if="healthStore.lastError && !currentCalendar" class="hc-state">
          <health-cycle-icon name="hc-record-status" size="68rpx" />
          <text>{{ healthStore.lastError }}</text>
          <button class="hc-primary hc-state__action" @tap="loadCalendar">重试</button>
        </view>

        <cycle-calendar
          v-else
          ref="calendarRef"
          :month="calendarMonth"
          :selected-date="selectedDate"
          :today="businessToday"
          :get-month-days="getMonthDays"
          @select-day="handleSelectDay"
          @change-month="handleCalendarMonthChange"
          @preview-month="handleCalendarMonthPreview"
        />

        <view class="hc-legend">
          <view v-for="item in currentCalendar?.legend ?? fallbackLegend" :key="item.key" class="hc-legend__item">
            <text :class="['hc-legend__swatch', `hc-legend__swatch--${item.key}`]" />
            <text>{{ item.label }}</text>
          </view>
        </view>
      </view>

      <view :class="['hc-selected', 'journal-card', { 'hc-selected--pulse': selectionPulse }]">
        <view class="washi-strip" />
        <view class="hc-selected__head">
          <view class="hc-selected__title-wrap">
            <view class="hc-selected__date-row">
              <text class="hc-selected__date">{{ selectedDateContext }}</text>
              <text class="hc-selected__phase-pill">{{ selectedPhaseHeadline }}</text>
            </view>
            <text v-if="selectedPeriodBoundaryLabel" class="hc-selected__period-start">{{ selectedPeriodBoundaryLabel }}</text>
            <text v-if="selectedPhaseDescription" class="hc-selected__desc">{{ selectedPhaseDescription }}</text>
          </view>
          <health-cycle-icon :name="selectedDay?.hasDailyLog ? 'hc-logged' : 'hc-unlogged'" size="52rpx" />
        </view>

        <button
          :class="['hc-primary', 'hc-selected__primary', primaryActionToneClass]"
          :disabled="healthStore.isSaving || !selectedPrimaryAction"
          @tap="submitPrimaryAction"
        >
          <health-cycle-icon name="hc-record-status" size="32rpx" />
          <text>{{ primaryActionLabel }}</text>
        </button>

        <view class="hc-status">
          <view class="hc-status__row">
            <view class="hc-status__label">
              <health-cycle-icon name="hc-flow-level" size="24rpx" />
              <text>流量</text>
            </view>
            <text>{{ flowLabel(selectedDay?.dailyLog?.flowLevel) }}</text>
          </view>
          <view class="hc-status__row">
            <view class="hc-status__label">
              <health-cycle-icon name="hc-flow-color" size="24rpx" />
              <text>颜色</text>
            </view>
            <text>{{ colorLabel(selectedDay?.dailyLog?.flowColor) }}</text>
          </view>
          <view class="hc-status__row">
            <view class="hc-status__label">
              <health-cycle-icon name="hc-pain" size="24rpx" />
              <text>痛经</text>
            </view>
            <text>{{ painLabel(selectedDay?.dailyLog?.painLevel) }}</text>
          </view>
          <view class="hc-status__row hc-status__row--wide">
            <view class="hc-status__label">
              <health-cycle-icon name="hc-note" size="24rpx" />
              <text>备注</text>
            </view>
            <text>{{ selectedDay?.dailyLog?.note || '暂无' }}</text>
          </view>
        </view>

        <view v-if="selectedExtraTags.length" class="hc-extra-tags">
          <text v-for="tag in selectedExtraTags" :key="tag" class="hc-extra-tag">{{ tag }}</text>
        </view>

        <view class="hc-actions">
          <button class="hc-record-btn hc-record-btn--main" :disabled="isOpeningSheet" @tap="openSheet('record')">
            <health-cycle-icon name="hc-record-status" size="32rpx" />
            <text>记录状态</text>
          </button>
          <button class="hc-record-btn" :disabled="isOpeningSheet" @tap="openSheet('more')">
            <health-cycle-icon name="hc-more-record" size="32rpx" />
            <text>更多记录</text>
          </button>
        </view>
      </view>
    </view>

    <template #floating>
      <app-bottom-sheet
        :open="activeSheet !== 'none'"
        :title="activeSheetTitle"
        :description="activeSheetDescription"
        :busy="healthStore.isSaving"
        @close="requestCloseActiveSheet"
      >
        <template #icon>
          <health-cycle-icon
            v-if="activeSheetIcon"
            :name="activeSheetIcon"
            size="44rpx"
          />
        </template>

        <view v-if="activeSheet === 'trends'" class="hc-sheet-content">
          <view class="hc-grid">
            <view class="hc-metric">
              <health-cycle-icon class="hc-metric__icon" name="hc-trend-cycle" size="30rpx" />
              <text class="hc-metric__label">平均周期</text>
              <text class="hc-metric__value">{{ trend?.cycleTrend.averageCycleDays ? `${trend.cycleTrend.averageCycleDays} 天` : '暂无' }}</text>
            </view>
            <view class="hc-metric">
              <health-cycle-icon class="hc-metric__icon" name="hc-trend-period" size="30rpx" />
              <text class="hc-metric__label">平均经期</text>
              <text class="hc-metric__value">{{ trend?.cycleTrend.averagePeriodDays ? `${trend.cycleTrend.averagePeriodDays} 天` : '暂无' }}</text>
            </view>
            <view class="hc-metric">
              <health-cycle-icon class="hc-metric__icon" name="hc-trend-recent" size="30rpx" />
              <text class="hc-metric__label">近 30 天记录</text>
              <text class="hc-metric__value">{{ trend?.loggingSummary.last30Days ?? 0 }} 天</text>
            </view>
            <view class="hc-metric">
              <health-cycle-icon class="hc-metric__icon" name="hc-trend-pain" size="30rpx" />
              <text class="hc-metric__label">痛经记录</text>
              <text class="hc-metric__value">{{ trend?.painTrend.loggedDays ?? 0 }} 次</text>
            </view>
          </view>

          <view class="hc-symptom-summary">
            <view class="hc-field__label-row">
              <health-cycle-icon name="hc-symptom" size="26rpx" />
              <text class="hc-field__label">症状频次</text>
            </view>
            <view class="hc-tags">
              <text v-for="item in trend?.symptomFrequency ?? []" :key="item.symptom" class="hc-tag">{{ symptomLabel(item.symptom) }} {{ item.count }}</text>
              <text v-if="!(trend?.symptomFrequency?.length)" class="hc-sheet-empty">暂无症状记录</text>
            </view>
          </view>

          <view class="hc-history">
            <view class="hc-field__label-row">
              <health-cycle-icon name="hc-cycle-complete" size="26rpx" />
              <text class="hc-field__label">历史经期记录</text>
            </view>
            <view v-if="recentPeriods.length" class="hc-history__list">
              <view v-for="(item, index) in recentPeriods" :key="item.id" class="hc-history__item">
                <view class="hc-history__info" @tap="jumpToHistoryPeriod(item)">
                  <text class="hc-history__range">{{ formatPeriodRange(item) }}</text>
                  <text class="hc-history__meta">
                    经期 {{ item.periodDays }} 天{{ index > 0 ? ` · 周期 ${item.cycleDays} 天` : ' · 最近一次' }}
                  </text>
                </view>
                <button
                  class="hc-history__delete"
                  :disabled="healthStore.isSaving"
                  @tap="confirmDeleteHistoryPeriod(item)"
                >
                  删除
                </button>
              </view>
            </view>
            <text v-else class="hc-sheet-empty">还没有经期记录，点日历上某天即可开始记录</text>
          </view>
        </view>

        <view v-else-if="activeSheet === 'settings'" class="hc-sheet-content">
          <view class="hc-field hc-field--first">
            <view class="hc-field__label-row">
              <health-cycle-icon name="hc-settings-timezone" size="28rpx" />
              <text class="hc-field__label">业务时区</text>
            </view>
            <input v-model="settingsForm.timezone" class="hc-input" placeholder="Asia/Shanghai" />
          </view>
          <view class="hc-field hc-field--split">
            <view>
              <view class="hc-field__label-row">
                <health-cycle-icon name="hc-trend-cycle" size="28rpx" />
                <text class="hc-field__label">平均周期（天）</text>
              </view>
              <input v-model="settingsForm.averageCycleDays" class="hc-input" type="number" placeholder="28" />
            </view>
            <view>
              <view class="hc-field__label-row">
                <health-cycle-icon name="hc-trend-period" size="28rpx" />
                <text class="hc-field__label">平均经期（天）</text>
              </view>
              <input v-model="settingsForm.averagePeriodDays" class="hc-input" type="number" placeholder="5" />
            </view>
          </view>
          <button :class="['hc-toggle', { 'hc-toggle--on': settingsForm.smartPredictionEnabled }]" @tap="settingsForm.smartPredictionEnabled = !settingsForm.smartPredictionEnabled">
            <health-cycle-icon name="hc-settings-smart" size="28rpx" />
            <text>智能预测</text>
            <text class="hc-toggle__status">{{ settingsForm.smartPredictionEnabled ? '开' : '关' }}</text>
          </button>
          <text class="hc-field__hint">根据历史真实记录自动加权推算未来多轮经期与排卵日；预测日始终保持参考态，不会自动写入真实记录。</text>
          <button :class="['hc-toggle', { 'hc-toggle--on': settingsForm.periodStartEnabled }]" @tap="settingsForm.periodStartEnabled = !settingsForm.periodStartEnabled">
            <health-cycle-icon name="hc-settings-period-bell" size="28rpx" />
            <text>经期提醒</text>
            <text class="hc-toggle__status">{{ settingsForm.periodStartEnabled ? '开' : '关' }}</text>
          </button>
          <button :class="['hc-toggle', { 'hc-toggle--on': settingsForm.dailySummaryEnabled }]" @tap="settingsForm.dailySummaryEnabled = !settingsForm.dailySummaryEnabled">
            <health-cycle-icon name="hc-settings-daily-bell" size="28rpx" />
            <text>每日记录提醒</text>
            <text class="hc-toggle__status">{{ settingsForm.dailySummaryEnabled ? '开' : '关' }}</text>
          </button>
          <view class="hc-sheet-actions">
            <text v-if="formError" class="hc-error">{{ formError }}</text>
            <button class="hc-primary" :disabled="healthStore.isSaving" @tap="submitSettings">
              <line-icon name="check" size="32rpx" />
              <text>{{ healthStore.isSaving ? '保存中…' : '保存设置' }}</text>
            </button>
          </view>
        </view>

        <view v-else-if="activeSheet === 'record'" class="hc-sheet-content">
          <view class="hc-field hc-field--first">
            <view class="hc-field__label-row">
              <health-cycle-icon name="hc-flow-level" size="26rpx" />
              <text class="hc-field__label">流量</text>
            </view>
            <view class="hc-chips hc-chips--five">
              <button v-for="flow in flowOptions" :key="flow" :class="['hc-chip', { 'hc-chip--active': mainForm.flowLevel === flow }]" @tap="mainForm.flowLevel = mainForm.flowLevel === flow ? '' : flow">
                {{ flowLabel(flow) }}
              </button>
            </view>
          </view>
          <view class="hc-field">
            <view class="hc-field__label-row">
              <health-cycle-icon name="hc-flow-color" size="26rpx" />
              <text class="hc-field__label">经血颜色</text>
            </view>
            <view class="hc-chips hc-chips--five">
              <button v-for="color in colorOptions" :key="color" :class="['hc-chip', 'hc-chip--color', { 'hc-chip--active': mainForm.flowColor === color }]" @tap="mainForm.flowColor = mainForm.flowColor === color ? '' : color">
                <text :class="['hc-color-swatch', `hc-color-swatch--${color}`]" />
                {{ colorLabel(color) }}
              </button>
            </view>
          </view>
          <view class="hc-field">
            <view class="hc-field__label-row">
              <health-cycle-icon name="hc-pain" size="26rpx" />
              <text class="hc-field__label">痛经</text>
            </view>
            <view class="hc-chips hc-chips--five">
              <button v-for="pain in painOptions" :key="pain" :class="['hc-chip', { 'hc-chip--active': mainForm.painLevel === pain }]" @tap="mainForm.painLevel = mainForm.painLevel === pain ? '' : pain">
                {{ painLabel(pain) }}
              </button>
            </view>
          </view>
          <view class="hc-field">
            <view class="hc-field__label-row">
              <health-cycle-icon name="hc-note" size="26rpx" />
              <text class="hc-field__label">备注</text>
            </view>
            <input v-model="mainForm.note" class="hc-input" placeholder="今天的状态" />
          </view>
          <view class="hc-sheet-actions">
            <text v-if="formError" class="hc-error">{{ formError }}</text>
            <button class="hc-primary" :disabled="healthStore.isSaving" @tap="saveMainRecord">
              <line-icon name="check" size="32rpx" />
              <text>{{ healthStore.isSaving ? '保存中…' : '保存记录' }}</text>
            </button>
          </view>
        </view>

        <view v-else-if="activeSheet === 'more'" class="hc-sheet-content">
          <view class="hc-field hc-field--first">
            <view class="hc-field__label-row">
              <health-cycle-icon name="hc-mood" size="26rpx" />
              <text class="hc-field__label">心情</text>
            </view>
            <view class="hc-chips hc-chips--four">
              <button v-for="mood in moodOptions" :key="mood" :class="['hc-chip', { 'hc-chip--active': moreForm.mood === mood }]" @tap="moreForm.mood = moreForm.mood === mood ? '' : mood">
                {{ moodLabel(mood) }}
              </button>
            </view>
          </view>
          <view class="hc-field">
            <view class="hc-field__label-row">
              <health-cycle-icon name="hc-symptom" size="26rpx" />
              <text class="hc-field__label">症状</text>
            </view>
            <view class="hc-chips hc-chips--three">
              <button v-for="symptom in symptomOptions" :key="symptom" :class="['hc-chip', { 'hc-chip--active': moreForm.symptoms.includes(symptom) }]" @tap="toggleSymptom(symptom)">
                {{ symptomLabel(symptom) }}
              </button>
            </view>
          </view>
          <view class="hc-field hc-field--split">
            <view>
              <view class="hc-field__label-row">
                <health-cycle-icon name="hc-weight" size="26rpx" />
                <text class="hc-field__label">体重 kg</text>
              </view>
              <input v-model="moreForm.weight" class="hc-input" type="digit" placeholder="52.3" />
            </view>
            <view>
              <view class="hc-field__label-row">
                <health-cycle-icon name="hc-bbt" size="26rpx" />
                <text class="hc-field__label">基础体温 ℃</text>
              </view>
              <input v-model="moreForm.bbt" class="hc-input" type="digit" placeholder="36.6" />
            </view>
          </view>
          <view class="hc-field">
            <view class="hc-field__label-row">
              <health-cycle-icon name="hc-discharge" size="26rpx" />
              <text class="hc-field__label">分泌物</text>
            </view>
            <view class="hc-chips hc-chips--three">
              <button v-for="discharge in dischargeOptions" :key="discharge" :class="['hc-chip', { 'hc-chip--active': moreForm.dischargeType === discharge }]" @tap="moreForm.dischargeType = moreForm.dischargeType === discharge ? '' : discharge">
                {{ dischargeLabel(discharge) }}
              </button>
            </view>
          </view>
          <view class="hc-inline-switch">
            <view class="hc-field__label-row">
              <health-cycle-icon name="hc-sexual-activity" size="26rpx" />
              <text class="hc-field__label">同房</text>
            </view>
            <view class="hc-inline-switch__row">
              <text class="hc-inline-switch__value">{{ moreForm.sexualActivity === 'true' ? '已记录' : '未记录' }}</text>
              <switch :color="themeStore.chrome.switchOn" :checked="moreForm.sexualActivity === 'true'" @change="handleSexualActivityChange" />
            </view>
          </view>
          <view class="hc-sheet-actions">
            <text v-if="formError" class="hc-error">{{ formError }}</text>
            <button class="hc-primary" :disabled="healthStore.isSaving" @tap="saveMoreRecord">
              <line-icon name="check" size="32rpx" />
              <text>{{ healthStore.isSaving ? '保存中…' : '保存更多' }}</text>
            </button>
          </view>
        </view>
      </app-bottom-sheet>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, reactive, ref, watch } from 'vue'
import AppBottomSheet from '../../components/app-bottom-sheet/index.vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import CycleCalendar from './components/cycle-calendar.vue'
import HealthCycleIcon from './components/health-cycle-icon.vue'
import type { HealthCycleIconName } from './health-cycle-icons'
import { DISCOVER_ROUTE } from '../../constants/navigation'
import { formatHealthDate, useHealthCycleStore } from '../../stores/health-cycle'
import { useThemeStore } from '../../stores/theme'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'
import { topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'
import { PERIOD_END_ACTION_TYPES, PERIOD_START_ACTION_TYPES } from '../../services/health-cycle'
import type {
  HealthCycleCalendarDay,
  HealthCycleCalendarPhase,
  HealthCycleCalendarQuery,
  HealthCycleCalendarSummary,
  HealthCycleFlowColor,
  HealthCycleFlowLevel,
  HealthCyclePainLevel,
  HealthCyclePeriodResponse,
  UpsertHealthCycleDailyLogRequest
} from '../../services/health-cycle'

type HealthCycleSheet = 'none' | 'trends' | 'settings' | 'record' | 'more'
type MonthPickerChangeEvent = { detail: { value: string } }
type SwitchChangeEvent = { detail: { value: boolean } }

const fallbackLegend: Array<{ key: HealthCycleCalendarPhase; label: string; colorToken: string }> = [
  { key: 'period', label: '月经期', colorToken: 'period' },
  { key: 'predicted_period', label: '预测经期', colorToken: 'predictedPeriod' },
  { key: 'fertile_window', label: '排卵期', colorToken: 'fertileWindow' },
  { key: 'ovulation', label: '排卵日', colorToken: 'ovulation' },
  { key: 'ordinary_reference', label: '普通日', colorToken: 'ordinaryReference' }
]

const healthStore = useHealthCycleStore()
const themeStore = useThemeStore()
const calendarRef = ref<InstanceType<typeof CycleCalendar> | null>(null)
const todayValue = toDateOnly(new Date())
const selectedDate = ref(todayValue)
const calendarMonth = ref(toMonthStart(todayValue))
const displayMonth = ref(calendarMonth.value)
const selectionPulse = ref(false)
let selectionPulseTimer: ReturnType<typeof setTimeout> | null = null
let hasBootstrapped = false
const activeSheet = ref<HealthCycleSheet>('none')
const isOpeningSheet = ref(false)
const formError = ref('')
const settingsSnapshot = ref('')
const mainFormSnapshot = ref('')
const moreFormSnapshot = ref('')

const mainForm = reactive({
  flowLevel: '' as HealthCycleFlowLevel | '',
  flowColor: '' as HealthCycleFlowColor | '',
  painLevel: '' as HealthCyclePainLevel | '',
  note: ''
})
const moreForm = reactive({
  mood: '',
  symptoms: [] as string[],
  weight: '',
  dischargeType: '',
  sexualActivity: '' as '' | 'true' | 'false',
  bbt: ''
})
const settingsForm = reactive({
  timezone: 'Asia/Shanghai',
  averageCycleDays: '28',
  averagePeriodDays: '5',
  smartPredictionEnabled: true,
  periodStartEnabled: true,
  dailySummaryEnabled: true
})

const trend = computed(() => healthStore.trendSummary)
const recentPeriods = computed(() => trend.value?.recentPeriods ?? [])
const currentCalendar = computed(() => healthStore.getCachedCalendar(getCalendarQueryForMonth(calendarMonth.value)))
const businessToday = computed(() => currentCalendar.value?.today || healthStore.today || todayValue)
const isViewingToday = computed(() => selectedDate.value === businessToday.value && calendarMonth.value === toMonthStart(businessToday.value))

const heroSummary = computed<HealthCycleCalendarSummary>(() => {
  const fromCalendar = currentCalendar.value?.summary ?? healthStore.calendar?.summary
  if (fromCalendar) return fromCalendar
  return {
    statusKey: 'empty',
    headline: '正在同步周期概览',
    subtext: '点击日历上的日期即可记录经期与当日状态',
    nextPeriodStart: null,
    daysUntilNextPeriod: null,
    delayedDays: null,
    currentPeriodDay: null,
    averageCycleDays: healthStore.settings?.averageCycleDays ?? 28,
    averagePeriodDays: healthStore.settings?.averagePeriodDays ?? 5
  }
})

const heroStatusLabel = computed(() => {
  const map: Record<HealthCycleCalendarSummary['statusKey'], string> = {
    menstrual: '月经期',
    predicted_period: '预计经期',
    delayed: '推迟观察',
    ovulation: '排卵日',
    fertile_window: '易孕期',
    follicular: '卵泡期',
    luteal: '黄体期',
    premenstrual: '经前期',
    empty: '周期概览'
  }
  return map[heroSummary.value.statusKey]
})

const heroIconName = computed<HealthCycleIconName>(() => {
  const key = heroSummary.value.statusKey
  if (key === 'menstrual' || key === 'predicted_period' || key === 'delayed') return 'hc-record-status'
  if (key === 'ovulation' || key === 'fertile_window') return 'hc-trend-period'
  return 'hc-trend-cycle'
})

const activeSheetTitle = computed(() => ({
  none: '',
  trends: '趋势与历史',
  settings: '周期设置',
  record: '记录状态',
  more: '更多记录'
})[activeSheet.value])

const activeSheetDescription = computed(() => {
  if (activeSheet.value === 'record' || activeSheet.value === 'more') return selectedDateContext.value
  if (activeSheet.value === 'settings') return '调整周期参数和提醒偏好'
  if (activeSheet.value === 'trends') return '查看周期统计与历史经期记录'
  return ''
})

const activeSheetIcon = computed<HealthCycleIconName | undefined>(() => ({
  none: undefined,
  trends: 'hc-trend-cycle',
  settings: 'hc-settings-smart',
  record: 'hc-record-status',
  more: 'hc-more-record'
})[activeSheet.value] as HealthCycleIconName | undefined)

const monthTitle = computed(() => {
  const date = parseDateOnly(displayMonth.value)
  return `${date.getFullYear()}年${date.getMonth() + 1}月`
})

const selectedDay = computed(() => currentCalendar.value?.days.find(day => day.date === selectedDate.value) ?? null)
const selectedPrimaryAction = computed(() => selectedDay.value?.primaryAction ?? null)
const selectedDateContext = computed(() => formatHealthDateContext(selectedDate.value, businessToday.value))

const selectedPeriodBoundaryLabel = computed(() => {
  if (!selectedDay.value) return ''
  const labels: string[] = []
  if (isPeriodStart(selectedDay.value)) labels.push('经期第一天')
  if (isPeriodEnd(selectedDay.value)) labels.push('经期最后一天')
  return labels.join(' · ')
})

const selectedPhaseHeadline = computed(() => {
  const cyclePhase = selectedDay.value?.cyclePhase
  if (cyclePhase) {
    if (cyclePhase.key === 'menstrual' && cyclePhase.cycleDay) {
      return `月经期 · 第 ${cyclePhase.cycleDay} 天`
    }
    if (cyclePhase.key === 'predicted_period' && cyclePhase.cycleDay) {
      return `预计经期 · 第 ${cyclePhase.cycleDay} 天`
    }
    if (cyclePhase.cycleDay) {
      return `${cyclePhase.label} · 周期第 ${cyclePhase.cycleDay} 天`
    }
    return cyclePhase.label
  }
  return phaseLabel(selectedDay.value?.phase)
})

const selectedPhaseDescription = computed(() => selectedDay.value?.cyclePhase?.description ?? '')

const primaryActionLabel = computed(() => {
  if (!selectedPrimaryAction.value) return '加载中…'
  if (healthStore.isSaving) return '保存中…'
  return selectedPrimaryAction.value.label
})

const primaryActionToneClass = computed(() => {
  const type = selectedPrimaryAction.value?.type
  if (!type || type === 'none') return 'hc-primary--muted'
  if (type === 'delete_period') return 'hc-primary--danger'
  if (PERIOD_END_ACTION_TYPES.includes(type)) return 'hc-primary--end'
  return ''
})

const selectedExtraTags = computed(() => {
  const log = selectedDay.value?.dailyLog
  if (!log) return []
  const tags: string[] = []
  if (log.mood) tags.push(`心情 · ${moodLabel(log.mood)}`)
  if (log.symptoms.length) tags.push(`症状 · ${log.symptoms.map(symptomLabel).join('、')}`)
  if (log.weight !== null && log.weight !== undefined) tags.push(`体重 ${log.weight}kg`)
  if (log.bbt !== null && log.bbt !== undefined) tags.push(`体温 ${log.bbt}℃`)
  if (log.dischargeType) tags.push(`分泌物 · ${dischargeLabel(log.dischargeType)}`)
  if (log.sexualActivity) tags.push('已记同房')
  return tags
})

const flowOptions = computed(() => healthStore.options?.flowLevels ?? ['very_light', 'light', 'medium', 'heavy', 'very_heavy'])
const colorOptions = computed(() => healthStore.options?.flowColors ?? ['light_red', 'bright_red', 'dark_red', 'brown', 'black'])
const painOptions = computed(() => healthStore.options?.painLevels ?? ['none', 'mild', 'moderate', 'severe', 'extreme'])
const moodOptions = computed(() => healthStore.options?.moods ?? ['calm', 'good', 'tired', 'irritable', 'anxious', 'sad', 'energetic'])
const symptomOptions = computed(() => healthStore.options?.symptoms ?? [
  'cramps',
  'bloating',
  'fatigue',
  'breast_tenderness',
  'headache',
  'back_pain',
  'acne',
  'insomnia',
  'nausea',
  'appetite_change'
])
const dischargeOptions = computed(() => healthStore.options?.dischargeTypes ?? ['none', 'dry', 'sticky', 'creamy', 'watery', 'egg_white'])

const isActiveSheetDirty = computed(() => {
  if (activeSheet.value === 'settings') return settingsSnapshot.value !== serializeSettingsForm()
  if (activeSheet.value === 'record') return mainFormSnapshot.value !== serializeMainForm()
  if (activeSheet.value === 'more') return moreFormSnapshot.value !== serializeMoreForm()
  return false
})

watch(() => healthStore.settings, settings => {
  if (!settings) return
  populateSettingsForm()
})

useDidShow(() => {
  void loadCalendar()
})

function getMonthDays (month: string) {
  return healthStore.getCachedCalendar(getCalendarQueryForMonth(month))?.days ?? null
}

async function loadCalendar () {
  const allowed = await ensureMainPageAccess()
  if (!allowed) return
  const query = getCalendarQuery(calendarMonth.value)
  try {
    if (hasBootstrapped) {
      await healthStore.loadCalendar(query, { force: true })
    } else {
      const calendarRequest = healthStore.loadCalendar(query)
      const metadataRequests = [
        healthStore.loadOptions(),
        healthStore.loadTrends(),
        healthStore.loadSettings()
      ]
      void Promise.all(metadataRequests).catch(() => null)
      await calendarRequest
      hasBootstrapped = true
    }
    void prefetchAdjacentMonths(calendarMonth.value)
  } catch {
    return
  }
}

function stepMonth (delta: -1 | 1) {
  calendarRef.value?.stepMonth(delta)
}

function handleCalendarMonthPreview (month: string) {
  displayMonth.value = month
}

function handleCalendarMonthChange (month: string) {
  calendarMonth.value = month
  displayMonth.value = month
  selectedDate.value = clampSelectedDateToMonth(selectedDate.value, month)
  triggerSelectionPulse()
  void activateCalendarMonth(month)
  void prefetchAdjacentMonths(month)
}

function handleSelectDay (payload: { date: string; inCurrentMonth: boolean }) {
  selectedDate.value = payload.date
  triggerSelectionPulse()
  if (!payload.inCurrentMonth) {
    const targetMonth = toMonthStart(payload.date)
    calendarMonth.value = targetMonth
    displayMonth.value = targetMonth
    void activateCalendarMonth(targetMonth)
    void prefetchAdjacentMonths(targetMonth)
  }
}

function triggerSelectionPulse () {
  selectionPulse.value = false
  if (selectionPulseTimer) clearTimeout(selectionPulseTimer)
  selectionPulseTimer = setTimeout(() => {
    selectionPulse.value = true
    selectionPulseTimer = setTimeout(() => {
      selectionPulse.value = false
    }, 220)
  }, 16)
}

function goToday () {
  triggerLightHaptic()
  const target = businessToday.value
  jumpToMonth(toMonthStart(target), target)
}

function handleMonthPickerChange (event: MonthPickerChangeEvent) {
  const pickerValue = event.detail.value.length === 7 ? `${event.detail.value}-01` : event.detail.value
  jumpToMonth(toMonthStart(pickerValue))
}

function jumpToMonth (month: string, selectedValue = clampSelectedDateToMonth(selectedDate.value, month)) {
  calendarMonth.value = month
  displayMonth.value = month
  selectedDate.value = selectedValue
  triggerSelectionPulse()
  void activateCalendarMonth(month)
  void prefetchAdjacentMonths(month)
}

function jumpToHistoryPeriod (period: HealthCyclePeriodResponse) {
  triggerLightHaptic()
  closeActiveSheet()
  jumpToMonth(toMonthStart(period.startDate), period.startDate)
}

async function confirmDeleteHistoryPeriod (period: HealthCyclePeriodResponse) {
  if (healthStore.isSaving) return
  const { confirm } = await Taro.showModal({
    title: '删除经期记录',
    content: `确定删除 ${formatPeriodRange(period)} 这段经期记录吗？删除后会重新计算周期预测。`,
    confirmText: '确认删除',
    confirmColor: themeStore.chrome.confirm,
    cancelText: '再想想'
  })
  if (!confirm) return

  try {
    await healthStore.deletePeriod(period.id)
    await healthStore.loadTrends(true)
    void prefetchAdjacentMonths(calendarMonth.value)
    triggerMediumHaptic()
    Taro.showToast({ title: '已删除记录', icon: 'success' })
  } catch (error) {
    Taro.showToast({ title: getErrorMessage(error), icon: 'none' })
  }
}

async function activateCalendarMonth (month: string) {
  try {
    await healthStore.loadCalendar(getCalendarQuery(month))
  } catch {
    return
  }
}

async function prefetchAdjacentMonths (month: string) {
  const previous = healthStore.prefetchCalendar(getCalendarQuery(addMonths(month, -1))).catch(() => null)
  const next = healthStore.prefetchCalendar(getCalendarQuery(addMonths(month, 1))).catch(() => null)
  await Promise.all([previous, next])
}

function getCalendarQueryForMonth (month: string): HealthCycleCalendarQuery {
  const range = getVisibleCalendarRange(month)
  return {
    startDate: range.startDate,
    endDate: range.endDate,
    selectedDate: month
  }
}

function getCalendarQuery (month: string): HealthCycleCalendarQuery {
  const range = getVisibleCalendarRange(month)
  return {
    startDate: range.startDate,
    endDate: range.endDate,
    selectedDate: clampSelectedDateToMonth(selectedDate.value, month)
  }
}

async function openSheet (sheet: Exclude<HealthCycleSheet, 'none'>) {
  if (isOpeningSheet.value || healthStore.isSaving) return
  triggerLightHaptic()
  isOpeningSheet.value = true
  formError.value = ''

  try {
    if (sheet === 'trends') {
      await healthStore.loadTrends(!healthStore.trendSummary)
    } else if (sheet === 'settings') {
      if (!healthStore.settings) await healthStore.loadSettings()
      populateSettingsForm()
      settingsSnapshot.value = serializeSettingsForm()
    } else if (sheet === 'record') {
      populateMainForm()
      mainFormSnapshot.value = serializeMainForm()
    } else if (sheet === 'more') {
      populateMoreForm()
      moreFormSnapshot.value = serializeMoreForm()
    }

    activeSheet.value = sheet
  } catch (error) {
    Taro.showToast({ title: getErrorMessage(error), icon: 'none' })
  } finally {
    isOpeningSheet.value = false
  }
}

async function requestCloseActiveSheet () {
  if (healthStore.isSaving || activeSheet.value === 'none') return

  if (isActiveSheetDirty.value) {
    const { confirm } = await Taro.showModal({
      title: '放弃未保存修改？',
      content: '当前填写的内容尚未保存，关闭后将丢失。',
      confirmText: '放弃修改',
      confirmColor: themeStore.chrome.confirm,
      cancelText: '继续编辑'
    })
    if (!confirm) return
  }

  closeActiveSheet()
}

function closeActiveSheet () {
  activeSheet.value = 'none'
  formError.value = ''
  settingsSnapshot.value = ''
  mainFormSnapshot.value = ''
  moreFormSnapshot.value = ''
}

function populateSettingsForm () {
  const settings = healthStore.settings
  if (!settings) return
  Object.assign(settingsForm, {
    timezone: settings.timezone,
    averageCycleDays: String(settings.averageCycleDays),
    averagePeriodDays: String(settings.averagePeriodDays),
    smartPredictionEnabled: settings.smartPredictionEnabled,
    periodStartEnabled: settings.reminders.periodStartEnabled,
    dailySummaryEnabled: settings.reminders.dailySummaryEnabled
  })
}

function populateMainForm () {
  const log = selectedDay.value?.dailyLog
  Object.assign(mainForm, {
    flowLevel: log?.flowLevel ?? '',
    flowColor: log?.flowColor ?? '',
    painLevel: log?.painLevel ?? '',
    note: log?.note ?? ''
  })
}

function populateMoreForm () {
  const log = selectedDay.value?.dailyLog
  Object.assign(moreForm, {
    mood: log?.mood ?? '',
    symptoms: [...(log?.symptoms ?? [])],
    weight: log?.weight === null || log?.weight === undefined ? '' : String(log.weight),
    dischargeType: log?.dischargeType ?? '',
    sexualActivity: log?.sexualActivity === null || log?.sexualActivity === undefined ? '' : String(log.sexualActivity) as 'true' | 'false',
    bbt: log?.bbt === null || log?.bbt === undefined ? '' : String(log.bbt)
  })
}

function serializeSettingsForm () {
  return JSON.stringify({
    timezone: settingsForm.timezone,
    averageCycleDays: settingsForm.averageCycleDays,
    averagePeriodDays: settingsForm.averagePeriodDays,
    smartPredictionEnabled: settingsForm.smartPredictionEnabled,
    periodStartEnabled: settingsForm.periodStartEnabled,
    dailySummaryEnabled: settingsForm.dailySummaryEnabled
  })
}

function serializeMainForm () {
  return JSON.stringify({
    flowLevel: mainForm.flowLevel,
    flowColor: mainForm.flowColor,
    painLevel: mainForm.painLevel,
    note: mainForm.note
  })
}

function serializeMoreForm () {
  return JSON.stringify({
    mood: moreForm.mood,
    symptoms: [...moreForm.symptoms].sort(),
    weight: moreForm.weight,
    dischargeType: moreForm.dischargeType,
    sexualActivity: moreForm.sexualActivity,
    bbt: moreForm.bbt
  })
}

async function submitPrimaryAction () {
  const action = selectedPrimaryAction.value
  if (!action) return
  if (action.type === 'none') {
    triggerLightHaptic()
    Taro.showToast({ title: action.disabledReason || action.label, icon: 'none' })
    return
  }

  if (action.confirmMessage) {
    const { confirm } = await Taro.showModal({
      title: action.label,
      content: action.confirmMessage,
      confirmText: action.type === 'delete_period' ? '确认取消' : '确认修改',
      confirmColor: themeStore.chrome.confirm,
      cancelText: '再想想'
    })
    if (!confirm) return
  }

  topUpSubscriptionsOnUserGesture()
  try {
    if (action.type === 'delete_period') {
      if (!action.targetPeriodId) {
        Taro.showToast({ title: '未找到要取消的经期记录', icon: 'none' })
        return
      }
      await healthStore.deletePeriod(action.targetPeriodId)
      triggerMediumHaptic()
      void prefetchAdjacentMonths(calendarMonth.value)
      Taro.showToast({ title: '已取消本次经期', icon: 'success' })
      return
    }

    if (PERIOD_START_ACTION_TYPES.includes(action.type)) {
      await healthStore.startPeriod({
        date: selectedDate.value,
        targetPeriodId: action.targetPeriodId ?? undefined
      })
      triggerMediumHaptic()
      void prefetchAdjacentMonths(calendarMonth.value)
      Taro.showToast({ title: '已记录经期', icon: 'success' })
      return
    }

    if (PERIOD_END_ACTION_TYPES.includes(action.type)) {
      await healthStore.endPeriod({
        date: selectedDate.value,
        targetPeriodId: action.targetPeriodId ?? undefined
      })
      triggerMediumHaptic()
      void prefetchAdjacentMonths(calendarMonth.value)
      Taro.showToast({ title: '已更新结束日', icon: 'success' })
    }
  } catch (error) {
    Taro.showToast({ title: getErrorMessage(error), icon: 'none' })
  }
}

async function saveMainRecord () {
  topUpSubscriptionsOnUserGesture()
  formError.value = ''
  try {
    await healthStore.saveDailyState(selectedDate.value, {
      ...preservedMorePayload(),
      flowLevel: mainForm.flowLevel || undefined,
      flowColor: mainForm.flowColor || undefined,
      painLevel: mainForm.painLevel || undefined,
      note: mainForm.note.trim() || undefined
    })
    void prefetchAdjacentMonths(calendarMonth.value)
    closeActiveSheet()
    triggerMediumHaptic()
    Taro.showToast({ title: '已记录', icon: 'success' })
  } catch (error) {
    formError.value = getErrorMessage(error)
  }
}

async function saveMoreRecord () {
  topUpSubscriptionsOnUserGesture()
  formError.value = ''
  try {
    await healthStore.saveDailyState(selectedDate.value, {
      ...preservedMainPayload(),
      mood: moreForm.mood || undefined,
      symptoms: moreForm.symptoms,
      weight: moreForm.weight ? parseRequiredNumber(moreForm.weight, '体重') : undefined,
      dischargeType: moreForm.dischargeType.trim() || undefined,
      sexualActivity: moreForm.sexualActivity ? moreForm.sexualActivity === 'true' : undefined,
      bbt: moreForm.bbt ? parseRequiredNumber(moreForm.bbt, '基础体温') : undefined
    })
    void prefetchAdjacentMonths(calendarMonth.value)
    closeActiveSheet()
    triggerMediumHaptic()
    Taro.showToast({ title: '已保存', icon: 'success' })
  } catch (error) {
    formError.value = getErrorMessage(error)
  }
}

function preservedMainPayload (): UpsertHealthCycleDailyLogRequest {
  const log = selectedDay.value?.dailyLog
  return {
    flowLevel: log?.flowLevel ?? undefined,
    flowColor: log?.flowColor ?? undefined,
    painLevel: log?.painLevel ?? undefined,
    note: log?.note ?? undefined
  }
}

function preservedMorePayload (): UpsertHealthCycleDailyLogRequest {
  const log = selectedDay.value?.dailyLog
  return {
    mood: log?.mood ?? undefined,
    symptoms: log?.symptoms ?? [],
    weight: log?.weight ?? undefined,
    dischargeType: log?.dischargeType ?? undefined,
    sexualActivity: log?.sexualActivity ?? undefined,
    bbt: log?.bbt ?? undefined
  }
}

function toggleSymptom (symptom: string) {
  if (moreForm.symptoms.includes(symptom)) {
    moreForm.symptoms = moreForm.symptoms.filter(item => item !== symptom)
    return
  }
  moreForm.symptoms = [...moreForm.symptoms, symptom]
}

function handleSexualActivityChange (event: SwitchChangeEvent) {
  moreForm.sexualActivity = event.detail.value ? 'true' : ''
}

async function submitSettings () {
  topUpSubscriptionsOnUserGesture()
  formError.value = ''
  try {
    await healthStore.updateSettings({
      timezone: settingsForm.timezone.trim() || 'Asia/Shanghai',
      averageCycleDays: parseRequiredNumber(settingsForm.averageCycleDays, '平均周期'),
      averagePeriodDays: parseRequiredNumber(settingsForm.averagePeriodDays, '平均经期'),
      smartPredictionEnabled: settingsForm.smartPredictionEnabled,
      autoFillEnabled: false,
      reminders: {
        periodStartEnabled: settingsForm.periodStartEnabled,
        dailySummaryEnabled: settingsForm.dailySummaryEnabled
      }
    })
    void prefetchAdjacentMonths(calendarMonth.value)
    closeActiveSheet()
    triggerMediumHaptic()
    Taro.showToast({ title: '已保存', icon: 'success' })
  } catch (error) {
    formError.value = getErrorMessage(error)
  }
}

function isActualPeriodDay (day: HealthCycleCalendarDay) {
  return day.phase === 'period' &&
    Boolean(day.periodId) &&
    day.cyclePhase?.key === 'menstrual'
}

function isPeriodStart (day: HealthCycleCalendarDay) {
  return isActualPeriodDay(day) && day.cyclePhase?.startDate === day.date
}

function isPeriodEnd (day: HealthCycleCalendarDay) {
  return isActualPeriodDay(day) &&
    day.cyclePhase?.endDate !== null &&
    day.cyclePhase?.endDate === day.date
}

function formatPeriodRange (period: HealthCyclePeriodResponse) {
  const start = parseDateOnly(period.startDate)
  const startText = `${start.getFullYear()}年${start.getMonth() + 1}月${start.getDate()}日`
  if (!period.endDate) return `${startText}起`
  const end = parseDateOnly(period.endDate)
  const sameYear = end.getFullYear() === start.getFullYear()
  const endText = sameYear
    ? `${end.getMonth() + 1}月${end.getDate()}日`
    : `${end.getFullYear()}年${end.getMonth() + 1}月${end.getDate()}日`
  return `${startText} ~ ${endText}`
}

function phaseLabel (value: HealthCycleCalendarPhase | undefined) {
  const labels: Record<HealthCycleCalendarPhase, string> = {
    period: '月经期',
    predicted_period: '预计经期',
    fertile_window: '排卵期',
    ovulation: '排卵日',
    ordinary_reference: '普通日'
  }
  return value ? labels[value] : '普通日'
}

function flowLabel (value: HealthCycleFlowLevel | null | undefined | '') {
  if (!value) return '未记录'
  const labels: Record<HealthCycleFlowLevel, string> = {
    very_light: '非常少量',
    light: '少量',
    medium: '中量',
    heavy: '大量',
    very_heavy: '非常大量'
  }
  return labels[value]
}

function colorLabel (value: HealthCycleFlowColor | null | undefined | '') {
  if (!value) return '未记录'
  const labels: Record<HealthCycleFlowColor, string> = {
    light_red: '浅红色',
    bright_red: '鲜红色',
    dark_red: '深红色',
    brown: '褐色',
    black: '黑色'
  }
  return labels[value]
}

function painLabel (value: HealthCyclePainLevel | null | undefined | '') {
  if (!value) return '未记录'
  const labels: Record<HealthCyclePainLevel, string> = {
    none: '完全不痛',
    mild: '轻微痛',
    moderate: '比较痛',
    severe: '非常痛',
    extreme: '痛到极致'
  }
  return labels[value]
}

function moodLabel (value: string) {
  const labels: Record<string, string> = {
    calm: '平静',
    good: '不错',
    tired: '疲惫',
    irritable: '烦躁',
    anxious: '焦虑',
    sad: '低落',
    energetic: '有精神'
  }
  return labels[value] ?? value
}

function symptomLabel (value: string) {
  const labels: Record<string, string> = {
    cramps: '腹痛',
    bloating: '腹胀',
    fatigue: '乏力',
    breast_tenderness: '乳房胀痛',
    headache: '头痛',
    back_pain: '腰痛',
    acne: '痘痘',
    insomnia: '失眠',
    nausea: '恶心',
    appetite_change: '食欲变化'
  }
  return labels[value] ?? value
}

function dischargeLabel (value: string) {
  const labels: Record<string, string> = {
    none: '无',
    dry: '干燥',
    sticky: '黏稠',
    creamy: '乳霜状',
    watery: '水样',
    egg_white: '蛋清样'
  }
  return labels[value] ?? value
}

function parseRequiredNumber (value: string, label: string) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed < 0) throw new Error(`请填写正确的${label}`)
  return parsed
}

function getVisibleCalendarRange (monthStartValue: string) {
  const monthStart = parseDateOnly(monthStartValue)
  const startOffset = (monthStart.getDay() + 6) % 7
  const start = addDays(monthStart, -startOffset)
  const end = addDays(start, 41)
  return {
    startDate: toDateOnly(start),
    endDate: toDateOnly(end)
  }
}

function clampSelectedDateToMonth (currentValue: string, monthStartValue: string) {
  const current = parseDateOnly(currentValue)
  const monthStart = parseDateOnly(monthStartValue)
  const year = monthStart.getFullYear()
  const month = monthStart.getMonth()
  const day = Math.min(current.getDate(), new Date(year, month + 1, 0).getDate())
  return toDateOnly(new Date(year, month, day))
}

function addMonths (value: string, delta: number) {
  const date = parseDateOnly(value)
  return toDateOnly(new Date(date.getFullYear(), date.getMonth() + delta, 1))
}

function toMonthStart (value: string) {
  const date = parseDateOnly(value)
  return toDateOnly(new Date(date.getFullYear(), date.getMonth(), 1))
}

function parseDateOnly (value: string) {
  return new Date(`${value}T00:00:00`)
}

function addDays (date: Date, days: number) {
  const shifted = new Date(date)
  shifted.setDate(shifted.getDate() + days)
  return shifted
}

function toDateOnly (date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getErrorMessage (error: unknown) {
  return error instanceof Error ? error.message : '操作失败'
}

function formatHealthDateContext (value: string, today: string) {
  const dateLabel = formatHealthDate(value)
  const offset = dateOnlyEpochDay(value) - dateOnlyEpochDay(today)
  if (offset === 0) return `今天 · ${dateLabel}`
  if (offset < 0) return `${dateLabel} · ${Math.abs(offset)}天前`
  return `${dateLabel} · ${offset}天后`
}

function dateOnlyEpochDay (value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000)
}
</script>

<style lang="scss">
.hc-page {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  padding: 20rpx 28rpx 56rpx;
}

.hc-hero,
.hc-calendar,
.hc-selected {
  position: relative;
}

.hc-hero {
  padding: 24rpx 28rpx;
}

.hc-hero__body {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
}

.hc-hero__copy {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 8rpx;
}

.hc-hero__top-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12rpx;
}

.hc-hero__badge {
  display: inline-flex;
  align-items: center;
  height: 38rpx;
  padding: 0 14rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 20rpx;
  font-weight: 600;
}

.hc-hero__badge--menstrual,
.hc-hero__badge--delayed {
  background: var(--hc-period-bg);
  color: var(--primary-strong);
}

.hc-hero__badge--predicted_period {
  border: 1rpx dashed var(--hc-predicted-border);
  background: var(--hc-predicted-bg);
  color: var(--primary);
}

.hc-hero__badge--ovulation,
.hc-hero__badge--fertile_window {
  background: var(--hc-ovulation-bg);
  color: var(--text);
}

.hc-hero__meta {
  color: var(--text-muted);
  font-size: 21rpx;
}

.hc-hero__headline {
  color: var(--text);
  font-family: var(--font-num);
  font-size: 34rpx;
  font-weight: 700;
  line-height: 1.3;
}

.hc-hero__subtext {
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.45;
}

.hc-hero__icon {
  flex-shrink: 0;
  opacity: 0.9;
}

.hc-calendar,
.hc-selected {
  padding: 26rpx 26rpx 24rpx;
}

.hc-selected {
  transition: transform 180ms ease, box-shadow 180ms ease;
}

.hc-selected--pulse {
  transform: translateY(-2rpx);
}

.hc-calendar__toolbar,
.hc-calendar__quick,
.hc-selected__head,
.hc-actions,
.hc-status__row {
  display: flex;
  align-items: center;
}

.hc-calendar__toolbar,
.hc-selected__head,
.hc-status__row {
  justify-content: space-between;
}

.hc-calendar__toolbar {
  gap: 14rpx;
}

.hc-calendar__picker {
  min-width: 0;
  flex: 1;
}

.hc-calendar__title {
  display: flex;
  width: 100%;
  min-width: 0;
  flex-direction: column;
  align-items: center;
  gap: 4rpx;
}

.hc-calendar__month-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
}

.hc-calendar__month,
.hc-selected__date {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 600;
}

.hc-calendar__sub {
  color: var(--text-secondary);
  font-size: 22rpx;
}

.hc-icon-btn {
  display: flex;
  width: 68rpx;
  height: 68rpx;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: 999rpx;
  background: transparent;
  color: var(--primary);
}

.hc-icon-btn::after {
  border: 0;
}

.hc-icon--mirror {
  transform: scaleX(-1);
}

.hc-calendar__quick {
  gap: 12rpx;
  margin-top: 18rpx;
}

.hc-soft-btn {
  display: flex;
  flex: 1;
  min-height: 60rpx;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 500;
}

.hc-soft-btn--accent,
.hc-soft-btn--active {
  border-color: transparent;
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 600;
}

.hc-soft-btn[disabled],
.hc-record-btn[disabled] {
  opacity: 0.52;
}

.hc-legend,
.hc-chips,
.hc-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.hc-legend {
  display: grid;
  width: 100%;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8rpx;
  margin-top: 16rpx;
  padding-top: 16rpx;
  border-top: 1rpx dashed var(--border-soft);
}

.hc-legend__item {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  color: var(--text-secondary);
  font-size: 20rpx;
  white-space: nowrap;
}

.hc-legend__swatch {
  display: inline-block;
  width: 18rpx;
  height: 18rpx;
  flex-shrink: 0;
  border: 1rpx solid transparent;
  border-radius: 999rpx;
  box-sizing: border-box;
}

.hc-legend__swatch--period {
  border-color: var(--hc-period-border);
  background: var(--hc-period-bg);
}

.hc-legend__swatch--predicted_period {
  border-width: 2rpx;
  border-color: var(--hc-predicted-border);
  border-style: dashed;
  background: var(--hc-predicted-bg);
}

.hc-legend__swatch--fertile_window {
  background: var(--hc-fertile-bg);
}

.hc-legend__swatch--ovulation {
  border-width: 2rpx;
  border-color: var(--hc-ovulation-border);
  background: var(--hc-ovulation-bg);
}

.hc-legend__swatch--ordinary_reference {
  border-color: var(--border-soft);
  background: var(--hc-ordinary-bg);
}

.hc-state {
  display: flex;
  min-height: 320rpx;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 18rpx;
  color: var(--text-secondary);
  font-size: 25rpx;
}

.hc-state__action {
  width: 220rpx;
}

.hc-selected__head {
  align-items: flex-start;
  gap: 16rpx;
}

.hc-selected__title-wrap {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 6rpx;
}

.hc-selected__date-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10rpx;
}

.hc-selected__phase-pill {
  display: inline-flex;
  align-items: center;
  height: 38rpx;
  padding: 0 14rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 20rpx;
  font-weight: 600;
}

.hc-selected__period-start {
  color: var(--primary);
  font-size: 22rpx;
  font-weight: 600;
}

.hc-selected__desc {
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.45;
}

.hc-primary {
  display: flex;
  width: 100%;
  min-height: 78rpx;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 26rpx;
  font-weight: 600;
  box-shadow: var(--cta-shadow);
}

.hc-primary--end {
  border: 1rpx solid var(--primary-light);
  background: var(--primary-bg);
  color: var(--primary-strong);
  box-shadow: none;
}

.hc-primary--danger {
  border: 1rpx solid var(--hc-period-border);
  background: var(--paper-warm);
  color: var(--danger);
  box-shadow: none;
}

.hc-primary--muted {
  border: 1rpx solid var(--border-soft);
  background: var(--paper-warm);
  color: var(--text-muted);
  box-shadow: none;
}

.hc-primary[disabled] {
  opacity: 0.52;
}

.hc-selected__primary {
  margin-top: 18rpx;
}

.hc-status {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-top: 20rpx;
  padding-top: 12rpx;
  border-top: 1rpx dashed var(--border);
}

.hc-status__row {
  min-width: 0;
  min-height: 80rpx;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 4rpx;
  padding: 4rpx 14rpx 10rpx;
  border-right: 1rpx solid var(--border-soft);
  color: var(--text-secondary);
  font-size: 20rpx;
  box-sizing: border-box;
}

.hc-status__row > text:last-child {
  display: block;
  width: 100%;
  min-width: 0;
  color: var(--text);
  overflow: hidden;
  font-size: 23rpx;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hc-status__row:nth-child(3) {
  border-right: 0;
}

.hc-status__row--wide {
  min-height: 62rpx;
  grid-column: 1 / -1;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
  padding: 12rpx 14rpx 2rpx;
  border-top: 1rpx solid var(--border-soft);
  border-right: 0;
}

.hc-status__row--wide > text:last-child {
  width: auto;
  flex: 1;
  text-align: right;
}

.hc-status__label {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 6rpx;
  color: var(--text-secondary);
}

.hc-extra-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 14rpx;
  padding-top: 14rpx;
  border-top: 1rpx solid var(--border-soft);
}

.hc-extra-tag {
  display: inline-flex;
  align-items: center;
  min-height: 44rpx;
  padding: 4rpx 14rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-size: 21rpx;
}

.hc-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14rpx;
  margin-top: 18rpx;
}

.hc-record-btn {
  display: flex;
  width: 100%;
  min-height: 74rpx;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  padding: 0 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-control);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-size: 24rpx;
  font-weight: 600;
  box-sizing: border-box;
}

.hc-record-btn--main {
  border-color: transparent;
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.hc-record-btn::after {
  border: 0;
}

.hc-grid {
  display: grid;
  gap: 16rpx;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.hc-metric {
  display: flex;
  min-height: 112rpx;
  flex-direction: column;
  justify-content: center;
  gap: 8rpx;
  padding: 18rpx 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-control);
  background: var(--paper-warm);
}

.hc-metric__icon {
  display: block;
  color: var(--primary);
  opacity: 0.72;
}

.hc-metric__label,
.hc-field__label {
  color: var(--text-secondary);
  font-size: 22rpx;
}

.hc-metric__value {
  color: var(--text);
  font-family: var(--font-num);
  font-size: 30rpx;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.hc-tag,
.hc-chip,
.hc-toggle {
  min-height: 58rpx;
  padding: 0 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 23rpx;
}

.hc-history {
  margin-top: 22rpx;
  padding-top: 18rpx;
  border-top: 1rpx solid var(--border-soft);
}

.hc-history__list {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  margin-top: 12rpx;
}

.hc-history__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14rpx;
  padding: 16rpx 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-control);
  background: var(--paper-warm);
}

.hc-history__info {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 4rpx;
}

.hc-history__range {
  color: var(--text);
  font-family: var(--font-num);
  font-size: 24rpx;
  font-weight: 600;
}

.hc-history__meta {
  color: var(--text-secondary);
  font-size: 21rpx;
}

.hc-history__delete {
  display: inline-flex;
  min-height: 52rpx;
  align-items: center;
  justify-content: center;
  padding: 0 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--danger);
  font-size: 22rpx;
  font-weight: 500;
  flex-shrink: 0;
}

.hc-field {
  margin-top: 22rpx;
}

.hc-field--split {
  display: grid;
  gap: 16rpx;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.hc-field__label {
  display: block;
  margin-bottom: 10rpx;
}

.hc-input {
  height: 76rpx;
  padding: 0 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-control);
  background: var(--paper-warm);
  color: var(--text);
  font-size: 26rpx;
}

.hc-chip {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
}

.hc-chip--active,
.hc-toggle--on {
  border-color: transparent;
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.hc-color-swatch {
  width: 20rpx;
  height: 20rpx;
  border-radius: 999rpx;
  border: 2rpx solid rgba(255, 255, 255, 0.82);
}

.hc-color-swatch--light_red { background: #f29aa4; }
.hc-color-swatch--bright_red { background: #e8445c; }
.hc-color-swatch--dark_red { background: #9d2235; }
.hc-color-swatch--brown { background: #8b5b3f; }
.hc-color-swatch--black { background: #2f2b2c; }

.hc-toggle {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 12rpx;
  margin-top: 16rpx;
  color: var(--text);
  font-weight: 600;
  text-align: left;
}

.hc-toggle__status {
  margin-left: auto;
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 400;
}

.hc-field__label-row {
  display: flex;
  align-items: center;
  gap: 8rpx;
  margin-bottom: 10rpx;
}

.hc-field__label-row .hc-field__label {
  margin-bottom: 0;
}

.hc-error {
  display: block;
  margin: 16rpx 0;
  color: var(--danger);
  font-size: 23rpx;
}

.hc-sheet-content .hc-chip::after {
  border: 0;
}

.hc-chips--five {
  grid-template-columns: repeat(5, minmax(0, 1fr));
}

.hc-chips--four {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.hc-chips--three {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.hc-sheet-content .hc-field {
  margin-top: 18rpx;
  padding-top: 18rpx;
  border-top: 1rpx solid var(--border-soft);
}

.hc-sheet-content .hc-field--first {
  margin-top: 0;
  padding-top: 0;
  border-top: 0;
}

.hc-sheet-content .hc-chips {
  display: grid;
  gap: 10rpx;
}

.hc-sheet-content .hc-chip {
  width: 100%;
  min-height: 64rpx;
  padding: 0 8rpx;
  border-radius: 14rpx;
  background: var(--paper-warm);
  font-size: 21rpx;
  white-space: nowrap;
  box-sizing: border-box;
}

.hc-sheet-content .hc-chip--active {
  border-color: var(--border-strong);
  background: var(--primary-bg);
  box-shadow: inset 0 0 0 1rpx var(--hc-selected-glow);
}

.hc-sheet-content .hc-input {
  width: 100%;
  background: var(--paper-warm);
  box-sizing: border-box;
}

.hc-sheet-actions {
  margin-top: 22rpx;
  padding-top: 16rpx;
  border-top: 1rpx solid var(--border-soft);
}

.hc-sheet-actions .hc-error {
  margin: 0 0 12rpx;
}

.hc-symptom-summary {
  margin-top: 22rpx;
  padding-top: 18rpx;
  border-top: 1rpx solid var(--border-soft);
}

.hc-symptom-summary .hc-tags {
  margin-top: 0;
}

.hc-sheet-empty {
  color: var(--text-secondary);
  font-size: 23rpx;
}

.hc-field__hint {
  display: block;
  margin-top: 12rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.5;
}

.hc-inline-switch {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 18rpx;
  padding-top: 18rpx;
  border-top: 1rpx solid var(--border-soft);
}

.hc-inline-switch__row {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.hc-inline-switch__value {
  color: var(--text);
  font-size: 23rpx;
  font-weight: 600;
}
</style>
