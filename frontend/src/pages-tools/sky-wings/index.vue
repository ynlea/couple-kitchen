<template>
  <page-shell show-back back-title="光遇光翼" :back-fallback-url="DISCOVER_ROUTE">
    <template #headerAction>
      <button class="sw-header-add" aria-label="添加账号" @tap="openAccountForm()">
        <line-icon name="plus" size="46rpx" />
      </button>
    </template>

    <view class="sky-page">
      <view v-if="store.hasAccounts" class="sky-hero journal-card">
        <view class="washi-strip" />
        <view class="sky-hero__body">
          <text class="sky-hero__title">本轮共 {{ store.totalWings }} 翼</text>
          <text class="sky-hero__desc">{{ store.accounts.length }} 个号 · 跑满一轮可加 {{ SKY_WINGS_ROUND_CAPACITY }} 翼 · 数据只存本机</text>
        </view>
        <view class="sky-hero__actions">
          <button class="sky-btn sky-btn--primary" @tap="openRecordSheet">记一笔</button>
          <button class="sky-btn" @tap="confirmResetAll">全部献祭重置</button>
        </view>
      </view>

      <view v-if="!store.hasAccounts" class="sky-empty journal-card">
        <line-icon name="star" size="84rpx" />
        <text class="sky-empty__title">先添加一个光遇号</text>
        <text class="sky-empty__desc">填好永久翼后，基础翼会自动按「永久翼 + 重生门 1 翼」算出来。</text>
        <button class="sky-btn sky-btn--primary" @tap="openAccountForm()">添加账号</button>
      </view>

      <view
        v-for="view in store.accountViews"
        :key="view.account.id"
        class="sky-card journal-card"
      >
        <view class="washi-strip" />
        <view class="sky-card__head">
          <view class="sky-card__title-wrap">
            <text class="sky-card__name">{{ view.account.name }}</text>
            <text class="sky-card__meta">永久 {{ view.account.permanentWings }} 翼 · 基础 {{ view.account.baseWings }} 翼</text>
          </view>
          <text class="sky-card__wings">{{ view.currentWings }}<text class="sky-card__wings-unit">翼</text></text>
        </view>

        <view class="sky-card__progress">
          <text class="sky-card__progress-text">本轮已跑 {{ view.collectedWings }}/{{ SKY_WINGS_ROUND_CAPACITY }} 翼 · 共 {{ view.collectedCount }} 张图</text>
          <view class="sky-card__bar">
            <view class="sky-card__bar-fill" :style="{ width: `${roundPercent(view.collectedWings)}%` }" />
          </view>
        </view>

        <view class="sky-card__actions">
          <button class="sky-chip" @tap="openAdjustSheet(view.account.id)">±1 微调</button>
          <button class="sky-chip" @tap="openAccountForm(view.account.id)">改名/改翼</button>
          <button class="sky-chip" @tap="openReconcileSheet(view.account.id)">对账</button>
          <button class="sky-chip" @tap="confirmResetAccount(view.account.id)">献祭重置</button>
          <button class="sky-chip sky-chip--muted" @tap="confirmRemoveAccount(view.account.id)">删除</button>
        </view>

        <view class="sky-card__missing">
          <text class="sky-card__missing-label">没跑的</text>
          <text v-if="missingGroups(view.account.id).length === 0" class="sky-card__missing-all">全部跑完了</text>
          <text v-for="group in missingGroups(view.account.id)" :key="group.name" class="sky-card__missing-item">
            {{ group.name }} {{ group.names.join('/') }}
          </text>
        </view>
      </view>

      <view v-if="store.history.length > 0" class="sky-history journal-card">
        <view class="washi-strip" />
        <text class="sky-history__title">操作记录</text>
        <view v-for="entry in store.history" :key="entry.id" class="sky-history__row">
          <view class="sky-history__body">
            <text class="sky-history__label">{{ entry.label }}</text>
            <text class="sky-history__time">{{ formatTime(entry.createdAt) }}</text>
          </view>
          <button class="sky-history__undo" @tap="undoHistory(entry.id)">撤销</button>
        </view>
      </view>
    </view>

    <template #floating>
      <view v-if="sheet" class="sky-overlay" @tap="closeSheet">
        <view class="sky-sheet journal-card" @tap.stop>
          <view class="washi-strip" />
          <view class="sky-sheet__close" @tap.stop="closeSheet">
            <line-icon name="close" size="54rpx" />
          </view>

          <!-- 添加 / 编辑账号 -->
          <template v-if="sheet === 'account'">
            <view class="sky-sheet__head">
              <text class="sky-sheet__title">{{ editingAccountId ? '编辑账号' : '添加账号' }}</text>
            </view>
            <view class="sky-field">
              <text class="sky-field__label">备注名</text>
              <input v-model="accountForm.name" class="sky-field__input" maxlength="20" placeholder="例如 大号 / 小号" />
            </view>
            <view class="sky-field sky-field--split">
              <view>
                <text class="sky-field__label">永久翼</text>
                <input v-model="accountForm.permanentWings" class="sky-field__input" type="number" placeholder="75" />
              </view>
              <view>
                <text class="sky-field__label">基础翼</text>
                <input v-model="accountForm.baseWings" class="sky-field__input" type="number" :placeholder="String(autoBaseWings)" />
              </view>
            </view>
            <text class="sky-sheet__hint">基础翼留空时自动等于永久翼 + 1（重生门那 1 个）。</text>
            <text v-if="sheetError" class="sky-sheet__error">{{ sheetError }}</text>
            <button class="sky-sheet__submit" @tap="submitAccountForm">保存</button>
          </template>

          <!-- 记一笔 -->
          <template v-else-if="sheet === 'record'">
            <view class="sky-sheet__head">
              <text class="sky-sheet__title">记一笔</text>
            </view>

            <text class="sky-field__label">这次是哪几个号跑的</text>
            <view class="sky-account-picks">
              <view
                v-for="view in store.accountViews"
                :key="view.account.id"
                :class="['sky-account-pick', { 'sky-account-pick--active': recordForm.accountIds.includes(view.account.id) }]"
                @tap="toggleRecordAccount(view.account.id)"
              >
                <text class="sky-account-pick__name">{{ view.account.name }}</text>
                <text class="sky-account-pick__hint">{{ view.currentWings }} → {{ previewWings(view, view.account.id) }}</text>
              </view>
            </view>

            <scroll-view scroll-y class="sky-map-scroll">
              <view v-for="group in SKY_MAP_GROUPS" :key="group.id" class="sky-map-group">
                <view class="sky-map-group__head">
                  <text class="sky-map-group__name">{{ group.name }}</text>
                  <text class="sky-map-group__wings">{{ group.wings }} 翼</text>
                  <view class="sky-map-group__toggle" @tap="toggleGroupAll(group.id)">
                    <text>{{ isGroupFullyPicked(group) ? '取消本组' : '全选本组' }}</text>
                  </view>
                </view>
                <view class="sky-map-group__children">
                  <view
                    v-for="child in group.children"
                    :key="child.id"
                    :class="['sky-map-pick', { 'sky-map-pick--active': isChildPicked(child.id) }]"
                    @tap="toggleChild(child.id)"
                  >
                    <text class="sky-map-pick__name">{{ child.name }}</text>
                    <text class="sky-map-pick__wings">{{ child.wings }}</text>
                    <text v-if="isChildPicked(child.id) && isChildAlreadyRun(child.id)" class="sky-map-pick__done">已跑</text>
                  </view>
                </view>
              </view>
            </scroll-view>

            <view class="sky-sheet__summary">
              <text class="sky-sheet__summary-title">本次共加 {{ pickedWings }} 翼</text>
              <text v-for="line in recordPreviewLines" :key="line" class="sky-sheet__summary-line">{{ line }}</text>
            </view>
            <text v-if="sheetError" class="sky-sheet__error">{{ sheetError }}</text>
            <button class="sky-sheet__submit" :disabled="pickedChildIds.length === 0 || recordForm.accountIds.length === 0" @tap="submitRecord">
              确认加分
            </button>
          </template>

          <!-- 对账 -->
          <template v-else-if="sheet === 'reconcile' && reconcileAccount">
            <view class="sky-sheet__head">
              <text class="sky-sheet__title">对账 · {{ reconcileAccount.name }}</text>
            </view>
            <view class="sky-reconcile">
              <text class="sky-reconcile__row">工具算的：{{ reconcileToolWings }} 翼</text>
              <text class="sky-reconcile__row">本轮进度：{{ reconcileCollectedWings }}/{{ SKY_WINGS_ROUND_CAPACITY }} 翼</text>
              <view class="sky-field">
                <text class="sky-field__label">游戏里实际显示</text>
                <input v-model="reconcileForm.actualWings" class="sky-field__input" type="number" placeholder="例如 186" />
              </view>
              <text :class="['sky-reconcile__diff', { 'sky-reconcile__diff--ok': reconcileDiff === 0 }]">
                {{ reconcileDiffText }}
              </text>
            </view>
            <button class="sky-sheet__submit" @tap="closeSheet">知道了</button>
          </template>

          <!-- 微调 -->
          <template v-else-if="sheet === 'adjust' && adjustAccount">
            <view class="sky-sheet__head">
              <text class="sky-sheet__title">微调 · {{ adjustAccount.name }}</text>
            </view>
            <view class="sky-adjust">
              <button class="sky-adjust__btn" @tap="submitAdjust(-1)">-1 翼</button>
              <text class="sky-adjust__value">{{ adjustCurrentWings }} 翼</text>
              <button class="sky-adjust__btn" @tap="submitAdjust(1)">+1 翼</button>
            </view>
            <text class="sky-sheet__hint">被冥龙撞掉翼时先减掉，保证工具里的数跟游戏一致。</text>
            <button class="sky-sheet__submit" @tap="closeSheet">完成</button>
          </template>

          <!-- 献祭重置 -->
          <template v-else-if="sheet === 'reset'">
            <view class="sky-sheet__head">
              <text class="sky-sheet__title">献祭重置</text>
            </view>
            <text class="sky-sheet__hint">重置后账号回到基础翼，本轮已跑记录清空；历史记录里还能撤销。</text>
            <view v-for="account in resetAccounts" :key="account.id" class="sky-field">
              <text class="sky-field__label">{{ account.name }} 的新基础翼</text>
              <input
                :value="String(resetForm.baseWings[account.id] ?? account.baseWings)"
                class="sky-field__input"
                type="number"
                @input="updateResetBase(account.id, $event)"
              />
            </view>
            <button class="sky-sheet__submit" @tap="submitReset">确认重置</button>
          </template>
        </view>
      </view>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro from '@tarojs/taro'
