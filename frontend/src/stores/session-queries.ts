import { defineStore } from 'pinia'
import { createCachedResource } from '../utils/resource-cache'
import type { CachedResource, EnsureResourceOptions, SetResourceOptions } from '../utils/resource-cache'
import { registerSessionResource } from '../utils/session-resource-registry'

interface SessionQueryEntry {
  resource: CachedResource<unknown>
  staleTimeMs: number
}

export const useSessionQueryStore = defineStore('sessionQueries', () => {
  const resources = new Map<string, SessionQueryEntry>()

  function peek<T> (key: string) {
    return getExisting<T>(key)?.data.value
  }

  async function ensure<T> (
    key: string,
    staleTimeMs: number,
    loader: () => Promise<T>,
    options: EnsureResourceOptions = {}
  ) {
    const resource = getOrCreate<T>(key, staleTimeMs)
    await resource.ensure(loader, options)
    if (!resource.hasData.value) throw new Error(`Session query ${key} has no data.`)
    return resource.data.value as T
  }

  function set<T> (key: string, staleTimeMs: number, value: T, options?: SetResourceOptions) {
    return getOrCreate<T>(key, staleTimeMs).set(value, options)
  }

  function invalidate (key: string) {
    getExisting(key)?.invalidate()
  }

  function invalidatePrefix (prefix: string) {
    resources.forEach(({ resource }, key) => {
      if (key.startsWith(prefix)) resource.invalidate()
    })
  }

  function clear () {
    resources.forEach(({ resource }) => resource.clear())
    resources.clear()
  }

  function getOrCreate<T> (key: string, staleTimeMs: number) {
    const existing = resources.get(key)
    if (existing) {
      if (existing.staleTimeMs !== staleTimeMs) {
        throw new Error(`Session query ${key} was registered with a different stale time.`)
      }
      return existing.resource as CachedResource<T>
    }

    const resource = createCachedResource<T>({ staleTimeMs, debugKey: key })
    resources.set(key, { resource: resource as CachedResource<unknown>, staleTimeMs })
    return resource
  }

  function getExisting<T> (key: string) {
    return resources.get(key)?.resource as CachedResource<T> | undefined
  }

  registerSessionResource(clear)

  return {
    peek,
    ensure,
    set,
    invalidate,
    invalidatePrefix,
    clear
  }
})
