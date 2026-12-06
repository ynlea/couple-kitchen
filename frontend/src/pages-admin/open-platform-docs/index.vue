<template>
  <page-shell show-back back-title="开放平台接入文档" :back-fallback-url="ADMIN_OPEN_PLATFORM_ROUTE" :scrollable="false">
    <view class="adm-fixed-page">
      <view class="adm-toolbar">
        <view class="adm-tabs">
          <button
            :class="['adm-tab', { 'adm-tab--active': activeTab === 'mcp' }]"
            hover-class="adm-btn--pressed"
            @tap="switchTab('mcp')"
          >
            MCP 接入（{{ MCP_TOOL_COUNT }} 工具）
          </button>
          <button
            :class="['adm-tab', { 'adm-tab--active': activeTab === 'rest' }]"
            hover-class="adm-btn--pressed"
            @tap="switchTab('rest')"
          >
            REST 接口
          </button>
        </view>
      </view>

      <scroll-view :scroll-y="true" class="adm-scroll">
        <view class="adm-stack">
          <!-- Tab 1: MCP 接入 -->
          <template v-if="activeTab === 'mcp'">
            <view class="adm-card journal-card">
              <view class="adm-card__head">
                <view class="adm-card__title-wrap">
                  <view class="adm-icon-tray adm-icon-tray--sm">
                    <line-icon name="toolbox" size="30rpx" />
                  </view>
                  <view>
                    <text class="adm-card__title">远程连接参数</text>
                    <text class="adm-card__sub">Streamable HTTP · 按密钥权限动态可见</text>
                  </view>
                </view>
                <button
                  class="adm-btn adm-btn--sm adm-btn--primary"
                  hover-class="adm-btn--pressed"
                  @tap="copyText(OPEN_MCP_ENDPOINT_URL, 'MCP 地址已复制')"
                >
                  复制地址
                </button>
              </view>

              <view class="adm-kv-list">
                <view class="adm-kv-row">
                  <text class="adm-kv-row__label">端点地址</text>
                  <text class="adm-kv-row__val" user-select="true">{{ OPEN_MCP_ENDPOINT_URL }}</text>
                </view>
                <view class="adm-kv-row">
                  <text class="adm-kv-row__label">鉴权请求头</text>
                  <text class="adm-kv-row__val" user-select="true">{{ OPEN_API_AUTH_HEADER }}</text>
                </view>
              </view>
            </view>

            <view class="adm-card journal-card">
              <view class="adm-card__head">
                <view>
                  <text class="adm-card__title">标准客户端配置</text>
                  <text class="adm-card__sub">适用于 Antigravity / Claude Code / Cursor / OpenClaw</text>
                </view>
                <button
                  class="adm-btn adm-btn--sm adm-btn--primary"
                  hover-class="adm-btn--pressed"
                  @tap="copyText(MCP_TEMPLATE_JSON, '配置模板已复制')"
                >
                  复制模板
                </button>
              </view>
              <view class="adm-code-box">
                <text class="adm-code-box__text" user-select="true">{{ MCP_TEMPLATE_JSON }}</text>
              </view>
            </view>

            <view v-for="group in OPEN_PLATFORM_MCP_TOOL_GROUPS" :key="group.key" class="adm-card journal-card">
              <view class="adm-card__head">
                <text class="adm-card__title">{{ group.title }}</text>
                <text class="adm-badge adm-badge--mono">{{ group.tools.length }} 项</text>
              </view>
              <view class="opd-tool-list">
                <view v-for="tool in group.tools" :key="tool.name" class="opd-tool">
                  <view class="opd-tool__main">
                    <text class="opd-tool__label">{{ tool.label }}</text>
                    <text class="opd-tool__name" user-select="true">{{ tool.name }}</text>
                  </view>
                  <text
                    :class="['adm-badge', tool.mode === 'write' ? 'adm-badge--primary' : 'adm-badge--accent']"
                  >
                    {{ tool.mode === 'write' ? '写入' : '只读' }}
                  </text>
                </view>
              </view>
            </view>
          </template>

          <!-- Tab 2: REST 接口 -->
          <template v-else>
            <view class="adm-card journal-card">
              <view class="adm-card__head">
                <view class="adm-card__title-wrap">
                  <view class="adm-icon-tray adm-icon-tray--sm adm-icon-tray--accent">
                    <line-icon name="compass" size="30rpx" />
                  </view>
                  <view>
                    <text class="adm-card__title">基础地址与鉴权</text>
                    <text class="adm-card__sub">统一使用 Bearer 密钥鉴权</text>
                  </view>
                </view>
                <button
                  class="adm-btn adm-btn--sm adm-btn--primary"
                  hover-class="adm-btn--pressed"
                  @tap="copyText(OPEN_API_BASE_URL, '接口基址已复制')"
                >
                  复制基址
                </button>
              </view>
              <view class="adm-kv-list">
                <view class="adm-kv-row">
                  <text class="adm-kv-row__label">REST 基址</text>
                  <text class="adm-kv-row__val" user-select="true">{{ OPEN_API_BASE_URL }}</text>
                </view>
                <view class="adm-kv-row">
                  <text class="adm-kv-row__label">Header</text>
                  <text class="adm-kv-row__val" user-select="true">{{ OPEN_API_AUTH_HEADER }}</text>
                </view>
              </view>
            </view>

            <view v-for="ep in OPEN_PLATFORM_ENDPOINTS" :key="ep.path" class="adm-card journal-card">
              <view class="adm-card__head">
                <view class="opd-ep__head">
                  <text :class="['adm-badge adm-badge--mono', ep.method === 'POST' ? 'adm-badge--primary' : 'adm-badge--accent']">
                    {{ ep.method }}
                  </text>
                  <text class="adm-card__title">{{ ep.purpose }}</text>
                </view>
                <text class="adm-badge">{{ scopeLabelOf(ep.scope) }}</text>
              </view>
              <view class="adm-code-box">
                <text class="adm-code-box__text" user-select="true">{{ ep.method }} /api/v1{{ ep.path }}</text>
              </view>
              <text class="adm-card__sub">{{ ep.note }}</text>
              <view class="adm-card__actions">
                <button
                  class="adm-btn adm-btn--primary"
                  hover-class="adm-btn--pressed"
                  @tap="copyText(buildEndpointFullUrl(ep.path), '完整地址已复制')"
                >
                  复制完整地址
                </button>
                <button
                  class="adm-btn"
                  hover-class="adm-btn--pressed"
                  @tap="copyText(`${ep.method} /api/v1${ep.path}`, '方法路径已复制')"
                >
                  复制路径
                </button>
              </view>
            </view>
          </template>

          <view class="adm-spacer" />
        </view>
      </scroll-view>
    </view>
  </page-shell>
