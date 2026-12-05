<template>
  <page-shell show-back back-title="周期趋势" :back-fallback-url="HEALTH_CYCLE_ROUTE">
    <view class="hct-page">
      <!-- 综述与四项核心指标 -->
      <view class="hct-hero journal-card">
        <view class="washi-strip" />
        <view class="hct-hero__head">
          <view class="hct-hero__emblem">
            <health-cycle-icon name="hc-trend-cycle" size="46rpx" />
          </view>
          <view class="hct-hero__copy">
            <view class="hct-hero__badges">
              <text class="hct-badge hct-badge--primary">{{ confidenceLabel }}</text>
              <text :class="['hct-badge', isIrregular ? 'hct-badge--warn' : 'hct-badge--calm']">
                {{ isIrregular ? '周期略有波动' : '节律较稳定' }}
              </text>
            </view>
            <text class="hct-hero__summary">{{ narrativeSummary }}</text>
          </view>
        </view>

        <view class="hct-metrics">
          <view class="hct-metric">
            <health-cycle-icon name="hc-trend-cycle" size="26rpx" />
            <text class="hct-metric__val">{{ averageCycleDays ? `${averageCycleDays}` : '--' }}</text>
            <text class="hct-metric__label">平均周期(天)</text>
          </view>
          <view class="hct-metric">
            <health-cycle-icon name="hc-trend-period" size="26rpx" />
            <text class="hct-metric__val">{{ averagePeriodDays ? `${averagePeriodDays}` : '--' }}</text>
            <text class="hct-metric__label">平均经期(天)</text>
          </view>
          <view class="hct-metric">
            <health-cycle-icon name="hc-trend-recent" size="26rpx" />
            <text class="hct-metric__val">{{ trend?.loggingSummary.last30Days ?? 0 }}</text>
            <text class="hct-metric__label">近30天记录</text>
          </view>
          <view class="hct-metric">
            <health-cycle-icon name="hc-trend-pain" size="26rpx" />
            <text class="hct-metric__val">{{ trend?.painTrend.loggedDays ?? 0 }}</text>
            <text class="hct-metric__label">痛经记录</text>
          </view>
        </view>
      </view>

      <!-- 图表 1：近几次周期长度与经期天数双层柱状图 -->
      <view class="hct-card journal-card">
        <view class="washi-strip" />
        <view class="hct-card__head">
          <view class="hct-card__title-row">
            <health-cycle-icon name="hc-cycle-complete" size="30rpx" />
            <text class="hct-card__title">周期与经期走势</text>
          </view>
          <view class="hct-chart-legend">
            <view class="hct-chart-legend__item">
              <view class="hct-chart-legend__dot hct-chart-legend__dot--cycle" />
              <text>周期</text>
            </view>
            <view class="hct-chart-legend__item">
              <view class="hct-chart-legend__dot hct-chart-legend__dot--period" />
              <text>经期</text>
            </view>
          </view>
        </view>

        <view v-if="cycleChartBars.length" class="hct-bar-chart">
          <view class="hct-bar-plot">
            <view v-if="averageLineBottomPercent !== null" class="hct-avg-layer">
              <view
                class="hct-avg-line"
                :style="{ bottom: `${averageLineBottomPercent}%` }"
              >
                <text class="hct-avg-line__tag">均值 {{ averageCycleDays }}天</text>
              </view>
            </view>

            <view class="hct-bar-cols">
              <view v-for="bar in cycleChartBars" :key="bar.id" class="hct-bar-col" @tap="jumpToPeriod(bar.startDate)">
                <text class="hct-bar-col__val">{{ bar.isLatest ? `${bar.periodDays}天` : `${bar.cycleDays}天` }}</text>
                <view class="hct-bar-track">
                  <view
                    :class="['hct-bar-cycle', { 'hct-bar-cycle--latest': bar.isLatest }]"
                    :style="{ height: `${bar.cyclePercent}%` }"
                  >
                    <view
                      class="hct-bar-period"
                      :style="{ height: `${bar.periodRatioInCycle}%` }"
                    />
                  </view>
                </view>
                <text class="hct-bar-col__axis">{{ bar.axisLabel }}</text>
              </view>
            </view>
          </view>

          <text class="hct-card__caption">{{ cycleRangeCaption }}</text>
        </view>
        <view v-else class="hct-empty">
          <text>记录一次经期后，这里会呈现每轮周期天数与经期长度对比图。</text>
        </view>
      </view>

      <!-- 图表 2：痛经分布堆叠条 + 症状与心情横向比例图 -->
      <view class="hct-card journal-card">
        <view class="washi-strip" />
        <view class="hct-card__head">
          <view class="hct-card__title-row">
            <health-cycle-icon name="hc-symptom" size="30rpx" />
            <text class="hct-card__title">体感与情绪分布</text>
          </view>
          <text class="hct-card__sub">累计 {{ trend?.loggingSummary.totalLogDays ?? 0 }} 天记录</text>
        </view>

        <!-- 痛经程度分布条 -->
        <view class="hct-subblock">
          <text class="hct-subblock__label">痛经程度分布</text>
          <view v-if="painSegments.length" class="hct-pain-block">
            <view class="hct-pain-stack">
              <view
                v-for="seg in painSegments"
                :key="seg.key"
                :class="['hct-pain-seg', `hct-pain-seg--${seg.key}`]"
                :style="{ width: `${seg.percent}%` }"
              />
            </view>
            <view class="hct-pain-legend">
              <view v-for="seg in painSegments" :key="seg.key" class="hct-pain-legend__item">
                <view :class="['hct-pain-legend__dot', `hct-pain-seg--${seg.key}`]" />
                <text>{{ seg.label }} {{ seg.count }}次</text>
              </view>
            </view>
          </view>
          <text v-else class="hct-empty-inline">暂无痛经程度记录</text>
        </view>

        <!-- 症状横向柱状排行 -->
        <view class="hct-subblock">
          <text class="hct-subblock__label">常见症状排行</text>
          <view v-if="symptomBars.length" class="hct-hbars">
            <view v-for="item in symptomBars" :key="item.name" class="hct-hbar-row">
              <text class="hct-hbar-row__name">{{ item.label }}</text>
              <view class="hct-hbar-row__track">
                <view class="hct-hbar-row__fill hct-hbar-row__fill--rose" :style="{ width: `${item.percent}%` }" />
              </view>
              <text class="hct-hbar-row__count">{{ item.count }}次</text>
            </view>
          </view>
          <text v-else class="hct-empty-inline">暂无症状记录</text>
        </view>

        <!-- 心情横向柱状排行 -->
        <view class="hct-subblock">
          <text class="hct-subblock__label">心情记录分布</text>
          <view v-if="moodBars.length" class="hct-hbars">
            <view v-for="item in moodBars" :key="item.name" class="hct-hbar-row">
              <text class="hct-hbar-row__name">{{ item.label }}</text>
              <view class="hct-hbar-row__track">
                <view class="hct-hbar-row__fill hct-hbar-row__fill--lilac" :style="{ width: `${item.percent}%` }" />
              </view>
              <text class="hct-hbar-row__count">{{ item.count }}次</text>
            </view>
          </view>
          <text v-else class="hct-empty-inline">暂无心情记录</text>
        </view>
      </view>

      <!-- 历史经期记录管理 -->
      <view class="hct-card journal-card">
        <view class="washi-strip" />
        <view class="hct-card__head">
          <view class="hct-card__title-row">
            <health-cycle-icon name="hc-trend-period" size="30rpx" />
            <text class="hct-card__title">历史经期记录</text>
          </view>
          <text class="hct-card__sub">共 {{ recentPeriods.length }} 次 · 点击可定位</text>
        </view>

        <view v-if="recentPeriods.length" class="hct-history">
          <view v-for="(item, index) in recentPeriods" :key="item.id" class="hct-history__row">
            <view class="hct-history__info" @tap="jumpToPeriod(item.startDate)">
              <text class="hct-history__range">{{ formatPeriodRange(item) }}</text>
              <view class="hct-history__tags">
                <text class="hct-history__tag hct-history__tag--rose">经期 {{ item.periodDays }} 天</text>
                <text class="hct-history__tag">
                  {{ index > 0 ? `周期 ${item.cycleDays} 天` : '最近一次' }}
                </text>
              </view>
            </view>
            <button
              class="hct-history__delete"
              :disabled="healthStore.isSaving"
              @tap="confirmDeletePeriod(item)"
            >
              删除
            </button>
          </view>
        </view>
        <view v-else class="hct-empty">
          <text>还没有经期记录，返回月历点选日期即可开始记录。</text>
        </view>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed } from 'vue'
