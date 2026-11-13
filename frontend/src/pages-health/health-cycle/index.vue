<template>
  <page-shell show-back back-title="健康周期" :back-fallback-url="DISCOVER_ROUTE">
    <view class="hc-page">
      <view class="hc-calendar journal-card">
        <view class="washi-strip" />
        <view class="hc-calendar__toolbar">
          <button class="hc-icon-btn" aria-label="上个月" @tap="changeMonth(-1)">
            <line-icon name="arrow-left" size="38rpx" />
          </button>
          <picker class="hc-calendar__picker" mode="date" fields="month" :value="calendarMonth" @change="handleMonthPickerChange">
            <view class="hc-calendar__title">
              <view class="hc-calendar__month-row">
                <text class="hc-calendar__month">{{ monthTitle }}</text>
                <line-icon name="calendar-date" size="24rpx" />
              </view>
              <text class="hc-calendar__sub">{{ selectedDateContext }}</text>
            </view>
          </picker>
          <button class="hc-icon-btn" aria-label="下个月" @tap="changeMonth(1)">
            <line-icon class="hc-icon--mirror" name="arrow-left" size="38rpx" />
          </button>
        </view>

        <view class="hc-calendar__quick">
          <button class="hc-soft-btn" @tap="goToday">
            <line-icon name="calendar-date" size="30rpx" />
            <text>今天</text>
          </button>
          <button :class="['hc-soft-btn', { 'hc-soft-btn--active': activeSheet === 'trends' }]" :disabled="isOpeningSheet" @tap="openSheet('trends')">
            <health-cycle-icon name="hc-trend-cycle" size="30rpx" />
            <text>趋势</text>
          </button>
          <button :class="['hc-soft-btn', { 'hc-soft-btn--active': activeSheet === 'settings' }]" :disabled="isOpeningSheet" @tap="openSheet('settings')">
            <health-cycle-icon name="hc-settings-smart" size="30rpx" />
            <text>设置</text>
          </button>
        </view>

        <view class="hc-weekdays">
          <text v-for="weekday in weekdays" :key="weekday" class="hc-weekday">{{ weekday }}</text>
        </view>

        <view v-if="initialCalendarLoading && !currentCalendar" class="hc-state">
          <health-cycle-icon name="hc-record-status" size="72rpx" />
          <text>正在同步月历…</text>
        </view>

        <view v-else-if="healthStore.lastError && !currentCalendar" class="hc-state">
          <health-cycle-icon name="hc-record-status" size="72rpx" />
          <text>{{ healthStore.lastError }}</text>
          <button class="hc-primary hc-state__action" @tap="loadCalendar">重试</button>
        </view>

        <swiper
          v-else
          class="hc-calendar__swiper"
          :current="swiperCurrent"
          :duration="swiperDuration"
          @change="handleSwiperChange"
          @animationfinish="handleSwiperAnimationFinish"
        >
          <swiper-item v-for="slide in monthSlides" :key="slide.month">
            <view v-if="slide.shouldRender && slide.weeks.length" class="hc-month-grid">
              <view v-for="week in slide.weeks" :key="week.key" class="hc-week-row">
                <button
                  v-for="cell in week.cells"
                  :key="cell.date"
                  :class="cell.className"
                  :data-selected="cell.date === selectedDate ? 'true' : undefined"
                  @tap="selectDay(cell.day)"
                >
                  <text class="hc-day__num">{{ cell.dayNumber }}</text>
                  <view class="hc-day__markers">
                    <text v-if="cell.isToday" class="hc-day__today">今</text>
                    <text v-if="cell.marker === 'both'" class="hc-day__period-marker">始末</text>
                    <template v-else-if="cell.marker">
                      <text class="hc-day__period-marker">{{ cell.marker === 'start' ? '始' : '末' }}</text>
                    </template>
                  </view>
                  <health-cycle-icon v-if="cell.day.hasDailyLog" class="hc-day__log" name="hc-logged" size="20rpx" />
                </button>
              </view>
            </view>
            <view v-else-if="slide.shouldRender" class="hc-month-grid hc-month-grid--placeholder">
              <view v-for="weekIndex in 6" :key="weekIndex" class="hc-week-row">
                <view v-for="dayIndex in 7" :key="dayIndex" class="hc-day hc-day--placeholder" />
              </view>
            </view>
            <view v-else class="hc-month-grid" />
          </swiper-item>
        </swiper>

        <view class="hc-legend">
          <view v-for="item in currentCalendar?.legend ?? fallbackLegend" :key="item.key" class="hc-legend__item">
            <text :class="['hc-legend__swatch', `hc-legend__swatch--${item.key}`]" />
            <text>{{ item.label }}</text>
          </view>
        </view>
      </view>

      <view class="hc-selected journal-card">
        <view class="washi-strip" />
        <view class="hc-selected__head">
          <view>
            <text class="hc-selected__date">{{ selectedDateContext }}</text>
            <text v-if="selectedPeriodBoundaryLabel" class="hc-selected__period-start">{{ selectedPeriodBoundaryLabel }}</text>
            <text class="hc-selected__phase">{{ selectedPhaseLabel }}</text>
          </view>
          <health-cycle-icon :name="selectedDay?.hasDailyLog ? 'hc-logged' : 'hc-unlogged'" size="58rpx" />
        </view>

        <view class="hc-status">
          <view class="hc-status__row">
            <view class="hc-status__label">
              <health-cycle-icon name="hc-flow-level" size="26rpx" />
              <text>流量</text>
            </view>
            <text>{{ flowLabel(selectedDay?.dailyLog?.flowLevel) }}</text>
          </view>
          <view class="hc-status__row">
            <view class="hc-status__label">
              <health-cycle-icon name="hc-flow-color" size="26rpx" />
              <text>颜色</text>
            </view>
            <text>{{ colorLabel(selectedDay?.dailyLog?.flowColor) }}</text>
          </view>
          <view class="hc-status__row">
            <view class="hc-status__label">
              <health-cycle-icon name="hc-pain" size="26rpx" />
              <text>痛经</text>
            </view>
            <text>{{ painLabel(selectedDay?.dailyLog?.painLevel) }}</text>
          </view>
          <view class="hc-status__row hc-status__row--wide">
            <view class="hc-status__label">
              <health-cycle-icon name="hc-note" size="26rpx" />
              <text>备注</text>
            </view>
            <text>{{ selectedDay?.dailyLog?.note || '暂无' }}</text>
          </view>
        </view>

        <button
          class="hc-primary hc-selected__primary"
          :disabled="!selectedPrimaryAction || selectedPrimaryAction.type === 'none' || healthStore.isSaving"
          @tap="submitPrimaryAction"
        >
          <health-cycle-icon name="hc-record-status" size="34rpx" />
          <text>{{ primaryActionLabel }}</text>
        </button>

        <view class="hc-actions">
          <button class="hc-record-btn hc-record-btn--main" :disabled="isOpeningSheet" @tap="openSheet('record')">
            <health-cycle-icon name="hc-record-status" size="34rpx" />
            <text>记录状态</text>
          </button>
          <button class="hc-record-btn" :disabled="isOpeningSheet" @tap="openSheet('more')">
            <health-cycle-icon name="hc-more-record" size="34rpx" />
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
              <health-cycle-icon class="hc-metric__icon" name="hc-trend-cycle" size="32rpx" />
              <text class="hc-metric__label">平均周期</text>
              <text class="hc-metric__value">{{ trend?.cycleTrend.averageCycleDays ?? '暂无' }}</text>
            </view>
            <view class="hc-metric">
              <health-cycle-icon class="hc-metric__icon" name="hc-trend-period" size="32rpx" />
              <text class="hc-metric__label">平均经期</text>
              <text class="hc-metric__value">{{ trend?.cycleTrend.averagePeriodDays ?? '暂无' }}</text>
            </view>
            <view class="hc-metric">
              <health-cycle-icon class="hc-metric__icon" name="hc-trend-recent" size="32rpx" />
              <text class="hc-metric__label">近 30 天</text>
              <text class="hc-metric__value">{{ trend?.loggingSummary.last30Days ?? 0 }}</text>
            </view>
            <view class="hc-metric">
              <health-cycle-icon class="hc-metric__icon" name="hc-trend-pain" size="32rpx" />
              <text class="hc-metric__label">痛经记录</text>
              <text class="hc-metric__value">{{ trend?.painTrend.loggedDays ?? 0 }}</text>
            </view>
          </view>
          <view class="hc-symptom-summary">
            <view class="hc-field__label-row">
              <health-cycle-icon name="hc-symptom" size="28rpx" />
              <text class="hc-field__label">症状频次</text>
            </view>
            <view class="hc-tags">
              <text v-for="item in trend?.symptomFrequency ?? []" :key="item.symptom" class="hc-tag">{{ symptomLabel(item.symptom) }} {{ item.count }}</text>
              <text v-if="!(trend?.symptomFrequency?.length)" class="hc-sheet-empty">暂无症状记录</text>
            </view>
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
                <text class="hc-field__label">平均周期</text>
              </view>
              <input v-model="settingsForm.averageCycleDays" class="hc-input" type="number" placeholder="28" />
            </view>
            <view>
              <view class="hc-field__label-row">
                <health-cycle-icon name="hc-trend-period" size="28rpx" />
                <text class="hc-field__label">平均经期</text>
              </view>
              <input v-model="settingsForm.averagePeriodDays" class="hc-input" type="number" placeholder="5" />
            </view>
          </view>
          <button :class="['hc-toggle', { 'hc-toggle--on': settingsForm.smartPredictionEnabled }]" @tap="settingsForm.smartPredictionEnabled = !settingsForm.smartPredictionEnabled">
            <health-cycle-icon name="hc-settings-smart" size="28rpx" />
            <text>智能预测</text>
            <text class="hc-toggle__status">{{ settingsForm.smartPredictionEnabled ? '开' : '关' }}</text>
          </button>
          <button :class="['hc-toggle', { 'hc-toggle--on': settingsForm.autoFillEnabled }]" @tap="settingsForm.autoFillEnabled = !settingsForm.autoFillEnabled">
            <health-cycle-icon name="hc-cycle-complete" size="28rpx" />
            <text>预测日自动记录</text>
            <text class="hc-toggle__status">{{ settingsForm.autoFillEnabled ? '开' : '关' }}</text>
          </button>
          <text class="hc-field__hint">开启后，预计经期开始当天会自动写入一条真实记录，周期结束后自动补上结束日，可随时手动修改。</text>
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
            <view class="hc-chips hc-chips--five">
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
                <text class="hc-field__label">基础体温</text>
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
import { computed, nextTick, reactive, ref, watch } from 'vue'
import AppBottomSheet from '../../components/app-bottom-sheet/index.vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import HealthCycleIcon from './components/health-cycle-icon.vue'
import type { HealthCycleIconName } from './health-cycle-icons'
import { DISCOVER_ROUTE } from '../../constants/navigation'
import { formatHealthDate, useHealthCycleStore } from '../../stores/health-cycle'
import { useThemeStore } from '../../stores/theme'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'
import type {
  HealthCycleCalendarDay,
  HealthCycleCalendarPhase,
  HealthCycleCalendarQuery,
  HealthCycleFlowColor,
  HealthCycleFlowLevel,
  HealthCyclePainLevel,
  UpsertHealthCycleDailyLogRequest
} from '../../services/health-cycle'

