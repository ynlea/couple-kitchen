<template>
  <page-shell show-back :back-fallback-url="TOOLBOX_ROUTE">
    <view class="hc-page">
      <view class="hc-hero journal-card">
        <view class="washi-strip" />
        <view class="hc-hero__copy">
          <text class="hc-hero__title">健康周期</text>
          <text class="hc-hero__desc">月历记录经期开始、结束和每日状态，预测仅作日常参考。</text>
        </view>
        <view class="hc-hero__icon">
          <line-icon name="period-tracker" size="86rpx" />
        </view>
      </view>

      <view class="hc-calendar journal-card">
        <view class="washi-strip" />
        <view class="hc-calendar__toolbar">
          <button class="hc-icon-btn" @tap="changeMonth(-1)">
            <line-icon name="arrow-left" size="38rpx" />
          </button>
          <view class="hc-calendar__title">
            <text class="hc-calendar__month">{{ monthTitle }}</text>
            <text class="hc-calendar__sub">{{ selectedDateLabel }}</text>
          </view>
          <button class="hc-icon-btn" @tap="changeMonth(1)">
            <line-icon name="arrow-right" size="38rpx" />
          </button>
        </view>

        <view class="hc-calendar__quick">
          <button class="hc-soft-btn" @tap="goToday">
            <line-icon name="calendar-date" size="30rpx" />
            <text>今天</text>
          </button>
          <button :class="['hc-soft-btn', { 'hc-soft-btn--active': secondaryView === 'trends' }]" @tap="toggleSecondary('trends')">
            <line-icon name="clock" size="30rpx" />
            <text>趋势</text>
          </button>
          <button :class="['hc-soft-btn', { 'hc-soft-btn--active': secondaryView === 'settings' }]" @tap="toggleSecondary('settings')">
            <line-icon name="settings" size="30rpx" />
            <text>设置</text>
          </button>
        </view>

        <view class="hc-weekdays">
          <text v-for="weekday in weekdays" :key="weekday" class="hc-weekday">{{ weekday }}</text>
        </view>

        <view v-if="healthStore.isLoading && !healthStore.hasCalendarData" class="hc-state">
          <line-icon name="period-tracker" size="72rpx" />
          <text>正在同步月历…</text>
        </view>

        <view v-else-if="healthStore.lastError && !healthStore.hasCalendarData" class="hc-state">
          <line-icon name="info" size="72rpx" />
          <text>{{ healthStore.lastError }}</text>
          <button class="hc-primary hc-state__action" @tap="loadCalendar">重试</button>
        </view>

        <view v-else class="hc-month-grid">
          <view v-for="week in calendarWeeks" :key="week[0]?.date" class="hc-week-row">
            <button
              v-for="day in week"
              :key="day.date"
              :class="dayClass(day)"
              @tap="selectDay(day)"
            >
              <text class="hc-day__num">{{ dayNumber(day.date) }}</text>
              <text v-if="day.isToday" class="hc-day__today">今</text>
              <text v-if="day.hasDailyLog" class="hc-day__log" />
            </button>
          </view>
        </view>

        <view class="hc-legend">
          <view v-for="item in healthStore.calendar?.legend ?? fallbackLegend" :key="item.key" class="hc-legend__item">
            <text :class="['hc-legend__dot', `hc-legend__dot--${item.key}`]" />
            <text>{{ item.label }}</text>
          </view>
        </view>
      </view>

      <view class="hc-selected journal-card">
        <view class="washi-strip" />
        <view class="hc-selected__head">
          <view>
            <text class="hc-selected__date">{{ selectedDateLabel }}</text>
            <text class="hc-selected__phase">{{ selectedPhaseLabel }}</text>
          </view>
          <line-icon :name="selectedDay?.hasDailyLog ? 'check' : 'note'" size="58rpx" />
        </view>

        <button
          class="hc-primary"
          :disabled="!selectedPrimaryAction || selectedPrimaryAction.type === 'none' || healthStore.isSaving"
          @tap="submitPrimaryAction"
        >
          {{ primaryActionLabel }}
        </button>
        <text v-if="selectedPrimaryAction?.disabledReason" class="hc-selected__hint">{{ selectedPrimaryAction.disabledReason }}</text>

        <view class="hc-status">
          <view class="hc-status__row">
            <text>流量</text>
            <text>{{ flowLabel(selectedDay?.dailyLog?.flowLevel) }}</text>
          </view>
          <view class="hc-status__row">
            <text>颜色</text>
            <text>{{ colorLabel(selectedDay?.dailyLog?.flowColor) }}</text>
          </view>
          <view class="hc-status__row">
            <text>痛经</text>
            <text>{{ painLabel(selectedDay?.dailyLog?.painLevel) }}</text>
          </view>
          <view class="hc-status__row">
            <text>备注</text>
            <text>{{ selectedDay?.dailyLog?.note || '暂无' }}</text>
          </view>
        </view>

        <view class="hc-actions">
          <button class="hc-secondary" @tap="openMainRecordSheet">
            <line-icon name="plus" size="30rpx" />
            <text>记录状态</text>
          </button>
          <button class="hc-secondary" @tap="openMoreRecordSheet">
            <line-icon name="more-tools" size="30rpx" />
            <text>更多记录</text>
          </button>
        </view>
      </view>

      <view v-if="secondaryView === 'trends'" class="hc-panel journal-card">
        <view class="washi-strip" />
        <view class="hc-panel__head">
          <line-icon name="clock" size="46rpx" />
          <text>趋势摘要</text>
        </view>
        <view class="hc-grid">
          <view class="hc-metric">
            <text class="hc-metric__label">平均周期</text>
            <text class="hc-metric__value">{{ trend?.cycleTrend.averageCycleDays ?? '暂无' }}</text>
          </view>
          <view class="hc-metric">
            <text class="hc-metric__label">平均经期</text>
            <text class="hc-metric__value">{{ trend?.cycleTrend.averagePeriodDays ?? '暂无' }}</text>
          </view>
          <view class="hc-metric">
            <text class="hc-metric__label">近 30 天</text>
            <text class="hc-metric__value">{{ trend?.loggingSummary.last30Days ?? 0 }}</text>
          </view>
          <view class="hc-metric">
            <text class="hc-metric__label">痛经记录</text>
            <text class="hc-metric__value">{{ trend?.painTrend.loggedDays ?? 0 }}</text>
          </view>
        </view>
        <view class="hc-tags">
          <text v-for="item in trend?.symptomFrequency ?? []" :key="item.symptom" class="hc-tag">{{ symptomLabel(item.symptom) }} {{ item.count }}</text>
        </view>
      </view>

      <view v-if="secondaryView === 'settings'" class="hc-panel journal-card">
        <view class="washi-strip" />
        <view class="hc-panel__head">
          <line-icon name="settings" size="46rpx" />
          <text>周期设置</text>
        </view>
        <view class="hc-field">
          <text class="hc-field__label">业务时区</text>
          <input v-model="settingsForm.timezone" class="hc-input" placeholder="Asia/Shanghai" />
        </view>
        <view class="hc-field hc-field--split">
          <view>
            <text class="hc-field__label">平均周期</text>
            <input v-model="settingsForm.averageCycleDays" class="hc-input" type="number" placeholder="28" />
          </view>
          <view>
            <text class="hc-field__label">平均经期</text>
            <input v-model="settingsForm.averagePeriodDays" class="hc-input" type="number" placeholder="5" />
          </view>
        </view>
        <button :class="['hc-toggle', { 'hc-toggle--on': settingsForm.smartPredictionEnabled }]" @tap="settingsForm.smartPredictionEnabled = !settingsForm.smartPredictionEnabled">
          智能预测 {{ settingsForm.smartPredictionEnabled ? '开' : '关' }}
        </button>
        <button :class="['hc-toggle', { 'hc-toggle--on': settingsForm.periodStartEnabled }]" @tap="settingsForm.periodStartEnabled = !settingsForm.periodStartEnabled">
          经期提醒 {{ settingsForm.periodStartEnabled ? '开' : '关' }}
        </button>
        <button :class="['hc-toggle', { 'hc-toggle--on': settingsForm.dailySummaryEnabled }]" @tap="settingsForm.dailySummaryEnabled = !settingsForm.dailySummaryEnabled">
          每日记录提醒 {{ settingsForm.dailySummaryEnabled ? '开' : '关' }}
        </button>
        <text v-if="formError" class="hc-error">{{ formError }}</text>
        <button class="hc-primary" :disabled="healthStore.isSaving" @tap="submitSettings">
          {{ healthStore.isSaving ? '保存中…' : '保存设置' }}
        </button>
      </view>
    </view>

    <view v-if="recordSheetOpen" class="hc-sheet-mask" @tap="closeSheets">
      <view class="hc-sheet" @tap.stop>
        <view class="hc-sheet__handle" />
        <view class="hc-panel__head">
          <line-icon name="period-tracker" size="46rpx" />
          <text>记录状态</text>
        </view>
        <view class="hc-field">
          <text class="hc-field__label">流量</text>
          <view class="hc-chips">
            <button
              v-for="flow in flowOptions"
              :key="flow"
              :class="['hc-chip', { 'hc-chip--active': mainForm.flowLevel === flow }]"
              @tap="mainForm.flowLevel = mainForm.flowLevel === flow ? '' : flow"
            >
              {{ flowLabel(flow) }}
            </button>
          </view>
        </view>
        <view class="hc-field">
          <text class="hc-field__label">经血颜色</text>
          <view class="hc-chips">
            <button
              v-for="color in colorOptions"
              :key="color"
              :class="['hc-chip', 'hc-chip--color', { 'hc-chip--active': mainForm.flowColor === color }]"
              @tap="mainForm.flowColor = mainForm.flowColor === color ? '' : color"
            >
              <text :class="['hc-color-swatch', `hc-color-swatch--${color}`]" />
              {{ colorLabel(color) }}
            </button>
          </view>
        </view>
        <view class="hc-field">
          <text class="hc-field__label">痛经</text>
          <view class="hc-chips">
            <button
              v-for="pain in painOptions"
              :key="pain"
              :class="['hc-chip', { 'hc-chip--active': mainForm.painLevel === pain }]"
              @tap="mainForm.painLevel = mainForm.painLevel === pain ? '' : pain"
            >
              {{ painLabel(pain) }}
            </button>
          </view>
        </view>
        <view class="hc-field">
          <text class="hc-field__label">备注</text>
          <input v-model="mainForm.note" class="hc-input" placeholder="今天的状态" />
        </view>
        <text v-if="formError" class="hc-error">{{ formError }}</text>
        <button class="hc-primary" :disabled="healthStore.isSaving" @tap="saveMainRecord">
          {{ healthStore.isSaving ? '保存中…' : '保存记录' }}
        </button>
      </view>
    </view>

    <view v-if="moreSheetOpen" class="hc-sheet-mask" @tap="closeSheets">
      <view class="hc-sheet" @tap.stop>
        <view class="hc-sheet__handle" />
        <view class="hc-panel__head">
          <line-icon name="note" size="46rpx" />
          <text>更多记录</text>
        </view>
        <view class="hc-field">
          <text class="hc-field__label">心情</text>
          <view class="hc-chips">
            <button
              v-for="mood in moodOptions"
              :key="mood"
              :class="['hc-chip', { 'hc-chip--active': moreForm.mood === mood }]"
              @tap="moreForm.mood = moreForm.mood === mood ? '' : mood"
            >
              {{ moodLabel(mood) }}
            </button>
          </view>
        </view>
        <view class="hc-field">
          <text class="hc-field__label">症状</text>
          <view class="hc-chips">
            <button
              v-for="symptom in symptomOptions"
              :key="symptom"
              :class="['hc-chip', { 'hc-chip--active': moreForm.symptoms.includes(symptom) }]"
              @tap="toggleSymptom(symptom)"
            >
              {{ symptomLabel(symptom) }}
            </button>
          </view>
        </view>
        <view class="hc-field hc-field--split">
          <view>
            <text class="hc-field__label">体重 kg</text>
            <input v-model="moreForm.weight" class="hc-input" type="digit" placeholder="52.3" />
          </view>
          <view>
            <text class="hc-field__label">基础体温</text>
            <input v-model="moreForm.bbt" class="hc-input" type="digit" placeholder="36.6" />
          </view>
        </view>
        <view class="hc-field hc-field--split">
          <view>
            <text class="hc-field__label">分泌物</text>
            <input v-model="moreForm.dischargeType" class="hc-input" placeholder="可选" />
          </view>
          <view>
            <text class="hc-field__label">同房</text>
            <button :class="['hc-toggle', { 'hc-toggle--on': moreForm.sexualActivity === 'true' }]" @tap="toggleSexualActivity">
              {{ moreForm.sexualActivity === 'true' ? '已记录' : '未选择' }}
            </button>
          </view>
        </view>
        <text v-if="formError" class="hc-error">{{ formError }}</text>
        <button class="hc-primary" :disabled="healthStore.isSaving" @tap="saveMoreRecord">
          {{ healthStore.isSaving ? '保存中…' : '保存更多' }}
        </button>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, reactive, ref, watch } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { TOOLBOX_ROUTE } from '../../constants/navigation'
