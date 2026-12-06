# Mini-Program Remote Theme Pack Delivery

The mini-program keeps Sakura as the complete bundled offline fallback. Every
non-default theme (`cloud-frosting`, `moonlit-pearl`, `starry-taro`,
`retro-pixel`) must use an immutable remote asset pack and persistent WeChat
user-file cache.

## Delivery order

1. Optimize or regenerate runtime PNGs under
   `frontend/src/assets/theme/<theme>/icons/`.
2. Bump the theme's `assetDelivery.version`; never replace files under an
   already published version.
3. Generate and inspect the manifest without object-store writes:

   ```bash
   pnpm --dir backend theme-pack:publish -- \
     --theme moonlit-pearl \
     --version 2026.12.06.1 \
     --output /tmp/moonlit-pearl-theme-manifest.json
   ```

4. Verify the reported file count, total bytes, S3 endpoint/bucket environment,
   and the matching version in `frontend/src/themes/<theme>/index.ts`.
5. With explicit approval for the target object store, publish the immutable
   objects:

   ```bash
   pnpm --dir backend theme-pack:publish -- \
     --theme moonlit-pearl \
     --version 2026.12.06.1 \
     --execute
   ```

6. Fetch `theme-packs/<theme>/<version>/manifest.json` through the configured
   `TARO_APP_ASSET_BASE_URL`, or through the API `/uploads/public/` fallback.
   The fallback intentionally exposes only immutable theme manifests and PNGs;
   arbitrary object-store keys remain rejected.
7. Only then build and upload the mini-program release.

## Required WeChat configuration

- The API and/or asset host must use HTTPS and be configured as an allowed
  request/download domain in the WeChat Mini Program admin console.
- Do not rely on Developer Tools' "skip domain validation" setting.
- Versioned theme objects use immutable cache headers. Publish a new version
  instead of overwriting an existing key.

## New theme contract

- Complete `ThemePack` icon, health icon, chrome, and token maps.
- `assetDelivery.kind = 'remote'` for every non-default theme.
- Immutable `version` and `objectPrefix`.
- Bootstrap semantic icons for four native tabs, `check-done`, and the theme's
  preview icon. Only these bootstrap PNGs enter the main package.
- Complete remote manifest with safe `icons/<file>` paths, byte sizes, and
  SHA-1 digests.
- First preparation completes and validates the whole pack before activation.
- Restart uses local `wx.env.USER_DATA_PATH` files without another download.
- A failed download, digest mismatch, version mismatch, or stale async choice
  must keep the previous active theme.
- `pnpm --dir frontend build:weapp`, package analysis, upload check-only, and
  real-device theme preparation must pass before release.

## Rollback

If remote delivery blocks a release, temporarily restore the theme to bundled
delivery and its explicit build copy lists, then rebuild the mini-program. Do
not delete previously published immutable versions during rollback.