type HealthCycleSheet = 'none' | 'trends' | 'settings' | 'record' | 'more'
type SwiperChangeEvent = { detail: { current: number } }
type MonthPickerChangeEvent = { detail: { value: string } }
type SwitchChangeEvent = { detail: { value: boolean } }

interface CalendarCell {
  date: string
  day: HealthCycleCalendarDay
  dayNumber: string
  isToday: boolean
  marker: 'start' | 'end' | 'both' | null
  className: string[]
}

const SWIPER_ANIMATION_DURATION = 260
// Small window: 13 months total. Far cheaper than the old 241-page window, and more stable than 3-page circular.
const MONTH_WINDOW_RADIUS = 6
const MONTH_WINDOW_EXTENSION = 6
const MONTH_WINDOW_EDGE_THRESHOLD = 2

const weekdays = ['一', '二', '三', '四', '五', '六', '日']
const fallbackLegend: Array<{ key: HealthCycleCalendarPhase; label: string; colorToken: string }> = [
  { key: 'period', label: '月经期', colorToken: 'period' },
  { key: 'predicted_period', label: '预测经期', colorToken: 'predictedPeriod' },
  { key: 'fertile_window', label: '排卵期', colorToken: 'fertileWindow' },
  { key: 'ovulation', label: '排卵日', colorToken: 'ovulation' },
  { key: 'ordinary_reference', label: '普通日', colorToken: 'ordinaryReference' }
]

