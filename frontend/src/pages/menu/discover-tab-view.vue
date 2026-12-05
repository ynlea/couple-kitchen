<template>
  <page-shell current-tab="discover" page-title="百宝箱" :embedded="true">
    <view class="discover-page">
      <view class="discover-intro journal-card">
        <view class="washi-strip" />
        <view class="discover-intro__orb" />
        <view class="discover-intro__icon">
          <line-icon name="toolbox" size="56rpx" />
        </view>
        <view class="discover-intro__copy">
          <text class="discover-intro__title">小家百宝箱</text>
          <text class="discover-intro__text">把生活里的小关心和回忆收在一起</text>
        </view>
        <line-icon class="discover-intro__petal" name="deco-petal" size="38rpx" />
      </view>
      <view v-if="isGuestMode" class="discover-guest-banner">
        <text class="discover-guest-banner__text">先逛逛这些小工具，登录后就能和另一半一起用</text>
        <button class="discover-guest-banner__action" @tap="handleGuestLogin">去登录</button>
      </view>

      <view
        v-for="group in toolGroups"
        :key="group.key"
        class="tool-section"
      >
        <view class="tool-section__head">
          <text class="tool-section__title">{{ group.title }}</text>
          <text class="tool-section__hint">{{ group.subtitle }}</text>
        </view>

          <button
            v-if="group.featured"
            class="tool-wide journal-card"
            hover-class="tool-card--pressed"
            @tap="openTool(group.featured)"
          >
            <view class="washi-strip" />
          <view class="tool-wide__icon">
            <line-icon :name="group.featured.icon" size="64rpx" />
          </view>
          <view class="tool-wide__body">
            <view class="tool-wide__head">
              <text class="tool-wide__title">{{ group.featured.title }}</text>
              <text
                v-if="toolWhispers[group.featured.key]"
                class="tool-whisper"
                :class="{ 'tool-whisper--alert': toolWhispers[group.featured.key]?.tone === 'alert' }"
              >
                {{ toolWhispers[group.featured.key]?.text }}
              </text>
            </view>
            <text class="tool-wide__desc">{{ group.featured.description }}</text>
          </view>
          <line-icon class="tool-wide__arrow" name="arrow-right" size="28rpx" />
        </button>

        <view class="tool-grid">
          <button
            v-for="tool in group.items"
            :key="tool.key"
            class="tool-tile journal-card"
            hover-class="tool-card--pressed"
            @tap="openTool(tool)"
          >
            <view class="tool-tile__top">
              <view class="tool-tile__icon">
                <line-icon :name="tool.icon" size="56rpx" />
              </view>
              <line-icon class="tool-tile__arrow" name="arrow-right" size="24rpx" />
            </view>
            <text class="tool-tile__title">{{ tool.title }}</text>
            <text
              v-if="toolWhispers[tool.key]"
              class="tool-tile__whisper"
              :class="{ 'tool-tile__whisper--alert': toolWhispers[tool.key]?.tone === 'alert' }"
            >
              {{ toolWhispers[tool.key]?.text }}
            </text>
            <text v-else class="tool-tile__desc">{{ tool.description }}</text>
          </button>
        </view>
      </view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, onMounted, ref, watch } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { CACHE_STALE_TIME } from '../../constants/cache'
