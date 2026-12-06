<template>
  <page-shell show-back back-title="家庭管理" :back-fallback-url="ADMIN_HUB_ROUTE" :scrollable="false">
    <view class="adm-fixed-page">
      <view class="adm-toolbar">
        <view class="adm-search-row">
          <view class="adm-search">
            <line-icon name="search" size="28rpx" />
            <input
              v-model="keyword"
              class="adm-search__input"
              confirm-type="search"
              maxlength="60"
              placeholder="搜家庭名或邀请码"
              @confirm="handleSearch"
            />
            <view v-if="keyword" class="adm-search__clear" @tap="clearSearch">
              <line-icon name="close" size="20rpx" />
            </view>
          </view>
          <button class="adm-btn adm-btn--solid adm-btn--compact ph-search-btn" hover-class="adm-btn--pressed" @tap="handleSearch">
            搜索
          </button>
        </view>
      </view>

      <scroll-view :scroll-y="true" class="adm-scroll">
        <view class="adm-stack">
          <view v-if="isLoading && households.length === 0" class="adm-state journal-card">
            <view class="adm-icon-tray adm-icon-tray--accent">
              <line-icon name="home-family" size="38rpx" />
            </view>
            <text class="adm-state__title">正在加载家庭列表…</text>
          </view>

          <view v-else-if="loadError && households.length === 0" class="adm-state journal-card">
            <view class="adm-icon-tray adm-icon-tray--warm">
              <line-icon name="info" size="38rpx" />
            </view>
            <text class="adm-state__title">加载失败</text>
            <text class="adm-state__desc">{{ loadError }}</text>
            <button class="adm-btn adm-btn--solid adm-btn--compact" hover-class="adm-btn--pressed" @tap="loadHouseholds">
              重新加载
            </button>
          </view>

          <view v-else-if="households.length === 0" class="adm-state journal-card">
            <view class="adm-icon-tray">
              <line-icon name="home-family" size="38rpx" />
            </view>
            <text class="adm-state__title">没有匹配的家庭空间</text>
          </view>

          <template v-else>
            <view class="adm-section__head">
              <text class="adm-section__title">共 {{ total }} 个家庭空间</text>
            </view>

            <view class="adm-nav-group journal-card">
              <button
                v-for="item in households"
                :key="item.id"
                class="adm-nav-row"
                hover-class="adm-row--pressed"
                @tap="openHouseholdDetail(item)"
              >
                <view class="adm-icon-tray adm-icon-tray--sm adm-icon-tray--accent">
                  <line-icon name="home-family" size="28rpx" />
                </view>
                <view class="adm-nav-row__body">
                  <text class="adm-nav-row__title">{{ item.name?.trim() || '未命名家庭' }}</text>
                  <text class="adm-nav-row__sub">
                    邀请码 {{ item.inviteCode }} · {{ formatHouseholdStorageBrief(item.storage) }}
                  </text>
                </view>
                <text class="adm-badge adm-badge--primary adm-badge--mono">{{ item.memberCount }} 人</text>
                <line-icon name="arrow-right" size="24rpx" class="adm-nav-row__arrow" />
              </button>
            </view>
          </template>

          <view v-if="totalPages > 1" class="adm-pager">
            <button
              class="adm-btn adm-btn--sm"
              hover-class="adm-btn--pressed"
              :disabled="page <= 1 || isLoading"
              @tap="changePage(page - 1)"
            >
              上一页
            </button>
            <text class="adm-pager__info">{{ page }} / {{ totalPages }}</text>
            <button
              class="adm-btn adm-btn--sm"
              hover-class="adm-btn--pressed"
              :disabled="page >= totalPages || isLoading"
              @tap="changePage(page + 1)"
            >
              下一页
            </button>
          </view>

          <view class="adm-spacer" />
        </view>
      </scroll-view>
    </view>

    <!-- 家庭详情底部弹层 -->
    <template #floating>
      <app-bottom-sheet
        :open="Boolean(selectedItem)"
        :title="detail?.name?.trim() || selectedItem?.name?.trim() || '未命名家庭'"
        :description="selectedItem ? `邀请码 ${selectedItem.inviteCode}` : ''"
        icon="home-family"
        variant="sheet"
        @close="closeDetail"
      >
        <view v-if="isDetailLoading" class="ph-detail-state">
          <text class="adm-card__sub">正在读取成员与统计信息…</text>
        </view>

        <view v-else-if="detailError" class="ph-detail-state">
          <text class="adm-error">{{ detailError }}</text>
        </view>

        <view v-else-if="detail" class="adm-sheet">
          <view class="adm-metric-grid">
            <view class="adm-metric">
              <text class="adm-metric__label">成员数</text>
              <text class="adm-metric__num adm-metric__num--primary">{{ detail.members.length }}</text>
            </view>
            <view class="adm-metric">
              <text class="adm-metric__label">累计订单</text>
              <text class="adm-metric__num adm-metric__num--accent">{{ detail.orderCount }}</text>
            </view>
          </view>

          <view v-if="detail.storage" class="adm-sheet-box">
            <view class="adm-kv-list">
              <view class="adm-kv-row">
                <text class="adm-kv-row__label">图片空间</text>
                <text class="adm-kv-row__val">
                  {{ formatStorageBytes(detail.storage.usedBytes) }} / {{ formatStorageBytes(detail.storage.limitBytes) }}（{{ detail.storage.imageCount }} 张）
                </text>
              </view>
              <view class="adm-kv-row">
                <text class="adm-kv-row__label">当前档位</text>
                <text class="adm-kv-row__val">
                  {{ detail.storage.tierLabel }}{{ detail.storage.expiresAt ? ` · 至 ${formatDate(detail.storage.expiresAt)}` : '' }}
                </text>
              </view>
              <view class="adm-kv-row">
                <text class="adm-kv-row__label">管理员赠送</text>
                <text class="adm-kv-row__val">
                  {{ detail.storage.bonusBytes > 0 ? `+${formatStorageBytes(detail.storage.bonusBytes)}` : '无' }}
                </text>
              </view>
            </view>
          </view>

          <text class="adm-sheet-label">调整存储空间</text>
          <view class="adm-sheet-box ph-quota-form">
            <view class="ph-quota-row">
              <text class="ph-quota-label">档位操作</text>
              <view class="ph-chip-group">
                <button
                  v-for="option in TIER_OPTIONS"
                  :key="option.value"
                  :class="['ph-chip', selectedTierAction === option.value ? 'ph-chip--active' : '']"
                  @tap="selectedTierAction = option.value"
                >
                  {{ option.label }}
                </button>
              </view>
            </view>

            <view v-if="isPaidTierSelected" class="ph-quota-row">
              <text class="ph-quota-label">发放时长</text>
              <view class="ph-chip-group">
                <button
                  v-for="days in DURATION_OPTIONS"
                  :key="days.value"
                  :class="['ph-chip', selectedDurationDays === days.value ? 'ph-chip--active' : '']"
                  @tap="selectedDurationDays = days.value"
                >
                  {{ days.label }}
                </button>
              </view>
            </view>

            <view class="ph-quota-row">
              <text class="ph-quota-label">额外赠送（MB，填 0 清除，留空不变）</text>
              <input
                v-model="bonusMbInput"
                class="ph-quota-input"
                type="number"
                maxlength="6"
                placeholder="例如 100"
              />
            </view>

            <view class="ph-quota-row">
              <text class="ph-quota-label">调整备注（选填）</text>
              <input
                v-model="quotaNoteInput"
                class="ph-quota-input"
                maxlength="120"
                placeholder="例如：内测赠送 / 客服补偿"
              />
            </view>

            <text v-if="quotaError" class="adm-error">{{ quotaError }}</text>

            <button
              class="adm-btn adm-btn--solid ph-quota-submit"
              hover-class="adm-btn--pressed"
              :disabled="isSavingQuota"
              @tap="saveQuotaAdjustment"
            >
              {{ isSavingQuota ? '保存中…' : '保存空间调整' }}
            </button>
          </view>

          <view class="adm-sheet-box">
            <view class="adm-kv-list">
              <view class="adm-kv-row">
                <text class="adm-kv-row__label">家庭 ID</text>
                <text class="adm-kv-row__val">{{ detail.id }}</text>
              </view>
              <view class="adm-kv-row">
                <text class="adm-kv-row__label">时区</text>
                <text class="adm-kv-row__val">{{ detail.timezone }}</text>
              </view>
              <view class="adm-kv-row">
                <text class="adm-kv-row__label">创建日期</text>
                <text class="adm-kv-row__val">{{ formatDate(detail.createdAt) }}</text>
              </view>
            </view>
          </view>

          <text class="adm-sheet-label">家庭成员</text>
          <view class="ph-member-list">
            <view v-for="member in detail.members" :key="member.userId" class="adm-sheet-box ph-member">
              <view class="adm-card__head">
                <text class="adm-card__title">{{ member.nickname?.trim() || '微信用户' }}</text>
                <text :class="['adm-badge', member.role === 'owner' ? 'adm-badge--primary' : '']">
                  {{ member.role === 'owner' ? '户主' : '成员' }}
                </text>
              </view>
              <text class="adm-card__sub">
                {{ member.email || '未绑定邮箱' }} · {{ formatDate(member.joinedAt) }} 加入
              </text>
            </view>
          </view>
        </view>
      </app-bottom-sheet>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { computed, ref } from 'vue'
