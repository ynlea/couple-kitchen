import assert from 'node:assert/strict'
import test from 'node:test'
import { createCachedResource, createKeyedResourceCache } from '../src/utils/resource-cache.ts'

test('returns fresh data without issuing another request', async () => {
  let now = 1_000
  let calls = 0
  const resource = createCachedResource<number>({ staleTimeMs: 100, now: () => now })
  const load = async () => ++calls

  assert.equal(await resource.ensure(load), 1)
  now += 50
  assert.equal(await resource.ensure(load), 1)
  assert.equal(calls, 1)
})

test('deduplicates concurrent requests', async () => {
  let resolveRequest: (value: number) => void = () => undefined
  const resource = createCachedResource<number>({ staleTimeMs: 100 })
  const loader = () => new Promise<number>(resolve => { resolveRequest = resolve })

  const first = resource.ensure(loader)
  const second = resource.ensure(loader)
  resolveRequest(7)

  assert.equal(await first, 7)
  assert.equal(await second, 7)
  assert.equal(resource.data.value, 7)
})

test('retains cached data when a refresh fails', async () => {
  let now = 1_000
  const resource = createCachedResource<number>({ staleTimeMs: 100, now: () => now })
  await resource.ensure(async () => 3)
  now += 101

  await assert.rejects(resource.ensure(async () => { throw new Error('offline') }))
  assert.equal(resource.data.value, 3)
  assert.equal(resource.hasData.value, true)
  assert.equal(resource.error.value instanceof Error, true)
})

test('discards an in-flight response after invalidation', async () => {
  let resolveRequest: (value: number) => void = () => undefined
  const resource = createCachedResource<number>({ staleTimeMs: 100 })
  const request = resource.ensure(() => new Promise<number>(resolve => { resolveRequest = resolve }))

  resource.set(9)
  resolveRequest(2)
  assert.equal(await request, 2)
  assert.equal(resource.data.value, 9)
})

test('keeps keyed resources isolated and clears all entries', () => {
  const cache = createKeyedResourceCache<string, number>({ staleTimeMs: 100 }, key => key)
  cache.set('household-a', 1)
  cache.set('household-b', 2)

  assert.equal(cache.get('household-a').data.value, 1)
  assert.equal(cache.get('household-b').data.value, 2)
  cache.clear()
  assert.equal(cache.entries().length, 0)
})
