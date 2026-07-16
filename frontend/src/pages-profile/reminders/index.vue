<template>
  <page-shell show-back back-title="提醒设置">
    <view class="reminder-page">
      <view class="reminder-heading">
        <view class="reminder-heading__icon">
          <line-icon name="wechat-reminder-bell" size="86rpx" />
        </view>
        <view class="reminder-heading__copy">
          <text class="reminder-heading__eyebrow">REMINDERS</text>
          <text class="reminder-heading__title">微信提醒</text>
          <text class="reminder-heading__desc">纪念日、经期、补药和小事备忘提醒统一保管</text>
        </view>
        <line-icon class="reminder-heading__petal" name="deco-petal" size="46rpx" />
      </view>

      <view v-if="isLoading && !preference" class="reminder-state journal-card">
        <view class="washi-strip" />
        <line-icon name="wechat-reminder-bell" size="82rpx" />
        <text>正在整理提醒簿</text>
      </view>

      <view v-else-if="loadError && !preference" class="reminder-state journal-card">
        <view class="washi-strip" />
        <line-icon name="info" size="82rpx" />
        <text>{{ loadError }}</text>
        <button class="reminder-state__action" @tap="refreshPreferences">重新加载</button>
      </view>

      <view v-else-if="preference" class="reminder-content">
        <view class="reminder-master journal-card">
          <view class="washi-strip" />
          <line-icon class="reminder-master__deco" name="deco-corner" size="116rpx" />
          <view class="reminder-master__row">
            <view class="reminder-master__copy">
              <text class="reminder-master__title">微信提醒</text>
              <text class="reminder-master__hint">{{ preference.wechat.hint }}</text>
            </view>
            <switch
              :color="themeStore.chrome.switchOn"
              :checked="preference.effectiveEnabled"
              :disabled="isSaving"
              @change="changeMasterSwitch"
            />
          </view>
        </view>

        <view class="reminder-master journal-card">
          <view class="washi-strip" />
          <view class="reminder-master__row">
            <view class="reminder-master__copy">
              <text class="reminder-master__title">工作任务通知</text>
              <text class="reminder-master__hint">Agent 完成工作后即时通知，不受上方日常提醒开关影响</text>
            </view>
            <switch :color="themeStore.chrome.switchOn" :checked="preference.workTaskEnabled" :disabled="isSaving" @change="changeWorkTaskSwitch" />
          </view>
        </view>

        <view class="reminder-rules journal-card">
          <view class="washi-strip" />
          <view class="rule-group">
            <view class="rule-group__head">
              <line-icon name="calendar-date" size="40rpx" />
              <text>纪念日</text>
            </view>
            <view class="rule-chips">
              <view
                v-for="offset in anniversaryOptions"
                :key="offset"
                :class="['rule-chip', { 'rule-chip--active': preference.anniversaryOffsets.includes(offset) }]"
                role="button"
                @tap="togglePreset('anniversaryOffsets', offset)"
              >
                {{ formatOffset(offset) }}
              </view>
            </view>
          </view>

          <view class="rule-divider" />

          <view class="rule-group">
            <view class="rule-group__head">
              <line-icon name="period-tracker" size="40rpx" />
              <text>预计经期开始</text>
            </view>
            <view class="rule-chips">
              <view
                v-for="offset in periodOptions"
                :key="offset"
                :class="['rule-chip', { 'rule-chip--active': preference.periodStartOffsets.includes(offset) }]"
                role="button"
                @tap="togglePreset('periodStartOffsets', offset)"
              >
                {{ formatOffset(offset) }}
              </view>
            </view>
          </view>

          <view class="rule-divider" />

          <view class="rule-group">
            <view class="rule-group__head">
              <line-icon name="medicine-restock-reminder" size="40rpx" />
              <text>补药</text>
            </view>
            <view class="rule-chips">
              <view
                v-for="day in medicineOptions"
                :key="day"
                :class="['rule-chip', { 'rule-chip--active': preference.medicineRemainingDays.includes(day) }]"
                role="button"
                @tap="togglePreset('medicineRemainingDays', day)"
              >
                剩 {{ day }} 天
              </view>
            </view>
          </view>
        </view>

        <view class="quiet-card journal-card">
          <view class="washi-strip" />
          <view class="quiet-card__head">
            <view>
              <text class="quiet-card__title">免打扰时间</text>
              <text class="quiet-card__desc">{{ quietSummary }}</text>
            </view>
            <switch
              :color="themeStore.chrome.switchOn"
              :checked="preference.quietHoursEnabled"
              :disabled="isSaving"
              @change="changeQuietHoursEnabled"
            />
          </view>
          <view class="quiet-time-row">
            <picker mode="time" :value="preference.quietHours.start" @change="changeQuietTime('start', $event)">
              <view class="quiet-time-box">
                <text>开始</text>
                <text>{{ preference.quietHours.start }}</text>
              </view>
            </picker>
            <line-icon class="quiet-time-row__arrow" name="arrow-right" size="34rpx" />
            <picker mode="time" :value="preference.quietHours.end" @change="changeQuietTime('end', $event)">
              <view class="quiet-time-box">
                <text>结束</text>
                <text>{{ preference.quietHours.end }}</text>
              </view>
            </picker>
          </view>
        </view>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import Taro from '@tarojs/taro'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { CACHE_STALE_TIME } from '../../constants/cache'
