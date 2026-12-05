<template>
  <page-shell
    show-back
    back-title="周期设置"
    :back-fallback-url="HEALTH_CYCLE_ROUTE"
    :intercept-back="isDirty"
    @back="handleInterceptedBack"
  >
    <view class="hcs-page">
      <!-- 周期参数分组 -->
      <view class="hcs-card journal-card">
        <view class="washi-strip" />
        <view class="hcs-card__head">
          <health-cycle-icon name="hc-trend-cycle" size="30rpx" />
          <text class="hcs-card__title">周期基准参数</text>
        </view>

        <view class="hcs-row">
          <view class="hcs-row__copy">
            <text class="hcs-row__title">平均周期长度</text>
            <text class="hcs-row__sub">两次经期开始日之间的常见间隔</text>
          </view>
          <view class="hcs-stepper">
            <button class="hcs-stepper__btn" @tap="stepNumber('averageCycleDays', -1, 15, 90)">−</button>
            <text class="hcs-stepper__val">{{ form.averageCycleDays }}天</text>
            <button class="hcs-stepper__btn" @tap="stepNumber('averageCycleDays', 1, 15, 90)">+</button>
          </view>
        </view>

        <view class="hcs-row">
          <view class="hcs-row__copy">
            <text class="hcs-row__title">平均经期天数</text>
            <text class="hcs-row__sub">新建经期时会自动按此长度生成初始结束日</text>
          </view>
          <view class="hcs-stepper">
            <button class="hcs-stepper__btn" @tap="stepNumber('averagePeriodDays', -1, 1, 15)">−</button>
            <text class="hcs-stepper__val">{{ form.averagePeriodDays }}天</text>
            <button class="hcs-stepper__btn" @tap="stepNumber('averagePeriodDays', 1, 1, 15)">+</button>
          </view>
        </view>

        <view class="hcs-row hcs-row--last">
          <view class="hcs-row__copy">
            <text class="hcs-row__title">智能加权预测</text>
            <text class="hcs-row__sub">根据真实历史记录推算未来多轮经期与排卵日，绝不自动写入假记录</text>
          </view>
          <switch
            :color="themeStore.chrome.switchOn"
            :checked="form.smartPredictionEnabled"
            @change="e => handleSwitch('smartPredictionEnabled', e)"
          />
        </view>
      </view>

      <!-- 提醒偏好分组：全部采用原生开关样式 -->
      <view class="hcs-card journal-card">
        <view class="washi-strip" />
        <view class="hcs-card__head">
          <health-cycle-icon name="hc-settings-period-bell" size="30rpx" />
          <text class="hcs-card__title">贴心提醒开关</text>
        </view>

        <view class="hcs-row">
          <view class="hcs-row__copy">
            <text class="hcs-row__title">经期即将到来</text>
            <text class="hcs-row__sub">预计经期前温和提醒，提前做好准备</text>
          </view>
          <switch
            :color="themeStore.chrome.switchOn"
            :checked="form.periodStartEnabled"
            @change="e => handleSwitch('periodStartEnabled', e)"
          />
        </view>

        <view v-if="form.periodStartEnabled" class="hcs-row hcs-row--sub">
          <view class="hcs-row__copy">
            <text class="hcs-row__title">提前提醒天数</text>
            <text class="hcs-row__sub">0 天表示在预计开始当天提醒</text>
          </view>
          <view class="hcs-stepper">
            <button class="hcs-stepper__btn" @tap="stepNumber('periodStartOffsetDays', -1, 0, 7)">−</button>
            <text class="hcs-stepper__val">{{ form.periodStartOffsetDays }}天</text>
            <button class="hcs-stepper__btn" @tap="stepNumber('periodStartOffsetDays', 1, 0, 7)">+</button>
          </view>
        </view>

        <view class="hcs-row">
          <view class="hcs-row__copy">
            <text class="hcs-row__title">推迟观察提醒</text>
            <text class="hcs-row__sub">超过预计开始日未记录时温柔提醒</text>
          </view>
          <switch
            :color="themeStore.chrome.switchOn"
            :checked="form.delayedEnabled"
            @change="e => handleSwitch('delayedEnabled', e)"
          />
        </view>

        <view class="hcs-row">
          <view class="hcs-row__copy">
            <text class="hcs-row__title">排卵日提醒</text>
            <text class="hcs-row__sub">预计排卵日当天提醒留意身体变化</text>
          </view>
          <switch
            :color="themeStore.chrome.switchOn"
            :checked="form.ovulationEnabled"
            @change="e => handleSwitch('ovulationEnabled', e)"
          />
        </view>

        <view class="hcs-row">
          <view class="hcs-row__copy">
            <text class="hcs-row__title">排卵期窗口提醒</text>
            <text class="hcs-row__sub">进入前 5 后 4 排卵窗口期时提醒</text>
          </view>
          <switch
            :color="themeStore.chrome.switchOn"
            :checked="form.fertileWindowEnabled"
            @change="e => handleSwitch('fertileWindowEnabled', e)"
          />
        </view>

        <view class="hcs-row">
          <view class="hcs-row__copy">
            <text class="hcs-row__title">每日记录提醒</text>
            <text class="hcs-row__sub">提醒顺手记一笔体感，让预测更准</text>
          </view>
          <switch
            :color="themeStore.chrome.switchOn"
            :checked="form.dailySummaryEnabled"
            @change="e => handleSwitch('dailySummaryEnabled', e)"
          />
        </view>

        <view class="hcs-row hcs-row--last">
          <view class="hcs-row__copy">
            <text class="hcs-row__title">勿扰静默时段</text>
            <text class="hcs-row__sub">夜间休息时间段内不发送提醒</text>
          </view>
          <view class="hcs-quiet">
            <picker mode="time" :value="form.quietStart" @change="e => handleTimeChange('quietStart', e)">
              <text class="hcs-quiet__pill">{{ form.quietStart }}</text>
            </picker>
            <text class="hcs-quiet__sep">~</text>
            <picker mode="time" :value="form.quietEnd" @change="e => handleTimeChange('quietEnd', e)">
              <text class="hcs-quiet__pill">{{ form.quietEnd }}</text>
            </picker>
          </view>
        </view>
      </view>

      <!-- 时区分组 -->
      <view class="hcs-card journal-card">
        <view class="washi-strip" />
        <view class="hcs-card__head">
          <health-cycle-icon name="hc-settings-timezone" size="30rpx" />
          <text class="hcs-card__title">业务时区</text>
        </view>
        <view class="hcs-tz-presets">
          <button
            v-for="preset in timezonePresets"
            :key="preset.value"
            :class="['hcs-tz-chip', { 'hcs-tz-chip--active': form.timezone === preset.value }]"
            @tap="selectTimezone(preset.value)"
          >
            {{ preset.label }}
          </button>
        </view>
        <input v-model="form.timezone" class="hcs-input" placeholder="Asia/Shanghai" />
      </view>

      <view class="hcs-footer">
        <text v-if="formError" class="hcs-error">{{ formError }}</text>
        <button class="hcs-save" :disabled="healthStore.isSaving" @tap="submitSettings">
          <line-icon name="check" size="30rpx" />
          <text>{{ healthStore.isSaving ? '保存中…' : '保存设置' }}</text>
        </button>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, reactive, ref } from 'vue'