import PageShell from '../../../components/page-shell/index.vue'
import HealthCycleIcon from '../components/health-cycle-icon.vue'
import { HEALTH_CYCLE_ROUTE } from '../../../constants/navigation'
import type { HealthCyclePeriodResponse } from '../../../services/health-cycle'
import { useHealthCycleStore } from '../../../stores/health-cycle'
import { useThemeStore } from '../../../stores/theme'
import { ensureMainPageAccess } from '../../../utils/auth-routing'
import { triggerLightHaptic, triggerMediumHaptic } from '../../../utils/haptics'

const healthStore = useHealthCycleStore()
const themeStore = useThemeStore()

const trend = computed(() => healthStore.trendSummary)
const recentPeriods = computed(() => trend.value?.recentPeriods ?? [])
const averageCycleDays = computed(() => trend.value?.cycleTrend.averageCycleDays ?? null)
const averagePeriodDays = computed(() => trend.value?.cycleTrend.averagePeriodDays ?? null)
const isIrregular = computed(() => Boolean(trend.value?.cycleTrend.isIrregular))

const confidenceLabel = computed(() => {
  const level = trend.value?.cycleTrend.confidenceLevel
  if (level === 'high') return '预测可信度高'
  if (level === 'medium') return '预测收敛中'
  return '样本积累中'
})