import { formatHealthDate, useHealthCycleStore } from '../../stores/health-cycle'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import type {
  HealthCycleCalendarDay,
  HealthCycleCalendarPhase,
  HealthCycleFlowColor,
  HealthCycleFlowLevel,
  HealthCyclePainLevel,
  UpsertHealthCycleDailyLogRequest
} from '../../services/health-cycle'

type SecondaryView = 'none' | 'trends' | 'settings'

const weekdays = ['一', '二', '三', '四', '五', '六', '日']
const fallbackLegend: Array<{ key: HealthCycleCalendarPhase; label: string; colorToken: string }> = [
  { key: 'period', label: '月经期', colorToken: 'period' },
  { key: 'predicted_period', label: '预测经期', colorToken: 'predictedPeriod' },
  { key: 'fertile_window', label: '排卵期', colorToken: 'fertileWindow' },
  { key: 'ovulation', label: '排卵日', colorToken: 'ovulation' },
  { key: 'ordinary_reference', label: '普通日', colorToken: 'ordinaryReference' }
]

const healthStore = useHealthCycleStore()
const todayValue = toDateOnly(new Date())
const selectedDate = ref(todayValue)
const calendarMonth = ref(toMonthStart(todayValue))
const secondaryView = ref<SecondaryView>('none')
const recordSheetOpen = ref(false)
const moreSheetOpen = ref(false)
const formError = ref('')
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
const monthTitle = computed(() => {
  const date = parseDateOnly(calendarMonth.value)
  return `${date.getFullYear()}年${date.getMonth() + 1}月`
})
const calendarWeeks = computed(() => {
  const days = healthStore.calendarDays
  const weeks: HealthCycleCalendarDay[][] = []
  for (let index = 0; index < days.length; index += 7) {
    weeks.push(days.slice(index, index + 7))
  }
  return weeks
})
const selectedDay = computed(() => healthStore.calendarDays.find(day => day.date === selectedDate.value) ?? null)
const selectedPrimaryAction = computed(() => selectedDay.value?.primaryAction ?? null)
const selectedDateLabel = computed(() => formatHealthDate(selectedDate.value))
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

