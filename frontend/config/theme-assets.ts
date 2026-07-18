export const BUNDLED_THEME_ASSET_NAMES = ['sakura'] as const

/**
 * Build-time bootstrap copies for remote themes.
 * Keep this physical list aligned with each theme's semantic bootstrapIconNames;
 * frontend/test/theme-pack-cache.test.ts owns the drift check.
 */
export const REMOTE_THEME_BOOTSTRAP_ASSETS = [
  { theme: 'warm-cream', fileName: 'menu.png' },
  { theme: 'warm-cream', fileName: 'history-file.png' },
  { theme: 'warm-cream', fileName: 'discover.png' },
  { theme: 'warm-cream', fileName: 'profile.png' },
  { theme: 'warm-cream', fileName: 'cream-cluster.png' },
  { theme: 'warm-cream', fileName: 'check-done.png' },
  { theme: 'suzukaze', fileName: 'menu.png' },
  { theme: 'suzukaze', fileName: 'history-file.png' },
  { theme: 'suzukaze', fileName: 'discover.png' },
  { theme: 'suzukaze', fileName: 'profile.png' },
  { theme: 'suzukaze', fileName: 'suzukaze-cluster.png' },
  { theme: 'suzukaze', fileName: 'check-done.png' },
  { theme: 'moon-tuantuan', fileName: 'menu.png' },
  { theme: 'moon-tuantuan', fileName: 'history-file.png' },
  { theme: 'moon-tuantuan', fileName: 'discover.png' },
  { theme: 'moon-tuantuan', fileName: 'profile.png' },
  { theme: 'moon-tuantuan', fileName: 'mt-cluster.png' },
  { theme: 'moon-tuantuan', fileName: 'check-done.png' }
] as const