const narrativeSummary = computed(() => {
  const count = recentPeriods.value.length
  if (!count) {
    return '还没有记录过经期，回到月历记下第一次经期后，这里会自动生成你的周期趋势与体感分析。'
  }
  const cycleText = averageCycleDays.value ? `${averageCycleDays.value} 天` : '--'
  const periodText = averagePeriodDays.value ? `${averagePeriodDays.value} 天` : '--'
  if (count === 1) {
    return `已记录 1 次经期，当前参考周期 ${cycleText}、经期 ${periodText}；继续记满 2 次后即可看到完整周期走势。`
  }
  if (isIrregular.value) {
    return `近 ${count} 次记录平均周期 ${cycleText}、平均经期 ${periodText}，近期波动略明显，排卵期与预测经期建议结合体感参考。`
  }
  return `近 ${count} 次记录平均周期 ${cycleText}、平均经期 ${periodText}，整体节律较为稳定，可放心作为日常参考。`
})

const chartMaxDays = computed(() => {
  const list = recentPeriods.value.slice(0, 7)
  if (!list.length) return 35
  const maxCycle = Math.max(
    averageCycleDays.value ?? 28,
    ...list.map((item, idx) => (idx === 0 ? Math.max(item.periodDays + 6, averageCycleDays.value ?? 28) : item.cycleDays))
  )
  return Math.max(Math.ceil(maxCycle / 5) * 5, 35)
})

const averageLineBottomPercent = computed(() => {
  if (!averageCycleDays.value) return null
  return Math.min(Math.max(Math.round((averageCycleDays.value / chartMaxDays.value) * 100), 12), 92)
})

const cycleChartBars = computed(() => {
  const latestSlice = recentPeriods.value.slice(0, 7)
  const chronological = [...latestSlice].reverse()
  const maxDays = chartMaxDays.value

  return chronological.map((item, idx) => {
    const isLatest = idx === chronological.length - 1
    const displayCycle = isLatest ? Math.max(averageCycleDays.value ?? item.cycleDays, item.periodDays) : item.cycleDays
    const cyclePercent = Math.min(Math.max(Math.round((displayCycle / maxDays) * 100), 16), 100)
    const periodRatioInCycle = Math.min(Math.max(Math.round((item.periodDays / Math.max(displayCycle, 1)) * 100), 14), 100)
    const parts = item.startDate.split('-')
    const axisLabel = `${Number(parts[1])}/${Number(parts[2])}`

    return {
      id: item.id,
      startDate: item.startDate,
      cycleDays: item.cycleDays,
      periodDays: item.periodDays,
      isLatest,
      cyclePercent,
      periodRatioInCycle,
      axisLabel
    }
  })
})

