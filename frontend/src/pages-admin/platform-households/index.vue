<template>
  <page-shell show-back back-title="家庭管理" :back-fallback-url="ADMIN_HUB_ROUTE" :scrollable="false">
    <view class="ph-page">
      <view class="ph-toolbar">
        <view class="ph-search-row">
          <view class="ph-search">
            <line-icon class="ph-search__icon" name="search" size="28rpx" />
            <input
              v-model="keyword"
              class="ph-search__input"
              confirm-type="search"
              maxlength="60"
              placeholder="搜家庭名或邀请码"
              @confirm="handleSearch"
            />
            <view v-if="keyword" class="ph-search__clear" @tap="clearSearch">
              <line-icon name="close" size="20rpx" />
            </view>
          </view>
          <button class="ph-search-btn" hover-class="ph-btn--pressed" @tap="handleSearch">
            搜索
          </button>
        </view>

        <text class="ph-summary">共 {{ total }} 个家庭空间 · 点卡片查看成员明细</text>
      </view>

      <scroll-view :scroll-y="true" class="ph-scroll">
        <view class="ph-list">
          <view v-if="isLoading && households.length === 0" class="ph-state journal-card">
            <line-icon name="home-family" size="64rpx" />
            <text class="ph-state__title">正在加载家庭列表…</text>
          </view>

          <view v-else-if="loadError && households.length === 0" class="ph-state journal-card">
            <line-icon name="info" size="64rpx" />
            <text class="ph-state__title">加载失败</text>
            <text class="ph-state__desc">{{ loadError }}</text>
            <button class="ph-state__btn" hover-class="ph-btn--pressed" @tap="loadHouseholds">
              重新加载
            </button>
          </view>

          <view v-else-if="households.length === 0" class="ph-state journal-card">
            <line-icon name="home-family" size="64rpx" />
            <text class="ph-state__title">没有匹配的家庭空间</text>
          </view>

          <view
            v-for="item in households"
            :key="item.id"
            class="ph-card journal-card"
            hover-class="ph-card--pressed"
            @tap="openHouseholdDetail(item)"
          >
            <view class="ph-card__head">
              <text class="ph-card__name">{{ item.name?.trim() || '未命名家庭' }}</text>
              <text class="ph-pill">{{ item.memberCount }} 人</text>
            </view>

            <text class="ph-card__meta">
              邀请码：{{ item.inviteCode }} · 时区：{{ item.timezone }}
            </text>
            <text class="ph-card__meta">
              创建于 {{ formatDate(item.createdAt) }}
            </text>
          </view>

          <view v-if="totalPages > 1" class="ph-pager">
            <button
              class="ph-pager__btn"
              hover-class="ph-btn--pressed"
              :disabled="page <= 1 || isLoading"
              @tap="changePage(page - 1)"
            >
              上一页
            </button>
            <text class="ph-pager__info">{{ page }} / {{ totalPages }}</text>
            <button
              class="ph-pager__btn"
              hover-class="ph-btn--pressed"
              :disabled="page >= totalPages || isLoading"
              @tap="changePage(page + 1)"
            >
              下一页
            </button>
          </view>

          <view class="ph-spacer" />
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
          <text class="ph-detail-state__text">正在读取成员与统计信息…</text>
        </view>

        <view v-else-if="detailError" class="ph-detail-state">
          <text class="ph-detail-state__err">{{ detailError }}</text>
        </view>

        <view v-else-if="detail" class="ph-detail">
          <view class="ph-detail__stats">
            <view class="ph-detail__stat">
              <text class="ph-detail__stat-num">{{ detail.members.length }}</text>
              <text class="ph-detail__stat-label">成员数</text>
            </view>
            <view class="ph-detail__stat">
              <text class="ph-detail__stat-num">{{ detail.orderCount }}</text>
              <text class="ph-detail__stat-label">累计订单</text>
            </view>
          </view>

          <view class="ph-detail__meta">
            <text class="ph-detail__meta-line">家庭 ID：{{ detail.id }}</text>
            <text class="ph-detail__meta-line">时区：{{ detail.timezone }}</text>
            <text class="ph-detail__meta-line">创建于：{{ formatDate(detail.createdAt) }}</text>
          </view>

          <text class="ph-detail__sub-title">家庭成员</text>
          <view class="ph-member-list">
            <view v-for="member in detail.members" :key="member.userId" class="ph-member">
              <view class="ph-member__head">
                <text class="ph-member__name">{{ member.nickname?.trim() || '微信用户' }}</text>
                <text :class="['ph-member__role', { 'ph-member__role--owner': member.role === 'owner' }]">
                  {{ member.role === 'owner' ? '户主' : '成员' }}
                </text>
              </view>
              <text class="ph-member__meta">
                {{ member.email || '未绑定邮箱' }} · 加入于 {{ formatDate(member.joinedAt) }}
              </text>
            </view>
          </view>
        </view>
      </app-bottom-sheet>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import { useDidShow } from '@tarojs/taro'
import { computed, ref } from 'vue'
import AppBottomSheet from '../../components/app-bottom-sheet/index.vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { ADMIN_HUB_ROUTE } from '../../constants/navigation'
import { getPlatformHouseholdDetail, listPlatformHouseholds } from '../../services/admin'
import { useAuthStore } from '../../stores/auth'
import type { PlatformHouseholdDetail, PlatformHouseholdItem } from '../../types/admin'
import { ensurePlatformAdminAccess } from '../../utils/admin-platform-guard'
import { triggerLightHaptic } from '../../utils/haptics'

