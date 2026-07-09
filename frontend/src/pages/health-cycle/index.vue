<template>
  <page-shell show-back :back-fallback-url="TOOLBOX_ROUTE">
    <view class="hc-page">
      <view class="hc-hero journal-card">
        <view class="washi-strip" />
        <view class="hc-hero__copy">
          <text class="hc-hero__title">健康周期</text>
          <text class="hc-hero__desc">{{ healthStore.dailyBriefing?.headline || '同步周期、提醒和每日状态。' }}</text>
        </view>
        <view class="hc-hero__icon">
          <line-icon name="period-tracker" size="86rpx" />
        </view>
      </view>

      <view class="hc-tabs">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          :class="['hc-tab', { 'hc-tab--active': activeTab === tab.key }]"
          @tap="activeTab = tab.key"
        >
          {{ tab.label }}
        </button>
      </view>

      <view v-if="healthStore.isLoading && !healthStore.dailyBriefing" class="hc-state journal-card">
        <line-icon name="period-tracker" size="72rpx" />
        <text>正在同步健康周期…</text>
      </view>

      <view v-else-if="healthStore.lastError && !healthStore.dailyBriefing" class="hc-state journal-card">
        <line-icon name="info" size="72rpx" />
        <text>{{ healthStore.lastError }}</text>
        <button class="hc-state__action" @tap="loadDashboard">重试</button>
      </view>

      <view v-else>
        <view v-if="activeTab === 'briefing'" class="hc-section">
          <view class="hc-grid">
            <view class="hc-metric journal-card">
              <text class="hc-metric__label">周期天数</text>
              <text class="hc-metric__value">{{ briefing?.summary.cycleDay ?? '暂无' }}</text>
            </view>
            <view class="hc-metric journal-card">
              <text class="hc-metric__label">下次经期</text>
              <text class="hc-metric__value">{{ formatHealthDate(briefing?.summary.nextPeriodStart) }}</text>
            </view>
            <view class="hc-metric journal-card">
              <text class="hc-metric__label">排卵参考</text>
              <text class="hc-metric__value">{{ formatHealthDate(briefing?.summary.ovulationDate) }}</text>
            </view>
            <view class="hc-metric journal-card">
              <text class="hc-metric__label">置信度</text>
              <text class="hc-metric__value">{{ confidenceText }}</text>
            </view>
          </view>

          <view class="hc-card journal-card">
            <view class="washi-strip" />
            <text class="hc-card__title">今日提醒</text>
            <text class="hc-card__body">{{ healthStore.primaryReminderText }}</text>
            <text v-if="healthStore.hasLowConfidence" class="hc-card__hint">当前预测适合作为参考，继续记录会更贴近实际。</text>
          </view>

          <view class="hc-card journal-card">
            <view class="washi-strip" />
            <text class="hc-card__title">体重摘要</text>
            <text class="hc-card__body">
              今日 {{ formatOptionalNumber(briefing?.weightSummary.current.weight, 'kg') }} ·
              上次 {{ formatOptionalNumber(briefing?.weightSummary.previous.weight, 'kg') }}
            </text>
            <text class="hc-card__hint">{{ weightChangeText }}</text>
          </view>

          <view class="hc-card journal-card">
            <view class="washi-strip" />
            <view class="hc-card__head">
              <text class="hc-card__title">未来提醒</text>
              <text class="hc-card__count">{{ briefing?.reminders.upcoming.length ?? 0 }} 条</text>
            </view>
            <view v-if="briefing?.reminders.upcoming.length" class="hc-list">
              <view v-for="item in briefing.reminders.upcoming" :key="`${item.date}-${item.type}`" class="hc-list__row">
                <text class="hc-list__date">{{ formatHealthDate(item.date) }}</text>
                <text class="hc-list__text">{{ item.title }}</text>
              </view>
            </view>
            <text v-else class="hc-card__hint">暂无未来提醒。</text>
          </view>
        </view>

        <view v-else-if="activeTab === 'quick'" class="hc-section">
          <view class="hc-card journal-card">
            <view class="washi-strip" />
            <text class="hc-card__title">快速记录</text>
            <view class="hc-field">
              <text class="hc-field__label">日期</text>
              <input v-model="quickForm.logDate" class="hc-input" placeholder="YYYY-MM-DD" />
            </view>
            <view class="hc-field">
              <text class="hc-field__label">流量</text>
              <view class="hc-chips">
                <button
                  v-for="flow in flowOptions"
                  :key="flow"
                  :class="['hc-chip', { 'hc-chip--active': quickForm.flowLevel === flow }]"
                  @tap="quickForm.flowLevel = quickForm.flowLevel === flow ? '' : flow"
                >
                  {{ flowLabel(flow) }}
                </button>
              </view>
            </view>
            <view class="hc-field">
              <text class="hc-field__label">疼痛</text>
              <view class="hc-stepper">
                <button class="hc-stepper__btn" @tap="changePain(-1)">-</button>
                <text class="hc-stepper__value">{{ quickForm.painLevel || '0' }}</text>
                <button class="hc-stepper__btn" @tap="changePain(1)">+</button>
              </view>
            </view>
            <view class="hc-field">
              <text class="hc-field__label">心情</text>
              <view class="hc-chips">
                <button
                  v-for="mood in moodOptions"
                  :key="mood"
                  :class="['hc-chip', { 'hc-chip--active': quickForm.mood === mood }]"
                  @tap="quickForm.mood = quickForm.mood === mood ? '' : mood"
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
                  :class="['hc-chip', { 'hc-chip--active': quickForm.symptoms.includes(symptom) }]"
                  @tap="toggleSymptom(symptom)"
                >
                  {{ symptomLabel(symptom) }}
                </button>
              </view>
            </view>
            <view class="hc-field hc-field--split">
              <view>
                <text class="hc-field__label">体重 kg</text>
                <input v-model="quickForm.weight" class="hc-input" type="digit" placeholder="52.3" />
              </view>
              <view>
                <text class="hc-field__label">备注</text>
                <input v-model="quickForm.note" class="hc-input" placeholder="今天的状态" />
              </view>
            </view>
            <text v-if="formError" class="hc-error">{{ formError }}</text>
            <button class="hc-primary" :disabled="healthStore.isSaving" @tap="submitQuickLog">
              {{ healthStore.isSaving ? '保存中…' : '保存记录' }}
            </button>
          </view>
        </view>

        <view v-else-if="activeTab === 'periods'" class="hc-section">
          <view class="hc-card journal-card">
            <view class="washi-strip" />
            <text class="hc-card__title">{{ editingPeriodId ? '修正周期' : '新增周期' }}</text>
            <view class="hc-field hc-field--split">
              <view>
                <text class="hc-field__label">开始日期</text>
                <input v-model="periodForm.startDate" class="hc-input" placeholder="YYYY-MM-DD" />
              </view>
              <view>
                <text class="hc-field__label">结束日期</text>
                <input v-model="periodForm.endDate" class="hc-input" placeholder="可不填" />
              </view>
            </view>
            <view class="hc-field hc-field--split">
              <view>
                <text class="hc-field__label">周期天数</text>
                <input v-model="periodForm.cycleDays" class="hc-input" type="number" placeholder="28" />
              </view>
              <view>
                <text class="hc-field__label">经期天数</text>
                <input v-model="periodForm.periodDays" class="hc-input" type="number" placeholder="5" />
              </view>
            </view>
            <view class="hc-field">
              <text class="hc-field__label">备注</text>
              <input v-model="periodForm.note" class="hc-input" placeholder="可选" />
            </view>
            <text v-if="formError" class="hc-error">{{ formError }}</text>
            <view class="hc-actions">
              <button v-if="editingPeriodId" class="hc-secondary" @tap="resetPeriodForm">取消</button>
              <button class="hc-primary" :disabled="healthStore.isSaving" @tap="submitPeriod">
                {{ healthStore.isSaving ? '保存中…' : '保存周期' }}
              </button>
            </view>
          </view>

          <view class="hc-card journal-card">
            <view class="washi-strip" />
            <view class="hc-card__head">
              <text class="hc-card__title">历史周期</text>
              <text class="hc-card__count">{{ healthStore.periodCount }} 条</text>
            </view>
            <view v-if="healthStore.periods.length" class="hc-list">
              <view v-for="period in healthStore.periods" :key="period.id" class="hc-period-row">
                <view class="hc-period-row__body">
                  <text class="hc-period-row__title">{{ period.startDate }} - {{ period.endDate || '未结束' }}</text>
                  <text class="hc-period-row__meta">{{ period.cycleDays }} 天周期 · {{ period.periodDays }} 天经期</text>
                </view>
                <button class="hc-link" @tap="editPeriod(period.id)">编辑</button>
              </view>
            </view>
            <text v-else class="hc-card__hint">还没有周期记录。</text>
          </view>
        </view>

        <view v-else-if="activeTab === 'trends'" class="hc-section">
          <view class="hc-grid">
            <view class="hc-metric journal-card">
              <text class="hc-metric__label">平均周期</text>
              <text class="hc-metric__value">{{ trend?.cycleTrend.averageCycleDays ?? '暂无' }}</text>
            </view>
            <view class="hc-metric journal-card">
              <text class="hc-metric__label">平均经期</text>
              <text class="hc-metric__value">{{ trend?.cycleTrend.averagePeriodDays ?? '暂无' }}</text>
            </view>
            <view class="hc-metric journal-card">
              <text class="hc-metric__label">近 30 天</text>
              <text class="hc-metric__value">{{ trend?.loggingSummary.last30Days ?? 0 }}</text>
            </view>
            <view class="hc-metric journal-card">
              <text class="hc-metric__label">疼痛均值</text>
              <text class="hc-metric__value">{{ formatOptionalNumber(trend?.painTrend.average) }}</text>
            </view>
          </view>
          <view class="hc-card journal-card">
            <view class="washi-strip" />
            <text class="hc-card__title">症状频率</text>
            <view v-if="trend?.symptomFrequency.length" class="hc-tags">
              <text v-for="item in trend.symptomFrequency" :key="item.symptom" class="hc-tag">{{ symptomLabel(item.symptom) }} {{ item.count }}</text>
            </view>
            <text v-else class="hc-card__hint">暂无症状趋势。</text>
          </view>
          <view class="hc-card journal-card">
            <view class="washi-strip" />
            <text class="hc-card__title">心情分布</text>
            <view v-if="trend?.moodDistribution.length" class="hc-tags">
              <text v-for="item in trend.moodDistribution" :key="item.mood" class="hc-tag">{{ moodLabel(item.mood) }} {{ item.count }}</text>
            </view>
            <text v-else class="hc-card__hint">暂无心情趋势。</text>
          </view>
        </view>

        <view v-else class="hc-section">
          <view class="hc-card journal-card">
            <view class="washi-strip" />
            <text class="hc-card__title">周期设置</text>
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
import { formatHealthDate, formatOptionalNumber, useHealthCycleStore } from '../../stores/health-cycle'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import type { HealthCycleFlowLevel } from '../../services/health-cycle'

