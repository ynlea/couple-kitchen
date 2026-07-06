const PUBLIC_UPLOAD_PATH = '/uploads/public/'

export function getDisplayImageUrl (
  imageUrl: string | null | undefined,
  cacheKey?: string | number | null
) {
  const normalizedUrl = imageUrl?.trim()
  if (!normalizedUrl) return ''

  if (!normalizedUrl.includes(PUBLIC_UPLOAD_PATH)) {
    return normalizedUrl
  }

  const version = normalizeCacheKey(cacheKey) || getPublicUploadObjectKey(normalizedUrl)
  if (!version) return normalizedUrl

  return appendQueryParam(normalizedUrl, 'v', version)
}

export function getImageCacheKey (...parts: Array<string | number | null | undefined>) {
  return parts
    .map(part => typeof part === 'undefined' || part === null ? '' : String(part).trim())
    .filter(Boolean)
    .join(':')
}

function normalizeCacheKey (cacheKey: string | number | null | undefined) {
  if (typeof cacheKey === 'undefined' || cacheKey === null) return ''
  return String(cacheKey).trim()
}

function getPublicUploadObjectKey (imageUrl: string) {
  const pathStart = imageUrl.indexOf(PUBLIC_UPLOAD_PATH)
  if (pathStart < 0) return ''

  const keyStart = pathStart + PUBLIC_UPLOAD_PATH.length
  const pathEnd = imageUrl.indexOf('?', keyStart)
  const hashStart = imageUrl.indexOf('#', keyStart)
  const endCandidates = [pathEnd, hashStart].filter(index => index >= 0)
  const keyEnd = endCandidates.length > 0 ? Math.min(...endCandidates) : imageUrl.length

  return imageUrl.slice(keyStart, keyEnd)
}

function appendQueryParam (imageUrl: string, name: string, value: string) {
  const hashIndex = imageUrl.indexOf('#')
  const baseUrl = hashIndex >= 0 ? imageUrl.slice(0, hashIndex) : imageUrl
  const hash = hashIndex >= 0 ? imageUrl.slice(hashIndex) : ''
  const separator = baseUrl.includes('?') ? '&' : '?'

  return `${baseUrl}${separator}${encodeURIComponent(name)}=${encodeURIComponent(value)}${hash}`
}
