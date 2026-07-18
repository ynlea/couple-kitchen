# Production Deployment Checklist

This checklist targets an Ubuntu 22.04/24.04 server with Docker Compose, a
public domain, HTTPS, PostgreSQL, and S3-compatible object storage.

## 1. Server Prerequisites

- Ubuntu 22.04 or 24.04.
- Docker Engine and Docker Compose plugin installed.
- A DNS record such as `api.<your-domain>` pointing to the server public IP.
- TCP ports `80` and `443` open to the public.
- TCP port `3000` can stay private when a reverse proxy handles HTTPS.

## 2. Backend Environment

Create `backend/.env` on the server. Do not commit this file.

```env
NODE_ENV=production
PORT=3000

JWT_SECRET=<long-random-secret>
JWT_ACCESS_TOKEN_TTL_SECONDS=604800
AUTH_MOCK_LOGIN_ENABLED=false
# Optional: only if you must bootstrap platform admins without DB update.
# Prefer setting users.platform_role=admin in the database for production.
PLATFORM_ADMIN_USER_IDS=
PLATFORM_ADMIN_OPENIDS=

WECHAT_APP_ID=<wechat-mini-program-app-id>
WECHAT_APP_SECRET=<wechat-mini-program-app-secret>
WECHAT_ANNIVERSARY_TEMPLATE_ID=<anniversary-subscription-template-id>
WECHAT_HEALTH_CYCLE_TEMPLATE_ID=<health-cycle-template-id>
WECHAT_MEDICINE_RESTOCK_TEMPLATE_ID=<medicine-restock-template-id>
WECHAT_COUPLE_NOTE_TEMPLATE_ID=<couple-note-template-id>
WECHAT_WORK_TASK_TEMPLATE_ID=replace-with-work-task-template-id
OPEN_API_KEY_ENCRYPTION_KEY=<32-byte-base64url-key>
WECHAT_MINIPROGRAM_STATE=formal

# Tencent Cloud SES — Web 邮箱绑定/注册/改密验证码（密钥勿入库）
TENCENT_SES_SECRET_ID=<tencent-cam-secret-id>
TENCENT_SES_SECRET_KEY=<tencent-cam-secret-key>
TENCENT_SES_REGION=ap-hongkong
TENCENT_SES_FROM_EMAIL=noreply@mail.your-domain.example
TENCENT_SES_FROM_NAME=月牙的厨房日记
TENCENT_SES_TEMPLATE_BIND_EMAIL=replace-with-bind-template-id
TENCENT_SES_TEMPLATE_REGISTER=replace-with-register-template-id
TENCENT_SES_TEMPLATE_RESET_PASSWORD=replace-with-reset-template-id

S3_ENDPOINT=<s3-compatible-endpoint>
S3_REGION=<region>
S3_BUCKET=couple-meal
S3_EXPORT_BUCKET=couple-meal-exports
S3_ACCESS_KEY_ID=<access-key>
S3_SECRET_ACCESS_KEY=<secret-key>
S3_SKIP_BUCKET_POLICY=true
PUBLIC_ASSETS_BASE_URL=https://<assets-domain-or-bucket-public-base>

# Include admin-web origin so browser login works
CORS_ORIGINS=https://admin.<your-domain>,https://<mini-program-web-origin-if-any>
```

Production checks:

- `JWT_SECRET` is not `replace-with-a-long-random-secret`.
- `AUTH_MOCK_LOGIN_ENABLED` is not `true`.
- `WECHAT_APP_ID` and `WECHAT_APP_SECRET` are real values, not placeholders.
- `WECHAT_ANNIVERSARY_TEMPLATE_ID` matches the approved mini-program template.
- `WECHAT_WORK_TASK_TEMPLATE_ID` matches the approved work-task template.
- `OPEN_API_KEY_ENCRYPTION_KEY` is a 32-byte base64url value and differs from `JWT_SECRET` / `OPEN_API_KEY_PEPPER`.
- `TENCENT_SES_SECRET_ID` / `TENCENT_SES_SECRET_KEY` are set if bind-email / reset-password must send mail.
- `TENCENT_SES_FROM_EMAIL` is verified in Tencent SES for region `ap-hongkong`.
- Template IDs match the SES console (bind <ses-bind-template-id> / register <ses-register-template-id> / reset <ses-reset-template-id>).
- `CORS_ORIGINS` includes the production admin-web HTTPS origin.
- `PUBLIC_ASSETS_BASE_URL` can serve uploaded review photos over HTTPS.
- `PUBLIC_ASSETS_BASE_URL` points to the immutable object-key root; the client
  uses the same root through `TARO_APP_ASSET_BASE_URL` when assets are served
  directly instead of through the API fallback.