import { queryKeys } from '../../constants/query-keys'
import {
  getNotificationPreferences,
  getNotificationTemplateConfig,
  saveNotificationSubscriptionGrant,
  syncNotificationPreferences,
  updateNotificationPreferences,
  type NotificationKind,
  type NotificationPreferencesResponse,
  type NotificationSyncStatus,
  type UpdateNotificationPreferencesPayload
} from '../../services/notifications'
import { useAuthStore } from '../../stores/auth'
import { useSessionQueryStore } from '../../stores/session-queries'
import { useThemeStore } from '../../stores/theme'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { rememberSubscriptionGrants } from '../../utils/subscription-topup'

const themeStore = useThemeStore()

type PresetField = 'anniversaryOffsets' | 'periodStartOffsets' | 'medicineRemainingDays'

const anniversaryOptions = [30, 14, 7, 3, 1, 0]
const periodOptions = [7, 5, 3, 1, 0]
const medicineOptions = [14, 7, 5, 3, 1]
const subscriptionKinds: NotificationKind[] = ['anniversary_reminder', 'health_cycle_reminder', 'medicine_restock_reminder', 'couple_note_reminder']

const authStore = useAuthStore()
const queryStore = useSessionQueryStore()
const preference = ref<NotificationPreferencesResponse | null>(queryStore.peek<NotificationPreferencesResponse>(queryKeys.notificationPreferences()) ?? null)
const isLoading = ref(false)
const isSaving = ref(false)
const loadError = ref('')

const quietSummary = computed(() => {
  if (!preference.value) return ''
  return preference.value.quietHoursEnabled
    ? `${preference.value.quietHours.start} 至 ${preference.value.quietHours.end} 暂停扫描`
    : '已关闭，全天候扫描提醒节点'
})

async function getAccessToken () {
  if (!authStore.accessToken) await authStore.bootstrap()
  if (!authStore.accessToken) throw new Error('请先登录')
  return authStore.accessToken
}

async function loadPreferences (force = false) {
  const key = queryKeys.notificationPreferences()
  const cached = queryStore.peek<NotificationPreferencesResponse>(key)
  if (cached) preference.value = cached
  isLoading.value = !cached
  loadError.value = ''
  try {
    await ensureMainPageAccess()
    const token = await getAccessToken()
    preference.value = await queryStore.ensure(key, CACHE_STALE_TIME.preferences, async () => getNotificationPreferences(token), { force })
    rememberSubscriptionGrants(preference.value?.grants, token)
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '提醒设置加载失败'
  } finally {
    isLoading.value = false
  }
}

function refreshPreferences () {
  void loadPreferences(true)
}

async function savePreference (payload: UpdateNotificationPreferencesPayload) {
  if (isSaving.value) return
  isSaving.value = true
  try {
    const token = await getAccessToken()
    preference.value = await updateNotificationPreferences(token, payload)
    queryStore.set(queryKeys.notificationPreferences(), CACHE_STALE_TIME.preferences, preference.value)
    rememberSubscriptionGrants(preference.value?.grants, token)
  } catch (error) {
    Taro.showToast({ title: error instanceof Error ? error.message : '保存失败', icon: 'none' })
  } finally {
    isSaving.value = false
  }
}

