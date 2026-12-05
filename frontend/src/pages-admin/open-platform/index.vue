<template>
  <page-shell show-back back-title="开放平台密钥" :back-fallback-url="ADMIN_HUB_ROUTE" :scrollable="false">
    <template #headerAction>
      <button class="adm-header-pill" hover-class="adm-btn--pressed" @tap="openDocsPage">
        <line-icon name="file" size="24rpx" />
        <text>接入文档</text>
      </button>
    </template>

    <view class="adm-fixed-page">
      <scroll-view :scroll-y="true" class="adm-scroll">
        <view class="adm-stack">
          <!-- 加载 / 异常 / 空态 -->
          <view v-if="isLoading && keys.length === 0" class="adm-state journal-card">
            <view class="adm-icon-tray">
              <line-icon name="key-change-password" size="38rpx" />
            </view>
            <text class="adm-state__title">正在加载密钥…</text>
          </view>

          <view v-else-if="loadError && keys.length === 0" class="adm-state journal-card">
            <view class="adm-icon-tray adm-icon-tray--warm">
              <line-icon name="info" size="38rpx" />
            </view>
            <text class="adm-state__title">加载失败</text>
            <text class="adm-state__desc">{{ loadError }}</text>
            <button class="adm-btn adm-btn--solid adm-btn--compact" hover-class="adm-btn--pressed" @tap="loadKeys">
              重新加载
            </button>
          </view>

          <view v-else-if="keys.length === 0" class="adm-state journal-card">
            <view class="adm-icon-tray">
              <line-icon name="key-change-password" size="38rpx" />
            </view>
            <text class="adm-state__title">暂无开放平台密钥</text>
            <text class="adm-state__desc">创建密钥后可接入 MCP 或开放接口</text>
          </view>

          <template v-else>
            <view class="adm-section__head">
              <text class="adm-section__title">我的密钥（{{ keys.length }}）</text>
              <button
                class="adm-btn adm-btn--sm adm-btn--primary"
                hover-class="adm-btn--pressed"
                @tap="copyText(OPEN_MCP_ENDPOINT_URL, 'MCP 地址已复制')"
              >
                复制 MCP 地址
              </button>
            </view>

            <view v-for="item in keys" :key="item.id" class="adm-card journal-card">
              <view class="adm-card__head">
                <view class="adm-card__title-wrap">
                  <view class="adm-icon-tray adm-icon-tray--sm">
                    <line-icon name="key-change-password" size="30rpx" />
                  </view>
                  <view class="op-card__info">
                    <text class="op-card__name">{{ item.name }}</text>
                    <text class="op-card__time">
                      {{ item.lastUsedAt ? `最近调用 ${formatDateTime(item.lastUsedAt)}` : `创建于 ${formatDateTime(item.createdAt)}` }}
                    </text>
                  </view>
                </view>
                <text class="adm-badge adm-badge--mono">{{ item.keyPrefix }}…</text>
              </view>

              <!-- 权限胶囊（点击可直接编辑权限） -->
              <view class="op-scopes" @tap="openEditSheet(item)">
                <text
                  v-if="item.scopes.length >= OPEN_PLATFORM_SCOPES.length"
                  class="adm-badge adm-badge--accent"
                >
                  全部权限 · {{ item.scopes.length }} 项
                </text>
                <template v-else>
                  <text
                    v-for="scope in visibleScopesOf(item.scopes)"
                    :key="scope"
                    class="adm-badge adm-badge--primary"
                  >
                    {{ scopeLabelOf(scope) }}
                  </text>
                  <text
                    v-if="hiddenScopeCountOf(item.scopes) > 0"
                    class="adm-badge adm-badge--accent"
                  >
                    +{{ hiddenScopeCountOf(item.scopes) }}
                  </text>
                </template>
              </view>

              <view class="adm-card__actions">
                <button
                  class="adm-btn adm-btn--primary"
                  hover-class="adm-btn--pressed"
                  @tap="openEditSheet(item)"
                >
                  编辑权限
                </button>
                <button
                  v-if="item.openApiKey"
                  class="adm-btn"
                  hover-class="adm-btn--pressed"
                  @tap="copyText(buildMcpConfigSnippet(item.openApiKey), 'MCP 配置已复制')"
                >
                  复制 MCP
                </button>
                <button
                  v-if="item.openApiKey"
                  class="adm-btn"
                  hover-class="adm-btn--pressed"
                  @tap="copyText(item.openApiKey, '完整密钥已复制')"
                >
                  复制密钥
                </button>
                <text v-else class="op-card__legacy">旧版密文</text>
                <button
                  class="adm-btn adm-btn--danger adm-btn--compact"
                  hover-class="adm-btn--pressed"
                  :disabled="deletingId === item.id"
                  @tap="confirmDeleteKey(item)"
                >
                  {{ deletingId === item.id ? '撤销中' : '撤销' }}
                </button>
              </view>
            </view>
          </template>

          <view class="adm-spacer" />
        </view>
      </scroll-view>

      <view class="adm-foot">
        <button class="adm-cta" hover-class="adm-btn--pressed" @tap="openCreateSheet">
          <line-icon name="plus" size="28rpx" />
          <text>新建密钥</text>
        </button>
      </view>
    </view>

    <template #floating>
      <!-- 新建 / 编辑密钥弹窗 -->
      <app-bottom-sheet
        :open="isEditorOpen"
        :title="editingKey ? '编辑密钥权限' : '新建开放平台密钥'"
        :description="editingKey ? '保存后立即生效，原有密钥保持不变' : '按需勾选能力范围，不设数量上限'"
        icon="key-change-password"
        variant="floating"
        :busy="isSaving"
        @close="closeEditorSheet"
      >
        <view class="adm-sheet">
          <view class="adm-sheet-box">
            <text class="adm-sheet-label">密钥名称</text>
            <input
              v-model="formName"
              class="adm-input"
              maxlength="80"
              :disabled="isSaving"
              placeholder="例如 厨房 AI 助手"
            />
          </view>

          <view class="adm-sheet-box">
            <text class="adm-sheet-label">快捷方案</text>
            <view class="op-preset-row">
              <button
                v-for="preset in OPEN_PLATFORM_SCOPE_PRESETS"
                :key="preset.key"
                :class="['adm-chip', { 'adm-chip--active': isPresetActive(preset.scopes) }]"
                hover-class="adm-btn--pressed"
                @tap="applyScopePreset(preset.scopes)"
              >
                {{ preset.label }}
              </button>
            </view>
          </view>

          <view class="adm-sheet-box">
            <view class="op-scope-head">
              <text class="adm-sheet-label">权限范围（{{ selectedScopes.length }}/{{ OPEN_PLATFORM_SCOPES.length }}）</text>
              <text class="op-scope-toggle" @tap="toggleAllScopes">
                {{ isAllScopesSelected ? '清空' : '全选' }}
              </text>
            </view>
            <view class="op-scope-grid">
              <button
                v-for="opt in OPEN_PLATFORM_SCOPES"
                :key="opt.value"
                :class="['op-scope-pick', { 'op-scope-pick--active': selectedScopes.includes(opt.value) }]"
                hover-class="adm-btn--pressed"
                @tap="toggleScope(opt.value)"
              >
                <text class="op-scope-pick__label">{{ opt.label }}</text>
                <line-icon v-if="selectedScopes.includes(opt.value)" name="check" size="22rpx" />
              </button>
            </view>
          </view>

          <text v-if="formError" class="adm-error">{{ formError }}</text>
        </view>

        <template #footer>
          <button
            class="adm-cta"
            hover-class="adm-btn--pressed"
            :disabled="isSaving"
            @tap="submitEditor"
          >
            {{ isSaving ? (editingKey ? '保存中…' : '生成中…') : (editingKey ? '保存修改' : '确认生成') }}
          </button>
        </template>
      </app-bottom-sheet>

      <!-- 新建成功结果弹窗 -->
      <app-bottom-sheet
        :open="Boolean(justCreatedKey)"
        title="密钥已生成"
        description="请妥善保管密钥，支持直接复制 MCP 配置"
        icon="check-done"
        variant="center"
        @close="justCreatedKey = null"
      >
        <view v-if="justCreatedKey" class="adm-sheet">
          <view class="adm-sheet-box">
            <text class="adm-sheet-label">{{ justCreatedKey.name }}</text>
            <view class="adm-code-box">
              <text class="adm-code-box__text" user-select="true">{{ justCreatedKey.openApiKey }}</text>
            </view>
          </view>
        </view>

        <template #footer>
          <view v-if="justCreatedKey" class="op-created-footer">
            <button
              class="adm-btn adm-btn--primary op-created-btn"
              hover-class="adm-btn--pressed"
              @tap="copyCreatedKey"
            >
              仅复制密钥
            </button>
            <button
              class="adm-btn adm-btn--solid op-created-btn"
              hover-class="adm-btn--pressed"
              @tap="copyCreatedMcpConfig"
            >
              复制 MCP 配置
            </button>
          </view>
        </template>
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
import {
  ADMIN_HUB_ROUTE,
  ADMIN_OPEN_PLATFORM_DOCS_ROUTE
} from '../../constants/navigation'
import {
  createOpenPlatformKey,
  deleteOpenPlatformKey,
  listOpenPlatformKeys,
  updateOpenPlatformKey
} from '../../services/admin'
import { useAuthStore } from '../../stores/auth'
import { useThemeStore } from '../../stores/theme'
import {
  OPEN_PLATFORM_SCOPE_PRESETS,
  OPEN_PLATFORM_SCOPES,
  type OpenApiKeyCreated,
  type OpenApiKeyItem
} from '../../types/admin'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'