- `S3_EXPORT_BUCKET` is a separate private bucket without anonymous read policy.

Docker Compose / unified deployment notes:

- Compose `backend-api` uses `env_file: ./backend/.env`, then overrides
  `DATABASE_URL` / `S3_ENDPOINT` / `REDIS_URL` for in-network hosts.
- `node scripts/ck.mjs backend deploy` uses the Compose service definition and the same `backend/.env` file.
- Put SES and auth secrets only in server `backend/.env` (or your secret store that
  materializes that file). Do not bake them into the image.
- After pulling this auth refactor, run `prisma migrate deploy` before restarting
  the API container so email/platform/ticket tables exist.

## 3. Database And Migrations

Before deploying a new version:

```powershell
docker compose pull
docker compose up -d postgres
pnpm --dir backend prisma:generate
pnpm --dir backend prisma:migrate:deploy
```

`node scripts/ck.mjs backend deploy` takes and verifies a database backup before running
`prisma migrate deploy`. Keep the backup outside ephemeral containers and test
restore procedures before a production release.
Do not run `prisma:migrate:reset` or the local seed command against production.

The recommended full server-stack deployment entry is:

```bash
node scripts/ck.mjs stack deploy
```

It displays the deployment impact and requires explicit confirmation before it
ensures PostgreSQL, MinIO, and Redis, backs up and migrates PostgreSQL, and
replaces both backend and admin-web containers. Non-interactive automation must
add `--yes` only after the same risks have been reviewed.

Individual server components remain available when needed:

```bash
node scripts/ck.mjs stack infra
node scripts/ck.mjs backend deploy
node scripts/ck.mjs admin-web deploy
```

## 4. Backend Start

For a Compose-based deployment:

```powershell
docker compose build backend-api
docker compose up -d postgres minio backend-api
docker compose logs -f backend-api
```

Health check:

```powershell
Invoke-RestMethod https://api.<your-domain>/api/v1/health
```

After login, run the read-only journal smoke checks with a real household token:

```bash
ACCESS_TOKEN='<access-token>' \
API_BASE_URL='https://api.<your-domain>/api/v1' \
node scripts/ck.mjs api smoke
```

Swagger docs are disabled when `NODE_ENV=production`.

## 5. HTTPS And Reverse Proxy

Use Caddy, Nginx, or another reverse proxy to terminate HTTPS and proxy to the
backend container or host port.

Example routing shape:

```text
https://api.<your-domain>/api/v1/* -> http://127.0.0.1:3000/api/v1/*
https://admin.<your-domain>/*      -> http://127.0.0.1:8080/*
https://assets.<your-domain>/*     -> http://127.0.0.1:9000/*   # public bucket path
```

The public mini-program backend URL must include `/api/v1`.

### 5.1 Current production host (yueya, 2026-07-18)

| Role | Host | Upstream |
|------|------|----------|
| API | `https://api.your-domain.example` | `127.0.0.1:3000` |
| Admin | `https://admin.your-domain.example` | `127.0.0.1:8080` |
| Assets | `https://assets.your-domain.example` | `127.0.0.1:9000`（MinIO；`couple-meal` 公开读） |

- Server: Ubuntu 22.04, public IP `<your-server-ip>`, SSH `<your-ssh-port>`.
- Compose file on host: `docker-compose.yueya.yml` (project `mneu-backend`); app ports bind `127.0.0.1` only.
- Repo sample: `docker-compose.yueya.yml` (ports only; secrets stay in server `backend/.env`).
- TLS: host Nginx + Certbot Let’s Encrypt; `certbot.timer` renews; cloud security group must allow **80/443**.
- `PUBLIC_ASSETS_BASE_URL=https://assets.your-domain.example/couple-meal`
- `CORS_ORIGINS=https://admin.your-domain.example`
- Health: `curl -fsS https://api.your-domain.example/api/v1/health`

## 6. WeChat Platform Settings

