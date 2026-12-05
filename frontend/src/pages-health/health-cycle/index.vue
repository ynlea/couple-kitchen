<template>
  <page-shell show-back back-title="健康周期" :back-fallback-url="DISCOVER_ROUTE">
    <view class="hc-page">
      <!-- 顶部柔雾渐变周期横幅：手绘阶段插画 + 衬线大数字 + 独立趋势/设置页入口 -->
      <view class="hc-hero">
        <view class="hc-hero__orb hc-hero__orb--left" />
        <view class="hc-hero__orb hc-hero__orb--right" />
        <view class="hc-hero__body">
          <view class="hc-hero__emblem">
            <health-cycle-icon :name="heroPhaseIcon" size="56rpx" />
          </view>

          <view class="hc-hero__copy">
            <view class="hc-hero__kicker">
              <text :class="['hc-hero__badge', `hc-hero__badge--${heroSummary.statusKey}`]">{{ heroStatusLabel }}</text>
              <text v-if="heroSummary.statusKey !== 'empty'" class="hc-hero__cycle-meta">
                周期 {{ heroSummary.averageCycleDays }}天 · 经期 {{ heroSummary.averagePeriodDays }}天
              </text>
            </view>
            <view class="hc-hero__metric">
              <text v-if="heroDisplay.prefix" class="hc-hero__label">{{ heroDisplay.prefix }}</text>
              <text class="hc-hero__num">{{ heroDisplay.highlight }}</text>
              <text v-if="heroDisplay.suffix" class="hc-hero__label">{{ heroDisplay.suffix }}</text>
            </view>
            <text class="hc-hero__caption">{{ heroDisplay.caption }}</text>
          </view>

          <view class="hc-hero__tools">
            <button class="hc-tool-pill" @tap="openTrendsPage">
              <health-cycle-icon name="hc-trend-cycle" size="24rpx" />
              <text>趋势</text>
            </button>
            <button class="hc-tool-pill" @tap="openSettingsPage">
              <health-cycle-icon name="hc-settings-smart" size="24rpx" />
              <text>设置</text>
            </button>
          </view>
        </view>
      </view>

      <!-- 中央手账月历卡：大号圆角方格 + 无限循环翻月 + 始末与选中反馈 -->
      <view class="hc-calendar journal-card">
        <view class="washi-strip" />
        <view class="hc-calendar__toolbar">
          <view class="hc-calendar__nav">
            <button class="hc-icon-btn" aria-label="上个月" @tap="stepMonth(-1)">
              <line-icon name="arrow-left" size="34rpx" />
            </button>
            <picker class="hc-calendar__picker" mode="date" fields="month" :value="displayMonth" @change="handleMonthPickerChange">
              <view class="hc-calendar__month-row">
                <text class="hc-calendar__month">{{ monthTitle }}</text>
                <line-icon name="calendar-date" size="22rpx" />
              </view>
            </picker>
            <button class="hc-icon-btn" aria-label="下个月" @tap="stepMonth(1)">
              <line-icon class="hc-icon--mirror" name="arrow-left" size="34rpx" />
            </button>
          </view>

          <button :class="['hc-today-pill', { 'hc-today-pill--active': !isViewingToday }]" @tap="goToday">
            <text>{{ isViewingToday ? `今日 · ${shortTodayLabel}` : '回到今天' }}</text>
          </button>
        </view>

        <view v-if="healthStore.lastError && !currentCalendar" class="hc-state">
          <health-cycle-icon name="hc-record-status" size="64rpx" />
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

      <!-- 底部伴随手账卡：自适应填满剩余空间 -->
      <view :class="['hc-dock', 'journal-card', { 'hc-dock--pulse': selectionPulse }]">
        <view class="washi-strip" />
        <view class="hc-dock__top">
          <view class="hc-dock__info">
            <view class="hc-dock__date-row">
              <text class="hc-dock__date">{{ selectedShortDate }}</text>
              <text class="hc-dock__relative">{{ selectedRelativeLabel }}</text>
              <text class="hc-dock__phase">{{ selectedPhaseCompact }}</text>
            </view>
            <text class="hc-dock__hint">{{ selectedDockHint }}</text>
          </view>

          <button
            :class="['hc-pill-cta', primaryActionToneClass]"
            :disabled="healthStore.isSaving || !selectedPrimaryAction"
            @tap="submitPrimaryAction"
          >
            <text>{{ primaryActionCompactLabel }}</text>
          </button>
        </view>

        <view class="hc-tiles">
          <view
            :class="['hc-tile', { 'hc-tile--filled': Boolean(selectedDay?.dailyLog?.flowLevel) }]"
            @tap="openSheet('record')"
          >
            <health-cycle-icon name="hc-flow-level" size="28rpx" />
            <text class="hc-tile__label">流量</text>
            <text class="hc-tile__val">{{ shortFlowLabel(selectedDay?.dailyLog?.flowLevel) }}</text>
          </view>
          <view
            :class="['hc-tile', { 'hc-tile--filled': Boolean(selectedDay?.dailyLog?.flowColor) }]"
            @tap="openSheet('record')"
          >
            <health-cycle-icon name="hc-flow-color" size="28rpx" />
            <text class="hc-tile__label">颜色</text>
            <text class="hc-tile__val">{{ shortColorLabel(selectedDay?.dailyLog?.flowColor) }}</text>
          </view>
          <view
            :class="['hc-tile', { 'hc-tile--filled': Boolean(selectedDay?.dailyLog?.painLevel) }]"
            @tap="openSheet('record')"
          >
            <health-cycle-icon name="hc-pain" size="28rpx" />
            <text class="hc-tile__label">痛经</text>
            <text class="hc-tile__val">{{ shortPainLabel(selectedDay?.dailyLog?.painLevel) }}</text>
          </view>
          <view
            :class="['hc-tile', { 'hc-tile--filled': Boolean(selectedDay?.dailyLog?.mood) }]"
            @tap="openSheet('more')"
          >
            <health-cycle-icon name="hc-mood" size="28rpx" />
            <text class="hc-tile__label">心情</text>
            <text class="hc-tile__val">{{ selectedDay?.dailyLog?.mood ? moodLabel(selectedDay.dailyLog.mood) : '待记' }}</text>
          </view>
        </view>

        <scroll-view v-if="selectedExtraChips.length" class="hc-extra-scroll" :scroll-x="true" :show-scrollbar="false">
          <view class="hc-extra-strip">
            <text v-for="chip in selectedExtraChips" :key="chip" class="hc-extra-chip">{{ chip }}</text>
          </view>
        </scroll-view>
        <view v-else class="hc-note-bar" @tap="openSheet('record')">
          <health-cycle-icon name="hc-note" size="24rpx" />
          <text class="hc-note-bar__text">{{ selectedDay?.dailyLog?.note || '写一句今日小记，或点下方补充症状与体温…' }}</text>
        </view>

        <view class="hc-dock__actions">
          <button class="hc-record-btn hc-record-btn--main" :disabled="isOpeningSheet" @tap="openSheet('record')">
            <health-cycle-icon name="hc-record-status" size="28rpx" />
            <text>记录状态</text>
            <view v-if="hasMainLog" class="hc-record-btn__dot" />
          </button>
          <button class="hc-record-btn" :disabled="isOpeningSheet" @tap="openSheet('more')">
            <health-cycle-icon name="hc-more-record" size="28rpx" />
            <text>更多记录</text>
            <view v-if="hasMoreLog" class="hc-record-btn__dot" />
          </button>
        </view>
      </view>
    </view>

    <!-- 统一全局弹窗：主记录采用底部悬浮卡，更多记录采用贴底自适应抽屉 -->
    <template #floating>
      <app-bottom-sheet
        :open="activeSheet !== 'none'"
        :title="activeSheetTitle"
        :description="activeSheetDescription"
        :variant="activeSheetVariant"
        :content-key="activeSheet"
        :busy="healthStore.isSaving"
        @close="requestCloseActiveSheet"
      >
        <template #icon>
          <health-cycle-icon
            v-if="activeSheetIcon"
            :name="activeSheetIcon"
            size="40rpx"
          />
        </template>

        <view v-if="activeSheet === 'record'" class="hc-sheet-body">
          <view class="hc-sheet-group">
            <view class="hc-field__label-row">
              <health-cycle-icon name="hc-flow-level" size="26rpx" />
              <text class="hc-field__label">流量</text>
            </view>
            <view class="hc-chips hc-chips--five">
              <button
                v-for="flow in flowOptions"
                :key="flow"
                :class="['hc-chip', { 'hc-chip--active': mainForm.flowLevel === flow }]"
                @tap="toggleMainFlow(flow)"
              >
                {{ flowLabel(flow) }}
              </button>
            </view>
          </view>

          <view class="hc-sheet-group">
            <view class="hc-field__label-row">
              <health-cycle-icon name="hc-flow-color" size="26rpx" />
              <text class="hc-field__label">经血颜色</text>
            </view>
            <view class="hc-chips hc-chips--five">
              <button
                v-for="color in colorOptions"
                :key="color"
                :class="['hc-chip', 'hc-chip--color', { 'hc-chip--active': mainForm.flowColor === color }]"
                @tap="toggleMainColor(color)"
              >
                <text :class="['hc-color-swatch', `hc-color-swatch--${color}`]" />
                {{ colorLabel(color) }}
              </button>
            </view>
          </view>

          <view class="hc-sheet-group">
            <view class="hc-field__label-row">
              <health-cycle-icon name="hc-pain" size="26rpx" />
              <text class="hc-field__label">痛经程度</text>
            </view>
            <view class="hc-chips hc-chips--five">
              <button
                v-for="pain in painOptions"
                :key="pain"
                :class="['hc-chip', { 'hc-chip--active': mainForm.painLevel === pain }]"
                @tap="toggleMainPain(pain)"
              >
                {{ painLabel(pain) }}
              </button>
            </view>
          </view>

          <view class="hc-sheet-group">
            <view class="hc-field__label-row">
              <health-cycle-icon name="hc-note" size="26rpx" />
              <text class="hc-field__label">今日备注</text>
            </view>
            <input v-model="mainForm.note" class="hc-input" placeholder="记一句今天的感受或小事…" />
          </view>
        </view>

        <view v-else-if="activeSheet === 'more'" class="hc-sheet-body">
          <view class="hc-sheet-group">
            <view class="hc-field__label-row">
              <health-cycle-icon name="hc-mood" size="26rpx" />
              <text class="hc-field__label">心情</text>
            </view>
            <view class="hc-chips hc-chips--four">
              <button
                v-for="mood in moodOptions"
                :key="mood"
                :class="['hc-chip', { 'hc-chip--active': moreForm.mood === mood }]"
                @tap="toggleMoreMood(mood)"
              >
                {{ moodLabel(mood) }}
              </button>
            </view>
          </view>

          <view class="hc-sheet-group">
            <view class="hc-field__label-row">
              <health-cycle-icon name="hc-symptom" size="26rpx" />
              <text class="hc-field__label">身体症状（可多选）</text>
            </view>
            <view class="hc-chips hc-chips--three">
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

          <view class="hc-sheet-group hc-sheet-group--split">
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

          <view class="hc-sheet-group">
            <view class="hc-field__label-row">
              <health-cycle-icon name="hc-discharge" size="26rpx" />
              <text class="hc-field__label">分泌物</text>
            </view>
            <view class="hc-chips hc-chips--three">
              <button
                v-for="discharge in dischargeOptions"
                :key="discharge"
                :class="['hc-chip', { 'hc-chip--active': moreForm.dischargeType === discharge }]"
                @tap="toggleDischarge(discharge)"
              >
                {{ dischargeLabel(discharge) }}
              </button>
            </view>
          </view>

          <view class="hc-sheet-group hc-sheet-switch-row">
            <view class="hc-sheet-switch-copy">
              <view class="hc-field__label-row">
                <health-cycle-icon name="hc-sexual-activity" size="26rpx" />
                <text class="hc-field__label">同房记录</text>
              </view>
              <text class="hc-sheet-switch-sub">{{ moreForm.sexualActivity === 'true' ? '已标记当天记录' : '开启后将标记在当日状态中' }}</text>
            </view>
            <switch
              :color="themeStore.chrome.switchOn"
              :checked="moreForm.sexualActivity === 'true'"
              @change="handleSexualActivityChange"
            />
          </view>
        </view>

        <template #footer>
          <text v-if="formError" class="hc-error">{{ formError }}</text>
          <button
            class="hc-primary"
            :disabled="healthStore.isSaving"
            @tap="activeSheet === 'record' ? saveMainRecord() : saveMoreRecord()"
          >
            <line-icon name="check" size="30rpx" />
            <text>{{ healthStore.isSaving ? '保存中…' : activeSheet === 'record' ? '保存当日状态' : '保存更多记录' }}</text>
          </button>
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
import CycleCalendar from './components/cycle-calendar.vue'
import HealthCycleIcon from './components/health-cycle-icon.vue'
import type { HealthCycleIconName } from './health-cycle-icons'
import {
  DISCOVER_ROUTE,
  HEALTH_CYCLE_SETTINGS_ROUTE,
  HEALTH_CYCLE_TRENDS_ROUTE
} from '../../constants/navigation'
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
  UpsertHealthCycleDailyLogRequest
} from '../../services/health-cycle'