import { computed, reactive, ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { DISCOVER_ROUTE } from '../../constants/navigation'
import {
  SKY_MAP_GROUPS,
  SKY_WINGS_REBIRTH_WING,
  SKY_WINGS_ROUND_CAPACITY,
  sumSkyMapChildWings
} from '../../constants/sky-wings'
import type { SkyMapGroup } from '../../constants/sky-wings'
import { useSkyWingsStore } from '../../stores/sky-wings'
import type { SkyWingAccount } from '../../stores/sky-wings'
import { useThemeStore } from '../../stores/theme'
import { topUpSubscriptionsOnUserGesture } from '../../utils/subscription-topup'

type SheetName = 'account' | 'record' | 'reconcile' | 'adjust' | 'reset' | null

const store = useSkyWingsStore()
const themeStore = useThemeStore()

const sheet = ref<SheetName>(null)
const sheetError = ref('')

const editingAccountId = ref<string | null>(null)
const accountForm = reactive({
  name: '',
  permanentWings: '',
  baseWings: ''
})

// 记一笔
const recordForm = reactive({
  accountIds: [] as string[]
})
const pickedChildIds = ref<string[]>([])

// 对账
const reconcileAccountId = ref<string | null>(null)
const reconcileForm = reactive({ actualWings: '' })

// 微调
const adjustAccountId = ref<string | null>(null)

// 献祭重置
const resetTargetIds = ref<string[]>([])
const resetForm = reactive({ baseWings: {} as Record<string, number> })

const autoBaseWings = computed(() => {
  const permanent = Number(accountForm.permanentWings)
  if (!Number.isFinite(permanent)) return SKY_WINGS_REBIRTH_WING
  return Math.max(0, Math.round(permanent)) + SKY_WINGS_REBIRTH_WING
})

const reconcileAccount = computed<SkyWingAccount | null>(() => {
  if (!reconcileAccountId.value) return null
  return store.getAccount(reconcileAccountId.value) ?? null
})

const reconcileToolWings = computed(() => {
  const view = store.accountViews.find(item => item.account.id === reconcileAccountId.value)
  return view?.currentWings ?? 0
})

const reconcileCollectedWings = computed(() => {
  const view = store.accountViews.find(item => item.account.id === reconcileAccountId.value)
  return view?.collectedWings ?? 0
})

const reconcileDiff = computed(() => {
  if (String(reconcileForm.actualWings).trim() === '') return null
  const actual = Number(reconcileForm.actualWings)
  if (!Number.isFinite(actual)) return null
  return reconcileToolWings.value - Math.round(actual)
})

const reconcileDiffText = computed(() => {
  if (reconcileDiff.value === null) return '填上游戏里的数，这里显示差值'
  if (reconcileDiff.value === 0) return '对上了，没有差异'
  if (reconcileDiff.value > 0) {
    return `工具比游戏多 ${reconcileDiff.value} 翼：可能漏记了撞掉的翼，用 ±1 微调减掉。`
  }
  return `游戏比工具多 ${Math.abs(reconcileDiff.value)} 翼：可能有图没记上，先去「记一笔」补。`
})

const adjustAccount = computed<SkyWingAccount | null>(() => {
  if (!adjustAccountId.value) return null
  return store.getAccount(adjustAccountId.value) ?? null
})

const adjustCurrentWings = computed(() => {
  const view = store.accountViews.find(item => item.account.id === adjustAccountId.value)
  return view?.currentWings ?? 0
})

const resetAccounts = computed(() => {
  return resetTargetIds.value
    .map(accountId => store.getAccount(accountId))
    .filter((account): account is SkyWingAccount => Boolean(account))
})

const pickedWings = computed(() => sumSkyMapChildWings(pickedChildIds.value))

/** 记一笔时每个号从多少变到多少，只算它自己还没跑过的图。 */
const recordPreviewLines = computed(() => {
  return recordForm.accountIds.map(accountId => {
    const view = store.accountViews.find(item => item.account.id === accountId)
    if (!view) return ''
    const from = view.currentWings
    const to = previewWings(view, accountId)
    const delta = to - from
    return `${view.account.name}：${from} → ${to}${delta > 0 ? `（+${delta}）` : '（无需补）'}`
  }).filter(Boolean)
})

function previewWings (view: { account: SkyWingAccount, collectedChildIds: Set<string> }, accountId: string) {
  if (!recordForm.accountIds.includes(accountId)) return view.currentWings
  const additions = pickedChildIds.value.filter(childId => !view.collectedChildIds.has(childId))
  return view.currentWings + sumSkyMapChildWings(additions)
}

function roundPercent (collectedWings: number) {
  return Math.max(0, Math.min(100, Math.round((collectedWings / SKY_WINGS_ROUND_CAPACITY) * 100)))
}

function missingGroups (accountId: string) {
  const missing = new Set(store.getMissingChildIds(accountId))
  return SKY_MAP_GROUPS.reduce<{ name: string, names: string[] }[]>((groups, group: SkyMapGroup) => {
    const names = group.children.filter(child => missing.has(child.id)).map(child => child.name)
    if (names.length > 0) groups.push({ name: group.name, names })
    return groups
  }, [])
}

function openAccountForm (accountId?: string) {
  topUpSubscriptionsOnUserGesture()
  sheetError.value = ''
  editingAccountId.value = accountId ?? null
  const account = accountId ? store.getAccount(accountId) : undefined
  accountForm.name = account?.name ?? ''
  accountForm.permanentWings = account ? String(account.permanentWings) : ''
  accountForm.baseWings = account ? String(account.baseWings) : ''
  sheet.value = 'account'
}

function submitAccountForm () {
  sheetError.value = ''
  const permanentWings = Number(accountForm.permanentWings)
  if (String(accountForm.permanentWings).trim() === '' || !Number.isFinite(permanentWings) || permanentWings < 0) {
    sheetError.value = '请填写永久翼数量'
    return
  }
  const baseInput = String(accountForm.baseWings).trim()
  const baseWings = baseInput === '' ? undefined : Number(baseInput)
  if (baseWings !== undefined && (!Number.isFinite(baseWings) || baseWings < 0)) {
    sheetError.value = '基础翼需要填非负整数'
    return
  }

  if (editingAccountId.value) {
    store.updateAccount(editingAccountId.value, { name: accountForm.name, permanentWings, baseWings })
  } else {
    store.addAccount({ name: accountForm.name, permanentWings, baseWings })
  }
  closeSheet()
  Taro.showToast({ title: '已保存', icon: 'success' })
}

function openRecordSheet () {
  topUpSubscriptionsOnUserGesture()
  sheetError.value = ''
  recordForm.accountIds = store.accounts.map(account => account.id)
  pickedChildIds.value = []
  sheet.value = 'record'
}

function toggleRecordAccount (accountId: string) {
  recordForm.accountIds = recordForm.accountIds.includes(accountId)
    ? recordForm.accountIds.filter(id => id !== accountId)
    : [...recordForm.accountIds, accountId]
}

function isChildPicked (childId: string) {
  return pickedChildIds.value.includes(childId)
}

/** 只给所有已选号都还没跑过的图打标记，方便看出哪些会被重复补。 */
function isChildAlreadyRun (childId: string) {
  if (recordForm.accountIds.length === 0) return false
  return recordForm.accountIds.every(accountId => {
    const view = store.accountViews.find(item => item.account.id === accountId)
    return view?.collectedChildIds.has(childId) ?? false
  })
}

function toggleChild (childId: string) {
  pickedChildIds.value = isChildPicked(childId)
    ? pickedChildIds.value.filter(id => id !== childId)
    : [...pickedChildIds.value, childId]
}

function isGroupFullyPicked (group: SkyMapGroup) {
  return group.children.every(child => isChildPicked(child.id))
}

function toggleGroupAll (groupId: string) {
  const group = SKY_MAP_GROUPS.find(item => item.id === groupId)
  if (!group) return
  const groupIds = group.children.map(child => child.id)
  if (isGroupFullyPicked(group)) {
    pickedChildIds.value = pickedChildIds.value.filter(id => !groupIds.includes(id))
    return
  }
  pickedChildIds.value = Array.from(new Set([...pickedChildIds.value, ...groupIds]))
}

function submitRecord () {
  sheetError.value = ''
  if (pickedChildIds.value.length === 0) {
    sheetError.value = '先勾上这次跑过的小图'
    return
  }
  if (recordForm.accountIds.length === 0) {
    sheetError.value = '至少选一个号'
    return
  }
  const added = store.recordRun(recordForm.accountIds, pickedChildIds.value)
  closeSheet()
  Taro.showToast({
    title: added > 0 ? `已加 ${added} 翼` : '这些图都记过了',
    icon: added > 0 ? 'success' : 'none'
  })
}

function openReconcileSheet (accountId: string) {
  topUpSubscriptionsOnUserGesture()
  reconcileAccountId.value = accountId
  reconcileForm.actualWings = ''
  sheet.value = 'reconcile'
}

function openAdjustSheet (accountId: string) {
  topUpSubscriptionsOnUserGesture()
  adjustAccountId.value = accountId
  sheet.value = 'adjust'
}

function submitAdjust (delta: number) {
  if (!adjustAccountId.value) return
  store.adjustWings(adjustAccountId.value, delta)
  Taro.showToast({ title: delta > 0 ? '+1 翼' : '-1 翼', icon: 'none' })
}

function confirmResetAccount (accountId: string) {
  const account = store.getAccount(accountId)
  if (!account) return
  Taro.showModal({
    title: '献祭重置',
    content: `确定重置「${account.name}」吗？会回到基础翼并清空本轮已跑记录。`,
    confirmText: '重置',
    confirmColor: themeStore.chrome.confirm
  }).then(result => {
    if (!result.confirm) return
    openResetSheet([accountId])
  })
}

function confirmResetAll () {
  if (store.accounts.length === 0) return
  Taro.showModal({
    title: '全部献祭重置',
    content: `确定把 ${store.accounts.length} 个号都重置吗？会回到各自基础翼并清空本轮记录。`,
    confirmText: '全部重置',
    confirmColor: themeStore.chrome.confirm
  }).then(result => {
    if (!result.confirm) return
    openResetSheet(store.accounts.map(account => account.id))
  })
}

function openResetSheet (accountIds: string[]) {
  resetTargetIds.value = accountIds
  resetForm.baseWings = {}
  accountIds.forEach(accountId => {
    const account = store.getAccount(accountId)
    if (account) resetForm.baseWings[accountId] = account.baseWings
  })
  sheet.value = 'reset'
}

function updateResetBase (accountId: string, event: { detail: { value: string } }) {
  const value = Number(event.detail.value)
  if (!Number.isFinite(value)) return
  resetForm.baseWings = { ...resetForm.baseWings, [accountId]: Math.max(0, Math.round(value)) }
}

function submitReset () {
  store.resetRound(resetTargetIds.value, resetForm.baseWings)
  closeSheet()
  Taro.showToast({ title: '已重置', icon: 'success' })
}

function confirmRemoveAccount (accountId: string) {
  const account = store.getAccount(accountId)
  if (!account) return
  Taro.showModal({
    title: '删除账号',
    content: `确定删除「${account.name}」吗？删除后这个号的记录就找不回来了。`,
    confirmText: '删除',
    confirmColor: themeStore.chrome.confirm
  }).then(result => {
    if (!result.confirm) return
    store.removeAccount(accountId)
    Taro.showToast({ title: '已删除', icon: 'none' })
  })
}

function undoHistory (entryId: string) {
  if (!store.canUndoHistory(entryId)) return
  store.undoHistory(entryId)
  Taro.showToast({ title: '已撤销', icon: 'success' })
}

function closeSheet () {
  sheet.value = null
  sheetError.value = ''
  editingAccountId.value = null
  reconcileAccountId.value = null
  adjustAccountId.value = null
  resetTargetIds.value = []
  pickedChildIds.value = []
}

function formatTime (timestamp: number) {
  const date = new Date(timestamp)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getMonth() + 1}月${date.getDate()}日 ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
</script>

<style lang="scss">
.sky-page {
  padding: 28rpx 32rpx 56rpx;
}

.sw-header-add {
  display: flex;
  width: 76rpx;
  height: 76rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0 20rpx 0 12rpx;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--primary-bg);
  color: var(--primary);
  line-height: 1;
}