In the WeChat Mini Program admin console:

- Add `https://api.<your-domain>` to request legal domains.
- Add the public object storage asset domain if uploaded images use a different
  HTTPS host.
- The same asset host must be allowed for `downloadFile` before publishing a
  client with remote theme packs.
- Use the real mini-program AppID that matches `WECHAT_APP_ID`.

Experience and production packages must not depend on the Developer Tools
setting that disables domain or TLS checks.

## 7. Frontend Build

Production builds must provide an HTTPS API URL explicitly:

```powershell
$env:TARO_APP_API_BASE_URL='https://api.<your-domain>/api/v1'
$env:TARO_APP_ASSET_BASE_URL='https://assets.<your-domain>'
Remove-Item Env:TARO_APP_ALLOW_LOCAL_API_BASE_URL -ErrorAction SilentlyContinue
Remove-Item Env:TARO_APP_ENABLE_MOCK_LOGIN -ErrorAction SilentlyContinue
pnpm --dir frontend build:weapp
node scripts/ck.mjs miniapp check
```

The build fails if the API URL is missing, uses `api.example.com`, uses
localhost, uses a LAN IP, is not HTTPS, or enables local mock login.

The repository build helper accepts the same asset root explicitly:

```powershell
node scripts/ck.mjs miniapp build -- `
  --api-base-url 'https://api.<your-domain>/api/v1' `
  --asset-base-url 'https://assets.<your-domain>' `
  --type-check --lint
```

Before building a version that changes a remote theme's registered asset
version, publish and fetch-smoke the matching immutable theme pack. Follow
[`miniapp-theme-pack-delivery.md`](./miniapp-theme-pack-delivery.md); the publish
CLI is dry-run unless `--execute` is explicitly supplied.

Local real-device builds are separate and must use:

```powershell
$env:TARO_APP_API_BASE_URL='http://<computer-lan-ip>:3000/api/v1'
$env:TARO_APP_ALLOW_LOCAL_API_BASE_URL='true'
pnpm --dir frontend build:weapp
```

Use `TARO_APP_ENABLE_MOCK_LOGIN=true` only for local backend debugging with a
local API URL and `TARO_APP_ALLOW_LOCAL_API_BASE_URL=true`.

## 7.1 Image Variant Rollout

Deploy the backend before publishing a client that requests image variants.
New uploads create the original plus deterministic `.thumbnail.webp` and
`.display.webp` objects. Existing clients continue using the original URL.

Inspect historical work without writing objects:

```bash
pnpm --dir backend uploads:backfill-variants -- --limit 20 --concurrency 2
```

After verifying the selected bucket, credentials, prefix, and dry-run counts,
run a small canary only with explicit production approval:

```bash
pnpm --dir backend uploads:backfill-variants -- \
  --execute --prefix households/<household-id>/ --limit 20 --concurrency 2
```

Rerun the same canary in dry-run mode. Existing variants must be reported as
skipped. Do not delete originals: old clients, native preview, PDF export, and
rollback depend on them. A frontend rollback only requires rebuilding without
`TARO_APP_ASSET_BASE_URL`; the API `/uploads/public/` route remains compatible.

## 8. Business Regression

Run these flows in WeChat Developer Tools and on a real phone:

- No token opens login.
- Real WeChat login succeeds.
- User without a household reaches household onboarding.
- Create household or join by invite code.
- Menu loads backend categories and dishes.
- Add/remove dishes, clear cart confirmation, submit order.
- Order list shows active and history orders.
- Kitchen page advances order status from pending to cooking to done.
- Cancel confirmation rejects accidental cancellation.
- Completed order detail opens and shows dish rows.
- Per-dish review can upload a photo, rating, and note.
- Reopening the order shows saved review state.
- Opening the same dish from menu shows historical review photos.

## 9. Local Cache Strategy

Existing local cart/order/review caches may contain stale pre-backend data. If
testing sees inconsistent data after switching environments, clear mini-program
storage in WeChat Developer Tools and log in again. Production data lives in the
backend; local cache is only a convenience layer.

## 10. Rollback

- Keep the previous backend image or commit available.
- If migration has not been applied, redeploy the previous backend directly.
- If migration has been applied, restore from the database backup when rollback
  requires schema/data reversal.
- Re-upload the previous mini-program package if the frontend build is the
  faulty part.
