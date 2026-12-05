export const BUNDLED_THEME_ASSET_NAMES = ['sakura'] as const

/**
 * Build-time bootstrap copies for remote themes.
 * Keep this physical list aligned with each theme's semantic bootstrapIconNames;
 * frontend/test/theme-pack-cache.test.ts owns the drift check.
 */
export const REMOTE_THEME_BOOTSTRAP_ASSETS = [
  { theme: 'cloud-frosting', fileName: 'menu.png' },
  { theme: 'cloud-frosting', fileName: 'history-file.png' },
  { theme: 'cloud-frosting', fileName: 'discover.png' },
  { theme: 'cloud-frosting', fileName: 'profile.png' },
  { theme: 'cloud-frosting', fileName: 'cloud-cluster.png' },
  { theme: 'cloud-frosting', fileName: 'check-done.png' },
  { theme: 'starry-taro', fileName: 'menu.png' },
  { theme: 'starry-taro', fileName: 'history-file.png' },
  { theme: 'starry-taro', fileName: 'discover.png' },
  { theme: 'starry-taro', fileName: 'profile.png' },
  { theme: 'starry-taro', fileName: 'taro-cluster.png' },
  { theme: 'starry-taro', fileName: 'check-done.png' },
  { theme: 'moonlit-pearl', fileName: 'menu.png' },
  { theme: 'moonlit-pearl', fileName: 'history-file.png' },
  { theme: 'moonlit-pearl', fileName: 'discover.png' },
  { theme: 'moonlit-pearl', fileName: 'profile.png' },
  { theme: 'moonlit-pearl', fileName: 'pearl-cluster.png' },
  { theme: 'moonlit-pearl', fileName: 'check-done.png' },
  { theme: 'retro-pixel', fileName: 'menu.png' },
  { theme: 'retro-pixel', fileName: 'history-file.png' },
  { theme: 'retro-pixel', fileName: 'discover.png' },
  { theme: 'retro-pixel', fileName: 'profile.png' },
  { theme: 'retro-pixel', fileName: 'pixel-cluster.png' },
  { theme: 'retro-pixel', fileName: 'check-done.png' }
] as const
