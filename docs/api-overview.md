# REST 接口概览

> Couple Kitchen 后端 REST 接口通用约定与模块导航。

## 基础约定

- **接口前缀**：`/api/v1`（本地开发默认 `http://127.0.0.1:3001/api/v1`）
- **交互文档**：非生产环境提供 Swagger UI：`http://127.0.0.1:3001/api/docs`
- **数据格式**：`Content-Type: application/json`，时间字段统一使用 ISO 8601
- **鉴权方式**：
  - 小程序与家庭管理接口：`Authorization: Bearer <accessToken>`（JWT）
  - 外部开放平台与远程 MCP 接口：`Authorization: Bearer <openApiKey>`（细粒度 `scope` 校验）
- **分层限流**：全局接口、认证登录与 OpenAPI 独立限流桶，支持可信反代 `X-Forwarded-For` 配置

## 核心业务模块

| 模块 | 路径前缀 | 说明 |
| --- | --- | --- |
| 健康检查 | `/api/v1/health` | 服务健康状态与构建版本元数据 |
| 认证与账号 | `/api/v1/auth` | 微信登录、邮箱绑定/密码登录、个人资料更新 |
| 家庭空间 | `/api/v1/households` | 家庭创建、邀请码加入、成员管理与 200 MB 图片空间配额 |
| 家庭菜单与菜谱 | `/api/v1/menu`、`/api/v1/recipes` | 分类菜单（隐藏空分类）、菜品详情、菜谱步骤图与微信临时分享预览 |
| 订单与买菜 | `/api/v1/orders`、`/api/v1/shopping-list` | 点单、后厨接单与状态推进、按订单汇总导入买菜清单 |
| 菜品评价 | `/api/v1/dish-reviews` | 评价打分、晒图与历史回顾 |
| 伴侣手账与回忆 | `/api/v1/journal-events`、`/api/v1/anniversaries`、`/api/v1/couple-notes`、`/api/v1/date-wishes`、`/api/v1/weekly-journals`、`/api/v1/memory-exports` | 统一时光线、纪念日、小事备忘录、约会心愿、周记与 PDF 回忆录导出 |
| 健康周期与工具箱 | `/api/v1/health-cycle`、`/api/v1/toolbox` | 经期追踪与趋势分析、家庭用药余量计算与采购清单、光遇光翼记录 |
| 文件上传与媒体 | `/api/v1/uploads` | 菜品图、步骤图、头像与评价图上传、缩略图变体与闲置图片 24 小时自动回收 |
| 提醒与更新公告 | `/api/v1/notifications`、`/api/v1/reminders`、`/api/v1/announcements` | 微信订阅消息偏好、BullMQ 定时提醒、小程序版本公告读取 |
| 小程序管理中心 | `/api/v1/admin` | 菜品/分类/菜谱维护、归档恢复、平台公告与审计日志 |
| 开放平台与 MCP | `/api/v1/open` | 加密 API 密钥、开放查询接口与无状态 Streamable HTTP MCP 服务 |

详细字段定义与在线调试可直接启动本地后端并打开 `http://127.0.0.1:3001/api/docs`；远程 MCP 与开放平台协议请见 [开放平台与 MCP 文档](open-platform-mcp.md)。