const cycleRangeCaption = computed(() => {
  const completed = recentPeriods.value.slice(1)
  if (!completed.length) {
    return '记录第 2 次经期后，会自动计算最短 / 最长周期及波动幅度。'
  }
  const lengths = completed.map(item => item.cycleDays)
  const minVal = Math.min(...lengths)
  const maxVal = Math.max(...lengths)
  const diff = maxVal - minVal
  return `已完成 ${completed.length} 轮完整周期 · 最短 ${minVal} 天 · 最长 ${maxVal} 天 · 波动幅度 ${diff} 天`
})

const painSegments = computed(() => {
  const pain = trend.value?.painTrend
  if (!pain) return []
  const raw = [
    { key: 'none', label: '不痛', count: pain.none ?? 0 },
    { key: 'mild', label: '轻微', count: pain.mild ?? 0 },
    { key: 'moderate', label: '较痛', count: pain.moderate ?? 0 },
    { key: 'severe', label: '很痛', count: pain.severe ?? 0 },
    { key: 'extreme', label: '剧痛', count: pain.extreme ?? 0 }
  ].filter(item => item.count > 0)
  const total = raw.reduce((sum, item) => sum + item.count, 0)
  if (!total) return []
  return raw.map(item => ({
    ...item,
    percent: Math.max(Math.round((item.count / total) * 100), 6)
  }))
})

const symptomBars = computed(() => {
  const items = trend.value?.symptomFrequency ?? []
  if (!items.length) return []
  const maxCount = Math.max(...items.map(item => item.count), 1)
  return items.slice(0, 6).map(item => ({
    name: item.symptom,
    label: symptomLabel(item.symptom),
    count: item.count,
    percent: Math.max(Math.round((item.count / maxCount) * 100), 12)
  }))
})

const moodBars = computed(() => {
  const items = trend.value?.moodDistribution ?? []
  if (!items.length) return []
  const maxCount = Math.max(...items.map(item => item.count), 1)
  return items.slice(0, 5).map(item => ({
    name: item.mood,
    label: moodLabel(item.mood),
    count: item.count,
    percent: Math.max(Math.round((item.count / maxCount) * 100), 12)
  }))
})

useDidShow(() => {
  void loadTrends()
})

async function loadTrends () {
  const allowed = await ensureMainPageAccess()
  if (!allowed) return
  try {
    await healthStore.loadTrends(true)
  } catch (error) {
    Taro.showToast({ title: error instanceof Error ? error.message : '加载趋势失败', icon: 'none' })
  }
}

function jumpToPeriod (startDate: string) {
  triggerLightHaptic()
  healthStore.requestFocusDate(startDate)
  Taro.navigateBack()
}

async function confirmDeletePeriod (period: HealthCyclePeriodResponse) {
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
    triggerMediumHaptic()
    Taro.showToast({ title: '已删除记录', icon: 'success' })
  } catch (error) {
    Taro.showToast({ title: error instanceof Error ? error.message : '删除失败', icon: 'none' })
  }
}

