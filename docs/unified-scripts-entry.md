# Unified Scripts Entry

Use one Node.js entry from the repository root to discover and run the common
backend and mini-program workflows:

```bash
node scripts/ck.mjs list
```

## Commands

```text
node scripts/ck.mjs backend dev -- --port 3001
node scripts/ck.mjs backend deploy
node scripts/ck.mjs stack infra
node scripts/ck.mjs stack deploy
node scripts/ck.mjs yueya release -- --scope backend --version 1.4.4
node scripts/ck.mjs yueya status
node scripts/ck.mjs miniapp build -- --type-check --lint
node scripts/ck.mjs miniapp local --yes -- --build
node scripts/ck.mjs miniapp check
node scripts/ck.mjs miniapp upload -- --preview
node scripts/ck.mjs miniapp release --yes -- --version 1.4.4 --desc "release"
node scripts/ck.mjs api smoke
```

The entry contains every workflow directly. It invokes external tools such as
Docker and pnpm with argument arrays, but never calls another repository script.

## Safe Inspection

Use `--dry-run` before an unfamiliar operation:

```bash
node scripts/ck.mjs backend deploy --dry-run
node scripts/ck.mjs stack deploy --dry-run
node scripts/ck.mjs miniapp upload --dry-run -- --version 1.0.1
```

The output includes the risk level, internal steps, and external commands.
Nothing is executed.

## Dangerous Operations

Infrastructure, backend, full-stack deployment, local-debug config,
and formal mini-program upload require confirmation. In an interactive terminal, enter
`确认` after reviewing the impact. Non-interactive automation must add `--yes`
explicitly:

```bash
node scripts/ck.mjs backend deploy --yes
node scripts/ck.mjs stack deploy --yes
node scripts/ck.mjs yueya release --yes -- --scope backend --version 1.4.4
node scripts/ck.mjs miniapp upload --yes -- --version 1.4.4 --desc "release"
```

Preview and local release checks do not require confirmation:

```bash
node scripts/ck.mjs miniapp upload -- --preview
node scripts/ck.mjs miniapp upload -- --check-only
```

## Runtime Requirements

- All commands require Node.js.
- Server workflows require Docker and Docker Compose.
- Mini-program build workflows require pnpm and installed frontend dependencies.
- Upload and preview require the frontend `miniprogram-ci` dependency.
- `ACCESS_TOKEN` and `API_BASE_URL` remain the inputs for `api smoke`.

Set `CK_DOCKER` or `CK_PNPM` only when an executable is installed at a
non-standard path.

`stack infra` ensures PostgreSQL, MinIO, and Redis are running with persistent
volumes. `stack deploy` then backs up and migrates PostgreSQL, replaces the
backend container, and verifies the health endpoint.
That path is for local or Compose-on-host deploys.

`yueya release` is the **production** path: it creates `backend/v*` tags
(or `workflow_dispatch`), which trigger GitHub Actions to build, push the
container image, and SSH-deploy the production host. Use `yueya status` for
public HTTPS health. See `docs/yueya-ci-deploy.md`.