const PAGE_SIZE = 20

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

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)))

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

async function openHouseholdDetail (item: PlatformHouseholdItem) {
  if (!authStore.accessToken) return
  triggerLightHaptic()
  selectedItem.value = item
  detail.value = null
  detailError.value = ''
  isDetailLoading.value = true

  try {
    detail.value = await getPlatformHouseholdDetail(authStore.accessToken, item.id)
  } catch (error) {
    detailError.value = error instanceof Error ? error.message : '读取家庭详情失败'
  } finally {
    isDetailLoading.value = false
  }
}

function closeDetail () {
  selectedItem.value = null
  detail.value = null
  detailError.value = ''
}
</script>

<style lang="scss">
.ph-search-btn::after,
.ph-state__btn::after,
.ph-pager__btn::after {
  border: 0;
}

.ph-btn--pressed {
  transform: scale(0.97);
  opacity: 0.9;
}

.ph-page {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  padding: 12rpx 24rpx 0;
  box-sizing: border-box;
}

.ph-toolbar {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  gap: 10rpx;
  padding-bottom: 10rpx;
}

.ph-search-row {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.ph-search {
  display: flex;
  min-width: 0;
  flex: 1;
  height: 70rpx;
  align-items: center;
  gap: 10rpx;
  padding: 0 18rpx 0 22rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  box-shadow: var(--card-shadow-sm);
}

.ph-search__icon {
  flex-shrink: 0;
  color: var(--text-muted);
}

.ph-search__input {
  min-width: 0;
  flex: 1;
  height: 100%;
  color: var(--text);
  font-size: 24rpx;
}

.ph-search__clear {
  display: flex;
  width: 38rpx;
  height: 38rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--paper-warm);
}

.ph-search-btn {
  display: inline-flex;
  height: 70rpx;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 26rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 23rpx;
  font-weight: 700;
  line-height: 1;
  box-shadow: var(--cta-shadow);
}

.ph-summary {
  padding: 0 6rpx;
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.ph-scroll {
  flex: 1;
  min-height: 0;
}

.ph-list {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.ph-spacer {
  height: calc(28rpx + env(safe-area-inset-bottom));
}

.ph-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  margin-top: 24rpx;
  padding: 56rpx 32rpx;
  text-align: center;
}

.ph-state__title {
  color: var(--text);
  font-size: 28rpx;
  font-weight: 700;
}

.ph-state__desc {
  color: var(--text-secondary);
  font-size: 22rpx;
}

.ph-state__btn {
  display: inline-flex;
  height: 64rpx;
  align-items: center;
  justify-content: center;
  margin-top: 8rpx;
  padding: 0 32rpx;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 23rpx;
  font-weight: 700;
  line-height: 1;
}

.ph-card {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  padding: 20rpx;
  border: 1rpx solid var(--border-soft);
  box-shadow: var(--card-shadow-sm);
}

.ph-card--pressed {
  background: var(--paper-warm);
}

.ph-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
}

.ph-card__name {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ph-pill {
  flex-shrink: 0;
  padding: 4rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 20rpx;
  font-weight: 700;
}

.ph-card__meta {
  color: var(--text-secondary);
  font-size: 21rpx;
}

.ph-pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 20rpx;
  padding: 12rpx 0;
}

.ph-pager__btn {
  display: inline-flex;
  height: 54rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 22rpx;
  border: 1rpx solid var(--border);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text);
  font-size: 21rpx;
  font-weight: 700;
  line-height: 1;
}

.ph-pager__btn[disabled] {
  opacity: 0.4;
}

.ph-pager__info {
  color: var(--text-secondary);
  font-family: var(--font-num);
  font-size: 22rpx;
  font-weight: 700;
}

/* 详情弹层 */
.ph-detail-state {
  padding: 40rpx 16rpx;
  text-align: center;
}

.ph-detail-state__text {
  color: var(--text-secondary);
  font-size: 23rpx;
}

.ph-detail-state__err {
  color: var(--danger);
  font-size: 23rpx;
  font-weight: 700;
}

.ph-detail {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.ph-detail__stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
}

.ph-detail__stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4rpx;
  padding: 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 18rpx;
  background: var(--paper);
}

.ph-detail__stat-num {
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 36rpx;
  font-weight: 700;
}

.ph-detail__stat-label {
  color: var(--text-secondary);
  font-size: 20rpx;
}

.ph-detail__meta {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  padding: 16rpx 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 18rpx;
  background: var(--paper);
}

.ph-detail__meta-line {
  color: var(--text-secondary);
  font-size: 21rpx;
  word-break: break-all;
}

.ph-detail__sub-title {
  color: var(--text);
  font-size: 24rpx;
  font-weight: 700;
}

.ph-member-list {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.ph-member {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  padding: 16rpx 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--paper);
}

.ph-member__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
}

.ph-member__name {
  color: var(--text);
  font-size: 24rpx;
  font-weight: 700;
}

.ph-member__role {
  padding: 3rpx 12rpx;
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-size: 19rpx;
  font-weight: 600;
}

.ph-member__role--owner {
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.ph-member__meta {
  color: var(--text-tertiary);
  font-size: 20rpx;
}
</style>
