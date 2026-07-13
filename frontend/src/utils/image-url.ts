const PUBLIC_UPLOAD_PATH = '/uploads/public/'
const HOUSEHOLD_OBJECT_PREFIX = 'households/'

export type ImageVariant = 'thumbnail' | 'display' | 'original'

export function getDisplayImageUrl (
  imageUrl: string | null | undefined,
  cacheKey?: string | number | null
) {
  const normalizedUrl = typeof imageUrl === 'string' ? imageUrl.trim() : ''
  if (!normalizedUrl) return ''

  // WeChat/local temp files must stay as-is for immediate preview.
  if (isLocalTempPath(normalizedUrl)) {
    return normalizedUrl
  }

  const objectKey = extractUploadedObjectKey(normalizedUrl)
  if (objectKey) {
    const publicUrl = buildAssetUrl(objectKey, normalizedUrl)
    const version = normalizeCacheKey(cacheKey) || objectKey
    return appendQueryParam(publicUrl, 'v', version)
  }

  return normalizedUrl
}

export function getImageVariantUrl (
  imageUrl: string | null | undefined,
  variant: Exclude<ImageVariant, 'original'>,
  cacheKey?: string | number | null
) {
  const normalizedUrl = typeof imageUrl === 'string' ? imageUrl.trim() : ''
  if (!normalizedUrl || isLocalTempPath(normalizedUrl)) return normalizedUrl ?? ''

  const objectKey = extractUploadedObjectKey(normalizedUrl)
  if (!objectKey) return normalizedUrl

  const variantKey = `${objectKey}.${variant}.webp`
  const url = buildAssetUrl(variantKey, normalizedUrl)
  const version = normalizeCacheKey(cacheKey) || objectKey
  return appendQueryParam(url, 'v', version)
}

export function getImageCacheKey (...parts: Array<string | number | null | undefined>) {
  return parts
    .map(part => typeof part === 'undefined' || part === null ? '' : String(part).trim())
    .filter(Boolean)
    .join(':')
}

function isLocalTempPath (imageUrl: string) {
  const lower = imageUrl.toLowerCase()
  return lower.startsWith('wxfile://') ||
    lower.startsWith('file://') ||
    lower.startsWith('blob:') ||
    lower.includes('://tmp/') ||
    lower.startsWith('http://tmp') ||
    lower.startsWith('https://tmp')
}

function extractUploadedObjectKey (imageUrl: string) {
  const bareUrl = stripUrlSuffix(imageUrl)

  const publicIndex = bareUrl.indexOf(PUBLIC_UPLOAD_PATH)
  if (publicIndex >= 0) {
    return decodeObjectKey(bareUrl.slice(publicIndex + PUBLIC_UPLOAD_PATH.length))
  }

  const householdMarker = `/${HOUSEHOLD_OBJECT_PREFIX}`
  const householdIndex = bareUrl.indexOf(householdMarker)
  if (householdIndex >= 0) {
    return decodeObjectKey(bareUrl.slice(householdIndex + 1))
  }

  if (bareUrl.startsWith(HOUSEHOLD_OBJECT_PREFIX)) {
    return decodeObjectKey(bareUrl)
  }

  return ''
}

function buildAssetUrl (objectKey: string, sourceUrl?: string) {
  const configuredAssetBase = (__ASSET_BASE_URL__ || '').replace(/\/$/, '')
  if (configuredAssetBase) {
    return `${configuredAssetBase}/${encodeObjectKey(objectKey)}`
  }

  const baseUrl = (__API_BASE_URL__ || 'http://127.0.0.1:3000/api/v1').replace(/\/$/, '')
  if (sourceUrl) {
    try {
      const source = new URL(sourceUrl)
      if ((source.protocol === 'http:' || source.protocol === 'https:') && !source.pathname.includes(PUBLIC_UPLOAD_PATH)) {
        const directory = source.pathname.slice(0, source.pathname.lastIndexOf('/') + 1)
        const fileName = objectKey.split('/').pop() ?? objectKey
        return `${source.origin}${directory}${encodeURIComponent(fileName)}`
      }
    } catch {
      // Fall back to the API public route for malformed legacy URLs.
    }
  }

  return `${baseUrl}${PUBLIC_UPLOAD_PATH}${encodeObjectKey(objectKey)}`
}

function encodeObjectKey (objectKey: string) {
  return objectKey
    .split('/')
    .map(part => part.trim())
    .filter(Boolean)
    .map(part => encodeURIComponent(part))
    .join('/')
}

function decodeObjectKey (rawKey: string) {
  return rawKey
    .split('/')
    .map(part => part.trim())
    .filter(Boolean)
    .map(part => {
      try {
        return decodeURIComponent(part)
      } catch {
        return part
      }
    })
    .join('/')
}

function stripUrlSuffix (imageUrl: string) {
  const hashIndex = imageUrl.indexOf('#')
  const withoutHash = hashIndex >= 0 ? imageUrl.slice(0, hashIndex) : imageUrl
  const queryIndex = withoutHash.indexOf('?')
  return queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash
}

function normalizeCacheKey (cacheKey: string | number | null | undefined) {
  if (typeof cacheKey === 'undefined' || cacheKey === null) return ''
  return String(cacheKey).trim()
}

function appendQueryParam (imageUrl: string, name: string, value: string) {
  const hashIndex = imageUrl.indexOf('#')
  const baseUrl = hashIndex >= 0 ? imageUrl.slice(0, hashIndex) : imageUrl
  const hash = hashIndex >= 0 ? imageUrl.slice(hashIndex) : ''
  const separator = baseUrl.includes('?') ? '&' : '?'

  return `${baseUrl}${separator}${encodeURIComponent(name)}=${encodeURIComponent(value)}${hash}`
}
