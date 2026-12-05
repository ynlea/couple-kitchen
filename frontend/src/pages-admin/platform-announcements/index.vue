<template>
  <page-shell show-back back-title="更新公告管理" :back-fallback-url="ADMIN_HUB_ROUTE" :scrollable="false">
    <view class="pa-page">
      <view class="pa-tabs">
        <button
          v-for="tab in STATUS_TABS"
          :key="tab.value"
          :class="['pa-tab', { 'pa-tab--active': statusFilter === tab.value }]"
          @tap="selectStatus(tab.value)"
        >
          {{ tab.label }}
        </button>
      </view>

      <scroll-view :scroll-y="true" class="pa-scroll">
        <view class="pa-list">
          <view v-if="isLoading && items.length === 0" class="pa-state journal-card">
            <line-icon name="note" size="64rpx" />
            <text class="pa-state__title">正在加载公告列表…</text>
          </view>

          <view v-else-if="loadError && items.length === 0" class="pa-state journal-card">
            <line-icon name="info" size="64rpx" />
            <text class="pa-state__title">加载失败</text>
            <text class="pa-state__desc">{{ loadError }}</text>
            <button class="pa-state__btn" hover-class="pa-btn--pressed" @tap="loadAnnouncements">
              重新加载
            </button>
          </view>

          <view v-else-if="items.length === 0" class="pa-state journal-card">
            <line-icon name="note" size="64rpx" />
            <text class="pa-state__title">暂无对应状态的更新公告</text>
          </view>

          <view v-for="item in items" :key="item.id" class="pa-card journal-card">
            <view class="pa-card__head">
              <text class="pa-card__version">v{{ item.version }}</text>
              <text :class="['pa-status', `pa-status--${item.status}`]">
                {{ statusLabelOf(item.status) }}
              </text>
            </view>

            <text class="pa-card__title">{{ item.title }}</text>
            <text class="pa-card__content">{{ item.content }}</text>
            <text class="pa-card__meta">
              {{
                item.publishedAt
                  ? `发布于 ${formatDateTime(item.publishedAt)}`
                  : `更新于 ${formatDateTime(item.updatedAt)}`
              }}
            </text>

            <view class="pa-card__actions">
              <button
                class="pa-act"
                hover-class="pa-btn--pressed"
                :disabled="mutatingId === item.id"
                @tap="openEditSheet(item)"
              >
                编辑
              </button>
              <button
                v-if="item.status !== 'published'"
                class="pa-act pa-act--primary"
                hover-class="pa-btn--pressed"
                :disabled="mutatingId === item.id"
                @tap="confirmPublish(item)"
              >
                发布
              </button>
              <button
                v-else
                class="pa-act pa-act--danger"
                hover-class="pa-btn--pressed"
                :disabled="mutatingId === item.id"
                @tap="confirmWithdraw(item)"
              >
                撤回
              </button>
            </view>
          </view>

          <view class="pa-spacer" />
        </view>
      </scroll-view>

      <view class="pa-foot">
        <button class="pa-foot__btn" hover-class="pa-btn--pressed" @tap="openCreateSheet">
          <line-icon name="plus" size="28rpx" />
          <text>新建更新公告</text>
        </button>
      </view>
    </view>

    <!-- 新建 / 编辑公告弹窗 -->
    <template #floating>
      <app-bottom-sheet
        :open="isEditorOpen"
        :title="editingId ? '编辑更新公告' : '新建更新公告'"
        description="新建后默认保存为草稿，检查无误再点发布"
        icon="note"
        variant="sheet"
        :busy="isSaving"
        @close="closeEditor"
      >
        <view class="pa-sheet">
          <view class="pa-sheet__box">
            <text class="pa-sheet__label">版本号 *</text>
            <input
              v-model="form.version"
              class="pa-sheet__input"
              maxlength="32"
              :disabled="isSaving"
              placeholder="例如 1.0.9"
            />
          </view>

          <view class="pa-sheet__box">
            <text class="pa-sheet__label">公告标题 *</text>
            <input
              v-model="form.title"
              class="pa-sheet__input"
              maxlength="120"
              :disabled="isSaving"
              placeholder="例如 菜单维护已集成到小程序啦"
            />
          </view>

          <view class="pa-sheet__box">
            <text class="pa-sheet__label">更新内容 *</text>
            <textarea
              v-model="form.content"
              class="pa-sheet__textarea"
              maxlength="2000"
              :disabled="isSaving"
              placeholder="写清楚本次版本的新变化"
            />
          </view>

          <text v-if="formError" class="pa-sheet__error">{{ formError }}</text>
        </view>

        <template #footer>
          <button
            class="pa-sheet__submit"
            hover-class="pa-btn--pressed"
            :disabled="isSaving"
            @tap="submitForm"
          >
            {{ isSaving ? '保存中…' : (editingId ? '保存修改' : '保存为草稿') }}
          </button>
        </template>
      </app-bottom-sheet>
    </template>
  </page-shell>
</template>

