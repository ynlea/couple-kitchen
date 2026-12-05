import { strict as assert } from 'node:assert'
import test from 'node:test'
import {
  createTabSwitchController,
  normalizeTabRoute,
  resolveTabKeyByRoute
} from '../src/utils/tab-bar'

test('normalizeTabRoute strips leading slashes and query params', () => {
  assert.equal(normalizeTabRoute('/pages/menu/index?foo=1#bar'), 'pages/menu/index')
  assert.equal(normalizeTabRoute('pages/orders/index'), 'pages/orders/index')
  assert.equal(resolveTabKeyByRoute('/pages/discover/index'), 'discover')
  assert.equal(resolveTabKeyByRoute('/pages-profile/theme/index'), null)
})

test('switches tabs reliably based on actual current route and clears pending state', async () => {
  let activeRoute = 'pages/profile/index'
  const switched: string[] = []
  const observedTargets: Array<string | null> = []

  const controller = createTabSwitchController({
    getCurrentRoute: () => activeRoute,
    switchTab: async (route) => {
      switched.push(route)
      activeRoute = normalizeTabRoute(route)
    },
    onTargetChange: (target) => observedTargets.push(target),
    resetTimeoutMs: 50
  })

  const ok = await controller.selectTab('menu')
  assert.equal(ok, true)
  assert.deepEqual(switched, ['/pages/menu/index'])
  assert.deepEqual(observedTargets, ['menu', null])
  assert.equal(controller.resolveActiveTab('menu'), 'menu')
})

test('does not issue redundant switch when already on current tab', async () => {
  const switched: string[] = []
  const controller = createTabSwitchController({
    getCurrentRoute: () => '/pages/orders/index',
    switchTab: async (route) => {
      switched.push(route)
    }
  })

  const ok = await controller.selectTab('orders')
  assert.equal(ok, false)
  assert.deepEqual(switched, [])
})

test('remains clickable even if tap feedback throws or switchTab rejects once', async () => {
  let activeRoute = 'pages/profile/index'
  let shouldFail = true
  const switched: string[] = []

  const controller = createTabSwitchController({
    getCurrentRoute: () => activeRoute,
    onTapFeedback: () => {
      throw new Error('subscribe dialog unavailable')
    },
    switchTab: async (route) => {
      switched.push(route)
      if (shouldFail) {
        shouldFail = false
        throw new Error('switchTab busy')
      }
      activeRoute = normalizeTabRoute(route)
    },
    resetTimeoutMs: 50
  })

  assert.equal(await controller.selectTab('discover'), false)
  assert.equal(controller.getPendingTarget(), null)
  assert.equal(await controller.selectTab('discover'), true)
  assert.deepEqual(switched, ['/pages/discover/index', '/pages/discover/index'])
})
