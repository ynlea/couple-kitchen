# Local Mini-Program Backend Debugging

This guide sets up local integration debugging between the WeChat mini-program
frontend and the NestJS backend.

## Why Localhost Fails On A Real Phone

`127.0.0.1` always means "this device." In the WeChat Developer Tools simulator,
that can reach your computer. On a real phone, `127.0.0.1` points to the phone
itself, so the backend on your computer is unreachable.

For real-device debugging, use the computer LAN IP:

```text
http://<computer-lan-ip>:3000/api/v1
```

## Generate The Frontend Local Override

From the repository root:

```powershell
node scripts/ck.mjs miniapp local --yes
```

The script writes:

```text
frontend/.env.development.local
```

That file is ignored by git and contains:

```env
TARO_APP_API_BASE_URL=http://<computer-lan-ip>:3000/api/v1
TARO_APP_ALLOW_LOCAL_API_BASE_URL=true
TARO_APP_ENABLE_MOCK_LOGIN=true
```

If the script picks the wrong adapter, pass the IP explicitly:

```powershell
node scripts/ck.mjs miniapp local --yes -- --ip 192.168.1.100
```

To also ensure local mock login is enabled in the ignored backend env file:

```powershell
node scripts/ck.mjs miniapp local --yes -- --ensure-backend-mock-login
```

## Start Local Services

From the repository root:

The unified entry can start the standard backend development environment on
port `3001`:

```powershell
node scripts/ck.mjs backend dev -- --port 3001
```

The commands below remain available when you need the older port `3000` manual
flow used by this guide:

```powershell
docker compose stop backend-api
docker compose up -d postgres minio
pnpm --dir backend prisma:generate
pnpm --dir backend prisma:migrate:deploy
pnpm --dir backend prisma:seed
pnpm --dir backend start:dev
```

The API prefix is `/api/v1`.

For local source debugging, run the backend on the host with `pnpm start:dev`.
If an older `backend-api` Docker container is already using port `3000`, stop it
first. Keep only PostgreSQL and MinIO running from Docker Compose.

## Build The Mini-Program With The Local API

Plain `pnpm --dir frontend build:weapp` uses the normal production build mode
and can compile `https://api.example.com/api/v1` into `frontend/dist`.

For local real-device debugging, either let the helper inject the local API URL:

```powershell
node scripts/ck.mjs miniapp local --yes -- --build
```

Or use the unified build entry directly:

```powershell
node scripts/ck.mjs miniapp build -- --local
```

Or set the environment variable for this PowerShell command:

```powershell
$env:TARO_APP_API_BASE_URL='http://<computer-lan-ip>:3000/api/v1'
$env:TARO_APP_ALLOW_LOCAL_API_BASE_URL='true'
$env:TARO_APP_ENABLE_MOCK_LOGIN='true'
pnpm --dir frontend build:weapp
```

The helper's `--build` path also injects `TARO_APP_ENABLE_MOCK_LOGIN=true`
so the local debug login button is available during real-device backend
debugging. You can also use the same flags with a watch build:

```powershell
$env:TARO_APP_API_BASE_URL='http://<computer-lan-ip>:3000/api/v1'
$env:TARO_APP_ALLOW_LOCAL_API_BASE_URL='true'
$env:TARO_APP_ENABLE_MOCK_LOGIN='true'
pnpm --dir frontend dev:weapp
```

You can verify the compiled URL:

```powershell
Get-ChildItem -Recurse -File frontend/dist -Include *.js,*.json |
  Select-String -Pattern 'api.example.com|192.168.|127.0.0.1'
```

The production build config intentionally rejects localhost and LAN API URLs
unless `TARO_APP_ALLOW_LOCAL_API_BASE_URL=true` is present. Keep that flag for
local real-device builds only.

Production release builds also reject `TARO_APP_ENABLE_MOCK_LOGIN=true` unless
the build is explicitly using a local API URL with the local API allow flag.
Keep mock login enabled only for local backend debugging.

## Smoke Checks

Run these after the backend is started:

```powershell
Invoke-RestMethod http://127.0.0.1:3000/api/v1/health
Invoke-RestMethod http://<computer-lan-ip>:3000/api/v1/health
```

Mock login check:

```powershell
Invoke-RestMethod `
  -Method Post `
  -Uri http://<computer-lan-ip>:3000/api/v1/auth/wechat-login `
  -ContentType 'application/json' `
  -Body '{"mockOpenid":"local-dev-user-one","nickname":"Local User"}'
```

Or let the helper run the smoke checks:

```powershell
node scripts/ck.mjs miniapp local --yes -- --smoke
```

If mock login returns a configuration error, add this to `backend/.env` or rerun
the helper with `--ensure-backend-mock-login`:

```env
AUTH_MOCK_LOGIN_ENABLED=true
```

## WeChat Developer Tools

1. Open the project from `frontend/`.
2. Build the mini-program output with the local API command above.
3. In WeChat Developer Tools, open local settings.
4. Enable "Do not verify legal domain name, web-view, TLS version and HTTPS
   certificate."
5. Start real-device debugging while the phone and computer are on the same
   Wi-Fi.

## Windows Firewall

If localhost health works but LAN health fails, allow inbound TCP traffic on
port `3000`.

Run PowerShell as Administrator:

```powershell
New-NetFirewallRule `
  -DisplayName "Couple Meal Backend 3000" `
  -Direction Inbound `
  -Action Allow `
  -Protocol TCP `
  -LocalPort 3000
```

Also check router settings. Some Wi-Fi networks enable client isolation, which
prevents the phone from reaching the computer.

## Reset To Desktop-Only Development

Delete the ignored local override:

```powershell
Remove-Item frontend/.env.development.local
```

The tracked `frontend/.env.development` will continue to use localhost.