import { queryKeys } from '../../constants/query-keys'
import { TOOLBOX_TOOLS } from '../../constants/toolbox'
import type { ToolboxTool } from '../../constants/toolbox'
import { listAnniversaries } from '../../services/anniversaries'
import { listCoupleNotes } from '../../services/couple-notes'
import type { HealthCycleCalendarResponse } from '../../services/health-cycle'
import { useAuthStore } from '../../stores/auth'
import { useHealthCycleStore } from '../../stores/health-cycle'
import { useHouseholdSpaceStore } from '../../stores/household-space'
import { useMedicineStore } from '../../stores/medicines'
import { useSessionQueryStore } from '../../stores/session-queries'
import { useSkyWingsStore } from '../../stores/sky-wings'
import type { Anniversary } from '../../types/anniversary'
import type { CoupleNote } from '../../types/couple-note'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic } from '../../utils/haptics'
import { requireLogin } from '../../utils/require-login'
import { topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'

interface ToolGroup {
  key: string
  title: string
  subtitle: string
  featured: ToolboxTool | null
  items: ToolboxTool[]
}

interface ToolWhisper {
  text: string
  tone?: 'soft' | 'alert'
}

const toolByKey = new Map<string, ToolboxTool>(
  TOOLBOX_TOOLS.filter(tool => !tool.disabled).map(tool => [tool.key, tool])
)

const toolGroups: ToolGroup[] = [
  {
    key: 'journal',
    title: '手帐回忆',
    subtitle: '把日常留成纪念',
    featured: toolByKey.get('couple-timeline') ?? null,
    items: ['anniversaries', 'couple-notes']
      .map(key => toolByKey.get(key))
      .filter((item): item is ToolboxTool => Boolean(item))
  },
  {
    key: 'life',
    title: '生活日常',
    subtitle: '彼此照顾的小管家',
    featured: toolByKey.get('health-cycle') ?? null,
    items: ['medicine-calculator', 'sky-wings']
      .map(key => toolByKey.get(key))
      .filter((item): item is ToolboxTool => Boolean(item))
  }
]

const props = defineProps<{
  active: boolean
}>()

const authStore = useAuthStore()
const queryStore = useSessionQueryStore()
const householdSpaceStore = useHouseholdSpaceStore()
const healthCycleStore = useHealthCycleStore()
const medicineStore = useMedicineStore()
const skyWingsStore = useSkyWingsStore()
const isGuestMode = computed(() => !authStore.isAuthenticated)

const anniversaryList = ref<Anniversary[]>(queryStore.peek<Anniversary[]>(queryKeys.anniversaries()) ?? [])
const noteList = ref<CoupleNote[]>(queryStore.peek<CoupleNote[]>(queryKeys.notes(null, '')) ?? [])
const todayCycleCalendar = ref<HealthCycleCalendarResponse | null>(null)

const toolWhispers = computed<Record<string, ToolWhisper | null>>(() => {
  if (isGuestMode.value) return {}

  const whispers: Record<string, ToolWhisper | null> = {}

  const stats = householdSpaceStore.space?.stats
  if (stats && (stats.totalOrders > 0 || stats.totalReviews > 0)) {
    whispers['couple-timeline'] = {
      text: `${stats.totalOrders} 餐 · ${stats.photoReviews} 图`,
      tone: 'soft'
    }
  }

  const upcomingAnniversary = anniversaryList.value
    .filter(item => !(item.recurrence === 'once' && item.daysUntil < 0))
    .slice()
    .sort((left, right) => left.daysUntil - right.daysUntil)[0]
  if (upcomingAnniversary) {
    whispers.anniversaries = upcomingAnniversary.daysUntil === 0
      ? { text: `今天 · ${upcomingAnniversary.title}`, tone: 'alert' }
      : { text: `还有 ${upcomingAnniversary.daysUntil} 天 · ${upcomingAnniversary.title}`, tone: 'soft' }
  }

  if (noteList.value.length > 0) {
    const pinnedCount = noteList.value.filter(note => note.pinned).length
    whispers['couple-notes'] = {
      text: pinnedCount > 0 ? `${pinnedCount} 条置顶 · 共 ${noteList.value.length} 条` : `已收进 ${noteList.value.length} 条小事`,
      tone: 'soft'
    }
  }

  const cycleSummary = todayCycleCalendar.value?.summary
  const todayEntry = todayCycleCalendar.value?.days.find(day => day.isToday)
  if (cycleSummary && cycleSummary.statusKey !== 'empty') {
    let text = cycleSummary.headline
    if (cycleSummary.statusKey === 'delayed' && cycleSummary.delayedDays) {
      text = `预计已推迟 ${cycleSummary.delayedDays} 天`
    } else if (cycleSummary.statusKey !== 'menstrual' && cycleSummary.statusKey !== 'ovulation' && cycleSummary.daysUntilNextPeriod !== null) {
      text = cycleSummary.daysUntilNextPeriod === 0
        ? '预计今日经期'
        : `距下次经期 ${cycleSummary.daysUntilNextPeriod} 天`
    }
    whispers['health-cycle'] = {
      text,
      tone: cycleSummary.statusKey === 'menstrual' || cycleSummary.statusKey === 'delayed' ? 'alert' : 'soft'
    }
  } else if (todayEntry?.cyclePhase?.label) {
    const daySuffix = todayEntry.cyclePhase.cycleDay ? `第 ${todayEntry.cyclePhase.cycleDay} 天` : ''
    whispers['health-cycle'] = {
      text: daySuffix ? `${todayEntry.cyclePhase.label} · ${daySuffix}` : todayEntry.cyclePhase.label,
      tone: todayEntry.phase === 'period' ? 'alert' : 'soft'
    }
  }

  if (medicineStore.lowStockMedicines.length > 0) {
    whispers['medicine-calculator'] = {
      text: `${medicineStore.lowStockMedicines.length} 种余量提醒`,
      tone: 'alert'
    }
  } else if (medicineStore.summary.total > 0) {
    whispers['medicine-calculator'] = {
      text: `在服 ${medicineStore.summary.total} 种`,
      tone: 'soft'
    }
  }

  if (skyWingsStore.accountViews.length > 0) {
    const top = skyWingsStore.accountViews.reduce((best, item) => (
      item.currentWings > best.currentWings ? item : best
    ), skyWingsStore.accountViews[0])
    whispers['sky-wings'] = {
      text: `${top.currentWings} 翼 · ${top.wingLevel.level}翼`,
      tone: 'soft'
    }
  }

  return whispers
})

let lastActivatedAt = 0

function activateView () {
  const now = Date.now()
  if (now - lastActivatedAt < 120) return
  lastActivatedAt = now
  void loadDashboardWhispers()
}

onMounted(() => {
  if (props.active) activateView()
})

watch(() => props.active, (next, prev) => {
  if (next && prev === false) activateView()
})

useDidShow(() => {
  if (props.active) activateView()
})

function formatLocalToday () {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

async function loadDashboardWhispers () {
  const allowed = await ensureMainPageAccess({ allowGuest: true })
  if (!allowed || isGuestMode.value) return
  const token = authStore.accessToken
  if (!token) return

  const today = formatLocalToday()
  const cachedCalendar = healthCycleStore.getCachedCalendar({ startDate: today, endDate: today })
  if (cachedCalendar) todayCycleCalendar.value = cachedCalendar

  await Promise.allSettled([
    householdSpaceStore.loadSpace(),
    queryStore
      .ensure(queryKeys.anniversaries(), CACHE_STALE_TIME.journal, async () => listAnniversaries(token))
      .then(items => { anniversaryList.value = items }),
    queryStore
      .ensure(queryKeys.notes(null, ''), CACHE_STALE_TIME.journal, async () => listCoupleNotes(token))
      .then(items => { noteList.value = items }),
    healthCycleStore
      .prefetchCalendar({ startDate: today, endDate: today })
      .then(cal => { todayCycleCalendar.value = cal }),
    medicineStore.loadMedicines(),
    skyWingsStore.syncWithCloud({ silent: true })
  ])
}

function openTool (tool: ToolboxTool) {
  if (!tool.route || tool.disabled) return
  triggerLightHaptic()
  // 游客点工具:懒触发登录,登录后进入对应工具页
  if (!authStore.isAuthenticated) {
    void requireLogin(`使用「${tool.title}」`)
    return
  }
  topUpSubscriptionsOnUserGesture()
  Taro.navigateTo({ url: tool.route })
}

function handleGuestLogin () {
  void requireLogin('使用百宝箱')
}
</script>

<style lang="scss">
.discover-page {
  padding: 16rpx 0 calc(var(--tab-height) + 36rpx + env(safe-area-inset-bottom));
}

.discover-intro {
  position: relative;
  display: flex;
  align-items: center;
  gap: 18rpx;
  margin: 0 28rpx 22rpx;
  padding: 24rpx 22rpx;
  overflow: hidden;
  border: 1rpx solid var(--border);
  background: linear-gradient(135deg, var(--primary-bg) 0%, var(--card) 58%, var(--paper-warm) 100%);
  box-shadow: var(--card-shadow);
}

.discover-intro__orb {
  position: absolute;
  top: -54rpx;
  right: -34rpx;
  width: 180rpx;
  height: 180rpx;
  border-radius: 50%;
  background: radial-gradient(circle, var(--deco-petal-soft) 0%, transparent 72%);
  pointer-events: none;
}

.discover-intro__icon {
  position: relative;
  z-index: 2;
  display: flex;
  width: 78rpx;
  height: 78rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 1rpx solid var(--border-soft);
  border-radius: 22rpx;
  background: var(--card);
}

.discover-intro__copy {
  position: relative;
  z-index: 2;
  min-width: 0;
  flex: 1;
}

.discover-intro__title {
  display: block;
  color: var(--text);
  font-size: 31rpx;
  font-weight: 700;
  line-height: 1.25;
}

.discover-intro__text {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.45;
}

.discover-intro__petal {
  position: relative;
  z-index: 2;
  flex-shrink: 0;
  opacity: 0.78;
}

.discover-guest-banner {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin: 0 28rpx 26rpx;
  padding: 18rpx 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-card);
  background: var(--card);
  box-shadow: var(--card-shadow-sm);
}

.discover-guest-banner__text {
  flex: 1;
  min-width: 0;
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.5;
  text-align: left;
}

.discover-guest-banner__action {
  flex-shrink: 0;
  height: 58rpx;
  padding: 0 26rpx;
  line-height: 58rpx;
  border-radius: var(--radius-pill);
  color: #fff;
  font-size: 23rpx;
  font-weight: 600;
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  box-shadow: var(--cta-shadow);
}

.tool-section {
  padding: 0 28rpx;
  margin-bottom: 30rpx;
}

.tool-section__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 16rpx;
  padding: 0 6rpx;
}

