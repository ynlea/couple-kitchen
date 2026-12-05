<template>
  <view class="hc-cal">
    <view class="hc-weekdays">
      <text v-for="weekday in weekdays" :key="weekday" class="hc-weekday">{{ weekday }}</text>
    </view>

    <swiper
      class="hc-cal__swiper"
      :current="activeSlot"
      :duration="SWIPER_DURATION"
      :circular="true"
      @change="handleSwiperChange"
      @animationfinish="handleSwiperAnimationFinish"
    >
      <swiper-item v-for="(slot, slotIndex) in renderedSlots" :key="slotIndex">
        <view class="hc-month-grid">
          <view v-for="week in slot.weeks" :key="week.key" class="hc-week-row">
            <view
              v-for="cell in week.cells"
              :key="cell.date"
              :class="[
                cell.baseClass,
                {
                  'hc-day--selected': cell.date === selectedDate
                }
              ]"
              hover-class="hc-day--pressed"
              :hover-start-time="0"
              :hover-stay-time="70"
              @tap="handleCellTap(cell)"
            >
              <text class="hc-day__num">{{ cell.dayNumber }}</text>
              <text v-if="cell.marker" class="hc-day__period-marker">
                {{ cell.marker === 'both' ? '始末' : cell.marker === 'start' ? '始' : '末' }}
              </text>
              <text v-if="cell.isToday" class="hc-day__today">今</text>
              <view v-if="cell.hasDailyLog" class="hc-day__log" />
            </view>
          </view>
        </view>
      </swiper-item>
    </swiper>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { HealthCycleCalendarDay, HealthCycleCalendarPhase } from '../../../services/health-cycle'
import { triggerLightHaptic } from '../../../utils/haptics'

type SlotIndex = 0 | 1 | 2
type SwiperEvent = { detail: { current: number; source?: string } }

interface GridCell {
  date: string
  dayNumber: string
  inCurrentMonth: boolean
  isToday: boolean
  isFuture: boolean
  phase: HealthCycleCalendarPhase
  hasDailyLog: boolean
  marker: 'start' | 'end' | 'both' | null
  baseClass: Array<string | Record<string, boolean>>
}

const props = defineProps<{
  month: string
  selectedDate: string
  today: string
  getMonthDays: (month: string) => HealthCycleCalendarDay[] | null
}>()

const emit = defineEmits<{
  'select-day': [payload: { date: string; inCurrentMonth: boolean }]
  'change-month': [month: string]
  'preview-month': [month: string]
}>()

const SWIPER_DURATION = 220
const weekdays = ['一', '二', '三', '四', '五', '六', '日']

// 3 槽循环原生 swiper（显式绑定 :circular="true"，支持无限前后平滑翻月）。
const activeSlot = ref<SlotIndex>(1)
const visualSlot = ref<SlotIndex>(1)
const slotMonths = ref<[string, string, string]>([
  addMonths(props.month, -1),
  props.month,
  addMonths(props.month, 1)
])

const renderedSlots = computed(() =>
  slotMonths.value.map(month => ({
    month,
    weeks: buildMonthWeeks(month, props.getMonthDays(month), props.today)
  }))
)

watch(() => props.month, nextMonth => {
  const currentSlot = activeSlot.value
  if (slotMonths.value[currentSlot] === nextMonth) return

  const rightSlot = nextSlotIndex(currentSlot, 1)
  if (slotMonths.value[rightSlot] === nextMonth) {
    activeSlot.value = rightSlot
    return
  }

  const leftSlot = nextSlotIndex(currentSlot, -1)
  if (slotMonths.value[leftSlot] === nextMonth) {
    activeSlot.value = leftSlot
    return
  }

  // 远距离跳转：原地重填 3 槽，避免触发 swiper current 跳闪。
  const nextSlots: [string, string, string] = [...slotMonths.value] as [string, string, string]
  nextSlots[currentSlot] = nextMonth
  nextSlots[leftSlot] = addMonths(nextMonth, -1)
  nextSlots[rightSlot] = addMonths(nextMonth, 1)
  slotMonths.value = nextSlots
  visualSlot.value = currentSlot
})

function stepMonth (delta: -1 | 1) {
  triggerLightHaptic()
  const targetSlot = nextSlotIndex(activeSlot.value, delta)
  const targetMonth = slotMonths.value[targetSlot]
  const offscreenSlot = nextSlotIndex(targetSlot, delta)
  const expectedOffscreen = addMonths(targetMonth, delta)
  if (slotMonths.value[offscreenSlot] !== expectedOffscreen) {
    const updated: [string, string, string] = [...slotMonths.value] as [string, string, string]
    updated[offscreenSlot] = expectedOffscreen
    slotMonths.value = updated
  }
  activeSlot.value = targetSlot
}