type TabKey = 'briefing' | 'quick' | 'periods' | 'trends' | 'settings'

const tabs: Array<{ key: TabKey; label: string }> = [
  { key: 'briefing', label: '日报' },
  { key: 'quick', label: '记录' },
  { key: 'periods', label: '周期' },
  { key: 'trends', label: '趋势' },
  { key: 'settings', label: '设置' }
]

const healthStore = useHealthCycleStore()
const activeTab = ref<TabKey>('briefing')
const formError = ref('')
const editingPeriodId = ref<string | null>(null)
const quickForm = reactive({
  logDate: '',
  flowLevel: '' as HealthCycleFlowLevel | '',
  painLevel: '',
  mood: '',
  symptoms: [] as string[],
  weight: '',
  note: ''
})
const periodForm = reactive({
  startDate: '',
  endDate: '',
  cycleDays: '',
  periodDays: '',
  note: ''
})
const settingsForm = reactive({
  timezone: 'Asia/Shanghai',
  averageCycleDays: '28',
  averagePeriodDays: '5',
  smartPredictionEnabled: true,
  periodStartEnabled: true,
  dailySummaryEnabled: true
})

const briefing = computed(() => healthStore.dailyBriefing)
const trend = computed(() => healthStore.trendSummary)
const flowOptions = computed(() => healthStore.options?.flowLevels ?? ['none', 'spotting', 'light', 'medium', 'heavy'])
const moodOptions = computed(() => (healthStore.options?.moods ?? ['calm', 'good', 'tired', 'irritable', 'anxious']).slice(0, 5))
const symptomOptions = computed(() => (healthStore.options?.symptoms ?? ['cramps', 'bloating', 'fatigue', 'headache']).slice(0, 6))
const confidenceText = computed(() => {
  const level = briefing.value?.summary.confidenceLevel
  if (level === 'high') return '高'
  if (level === 'medium') return '中'
  return '参考'
})
const weightChangeText = computed(() => {
  const change = briefing.value?.weightSummary.change
  if (!change || change.value === null) return '暂无可比较的体重变化。'
  const direction = change.direction === 'up' ? '增加' : change.direction === 'down' ? '减少' : '持平'
  return `较上次${direction} ${Math.abs(change.value)}kg。`
})