<script setup lang="ts">
import Taro, { useDidShow } from '@tarojs/taro'
import { reactive, ref } from 'vue'
import AppBottomSheet from '../../components/app-bottom-sheet/index.vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { ADMIN_HUB_ROUTE } from '../../constants/navigation'
import {
  createPlatformAnnouncement,
  listPlatformAnnouncements,
  publishPlatformAnnouncement,
  updatePlatformAnnouncement,
  withdrawPlatformAnnouncement
} from '../../services/admin'
import { useAuthStore } from '../../stores/auth'
import { useThemeStore } from '../../stores/theme'
import type { PlatformAnnouncement, ReleaseAnnouncementStatus } from '../../types/admin'
import { ensurePlatformAdminAccess } from '../../utils/admin-platform-guard'
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'

type StatusFilter = '' | ReleaseAnnouncementStatus

const STATUS_TABS: Array<{ value: StatusFilter; label: string }> = [
  { value: '', label: '全部' },
  { value: 'draft', label: '草稿' },
  { value: 'published', label: '已发布' },
  { value: 'withdrawn', label: '已撤回' }
]

const authStore = useAuthStore()
const themeStore = useThemeStore()

const statusFilter = ref<StatusFilter>('')
const items = ref<PlatformAnnouncement[]>([])
const isLoading = ref(false)
const loadError = ref('')
const mutatingId = ref<string | null>(null)

const isEditorOpen = ref(false)
const editingId = ref<string | null>(null)
const isSaving = ref(false)
const formError = ref('')
const form = reactive({
  version: '',
  title: '',
  content: ''
})

useDidShow(() => {
  void loadAnnouncements()
})

async function loadAnnouncements () {
  const allowed = await ensurePlatformAdminAccess()
  if (!allowed || !authStore.accessToken) return

  isLoading.value = true
  loadError.value = ''
  try {
    const res = await listPlatformAnnouncements(
      authStore.accessToken,
      statusFilter.value || undefined
    )
    items.value = res.items
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '加载公告失败'
  } finally {
    isLoading.value = false
  }
}

function selectStatus (next: StatusFilter) {
  if (statusFilter.value === next) return
  triggerLightHaptic()
  statusFilter.value = next
  void loadAnnouncements()
}

function statusLabelOf (status: ReleaseAnnouncementStatus) {
  if (status === 'published') return '已发布'
  if (status === 'withdrawn') return '已撤回'
  return '草稿'
}

function formatDateTime (iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getMonth() + 1}月${date.getDate()}日 ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function openCreateSheet () {
  triggerLightHaptic()
  editingId.value = null
  form.version = ''
  form.title = ''
  form.content = ''
  formError.value = ''
  isEditorOpen.value = true
}

function openEditSheet (item: PlatformAnnouncement) {
  triggerLightHaptic()
  editingId.value = item.id
  form.version = item.version
  form.title = item.title
  form.content = item.content
  formError.value = ''
  isEditorOpen.value = true
}

function closeEditor () {
  if (isSaving.value) return
  isEditorOpen.value = false
}

async function submitForm () {
  if (isSaving.value || !authStore.accessToken) return
  const version = form.version.trim()
  const title = form.title.trim()
  const content = form.content.trim()
  if (!version || !title || !content) {
    formError.value = '版本号、标题和更新内容都需要填写'
    return
  }

  isSaving.value = true
  formError.value = ''
  try {
    if (editingId.value) {
      await updatePlatformAnnouncement(authStore.accessToken, editingId.value, {
        version,
        title,
        content
      })
    } else {
      await createPlatformAnnouncement(authStore.accessToken, {
        version,
        title,
        content
      })
    }
    triggerMediumHaptic()
    isEditorOpen.value = false
    await loadAnnouncements()
    Taro.showToast({
      title: editingId.value ? '公告已更新' : '草稿已创建',
      icon: 'success'
    })
  } catch (error) {
    formError.value = error instanceof Error ? error.message : '保存失败'
  } finally {
    isSaving.value = false
  }
}

async function confirmPublish (item: PlatformAnnouncement) {
  if (mutatingId.value || !authStore.accessToken) return
  triggerLightHaptic()
  const { confirm } = await Taro.showModal({
    title: '发布这条更新公告？',
    content: `发布后，使用 v${item.version} 的用户将在小程序内看到「${item.title}」。`,
    confirmText: '立即发布'
  })
  if (!confirm) return

  mutatingId.value = item.id
  try {
    await publishPlatformAnnouncement(authStore.accessToken, item.id)
    triggerMediumHaptic()
    await loadAnnouncements()
    Taro.showToast({ title: '公告已发布', icon: 'success' })
  } catch (error) {
    Taro.showToast({
      title: error instanceof Error ? error.message : '发布失败',
      icon: 'none'
    })
  } finally {
    mutatingId.value = null
  }
}