watch(() => healthStore.settings, settings => {
  if (!settings) return
  Object.assign(settingsForm, {
    timezone: settings.timezone,
    averageCycleDays: String(settings.averageCycleDays),
    averagePeriodDays: String(settings.averagePeriodDays),
    smartPredictionEnabled: settings.smartPredictionEnabled,
    periodStartEnabled: settings.reminders.periodStartEnabled,
    dailySummaryEnabled: settings.reminders.dailySummaryEnabled
  })
})

useDidShow(() => {
  void loadCalendar()
})

async function loadCalendar () {
  const allowed = await ensureMainPageAccess()
  if (!allowed) return
  const range = getVisibleCalendarRange(calendarMonth.value)
  try {
    await healthStore.bootstrapCalendar({
      startDate: range.startDate,
      endDate: range.endDate,
      selectedDate: selectedDate.value
    })
  } catch {
    return
  }
}

function changeMonth (delta: number) {
  const nextMonth = addMonths(calendarMonth.value, delta)
  calendarMonth.value = nextMonth
  selectedDate.value = clampSelectedDateToMonth(selectedDate.value, nextMonth)
  void loadCalendar()
}

function goToday () {
  selectedDate.value = todayValue
  calendarMonth.value = toMonthStart(todayValue)
  void loadCalendar()
}

