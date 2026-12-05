<template>
  <page-shell show-back back-title="开放平台密钥" :back-fallback-url="ADMIN_HUB_ROUTE" :scrollable="false">
    <view class="op-page">
      <scroll-view :scroll-y="true" class="op-scroll">
        <view class="op-list">
          <!-- 鉴权与基础地址卡 -->
          <view class="op-info journal-card">
            <view class="op-info__head">
              <text class="op-info__title">开放接口与 MCP 接入</text>
              <button class="op-copy-pill" hover-class="op-btn--pressed" @tap="copyText(OPEN_MCP_ENDPOINT_URL, 'MCP 地址已复制')">
                复制 MCP
              </button>
            </view>
            <view class="op-kv">
              <text class="op-kv__label">MCP 端点（Streamable HTTP）</text>
              <text class="op-info__url" user-select="true">{{ OPEN_MCP_ENDPOINT_URL }}</text>
            </view>
            <view class="op-kv">
              <view class="op-kv__head">
                <text class="op-kv__label">REST 接口基址</text>
                <button class="op-copy-pill" hover-class="op-btn--pressed" @tap="copyText(OPEN_API_BASE_URL, '接口地址已复制')">
                  复制基址
                </button>
              </view>
              <text class="op-info__url" user-select="true">{{ OPEN_API_BASE_URL }}</text>
            </view>
            <view class="op-kv">
              <view class="op-kv__head">
                <text class="op-kv__label">请求头</text>
                <button class="op-copy-pill" hover-class="op-btn--pressed" @tap="copyText(OPEN_API_AUTH_HEADER, '请求头已复制')">
                  复制请求头
                </button>
              </view>
              <text class="op-info__url" user-select="true">{{ OPEN_API_AUTH_HEADER }}</text>
            </view>
            <text class="op-info__desc">
              密钥归属当前登录账号，可直接复制下方 MCP 配置粘贴到 Antigravity、Claude Code、Cursor、Cherry Studio 或 OpenClaw。
            </text>
          </view>

          <view v-if="isLoading && keys.length === 0" class="op-state journal-card">
            <line-icon name="key-change-password" size="64rpx" />
            <text class="op-state__title">正在加载密钥…</text>
          </view>

          <view v-else-if="loadError && keys.length === 0" class="op-state journal-card">
            <line-icon name="info" size="64rpx" />
            <text class="op-state__title">加载失败</text>
            <text class="op-state__desc">{{ loadError }}</text>
            <button class="op-state__btn" hover-class="op-btn--pressed" @tap="loadKeys">
              重新加载
            </button>
          </view>

          <view v-else-if="keys.length === 0" class="op-state journal-card">
            <line-icon name="key-change-password" size="64rpx" />
            <text class="op-state__title">还没有创建密钥</text>
            <text class="op-state__desc">点下方按钮新建密钥，按需勾选只读或通知权限即可使用</text>
          </view>

          <view v-for="item in keys" :key="item.id" class="op-card journal-card">
            <view class="op-card__head">
              <text class="op-card__name">{{ item.name }}</text>
              <text class="op-card__prefix">{{ item.keyPrefix }}…</text>
            </view>

            <view class="op-card__scopes">
              <text v-for="scope in item.scopes" :key="scope" class="op-scope-tag">
                {{ scopeLabelOf(scope) }}
              </text>
            </view>

            <text class="op-card__meta">
              创建于 {{ formatDateTime(item.createdAt) }} ·
              {{ item.lastUsedAt ? `最近调用 ${formatDateTime(item.lastUsedAt)}` : '尚未使用' }}
            </text>

            <view class="op-card__actions">
              <button
                v-if="item.openApiKey"
                class="op-act op-act--primary"
                hover-class="op-btn--pressed"
                @tap="copyText(buildMcpConfigSnippet(item.openApiKey), 'MCP 配置已复制')"
              >
                复制 MCP 配置
              </button>
              <button
                v-if="item.openApiKey"
                class="op-act"
                hover-class="op-btn--pressed"
                @tap="copyText(item.openApiKey, '完整密钥已复制')"
              >
                复制密钥
              </button>
              <text v-else class="op-card__legacy">旧版密文密钥不可回看</text>
              <button
                class="op-act op-act--danger op-act--compact"
                hover-class="op-btn--pressed"
                :disabled="deletingId === item.id"
                @tap="confirmDeleteKey(item)"
              >
                {{ deletingId === item.id ? '撤销中' : '撤销' }}
              </button>
            </view>
          </view>

          <!-- 接口端点说明 -->
          <view class="op-docs journal-card">
            <view class="op-docs__head" @tap="isDocsExpanded = !isDocsExpanded">
              <view class="op-docs__title-wrap">
                <text class="op-docs__title">开放接口端点说明</text>
                <text class="op-docs__sub">共 {{ OPEN_PLATFORM_ENDPOINTS.length }} 个接口，支持一键复制地址与路径</text>
              </view>
              <text class="op-docs__toggle">{{ isDocsExpanded ? '收起' : '展开' }}</text>
            </view>

            <view v-if="isDocsExpanded" class="op-docs__list">
              <view v-for="ep in OPEN_PLATFORM_ENDPOINTS" :key="ep.path" class="op-ep">
                <view class="op-ep__head">
                  <text :class="['op-ep__method', ep.method === 'POST' ? 'op-ep__method--post' : 'op-ep__method--get']">
                    {{ ep.method }}
                  </text>
                  <text class="op-ep__purpose">{{ ep.purpose }}</text>
                  <text class="op-ep__scope">{{ scopeLabelOf(ep.scope) }}</text>
                </view>
                <text class="op-ep__path" user-select="true">{{ ep.method }} /api/v1{{ ep.path }}</text>
                <text class="op-ep__note">{{ ep.note }}</text>
                <view class="op-ep__actions">
                  <button
                    class="op-act"
                    hover-class="op-btn--pressed"
                    @tap="copyText(buildEndpointFullUrl(ep.path), '完整接口地址已复制')"
                  >
                    复制完整地址
                  </button>
                  <button
                    class="op-act"
                    hover-class="op-btn--pressed"
                    @tap="copyText(`${ep.method} /api/v1${ep.path}`, '接口路径已复制')"
                  >
                    复制方法路径
                  </button>
                </view>
              </view>
            </view>
          </view>

          <view class="op-spacer" />
        </view>
      </scroll-view>

      <view class="op-foot">
        <button class="op-foot__btn" hover-class="op-btn--pressed" @tap="openCreateSheet">
          <line-icon name="plus" size="28rpx" />
          <text>新建密钥</text>
        </button>
      </view>
    </view>

    <template #floating>
      <!-- 新建密钥弹窗 -->
      <app-bottom-sheet
        :open="isCreateOpen"
        title="新建开放平台密钥"
        description="按需选择权限范围，避免过度授权"
        icon="key-change-password"
        variant="floating"
        :busy="isCreating"
        @close="closeCreateSheet"
      >
        <view class="op-sheet">
          <view class="op-sheet__box">
            <text class="op-sheet__label">密钥备注名</text>
            <input
              v-model="createName"
              class="op-sheet__input"
              maxlength="80"
              :disabled="isCreating"
              placeholder="例如 每日提醒助手"
            />
          </view>

          <view class="op-sheet__box">
            <text class="op-sheet__label">快捷预设</text>
            <view class="op-preset-row">
              <button
                v-for="preset in OPEN_PLATFORM_SCOPE_PRESETS"
                :key="preset.key"
                class="op-preset-btn"
                hover-class="op-btn--pressed"
                @tap="applyScopePreset(preset.scopes)"
              >
                {{ preset.label }}
              </button>
            </view>
          </view>

          <view class="op-sheet__box">
            <text class="op-sheet__label">权限范围（至少选 1 项，已选 {{ selectedScopes.length }} 项）</text>
            <view class="op-scope-picks">
              <button
                v-for="opt in OPEN_PLATFORM_SCOPES"
                :key="opt.value"
                :class="['op-scope-pick', { 'op-scope-pick--active': selectedScopes.includes(opt.value) }]"
                hover-class="op-btn--pressed"
                @tap="toggleScope(opt.value)"
              >
                {{ opt.label }}
              </button>
            </view>
          </view>

          <text v-if="createError" class="op-sheet__error">{{ createError }}</text>
        </view>

        <template #footer>
          <button
            class="op-sheet__submit"
            hover-class="op-btn--pressed"
            :disabled="isCreating"
            @tap="submitCreateKey"
          >
            {{ isCreating ? '生成中…' : '确认生成' }}
          </button>
        </template>
      </app-bottom-sheet>

      <!-- 新建成功结果弹窗 -->
      <app-bottom-sheet
        :open="Boolean(justCreatedKey)"
        title="密钥已生成"
        description="点下方按钮即可复制使用，请妥善保管不要泄露"
        icon="check-done"
        variant="center"
        @close="justCreatedKey = null"
      >
        <view v-if="justCreatedKey" class="op-sheet">
          <view class="op-sheet__box">
            <text class="op-sheet__label">{{ justCreatedKey.name }}</text>
            <view class="op-created-key-box">
              <text class="op-created-key-text" user-select="true">{{ justCreatedKey.openApiKey }}</text>
            </view>
          </view>
        </view>

        <template #footer>
          <view v-if="justCreatedKey" class="op-created-footer">
            <button
              class="op-sheet__submit op-sheet__submit--secondary"
              hover-class="op-btn--pressed"
              @tap="copyCreatedKey"
            >
              仅复制密钥
            </button>
            <button
              class="op-sheet__submit"
              hover-class="op-btn--pressed"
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
import { ref } from 'vue'
import AppBottomSheet from '../../components/app-bottom-sheet/index.vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { ADMIN_HUB_ROUTE } from '../../constants/navigation'
import {
  createOpenPlatformKey,
  deleteOpenPlatformKey,
  listOpenPlatformKeys
} from '../../services/admin'
import { useAuthStore } from '../../stores/auth'
import { useThemeStore } from '../../stores/theme'
import {
  OPEN_PLATFORM_ENDPOINTS,
  OPEN_PLATFORM_SCOPE_PRESETS,
  OPEN_PLATFORM_SCOPES,
  type OpenApiKeyCreated,
  type OpenApiKeyItem
} from '../../types/admin'
import { ensureMainPageAccess } from '../../utils/auth-routing'
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'