function formatPeriodRange (period: HealthCyclePeriodResponse) {
  const [sy, sm, sd] = period.startDate.split('-').map(Number)
  const startText = `${sy}年${sm}月${sd}日`
  if (!period.endDate) return `${startText}起`
  const [ey, em, ed] = period.endDate.split('-').map(Number)
  const endText = ey === sy ? `${em}月${ed}日` : `${ey}年${em}月${ed}日`
  return `${startText} ~ ${endText}`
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
</script>

<style lang="scss">
.hct-page {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  padding: 16rpx 26rpx 56rpx;
}

.hct-hero,
.hct-card {
  position: relative;
  padding: 26rpx 24rpx 24rpx;
}

.hct-hero__head {
  display: flex;
  align-items: flex-start;
  gap: 16rpx;
}

.hct-hero__emblem {
  display: flex;
  width: 78rpx;
  height: 78rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 1rpx solid var(--border-soft);
  border-radius: 22rpx;
  background: linear-gradient(145deg, var(--primary-bg), var(--card));
  box-shadow: var(--card-shadow-sm);
}

.hct-hero__copy {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 10rpx;
}

.hct-hero__badges {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
}

.hct-badge {
  display: inline-flex;
  height: 36rpx;
  align-items: center;
  padding: 0 14rpx;
  border-radius: var(--radius-pill);
  font-size: 20rpx;
  font-weight: 600;
}

.hct-badge--primary {
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.hct-badge--calm {
  background: var(--accent-bg);
  color: var(--accent-strong);
}

.hct-badge--warn {
  background: var(--hc-period-bg);
  color: var(--danger);
}

.hct-hero__summary {
  color: var(--text);
  font-size: 24rpx;
  line-height: 1.55;
}

.hct-metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10rpx;
  margin-top: 22rpx;
}

.hct-metric {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  padding: 16rpx 8rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 18rpx;
  background: var(--paper);
}

.hct-metric__val {
  color: var(--text);
  font-family: var(--font-num);
  font-size: 32rpx;
  font-weight: 700;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}

.hct-metric__label {
  color: var(--text-tertiary);
  font-size: 19rpx;
  text-align: center;
}

.hct-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-bottom: 18rpx;
}

