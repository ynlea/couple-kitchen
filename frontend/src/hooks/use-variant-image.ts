import { ref } from 'vue'
import { getDisplayImageUrl, getImageCacheKey, getImageVariantUrl } from '../utils/image-url'

export function useVariantImage (variant: 'thumbnail' | 'display' = 'thumbnail') {
  const failedVariants = ref<Record<string, boolean>>({})
  const failedOriginals = ref<Record<string, boolean>>({})

  function getKey (imageUrl: string | null | undefined, cacheKey?: string | number | null) {
    return getImageCacheKey('variant-image', cacheKey || imageUrl, imageUrl, variant)
  }

  function getSrc (imageUrl: string | null | undefined, cacheKey?: string | number | null) {
    if (typeof imageUrl !== 'string' || !imageUrl.trim()) return ''

    const key = getKey(imageUrl, cacheKey)
    if (failedOriginals.value[key]) return ''

    const variantUrl = getImageVariantUrl(imageUrl, variant, cacheKey)
    if (variantUrl === getDisplayImageUrl(imageUrl, cacheKey) || failedVariants.value[key]) {
      return getDisplayImageUrl(imageUrl, cacheKey)
    }

    return variantUrl
  }

  function markFailed (imageUrl: string | null | undefined, cacheKey?: string | number | null) {
    if (typeof imageUrl !== 'string' || !imageUrl.trim()) return

    const key = getKey(imageUrl, cacheKey)
    const variantUrl = getImageVariantUrl(imageUrl, variant, cacheKey)
    const originalUrl = getDisplayImageUrl(imageUrl, cacheKey)

    if (variantUrl !== originalUrl && !failedVariants.value[key]) {
      failedVariants.value = { ...failedVariants.value, [key]: true }
      return
    }

    failedOriginals.value = { ...failedOriginals.value, [key]: true }
  }

  function hasFailed (imageUrl: string | null | undefined, cacheKey?: string | number | null) {
    if (typeof imageUrl !== 'string' || !imageUrl.trim()) return true
    return Boolean(failedOriginals.value[getKey(imageUrl, cacheKey)])
  }

  return {
    getSrc,
    markFailed,
    hasFailed
  }
}