function handleSwiperChange (event: SwiperEvent) {
  const nextSlot = normalizeSlot(event.detail.current)
  const prevSlot = visualSlot.value
  if (nextSlot === prevSlot) return

  const direction: -1 | 1 = ((nextSlot - prevSlot + 3) % 3) === 1 ? 1 : -1
  const nextMonth = slotMonths.value[nextSlot]
  visualSlot.value = nextSlot
  emit('preview-month', nextMonth)

  const offscreenSlot = nextSlotIndex(nextSlot, direction)
  const expectedOffscreenMonth = addMonths(nextMonth, direction)
  if (slotMonths.value[offscreenSlot] !== expectedOffscreenMonth) {
    const updated: [string, string, string] = [...slotMonths.value] as [string, string, string]
    updated[offscreenSlot] = expectedOffscreenMonth
    slotMonths.value = updated
  }
}

function handleSwiperAnimationFinish (event: SwiperEvent) {
  const settledSlot = normalizeSlot(event.detail.current)
  activeSlot.value = settledSlot
  visualSlot.value = settledSlot

  const settledMonth = slotMonths.value[settledSlot]
  const leftSlot = nextSlotIndex(settledSlot, -1)
  const rightSlot = nextSlotIndex(settledSlot, 1)
  const expectedLeft = addMonths(settledMonth, -1)
  const expectedRight = addMonths(settledMonth, 1)

  if (slotMonths.value[leftSlot] !== expectedLeft || slotMonths.value[rightSlot] !== expectedRight) {
    const updated: [string, string, string] = [...slotMonths.value] as [string, string, string]
    updated[leftSlot] = expectedLeft
    updated[rightSlot] = expectedRight
    slotMonths.value = updated
  }

  if (settledMonth !== props.month) {
    emit('change-month', settledMonth)
  }
}

function handleCellTap (cell: GridCell) {
  triggerLightHaptic()
  emit('select-day', {
    date: cell.date,
    inCurrentMonth: cell.inCurrentMonth
  })
}

function buildMonthWeeks (
  month: string,
  cachedDays: HealthCycleCalendarDay[] | null,
  today: string
) {
  const daysByDate = new Map<string, HealthCycleCalendarDay>()
  if (cachedDays) {
    for (const item of cachedDays) {
      daysByDate.set(item.date, item)
    }
  }

  const dates = buildLocalCalendarDates(month)
  const monthPrefix = month.slice(0, 7)

  const cells: GridCell[] = dates.map(date => {
    const serverDay = daysByDate.get(date) ?? null
    const inCurrentMonth = serverDay ? serverDay.inCurrentMonth : date.startsWith(monthPrefix)
    const phase: HealthCycleCalendarPhase = serverDay?.phase ?? 'ordinary_reference'
    const isToday = serverDay ? serverDay.isToday : date === today
    const isFuture = date > today
    const marker = serverDay ? resolvePeriodMarker(serverDay) : null

    return {
      date,
      dayNumber: String(Number(date.slice(8, 10))),
      inCurrentMonth,
      isToday,
      isFuture,
      phase,
      hasDailyLog: serverDay?.hasDailyLog ?? false,
      marker,
      baseClass: [
        'hc-day',
        `hc-day--${phase}`,
        {
          'hc-day--muted': !inCurrentMonth,
          'hc-day--today': isToday,
          'hc-day--future': isFuture && inCurrentMonth,
          'hc-day--period-start': marker === 'start' || marker === 'both',
          'hc-day--period-end': marker === 'end' || marker === 'both',
          'hc-day--logged': serverDay?.hasDailyLog ?? false
        }
      ]
    }
  })

  const weeks: Array<{ key: string; cells: GridCell[] }> = []
  for (let rowStart = 0; rowStart < cells.length; rowStart += 7) {
    const row = cells.slice(rowStart, rowStart + 7)
    weeks.push({
      key: row[0]?.date ?? `${month}-${rowStart}`,
      cells: row
    })
  }
  return weeks
}

function resolvePeriodMarker (day: HealthCycleCalendarDay): 'start' | 'end' | 'both' | null {
  if (day.phase !== 'period' || !day.periodId || day.cyclePhase?.key !== 'menstrual') {
    return null
  }
  const isStart = day.cyclePhase.startDate === day.date
  const isEnd = day.cyclePhase.endDate !== null && day.cyclePhase.endDate === day.date
  if (isStart && isEnd) return 'both'
  if (isStart) return 'start'
  if (isEnd) return 'end'
  return null
}

function buildLocalCalendarDates (monthStartValue: string): string[] {
  const [year, month] = monthStartValue.split('-').map(Number)
  const firstDay = new Date(year, month - 1, 1)
  const startOffset = (firstDay.getDay() + 6) % 7
  const dates: string[] = []
  for (let index = 0; index < 42; index += 1) {
    const current = new Date(year, month - 1, 1 - startOffset + index)
    const y = current.getFullYear()
    const m = String(current.getMonth() + 1).padStart(2, '0')
    const d = String(current.getDate()).padStart(2, '0')
    dates.push(`${y}-${m}-${d}`)
  }
  return dates
}

