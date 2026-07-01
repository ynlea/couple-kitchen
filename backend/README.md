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

## Local Services

From the repository root:

```bash
docker compose up -d postgres minio
```

Ports:

- PostgreSQL: `localhost:15432`
- MinIO API: `localhost:9000`
- MinIO console: `localhost:9001`

## Validation

```bash
cd backend
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm prisma:validate
```

## Scope

This scaffold intentionally does not implement WeChat login, household invite
flows, menu APIs, orders, uploads, or dish reviews yet. Those modules should be
built on top of this foundation.