const OPEN_API_BASE_URL = (__API_BASE_URL__ || 'https://api.your-domain.example/api/v1').replace(/\/$/, '')
const OPEN_MCP_ENDPOINT_URL = `${OPEN_API_BASE_URL}/open/mcp`
const OPEN_API_AUTH_HEADER = 'Authorization: Bearer <openApiKey>'
const DEFAULT_KITCHEN_SCOPES = [...OPEN_PLATFORM_SCOPE_PRESETS[0].scopes]
const SCOPE_LABEL_MAP = new Map(OPEN_PLATFORM_SCOPES.map(item => [item.value, item.label]))

const authStore = useAuthStore()
const themeStore = useThemeStore()

const keys = ref<OpenApiKeyItem[]>([])
const isLoading = ref(false)
const loadError = ref('')
const deletingId = ref<string | null>(null)

const isCreateOpen = ref(false)
const createName = ref('')
const selectedScopes = ref<string[]>([...DEFAULT_KITCHEN_SCOPES])
const createError = ref('')
const isCreating = ref(false)
const justCreatedKey = ref<OpenApiKeyCreated | null>(null)
const isDocsExpanded = ref(true)

function buildEndpointFullUrl (path: string) {
  return `${OPEN_API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`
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

useDidShow(() => {
  void loadKeys()
})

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

function formatDateTime (iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getMonth() + 1}月${date.getDate()}日 ${pad(date.getHours())}:${pad(date.getMinutes())}`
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
  createName.value = ''
  selectedScopes.value = [...DEFAULT_KITCHEN_SCOPES]
  createError.value = ''
  isCreateOpen.value = true
}

function applyScopePreset (scopes: string[]) {
  triggerLightHaptic()
  selectedScopes.value = [...scopes]
  createError.value = ''
}

function closeCreateSheet () {
  if (isCreating.value) return
  isCreateOpen.value = false
}

function toggleScope (scope: string) {
  triggerLightHaptic()
  if (selectedScopes.value.includes(scope)) {
    selectedScopes.value = selectedScopes.value.filter(item => item !== scope)
  } else {
    selectedScopes.value = [...selectedScopes.value, scope]
  }
  createError.value = ''
}

async function submitCreateKey () {
  if (isCreating.value || !authStore.accessToken) return
  const name = createName.value.trim()
  if (!name) {
    createError.value = '请填写密钥备注名'
    return
  }
  if (selectedScopes.value.length === 0) {
    createError.value = '请至少勾选一项权限范围'
    return
  }

  isCreating.value = true
  createError.value = ''
  try {
    const created = await createOpenPlatformKey(authStore.accessToken, {
      name,
      scopes: [...selectedScopes.value]
    })
    triggerMediumHaptic()
    isCreateOpen.value = false
    justCreatedKey.value = created
    await loadKeys()
  } catch (error) {
    createError.value = error instanceof Error ? error.message : '生成密钥失败'
  } finally {
    isCreating.value = false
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
    content: `删除「${item.name}」后，使用该密钥的外部工具将立即失效且无法恢复。`,
    confirmText: '确认撤销',
    confirmColor: themeStore.chrome.danger
  })
  if (!confirm) return

  deletingId.value = item.id
  try {
    await deleteOpenPlatformKey(authStore.accessToken, item.id)
    triggerMediumHaptic()
    await loadKeys()
    Taro.showToast({ title: '已撤销该密钥', icon: 'none' })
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
.op-copy-pill::after,
.op-state__btn::after,
.op-act::after,
.op-foot__btn::after,
.op-scope-pick::after,
.op-sheet__submit::after {
  border: 0;
}

.op-btn--pressed {
  transform: scale(0.97);
  opacity: 0.9;
}

.op-page {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  padding: 12rpx 24rpx 0;
  box-sizing: border-box;
}

.op-scroll {
  flex: 1;
  min-height: 0;
}

.op-list {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.op-spacer {
  height: 20rpx;
}

.op-info {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  padding: 20rpx;
  border: 1rpx solid var(--border);
  background: linear-gradient(145deg, var(--primary-bg) 0%, var(--card) 60%, var(--paper-warm) 100%);
}

.op-info__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.op-info__title {
  color: var(--text);
  font-size: 25rpx;
  font-weight: 700;
}

.op-copy-pill {
  display: inline-flex;
  height: 46rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid var(--border-strong);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--primary-strong);
  font-size: 20rpx;
  font-weight: 700;
  line-height: 1;
}

.op-info__url {
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 22rpx;
  font-weight: 600;
  word-break: break-all;
}

.op-kv {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  padding: 12rpx 14rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 14rpx;
  background: var(--card);
}

.op-kv__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
}

.op-kv__label {
  color: var(--text-tertiary);
  font-size: 20rpx;
  font-weight: 600;
}

.op-docs {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  padding: 20rpx;
  border: 1rpx solid var(--border-soft);
  box-shadow: var(--card-shadow-sm);
}

.op-docs__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.op-docs__title-wrap {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.op-docs__title {
  color: var(--text);
  font-size: 26rpx;
  font-weight: 700;
}

.op-docs__sub {
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.op-docs__toggle {
  flex-shrink: 0;
  color: var(--primary-strong);
  font-size: 22rpx;
  font-weight: 700;
}

.op-docs__list {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.op-ep {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  padding: 16rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--paper-warm);
}

.op-ep__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8rpx;
}

.op-ep__method {
  padding: 3rpx 10rpx;
  border-radius: var(--radius-pill);
  font-family: var(--font-num);
  font-size: 18rpx;
  font-weight: 700;
}

.op-ep__method--get {
  background: var(--accent-bg);
  color: var(--accent-strong);
}

.op-ep__method--post {
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.op-ep__purpose {
  color: var(--text);
  font-size: 24rpx;
  font-weight: 700;
}

.op-ep__scope {
  padding: 2rpx 10rpx;
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 18rpx;
  font-weight: 600;
}

.op-ep__path {
  color: var(--text-secondary);
  font-family: var(--font-num);
  font-size: 20rpx;
  word-break: break-all;
}

.op-ep__note {
  color: var(--text-tertiary);
  font-size: 20rpx;
  line-height: 1.45;
}

.op-ep__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 4rpx;
}

.op-info__desc {
  color: var(--text-secondary);
  font-size: 20rpx;
  line-height: 1.5;
}

.op-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  padding: 52rpx 32rpx;
  text-align: center;
}

.op-state__title {
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
}

.op-state__desc {
  color: var(--text-secondary);
  font-size: 22rpx;
  line-height: 1.5;
}

.op-state__btn {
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

.op-card {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  padding: 20rpx;
  border: 1rpx solid var(--border-soft);
  box-shadow: var(--card-shadow-sm);
}

.op-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
}

.op-card__name {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  color: var(--text);
  font-size: 27rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.op-card__prefix {
  flex-shrink: 0;
  padding: 4rpx 12rpx;
  border-radius: var(--radius-pill);
  background: var(--paper-warm);
  color: var(--text-secondary);
  font-family: var(--font-num);
  font-size: 19rpx;
  font-weight: 600;
}

.op-card__scopes {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
}

.op-scope-tag {
  padding: 4rpx 12rpx;
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 19rpx;
  font-weight: 600;
}

.op-card__meta {
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.op-card__actions {
  display: flex;
  align-items: center;
  gap: 10rpx;
  padding-top: 12rpx;
  border-top: 1rpx dashed var(--border-soft);
}

.op-card__legacy {
  flex: 1;
  color: var(--text-tertiary);
  font-size: 20rpx;
}

.op-act {
  display: flex;
  flex: 1;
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

.op-act--primary {
  border-color: var(--border-strong);
  background: var(--primary-bg);
  color: var(--primary-strong);
}

.op-act--danger {
  border-color: transparent;
  background: var(--danger-bg);
  color: var(--danger);
}

.op-act--compact {
  flex: 0 0 auto;
  padding: 0 22rpx;
}

.op-preset-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.op-preset-btn {
  display: inline-flex;
  height: 52rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid var(--border-strong);
  border-radius: var(--radius-pill);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-size: 21rpx;
  font-weight: 700;
  line-height: 1;
}

.op-preset-btn::after {
  border: 0;
}

.op-created-footer {
  display: flex;
  width: 100%;
  gap: 12rpx;
}

.op-sheet__submit--secondary {
  border: 1rpx solid var(--border-strong);
  background: var(--card);
  color: var(--primary-strong);
  box-shadow: none;
}

.op-foot {
  flex-shrink: 0;
  padding: 12rpx 0 calc(20rpx + env(safe-area-inset-bottom));
}

.op-foot__btn {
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

/* 弹窗 */
.op-sheet {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.op-sheet__box {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  padding: 18rpx 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 20rpx;
  background: var(--paper);
}

.op-sheet__label {
  color: var(--text);
  font-size: 24rpx;
  font-weight: 700;
}

.op-sheet__input {
  width: 100%;
  height: 76rpx;
  padding: 0 20rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: 16rpx;
  background: var(--card);
  color: var(--text);
  font-size: 25rpx;
  box-sizing: border-box;
}

.op-scope-picks {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.op-scope-pick {
  display: inline-flex;
  height: 54rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 18rpx;
  border: 1rpx solid var(--border-soft);
  border-radius: var(--radius-pill);
  background: var(--card);
  color: var(--text-secondary);
  font-size: 21rpx;
  font-weight: 600;
  line-height: 1;
}

.op-scope-pick--active {
  border-color: var(--primary);
  background: var(--primary-bg);
  color: var(--primary-strong);
  font-weight: 700;
}

.op-sheet__error {
  color: var(--danger);
  font-size: 21rpx;
  font-weight: 700;
}

.op-sheet__submit {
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

.op-sheet__submit[disabled] {
  opacity: 0.5;
  box-shadow: none;
}

.op-created-key-box {
  padding: 16rpx 18rpx;
  border: 1rpx dashed var(--border-strong);
  border-radius: 14rpx;
  background: var(--card);
}

.op-created-key-text {
  color: var(--primary-strong);
  font-family: var(--font-num);
  font-size: 22rpx;
  font-weight: 700;
  word-break: break-all;
}
</style>
