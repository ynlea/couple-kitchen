import assert from 'node:assert/strict'
import test from 'node:test'

const {
  DEFAULT_STORAGE_QUOTA_MB,
  HOUSEHOLD_STORAGE_QUOTA_EXCEEDED_CODE,
  extractStorageQuotaExceededDetail,
  formatStorageBytes,
  isStorageQuotaExceededError
} = await import('../src/utils/storage-quota.ts')

test('formats storage bytes into readable KB, MB, and GB text', () => {
  assert.equal(DEFAULT_STORAGE_QUOTA_MB, 800)
  assert.equal(formatStorageBytes(0), '0 MB')
  assert.equal(formatStorageBytes(150 * 1024), '150 KB')
  assert.equal(formatStorageBytes(8.5 * 1024 * 1024), '8.5 MB')
  assert.equal(formatStorageBytes(800 * 1024 * 1024), '800 MB')
  assert.equal(formatStorageBytes(5 * 1024 * 1024 * 1024), '5 GB')
  assert.equal(formatStorageBytes(1.5 * 1024 * 1024 * 1024), '1.5 GB')
})

test('detects structured household storage quota exceeded errors', () => {
  const detail = extractStorageQuotaExceededDetail({
    statusCode: 413,
    message: '家庭图片空间已满',
    data: {
      code: HOUSEHOLD_STORAGE_QUOTA_EXCEEDED_CODE,
      message: '家庭图片空间已满，请先清理闲置图片后再试。',
      usedBytes: 838860700,
      limitBytes: 838860800,
      requestedBytes: 1024,
      remainingBytes: 100
    }
  })

  assert.deepEqual(detail, {
    code: HOUSEHOLD_STORAGE_QUOTA_EXCEEDED_CODE,
    message: '家庭图片空间已满，请先清理闲置图片后再试。',
    usedBytes: 838860700,
    limitBytes: 838860800,
    requestedBytes: 1024,
    remainingBytes: 100
  })
  assert.equal(isStorageQuotaExceededError({ statusCode: 400, data: { message: 'bad file' } }), false)
  assert.equal(isStorageQuotaExceededError({ statusCode: 413, message: 'Payload Too Large' }), true)
})
