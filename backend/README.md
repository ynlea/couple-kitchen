# Couple Meal Backend

Self-hosted NestJS backend for the couple meal mini-program.

## Stack

- Node.js LTS + TypeScript
- NestJS REST API
- Prisma + PostgreSQL
- MinIO-compatible object storage
- Docker Compose for local services

## Local Setup

```bash
cd backend
pnpm install
Copy-Item .env.example .env
pnpm prisma:generate
pnpm start:dev
```

The API uses the `/api/v1` prefix.

```text
GET http://localhost:3000/api/v1/health
```

Swagger/OpenAPI docs are available outside production:

```text
http://localhost:3000/api/docs
```

## Authentication

The backend issues its own bearer token after WeChat mini-program login.

Local development can use mock login without real WeChat credentials when
`AUTH_MOCK_LOGIN_ENABLED=true`:

```bash
curl -X POST http://localhost:3000/api/v1/auth/wechat-login \
  -H "Content-Type: application/json" \
  -d "{\"mockOpenid\":\"local-dev-user-one\",\"nickname\":\"Local User\"}"
```

Use the returned `accessToken` as a bearer token:

```bash
curl http://localhost:3000/api/v1/auth/me \
  -H "Authorization: Bearer <accessToken>"
```

Production WeChat login requires `WECHAT_APP_ID`, `WECHAT_APP_SECRET`, and a
non-placeholder `JWT_SECRET`. The backend never returns WeChat `session_key` to
the mini-program.

## Local Services

From the repository root:

```bash
docker compose up -d postgres minio
```

Ports:

- PostgreSQL: `localhost:15432`
- MinIO API: `localhost:9000`
- MinIO console: `localhost:9001`

## Database Initialization

Host-side development uses `127.0.0.1:15432`. Containers use the Compose service
name `postgres:5432`.

Create or update local migrations from Prisma schema changes:

```bash
cd backend
pnpm prisma:migrate:dev --name <migration-name>
```

Apply committed migrations without creating new ones:

```bash
cd backend
pnpm prisma:migrate:deploy
```

Seed local demo data:

```bash
cd backend
pnpm prisma:seed
```

Local development reset only:

```bash
cd backend
pnpm prisma:migrate:reset
```

Do not use reset against production data.

## Validation

```bash
cd backend
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm prisma:validate
pnpm prisma:migrate:deploy
pnpm prisma:seed
```

## Deployment

The backend now includes auth, household onboarding, menu, orders, uploads, and
dish review APIs. For production rollout, follow:

```text
../docs/production-deployment-checklist.md
```