const healthStore = useHealthCycleStore()
const themeStore = useThemeStore()
const todayValue = toDateOnly(new Date())
const selectedDate = ref(todayValue)
const calendarMonth = ref(toMonthStart(todayValue))
const swiperCurrent = ref(MONTH_WINDOW_RADIUS)
const swiperDuration = ref(SWIPER_ANIMATION_DURATION)
const slideMonths = ref(createMonthWindow(calendarMonth.value))
let swiperAnimating = false
const initialCalendarLoading = ref(true)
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
  autoFillEnabled: true,
  periodStartEnabled: true,
  dailySummaryEnabled: true
})

const trend = computed(() => healthStore.trendSummary)
const activeSheetTitle = computed(() => ({
  none: '',
  trends: '趋势摘要',
  settings: '周期设置',
  record: '记录状态',
  more: '更多记录'
})[activeSheet.value])
const activeSheetDescription = computed(() => {
  if (activeSheet.value === 'record' || activeSheet.value === 'more') return selectedDateContext.value
  if (activeSheet.value === 'settings') return '调整周期参数和提醒偏好'
  if (activeSheet.value === 'trends') return '查看近期周期与记录概况'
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
  const date = parseDateOnly(calendarMonth.value)
  return `${date.getFullYear()}年${date.getMonth() + 1}月`
})
// Keyed by month only: the cache key ignores the selected day, so reading the calendar must not
// depend on it either — otherwise every tap rebuilds the whole grid.
const currentCalendar = computed(() => healthStore.getCachedCalendar(getCalendarQueryForMonth(calendarMonth.value)))
const monthSlides = computed(() => {
  const center = swiperCurrent.value
  return slideMonths.value.map((month, index) => {
    const shouldRender = Math.abs(index - center) <= 1
    return {
      month,
      shouldRender,
      // Only the three rendered months are materialised; the rest stay as empty slides.
      weeks: shouldRender ? buildMonthWeeks(month) : []
    }
  })
})
const selectedDay = computed(() => currentCalendar.value?.days.find(day => day.date === selectedDate.value) ?? null)
const selectedPrimaryAction = computed(() => selectedDay.value?.primaryAction ?? null)
const businessToday = computed(() => currentCalendar.value?.today || healthStore.today || todayValue)
const selectedDateContext = computed(() => formatHealthDateContext(selectedDate.value, businessToday.value))
const selectedPeriodBoundaryLabel = computed(() => {
  if (!selectedDay.value) return ''
  const labels: string[] = []
  if (isPeriodStart(selectedDay.value)) labels.push('经期第一天')
  if (isPeriodEnd(selectedDay.value)) labels.push('经期最后一天')
  return labels.join(' · ')
})
const selectedPhaseLabel = computed(() => selectedDay.value?.cyclePhase?.label ?? phaseLabel(selectedDay.value?.phase))
const primaryActionLabel = computed(() => {
  if (!selectedPrimaryAction.value) return '选择日期'
  if (healthStore.isSaving) return '保存中…'
  return selectedPrimaryAction.value.label
})
const flowOptions = computed(() => healthStore.options?.flowLevels ?? ['very_light', 'light', 'medium', 'heavy', 'very_heavy'])
const colorOptions = computed(() => healthStore.options?.flowColors ?? ['light_red', 'bright_red', 'dark_red', 'brown', 'black'])
const painOptions = computed(() => healthStore.options?.painLevels ?? ['none', 'mild', 'moderate', 'severe', 'extreme'])
const moodOptions = computed(() => (healthStore.options?.moods ?? ['calm', 'good', 'tired', 'irritable', 'anxious']).slice(0, 5))
const symptomOptions = computed(() => (healthStore.options?.symptoms ?? ['cramps', 'bloating', 'fatigue', 'headache']).slice(0, 6))
const dischargeOptions = computed(() => healthStore.options?.dischargeTypes ?? ['none', 'dry', 'sticky', 'creamy', 'watery', 'egg_white'])
const isActiveSheetDirty = computed(() => {
  if (activeSheet.value === 'settings') return settingsSnapshot.value !== serializeSettingsForm()
  if (activeSheet.value === 'record') return mainFormSnapshot.value !== serializeMainForm()
  if (activeSheet.value === 'more') return moreFormSnapshot.value !== serializeMoreForm()
  return false
})