watch(() => healthStore.dailyBriefing?.date, date => {
  if (!quickForm.logDate && date) {
    quickForm.logDate = date
  }
})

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
  void loadDashboard()
})

async function loadDashboard () {
  const allowed = await ensureMainPageAccess()
  if (!allowed) return
  try {
    await healthStore.bootstrapDashboard()
    quickForm.logDate = healthStore.dailyBriefing?.date ?? quickForm.logDate
  } catch {
    return
  }
}

function changePain (delta: number) {
  const current = Number(quickForm.painLevel || 0)
  quickForm.painLevel = String(Math.min(10, Math.max(0, current + delta)))
}

function toggleSymptom (symptom: string) {
  if (quickForm.symptoms.includes(symptom)) {
    quickForm.symptoms = quickForm.symptoms.filter(item => item !== symptom)
    return
  }
  quickForm.symptoms = [...quickForm.symptoms, symptom]
}

async function submitQuickLog () {
  formError.value = ''
  try {
    const payload = {
      logDate: quickForm.logDate.trim() || undefined,
      flowLevel: quickForm.flowLevel || undefined,
      painLevel: quickForm.painLevel ? parseRequiredNumber(quickForm.painLevel, '疼痛') : undefined,
      mood: quickForm.mood || undefined,
      symptoms: quickForm.symptoms,
      weight: quickForm.weight ? parseRequiredNumber(quickForm.weight, '体重') : undefined,
      note: quickForm.note.trim() || undefined
    }
    if (!payload.flowLevel && payload.painLevel === undefined && !payload.mood && payload.symptoms.length === 0 && payload.weight === undefined && !payload.note) {
      throw new Error('至少填写一项记录')
    }
    await healthStore.quickLog(payload)
    Taro.showToast({ title: '已记录', icon: 'success' })
  } catch (error) {
    formError.value = getErrorMessage(error)
  }
}