function selectDay (day: HealthCycleCalendarDay) {
  selectedDate.value = day.date
  if (!day.inCurrentMonth) {
    calendarMonth.value = toMonthStart(day.date)
    void loadCalendar()
  }
}

function toggleSecondary (view: SecondaryView) {
  secondaryView.value = secondaryView.value === view ? 'none' : view
}

async function submitPrimaryAction () {
  const action = selectedPrimaryAction.value
  if (!action || action.type === 'none') {
    if (action?.disabledReason) {
      Taro.showToast({ title: action.disabledReason, icon: 'none' })
    }
    return
  }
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
    Taro.showToast({ title: '已更新', icon: 'success' })
  } catch (error) {
    Taro.showToast({ title: getErrorMessage(error), icon: 'none' })
  }
}

function openMainRecordSheet () {
  formError.value = ''
  const log = selectedDay.value?.dailyLog
  Object.assign(mainForm, {
    flowLevel: log?.flowLevel ?? '',
    flowColor: log?.flowColor ?? '',
    painLevel: log?.painLevel ?? '',
    note: log?.note ?? ''
  })
  recordSheetOpen.value = true
}

function openMoreRecordSheet () {
  formError.value = ''
  const log = selectedDay.value?.dailyLog
  Object.assign(moreForm, {
    mood: log?.mood ?? '',
    symptoms: [...(log?.symptoms ?? [])],
    weight: log?.weight === null || log?.weight === undefined ? '' : String(log.weight),
    dischargeType: log?.dischargeType ?? '',
    sexualActivity: log?.sexualActivity === null || log?.sexualActivity === undefined ? '' : String(log.sexualActivity) as 'true' | 'false',
    bbt: log?.bbt === null || log?.bbt === undefined ? '' : String(log.bbt)
  })
  moreSheetOpen.value = true
}