watch(() => healthStore.settings, settings => {
  if (!settings) return
  Object.assign(settingsForm, {
    timezone: settings.timezone,
    averageCycleDays: String(settings.averageCycleDays),
    averagePeriodDays: String(settings.averagePeriodDays),
    smartPredictionEnabled: settings.smartPredictionEnabled,
    autoFillEnabled: settings.autoFillEnabled,
    periodStartEnabled: settings.reminders.periodStartEnabled,
    dailySummaryEnabled: settings.reminders.dailySummaryEnabled
  })
})

useDidShow(() => {
  void loadCalendar()
})

async function loadCalendar () {
  const allowed = await ensureMainPageAccess()
  if (!allowed) {
    initialCalendarLoading.value = false
    return
  }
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
  } finally {
    initialCalendarLoading.value = false
  }
}

function changeMonth (delta: number) {
  if (delta === 0 || swiperAnimating) return
  const targetIndex = swiperCurrent.value + (delta > 0 ? 1 : -1)
  if (targetIndex < 0 || targetIndex >= slideMonths.value.length) return
  swiperAnimating = true
  swiperCurrent.value = targetIndex
}

function handleSwiperChange (event: SwiperChangeEvent) {
  const nextIndex = event.detail.current
  const nextMonth = slideMonths.value[nextIndex]
  if (!nextMonth) return

  swiperCurrent.value = nextIndex
  if (nextMonth === calendarMonth.value) return

  calendarMonth.value = nextMonth
  selectedDate.value = clampSelectedDateToMonth(selectedDate.value, nextMonth)
  void activateCalendarMonth(nextMonth)
  void prefetchAdjacentMonths(nextMonth)
}