async function submitPeriod () {
  formError.value = ''
  try {
    if (!periodForm.startDate.trim()) throw new Error('请填写开始日期')
    const payload = {
      startDate: periodForm.startDate.trim(),
      endDate: periodForm.endDate.trim() || undefined,
      cycleDays: periodForm.cycleDays ? parseRequiredNumber(periodForm.cycleDays, '周期天数') : undefined,
      periodDays: periodForm.periodDays ? parseRequiredNumber(periodForm.periodDays, '经期天数') : undefined,
      note: periodForm.note.trim() || undefined
    }
    if (editingPeriodId.value) {
      await healthStore.updatePeriod(editingPeriodId.value, payload)
    } else {
      await healthStore.createPeriod(payload)
    }
    resetPeriodForm()
    Taro.showToast({ title: '已保存', icon: 'success' })
  } catch (error) {
    formError.value = getErrorMessage(error)
  }
}

function editPeriod (periodId: string) {
  const period = healthStore.periods.find(item => item.id === periodId)
  if (!period) return
  editingPeriodId.value = period.id
  Object.assign(periodForm, {
    startDate: period.startDate,
    endDate: period.endDate ?? '',
    cycleDays: String(period.cycleDays),
    periodDays: String(period.periodDays),
    note: period.note ?? ''
  })
  activeTab.value = 'periods'
}

function resetPeriodForm () {
  editingPeriodId.value = null
  Object.assign(periodForm, {
    startDate: '',
    endDate: '',
    cycleDays: '',
    periodDays: '',
    note: ''
  })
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

function parseRequiredNumber (value: string, label: string) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed < 0) throw new Error(`请填写正确的${label}`)
  return parsed
}