const OPEN_API_BASE_URL = (__API_BASE_URL__ || 'https://api.your-domain.example/api/v1').replace(/\/$/, '')
const OPEN_MCP_ENDPOINT_URL = `${OPEN_API_BASE_URL}/open/mcp`
const DEFAULT_SCOPES = [...OPEN_PLATFORM_SCOPE_PRESETS[0].scopes]
const SCOPE_LABEL_MAP = new Map(OPEN_PLATFORM_SCOPES.map(item => [item.value, item.label]))
const MAX_VISIBLE_SCOPES = 5

const authStore = useAuthStore()
const themeStore = useThemeStore()

const keys = ref<OpenApiKeyItem[]>([])
const isLoading = ref(false)
const loadError = ref('')
const deletingId = ref<string | null>(null)

const isEditorOpen = ref(false)
const editingKey = ref<OpenApiKeyItem | null>(null)
const formName = ref('')
const selectedScopes = ref<string[]>([...DEFAULT_SCOPES])
const formError = ref('')
const isSaving = ref(false)
const justCreatedKey = ref<OpenApiKeyCreated | null>(null)

const isAllScopesSelected = computed(
  () => selectedScopes.value.length === OPEN_PLATFORM_SCOPES.length
)

useDidShow(() => {
  void loadKeys()
})