.hct-card__title-row {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.hct-card__title {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.hct-card__sub {
  color: var(--text-tertiary);
  font-size: 21rpx;
}

.hct-chart-legend {
  display: flex;
  align-items: center;
  gap: 14rpx;
  color: var(--text-secondary);
  font-size: 20rpx;
}

.hct-chart-legend__item {
  display: flex;
  align-items: center;
  gap: 6rpx;
}

.hct-chart-legend__dot {
  width: 14rpx;
  height: 14rpx;
  border-radius: 4rpx;
}

.hct-chart-legend__dot--cycle {
  background: var(--hc-fertile-bg);
  border: 1rpx solid var(--hc-ovulation-border);
}

.hct-chart-legend__dot--period {
  background: linear-gradient(180deg, var(--cta-from), var(--cta-to));
}

/* 柱状走势图 */
.hct-bar-chart {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.hct-bar-plot {
  position: relative;
  height: 300rpx;
  padding: 28rpx 8rpx 16rpx;
  border-radius: 20rpx;
  background: var(--paper);
  box-sizing: border-box;
}

.hct-avg-layer {
  position: absolute;
  top: 56rpx;
  right: 12rpx;
  bottom: 44rpx;
  left: 12rpx;
  z-index: 1;
  pointer-events: none;
}

.hct-avg-line {
  position: absolute;
  right: 0;
  left: 0;
  border-top: 2rpx dashed var(--primary);
}

.hct-avg-line__tag {
  position: absolute;
  top: -28rpx;
  right: 0;
  padding: 2rpx 10rpx;
  border-radius: 999rpx;
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 18rpx;
  font-weight: 600;
}

.hct-bar-cols {
  position: relative;
  z-index: 2;
  display: flex;
  height: 100%;
  align-items: flex-end;
  justify-content: space-around;
  gap: 10rpx;
}

.hct-bar-col {
  position: relative;
  display: flex;
  min-width: 0;
  flex: 1;
  height: 100%;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
}

.hct-bar-col__val {
  margin-bottom: 6rpx;
  color: var(--text-secondary);
  font-family: var(--font-num);
  font-size: 19rpx;
  font-weight: 600;
}

.hct-bar-track {
  display: flex;
  width: 40rpx;
  flex: 1;
  align-items: flex-end;
  justify-content: center;
}

.hct-bar-cycle {
  display: flex;
  width: 36rpx;
  min-height: 24rpx;
  align-items: flex-end;
  justify-content: center;
  overflow: hidden;
  border: 1rpx solid var(--hc-ovulation-border);
  border-radius: 12rpx 12rpx 6rpx 6rpx;
  background: var(--hc-fertile-bg);
  box-sizing: border-box;
}

.hct-bar-cycle--latest {
  border-style: dashed;
  background: var(--hc-predicted-bg);
  border-color: var(--hc-predicted-border);
}

.hct-bar-period {
  width: 100%;
  min-height: 14rpx;
  border-radius: 8rpx 8rpx 0 0;
  background: linear-gradient(180deg, var(--cta-from), var(--cta-to));
}

.hct-bar-col__axis {
  margin-top: 8rpx;
  color: var(--text-tertiary);
  font-family: var(--font-num);
  font-size: 19rpx;
  line-height: 1;
}

.hct-card__caption {
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.45;
}

/* 体感分布区 */
.hct-subblock {
  padding-top: 18rpx;
  margin-top: 18rpx;
  border-top: 1rpx solid var(--border-soft);
}

.hct-subblock:first-of-type {
  padding-top: 0;
  margin-top: 0;
  border-top: 0;
}

.hct-subblock__label {
  display: block;
  margin-bottom: 12rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
  font-weight: 600;
}

.hct-pain-block {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.hct-pain-stack {
  display: flex;
  width: 100%;
  height: 22rpx;
  overflow: hidden;
  border-radius: 999rpx;
  background: var(--paper);
}

.hct-pain-seg {
  height: 100%;
}

.hct-pain-seg--none { background: var(--accent); }
.hct-pain-seg--mild { background: var(--primary-light); }
.hct-pain-seg--moderate { background: var(--primary); }
.hct-pain-seg--severe { background: var(--primary-strong); }
.hct-pain-seg--extreme { background: var(--danger); }

.hct-pain-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 14rpx;
}

.hct-pain-legend__item {
  display: flex;
  align-items: center;
  gap: 6rpx;
  color: var(--text-secondary);
  font-size: 21rpx;
}

.hct-pain-legend__dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 999rpx;
}

.hct-hbars {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.hct-hbar-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.hct-hbar-row__name {
  width: 112rpx;
  flex-shrink: 0;
  color: var(--text);
  font-size: 22rpx;
}

.hct-hbar-row__track {
  flex: 1;
  height: 18rpx;
  overflow: hidden;
  border-radius: 999rpx;
  background: var(--paper);
}

.hct-hbar-row__fill {
  height: 100%;
  border-radius: 999rpx;
}

.hct-hbar-row__fill--rose {
  background: linear-gradient(90deg, var(--cta-from), var(--cta-to));
}

.hct-hbar-row__fill--lilac {
  background: linear-gradient(90deg, var(--hc-ovulation-bg), var(--hc-ovulation-border));
}

.hct-hbar-row__count {
  width: 64rpx;
  flex-shrink: 0;
  color: var(--text-secondary);
  font-family: var(--font-num);
  font-size: 22rpx;
  font-weight: 600;
  text-align: right;
}

/* 历史经期列表 */
.hct-history {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.hct-history__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14rpx;
  padding: 18rpx 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 20rpx;
  background: var(--paper);
}

.hct-history__info {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 8rpx;
}

.hct-history__range {
  color: var(--text);
  font-family: var(--font-num);
  font-size: 25rpx;
  font-weight: 700;
}

.hct-history__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
}

.hct-history__tag {
  display: inline-flex;
  height: 36rpx;
  align-items: center;
  padding: 0 12rpx;
  border-radius: var(--radius-pill);
  background: var(--card);
  border: 1rpx solid var(--border-soft);
  color: var(--text-secondary);
  font-size: 20rpx;
}

.hct-history__tag--rose {
  border-color: var(--hc-period-border);
  background: var(--hc-period-bg);
  color: var(--primary-strong);
  font-weight: 600;
}

.hct-history__delete {
  display: inline-flex;
  min-height: 54rpx;
  align-items: center;
  justify-content: center;
  padding: 0 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--danger);
  font-size: 22rpx;
  font-weight: 500;
  flex-shrink: 0;
}

.hct-empty,
.hct-empty-inline {
  color: var(--text-tertiary);
  font-size: 22rpx;
  line-height: 1.5;
}

.hct-empty {
  padding: 20rpx 12rpx;
  text-align: center;
}
</style>
