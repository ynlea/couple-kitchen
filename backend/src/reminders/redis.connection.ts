import type { ConnectionOptions } from 'bullmq'

export function getRedisUrl () {
  return process.env.REDIS_URL?.trim() || ''
}

export function createRedisConnectionOptions (): ConnectionOptions {
  const url = getRedisUrl()
  if (!url) {
    throw new Error('REDIS_URL is required for reminder scheduling.')
  }

  // Pass options (not a shared ioredis instance) so bullmq owns its clients and
  // we avoid duplicate ioredis type versions across packages.
  return {
    url,
    maxRetriesPerRequest: null,
    enableReadyCheck: true
  } as ConnectionOptions
}