.tool-section__title {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 600;
}

.tool-section__hint {
  color: var(--text-muted);
  font-size: 21rpx;
}

.tool-wide {
  position: relative;
  display: flex;
  width: 100%;
  align-items: center;
  gap: 20rpx;
  margin: 0 0 18rpx;
  padding: 24rpx 22rpx;
  overflow: hidden;
  border: 1rpx solid var(--border-soft);
  color: var(--text);
  text-align: left;
  box-shadow: var(--card-shadow-sm);
  transition: background-color 140ms ease, transform 140ms ease;
}

.tool-wide::after,
.tool-tile::after,
.discover-guest-banner__action::after {
  border: 0;
}

.tool-wide__icon {
  display: flex;
  width: 92rpx;
  height: 92rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 24rpx;
  background: var(--primary-bg);
}

.tool-wide__body {
  flex: 1;
  min-width: 0;
}

.tool-wide__head {
  display: flex;
  align-items: center;
  gap: 12rpx;
  min-width: 0;
}

.tool-whisper {
  flex-shrink: 0;
  max-width: 240rpx;
  overflow: hidden;
  padding: 4rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 20rpx;
  font-weight: 600;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tool-whisper--alert {
  background: var(--danger-bg);
  color: var(--danger);
}

.tool-wide__title,
.tool-wide__desc,
.tool-tile__title,
.tool-tile__desc {
  display: block;
}

.tool-wide__title {
  color: var(--text);
  font-size: 29rpx;
  font-weight: 600;
  line-height: 1.35;
  flex-shrink: 0;
}

.tool-wide__desc {
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.48;
}

.tool-wide__arrow {
  flex-shrink: 0;
  color: var(--text-muted);
}

.tool-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18rpx;
}