</template>

<script setup lang="ts">
import Taro from '@tarojs/taro'
import { ref } from 'vue'
import LineIcon from '../../components/line-icon/index.vue'
import PageShell from '../../components/page-shell/index.vue'
import { ADMIN_OPEN_PLATFORM_ROUTE } from '../../constants/navigation'
import {
  OPEN_PLATFORM_ENDPOINTS,
  OPEN_PLATFORM_MCP_TOOL_GROUPS,
  OPEN_PLATFORM_SCOPES
} from '../../types/admin'
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics'

const OPEN_API_BASE_URL = (__API_BASE_URL__ || 'https://api.your-domain.example/api/v1').replace(/\/$/, '')
const OPEN_MCP_ENDPOINT_URL = `${OPEN_API_BASE_URL}/open/mcp`
const OPEN_API_AUTH_HEADER = 'Authorization: Bearer <openApiKey>'
const SCOPE_LABEL_MAP = new Map(OPEN_PLATFORM_SCOPES.map(item => [item.value, item.label]))
const MCP_TOOL_COUNT = OPEN_PLATFORM_MCP_TOOL_GROUPS.reduce((sum, group) => sum + group.tools.length, 0)

const MCP_TEMPLATE_JSON = JSON.stringify(
  {
    mcpServers: {
      'couple-kitchen': {
        type: 'http',
        url: OPEN_MCP_ENDPOINT_URL,
        headers: {
          Authorization: 'Bearer <你的开放平台密钥>'
        }
      }
    }
  },
  null,
  2
)

const activeTab = ref<'mcp' | 'rest'>('mcp')

function switchTab (next: 'mcp' | 'rest') {
  if (activeTab.value === next) return
  triggerLightHaptic()
  activeTab.value = next
}

function scopeLabelOf (scope: string) {
  return SCOPE_LABEL_MAP.get(scope) || scope
}

function buildEndpointFullUrl (path: string) {
  return `${OPEN_API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`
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
</script>

<style lang="scss">
.opd-tool-list {
  display: flex;
  flex-direction: column;
}

.opd-tool {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14rpx;
  padding: 14rpx 0;
  border-bottom: 1rpx dashed var(--border-soft);
}

.opd-tool:first-child {
  padding-top: 2rpx;
}

.opd-tool:last-child {
  padding-bottom: 2rpx;
  border-bottom: 0;
}

.opd-tool__main {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 4rpx;
}

.opd-tool__label {
  color: var(--text);
  font-size: 24rpx;
  font-weight: 700;
}

.opd-tool__name {
  color: var(--text-tertiary);
  font-family: var(--font-num);
  font-size: 20rpx;
  word-break: break-all;
}

.opd-ep__head {
  display: flex;
  min-width: 0;
  flex: 1;
  align-items: center;
  gap: 10rpx;
}
</style>
