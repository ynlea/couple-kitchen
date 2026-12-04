<template>
  <view class="hc-cal">
    <view class="hc-weekdays">
      <text v-for="weekday in weekdays" :key="weekday" class="hc-weekday">{{ weekday }}</text>
    </view>

    <swiper
      class="hc-cal__swiper"
      :current="activeSlot"
      :duration="SWIPER_DURATION"
      circular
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
              <view
                v-if="cell.bandKind"
                :class="[
                  'hc-day__band',
                  `hc-day__band--${cell.bandKind}`,
                  {
                    'hc-day__band--cap-left': cell.capLeft,
                    'hc-day__band--cap-right': cell.capRight
                  }
                ]"
              />
              <view class="hc-day__core">
                <text class="hc-day__num">{{ cell.dayNumber }}</text>
              </view>
              <text v-if="cell.marker" class="hc-day__period-badge">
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
type BandKind = 'period' | 'predicted_period' | 'fertile_window' | null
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
  bandKind: BandKind
  capLeft: boolean
  capRight: boolean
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

// 3 槽循环原生 swiper：不动态扩缩数组、不归零 duration，滑到邻月后仅静默更新不可见的对侧槽位。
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

  // 远距离跳转（如选年月、点历史记录或“回到今天”）：原地重填 3 槽，不触发 swiper current 跳闪。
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

  // 仅更新完全处于屏外的对侧槽位，既不打断当前滑动动画，也能保证连续快滑时月份始终连续。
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

  const rawCells = dates.map(date => {
    const serverDay = daysByDate.get(date) ?? null
    const inCurrentMonth = serverDay ? serverDay.inCurrentMonth : date.startsWith(monthPrefix)
    const phase: HealthCycleCalendarPhase = serverDay?.phase ?? 'ordinary_reference'
    const isToday = serverDay ? serverDay.isToday : date === today
    const isFuture = date > today
    const bandKind: BandKind = resolveBandKind(phase)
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
      bandKind
    }
  })

  const weeks: Array<{ key: string; cells: GridCell[] }> = []
  for (let rowStart = 0; rowStart < rawCells.length; rowStart += 7) {
    const row = rawCells.slice(rowStart, rowStart + 7)
    weeks.push({
      key: row[0]?.date ?? `${month}-${rowStart}`,
      cells: row.map((item, columnIndex) => {
        const prev = columnIndex > 0 ? row[columnIndex - 1] : null
        const next = columnIndex < row.length - 1 ? row[columnIndex + 1] : null
        const capLeft = Boolean(item.bandKind) && (!prev || prev.bandKind !== item.bandKind)
        const capRight = Boolean(item.bandKind) && (!next || next.bandKind !== item.bandKind)

        return {
          ...item,
          capLeft,
          capRight,
          baseClass: [
            'hc-day',
            `hc-day--${item.phase}`,
            {
              'hc-day--muted': !item.inCurrentMonth,
              'hc-day--today': item.isToday,
              'hc-day--future': item.isFuture && item.inCurrentMonth,
              'hc-day--logged': item.hasDailyLog
            }
          ]
        }
      })
    })
  }
  return weeks
}

function resolveBandKind (phase: HealthCycleCalendarPhase): BandKind {
  if (phase === 'period') return 'period'
  if (phase === 'predicted_period') return 'predicted_period'
  if (phase === 'fertile_window' || phase === 'ovulation') return 'fertile_window'
  return null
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
  margin-top: 20rpx;
  margin-bottom: 6rpx;
}

.hc-weekday {
  color: var(--text-muted);
  font-size: 21rpx;
  font-weight: 500;
  text-align: center;
}

.hc-cal__swiper {
  height: 516rpx;
}

.hc-month-grid {
  display: flex;
  height: 100%;
  flex-direction: column;
  justify-content: space-between;
}

.hc-week-row {
  height: 82rpx;
}

.hc-day {
  position: relative;
  display: flex;
  width: 100%;
  height: 82rpx;
  min-width: 0;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}

.hc-day--muted {
  opacity: 0.34;
}

.hc-day--future .hc-day__num {
  opacity: 0.72;
}