async function confirmWithdraw (item: PlatformAnnouncement) {
  if (mutatingId.value || !authStore.accessToken) return
  triggerLightHaptic()
  const { confirm } = await Taro.showModal({
    title: '撤回这条公告？',
    content: `撤回后「${item.title}」将不再向用户展示。`,
    confirmText: '确认撤回',
    confirmColor: themeStore.chrome.danger
  })
  if (!confirm) return

  mutatingId.value = item.id
  try {
    await withdrawPlatformAnnouncement(authStore.accessToken, item.id)
    triggerMediumHaptic()
    await loadAnnouncements()
    Taro.showToast({ title: '公告已撤回', icon: 'none' })
  } catch (error) {
    Taro.showToast({
      title: error instanceof Error ? error.message : '撤回失败',
      icon: 'none'
    })
  } finally {
    mutatingId.value = null
  }
}
</script>

<style lang="scss">
.pa-tab::after,
.pa-state__btn::after,
.pa-act::after,
.pa-foot__btn::after,
.pa-sheet__submit::after {
  border: 0;
}

.pa-btn--pressed {
  transform: scale(0.97);
  opacity: 0.9;
}

.pa-page {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  padding: 12rpx 24rpx 0;
  box-sizing: border-box;
}

.pa-tabs {
  display: grid;
  flex-shrink: 0;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6rpx;
  margin-bottom: 12rpx;
  padding: 6rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
}

.pa-tab {
  display: flex;
  height: 54rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--text-secondary);
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1;
}

.pa-tab--active {
  background: var(--card);
  color: var(--primary-strong);
  font-weight: 700;
  box-shadow: var(--shadow-sm);
}

.pa-scroll {
  flex: 1;
  min-height: 0;
}

.pa-list {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.pa-spacer {
  height: 20rpx;
}

.pa-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  margin-top: 24rpx;
  padding: 56rpx 32rpx;
  text-align: center;
}

.pa-state__title {
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
}

.pa-state__desc {
  color: var(--text-secondary);
  font-size: 22rpx;
}

.pa-state__btn {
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

.pa-card {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  padding: 20rpx;
  border: 1rpx solid var(--border-soft);
  box-shadow: var(--card-shadow-sm);
}

.pa-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
}

.pa-card__version {
  padding: 3rpx 14rpx;
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--text);
  font-family: var(--font-num);
  font-size: 21rpx;
  font-weight: 700;
}

.pa-status {
  padding: 3rpx 14rpx;
  border-radius: var(--radius-pill);
  font-size: 19rpx;
  font-weight: 700;
}

.pa-status--draft {
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.pa-status--published {
  background: var(--accent-bg);
  color: var(--accent-strong);
}

.pa-status--withdrawn {
  background: var(--gray-bg);
  color: var(--text-tertiary);
}

.pa-card__title {
  color: var(--text);
  font-size: 26rpx;
  font-weight: 700;
  line-height: 1.35;
}

.pa-card__content {
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.5;
}

.pa-card__meta {
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.pa-card__actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10rpx;
  padding-top: 12rpx;
  border-top: 1rpx dashed var(--border-soft);
}

.pa-act {
  display: flex;
  height: 58rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--paper);
  color: var(--text-secondary);
  font-size: 22rpx;
  font-weight: 700;
  line-height: 1;
}

.pa-act--primary {
  border-color: var(--border-strong);
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.pa-act--danger {
  border-color: transparent;
  background: var(--danger-bg);
  color: var(--danger);
}

.pa-act[disabled] {
  opacity: 0.45;
}

.pa-foot {
  flex-shrink: 0;
  padding: 12rpx 0 calc(20rpx + env(safe-area-inset-bottom));
}

.pa-foot__btn {
  display: flex;
  width: 100%;
  height: 84rpx;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  margin: 0;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 27rpx;
  font-weight: 700;
  line-height: 1;
  box-shadow: var(--cta-shadow);
}

/* 弹层 */
.pa-sheet {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.pa-sheet__box {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  padding: 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 18rpx;
  background: var(--paper);
}

.pa-sheet__label {
  color: var(--text);
  font-size: 23rpx;
  font-weight: 700;
}

.pa-sheet__input {
  width: 100%;
  height: 74rpx;
  padding: 0 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 14rpx;
  background: var(--card);
  color: var(--text);
  font-size: 25rpx;
  box-sizing: border-box;
}

.pa-sheet__textarea {
  width: 100%;
  height: 220rpx;
  padding: 16rpx 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 14rpx;
  background: var(--card);
  color: var(--text);
  font-size: 24rpx;
  line-height: 1.55;
  box-sizing: border-box;
}

.pa-sheet__error {
  color: var(--danger);
  font-size: 21rpx;
  font-weight: 700;
}

.pa-sheet__submit {
  display: flex;
  width: 100%;
  height: 82rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  border-radius: var(--radius-pill);
  background: linear-gradient(135deg, var(--cta-from), var(--cta-to));
  color: #fff;
  font-size: 26rpx;
  font-weight: 700;
  line-height: 1;
  box-shadow: var(--cta-shadow);
}

.pa-sheet__submit[disabled] {
  opacity: 0.5;
  box-shadow: none;
}
</style>