import LineIcon from '../../../components/line-icon/index.vue'
import PageShell from '../../../components/page-shell/index.vue'
import HealthCycleIcon from '../components/health-cycle-icon.vue'
import { HEALTH_CYCLE_ROUTE } from '../../../constants/navigation'
import { useHealthCycleStore } from '../../../stores/health-cycle'
import { useThemeStore } from '../../../stores/theme'
import { ensureMainPageAccess } from '../../../utils/auth-routing'
import { triggerLightHaptic, triggerMediumHaptic } from '../../../utils/haptics'
import { topUpSubscriptionsOnUserGesture } from '../../../utils/subscription-topup'

type SwitchEvent = { detail: { value: boolean } }
type TimePickerEvent = { detail: { value: string } }
type BooleanField =
  | 'smartPredictionEnabled'
  | 'periodStartEnabled'
  | 'delayedEnabled'
  | 'ovulationEnabled'
  | 'fertileWindowEnabled'
  | 'dailySummaryEnabled'
type NumberField = 'averageCycleDays' | 'averagePeriodDays' | 'periodStartOffsetDays'

const timezonePresets = [
  { label: '北京时间', value: 'Asia/Shanghai' },
  { label: '香港', value: 'Asia/Hong_Kong' },
  { label: '东京', value: 'Asia/Tokyo' },
  { label: 'UTC', value: 'UTC' }
]

