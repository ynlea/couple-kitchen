import { ref } from 'vue'

export function useImageLoadFailures () {
  const failedImageKeys = ref<Record<string, boolean>>({})

  function hasImageFailed (key: string) {
    return Boolean(key && failedImageKeys.value[key])
  }

  function markImageFailed (key: string) {
    if (!key || failedImageKeys.value[key]) return

    failedImageKeys.value = {
      ...failedImageKeys.value,
      [key]: true
    }
  }

  return {
    hasImageFailed,
    markImageFailed
  }
}