type HealthCycleSheet = 'none' | 'record' | 'more'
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

const currentCalendar = computed(() => healthStore.getCachedCalendar(getCalendarQueryForMonth(calendarMonth.value)))
const businessToday = computed(() => currentCalendar.value?.today || healthStore.today || todayValue)
const shortTodayLabel = computed(() => formatHealthDate(businessToday.value))
const isViewingToday = computed(() => selectedDate.value === businessToday.value && calendarMonth.value === toMonthStart(businessToday.value))

const heroSummary = computed<HealthCycleCalendarSummary>(() => {
  const fromCalendar = currentCalendar.value?.summary ?? healthStore.calendar?.summary
  if (fromCalendar) return fromCalendar
  return {
    statusKey: 'empty',
    headline: '记录第一次经期',
    subtext: '点选日历日期开启周期预测',
    nextPeriodStart: null,
    daysUntilNextPeriod: null,
    delayedDays: null,
    currentPeriodDay: null,
    averageCycleDays: healthStore.settings?.averageCycleDays ?? 28,
    averagePeriodDays: healthStore.settings?.averagePeriodDays ?? 5
  }
})

const heroPhaseIcon = computed<HealthCycleIconName>(() => {
  const key = heroSummary.value.statusKey
  if (key === 'menstrual') return 'hc-phase-period'
  if (key === 'predicted_period' || key === 'delayed') return 'hc-phase-predicted'
  if (key === 'ovulation') return 'hc-phase-ovulation'
  if (key === 'fertile_window') return 'hc-phase-fertile'
  return 'hc-cycle-complete'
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
    empty: '周期手账'
  }
  return map[heroSummary.value.statusKey]
})

