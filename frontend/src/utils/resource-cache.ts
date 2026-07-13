import { computed, ref, shallowRef } from 'vue'
import type { ComputedRef, Ref, ShallowRef } from 'vue'

export interface ResourcePolicy {
  staleTimeMs: number
  now?: () => number
  debugKey?: string
}

export interface EnsureResourceOptions {
  force?: boolean
}

export interface SetResourceOptions {
  markFresh?: boolean
}

export interface CachedResource<T> {
  data: ShallowRef<T | undefined>
  error: ShallowRef<unknown>
  hasData: ComputedRef<boolean>
  isLoading: ComputedRef<boolean>
  isRefreshing: ComputedRef<boolean>
  updatedAt: Ref<number>
  ensure: (loader: () => Promise<T>, options?: EnsureResourceOptions) => Promise<T>
  set: (value: T, options?: SetResourceOptions) => T
  update: (updater: (current: T) => T, options?: SetResourceOptions) => T | undefined
  invalidate: () => void
  clear: () => void
  isFresh: () => boolean
}

export interface KeyedResourceCache<TKey, T> {
  get: (key: TKey) => CachedResource<T>
  ensure: (key: TKey, loader: () => Promise<T>, options?: EnsureResourceOptions) => Promise<T>
  set: (key: TKey, value: T, options?: SetResourceOptions) => T
  invalidate: (key: TKey) => void
  invalidateAll: () => void
  clear: () => void
  entries: () => Array<[TKey, CachedResource<T>]>
}

export function createCachedResource<T> (policy: ResourcePolicy): CachedResource<T> {
  const data = shallowRef<T>()
  const error = shallowRef<unknown>(null)
  const updatedAt = ref(0)
  const hasValue = ref(false)
  const activeRequestVersion = ref<number | null>(null)
  const hasData = computed(() => hasValue.value)
  const isLoading = computed(() => activeRequestVersion.value !== null && !hasValue.value)
  const isRefreshing = computed(() => activeRequestVersion.value !== null && hasValue.value)
  const now = policy.now ?? Date.now

  let version = 0
  let activeRequest: Promise<T> | null = null

  function isFresh () {
    return hasValue.value && updatedAt.value > 0 && now() - updatedAt.value < policy.staleTimeMs
  }

  async function ensure (loader: () => Promise<T>, options: EnsureResourceOptions = {}) {
    if (!options.force && isFresh()) {
      debug('hit')
      return data.value as T
    }

    if (activeRequest && activeRequestVersion.value === version) {
      debug('dedupe')
      return activeRequest
    }

    const requestVersion = version
    activeRequestVersion.value = requestVersion
    error.value = null
    debug(hasValue.value ? 'refresh' : 'miss')

    const request = loader()
      .then(result => {
        if (version === requestVersion) {
          data.value = result
          hasValue.value = true
          updatedAt.value = now()
          error.value = null
        }
        return result
      })
      .catch(reason => {
        if (version === requestVersion) {
          error.value = reason
        }
        throw reason
      })
      .finally(() => {
        if (activeRequest === request) {
          activeRequest = null
        }
        if (activeRequestVersion.value === requestVersion) {
          activeRequestVersion.value = null
        }
      })

    activeRequest = request
    return request
  }

  function set (value: T, options: SetResourceOptions = {}) {
    version += 1
    activeRequest = null
    activeRequestVersion.value = null
    data.value = value
    hasValue.value = true
    if (options.markFresh !== false) {
      updatedAt.value = now()
    }
    error.value = null
    debug('set')
    return value
  }

  function update (updater: (current: T) => T, options?: SetResourceOptions) {
    if (!hasValue.value) return undefined
    return set(updater(data.value as T), options)
  }

  function invalidate () {
    version += 1
    activeRequest = null
    activeRequestVersion.value = null
    updatedAt.value = 0
    error.value = null
    debug('invalidate')
  }

  function clear () {
    version += 1
    activeRequest = null
    activeRequestVersion.value = null
    data.value = undefined
    hasValue.value = false
    updatedAt.value = 0
    error.value = null
    debug('clear')
  }

  function debug (event: string) {
    if (process.env.NODE_ENV !== 'development' || !policy.debugKey) return
    console.debug(`[resource-cache] ${policy.debugKey}: ${event}`)
  }

  return {
    data,
    error,
    hasData,
    isLoading,
    isRefreshing,
    updatedAt,
    ensure,
    set,
    update,
    invalidate,
    clear,
    isFresh
  }
}

export function createKeyedResourceCache<TKey, T> (
  policy: ResourcePolicy,
  serializeKey: (key: TKey) => string
): KeyedResourceCache<TKey, T> {
  const resources = new Map<string, { key: TKey, resource: CachedResource<T> }>()

  function get (key: TKey) {
    const serializedKey = serializeKey(key)
    const existing = resources.get(serializedKey)
    if (existing) return existing.resource

    const resource = createCachedResource<T>({
      ...policy,
      debugKey: policy.debugKey ? `${policy.debugKey}:${serializedKey}` : undefined
    })
    resources.set(serializedKey, { key, resource })
    return resource
  }

  return {
    get,
    ensure: (key, loader, options) => get(key).ensure(loader, options),
    set: (key, value, options) => get(key).set(value, options),
    invalidate: key => get(key).invalidate(),
    invalidateAll: () => resources.forEach(({ resource }) => resource.invalidate()),
    clear: () => {
      resources.forEach(({ resource }) => resource.clear())
      resources.clear()
    },
    entries: () => [...resources.values()].map(({ key, resource }) => [key, resource])
  }
}
