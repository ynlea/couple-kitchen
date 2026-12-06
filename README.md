<div align="center">

<a href="#gh-light-mode-only">
  <img src="docs/images/readme/wordmark-light.svg#gh-light-mode-only" alt="Couple Kitchen" width="340">
</a>
<a href="#gh-dark-mode-only">
  <img src="docs/images/readme/wordmark-dark.svg#gh-dark-mode-only" alt="Couple Kitchen" width="340">
</a>

### 属于两个人的自托管家庭厨房、生活手账与开放平台小程序

点餐 · 手账 · 健康周期 · 五套手绘主题 · 远程 MCP

<br />

[![Version](https://img.shields.io/github/v/tag/ynlea/couple-kitchen?label=version&sort=semver)](https://github.com/ynlea/couple-kitchen/tags)
[![Deploy](https://img.shields.io/github/actions/workflow/status/ynlea/couple-kitchen/deploy-yueya.yml?branch=main&label=deploy)](https://github.com/ynlea/couple-kitchen/actions/workflows/deploy-yueya.yml)
[![Stars](https://img.shields.io/github/stars/ynlea/couple-kitchen?style=flat&label=stars)](https://github.com/ynlea/couple-kitchen/stargazers)
[![Taro](https://img.shields.io/badge/Taro-4.2%20%2B%20Vue%203-3b82f6?style=flat)](https://taro.zone)
[![NestJS](https://img.shields.io/badge/NestJS-10%20%2B%20Prisma-e0234e?style=flat)](https://nestjs.com)
[![MCP](https://img.shields.io/badge/MCP-Streamable%20HTTP-7c3aed?style=flat)](wiki/pages/api-rest-open-platform.md)

<br />

**[界面一览](#界面一览)** ·
**[快速开始](#快速开始)** ·
**[核心特性](#核心特性)** ·
**[文档导航](#文档导航)** ·
[架构概览](#架构概览) ·
[English](README.en.md)

<br />

<a href="#界面一览">
  <img src="docs/images/readme/hero-split.webp" alt="Couple Kitchen 小程序主界面，中间为手绘樱花浅色主题与星月紫芋深色主题分屏，两侧为家庭菜单与健康周期" width="100%">
</a>

</div>

**Couple Kitchen（月牙小厨）** 是一套面向情侣与小家庭的自托管微信小程序与 `NestJS` 服务端应用，基于 `Taro 4 + Vue 3 + Prisma + PostgreSQL + Redis + MinIO` 构建。项目把日常点餐、菜谱步骤分享、买菜清单、伴侣时光线、纪念日、健康周期、家庭用药计算以及小程序内全量管理中心整合进同一空间，内置五套原创手绘主题与无状态 `Streamable HTTP` 远程 `MCP` 端点；所有家庭数据与图片都存放在自有服务器中，自带 200 MB 家庭图片空间管理与闲置图片自动回收。

> [!TIP]
> 浏览仓库内的 **[统一脚本指南](docs/unified-scripts-entry.md)**、**[REST 接口索引](wiki/pages/api-index.md)** 与 **[远程 MCP 开放平台文档](wiki/pages/api-rest-open-platform.md)**，快速上手本地开发与自托管部署。

## 界面一览

<table>
<tr>
<td width="50%" valign="top">
<picture>
  <source media="(max-width: 480px)" srcset="docs/images/readme/menu.narrow.webp">
  <img src="docs/images/readme/menu.webp" alt="家庭菜单与今天吃啥：按分类浏览图文菜品、搜索与随机推荐">
</picture>
<p align="center"><b>家庭菜单与今天吃啥</b><br />图文分类点餐、菜谱步骤图微信分享、烹饪模式与随机决策</p>
</td>
<td width="50%" valign="top">
<picture>
  <source media="(max-width: 480px)" srcset="docs/images/readme/orders.narrow.webp">
  <img src="docs/images/readme/orders.webp" alt="订单与买菜清单：按状态筛选家庭订单、再来一单、菜品评价与买菜入口">
</picture>
<p align="center"><b>点单进度与买菜清单</b><br />后厨接单状态流转、一键再来一单、晒图评价与按单汇总买菜</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<picture>
  <source media="(max-width: 480px)" srcset="docs/images/readme/toolbox.narrow.webp">
  <img src="docs/images/readme/toolbox.webp" alt="小家百宝箱：聚合时光线、纪念日、小事备忘录、健康周期、用药计算器与光遇光翼">
</picture>
<p align="center"><b>小家百宝箱</b><br />时光线、小事备忘录、家庭用药计算器与光遇光翼一站汇集</p>
</td>
<td width="50%" valign="top">
<picture>
  <source media="(max-width: 480px)" srcset="docs/images/readme/anniversaries.narrow.webp">
  <img src="docs/images/readme/anniversaries.webp" alt="纪念日与倒计时：收藏特别日子、周年累计与微信订阅提醒">
</picture>
<p align="center"><b>纪念日与倒计时</b><br />按期待顺序展示重要日子、周年统计与微信订阅消息自动提醒</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<picture>
  <source media="(max-width: 480px)" srcset="docs/images/readme/health-cycle.narrow.webp">
  <img src="docs/images/readme/health-cycle.webp" alt="健康周期守护：月历视图、经期与排卵预测、每日症状与状态记录">
</picture>
<p align="center"><b>健康周期守护</b><br />经期预测日历、黄体与排卵阶段标注、趋势分析及温柔提醒</p>
</td>
<td width="50%" valign="top">
<picture>
  <source media="(max-width: 480px)" srcset="docs/images/readme/profile-hub.narrow.webp">
  <img src="docs/images/readme/profile-hub.webp" alt="家庭空间与管理中心：双人资料统计、主题偏好、管理中心、后厨看板与更新公告">
</picture>
<p align="center"><b>家庭空间与管理中心</b><br />双人资料与家庭空间配额、菜品归档维护、后厨看板与开放平台密钥</p>
</td>
</tr>
</table>

<div align="center">
  <picture>
    <source media="(max-width: 480px)" srcset="docs/images/readme/themes-showcase.narrow.webp">
    <img src="docs/images/readme/themes-showcase.webp" alt="五套原创手绘主题：手绘樱花、云端糖霜、月光贝珠、星月紫芋与复古像素" width="88%">
  </picture>
  <p><b>五套原创手绘主题</b><br />手绘樱花 · 云端糖霜 · 月光贝珠 · 星月紫芋 · 复古像素，支持离线默认与版本化远程主题包缓存</p>
</div>

## 快速开始

### 启动本地后端开发环境

确保本机已安装 `Node.js 22+`、`pnpm 10+` 与 `Docker Desktop / Docker Engine`。项目通过根目录统一脚本 `scripts/ck.mjs` 启动基础设施与开发服务（本地默认使用 `3001` 端口，避免占用 `3000`）：

```bash
git clone https://github.com/ynlea/couple-kitchen.git
cd couple-kitchen
cp backend/.env.example backend/.env
pnpm --dir backend install
node scripts/ck.mjs backend dev -- --port 3001
```

该命令会自动拉起 `PostgreSQL`、`MinIO` 与 `Redis` 容器、执行 `Prisma` 数据库迁移并在后台启动 `NestJS` 服务：

- 健康检查：`http://127.0.0.1:3001/api/v1/health`
- Swagger 接口文档：`http://127.0.0.1:3001/api/docs`（仅非生产环境开放）

### 构建与调试微信小程序

安装前端依赖后，可通过同一入口生成本地局域网真机联调配置或执行完整检查构建：

```bash
pnpm --dir frontend install

# 写入本机局域网调试配置并构建小程序
node scripts/ck.mjs miniapp local --yes -- --build

# 执行类型检查、代码规范检查与生产构建
node scripts/ck.mjs miniapp build -- --type-check --lint
```

构建完成后，使用微信开发者工具打开 `frontend/` 目录即可预览或真机调试。如需通过 `Docker Compose` 整栈部署或使用 `GitHub Actions` 发布到生产主机，请参阅 **[生产部署清单](docs/production-deployment-checklist.md)** 与 **[CI 自动化部署指南](docs/yueya-ci-deploy.md)**。

### 接入外部 AI Agent（远程 MCP）

在小程序「我们 → 管理中心 → 开放平台」创建带细粒度 `scope` 权限的 API 密钥后，可将无状态 `Streamable HTTP` 端点接入 `Claude Code`、`Cursor`、`Antigravity` 或 `OpenClaw`：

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

> [!IMPORTANT]
> 请勿将 `backend/.env` 提交到代码仓库。生产环境必须替换默认的 `JWT_SECRET`、`OPEN_API_KEY_ENCRYPTION_KEY` 以及真实的微信小程序凭据，并将 `AUTH_MOCK_LOGIN_ENABLED` 设为 `false`。

## 核心特性

- **双人点餐与厨房协作**：覆盖家庭分类菜单、隐藏空分类、随机「今天吃啥」、购物车点单、后厨接单与出餐看板、图文菜品评价、带原比例步骤图与微信好友临时分享的菜谱页、沉浸式烹饪模式，以及按订单一键汇总的买菜清单。
- **手账回忆与健康日常**：自动汇总点餐/评价/纪念日的「我们的时光线」、小事备忘录、约会心愿清单、每周回顾周记与 `PDF` 回忆录导出；内置健康周期预测与趋势分析、家庭用药余量计算与补货提醒、光遇光翼记录，并由 `Redis + BullMQ` 驱动微信订阅消息异步提醒。
- **五套主题、一体化管理与开放生态**：内置「手绘樱花」默认主题与四套远程版本化主题包（`SHA-1` 完整性校验与本地持久化缓存）；小程序独立分包提供完整管理中心（菜品/分类/菜谱编辑、归档恢复、200 MB 家庭图片空间配额与 24 小时孤立图片回收、公告与审计），并开放带权限裁剪、静态加密密钥与分层限流的远程 `MCP` 服务。

## 架构概览

```text
微信小程序 (Taro 4 + Vue 3 · 8 个业务分包 · 远程主题包缓存)
外部 AI Agent / MCP 客户端 (Streamable HTTP · OpenApiKey 鉴权)
                          │
                          ▼
             HTTPS 反向代理 ──▶ NestJS API (:3000 / :3001, /api/v1)
                                  ├─ PostgreSQL 16 (Prisma ORM)
                                  ├─ Redis 7 (BullMQ 定时提醒与图片清理任务)
                                  └─ MinIO / S3 (菜品图 · 步骤图 · PDF 导出 · 主题包)
```

- **小程序全量内聚管理**：旧版独立 Web 管理后台已于 `v1.2.0` 归档至 `archive/admin-web/`，日常运营、菜单维护、开放平台密钥与平台审计全部收口到小程序 `pages-admin` 分包，运维只需维护一套服务端。
- **统一脚本与不可变主题包**：`scripts/ck.mjs` 集中封装本地开发、数据库备份迁移、小程序构建分析、主题绿幕制作与生产发布流程；扩展主题素材按版本号不可变发布至对象存储，兼顾主包体积控制与离线二次秒开。

## 文档导航

常用操作说明与接口契约均维护在仓库 `docs/` 与 `wiki/pages/` 目录中：

| 文档 | 内容 |
| --- | --- |
| [统一脚本入口](docs/unified-scripts-entry.md) | `scripts/ck.mjs` 全量命令、安全预演（`--dry-run`）与危险操作确认说明 |
| [本地真机联调](docs/local-miniapp-backend-debug.md) | 局域网联调配置、模拟登录、微信开发者工具设置与常见网络排障 |
| [后端服务说明](backend/README.md) | `NestJS` 服务启动、数据库迁移、测试校验与核心环境变量说明 |
| [生产部署清单](docs/production-deployment-checklist.md) | 自托管主机环境、数据库备份迁移、对象存储与微信域名配置检查表 |
| [CI 生产发布](docs/yueya-ci-deploy.md) | 基于 Git Tag、`GitHub Actions` 与容器镜像仓库的自动化发布流程 |
| [远程主题包交付](docs/miniapp-theme-pack-delivery.md) | 新主题契约、清单发布、`SHA-1` 校验、小程序主包体积控制与回滚方案 |
| [REST 接口索引](wiki/pages/api-index.md) | 20+ 业务模块的接口约定、认证方式与分模块接口文档导航 |
| [开放平台与 MCP](wiki/pages/api-rest-open-platform.md) | 加密 API 密钥管理、开放查询接口、`Streamable HTTP MCP` 工具清单与权限范围 |

## 参与贡献

本地开发需要 `Node.js 22+`、`pnpm 10+` 与 `Docker Compose`。提交代码前建议执行前后端质量检查：

```bash
# 后端代码规范、类型检查与单元测试
pnpm --dir backend lint && pnpm --dir backend typecheck && pnpm --dir backend test

# 小程序类型检查、代码规范检查与编译验证
node scripts/ck.mjs miniapp build -- --type-check --lint
```

仓库采用 Conventional Commits 约定提交信息（如 `feat:`、`fix:`、`docs:`、`chore:`），并通过 `Husky`、`commitlint` 与 `lint-staged` 做提交前校验。

## 致谢

Couple Kitchen 基于 [Taro](https://taro.zone)、[Vue 3](https://vuejs.org)、[NestJS](https://nestjs.com)、[Prisma](https://www.prisma.io) 与 [MinIO](https://min.io) 构建，感谢所有开源社区维护者。