function handleSwiperAnimationFinish (event: SwiperChangeEvent) {
  swiperCurrent.value = event.detail.current
  swiperAnimating = false
  void extendMonthWindowIfNeeded(event.detail.current)
}

function goToday () {
  void jumpToMonth(toMonthStart(todayValue), todayValue)
}

function handleMonthPickerChange (event: MonthPickerChangeEvent) {
  const pickerValue = event.detail.value.length === 7 ? `${event.detail.value}-01` : event.detail.value
  void jumpToMonth(toMonthStart(pickerValue))
}

async function jumpToMonth (month: string, selectedValue = clampSelectedDateToMonth(selectedDate.value, month)) {
  if (swiperAnimating) return

  if (month === calendarMonth.value && slideMonths.value[swiperCurrent.value] === month) {
    selectedDate.value = selectedValue
    void activateCalendarMonth(month)
    void prefetchAdjacentMonths(month)
    return
  }

  swiperAnimating = true
  calendarMonth.value = month
  selectedDate.value = selectedValue
  swiperDuration.value = 0
  slideMonths.value = createMonthWindow(month)
  swiperCurrent.value = MONTH_WINDOW_RADIUS
  await nextTick()
  await waitForSwiperReset()
  swiperDuration.value = SWIPER_ANIMATION_DURATION
  swiperAnimating = false
  void activateCalendarMonth(month)
  void prefetchAdjacentMonths(month)
}

function buildMonthWeeks (month: string) {
  const days = healthStore.getCachedCalendar(getCalendarQueryForMonth(month))?.days ?? []
  const weeks: Array<{ key: string; cells: CalendarCell[] }> = []
  for (let index = 0; index < days.length; index += 7) {
    const slice = days.slice(index, index + 7)
    weeks.push({
      key: slice[0]?.date ?? `${month}-${index}`,
      cells: slice.map(day => ({
        date: day.date,
        day,
        dayNumber: String(parseDateOnly(day.date).getDate()),
        isToday: day.isToday,
        marker: periodMarker(day),
        // Selection is a separate reactive binding so picking a date never rebuilds the grid.
        className: stableDayClass(day)
      }))
    })
  }
  return weeks
}

function periodMarker (day: HealthCycleCalendarDay): 'start' | 'end' | 'both' | null {
  const start = isPeriodStart(day)
  const end = isPeriodEnd(day)
  if (start && end) return 'both'
  if (start) return 'start'
  if (end) return 'end'
  return null
}

function stableDayClass (day: HealthCycleCalendarDay) {
  return [
    'hc-day',
    `hc-day--${day.phase}`,
    {
      'hc-day--muted': !day.inCurrentMonth,
      'hc-day--today': day.isToday,
      'hc-day--period-start': isPeriodStart(day),
      'hc-day--period-end': isPeriodEnd(day),
      'hc-day--logged': day.hasDailyLog
    }
  ]
}

