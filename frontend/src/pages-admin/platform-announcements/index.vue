<template>
  <page-shell show-back back-title="更新公告管理" :back-fallback-url="ADMIN_HUB_ROUTE" :scrollable="false">
    <view class="adm-fixed-page">
      <view class="adm-toolbar">
        <view class="adm-tabs">
          <button
            v-for="tab in STATUS_TABS"
            :key="tab.value"
            :class="['adm-tab', { 'adm-tab--active': statusFilter === tab.value }]"
            hover-class="adm-btn--pressed"
            @tap="selectStatus(tab.value)"
          >
            {{ tab.label }}
          </button>
        </view>
      </view>

      <scroll-view :scroll-y="true" class="adm-scroll">
        <view class="adm-stack">
          <view v-if="isLoading && items.length === 0" class="adm-state journal-card">
            <view class="adm-icon-tray">
              <line-icon name="note" size="38rpx" />
            </view>
            <text class="adm-state__title">正在加载公告…</text>
          </view>

          <view v-else-if="loadError && items.length === 0" class="adm-state journal-card">
            <view class="adm-icon-tray adm-icon-tray--warm">
              <line-icon name="info" size="38rpx" />
            </view>
            <text class="adm-state__title">加载失败</text>
            <text class="adm-state__desc">{{ loadError }}</text>
            <button class="adm-btn adm-btn--solid adm-btn--compact" hover-class="adm-btn--pressed" @tap="loadAnnouncements">
              重新加载
            </button>
          </view>

          <view v-else-if="items.length === 0" class="adm-state journal-card">
            <view class="adm-icon-tray">
              <line-icon name="note" size="38rpx" />
            </view>
            <text class="adm-state__title">暂无更新公告</text>
          </view>

          <view v-for="item in items" :key="item.id" class="adm-card journal-card">
            <view class="adm-card__head">
              <text class="adm-badge adm-badge--mono">v{{ item.version }}</text>
              <text :class="['adm-badge', statusBadgeClass(item.status)]">
                {{ statusLabelOf(item.status) }}
              </text>
            </view>

            <text class="adm-card__title">{{ item.title }}</text>
            <text class="pa-content">{{ item.content }}</text>
            <text class="adm-card__sub">
              {{
                item.publishedAt
                  ? `发布于 ${formatDateTime(item.publishedAt)}`
                  : `更新于 ${formatDateTime(item.updatedAt)}`
              }}
            </text>

            <view class="adm-card__actions">
              <button
                class="adm-btn"
                hover-class="adm-btn--pressed"
                :disabled="mutatingId === item.id"
                @tap="openEditSheet(item)"
              >
                编辑
              </button>
              <button
                v-if="item.status !== 'published'"
                class="adm-btn adm-btn--primary"
                hover-class="adm-btn--pressed"
                :disabled="mutatingId === item.id"
                @tap="confirmPublish(item)"
              >
                发布
              </button>
              <button
                v-else
                class="adm-btn adm-btn--danger"
                hover-class="adm-btn--pressed"
                :disabled="mutatingId === item.id"
                @tap="confirmWithdraw(item)"
              >
                撤回
              </button>
            </view>
          </view>

          <view class="adm-spacer" />
        </view>
      </scroll-view>

      <view class="adm-foot">
        <button class="adm-cta" hover-class="adm-btn--pressed" @tap="openCreateSheet">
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
        icon="note"
        variant="sheet"
        :busy="isSaving"
        @close="closeEditor"
      >
        <view class="adm-sheet">
          <view class="adm-sheet-box">
            <text class="adm-sheet-label">版本号 *</text>
            <input
              v-model="form.version"
              class="adm-input"
              maxlength="32"
              :disabled="isSaving"
              placeholder="例如 1.4.0"
            />
          </view>

          <view class="adm-sheet-box">
            <text class="adm-sheet-label">公告标题 *</text>
            <input
              v-model="form.title"
              class="adm-input"
              maxlength="120"
              :disabled="isSaving"
              placeholder="输入本次更新主题"
            />
          </view>

          <view class="adm-sheet-box">
            <text class="adm-sheet-label">更新内容 *</text>
            <textarea
              v-model="form.content"
              class="adm-textarea pa-sheet-textarea"
              maxlength="2000"
              :disabled="isSaving"
              placeholder="说明本次版本变化"
            />
          </view>

          <text v-if="formError" class="adm-error">{{ formError }}</text>
        </view>

        <template #footer>
          <button
            class="adm-cta"
            hover-class="adm-btn--pressed"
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

function statusBadgeClass (status: ReleaseAnnouncementStatus) {
  if (status === 'published') return 'adm-badge--accent'
  if (status === 'draft') return 'adm-badge--primary'
  return ''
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
.pa-content {
  color: var(--text-secondary);
  font-size: 23rpx;
  line-height: 1.55;
  white-space: pre-wrap;
}

.pa-sheet-textarea {
  height: 220rpx;
}
</style>
