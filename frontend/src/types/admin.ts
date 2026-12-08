import type { HouseholdRole, PlatformRole } from './auth'
import type { HouseholdStorageSummary } from '../utils/storage-quota'

export interface AdminDishImage {
  id: string
  imageUrl: string
  imageObjectKey: string | null
  sortOrder: number
}

export interface AdminDishImageInput {
  imageUrl: string
  imageObjectKey?: string
}

export interface AdminDish {
  id: string
  categoryId: string
  name: string
  description: string
  imageUrl: string | null
  imageObjectKey: string | null
  images: AdminDishImage[]
  tags: string[]
  sortOrder: number
  isActive: boolean
  hasRecipe?: boolean
  archivedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface AdminCategory {
  id: string
  name: string
  sortOrder: number
  archivedAt: string | null
  dishes: AdminDish[]
  createdAt: string
  updatedAt: string
}

export interface CreateAdminCategoryPayload {
  name: string
  sortOrder?: number
}

export interface UpdateAdminCategoryPayload {
  name?: string
  sortOrder?: number
  archived?: boolean
}

export interface CreateAdminDishPayload {
  categoryId: string
  name: string
  description?: string
  tags?: string[]
  imageUrl?: string
  imageObjectKey?: string
  images?: AdminDishImageInput[]
  sortOrder?: number
  isActive?: boolean
}

export interface UpdateAdminDishPayload extends Partial<CreateAdminDishPayload> {
  archived?: boolean
}

export type HouseholdOverviewWindowDays = 7 | 30

export interface HouseholdOverviewAttentionItem {
  id: string
  domain: 'menu' | 'order' | 'note' | 'medicine'
  title: string
  detail: string
  href?: string | null
  severity?: 'info' | 'warn'
}

export interface HouseholdOverviewActivityItem {
  id: string
  domain: 'order' | 'journal' | 'note' | 'review'
  title: string
  detail?: string | null
  occurredAt: string
  href?: string | null
}

export interface HouseholdOverview {
  household: {
    id: string
    name: string | null
  }
  windowDays: number
  generatedAt: string
  menu: {
    activeDishCount: number
    visibleDishCount: number
    missingImageCount: number
    activeCategoryCount: number
  }
  orders: {
    openCount: number
    completedInWindow: number
  }
  life: {
    journalEventCountInWindow: number
    weeklyJournal: {
      status: 'current' | 'frozen' | 'none'
      weekStart: string | null
      titleHint: string | null
    }
  }
  todos: {
    activeNoteCount: number
    reminderDueCount: number
  }
  health: {
    medicines: {
      lowStockCount: number
      purchaseNeededCount: number
    }
    cycle: {
      summary: string | null
      primaryReminder: string | null
    }
  }
  attention: HouseholdOverviewAttentionItem[]
  recentActivity: HouseholdOverviewActivityItem[]
}

export interface BackendHealthStatus {
  status: string
  service?: string
  version?: string
  gitSha?: string
  builtAt?: string
}

export interface OpenPlatformEndpointDoc {
  purpose: string
  method: 'GET' | 'POST'
  path: string
  scope: string
  note: string
}

export const OPEN_PLATFORM_ENDPOINTS: OpenPlatformEndpointDoc[] = [
  {
    purpose: 'MCP 远程端点',
    method: 'POST',
    path: '/open/mcp',
    scope: '按密钥权限',
    note: '无状态 Streamable HTTP MCP 入口，按密钥勾选的权限动态开放菜品、菜谱、买菜清单与家庭查询工具'
  },
  {
    purpose: '健康周期日报',
    method: 'GET',
    path: '/open/agent/health-cycle/daily-briefing',
    scope: 'health-cycle:read',
    note: '返回绑定成员视角的今日健康周期简报'
  },
  {
    purpose: '工作任务完成',
    method: 'POST',
    path: '/open/agent/work-task-completions',
    scope: 'work-task:notify',
    note: '触发绑定成员的工作任务完成通知（异步投递微信订阅消息）'
  },
  {
    purpose: '上传家庭图片',
    method: 'POST',
    path: '/open/agent/uploads/image',
    scope: 'menu:write / recipe:write',
    note: 'multipart/form-data 直传菜品图（purpose=dish）或菜谱步骤图（purpose=recipe_step），返回可用于 MCP 绑定的 objectKey'
  }
]

export interface OpenApiKeyItem {
  id: string
  name: string
  ownerUserId: string
  ownerNickname: string | null
  keyPrefix: string
  openApiKey: string | null
  scopes: string[]
  lastUsedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface OpenApiKeyCreated extends OpenApiKeyItem {
  openApiKey: string
}

export interface OpenPlatformScopeOption {
  value: string
  label: string
}

export interface OpenPlatformScopePreset {
  key: string
  label: string
  scopes: string[]
}

export const OPEN_PLATFORM_SCOPES: OpenPlatformScopeOption[] = [
  { value: 'menu:read', label: '菜单只读' },
  { value: 'menu:write', label: '菜单写入' },
  { value: 'recipe:read', label: '菜谱只读' },
  { value: 'recipe:write', label: '菜谱写入' },
  { value: 'shopping-list:read', label: '买菜清单只读' },
  { value: 'shopping-list:write', label: '买菜清单写入' },
  { value: 'orders:read', label: '订单只读' },
  { value: 'reviews:read', label: '评价只读' },
  { value: 'household:summary:read', label: '家庭概览只读' },
  { value: 'health-cycle:read', label: '健康周期只读' },
  { value: 'medicines:read', label: '小药箱只读' },
  { value: 'work-task:notify', label: '任务完成通知' }
]

export const OPEN_PLATFORM_SCOPE_PRESETS: OpenPlatformScopePreset[] = [
  {
    key: 'all',
    label: '全部权限',
    scopes: OPEN_PLATFORM_SCOPES.map(item => item.value)
  },
  {
    key: 'kitchen_full',
    label: '厨房全能',
    scopes: [
      'menu:read',
      'menu:write',
      'recipe:read',
      'recipe:write',
      'shopping-list:read',
      'shopping-list:write',
      'orders:read',
      'reviews:read'
    ]
  },
  {
    key: 'recipe_shopping',
    label: '菜谱清单',
    scopes: [
      'menu:read',
      'recipe:read',
      'recipe:write',
      'shopping-list:read',
      'shopping-list:write'
    ]
  },
  {
    key: 'read_only',
    label: '全量只读',
    scopes: [
      'menu:read',
      'recipe:read',
      'shopping-list:read',
      'orders:read',
      'reviews:read',
      'household:summary:read',
      'health-cycle:read',
      'medicines:read'
    ]
  }
]

export interface OpenPlatformMcpToolItem {
  name: string
  label: string
  scope: string
  mode: 'read' | 'write'
}

export interface OpenPlatformMcpToolGroup {
  key: string
  title: string
  tools: OpenPlatformMcpToolItem[]
}

export const OPEN_PLATFORM_MCP_TOOL_GROUPS: OpenPlatformMcpToolGroup[] = [
  {
    key: 'menu',
    title: '菜单与菜品',
    tools: [
      { name: 'list_menu_categories', label: '查询分类列表', scope: 'menu:read', mode: 'read' },
      { name: 'list_dishes', label: '检索家庭菜品', scope: 'menu:read', mode: 'read' },
      { name: 'create_menu_category', label: '新建菜单分类', scope: 'menu:write', mode: 'write' },
      { name: 'update_menu_category', label: '更新/归档分类', scope: 'menu:write', mode: 'write' },
      { name: 'delete_menu_category', label: '删除菜单分类', scope: 'menu:write', mode: 'write' },
      { name: 'create_dish', label: '新增菜品', scope: 'menu:write', mode: 'write' },
      { name: 'update_dish', label: '编辑/归档菜品', scope: 'menu:write', mode: 'write' },
      { name: 'delete_dish', label: '删除菜品', scope: 'menu:write', mode: 'write' },
      { name: 'upload_image', label: '上传菜品/步骤图', scope: 'menu:write', mode: 'write' }
    ]
  },
  {
    key: 'recipe',
    title: '菜谱与备菜包',
    tools: [
      { name: 'get_dish_recipe', label: '查看菜品菜谱', scope: 'recipe:read', mode: 'read' },
      { name: 'upsert_dish_recipe', label: '创建或更新菜谱', scope: 'recipe:write', mode: 'write' },
      { name: 'delete_dish_recipe', label: '删除菜品菜谱', scope: 'recipe:write', mode: 'write' },
      { name: 'get_order_cooking_pack', label: '生成订单备菜包', scope: 'orders:read', mode: 'read' }
    ]
  },
  {
    key: 'shopping',
    title: '买菜清单',
    tools: [
      { name: 'get_shopping_list', label: '查看买菜清单', scope: 'shopping-list:read', mode: 'read' },
      { name: 'preview_shopping_list_import', label: '预览菜谱导入', scope: 'shopping-list:read', mode: 'read' },
      { name: 'import_shopping_list_items', label: '批量导入清单', scope: 'shopping-list:write', mode: 'write' },
      { name: 'add_shopping_list_item', label: '添加采购项', scope: 'shopping-list:write', mode: 'write' },
      { name: 'update_shopping_list_item', label: '勾选或修改条目', scope: 'shopping-list:write', mode: 'write' },
      { name: 'delete_shopping_list_item', label: '删除采购项', scope: 'shopping-list:write', mode: 'write' },
      { name: 'clear_checked_shopping_list', label: '清空已购条目', scope: 'shopping-list:write', mode: 'write' }
    ]
  },
  {
    key: 'household',
    title: '家庭查询与通知',
    tools: [
      { name: 'get_household_summary', label: '读取家庭总览', scope: 'household:summary:read', mode: 'read' },
      { name: 'list_orders', label: '查询近期订单', scope: 'orders:read', mode: 'read' },
      { name: 'get_dish_reviews', label: '查询菜品评价', scope: 'reviews:read', mode: 'read' },
      { name: 'get_health_cycle_daily_briefing', label: '健康周期简报', scope: 'health-cycle:read', mode: 'read' },
      { name: 'get_medicines_status', label: '小药箱库存状态', scope: 'medicines:read', mode: 'read' },
      { name: 'send_work_task_completion', label: '发送任务完成通知', scope: 'work-task:notify', mode: 'write' }
    ]
  }
]

export interface PlatformOverview {
  userCount: number
  householdCount: number
  membershipCount: number
  recentUsers: number
  recentHouseholds: number
  boundEmailUserCount: number
  dbAdminCount: number
  recentOrderCount: number
  recentActiveHouseholdCount: number
  windowDays: number
}

export interface PlatformUserHousehold {
  id: string
  name: string | null
}

export interface PlatformUserItem {
  id: string
  nickname: string | null
  email: string | null
  platformRole: PlatformRole
  effectivePlatformRole: PlatformRole
  revocable: boolean
  household: PlatformUserHousehold | null
  webLoginDisabledAt: string | null
  createdAt: string
}

export interface PlatformUsersListResponse {
  items: PlatformUserItem[]
  total: number
  page: number
  pageSize: number
}

export interface PlatformHouseholdItem {
  id: string
  name: string | null
  inviteCode: string
  timezone: string
  memberCount: number
  storage?: HouseholdStorageSummary
  createdAt: string
  updatedAt: string
}

export interface PlatformHouseholdsListResponse {
  items: PlatformHouseholdItem[]
  total: number
  page: number
  pageSize: number
}

export interface PlatformHouseholdMember {
  userId: string
  nickname: string | null
  email: string | null
  role: HouseholdRole
  joinedAt: string
}

export interface PlatformHouseholdDetail extends PlatformHouseholdItem {
  members: PlatformHouseholdMember[]
  orderCount: number
}

export interface UpdatePlatformHouseholdStorageQuotaPayload {
  quotaMb: number | null
  note?: string
}

export interface UpdatePlatformHouseholdStorageQuotaResponse {
  householdId: string
  storage: HouseholdStorageSummary
}

export type ReleaseAnnouncementStatus = 'draft' | 'published' | 'withdrawn'

export interface PlatformAnnouncement {
  id: string
  version: string
  title: string
  content: string
  status: ReleaseAnnouncementStatus
  publishedAt: string | null
  readAt: string | null
  createdAt: string
  updatedAt: string
  createdByUserId: string
  updatedByUserId: string
  publishedByUserId: string | null
}

export interface PlatformAnnouncementsListResponse {
  items: PlatformAnnouncement[]
}

export interface PlatformAuditParty {
  id: string
  nickname: string | null
  email: string | null
}

export interface PlatformAuditLog {
  id: string
  createdAt: string
  action: string
  fromValue: string | null
  toValue: string | null
  ip: string | null
  userAgent: string | null
  actor: PlatformAuditParty
  target: PlatformAuditParty | null
}

export interface PlatformFeatureFlags {
  sharingEnabled: boolean
  updatedAt: string | null
}

export interface PlatformAuditListResponse {
  items: PlatformAuditLog[]
  total: number
  page: number
  pageSize: number
}

export const PLATFORM_AUDIT_ACTION_OPTIONS = [
  { value: '', label: '全部操作' },
  { value: 'enable_sharing_features', label: '开启共享与分享' },
  { value: 'disable_sharing_features', label: '关闭共享与分享' },
  { value: 'grant_platform_admin', label: '授予管理员' },
  { value: 'revoke_platform_admin', label: '撤销管理员' },
  { value: 'disable_web_login', label: '禁用网页登录' },
  { value: 'enable_web_login', label: '恢复网页登录' },
  { value: 'trigger_password_reset', label: '发送重置密码' },
  { value: 'force_unbind_email', label: '强制解绑邮箱' },
  { value: 'create_release_announcement', label: '新建公告' },
  { value: 'update_release_announcement', label: '编辑公告' },
  { value: 'publish_release_announcement', label: '发布公告' },
  { value: 'withdraw_release_announcement', label: '撤回公告' },
  { value: 'update_household_storage_quota', label: '调整家庭存储空间' }
] as const