function flowLabel (value: string) {
  const labels: Record<string, string> = {
    none: '无',
    spotting: '点滴',
    light: '少',
    medium: '中',
    heavy: '多'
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

.hc-hero {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24rpx;
  padding: 32rpx;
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
  flex-shrink: 0;
  width: 104rpx;
  height: 104rpx;
  align-items: center;
  justify-content: center;
  color: var(--primary);
}

.hc-tabs {
  display: grid;
  gap: 10rpx;
  grid-template-columns: repeat(5, minmax(0, 1fr));
}

.hc-tab {
  min-height: 68rpx;
  border: 2rpx solid var(--border);
  border-radius: 18rpx;
  background: rgba(255, 255, 255, 0.72);
  color: var(--text-secondary);
  font-size: 24rpx;
}

.hc-tab--active {
  background: var(--primary);
  color: #fff;
  font-weight: 700;
}

.hc-section {
  display: flex;
  flex-direction: column;
  gap: 22rpx;
}

.hc-grid {
  display: grid;
  gap: 18rpx;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.hc-metric {
  display: flex;
  min-height: 142rpx;
  flex-direction: column;
  justify-content: center;
  gap: 12rpx;
  padding: 24rpx;
}

.hc-metric__label {
  color: var(--text-secondary);
  font-size: 22rpx;
}

.hc-metric__value {
  color: var(--text);
  font-size: 32rpx;
  font-weight: 800;
}

.hc-card,
.hc-state {
  position: relative;
  padding: 30rpx;
}

.hc-state {
  display: flex;
  min-height: 280rpx;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 18rpx;
  color: var(--text-secondary);
  font-size: 25rpx;
}

.hc-state__action,
.hc-primary,
.hc-secondary {
  min-height: 76rpx;
  border-radius: 20rpx;
  font-size: 26rpx;
  font-weight: 700;
}

.hc-state__action,
.hc-primary {
  background: var(--primary);
  color: #fff;
}

.hc-secondary {
  border: 2rpx solid var(--border);
  color: var(--text-secondary);
}

.hc-card__head,
.hc-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
}

.hc-actions .hc-primary,
.hc-actions .hc-secondary {
  flex: 1;
}

.hc-card__title {
  display: block;
  color: var(--text);
  font-size: 30rpx;
  font-weight: 800;
}

.hc-card__body {
  display: block;
  margin-top: 16rpx;
  color: var(--text);
  font-size: 27rpx;
  line-height: 1.6;
}

.hc-card__hint,
.hc-card__count {
  display: block;
  margin-top: 12rpx;
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.45;
}

.hc-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  margin-top: 20rpx;
}

.hc-list__row,
.hc-period-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
  padding: 18rpx 0;
  border-top: 2rpx dashed var(--border);
}

.hc-list__date,
.hc-list__text,
.hc-period-row__title,
.hc-period-row__meta {
  display: block;
}

.hc-list__date {
  flex-shrink: 0;
  color: var(--primary);
  font-size: 23rpx;
  font-weight: 700;
}

.hc-list__text,
.hc-period-row__title {
  color: var(--text);
  font-size: 25rpx;
}

.hc-period-row__body {
  min-width: 0;
  flex: 1;
}

.hc-period-row__meta {
  margin-top: 8rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.hc-link {
  flex-shrink: 0;
  color: var(--primary);
  font-size: 24rpx;
  font-weight: 700;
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
  color: var(--text-secondary);
  font-size: 23rpx;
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

.hc-chips,
.hc-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.hc-chip,
.hc-tag,
.hc-toggle {
  min-height: 58rpx;
  padding: 0 20rpx;
  border: 2rpx solid var(--border);
  border-radius: 18rpx;
  background: rgba(255, 255, 255, 0.76);
  color: var(--text-secondary);
  font-size: 23rpx;
}

.hc-chip--active,
.hc-toggle--on {
  border-color: transparent;
  background: rgba(216, 93, 133, 0.16);
  color: var(--primary);
  font-weight: 700;
}

.hc-stepper {
  display: flex;
  width: 260rpx;
  height: 76rpx;
  align-items: center;
  justify-content: space-between;
  border: 2rpx solid var(--border);
  border-radius: 18rpx;
  background: rgba(255, 255, 255, 0.72);
}

.hc-stepper__btn {
  width: 76rpx;
  height: 72rpx;
  color: var(--primary);
  font-size: 34rpx;
  font-weight: 800;
}

.hc-stepper__value {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 800;
}

.hc-error {
  display: block;
  margin: 18rpx 0;
  color: #c84a72;
  font-size: 23rpx;
}

.hc-primary {
  width: 100%;
  margin-top: 24rpx;
}

.hc-toggle {
  width: 100%;
  margin-top: 18rpx;
  text-align: left;
}
</style>
