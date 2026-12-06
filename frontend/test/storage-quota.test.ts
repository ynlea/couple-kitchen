import assert from 'node:assert/strict'
import test from 'node:test'

const {
  HOUSEHOLD_STORAGE_QUOTA_EXCEEDED_CODE,
  extractStorageQuotaExceededDetail,
  formatStorageBytes,
  formatStoragePriceYuan,
  getStorageTierShortLabel,
  isStorageQuotaExceededError
} = await import('../src/utils/storage-quota.ts')

test('formats storage bytes into readable KB, MB, and GB text', () => {
  assert.equal(formatStorageBytes(0), '0 MB')
  assert.equal(formatStorageBytes(150 * 1024), '150 KB')
  assert.equal(formatStorageBytes(8.5 * 1024 * 1024), '8.5 MB')
  assert.equal(formatStorageBytes(200 * 1024 * 1024), '200 MB')
  assert.equal(formatStorageBytes(2 * 1024 * 1024 * 1024), '2 GB')
  assert.equal(formatStorageBytes(1.5 * 1024 * 1024 * 1024), '1.5 GB')
})

test('formats plan prices and tier labels cleanly', () => {
  assert.equal(formatStoragePriceYuan(600), '6元')
  assert.equal(formatStoragePriceYuan(5000), '50元')
  assert.equal(formatStoragePriceYuan(16800), '168元')
  assert.equal(getStorageTierShortLabel('free'), '免费版')
  assert.equal(getStorageTierShortLabel('basic_2gb'), '2 GB 扩容')
  assert.equal(getStorageTierShortLabel('plus_5gb'), '5 GB 扩容')
  assert.equal(getStorageTierShortLabel('pro_10gb'), '10 GB 扩容')
})

test('detects structured household storage quota exceeded errors', () => {
  const detail = extractStorageQuotaExceededDetail({
    statusCode: 413,
    message: '家庭图片空间已满',
    data: {
      code: HOUSEHOLD_STORAGE_QUOTA_EXCEEDED_CODE,
      message: '家庭图片空间已满，请先清理闲置图片。',
      usedBytes: 209715100,
      limitBytes: 209715200,
      requestedBytes: 1024,
      remainingBytes: 100
    }
  })

  assert.deepEqual(detail, {
    code: HOUSEHOLD_STORAGE_QUOTA_EXCEEDED_CODE,
    message: '家庭图片空间已满，请先清理闲置图片。',
    usedBytes: 209715100,
    limitBytes: 209715200,
    requestedBytes: 1024,
    remainingBytes: 100
  })
  assert.equal(isStorageQuotaExceededError({ statusCode: 400, data: { message: 'bad file' } }), false)
  assert.equal(isStorageQuotaExceededError({ statusCode: 413, message: 'Payload Too Large' }), true)
})