function addMonths (monthStartValue: string, delta: number): string {
  const [year, month] = monthStartValue.split('-').map(Number)
  const shifted = new Date(year, month - 1 + delta, 1)
  return `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, '0')}-01`
}

function nextSlotIndex (slot: SlotIndex, delta: -1 | 1): SlotIndex {
  return ((slot + (delta > 0 ? 1 : 2)) % 3) as SlotIndex
}

function normalizeSlot (value: number): SlotIndex {
  return (((value % 3) + 3) % 3) as SlotIndex
}

defineExpose({
  stepMonth
})
</script>

<style lang="scss">
.hc-cal {
  width: 100%;
}

.hc-weekdays,
.hc-week-row {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
}

.hc-weekdays {
  margin-top: 14rpx;
  margin-bottom: 8rpx;
}

.hc-weekday {
  color: var(--text-tertiary);
  font-size: 21rpx;
  font-weight: 500;
  text-align: center;
}

.hc-cal__swiper {
  height: 546rpx;
}

.hc-month-grid {
  display: flex;
  height: 100%;
  flex-direction: column;
  gap: 10rpx;
  padding: 2rpx;
  box-sizing: border-box;
}

.hc-week-row {
  gap: 10rpx;
}

.hc-day {
  position: relative;
  display: flex;
  width: 100%;
  height: 82rpx;
  min-width: 0;
  align-items: center;
  justify-content: center;
  border: 2rpx solid transparent;
  border-radius: 18rpx;
  background: var(--paper);
  color: var(--text);
  box-sizing: border-box;
  transition: transform 130ms ease, background-color 140ms ease, border-color 140ms ease, box-shadow 140ms ease;
}

.hc-day--period {
  border-color: var(--hc-period-border);
  background: var(--hc-period-bg);
  color: var(--primary-strong);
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
  box-shadow: inset 0 0 0 1rpx var(--hc-ovulation-border);
}

.hc-day--ordinary_reference {
  background: var(--hc-ordinary-bg);
}

.hc-day--muted {
  opacity: 0.36;
}

.hc-day--future .hc-day__num {
  opacity: 0.76;
}

.hc-day--today {
  border-color: var(--primary-strong);
  box-shadow: inset 0 0 0 1rpx var(--primary-strong);
  color: var(--primary-strong);
}

.hc-day--pressed {
  transform: scale(0.92);
}

.hc-day--selected {
  z-index: 2;
  border-color: var(--primary-strong);
  border-style: solid;
  background: linear-gradient(145deg, var(--cta-from), var(--cta-to));
  color: #fff;
  box-shadow:
    0 6rpx 16rpx var(--hc-selected-glow),
    0 0 0 3rpx var(--hc-selected-glow);
  transform: scale(1.04);
}

.hc-day--selected .hc-day__num {
  opacity: 1;
  font-weight: 700;
}

.hc-day__num {
  color: inherit;
  font-family: var(--font-num);
  font-size: 29rpx;
  font-weight: 600;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.hc-day__period-marker {
  position: absolute;
  top: 4rpx;
  left: 4rpx;
  z-index: 3;
  display: inline-flex;
  min-width: 26rpx;
  height: 24rpx;
  align-items: center;
  justify-content: center;
  padding: 0 5rpx;
  border: 1rpx solid var(--hc-period-border);
  border-radius: 8rpx;
  background: var(--card);
  color: var(--primary-strong);
  font-size: 16rpx;
  font-weight: 700;
  line-height: 1;
  pointer-events: none;
  box-sizing: border-box;
}

.hc-day__today {
  position: absolute;
  top: 4rpx;
  right: 4rpx;
  z-index: 3;
  display: inline-flex;
  min-width: 26rpx;
  height: 24rpx;
  align-items: center;
  justify-content: center;
  padding: 0 5rpx;
  border-radius: 8rpx;
  background: var(--primary-strong);
  color: #fff;
  font-size: 16rpx;
  font-weight: 700;
  line-height: 1;
  pointer-events: none;
  box-sizing: border-box;
}

.hc-day--selected .hc-day__today {
  background: rgba(255, 255, 255, 0.92);
  color: var(--primary-strong);
}

.hc-day__log {
  position: absolute;
  bottom: 5rpx;
  left: 50%;
  z-index: 3;
  width: 8rpx;
  height: 8rpx;
  border-radius: 999rpx;
  background: var(--primary-strong);
  opacity: 0.86;
  pointer-events: none;
  transform: translateX(-50%);
}

.hc-day--selected .hc-day__log {
  background: #fff;
  opacity: 0.95;
}
</style>