.tool-tile {
  display: flex;
  width: 100%;
  min-height: 214rpx;
  flex-direction: column;
  align-items: stretch;
  justify-content: flex-start;
  margin: 0;
  padding: 22rpx 20rpx;
  border: 1rpx solid var(--border-soft);
  color: var(--text);
  text-align: left;
  box-shadow: var(--card-shadow-sm);
  transition: background-color 140ms ease, transform 140ms ease;
}

.tool-tile__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 18rpx;
}

.tool-tile__icon {
  display: flex;
  width: 78rpx;
  height: 78rpx;
  align-items: center;
  justify-content: center;
  border-radius: 22rpx;
  background: var(--paper-warm);
}

.tool-tile__arrow {
  margin-top: 8rpx;
  color: var(--text-muted);
}

.tool-tile__title {
  color: var(--text);
  font-size: 27rpx;
  font-weight: 600;
  line-height: 1.35;
}

.tool-tile__whisper {
  display: inline-block;
  align-self: flex-start;
  max-width: 100%;
  margin-top: 10rpx;
  overflow: hidden;
  padding: 5rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 20rpx;
  font-weight: 600;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tool-tile__whisper--alert {
  background: var(--danger-bg);
  color: var(--danger);
}

.tool-tile__desc {
  display: -webkit-box;
  margin-top: 6rpx;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 21rpx;
  line-height: 1.45;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.tool-card--pressed {
  background: var(--paper-warm);
  transform: scale(0.988);
}
</style>