function closeSheets () {
  recordSheetOpen.value = false
  moreSheetOpen.value = false
}

async function saveMainRecord () {
  formError.value = ''
  try {
    await healthStore.saveDailyState(selectedDate.value, {
      ...preservedMorePayload(),
      flowLevel: mainForm.flowLevel || undefined,
      flowColor: mainForm.flowColor || undefined,
      painLevel: mainForm.painLevel || undefined,
      note: mainForm.note.trim() || undefined
    })
    closeSheets()
    Taro.showToast({ title: '已记录', icon: 'success' })
  } catch (error) {
    formError.value = getErrorMessage(error)
  }
}

async function saveMoreRecord () {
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
    closeSheets()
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

function toggleSexualActivity () {
  moreForm.sexualActivity = moreForm.sexualActivity === 'true' ? '' : 'true'
}

async function submitSettings () {
  formError.value = ''
  try {
    await healthStore.updateSettings({
      timezone: settingsForm.timezone.trim() || 'Asia/Shanghai',
      averageCycleDays: parseRequiredNumber(settingsForm.averageCycleDays, '平均周期'),
      averagePeriodDays: parseRequiredNumber(settingsForm.averagePeriodDays, '平均经期'),
      smartPredictionEnabled: settingsForm.smartPredictionEnabled,
      reminders: {
        periodStartEnabled: settingsForm.periodStartEnabled,
        dailySummaryEnabled: settingsForm.dailySummaryEnabled
      }
    })
    Taro.showToast({ title: '已保存', icon: 'success' })
  } catch (error) {
    formError.value = getErrorMessage(error)
  }
}

function dayClass (day: HealthCycleCalendarDay) {
  return [
    'hc-day',
    `hc-day--${day.phase}`,
    {
      'hc-day--muted': !day.inCurrentMonth,
      'hc-day--selected': day.date === selectedDate.value,
      'hc-day--today': day.isToday,
      'hc-day--logged': day.hasDailyLog
    }
  ]
}

function dayNumber (value: string) {
  return String(parseDateOnly(value).getDate())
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
</script>

<style lang="scss">
.hc-page {
  display: flex;
  flex-direction: column;
  gap: 24rpx;
  padding: 28rpx 32rpx 56rpx;
}

.hc-hero,
.hc-calendar,
.hc-selected,
.hc-panel {
  position: relative;
  padding: 30rpx;
}

.hc-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24rpx;
}

.hc-hero__copy {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 10rpx;
}

.hc-hero__title {
  color: var(--text);
  font-size: 40rpx;
  font-weight: 800;
}

.hc-hero__desc {
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.5;
}

.hc-hero__icon {
  display: flex;
  width: 104rpx;
  height: 104rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  color: var(--primary);
}

.hc-calendar__toolbar,
.hc-calendar__quick,
.hc-selected__head,
.hc-panel__head,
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

.hc-calendar__title {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
}

.hc-calendar__month,
.hc-selected__date {
  color: var(--text);
  font-size: 32rpx;
  font-weight: 800;
}

.hc-calendar__sub,
.hc-selected__phase,
.hc-selected__hint {
  color: var(--text-secondary);
  font-size: 23rpx;
}

.hc-icon-btn {
  display: flex;
  width: 72rpx;
  height: 72rpx;
  align-items: center;
  justify-content: center;
  border: 2rpx solid var(--border);
  border-radius: 18rpx;
  background: rgba(255, 255, 255, 0.72);
  color: var(--primary);
}

.hc-calendar__quick {
  gap: 12rpx;
  margin-top: 22rpx;
}

.hc-soft-btn,
.hc-secondary {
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
  background: rgba(216, 93, 133, 0.14);
  color: var(--primary);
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
  flex-direction: column;
  gap: 8rpx;
  margin-top: 12rpx;
}

.hc-week-row {
  gap: 8rpx;
}

.hc-day {
  position: relative;
  display: flex;
  height: 74rpx;
  align-items: center;
  justify-content: center;
  border: 2rpx solid transparent;
  border-radius: 18rpx;
  background: rgba(255, 255, 255, 0.66);
  color: var(--text);
}

.hc-day--period {
  background: rgba(216, 93, 133, 0.22);
}

.hc-day--predicted_period {
  background: rgba(216, 93, 133, 0.1);
  border-color: rgba(216, 93, 133, 0.24);
}

.hc-day--fertile_window {
  background: rgba(247, 176, 86, 0.18);
}

.hc-day--ovulation {
  background: rgba(247, 176, 86, 0.28);
  border-color: rgba(197, 121, 40, 0.28);
}

.hc-day--ordinary_reference {
  background: rgba(123, 178, 118, 0.18);
}

.hc-day--muted {
  opacity: 0.48;
}

.hc-day--selected {
  border-color: var(--primary);
  box-shadow: 0 0 0 4rpx rgba(216, 93, 133, 0.12);
}

.hc-day__num {
  color: inherit;
  font-size: 25rpx;
  font-weight: 800;
}

.hc-day__today {
  position: absolute;
  top: 6rpx;
  right: 8rpx;
  color: var(--primary);
  font-size: 18rpx;
  font-weight: 800;
}

.hc-day__log {
  position: absolute;
  bottom: 8rpx;
  width: 10rpx;
  height: 10rpx;
  border-radius: 999rpx;
  background: var(--primary);
}

.hc-legend,
.hc-chips,
.hc-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.hc-legend {
  margin-top: 22rpx;
}

.hc-legend__item {
  display: flex;
  align-items: center;
  gap: 8rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.hc-legend__dot {
  width: 18rpx;
  height: 18rpx;
  border-radius: 999rpx;
}

.hc-legend__dot--period { background: #d85d85; }
.hc-legend__dot--predicted_period { background: #f1a2bb; }
.hc-legend__dot--fertile_window { background: #f0c777; }
.hc-legend__dot--ovulation { background: #c57928; }
.hc-legend__dot--ordinary_reference { background: #7bb276; }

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
  margin-top: 24rpx;
}

.hc-selected__hint {
  display: block;
  margin-top: 12rpx;
  line-height: 1.45;
}

.hc-status {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  margin-top: 24rpx;
  padding: 20rpx;
  border: 2rpx dashed var(--border);
  border-radius: 18rpx;
  background: rgba(255, 255, 255, 0.48);
}

.hc-status__row {
  gap: 18rpx;
  color: var(--text-secondary);
  font-size: 24rpx;
}

.hc-status__row text:last-child {
  min-width: 0;
  color: var(--text);
  text-align: right;
}

.hc-actions {
  gap: 16rpx;
  margin-top: 22rpx;
}

.hc-actions .hc-secondary {
  flex: 1;
}

.hc-panel__head {
  gap: 12rpx;
  color: var(--text);
  font-size: 30rpx;
  font-weight: 800;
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
  background: rgba(216, 93, 133, 0.16);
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
  width: 100%;
  margin-top: 18rpx;
  text-align: left;
}

.hc-error {
  display: block;
  margin: 18rpx 0;
  color: #c84a72;
  font-size: 23rpx;
}

.hc-sheet-mask {
  position: fixed;
  inset: 0;
  z-index: 20;
  display: flex;
  align-items: flex-end;
  background: rgba(39, 33, 38, 0.32);
}

.hc-sheet {
  width: 100%;
  max-height: 82vh;
  overflow-y: auto;
  padding: 22rpx 32rpx 48rpx;
  border-radius: 28rpx 28rpx 0 0;
  background: var(--surface);
  box-shadow: 0 -12rpx 30rpx rgba(78, 54, 67, 0.16);
}

.hc-sheet__handle {
  width: 88rpx;
  height: 8rpx;
  margin: 0 auto 24rpx;
  border-radius: 999rpx;
  background: var(--border);
}
</style>
