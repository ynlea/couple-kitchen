<div align="center">

<a href="#gh-light-mode-only">
  <img src="docs/images/readme/wordmark-light.svg#gh-light-mode-only" alt="Couple Kitchen" width="340">
</a>
<a href="#gh-dark-mode-only">
  <img src="docs/images/readme/wordmark-dark.svg#gh-dark-mode-only" alt="Couple Kitchen" width="340">
</a>

### Self-hosted couple kitchen, shared life journal, and open MCP mini-program

Ordering · Journal · Health Cycle · 5 Hand-Drawn Themes · Remote MCP

<br />

[![Version](https://img.shields.io/github/v/tag/ynlea/couple-kitchen?label=version&sort=semver)](https://github.com/ynlea/couple-kitchen/tags)
[![Deploy](https://img.shields.io/github/actions/workflow/status/ynlea/couple-kitchen/deploy-yueya.yml?branch=main&label=deploy)](https://github.com/ynlea/couple-kitchen/actions/workflows/deploy-yueya.yml)
[![Stars](https://img.shields.io/github/stars/ynlea/couple-kitchen?style=flat&label=stars)](https://github.com/ynlea/couple-kitchen/stargazers)
[![Taro](https://img.shields.io/badge/Taro-4.2%20%2B%20Vue%203-3b82f6?style=flat)](https://taro.zone)
[![NestJS](https://img.shields.io/badge/NestJS-10%20%2B%20Prisma-e0234e?style=flat)](https://nestjs.com)
[![MCP](https://img.shields.io/badge/MCP-Streamable%20HTTP-7c3aed?style=flat)](wiki/pages/api-rest-open-platform.md)

<br />

**[Highlights](#highlights)** ·
**[Quick Start](#quick-start)** ·
**[Features](#features)** ·
**[Documentation](#documentation)** ·
[Architecture](#architecture) ·
[简体中文](README.md)

<br />

<a href="#highlights">
  <img src="docs/images/readme/hero-split.webp" alt="Couple Kitchen mini-program overview with Sakura light and Starry Taro dark split screen, flanked by the household menu and health cycle screens" width="100%">
</a>

</div>

**Couple Kitchen** is a self-hosted WeChat Mini-Program and `NestJS` backend crafted for couples' everyday meals and shared life, built with `Taro 4`, `Vue 3`, `Prisma`, `PostgreSQL`, `Redis`, and `MinIO`. It unifies household ordering, step-by-step recipe sharing, grocery lists, couple timelines, anniversaries, health cycle tracking, medicine calculators, and a complete in-app admin hub alongside five hand-drawn themes and a stateless `Streamable HTTP` remote `MCP` endpoint—keeping every photo and record on your own server with a 200 MB household storage quota and automatic orphan-image cleanup.

> [!TIP]
> Browse the **[Unified Scripts Guide](docs/unified-scripts-entry.md)**, **[REST API Index](wiki/pages/api-index.md)**, and **[Open Platform & MCP Guide](wiki/pages/api-rest-open-platform.md)** directly in this repository.

## Highlights

<table>
<tr>
<td width="50%" valign="top">
<picture>
  <source media="(max-width: 480px)" srcset="docs/images/readme/menu.narrow.webp">
  <img src="docs/images/readme/menu.webp" alt="Household menu with dish categories, search, and random meal picker">
</picture>
<p align="center"><b>Household Menu &amp; Dish Oracle</b><br />Categorized dishes, recipe step sharing, cooking mode, and random picks</p>
</td>
<td width="50%" valign="top">
<picture>
  <source media="(max-width: 480px)" srcset="docs/images/readme/orders.narrow.webp">
  <img src="docs/images/readme/orders.webp" alt="Orders list with status tabs, quick reorder, dish reviews, and shopping list shortcut">
</picture>
<p align="center"><b>Orders &amp; Shopping List</b><br />Kitchen status tracking, one-tap reorder, dish reviews, and order-to-grocery sync</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<picture>
  <source media="(max-width: 480px)" srcset="docs/images/readme/toolbox.narrow.webp">
  <img src="docs/images/readme/toolbox.webp" alt="Couple toolbox gathering timeline, anniversaries, notes, health cycle, medicine calculator, and Sky wings tracker">
</picture>
<p align="center"><b>Couple Toolbox</b><br />Timeline journal, couple notes, medicine calculator, and Sky wings in one place</p>
</td>
<td width="50%" valign="top">
<picture>
  <source media="(max-width: 480px)" srcset="docs/images/readme/anniversaries.narrow.webp">
  <img src="docs/images/readme/anniversaries.webp" alt="Anniversaries and countdown cards with yearly milestones and reminders">
</picture>
<p align="center"><b>Anniversaries &amp; Countdowns</b><br />Sorted milestone cards, days-together counters, and WeChat subscription reminders</p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<picture>
  <source media="(max-width: 480px)" srcset="docs/images/readme/health-cycle.narrow.webp">
  <img src="docs/images/readme/health-cycle.webp" alt="Health cycle calendar with period predictions, ovulation window, and daily symptom logging">
</picture>
<p align="center"><b>Health Cycle Tracker</b><br />Cycle calendar, smart period and ovulation predictions, trends, and daily logs</p>
</td>
<td width="50%" valign="top">
<picture>
  <source media="(max-width: 480px)" srcset="docs/images/readme/profile-hub.narrow.webp">
  <img src="docs/images/readme/profile-hub.webp" alt="Couple profile and management hub with household members, theme preferences, admin center, and kitchen board">
</picture>
<p align="center"><b>Household &amp; Admin Hub</b><br />Member profiles, 200 MB image quota, dish archives, kitchen board, and API keys</p>
</td>
</tr>
</table>

<div align="center">
  <picture>
    <source media="(max-width: 480px)" srcset="docs/images/readme/themes-showcase.narrow.webp">
    <img src="docs/images/readme/themes-showcase.webp" alt="Five original hand-drawn themes: Sakura, Cloud Frosting, Moonlit Pearl, Starry Taro, and Retro Pixel" width="88%">
  </picture>
  <p><b>Five Original Hand-Drawn Themes</b><br />Sakura · Cloud Frosting · Moonlit Pearl · Starry Taro · Retro Pixel with versioned remote theme-pack caching</p>
</div>

## Quick Start

### Start the local backend

Requires `Node.js 22+`, `pnpm 10+`, and `Docker`. Use the unified script entry `scripts/ck.mjs` from the repository root (local development uses port `3001` so port `3000` stays free):

```bash
git clone https://github.com/ynlea/couple-kitchen.git
cd couple-kitchen
cp backend/.env.example backend/.env
pnpm --dir backend install
node scripts/ck.mjs backend dev -- --port 3001
```

This starts `PostgreSQL`, `MinIO`, and `Redis` via Docker Compose, applies `Prisma` migrations, and boots the `NestJS` backend in the background:

- Health check: `http://127.0.0.1:3001/api/v1/health`
- Swagger API docs: `http://127.0.0.1:3001/api/docs` (non-production only)

### Build the WeChat Mini-Program

```bash
pnpm --dir frontend install

# Configure LAN real-device debugging and build
node scripts/ck.mjs miniapp local --yes -- --build

# Run typecheck, lint, and production mini-program build
node scripts/ck.mjs miniapp build -- --type-check --lint
```

Open `frontend/` in WeChat Developer Tools to preview or debug on a phone. For Docker Compose production hosting or GitHub Actions CI deployment, see the **[Production Deployment Checklist](docs/production-deployment-checklist.md)** and **[CI Deployment Guide](docs/yueya-ci-deploy.md)**.

### Connect an AI agent via remote MCP

Generate a scoped API key inside the mini-program (`Profile → Admin Hub → Open Platform`), then connect `Claude Code`, `Cursor`, `Antigravity`, or `OpenClaw` to the stateless `Streamable HTTP` endpoint:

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
> Never commit `backend/.env`. In production, always configure strong unique secrets for `JWT_SECRET` and `OPEN_API_KEY_ENCRYPTION_KEY`, provide real WeChat Mini-Program credentials, and set `AUTH_MOCK_LOGIN_ENABLED=false`.

## Features

- **Dining & Kitchen Workflow**: Household dish menus (with automatic empty-category hiding), random meal oracle, cart ordering, kitchen preparation board, photo dish reviews, full-aspect recipe step guides with guest-friendly WeChat card sharing, cooking mode, and order-linked grocery lists.
- **Couple Journal, Health Cycle & Daily Tools**: Unified timeline aggregating meals, reviews, and milestones; couple notes, date wishlists, weekly journals, and `PDF` memory book exports; menstrual cycle forecasting & trend charts, medicine restock calculator, Sky wings tracker, and `Redis + BullMQ`-backed WeChat subscription reminders.
- **Five Theme Packs, In-App Admin Hub & Open MCP**: Offline-bundled `Sakura` default theme plus four versioned remote themes with `SHA-1` digest verification and local persistence; full in-app admin subpackage (menu/category/recipe editors, archive restore, 200 MB household image quota with 24h orphan reclamation, announcements, and audit logs); encrypted scoped API keys, layered rate limiting, and dynamic-scope `MCP` tools.

## Architecture

```text
WeChat Mini-Program (Taro 4 + Vue 3 · 8 Subpackages · Remote Theme Cache)
External AI Agents / MCP Clients (Streamable HTTP · Scoped OpenApiKey)
                          │
                          ▼
            HTTPS Ingress ──▶ NestJS API (:3000 / :3001, /api/v1)
                                ├─ PostgreSQL 16 (Prisma ORM)
                                ├─ Redis 7 (BullMQ reminders & image GC)
                                └─ MinIO / S3 (Photos · Recipes · PDFs · Theme Packs)
```

- **Consolidated in-app admin**: The legacy web admin was archived to `archive/admin-web/` in `v1.2.0`; menu editing, storage management, API keys, and platform operations now run natively inside the mini-program's `pages-admin` subpackage.
- **Unified ops & immutable theme delivery**: `scripts/ck.mjs` centralizes local dev, DB backup/migrate deploys, package size audits, chroma-key theme builds, and CI releases, while non-default themes ship as immutable object-store packs to keep the mini-program main package lean.

## Documentation

Guides and API contracts are maintained directly in `docs/` and `wiki/pages/`:

| Guide | Topics |
| --- | --- |
| [Unified Scripts Entry](docs/unified-scripts-entry.md) | `scripts/ck.mjs` command catalog, `--dry-run` inspection, and confirmation gates |
| [Local Mini-Program Debug](docs/local-miniapp-backend-debug.md) | LAN real-device setup, mock login, WeChat Developer Tools, and firewall notes |
| [Backend Guide](backend/README.md) | `NestJS` local startup, Prisma migrations, validation commands, and environment setup |
| [Production Checklist](docs/production-deployment-checklist.md) | Server setup, PostgreSQL backup/migration, S3 buckets, and WeChat domain rules |
| [CI Release Flow](docs/yueya-ci-deploy.md) | Tag-driven GitHub Actions builds, container registry push, and SSH deployment |
| [Remote Theme Delivery](docs/miniapp-theme-pack-delivery.md) | Theme-pack contract, manifest publishing, `SHA-1` verification, and rollback |
| [REST API Index](wiki/pages/api-index.md) | Conventions, JWT auth, and module-by-module REST endpoint documentation |
| [Open Platform & MCP](wiki/pages/api-rest-open-platform.md) | Encrypted API keys, agent endpoints, `Streamable HTTP MCP` tools, and scopes |

## Contributing

Local development requires `Node.js 22+`, `pnpm 10+`, and `Docker Compose`. Run quality checks before opening a PR:

```bash
# Backend lint, typecheck, and unit tests
pnpm --dir backend lint && pnpm --dir backend typecheck && pnpm --dir backend test

# Mini-program typecheck, lint, and build verification
node scripts/ck.mjs miniapp build -- --type-check --lint
```

Commits follow Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`) enforced with `Husky`, `commitlint`, and `lint-staged`.

## Acknowledgements

Built with [Taro](https://taro.zone), [Vue 3](https://vuejs.org), [NestJS](https://nestjs.com), [Prisma](https://www.prisma.io), and [MinIO](https://min.io).