.sw-header-add::after {
  border: 0;
}

.sky-hero,
.sky-empty,
.sky-card,
.sky-history {
  position: relative;
  overflow: hidden;
}

.sky-hero {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
  padding: 30rpx 28rpx;
}

.sky-hero__body {
  position: relative;
  z-index: 2;
}

.sky-hero__title {
  display: block;
  color: var(--primary);
  font-size: 40rpx;
  font-weight: 900;
}

.sky-hero__desc {
  display: block;
  margin-top: 8rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.45;
}

.sky-hero__actions {
  position: relative;
  z-index: 2;
  display: flex;
  gap: 14rpx;
}

.sky-btn {
  display: flex;
  height: 72rpx;
  flex: 1;
  align-items: center;
  justify-content: center;
  border: 2rpx solid var(--primary);
  border-radius: 16rpx 28rpx 28rpx 16rpx;
  background: var(--card);
  color: var(--primary);
  font-size: 25rpx;
  font-weight: 800;
  font-family: var(--font-body);
}

.sky-btn--primary {
  background: var(--primary);
  color: #fff;
  box-shadow: 3rpx 3rpx 0 var(--brand-shadow);
}

.sky-btn--primary[disabled] {
  opacity: 0.7;
}

.sky-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
  margin-top: 24rpx;
  padding: 56rpx 40rpx;
  color: var(--primary);
  text-align: center;
}