function openDocsPage () {
  triggerLightHaptic()
  Taro.navigateTo({ url: ADMIN_OPEN_PLATFORM_DOCS_ROUTE })
}

function buildMcpConfigSnippet (openApiKey: string) {
  return JSON.stringify(
    {
      mcpServers: {
        'couple-kitchen': {
          type: 'http',
          url: OPEN_MCP_ENDPOINT_URL,
          headers: {
            Authorization: `Bearer ${openApiKey}`
          }
        }
      }
    },
    null,
    2
  )
}

async function loadKeys () {
  const allowed = await ensureMainPageAccess()
  if (!allowed || !authStore.accessToken) return

  isLoading.value = true
  loadError.value = ''
  try {
    keys.value = await listOpenPlatformKeys(authStore.accessToken)
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '加载密钥失败'
  } finally {
    isLoading.value = false
  }
}

function scopeLabelOf (scope: string) {
  return SCOPE_LABEL_MAP.get(scope) || scope
}

function visibleScopesOf (scopes: string[]) {
  return scopes.slice(0, MAX_VISIBLE_SCOPES)
}

function hiddenScopeCountOf (scopes: string[]) {
  return Math.max(0, scopes.length - MAX_VISIBLE_SCOPES)
}

function formatDateTime (iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getMonth() + 1}/${date.getDate()} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

async function copyText (value: string, toastTitle: string) {
  triggerLightHaptic()
  try {
    await Taro.setClipboardData({ data: value })
    triggerMediumHaptic()
    Taro.showToast({ title: toastTitle, icon: 'none' })
  } catch {
    Taro.showToast({ title: '复制失败，请长按手动复制', icon: 'none' })
  }
}

function openCreateSheet () {
  triggerLightHaptic()
  editingKey.value = null
  formName.value = ''
  selectedScopes.value = [...DEFAULT_SCOPES]
  formError.value = ''
  isEditorOpen.value = true
}

function openEditSheet (item: OpenApiKeyItem) {
  triggerLightHaptic()
  editingKey.value = item
  formName.value = item.name
  selectedScopes.value = [...item.scopes]
  formError.value = ''
  isEditorOpen.value = true
}