async function changeMasterSwitch (event: { detail?: { value?: boolean } }) {
  const checked = event.detail?.value === true
  if (!checked) {
    await savePreference({ enabled: false })
    return
  }

  if (isSaving.value) return
  isSaving.value = true
  try {
    const token = await getAccessToken()
    const { statuses, keepChoice, acceptedCount, skippedPopup } = await ensureSubscriptionsForEnable(token)
    await syncNotificationPreferences(token, { templateStatuses: statuses, keepChoice })
    preference.value = await updateNotificationPreferences(token, { enabled: true })
    queryStore.set(queryKeys.notificationPreferences(), CACHE_STALE_TIME.preferences, preference.value)
    rememberSubscriptionGrants(preference.value?.grants, token)
    Taro.showToast({
      title: acceptedCount
        ? (skippedPopup ? '已开启微信提醒' : `已开启 ${acceptedCount} 类提醒`)
        : '微信提醒未开启',
      icon: 'none'
    })
  } catch (error) {
    Taro.showToast({ title: error instanceof Error ? error.message : '开启失败', icon: 'none' })
  } finally {
    isSaving.value = false
    await loadPreferences(true)
  }
}

async function changeWorkTaskSwitch (event: { detail?: { value?: boolean } }) {
  const checked = event.detail?.value === true
  if (!checked) {
    await savePreference({ workTaskEnabled: false })
    return
  }
  if (isSaving.value) return
  isSaving.value = true
  try {
    const token = await getAccessToken()
    const { statuses } = await ensureSubscriptionsForEnable(token, ['work_task_completion'])
    await syncNotificationPreferences(token, { templateStatuses: statuses })
    preference.value = await updateNotificationPreferences(token, { workTaskEnabled: true })
    queryStore.set(queryKeys.notificationPreferences(), CACHE_STALE_TIME.preferences, preference.value)
    rememberSubscriptionGrants(preference.value?.grants, token)
    Taro.showToast({ title: '已开启工作任务通知', icon: 'none' })
  } catch (error) {
    Taro.showToast({ title: error instanceof Error ? error.message : '开启失败', icon: 'none' })
  } finally {
    isSaving.value = false
    await loadPreferences(true)
  }
}

type ConfiguredTemplate = { kind: NotificationKind; templateId: string }