const healthStore = useHealthCycleStore()
const themeStore = useThemeStore()
const formError = ref('')
const initialSnapshot = ref('')

const form = reactive({
  timezone: 'Asia/Shanghai',
  averageCycleDays: 28,
  averagePeriodDays: 5,
  smartPredictionEnabled: true,
  periodStartEnabled: true,
  periodStartOffsetDays: 1,
  delayedEnabled: true,
  ovulationEnabled: true,
  fertileWindowEnabled: true,
  dailySummaryEnabled: true,
  quietStart: '22:00',
  quietEnd: '08:00'
})

const isDirty = computed(() => Boolean(initialSnapshot.value) && initialSnapshot.value !== serializeForm())

useDidShow(() => {
  void loadSettings()
})

async function loadSettings () {
  const allowed = await ensureMainPageAccess()
  if (!allowed) return
  try {
    const settings = await healthStore.loadSettings(true)
    Object.assign(form, {
      timezone: settings.timezone,
      averageCycleDays: settings.averageCycleDays,
      averagePeriodDays: settings.averagePeriodDays,
      smartPredictionEnabled: settings.smartPredictionEnabled,
      periodStartEnabled: settings.reminders.periodStartEnabled,
      periodStartOffsetDays: settings.reminders.periodStartOffsetDays,
      delayedEnabled: settings.reminders.delayedEnabled,
      ovulationEnabled: settings.reminders.ovulationEnabled,
      fertileWindowEnabled: settings.reminders.fertileWindowEnabled,
      dailySummaryEnabled: settings.reminders.dailySummaryEnabled,
      quietStart: settings.reminders.quietHours.start,
      quietEnd: settings.reminders.quietHours.end
    })
    initialSnapshot.value = serializeForm()
  } catch (error) {
    Taro.showToast({ title: error instanceof Error ? error.message : '加载设置失败', icon: 'none' })
  }
}

function serializeForm () {
  return JSON.stringify({ ...form })
}

function stepNumber (field: NumberField, delta: number, min: number, max: number) {
  triggerLightHaptic()
  const next = Math.min(max, Math.max(min, form[field] + delta))
  form[field] = next
}

function handleSwitch (field: BooleanField, event: SwitchEvent) {
  triggerLightHaptic()
  form[field] = Boolean(event.detail.value)
}

function handleTimeChange (field: 'quietStart' | 'quietEnd', event: TimePickerEvent) {
  triggerLightHaptic()
  form[field] = event.detail.value
}

function selectTimezone (value: string) {
  triggerLightHaptic()
  form.timezone = value
}

async function handleInterceptedBack () {
  const { confirm } = await Taro.showModal({
    title: '放弃未保存修改？',
    content: '周期设置尚未保存，返回后更改将丢失。',
    confirmText: '放弃修改',
    confirmColor: themeStore.chrome.confirm,
    cancelText: '继续编辑'
  })
  if (!confirm) return
  initialSnapshot.value = serializeForm()
  Taro.navigateBack()
}