import AppBottomSheet from '../../components/app-bottom-sheet/index.vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { ADMIN_HUB_ROUTE } from '../../constants/navigation'
import {
  getPlatformHouseholdDetail,
  listPlatformHouseholds,
  updatePlatformHouseholdStorageQuota
} from '../../services/admin'
import { useAuthStore } from '../../stores/auth'
import type { PlatformHouseholdDetail, PlatformHouseholdItem } from '../../types/admin'
import { ensurePlatformAdminAccess } from '../../utils/admin-platform-guard'
import { triggerLightHaptic } from '../../utils/haptics'
import {
  formatStorageBytes,
  type HouseholdStorageSummary,
  type StorageTier
} from '../../utils/storage-quota'

const PAGE_SIZE = 20

type TierActionValue = '' | StorageTier

const TIER_OPTIONS: Array<{ value: TierActionValue; label: string }> = [
  { value: '', label: '保持档位' },
  { value: 'free', label: '重置免费' },
  { value: 'basic_2gb', label: '2 GB' },
  { value: 'plus_5gb', label: '5 GB' },
  { value: 'pro_10gb', label: '10 GB' }
]

const DURATION_OPTIONS = [
  { value: 30, label: '30 天' },
  { value: 90, label: '90 天' },
  { value: 365, label: '365 天' }
]