async function ensureSubscriptionsForEnable (token: string, kinds: NotificationKind[] = subscriptionKinds) {
  const configs = await Promise.all(kinds.map(kind => getNotificationTemplateConfig(token, kind)))
  // Missing templates stay skippable so a later-configured kind does not block onboarding.
  const configured = configs
    .map((config, index) => ({ kind: kinds[index], templateId: config.templateId }))
    .filter((item): item is ConfiguredTemplate => Boolean(item.templateId))
  if (!configured.length) {
    throw new Error('微信提醒暂时不可用，请稍后再试')
  }

  const subscriptions = await getWechatSubscriptionsSetting()
  if (subscriptions?.mainSwitch === false) {
    throw new Error('微信订阅消息已关闭，请在小程序设置中打开')
  }

  const itemSettings = subscriptions?.itemSettings ?? {}
  const alwaysAccept: ConfiguredTemplate[] = []
  const alwaysBlocked: ConfiguredTemplate[] = []
  const needsPrompt: ConfiguredTemplate[] = []

  for (const item of configured) {
    const setting = itemSettings[item.templateId]
    if (setting === 'accept') alwaysAccept.push(item)
    else if (setting === 'reject' || setting === 'ban') alwaysBlocked.push(item)
    else needsPrompt.push(item)
  }

  const statusByKind = new Map<NotificationKind, NotificationSyncStatus>()
  // Always-kept accept counts as subscribed; do not gate on local available_count.
  alwaysAccept.forEach(item => statusByKind.set(item.kind, 'accepted'))
  alwaysBlocked.forEach(item => {
    statusByKind.set(item.kind, itemSettings[item.templateId] === 'ban' ? 'ban' : 'rejected')
  })

  // One user gesture can only call requestSubscribeMessage once (max 3 templates).
  // Prefer templates that still need a prompt; leftover slots top up always-accept silently.
  const promptBatch = needsPrompt.slice(0, 3)
  const silentBatch = alwaysAccept.slice(0, Math.max(0, 3 - promptBatch.length))
  const requestBatch = [...promptBatch, ...silentBatch]
  const grantedKinds = new Set<NotificationKind>()

  if (requestBatch.length) {
    const templateIds = requestBatch.map(item => item.templateId)
    const result = await Taro.requestSubscribeMessage({ tmplIds: templateIds })
    requestBatch.forEach((item, index) => {
      const status = mapSubscribeStatus(result[templateIds[index]] as string | undefined)
      statusByKind.set(item.kind, status)
      grantedKinds.add(item.kind)
    })
  }

  // Only persist grants for templates actually returned by this subscribe call.
  // Always-accept without a fresh grant must not fake-increment available_count.
  await Promise.all(
    [...grantedKinds].map(kind => {
      const status = statusByKind.get(kind) ?? 'rejected'
      return saveNotificationSubscriptionGrant(token, kind, status === 'accepted' ? 'accepted' : 'rejected')
    })
  )

  // After this gesture, refresh always-kept flags for snapshot/keepChoice.
  const afterItems = (await getWechatSubscriptionsSetting())?.itemSettings ?? {}
  for (const item of configured) {
    if (afterItems[item.templateId] === 'accept') {
      statusByKind.set(item.kind, 'accepted')
    }
  }

  const statuses = configured.map(item => ({
    kind: item.kind,
    status: statusByKind.get(item.kind) ?? 'rejected' as NotificationSyncStatus
  }))
  const hasAlwaysAccept = alwaysAccept.length > 0
    || configured.some(item => afterItems[item.templateId] === 'accept')

  return {
    statuses,
    keepChoice: hasAlwaysAccept,
    acceptedCount: statuses.filter(item => item.status === 'accepted').length,
    skippedPopup: needsPrompt.length === 0
  }
}

async function getWechatSubscriptionsSetting () {
  try {
    const setting = await Taro.getSetting({ withSubscriptions: true })
    return setting.subscriptionsSetting as {
      mainSwitch?: boolean
      itemSettings?: Record<string, string>
    } | undefined
  } catch {
    return undefined
  }
}

function mapSubscribeStatus (status: string | undefined): NotificationSyncStatus {
  if (status === 'accept') return 'accepted'
  if (status === 'ban') return 'ban'
  if (status === 'filter') return 'filter'
  return 'rejected'
}

async function togglePreset (field: PresetField, value: number) {
  if (!preference.value || isSaving.value) return
  const current = preference.value[field]
  const next = current.includes(value)
    ? current.filter(item => item !== value)
    : [...current, value].sort((left, right) => right - left)
  if (!next.length) {
    Taro.showToast({ title: '至少保留一个提醒节点', icon: 'none' })
    return
  }
  await savePreference({ [field]: next })
}

async function changeQuietHoursEnabled (event: { detail?: { value?: boolean } }) {
  await savePreference({ quietHoursEnabled: event.detail?.value === true })
}

async function changeQuietTime (field: 'start' | 'end', event: { detail?: { value?: string } }) {
  if (!preference.value || !event.detail?.value) return
  await savePreference({
    quietHours: {
      ...preference.value.quietHours,
      [field]: event.detail.value
    }
  })
}

function formatOffset (offset: number) {
  return offset === 0 ? '当天' : `${offset} 天前`
}

void loadPreferences()
</script>

<style lang="scss">
.reminder-page {
  min-height: 100%;
  box-sizing: border-box;
  padding: 12rpx 30rpx calc(52rpx + env(safe-area-inset-bottom));
}

.reminder-heading {
  position: relative;
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 10rpx 4rpx 28rpx;
}

.reminder-heading__icon {
  display: flex;
  width: 116rpx;
  height: 116rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 2rpx solid var(--border);
  border-radius: 34rpx 12rpx 34rpx 12rpx;
  background: var(--primary-bg);
  color: var(--primary);
}