async function submitSettings () {
  topUpSubscriptionsOnUserGesture()
  formError.value = ''
  const timezone = form.timezone.trim() || 'Asia/Shanghai'
  try {
    await healthStore.updateSettings({
      timezone,
      averageCycleDays: form.averageCycleDays,
      averagePeriodDays: form.averagePeriodDays,
      smartPredictionEnabled: form.smartPredictionEnabled,
      autoFillEnabled: false,
      reminders: {
        periodStartEnabled: form.periodStartEnabled,
        periodStartOffsetDays: form.periodStartOffsetDays,
        delayedEnabled: form.delayedEnabled,
        ovulationEnabled: form.ovulationEnabled,
        fertileWindowEnabled: form.fertileWindowEnabled,
        dailySummaryEnabled: form.dailySummaryEnabled,
        quietHours: {
          start: form.quietStart,
          end: form.quietEnd
        }
      }
    })
    initialSnapshot.value = serializeForm()
    triggerMediumHaptic()
    Taro.showToast({ title: '设置已保存', icon: 'success' })
    setTimeout(() => {
      Taro.navigateBack()
    }, 360)
  } catch (error) {
    formError.value = error instanceof Error ? error.message : '保存失败'
  }
}
</script>

<style lang="scss">
.hcs-page {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  padding: 16rpx 26rpx 56rpx;
}

.hcs-card {
  position: relative;
  padding: 24rpx 24rpx 12rpx;
}

.hcs-card__head {
  display: flex;
  align-items: center;
  gap: 10rpx;
  margin-bottom: 14rpx;
}

.hcs-card__title {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.hcs-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
  padding: 20rpx 0;
  border-bottom: 1rpx solid var(--border-soft);
}

.hcs-row--sub {
  padding-left: 16rpx;
  border-left: 4rpx solid var(--primary-light);
}

.hcs-row--last {
  border-bottom: 0;
}

.hcs-row__copy {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 4rpx;
}

.hcs-row__title {
  color: var(--text);
  font-size: 26rpx;
  font-weight: 600;
}

.hcs-row__sub {
  color: var(--text-secondary);
  font-size: 21rpx;
  line-height: 1.45;
}

.hcs-stepper {
  display: inline-flex;
  align-items: center;
  gap: 12rpx;
  padding: 6rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper);
  flex-shrink: 0;
}

.hcs-stepper__btn {
  display: flex;
  width: 52rpx;
  height: 52rpx;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1rpx solid var(--border-soft);
  border-radius: 999rpx;
  background: var(--card);
  color: var(--primary-strong);
  font-size: 30rpx;
  font-weight: 700;
  line-height: 1;
}

.hcs-stepper__btn::after {
  border: 0;
}

.hcs-stepper__val {
  min-width: 78rpx;
  color: var(--text);
  font-family: var(--font-num);
  font-size: 26rpx;
  font-weight: 700;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.hcs-quiet {
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
  flex-shrink: 0;
}

.hcs-quiet__pill {
  display: inline-flex;
  height: 52rpx;
  align-items: center;
  justify-content: center;
  padding: 0 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper);
  color: var(--text);
  font-family: var(--font-num);
  font-size: 24rpx;
  font-weight: 600;
}

.hcs-quiet__sep {
  color: var(--text-tertiary);
  font-size: 22rpx;
}

.hcs-tz-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-bottom: 14rpx;
}

.hcs-tz-chip {
  display: inline-flex;
  height: 54rpx;
  align-items: center;
  justify-content: center;
  padding: 0 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper);
  color: var(--text-secondary);
  font-size: 22rpx;
}

.hcs-tz-chip::after {
  border: 0;
}

.hcs-tz-chip--active {
  border-color: var(--primary);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 600;
}

.hcs-input {
  width: 100%;
  height: 76rpx;
  margin-bottom: 12rpx;
  padding: 0 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--paper);
  color: var(--text);
  font-size: 25rpx;
  box-sizing: border-box;
}

.hcs-footer {
  margin-top: 8rpx;
}

.hcs-error {
  display: block;
  margin-bottom: 14rpx;
  color: var(--danger);
  font-size: 23rpx;
  text-align: center;
}

.hcs-save {
  display: flex;
  width: 100%;
  min-height: 84rpx;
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

.hcs-save[disabled] {
  opacity: 0.52;
}
</style>