const authStore = useAuthStore()

const households = ref<PlatformHouseholdItem[]>([])
const total = ref(0)
const page = ref(1)
const keyword = ref('')
const isLoading = ref(false)
const loadError = ref('')

const selectedItem = ref<PlatformHouseholdItem | null>(null)
const detail = ref<PlatformHouseholdDetail | null>(null)
const isDetailLoading = ref(false)
const detailError = ref('')

const selectedTierAction = ref<TierActionValue>('')
const selectedDurationDays = ref(30)
const bonusMbInput = ref('')
const quotaNoteInput = ref('')
const isSavingQuota = ref(false)
const quotaError = ref('')

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))
const isPaidTierSelected = computed(() => (
  selectedTierAction.value === 'basic_2gb' ||
  selectedTierAction.value === 'plus_5gb' ||
  selectedTierAction.value === 'pro_10gb'
))

useDidShow(() => {
  void loadHouseholds()
})

async function loadHouseholds () {
  const allowed = await ensurePlatformAdminAccess()
  if (!allowed || !authStore.accessToken) return

  isLoading.value = true
  loadError.value = ''
  try {
    const res = await listPlatformHouseholds(authStore.accessToken, {
      query: keyword.value.trim() || undefined,
      page: page.value,
      pageSize: PAGE_SIZE
    })
    households.value = res.items
    total.value = res.total
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '加载家庭失败'
  } finally {
    isLoading.value = false
  }
}

function handleSearch () {
  triggerLightHaptic()
  page.value = 1
  void loadHouseholds()
}

function clearSearch () {
  keyword.value = ''
  page.value = 1
  void loadHouseholds()
}

function changePage (nextPage: number) {
  if (nextPage < 1 || nextPage > totalPages.value) return
  triggerLightHaptic()
  page.value = nextPage
  void loadHouseholds()
}

