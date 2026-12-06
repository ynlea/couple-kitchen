# 开放平台与远程 MCP 接口

> 小程序管理中心 API 密钥管理、开放 Agent 查询接口与无状态 `Streamable HTTP` 远程 `MCP` 端点说明。

## 接口清单

### API 密钥管理（小程序管理中心）

- `GET /api/v1/admin/open-platform/keys`：获取当前用户的 API 密钥列表
- `POST /api/v1/admin/open-platform/keys`：创建归属于当前用户的加密 API 密钥（可指定 `scopes`）
- `DELETE /api/v1/admin/open-platform/keys/:keyId`：删除自己创建的密钥（保留调用审计）

> 创建后的密钥由后端使用 `OPEN_API_KEY_ENCRYPTION_KEY` 加密保存，仅归属当前用户；用户离开家庭时密钥暂时失效，重新加入同一家庭后恢复。

### 开放 Agent 接口

鉴权头：`Authorization: Bearer <openApiKey>`

- `GET /api/v1/open/agent/health-cycle/daily-briefing`（需 `health-cycle:read`）：获取家庭健康周期每日简报，可选查询参数 `date`（ISO 日期，默认当天）
- `POST /api/v1/open/agent/work-task-completions`（需 `work-task:notify`）：向密钥绑定成员异步推送微信订阅完成通知
- `POST /api/v1/open/agent/uploads/image`（需 `menu:write` 或 `recipe:write`）：以 `multipart/form-data` 上传菜品图或菜谱步骤图，返回 `objectKey` 与访问地址

工作任务完成通知请求体示例：

```json
{
  "taskId": "agent-task-123",
  "taskName": "整理本周菜单",
  "startedAt": "2026-07-13T14:30:00+08:00",
  "finishedAt": "2026-07-13T14:32:00+08:00",
  "tip": "任务已完成"
}
```

## 远程 MCP（Streamable HTTP）接入

- **端点地址**：`https://<your-api-domain>/api/v1/open/mcp`
- **传输协议**：无状态 `Streamable HTTP`（`JSON-RPC 2.0`，支持 `MCP 2025-06-18` / `2025-03-26` / `2024-11-05`；`GET` 与 `DELETE` 返回 `405`）
- **鉴权方式**：请求头 `Authorization: Bearer <openApiKey>`
- **动态权限裁剪**：`tools/list` 仅返回当前密钥已勾选 `scopes` 允许的工具；`tools/call` 服务端二次校验并记录 `open_api_call_logs`（`method = 'MCP'`，`path = '/api/v1/open/mcp#<toolName>'`）

适用于 `Antigravity` / `Claude Code` / `Cursor` / `Cherry Studio` / `OpenClaw` 的通用配置示例（小程序「开放平台密钥」页支持一键复制）：

```json
{
  "mcpServers": {
    "couple-kitchen": {
      "type": "http",
      "url": "https://<your-api-domain>/api/v1/open/mcp",
      "headers": {
        "Authorization": "Bearer ck_live_xxxxxxxxxxxx_xxxxxxxx"
      }
    }
  }
}
```

### 可用权限范围与 MCP 工具

| 权限范围（`scope`） | 开放工具 |
| --- | --- |
| `menu:read` | `list_menu_categories`、`list_dishes` |
| `menu:write` | `create_menu_category`、`update_menu_category`、`delete_menu_category`、`create_dish`、`update_dish`、`delete_dish`、`upload_image`（`purpose=dish`；支持归档恢复与无历史引用物理删除） |
| `recipe:read` | `get_dish_recipe`、`get_order_cooking_pack`（需同时具备 `orders:read`） |
| `recipe:write` | `upsert_dish_recipe`（带 `expectedVersion` 乐观锁保护，支持步骤 `imageObjectKey`）、`delete_dish_recipe`、`upload_image`（`purpose=recipe_step`） |
| `shopping-list:read` | `get_shopping_list`、`preview_shopping_list_import` |
| `shopping-list:write` | `import_shopping_list_items`、`add_shopping_list_item`、`update_shopping_list_item`、`delete_shopping_list_item`、`clear_checked_shopping_list` |
| `household:summary:read` | `get_household_summary` |
| `orders:read` | `list_orders` |
| `reviews:read` | `get_dish_reviews` |
| `health-cycle:read` | `get_health_cycle_daily_briefing` |
| `medicines:read` | `get_medicines_status` |
| `work-task:notify` | `send_work_task_completion` |
