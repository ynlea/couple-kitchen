# Couple Kitchen Backend

Self-hosted `NestJS` backend for the Couple Kitchen WeChat mini-program and remote `MCP` open platform.

> Looking for the full project overview, screenshots, and deployment architecture? See the root [README.md](../README.md) ([English](../README.en.md)).

## Stack

- Node.js 22+ + TypeScript
- NestJS 10 REST API (`/api/v1`) + Swagger/OpenAPI (`/api/docs`)
- Prisma 6 + PostgreSQL 16
- Redis 7 + BullMQ (scheduled reminders & orphan image cleanup)
- MinIO / S3-compatible object storage + `sharp` image variants + `pdfkit` memory exports
- Stateless `Streamable HTTP` MCP endpoint (`/api/v1/open/mcp`)

## Local Setup

Recommended unified entry from the repository root (starts Docker services, applies Prisma migrations, and runs the backend on port `3001`):

```bash
cp backend/.env.example backend/.env
pnpm --dir backend install
node scripts/ck.mjs backend dev -- --port 3001
```

Manual host startup from `backend/`:

```bash
docker compose up -d postgres minio redis
cd backend
pnpm install
cp .env.example .env
pnpm prisma:generate
pnpm prisma:migrate:deploy
pnpm start:dev
```

- Health check: `GET http://127.0.0.1:3001/api/v1/health` (or `:3000` when running `pnpm start:dev` manually)
- Swagger docs (non-production only): `http://127.0.0.1:3001/api/docs`

## Authentication

The backend issues JWT bearer tokens after WeChat mini-program login or email/password authentication.

Local development can enable mock login without real WeChat credentials by setting `AUTH_MOCK_LOGIN_ENABLED=true`:

```bash
curl -X POST http://127.0.0.1:3001/api/v1/auth/wechat-login \
  -H "Content-Type: application/json" \
  -d '{"mockOpenid":"local-dev-user-one","nickname":"Local User"}'
```

Use the returned `accessToken` as a bearer token:

```bash
curl http://127.0.0.1:3001/api/v1/auth/me \
  -H "Authorization: Bearer <accessToken>"
```

Production deployments require real `WECHAT_APP_ID` / `WECHAT_APP_SECRET`, non-placeholder `JWT_SECRET` and `OPEN_API_KEY_ENCRYPTION_KEY`, and `AUTH_MOCK_LOGIN_ENABLED=false`.

## Local Services

From the repository root:

```bash
docker compose up -d postgres minio redis
```

Default host ports:

- PostgreSQL: `127.0.0.1:15432` (container network: `postgres:5432`)
- Redis: `127.0.0.1:6379` (container network: `redis:6379`)
- MinIO API: `127.0.0.1:9000`
- MinIO Console: `127.0.0.1:9001`

## Database & Maintenance Scripts

```bash
cd backend
pnpm prisma:migrate:dev --name <migration-name>   # create/apply local migration
pnpm prisma:migrate:deploy                        # apply committed migrations
pnpm prisma:seed                                  # seed local demo data
pnpm prisma:migrate:reset                         # local reset only (never run in prod)
pnpm uploads:backfill-storage-bytes               # backfill household storage accounting
pnpm theme-pack:publish -- --theme <name> --version <ver>
```

## Validation

```bash
cd backend
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm prisma:validate
```

## Deployment & API Docs

- Production checklist: [docs/production-deployment-checklist.md](../docs/production-deployment-checklist.md)
- CI tag release flow: [docs/yueya-ci-deploy.md](../docs/yueya-ci-deploy.md)
- REST API reference: [wiki/pages/api-index.md](../wiki/pages/api-index.md)
- Open Platform & MCP: [wiki/pages/api-rest-open-platform.md](../wiki/pages/api-rest-open-platform.md)