function closeEditorSheet () {
  if (isSaving.value) return
  isEditorOpen.value = false
}

function isPresetActive (presetScopes: string[]) {
  if (selectedScopes.value.length !== presetScopes.length) return false
  return presetScopes.every(scope => selectedScopes.value.includes(scope))
}

function applyScopePreset (scopes: string[]) {
  triggerLightHaptic()
  selectedScopes.value = [...scopes]
  formError.value = ''
}

function toggleAllScopes () {
  triggerLightHaptic()
  selectedScopes.value = isAllScopesSelected.value
    ? []
    : OPEN_PLATFORM_SCOPES.map(item => item.value)
  formError.value = ''
}

function toggleScope (scope: string) {
  triggerLightHaptic()
  if (selectedScopes.value.includes(scope)) {
    selectedScopes.value = selectedScopes.value.filter(item => item !== scope)
  } else {
    selectedScopes.value = [...selectedScopes.value, scope]
  }
  formError.value = ''
}

async function submitEditor () {
  if (isSaving.value || !authStore.accessToken) return
  const name = formName.value.trim()
  if (!name) {
    formError.value = '请填写密钥名称'
    return
  }
  if (selectedScopes.value.length === 0) {
    formError.value = '请至少勾选一项权限'
    return
  }

  isSaving.value = true
  formError.value = ''
  try {
    if (editingKey.value) {
      await updateOpenPlatformKey(authStore.accessToken, editingKey.value.id, {
        name,
        scopes: [...selectedScopes.value]
      })
      triggerMediumHaptic()
      isEditorOpen.value = false
      await loadKeys()
      Taro.showToast({ title: '权限已更新', icon: 'none' })
    } else {
      const created = await createOpenPlatformKey(authStore.accessToken, {
        name,
        scopes: [...selectedScopes.value]
      })
      triggerMediumHaptic()
      isEditorOpen.value = false
      justCreatedKey.value = created
      await loadKeys()
    }
  } catch (error) {
    formError.value = error instanceof Error
      ? error.message
      : (editingKey.value ? '更新密钥失败' : '生成密钥失败')
  } finally {
    isSaving.value = false
  }
}

async function copyCreatedKey () {
  if (!justCreatedKey.value) return
  await copyText(justCreatedKey.value.openApiKey, '完整密钥已复制')
  justCreatedKey.value = null
}

async function copyCreatedMcpConfig () {
  if (!justCreatedKey.value) return
  await copyText(buildMcpConfigSnippet(justCreatedKey.value.openApiKey), 'MCP 配置已复制')
  justCreatedKey.value = null
}

async function confirmDeleteKey (item: OpenApiKeyItem) {
  if (deletingId.value || !authStore.accessToken) return
  triggerLightHaptic()
  const { confirm } = await Taro.showModal({
    title: '撤销并删除密钥？',
    content: `删除「${item.name}」后，使用该密钥的外部工具将立即失效。`,
    confirmText: '确认撤销',
    confirmColor: themeStore.chrome.danger
  })
  if (!confirm) return

  deletingId.value = item.id
  try {
    await deleteOpenPlatformKey(authStore.accessToken, item.id)
    triggerMediumHaptic()
    await loadKeys()
    Taro.showToast({ title: '已撤销密钥', icon: 'none' })
  } catch (error) {
    Taro.showToast({
      title: error instanceof Error ? error.message : '撤销失败',
      icon: 'none'
    })
  } finally {
    deletingId.value = null
  }
}
</script>

<style lang="scss">
.op-scope-pick::after {
  border: 0;
}

.op-card__info {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 4rpx;
}

.op-card__name {
  overflow: hidden;
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.op-card__time {
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.op-scopes {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
}

.op-card__legacy {
  flex: 1;
  color: var(--text-tertiary);
  font-size: 21rpx;
}

.op-preset-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.op-scope-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.op-scope-toggle {
  color: var(--primary-strong);
  font-size: 22rpx;
  font-weight: 700;
}

.op-scope-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10rpx;
}

.op-scope-pick {
  display: flex;
  height: 64rpx;
  align-items: center;
  justify-content: space-between;
  gap: 6rpx;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-sm);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1;
  box-sizing: border-box;
}

.op-scope-pick--active {
  border-color: var(--primary);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.op-scope-pick__label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.op-created-footer {
  display: flex;
  width: 100%;
  gap: 12rpx;
}

.op-created-btn {
  height: 80rpx;
  font-size: 25rpx;
}
</style>