const heroDisplay = computed(() => {
  const summary = heroSummary.value
  const nextDateText = summary.nextPeriodStart ? formatHealthDate(summary.nextPeriodStart) : ''

  if (summary.statusKey === 'menstrual' && summary.currentPeriodDay) {
    return {
      prefix: '经期第',
      highlight: String(summary.currentPeriodDay),
      suffix: '天',
      caption: summary.subtext
    }
  }
  if (summary.statusKey === 'delayed' && summary.delayedDays) {
    return {
      prefix: '已推迟',
      highlight: String(summary.delayedDays),
      suffix: '天',
      caption: nextDateText ? `原预计 ${nextDateText} · 来了记得记一笔` : summary.subtext
    }
  }
  if (summary.statusKey === 'predicted_period') {
    return {
      prefix: '预计',
      highlight: '今日',
      suffix: '开始',
      caption: `平均经期 ${summary.averagePeriodDays} 天 · 记得提前准备`
    }
  }
  if (summary.statusKey === 'ovulation') {
    return {
      prefix: '今日',
      highlight: '排卵日',
      suffix: '',
      caption: summary.daysUntilNextPeriod !== null
        ? `距下次经期还有 ${summary.daysUntilNextPeriod} 天`
        : summary.subtext
    }
  }
  if (summary.statusKey !== 'empty' && summary.daysUntilNextPeriod !== null) {
    return {
      prefix: '距下次经期',
      highlight: String(summary.daysUntilNextPeriod),
      suffix: '天',
      caption: nextDateText ? `预计 ${nextDateText} 开始 · 温柔照顾自己` : summary.subtext
    }
  }
  return {
    prefix: '记录',
    highlight: '第一次',
    suffix: '经期',
    caption: '选中日期后点下方按钮即可开启预测'
  }
})

