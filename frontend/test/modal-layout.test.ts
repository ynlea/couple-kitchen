import assert from 'node:assert/strict'
import test from 'node:test'
import { computeModalBodyLayout, DEFAULT_MODAL_MAX_HEIGHT_RATIO } from '../src/utils/modal-layout.ts'

test('short content keeps auto height with zero bottom whitespace', () => {
  const result = computeModalBodyLayout({
    variant: 'floating',
    windowHeight: 844,
    safeAreaBottom: 34,
    headHeight: 76,
    footHeight: 68,
    contentHeight: 240
  })

  assert.equal(result.isOverflowing, false)
  assert.equal(result.bodyHeightPx, null)
  assert.ok(result.maxBodyPx > 240)
})

test('overflowing content locks explicit pixel height for WeChat scroll-view', () => {
  const result = computeModalBodyLayout({
    variant: 'sheet',
    windowHeight: 844,
    safeAreaBottom: 34,
    headHeight: 76,
    footHeight: 68,
    contentHeight: 980
  })

  assert.equal(result.maxPanelPx, Math.floor(844 * DEFAULT_MODAL_MAX_HEIGHT_RATIO.sheet))
  assert.equal(result.isOverflowing, true)
  assert.equal(result.bodyHeightPx, result.maxBodyPx)
  assert.equal(result.bodyHeightPx, result.maxPanelPx - 76 - 68 - 34 - 2)
})

test('center stage with bottom close button reserves extra vertical breathing room', () => {
  const withoutClose = computeModalBodyLayout({
    variant: 'center',
    windowHeight: 667,
    safeAreaBottom: 0,
    headHeight: 0,
    footHeight: 0,
    contentHeight: 460
  })
  const withClose = computeModalBodyLayout({
    variant: 'center',
    windowHeight: 667,
    safeAreaBottom: 0,
    headHeight: 0,
    footHeight: 0,
    contentHeight: 460,
    extraVerticalReservePx: 60
  })

  assert.equal(withoutClose.isOverflowing, false)
  assert.ok(withClose.maxPanelPx <= withoutClose.maxPanelPx)
  assert.equal(withClose.isOverflowing, false)
})

test('handles unmeasured content and tiny screens safely with minimum body floor', () => {
  const unmeasured = computeModalBodyLayout({
    variant: 'floating',
    windowHeight: 844,
    contentHeight: null
  })
  assert.equal(unmeasured.isOverflowing, false)
  assert.equal(unmeasured.bodyHeightPx, null)

  const tiny = computeModalBodyLayout({
    variant: 'center',
    windowHeight: 320,
    headHeight: 100,
    footHeight: 100,
    contentHeight: 400
  })
  assert.equal(tiny.maxBodyPx, 160)
  assert.equal(tiny.isOverflowing, true)
  assert.equal(tiny.bodyHeightPx, 160)
})