function selectDay (day: HealthCycleCalendarDay) {
  selectedDate.value = day.date
  if (!day.inCurrentMonth) {
    changeMonth(day.date < calendarMonth.value ? -1 : 1)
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

function createMonthWindow (centerMonth: string) {
  return Array.from(
    { length: (MONTH_WINDOW_RADIUS * 2) + 1 },
    (_, index) => addMonths(centerMonth, index - MONTH_WINDOW_RADIUS)
  )
}

async function extendMonthWindowIfNeeded (currentIndex: number) {
  if (currentIndex <= MONTH_WINDOW_EDGE_THRESHOLD) {
    const firstMonth = slideMonths.value[0]
    if (!firstMonth) return
    const prependedMonths = Array.from(
      { length: MONTH_WINDOW_EXTENSION },
      (_, index) => addMonths(firstMonth, index - MONTH_WINDOW_EXTENSION)
    )
    swiperDuration.value = 0
    slideMonths.value = [...prependedMonths, ...slideMonths.value]
    swiperCurrent.value = currentIndex + MONTH_WINDOW_EXTENSION
    await nextTick()
    await waitForSwiperReset()
    swiperDuration.value = SWIPER_ANIMATION_DURATION
    return
  }

  if (currentIndex >= slideMonths.value.length - MONTH_WINDOW_EDGE_THRESHOLD - 1) {
    const lastMonth = slideMonths.value[slideMonths.value.length - 1]
    if (!lastMonth) return
    const appendedMonths = Array.from(
      { length: MONTH_WINDOW_EXTENSION },
      (_, index) => addMonths(lastMonth, index + 1)
    )
    slideMonths.value = [...slideMonths.value, ...appendedMonths]
  }
}

function waitForSwiperReset () {
  return new Promise<void>(resolve => setTimeout(resolve, 34))
}

async function openSheet (sheet: Exclude<HealthCycleSheet, 'none'>) {
  if (isOpeningSheet.value || healthStore.isSaving) return
  isOpeningSheet.value = true
  formError.value = ''

  try {
    if (sheet === 'trends' && !healthStore.trendSummary) {
      await healthStore.loadTrends()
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
    autoFillEnabled: settingsForm.autoFillEnabled,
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
  if (!action || action.type === 'none') {
    if (action?.disabledReason) {
      Taro.showToast({ title: action.disabledReason, icon: 'none' })
    }
    return
  }
  topUpSubscriptionsOnUserGesture()
  try {
    if (action.type === 'create_period_start' || action.type === 'update_next_period_start') {
      await healthStore.startPeriod({
        date: selectedDate.value,
        targetPeriodId: action.targetPeriodId ?? undefined
      })
    } else {
      await healthStore.endPeriod({
        date: selectedDate.value,
        targetPeriodId: action.targetPeriodId ?? undefined
      })
    }
    void prefetchAdjacentMonths(calendarMonth.value)
    Taro.showToast({ title: '已更新', icon: 'success' })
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
      autoFillEnabled: settingsForm.autoFillEnabled,
      reminders: {
        periodStartEnabled: settingsForm.periodStartEnabled,
        dailySummaryEnabled: settingsForm.dailySummaryEnabled
      }
    })
    void prefetchAdjacentMonths(calendarMonth.value)
    closeActiveSheet()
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

function phaseLabel (value: HealthCycleCalendarPhase | undefined) {
  const labels: Record<HealthCycleCalendarPhase, string> = {
    period: '月经期',
    predicted_period: '预计经期',
    fertile_window: '排卵期',
    ovulation: '排卵日',
    ordinary_reference: '普通日'
  }
  return value ? labels[value] : '暂无状态'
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
    back_pain: '腰痛'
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
  gap: 24rpx;
  padding: 28rpx 32rpx 56rpx;
}

.hc-calendar,
.hc-selected {
  position: relative;
  padding: 30rpx;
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
  gap: 18rpx;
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
  gap: 6rpx;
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
  font-size: 32rpx;
  font-weight: 800;
}

.hc-calendar__sub,
.hc-selected__phase {
  color: var(--text-secondary);
  font-size: 23rpx;
}

.hc-icon-btn {
  display: flex;
  width: 72rpx;
  height: 72rpx;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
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
  margin-top: 22rpx;
}

.hc-soft-btn {
  display: flex;
  min-height: 66rpx;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  border: 2rpx solid var(--border);
  border-radius: 18rpx;
  background: rgba(255, 255, 255, 0.76);
  color: var(--text-secondary);
  font-size: 24rpx;
  font-weight: 700;
}

.hc-soft-btn {
  flex: 1;
}

.hc-soft-btn--active {
  border-color: transparent;
  background: var(--primary-bg);
  color: var(--primary);
}

.hc-soft-btn[disabled],
.hc-record-btn[disabled] {
  opacity: 0.52;
}

.hc-weekdays,
.hc-week-row {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
}

.hc-weekdays {
  margin-top: 24rpx;
}

.hc-weekday {
  color: var(--text-secondary);
  font-size: 22rpx;
  text-align: center;
}

.hc-month-grid {
  display: flex;
  height: 100%;
  flex-direction: column;
  gap: 8rpx;
}

.hc-calendar__swiper {
  height: 484rpx;
  margin-top: 12rpx;
}

.hc-month-grid--placeholder {
  opacity: 0.55;
}

.hc-week-row {
  gap: 8rpx;
}

.hc-day {
  position: relative;
  display: flex;
  width: 100%;
  height: 74rpx;
  min-width: 0;
  align-items: center;
  justify-content: center;
  padding: 0;
  overflow: hidden;
  border: 2rpx solid transparent;
  border-radius: 18rpx;
  background: rgba(255, 255, 255, 0.66);
  color: var(--text);
  box-sizing: border-box;
}

.hc-day--period {
  border-color: var(--hc-period-border);
  background: var(--hc-period-bg);
}

.hc-day--predicted_period {
  border-color: var(--hc-predicted-border);
  border-style: dashed;
  background: var(--hc-predicted-bg);
}

.hc-day--fertile_window {
  background: var(--hc-fertile-bg);
}

.hc-day--ovulation {
  border-color: var(--hc-ovulation-border);
  background: var(--hc-ovulation-bg);
  box-shadow: inset 0 0 0 2rpx var(--hc-ovulation-border);
}

.hc-day--ordinary_reference {
  background: var(--hc-ordinary-bg);
}

.hc-day--muted {
  opacity: 0.48;
}

.hc-day--placeholder {
  border-color: transparent;
  background: rgba(255, 255, 255, 0.4);
}

.hc-day[data-selected='true'] {
  border-color: var(--primary);
  border-style: solid;
  box-shadow: 0 0 0 4rpx var(--hc-selected-glow);
}

.hc-day--today {
  border-color: var(--primary-strong);
  box-shadow:
    inset 0 0 0 2rpx var(--primary-strong),
    0 0 0 4rpx var(--hc-selected-glow);
}

.hc-day--today.hc-day[data-selected='true'] {
  box-shadow:
    inset 0 0 0 2rpx var(--primary-strong),
    0 0 0 4rpx var(--hc-selected-glow),
    0 0 0 8rpx var(--hc-selected-glow);
}

.hc-day--period-start,
.hc-day--period-end {
  box-shadow:
    inset 0 0 0 2rpx var(--primary),
    0 0 0 4rpx var(--primary-bg);
}

.hc-day--period-start.hc-day[data-selected='true'],
.hc-day--period-end.hc-day[data-selected='true'] {
  box-shadow:
    inset 0 0 0 2rpx var(--primary),
    0 0 0 4rpx var(--primary-bg),
    0 0 0 8rpx var(--hc-selected-glow);
}

.hc-day--today.hc-day--period-start,
.hc-day--today.hc-day--period-end {
  box-shadow:
    inset 0 0 0 2rpx var(--primary-strong),
    0 0 0 4rpx var(--hc-selected-glow);
}

.hc-day--today.hc-day--period-start.hc-day[data-selected='true'],
.hc-day--today.hc-day--period-end.hc-day[data-selected='true'] {
  box-shadow:
    inset 0 0 0 2rpx var(--primary-strong),
    0 0 0 4rpx var(--hc-selected-glow),
    0 0 0 8rpx var(--hc-selected-glow);
}

.hc-day__markers {
  position: absolute;
  top: 4rpx;
  right: 4rpx;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4rpx;
  pointer-events: none;
}

.hc-day__today {
  display: flex;
  min-width: 30rpx;
  height: 30rpx;
  align-items: center;
  justify-content: center;
  padding: 0 6rpx;
  border-radius: 999rpx;
  background: var(--primary-strong);
  color: var(--surface);
  font-size: 18rpx;
  font-weight: 800;
  line-height: 30rpx;
  pointer-events: none;
}

.hc-day__period-marker {
  display: flex;
  min-width: 30rpx;
  height: 30rpx;
  align-items: center;
  justify-content: center;
  padding: 0 6rpx;
  border: 2rpx solid var(--primary-light);
  border-radius: 999rpx;
  background: var(--primary-bg);
  color: var(--primary);
  font-size: 18rpx;
  font-weight: 800;
  line-height: 30rpx;
  pointer-events: none;
}

.hc-day__num {
  color: inherit;
  font-size: 25rpx;
  font-weight: 800;
}

.hc-day__log {
  position: absolute;
  left: 50%;
  bottom: 4rpx;
  color: var(--primary);
  opacity: 0.72;
  line-height: 1;
  pointer-events: none;
  transform: translateX(-50%);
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
  margin-top: 22rpx;
}

.hc-legend__item {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  color: var(--text-secondary);
  font-size: 21rpx;
  white-space: nowrap;
}

.hc-legend__swatch {
  display: inline-block;
  width: 20rpx;
  height: 20rpx;
  flex-shrink: 0;
  border: 2rpx solid transparent;
  border-radius: 6rpx;
  box-sizing: border-box;
}

.hc-legend__swatch--period {
  border-color: var(--hc-period-border);
  background: var(--hc-period-bg);
}

.hc-legend__swatch--predicted_period {
  border-color: var(--hc-predicted-border);
  border-style: dashed;
  background: var(--hc-predicted-bg);
}

.hc-legend__swatch--fertile_window {
  background: var(--hc-fertile-bg);
}

.hc-legend__swatch--ovulation {
  border-color: var(--hc-ovulation-border);
  background: var(--hc-ovulation-bg);
}

.hc-legend__swatch--ordinary_reference {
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

.hc-primary {
  display: flex;
  width: 100%;
  min-height: 76rpx;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  border-radius: 20rpx;
  background: var(--primary);
  color: #fff;
  font-size: 26rpx;
  font-weight: 800;
}

.hc-primary[disabled] {
  opacity: 0.52;
}

.hc-selected__head {
  gap: 18rpx;
}

.hc-selected__phase {
  display: block;
  margin-top: 8rpx;
}

.hc-selected .hc-primary {
  margin-top: 20rpx;
}

.hc-status {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-top: 24rpx;
  padding-top: 12rpx;
  border-top: 2rpx dashed var(--border);
}

.hc-status__row {
  min-width: 0;
  min-height: 84rpx;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 4rpx;
  padding: 4rpx 16rpx 12rpx;
  border-right: 2rpx solid var(--border);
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
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hc-status__row:nth-child(3) {
  border-right: 0;
}

.hc-status__row--wide {
  min-height: 66rpx;
  grid-column: 1 / -1;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
  padding: 12rpx 16rpx 2rpx;
  border-top: 2rpx solid var(--border);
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

.hc-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14rpx;
  margin-top: 14rpx;
}

.hc-record-btn {
  display: flex;
  width: 100%;
  min-height: 76rpx;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  padding: 0 18rpx;
  border: 2rpx solid var(--border);
  border-radius: 16rpx;
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-size: 24rpx;
  font-weight: 700;
  box-sizing: border-box;
}

.hc-record-btn--main {
  border-color: var(--border-strong);
  background: var(--primary-bg);
  color: var(--primary);
}

.hc-record-btn::after {
  border: 0;
}

.hc-selected__primary {
  gap: 10rpx;
}

.hc-grid {
  display: grid;
  gap: 18rpx;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin-top: 24rpx;
}

.hc-metric {
  display: flex;
  min-height: 118rpx;
  flex-direction: column;
  justify-content: center;
  gap: 10rpx;
  padding: 20rpx;
  border: 2rpx solid var(--border);
  border-radius: 18rpx;
  background: rgba(255, 255, 255, 0.58);
}

.hc-metric__icon {
  display: block;
  color: var(--primary);
  opacity: 0.7;
}

.hc-metric__label,
.hc-field__label {
  color: var(--text-secondary);
  font-size: 22rpx;
}

.hc-metric__value {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 800;
}

.hc-tag,
.hc-chip,
.hc-toggle {
  min-height: 58rpx;
  padding: 0 20rpx;
  border: 2rpx solid var(--border);
  border-radius: 18rpx;
  background: rgba(255, 255, 255, 0.76);
  color: var(--text-secondary);
  font-size: 23rpx;
}

.hc-tags {
  margin-top: 20rpx;
}

.hc-field {
  margin-top: 22rpx;
}

.hc-field--split {
  display: grid;
  gap: 18rpx;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.hc-field__label {
  display: block;
  margin-bottom: 10rpx;
}

.hc-input {
  height: 76rpx;
  padding: 0 20rpx;
  border: 2rpx solid var(--border);
  border-radius: 18rpx;
  background: rgba(255, 255, 255, 0.72);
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
  color: var(--primary);
  font-weight: 800;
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
  margin-top: 18rpx;
  color: var(--text);
  font-weight: 700;
  text-align: left;
}

.hc-toggle .line-icon {
  color: var(--text-secondary);
  flex-shrink: 0;
}

.hc-toggle--on .line-icon {
  color: var(--primary);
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

.hc-field__label-row .line-icon {
  color: var(--text-secondary);
  flex-shrink: 0;
}

.hc-field__label-row .hc-field__label {
  margin-bottom: 0;
}

.hc-error {
  display: block;
  margin: 18rpx 0;
  color: var(--danger);
  font-size: 23rpx;
}

.hc-sheet-content .hc-chip::after {
  border: 0;
}

.hc-chips--five {
  grid-template-columns: repeat(5, minmax(0, 1fr));
}

.hc-chips--three {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.hc-sheet-content .hc-field {
  margin-top: 20rpx;
  padding-top: 20rpx;
  border-top: 2rpx solid var(--border);
}

.hc-sheet-content .hc-field--first {
  margin-top: 0;
  padding-top: 0;
  border-top: 0;
}

.hc-sheet-content .hc-field--split {
  gap: 14rpx;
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
  box-shadow: inset 0 0 0 2rpx var(--hc-selected-glow);
}

.hc-sheet-content .hc-input {
  width: 100%;
  background: var(--paper-warm);
  box-sizing: border-box;
}

.hc-sheet-actions {
  margin-top: 24rpx;
  padding-top: 16rpx;
  border-top: 2rpx solid var(--border);
}

.hc-sheet-actions .hc-error {
  margin: 0 0 12rpx;
}

.hc-sheet-content .hc-grid {
  margin-top: 0;
}

.hc-symptom-summary {
  margin-top: 24rpx;
  padding-top: 20rpx;
  border-top: 2rpx solid var(--border);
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
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.5;
  margin-top: 12rpx;
}

.hc-inline-switch {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 20rpx;
  padding-top: 20rpx;
  border-top: 2rpx solid var(--border);
}

.hc-inline-switch__row {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.hc-inline-switch__value {
  color: var(--text);
  font-size: 23rpx;
  font-weight: 700;
}
</style>
