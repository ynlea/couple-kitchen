# yueya CI 部署（GitHub tag + 阿里云 ACR 个人版）

打 tag 后，GitHub Actions 构建镜像、推到 ACR，再 SSH 到 yueya 拉镜像并重启容器。

## Tag 约定

| Tag | 行为 |
|-----|------|
| `backend/v1.2.3` | 只构建/部署后端 |
| `admin/v1.2.3` | 只构建/部署 admin-web |
| `stack/v1.2.3` | 后端 + admin-web |

镜像 tag 会把 `/` 换成 `-`（如 `backend-v1.2.3`）。

也可在 Actions 里用 **workflow_dispatch** 手动指定 scope 与 image_tag。

## ACR

- Registry：`<your-acr-registry>`
- 命名空间：`couple-kitchen`
- 仓库（私有、本地仓库）：`backend-api`、`admin-web`

yueya 上会 retag 为 compose 使用的本地名：

- `mneu-backend-backend-api:latest`
- `couple-kitchen-admin-web:latest`

## GitHub Secrets

仓库 → Settings → Secrets and variables → Actions → Secrets：

| Name | 示例 / 说明 |
|------|-------------|
| `ACR_USERNAME` | ACR 登录用户名 |
| `ACR_PASSWORD` | ACR 登录密码 |
| `YUEYA_SSH_HOST` | `<your-server-ip>` |
| `YUEYA_SSH_PORT` | `<your-ssh-port>` |
| `YUEYA_SSH_USER` | `ubuntu` |
| `YUEYA_SSH_KEY` | yueya 私钥全文（`yueya.pem` 内容，含 `BEGIN`/`END`） |

可选 Variables（不设则用上面默认 registry/namespace）：

| Name | 默认 |
|------|------|
| `ACR_REGISTRY` | `<your-acr-registry>` |
| `ACR_NAMESPACE` | `couple-kitchen` |

## 服务器前提

- 已部署 compose：`/home/ubuntu/couple-kitchen/docker-compose.yueya.yml`
- 已有 `backend/.env`（密钥不入库）
- `ubuntu` 可用 `docker` 或 `sudo docker`
- 公网 80/443 与 SSH `<your-ssh-port>` 已放行

首次也可在 yueya 上登录一次 ACR（非必须，部署脚本每次会 login）：

```bash
sudo docker login <your-acr-registry>
```

## 发布示例

推荐用统一入口（会检查分支/脏工作区，可选等待 Actions）：

```bash
node scripts/ck.mjs yueya release --yes -- --scope backend --version 1.0.0
node scripts/ck.mjs yueya release --yes -- --scope admin --version 1.0.0
node scripts/ck.mjs yueya release --yes -- --scope stack --version 1.0.0 --watch
node scripts/ck.mjs yueya status
```

等价的手工 tag：

```bash
# 只发后端
git tag backend/v1.0.0
git push origin backend/v1.0.0

# 只发管理端
git tag admin/v1.0.0
git push origin admin/v1.0.0

# 全量应用
git tag stack/v1.0.0
git push origin stack/v1.0.0
```
后端部署会执行 `prisma migrate deploy`，再 force-recreate `backend-api`，并检查  
`http://127.0.0.1:3000/api/v1/health`。

## 版本信息

- 后端 / 管理端版本以各自 `package.json` 的 `version` 为准（当前生产基线 `1.0.1`）。
- CI 构建会注入 `APP_VERSION` / `VITE_APP_VERSION`，以及短 git sha、构建时间。
- 查看方式：
  - 后端：`GET /api/v1/health` 的 `version`（可选 `gitSha` / `builtAt`）
  - 管理端：设置页「版本信息」
  - 小程序：个人页底部「版本 vX.Y.Z」；上传默认也用 `frontend/package.json` 版本

## 流程说明

1. GitHub Actions 构建镜像并推到 ACR（`backend-api` / `admin-web`）
2. scp 上传 `scripts/deploy/yueya-remote.sh` 到 yueya 的 `/tmp/couple-kitchen-deploy/`
3. SSH 执行脚本：login ACR → pull → retag 为 compose 本地名 → migrate（仅 backend）→ force-recreate → 健康检查

## 相关文件

- `.github/workflows/deploy-yueya.yml`
- `scripts/deploy/yueya-remote.sh`
- `docker-compose.yueya.yml`