.hc-day__band {
  position: absolute;
  top: 10rpx;
  right: 0;
  bottom: 10rpx;
  left: 0;
  pointer-events: none;
  box-sizing: border-box;
}

.hc-day__band--period {
  border-top: 1rpx solid var(--hc-period-border);
  border-bottom: 1rpx solid var(--hc-period-border);
  background: var(--hc-period-bg);
}

.hc-day__band--period.hc-day__band--cap-left {
  left: 6rpx;
  border-left: 1rpx solid var(--hc-period-border);
  border-top-left-radius: 999rpx;
  border-bottom-left-radius: 999rpx;
}

.hc-day__band--period.hc-day__band--cap-right {
  right: 6rpx;
  border-right: 1rpx solid var(--hc-period-border);
  border-top-right-radius: 999rpx;
  border-bottom-right-radius: 999rpx;
}

.hc-day__band--predicted_period {
  border-top: 2rpx dashed var(--hc-predicted-border);
  border-bottom: 2rpx dashed var(--hc-predicted-border);
  background: var(--hc-predicted-bg);
}

.hc-day__band--predicted_period.hc-day__band--cap-left {
  left: 6rpx;
  border-left: 2rpx dashed var(--hc-predicted-border);
  border-top-left-radius: 999rpx;
  border-bottom-left-radius: 999rpx;
}

.hc-day__band--predicted_period.hc-day__band--cap-right {
  right: 6rpx;
  border-right: 2rpx dashed var(--hc-predicted-border);
  border-top-right-radius: 999rpx;
  border-bottom-right-radius: 999rpx;
}

.hc-day__band--fertile_window {
  background: var(--hc-fertile-bg);
}

.hc-day__band--fertile_window.hc-day__band--cap-left {
  left: 6rpx;
  border-top-left-radius: 999rpx;
  border-bottom-left-radius: 999rpx;
}

.hc-day__band--fertile_window.hc-day__band--cap-right {
  right: 6rpx;
  border-top-right-radius: 999rpx;
  border-bottom-right-radius: 999rpx;
}

.hc-day__core {
  position: relative;
  z-index: 2;
  display: flex;
  width: 60rpx;
  height: 60rpx;
  align-items: center;
  justify-content: center;
  border: 2rpx solid transparent;
  border-radius: 999rpx;
  color: var(--text);
  box-sizing: border-box;
  transition: transform 150ms ease, background-color 150ms ease, border-color 150ms ease, box-shadow 150ms ease;
}

.hc-day--ovulation .hc-day__core {
  border-color: var(--hc-ovulation-border);
  background: var(--hc-ovulation-bg);
}

.hc-day--today .hc-day__core {
  border-color: var(--primary);
  color: var(--primary-strong);
}

.hc-day--pressed .hc-day__core {
  transform: scale(0.9);
}

.hc-day--selected .hc-day__core {
  border-color: transparent;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  box-shadow:
    0 6rpx 16rpx var(--hc-selected-glow),
    0 0 0 4rpx var(--hc-selected-glow);
  transform: scale(1.06);
}

.hc-day--selected .hc-day__num {
  opacity: 1;
  font-weight: 700;
}

.hc-day__num {
  color: inherit;
  font-family: var(--font-num);
  font-size: 27rpx;
  font-weight: 600;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.hc-day__today {
  position: absolute;
  top: 2rpx;
  right: 6rpx;
  z-index: 3;
  color: var(--primary-strong);
  font-size: 16rpx;
  font-weight: 700;
  line-height: 1;
  pointer-events: none;
}

.hc-day--selected .hc-day__today {
  color: var(--primary-strong);
}

.hc-day__period-badge {
  position: absolute;
  top: 2rpx;
  left: 6rpx;
  z-index: 3;
  color: var(--primary);
  font-size: 16rpx;
  font-weight: 700;
  line-height: 1;
  pointer-events: none;
}

.hc-day__log {
  position: absolute;
  bottom: 4rpx;
  left: 50%;
  z-index: 3;
  width: 9rpx;
  height: 9rpx;
  border-radius: 999rpx;
  background: var(--primary);
  opacity: 0.82;
  pointer-events: none;
  transform: translateX(-50%);
}

.hc-day--selected .hc-day__log {
  background: var(--primary-strong);
  opacity: 1;
}
</style>