const activeSheetTitle = computed(() => ({
  none: '',
  record: '记录当日状态',
  more: '更多身体记录'
})[activeSheet.value])

const activeSheetDescription = computed(() => (activeSheet.value === 'none' ? '' : selectedDateContext.value))

const activeSheetVariant = computed(() => (activeSheet.value === 'record' ? 'floating' : 'sheet'))

const activeSheetIcon = computed<HealthCycleIconName | undefined>(() => ({
  none: undefined,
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
const selectedShortDate = computed(() => formatHealthDate(selectedDate.value))

const selectedRelativeLabel = computed(() => {
  const offset = dateOnlyEpochDay(selectedDate.value) - dateOnlyEpochDay(businessToday.value)
  if (offset === 0) return '今天'
  if (offset === -1) return '昨天'
  if (offset === 1) return '明天'
  return offset < 0 ? `${Math.abs(offset)}天前` : `${offset}天后`
})

const selectedPeriodBoundaryLabel = computed(() => {
  if (!selectedDay.value) return ''
  const labels: string[] = []
  if (isPeriodStart(selectedDay.value)) labels.push('经期第一天')
  if (isPeriodEnd(selectedDay.value)) labels.push('经期最后一天')
  return labels.join(' · ')
})

const selectedPhaseCompact = computed(() => {
  const cyclePhase = selectedDay.value?.cyclePhase
  if (cyclePhase) {
    if ((cyclePhase.key === 'menstrual' || cyclePhase.key === 'predicted_period') && cyclePhase.cycleDay) {
      return `${cyclePhase.label} 第${cyclePhase.cycleDay}天`
    }
    return cyclePhase.label
  }
  return phaseLabel(selectedDay.value?.phase)
})

const selectedDockHint = computed(() => {
  if (selectedPeriodBoundaryLabel.value) {
    if (selectedPrimaryAction.value?.type === 'delete_period') {
      return `${selectedPeriodBoundaryLabel.value} · 点右侧可取消记录`
    }
    return selectedPeriodBoundaryLabel.value
  }
  return selectedDay.value?.cyclePhase?.description || '普通参考日，点下方四格可随时记录体感'
})

const primaryActionCompactLabel = computed(() => {
  if (!selectedPrimaryAction.value) return '加载中'
  if (healthStore.isSaving) return '保存中…'
  if (selectedPrimaryAction.value.type === 'delete_period') return '取消经期'
  if (selectedPrimaryAction.value.type === 'none') {
    if (selectedPrimaryAction.value.label === '已是经期最后一天') return '经期末日'
    return selectedPrimaryAction.value.label
  }
  return selectedPrimaryAction.value.label
})

const primaryActionToneClass = computed(() => {
  const type = selectedPrimaryAction.value?.type
  if (!type || type === 'none') return 'hc-pill-cta--muted'
  if (type === 'delete_period') return 'hc-pill-cta--danger'
  if (PERIOD_END_ACTION_TYPES.includes(type)) return 'hc-pill-cta--end'
  return ''
})

const hasMainLog = computed(() => {
  const log = selectedDay.value?.dailyLog
  return Boolean(log && (log.flowLevel || log.flowColor || log.painLevel || log.note))
})

const hasMoreLog = computed(() => {
  const log = selectedDay.value?.dailyLog
  return Boolean(log && (
    log.mood ||
    log.symptoms.length > 0 ||
    log.weight !== null ||
    log.bbt !== null ||
    log.dischargeType ||
    log.sexualActivity
  ))
})

const selectedExtraChips = computed(() => {
  const log = selectedDay.value?.dailyLog
  if (!log) return []
  const chips: string[] = []
  if (log.symptoms.length) chips.push(`症状·${log.symptoms.map(symptomLabel).join('、')}`)
  if (log.weight !== null && log.weight !== undefined) chips.push(`体重 ${log.weight}kg`)
  if (log.bbt !== null && log.bbt !== undefined) chips.push(`体温 ${log.bbt}℃`)
  if (log.dischargeType) chips.push(`分泌物·${dischargeLabel(log.dischargeType)}`)
  if (log.sexualActivity) chips.push('已记同房')
  if (log.note) chips.push(`备注：${log.note}`)
  return chips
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
  if (activeSheet.value === 'record') return mainFormSnapshot.value !== serializeMainForm()
  if (activeSheet.value === 'more') return moreFormSnapshot.value !== serializeMoreForm()
  return false
})

useDidShow(() => {
  const focusDate = healthStore.consumePendingFocusDate()
  if (focusDate) {
    const targetMonth = toMonthStart(focusDate)
    calendarMonth.value = targetMonth
    displayMonth.value = targetMonth
    selectedDate.value = focusDate
  }
  void loadCalendar()
})

function openTrendsPage () {
  triggerLightHaptic()
  Taro.navigateTo({ url: HEALTH_CYCLE_TRENDS_ROUTE })
}

function openSettingsPage () {
  triggerLightHaptic()
  Taro.navigateTo({ url: HEALTH_CYCLE_SETTINGS_ROUTE })
}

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
    }, 200)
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

function openSheet (sheet: Exclude<HealthCycleSheet, 'none'>) {
  if (isOpeningSheet.value || healthStore.isSaving) return
  triggerLightHaptic()
  isOpeningSheet.value = true
  formError.value = ''

  try {
    if (sheet === 'record') {
      populateMainForm()
      mainFormSnapshot.value = serializeMainForm()
    } else if (sheet === 'more') {
      populateMoreForm()
      moreFormSnapshot.value = serializeMoreForm()
    }
    activeSheet.value = sheet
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
  mainFormSnapshot.value = ''
  moreFormSnapshot.value = ''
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

function toggleMainFlow (flow: HealthCycleFlowLevel) {
  triggerLightHaptic()
  mainForm.flowLevel = mainForm.flowLevel === flow ? '' : flow
}

function toggleMainColor (color: HealthCycleFlowColor) {
  triggerLightHaptic()
  mainForm.flowColor = mainForm.flowColor === color ? '' : color
}

function toggleMainPain (pain: HealthCyclePainLevel) {
  triggerLightHaptic()
  mainForm.painLevel = mainForm.painLevel === pain ? '' : pain
}

function toggleMoreMood (mood: string) {
  triggerLightHaptic()
  moreForm.mood = moreForm.mood === mood ? '' : mood
}

function toggleDischarge (discharge: string) {
  triggerLightHaptic()
  moreForm.dischargeType = moreForm.dischargeType === discharge ? '' : discharge
}

function toggleSymptom (symptom: string) {
  triggerLightHaptic()
  if (moreForm.symptoms.includes(symptom)) {
    moreForm.symptoms = moreForm.symptoms.filter(item => item !== symptom)
    return
  }
  moreForm.symptoms = [...moreForm.symptoms, symptom]
}

function handleSexualActivityChange (event: SwitchChangeEvent) {
  triggerLightHaptic()
  moreForm.sexualActivity = event.detail.value ? 'true' : ''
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
  return value ? labels[value] : '普通日'
}

function flowLabel (value: HealthCycleFlowLevel | null | undefined | '') {
  if (!value) return '未记录'
  const labels: Record<HealthCycleFlowLevel, string> = {
    very_light: '极少',
    light: '少量',
    medium: '中量',
    heavy: '大量',
    very_heavy: '极多'
  }
  return labels[value]
}

function shortFlowLabel (value: HealthCycleFlowLevel | null | undefined | '') {
  return value ? flowLabel(value) : '待记'
}

function colorLabel (value: HealthCycleFlowColor | null | undefined | '') {
  if (!value) return '未记录'
  const labels: Record<HealthCycleFlowColor, string> = {
    light_red: '浅红',
    bright_red: '鲜红',
    dark_red: '深红',
    brown: '褐色',
    black: '偏黑'
  }
  return labels[value]
}

function shortColorLabel (value: HealthCycleFlowColor | null | undefined | '') {
  return value ? colorLabel(value) : '待记'
}

function painLabel (value: HealthCyclePainLevel | null | undefined | '') {
  if (!value) return '未记录'
  const labels: Record<HealthCyclePainLevel, string> = {
    none: '不痛',
    mild: '轻微',
    moderate: '较痛',
    severe: '很痛',
    extreme: '剧痛'
  }
  return labels[value]
}

function shortPainLabel (value: HealthCyclePainLevel | null | undefined | '') {
  return value ? painLabel(value) : '待记'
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
    none: '无分泌物',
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
  min-height: calc(100vh - var(--status-safe-top) - 96rpx - env(safe-area-inset-bottom));
  flex-direction: column;
  gap: 16rpx;
  padding: 10rpx 24rpx 20rpx;
  box-sizing: border-box;
}

/* 顶部丝绸柔雾周期横幅 */
.hc-hero {
  position: relative;
  overflow: hidden;
  padding: 18rpx 20rpx;
  border: 1rpx solid var(--border);
  border-radius: 30rpx;
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper-warm) 100%);
  box-shadow: var(--card-shadow);
  flex-shrink: 0;
}

.hc-hero__orb {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
}

.hc-hero__orb--left {
  top: -42rpx;
  left: -30rpx;
  width: 170rpx;
  height: 170rpx;
  background: radial-gradient(circle, var(--deco-petal) 0%, transparent 72%);
}

.hc-hero__orb--right {
  right: -36rpx;
  bottom: -48rpx;
  width: 190rpx;
  height: 190rpx;
  background: radial-gradient(circle, var(--deco-petal-soft) 0%, transparent 70%);
}

.hc-hero__body {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 14rpx;
}

.hc-hero__emblem {
  display: flex;
  width: 82rpx;
  height: 82rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 2rpx solid var(--card);
  border-radius: 24rpx;
  background: linear-gradient(145deg, var(--card), var(--paper-warm));
  box-shadow: 0 8rpx 20rpx var(--hc-selected-glow);
}

.hc-hero__copy {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 4rpx;
}

.hc-hero__kicker {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.hc-hero__badge {
  display: inline-flex;
  height: 34rpx;
  align-items: center;
  padding: 0 12rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--primary-strong);
  font-size: 19rpx;
  font-weight: 600;
  flex-shrink: 0;
}

.hc-hero__badge--menstrual,
.hc-hero__badge--delayed {
  border-color: var(--hc-period-border);
  background: var(--hc-period-bg);
}

.hc-hero__badge--ovulation,
.hc-hero__badge--fertile_window {
  border-color: var(--hc-ovulation-border);
  background: var(--hc-ovulation-bg);
  color: var(--text);
}

.hc-hero__cycle-meta {
  color: var(--text-tertiary);
  font-size: 19rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hc-hero__metric {
  display: flex;
  align-items: baseline;
  gap: 6rpx;
  margin-top: 2rpx;
}

.hc-hero__label {
  color: var(--text);
  font-size: 26rpx;
  font-weight: 600;
}

.hc-hero__num {
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 46rpx;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.hc-hero__caption {
  color: var(--text-secondary);
  font-size: 20rpx;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hc-hero__tools {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  gap: 8rpx;
}

.hc-tool-pill {
  display: flex;
  height: 48rpx;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  padding: 0 16rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 21rpx;
  font-weight: 500;
  box-shadow: var(--card-shadow-sm);
}

.hc-record-btn[disabled] {
  opacity: 0.52;
}

/* 中央大号手账月历卡片 */
.hc-calendar {
  position: relative;
  padding: 20rpx 18rpx 16rpx;
  flex-shrink: 0;
}

.hc-calendar__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  padding: 0 4rpx;
}

.hc-calendar__nav {
  display: flex;
  align-items: center;
  gap: 4rpx;
}

.hc-calendar__picker {
  flex-shrink: 0;
}

.hc-calendar__month-row {
  display: flex;
  align-items: center;
  gap: 6rpx;
  padding: 4rpx 10rpx;
  color: var(--text);
}

.hc-calendar__month {
  color: var(--text);
  font-family: var(--font-num);
  font-size: 31rpx;
  font-weight: 700;
  letter-spacing: 0.4rpx;
}

.hc-icon-btn {
  display: flex;
  width: 56rpx;
  height: 56rpx;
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

.hc-today-pill {
  display: inline-flex;
  height: 48rpx;
  align-items: center;
  justify-content: center;
  padding: 0 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper);
  color: var(--text-secondary);
  font-size: 21rpx;
  font-weight: 500;
}

.hc-today-pill--active {
  border-color: transparent;
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 600;
}

.hc-legend {
  display: grid;
  width: 100%;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6rpx;
  margin-top: 12rpx;
  padding-top: 12rpx;
  border-top: 1rpx dashed var(--border-soft);
}

.hc-legend__item {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: center;
  gap: 5rpx;
  color: var(--text-secondary);
  font-size: 19rpx;
  white-space: nowrap;
}

.hc-legend__swatch {
  display: inline-block;
  width: 18rpx;
  height: 18rpx;
  flex-shrink: 0;
  border: 1rpx solid transparent;
  border-radius: 6rpx;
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

/* 底部伴随手账卡：自适应铺满首屏剩余空间 */
.hc-dock {
  position: relative;
  display: flex;
  flex: 1;
  min-height: 318rpx;
  flex-direction: column;
  justify-content: space-between;
  gap: 12rpx;
  padding: 20rpx 22rpx 18rpx;
  transition: transform 160ms ease;
}

.hc-dock--pulse {
  transform: translateY(-2rpx);
}

.hc-dock__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14rpx;
}

.hc-dock__info {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 4rpx;
}

.hc-dock__date-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8rpx;
}

.hc-dock__date {
  color: var(--text);
  font-family: var(--font-num);
  font-size: 30rpx;
  font-weight: 700;
}

.hc-dock__relative {
  color: var(--text-tertiary);
  font-size: 21rpx;
}

.hc-dock__phase {
  display: inline-flex;
  height: 36rpx;
  align-items: center;
  padding: 0 12rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 20rpx;
  font-weight: 600;
}

.hc-dock__hint {
  color: var(--text-secondary);
  font-size: 21rpx;
  line-height: 1.35;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hc-pill-cta {
  display: inline-flex;
  min-width: 170rpx;
  height: 64rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  padding: 0 24rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 24rpx;
  font-weight: 600;
  box-shadow: var(--cta-shadow);
  white-space: nowrap;
}

.hc-pill-cta--end {
  border: 1rpx solid var(--primary-light);
  background: var(--primary-bg);
  color: var(--primary-strong);
  box-shadow: none;
}

.hc-pill-cta--danger {
  border: 1rpx solid var(--hc-period-border);
  background: var(--paper-warm);
  color: var(--danger);
  box-shadow: none;
}

.hc-pill-cta--muted {
  border: 1rpx solid var(--border-soft);
  background: var(--paper);
  color: var(--text-muted);
  box-shadow: none;
}

.hc-pill-cta[disabled] {
  opacity: 0.55;
}

.hc-tiles {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10rpx;
}

.hc-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4rpx;
  padding: 12rpx 6rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 18rpx;
  background: var(--paper);
  box-sizing: border-box;
}

.hc-tile--filled {
  border-color: var(--border);
  background: var(--primary-bg);
}

.hc-tile__label {
  color: var(--text-tertiary);
  font-size: 19rpx;
}

.hc-tile__val {
  max-width: 100%;
  overflow: hidden;
  color: var(--text);
  font-size: 22rpx;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hc-tile--filled .hc-tile__val {
  color: var(--primary-strong);
}

.hc-extra-scroll {
  width: 100%;
  white-space: nowrap;
}

.hc-extra-strip {
  display: inline-flex;
  align-items: center;
  gap: 10rpx;
  height: 46rpx;
}

.hc-extra-chip {
  display: inline-flex;
  height: 42rpx;
  align-items: center;
  padding: 0 14rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-size: 21rpx;
  white-space: nowrap;
}

.hc-note-bar {
  display: flex;
  height: 48rpx;
  align-items: center;
  gap: 10rpx;
  padding: 0 16rpx;
  border: 1rpx dashed var(--border-soft);
  border-radius: 16rpx;
  background: var(--paper);
}

.hc-note-bar__text {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 21rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hc-dock__actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
}

.hc-record-btn {
  position: relative;
  display: flex;
  width: 100%;
  height: 66rpx;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  padding: 0 14rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-control);
  background: var(--paper);
  color: var(--text-secondary);
  font-size: 23rpx;
  font-weight: 600;
  box-sizing: border-box;
}

.hc-record-btn--main {
  border-color: transparent;
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.hc-record-btn__dot {
  width: 10rpx;
  height: 10rpx;
  border-radius: 999rpx;
  background: var(--primary-strong);
}

.hc-record-btn::after {
  border: 0;
}

.hc-state {
  display: flex;
  min-height: 360rpx;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 16rpx;
  color: var(--text-secondary);
  font-size: 24rpx;
}

.hc-state__action {
  width: 220rpx;
}

/* 统一弹窗内部柔和分组卡片 */
.hc-sheet-body {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.hc-sheet-group {
  padding: 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 22rpx;
  background: var(--paper);
}

.hc-sheet-group--split {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16rpx;
}

.hc-field__label-row {
  display: flex;
  align-items: center;
  gap: 8rpx;
  margin-bottom: 14rpx;
}

.hc-field__label {
  color: var(--text);
  font-size: 24rpx;
  font-weight: 600;
}

.hc-chips {
  display: grid;
  gap: 10rpx;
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

.hc-chip {
  display: flex;
  width: 100%;
  min-height: 64rpx;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  padding: 0 8rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--card);
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 500;
  white-space: nowrap;
  box-sizing: border-box;
  transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease;
}

.hc-chip::after {
  border: 0;
}

.hc-chip--active {
  border-color: var(--primary);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
  box-shadow: 0 4rpx 12rpx var(--hc-selected-glow);
}

.hc-color-swatch {
  width: 18rpx;
  height: 18rpx;
  border-radius: 999rpx;
  border: 2rpx solid rgba(255, 255, 255, 0.85);
  flex-shrink: 0;
}

.hc-color-swatch--light_red { background: #f29aa4; }
.hc-color-swatch--bright_red { background: #e8445c; }
.hc-color-swatch--dark_red { background: #9d2235; }
.hc-color-swatch--brown { background: #8b5b3f; }
.hc-color-swatch--black { background: #2f2b2c; }

.hc-input {
  width: 100%;
  height: 76rpx;
  padding: 0 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--card);
  color: var(--text);
  font-size: 26rpx;
  box-sizing: border-box;
}

.hc-sheet-switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.hc-sheet-switch-copy {
  min-width: 0;
  flex: 1;
}

.hc-sheet-switch-copy .hc-field__label-row {
  margin-bottom: 4rpx;
}

.hc-sheet-switch-sub {
  display: block;
  color: var(--text-secondary);
  font-size: 21rpx;
}

.hc-error {
  display: block;
  margin-bottom: 12rpx;
  color: var(--danger);
  font-size: 23rpx;
}

.hc-primary {
  display: flex;
  width: 100%;
  min-height: 82rpx;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 27rpx;
  font-weight: 600;
  box-shadow: var(--cta-shadow);
}

.hc-primary[disabled] {
  opacity: 0.52;
}
</style>