function formatDate (iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function formatHouseholdStorageBrief (storage?: HouseholdStorageSummary) {
  if (!storage) return '空间加载中'
  return `${formatStorageBytes(storage.usedBytes)} / ${formatStorageBytes(storage.limitBytes)} · ${storage.tierLabel}`
}

function resetQuotaForm (storage?: HouseholdStorageSummary) {
  selectedTierAction.value = ''
  selectedDurationDays.value = 30
  bonusMbInput.value = storage && storage.bonusBytes > 0
    ? String(Math.round(storage.bonusBytes / (1024 * 1024)))
    : ''
  quotaNoteInput.value = ''
  quotaError.value = ''
}

async function openHouseholdDetail (item: PlatformHouseholdItem) {
  if (!authStore.accessToken) return
  triggerLightHaptic()
  selectedItem.value = item
  detail.value = null
  detailError.value = ''
  isDetailLoading.value = true
  resetQuotaForm(item.storage)

  try {
    const loaded = await getPlatformHouseholdDetail(authStore.accessToken, item.id)
    detail.value = loaded
    resetQuotaForm(loaded.storage)
  } catch (error) {
    detailError.value = error instanceof Error ? error.message : '读取家庭详情失败'
  } finally {
    isDetailLoading.value = false
  }
}

async function saveQuotaAdjustment () {
  if (!authStore.accessToken || !detail.value || isSavingQuota.value) return
  quotaError.value = ''

  const trimmedBonus = bonusMbInput.value.trim()
  let parsedBonusMb: number | undefined
  if (trimmedBonus !== '') {
    const num = Number(trimmedBonus)
    if (!Number.isInteger(num) || num < 0 || num > 102400) {
      quotaError.value = '额外赠送 MB 需为 0～102400 的整数'
      return
    }
    parsedBonusMb = num
  }

  const tierAction = selectedTierAction.value
  if (!tierAction && parsedBonusMb === undefined) {
    quotaError.value = '请选择档位操作或填写额外赠送 MB'
    return
  }

  isSavingQuota.value = true
  try {
    const payload = tierAction === 'free'
      ? {
          mode: 'set' as const,
          tier: 'free' as const,
          expiresAt: null,
          ...(parsedBonusMb !== undefined ? { bonusMb: parsedBonusMb } : {}),
          ...(quotaNoteInput.value.trim() ? { note: quotaNoteInput.value.trim() } : {})
        }
      : {
          mode: 'grant' as const,
          ...(tierAction ? { tier: tierAction, durationDays: selectedDurationDays.value } : {}),
          ...(parsedBonusMb !== undefined ? { bonusMb: parsedBonusMb } : {}),
          ...(quotaNoteInput.value.trim() ? { note: quotaNoteInput.value.trim() } : {})
        }

    const updated = await updatePlatformHouseholdStorageQuota(
      authStore.accessToken,
      detail.value.id,
      payload
    )

    detail.value = {
      ...detail.value,
      storage: updated.storage
    }
    households.value = households.value.map(item => (
      item.id === updated.householdId
        ? { ...item, storage: updated.storage }
        : item
    ))
    resetQuotaForm(updated.storage)
    Taro.showToast({ title: '空间配额已更新', icon: 'success' })
  } catch (error) {
    quotaError.value = error instanceof Error ? error.message : '保存空间调整失败'
  } finally {
    isSavingQuota.value = false
  }
}

function closeDetail () {
  selectedItem.value = null
  detail.value = null
  detailError.value = ''
  quotaError.value = ''
}
</script>

<style lang="scss">
.ph-search-btn {
  height: 76rpx;
  padding: 0 28rpx;
}

.ph-detail-state {
  padding: 40rpx 16rpx;
  text-align: center;
}

.ph-member-list {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.ph-member {
  gap: 6rpx;
}

.ph-quota-form {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.ph-quota-row {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.ph-quota-label {
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 600;
}

.ph-chip-group {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.ph-chip {
  margin: 0;
  padding: 10rpx 20rpx;
  border: 2rpx solid var(--border-soft);
  border-radius: 999rpx;
  background: var(--card);
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.2;
}

.ph-chip::after {
  border: 0;
}

.ph-chip--active {
  border-color: var(--primary);
  background: var(--primary-bg);
  color: var(--primary);
}

.ph-quota-input {
  height: 72rpx;
  padding: 0 20rpx;
  border: 2rpx solid var(--border-soft);
  border-radius: 14rpx;
  background: var(--card);
  color: var(--text);
  font-size: 24rpx;
  box-sizing: border-box;
}

.ph-quota-submit {
  width: 100%;
  margin-top: 4rpx;
}
</style>