.sky-empty__title {
  color: var(--text);
  font-size: 30rpx;
  font-weight: 800;
}

.sky-empty__desc {
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.5;
}

.sky-empty .sky-btn {
  width: 320rpx;
  flex: 0 0 auto;
  margin-top: 10rpx;
}

.sky-card {
  margin-top: 22rpx;
  padding: 26rpx 26rpx 22rpx;
}

.sky-card__head {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.sky-card__title-wrap {
  flex: 1;
  min-width: 0;
}

.sky-card__name {
  display: block;
  color: var(--text);
  font-size: 30rpx;
  font-weight: 800;
}

.sky-card__meta {
  display: block;
  margin-top: 6rpx;
  color: var(--text-secondary);
  font-size: 21rpx;
}

.sky-card__wings {
  flex-shrink: 0;
  color: var(--primary);
  font-size: 48rpx;
  font-weight: 900;
  line-height: 1;
}

.sky-card__wings-unit {
  margin-left: 4rpx;
  font-size: 22rpx;
}

.sky-card__progress {
  position: relative;
  z-index: 2;
  margin-top: 16rpx;
}

.sky-card__progress-text {
  display: block;
  margin-bottom: 8rpx;
  color: var(--text-secondary);
  font-size: 21rpx;
}

.sky-card__bar {
  height: 12rpx;
  overflow: hidden;
  border-radius: 999rpx;
  background: var(--gray-bg);
}

.sky-card__bar-fill {
  height: 100%;
  border-radius: 999rpx;
  background: var(--primary);
}

.sky-card__actions {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 18rpx;
}

.sky-chip {
  height: 58rpx;
  margin: 0;
  padding: 0 20rpx;
  border: 2rpx solid var(--primary);
  border-radius: 12rpx 22rpx 22rpx 12rpx;
  background: var(--primary-bg);
  color: var(--primary);
  font-size: 22rpx;
  font-weight: 700;
  line-height: 54rpx;
}

.sky-chip::after {
  border: 0;
}

.sky-chip--muted {
  border-color: var(--border);
  background: var(--gray-bg);
  color: var(--text-secondary);
}

.sky-card__missing {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8rpx;
  margin-top: 16rpx;
  padding-top: 14rpx;
  border-top: 2rpx dashed var(--border);
}

.sky-card__missing-label {
  color: var(--text);
  font-size: 21rpx;
  font-weight: 700;
}

.sky-card__missing-item {
  padding: 4rpx 12rpx;
  border-radius: 999rpx;
  background: var(--gray-bg);
  color: var(--text-secondary);
  font-size: 20rpx;
}

.sky-card__missing-all {
  color: var(--green);
  font-size: 21rpx;
  font-weight: 700;
}

.sky-history {
  margin-top: 24rpx;
  padding: 26rpx;
}

.sky-history__title {
  position: relative;
  z-index: 2;
  display: block;
  margin-bottom: 14rpx;
  color: var(--text);
  font-size: 26rpx;
  font-weight: 800;
}

.sky-history__row {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 14rpx;
  padding: 14rpx 0;
  border-bottom: 2rpx dashed var(--border);
}

.sky-history__body {
  flex: 1;
  min-width: 0;
}

.sky-history__label {
  display: block;
  color: var(--text);
  font-size: 23rpx;
  font-weight: 700;
}

.sky-history__time {
  display: block;
  margin-top: 4rpx;
  color: var(--text-muted);
  font-size: 20rpx;
}

.sky-history__undo {
  flex-shrink: 0;
  height: 54rpx;
  margin: 0;
  padding: 0 20rpx;
  border: 2rpx solid var(--border-strong);
  border-radius: 10rpx 20rpx 20rpx 10rpx;
  background: var(--card);
  color: var(--text-secondary);
  font-size: 21rpx;
  line-height: 50rpx;
}

.sky-history__undo::after {
  border: 0;
}

.sky-overlay {
  position: fixed;
  inset: 0;
  z-index: 130;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: var(--overlay-strong);
}

.sky-sheet {
  position: relative;
  display: flex;
  max-height: 84vh;
  width: 100%;
  flex-direction: column;
  padding: 34rpx 32rpx calc(34rpx + env(safe-area-inset-bottom));
  border-radius: 24rpx 24rpx 0 0;
}

.sky-sheet__head {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  margin-bottom: 22rpx;
  padding-right: 92rpx;
}

.sky-sheet__title {
  color: var(--text);
  font-size: 32rpx;
  font-weight: 800;
}

.sky-sheet__close {
  position: absolute;
  top: 8rpx;
  right: 12rpx;
  z-index: 10;
  display: flex;
  width: 92rpx;
  height: 92rpx;
  align-items: center;
  justify-content: center;
  color: var(--primary);
}

.sky-sheet__hint,
.sky-sheet__error {
  position: relative;
  z-index: 2;
  display: block;
  margin-bottom: 16rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.45;
}

.sky-sheet__error {
  color: var(--danger);
}

.sky-sheet__submit {
  position: relative;
  z-index: 2;
  display: flex;
  width: 100%;
  height: 84rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin-top: 20rpx;
  border: 2rpx solid var(--primary);
  border-radius: 18rpx 30rpx 30rpx 18rpx;
  background: var(--primary);
  color: #fff;
  font-size: 28rpx;
  font-weight: 800;
}

.sky-sheet__submit[disabled] {
  opacity: 0.6;
}

.sky-field {
  position: relative;
  z-index: 2;
  margin-bottom: 16rpx;
}

.sky-field--split {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16rpx;
}

.sky-field__label {
  position: relative;
  z-index: 2;
  display: block;
  margin-bottom: 8rpx;
  color: var(--text);
  font-size: 23rpx;
  font-weight: 700;
}

.sky-field__input {
  width: 100%;
  height: 78rpx;
  padding: 0 20rpx;
  border: 2rpx solid var(--border);
  border-radius: 16rpx 26rpx 26rpx 16rpx;
  background: var(--paper-warm);
  color: var(--text);
  font-size: 26rpx;
  box-sizing: border-box;
}

.sky-account-picks {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-bottom: 18rpx;
}

.sky-account-pick {
  min-width: 168rpx;
  padding: 12rpx 18rpx;
  border: 2rpx solid var(--border);
  border-radius: 12rpx 22rpx 22rpx 12rpx;
  background: var(--paper-warm);
}

.sky-account-pick--active {
  border-color: var(--primary);
  background: var(--primary-bg);
}

.sky-account-pick__name {
  display: block;
  color: var(--text);
  font-size: 23rpx;
  font-weight: 700;
}

.sky-account-pick__hint {
  display: block;
  margin-top: 4rpx;
  color: var(--text-secondary);
  font-size: 20rpx;
}

.sky-map-scroll {
  position: relative;
  z-index: 2;
  max-height: 46vh;
}

.sky-map-group {
  margin-bottom: 16rpx;
}

.sky-map-group__head {
  display: flex;
  align-items: center;
  gap: 10rpx;
  margin-bottom: 10rpx;
}

.sky-map-group__name {
  color: var(--text);
  font-size: 24rpx;
  font-weight: 800;
}

.sky-map-group__wings {
  flex: 1;
  color: var(--text-muted);
  font-size: 20rpx;
}

.sky-map-group__toggle {
  padding: 6rpx 16rpx;
  border: 2rpx solid var(--border-strong);
  border-radius: 999rpx;
  color: var(--text-secondary);
  font-size: 20rpx;
}

.sky-map-group__children {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.sky-map-pick {
  position: relative;
  display: flex;
  align-items: center;
  gap: 6rpx;
  padding: 10rpx 18rpx;
  border: 2rpx solid var(--border);
  border-radius: 12rpx 20rpx 20rpx 12rpx;
  background: var(--paper-warm);
}

.sky-map-pick--active {
  border-color: var(--primary);
  background: var(--primary-bg);
}

.sky-map-pick__name {
  color: var(--text);
  font-size: 22rpx;
}

.sky-map-pick__wings {
  color: var(--primary);
  font-size: 20rpx;
  font-weight: 800;
}

.sky-map-pick__done {
  padding: 0 8rpx;
  border-radius: 999rpx;
  background: var(--gray-bg);
  color: var(--text-muted);
  font-size: 18rpx;
}

.sky-sheet__summary {
  position: relative;
  z-index: 2;
  margin-top: 16rpx;
  padding: 18rpx 20rpx;
  border: 2rpx dashed var(--border-strong);
  border-radius: 12rpx 24rpx 24rpx 12rpx;
  background: var(--primary-bg);
}

.sky-sheet__summary-title {
  display: block;
  color: var(--primary);
  font-size: 26rpx;
  font-weight: 900;
}

.sky-sheet__summary-line {
  display: block;
  margin-top: 6rpx;
  color: var(--text);
  font-size: 21rpx;
}

.sky-reconcile {
  position: relative;
  z-index: 2;
}

.sky-reconcile__row {
  display: block;
  margin-bottom: 8rpx;
  color: var(--text-secondary);
  font-size: 22rpx;
}

.sky-reconcile__diff {
  display: block;
  margin-top: 8rpx;
  color: var(--danger);
  font-size: 23rpx;
  font-weight: 700;
  line-height: 1.5;
}

.sky-reconcile__diff--ok {
  color: var(--green);
}

.sky-adjust {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin-bottom: 18rpx;
}

.sky-adjust__btn {
  height: 84rpx;
  flex: 1;
  margin: 0;
  border: 2rpx solid var(--primary);
  border-radius: 16rpx 28rpx 28rpx 16rpx;
  background: var(--primary-bg);
  color: var(--primary);
  font-size: 26rpx;
  font-weight: 800;
  line-height: 80rpx;
}

.sky-adjust__value {
  flex-shrink: 0;
  color: var(--primary);
  font-size: 40rpx;
  font-weight: 900;
}
</style>