.reminder-heading__copy {
  min-width: 0;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6rpx;
}

.reminder-heading__eyebrow {
  color: var(--primary);
  font-size: 20rpx;
  font-weight: 800;
  letter-spacing: 0;
}

.reminder-heading__title {
  color: var(--text);
  font-size: 38rpx;
  font-weight: 800;
  line-height: 1.2;
}

.reminder-heading__desc {
  color: var(--text-secondary);
  font-size: 24rpx;
  line-height: 1.45;
}

.reminder-heading__petal {
  position: absolute;
  right: 12rpx;
  top: 10rpx;
  opacity: 0.58;
  pointer-events: none;
}

.reminder-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
  padding: 72rpx 32rpx;
  color: var(--text-secondary);
  font-size: 26rpx;
}

.reminder-state__action {
  height: 72rpx;
  margin-top: 8rpx;
  padding: 0 28rpx;
  border: 0;
  border-radius: 6rpx 22rpx 22rpx 6rpx;
  background: var(--primary);
  color: #fff;
  font-size: 24rpx;
  line-height: 72rpx;
}

.reminder-state__action::after {
  border: 0;
}

.reminder-content {
  display: flex;
  flex-direction: column;
  gap: 22rpx;
}

.reminder-master,
.reminder-rules,
.quiet-card {
  position: relative;
  box-sizing: border-box;
  overflow: hidden;
}

.reminder-master {
  padding: 32rpx 28rpx;
}

.reminder-master__deco {
  position: absolute;
  right: -18rpx;
  bottom: -22rpx;
  z-index: 1;
  opacity: 0.16;
  pointer-events: none;
}

.reminder-master__row {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 22rpx;
}

.reminder-master__copy {
  min-width: 0;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 10rpx;
}

.reminder-master__title {
  color: var(--text);
  font-size: 32rpx;
  font-weight: 800;
}

.reminder-master__hint {
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.45;
}

.reminder-rules {
  padding: 30rpx 26rpx;
}

.rule-group {
  position: relative;
  z-index: 2;
}

.rule-group__head {
  display: flex;
  align-items: center;
  gap: 10rpx;
  color: var(--text);
  font-size: 26rpx;
  font-weight: 800;
}

.rule-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 14rpx;
  margin-top: 18rpx;
}

.rule-chip {
  min-width: 104rpx;
  box-sizing: border-box;
  padding: 16rpx 18rpx;
  border: 2rpx dashed var(--border-strong);
  border-radius: 6rpx 22rpx 22rpx 6rpx;
  background: rgba(255, 247, 250, 0.72);
  color: var(--text-secondary);
  font-size: 23rpx;
  font-weight: 700;
  text-align: center;
}

.rule-chip--active {
  border-style: solid;
  background: var(--primary-bg);
  color: var(--primary);
}

.rule-divider {
  position: relative;
  z-index: 2;
  height: 2rpx;
  margin: 26rpx 0;
  background: linear-gradient(90deg, transparent, var(--brand-shadow), transparent);
}

.quiet-card {
  padding: 30rpx 26rpx;
}

.quiet-card__head {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
}

.quiet-card__title {
  display: block;
  color: var(--text);
  font-size: 28rpx;
  font-weight: 800;
}

.quiet-card__desc {
  display: block;
  margin-top: 8rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.45;
}

.quiet-time-row {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 14rpx;
  margin-top: 24rpx;
}

.quiet-time-row picker {
  flex: 1;
}

.quiet-time-box {
  display: flex;
  min-width: 0;
  height: 86rpx;
  box-sizing: border-box;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  padding: 0 20rpx;
  border: 2rpx solid var(--border);
  border-radius: 6rpx 22rpx 22rpx 6rpx;
  background: #fff;
}

.quiet-time-box text:first-child {
  color: var(--text-secondary);
  font-size: 22rpx;
}

.quiet-time-box text:last-child {
  color: var(--text);
  font-size: 27rpx;
  font-weight: 800;
}

.quiet-time-row__arrow {
  flex-shrink: 0;
  color: var(--text-secondary);
}
</style>
