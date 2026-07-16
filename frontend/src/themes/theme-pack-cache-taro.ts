import Taro from '@tarojs/taro'
import { createThemePackCache, type ThemePackCacheRuntime } from './theme-pack-cache'

const taroRuntime: ThemePackCacheRuntime = {
  now: () => Date.now(),
  userDataPath: () => Taro.env.USER_DATA_PATH ?? '',
  getStorage: key => Taro.getStorageSync(key),
  setStorage: (key, value) => Taro.setStorageSync(key, value),
  requestJson: async url => {
    const response = await Taro.request({ url, method: 'GET' })
    if (response.statusCode !== 200) {
      throw new Error(`[theme] Manifest request failed (HTTP ${response.statusCode}).`)
    }
    return response.data
  },
  downloadFile: async url => {
    const response = await Taro.downloadFile({ url })
    return { statusCode: response.statusCode, tempFilePath: response.tempFilePath }
  },
  getFileInfo: async filePath => {
    const response = await Taro.getFileInfo({ filePath, digestAlgorithm: 'sha1' })
    if (!('size' in response) || !response.digest) {
      throw new Error(`[theme] File digest is unavailable for ${filePath}.`)
    }
    return { size: response.size, digest: response.digest }
  },
  access: path => {
    try {
      Taro.getFileSystemManager().accessSync(path)
      return true
    } catch {
      return false
    }
  },
  mkdir: path => Taro.getFileSystemManager().mkdirSync(path, true),
  copyFile: (source, destination) => Taro.getFileSystemManager().copyFileSync(source, destination),
  rename: (source, destination) => Taro.getFileSystemManager().renameSync(source, destination),
  removeDir: path => Taro.getFileSystemManager().rmdirSync(path, true),
  readDir: path => Taro.getFileSystemManager().readdirSync(path)
}

export const themePackCache = createThemePackCache(taroRuntime)
