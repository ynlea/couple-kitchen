import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import test from 'node:test'

const repoRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..')
const componentPath = join(repoRoot, 'frontend/src/custom-tab-bar/index.js')
const componentSource = readFileSync(componentPath, 'utf8')

function createComponent (pageRoute, current = 'menu') {
  let definition
  let activeRoute = pageRoute
  const switchCalls = []
  const storage = new Map()

  const context = {
    Component (value) {
      definition = value
    },
    getCurrentPages () {
      return [{ route: activeRoute }]
    },
    wx: {
      getStorageSync (key) {
        return storage.get(key)
      },
      setStorageSync (key, value) {
        storage.set(key, value)
      },
      removeStorageSync (key) {
        storage.delete(key)
      },
      switchTab ({ url, success }) {
        switchCalls.push(url)
        activeRoute = url
        success?.()
      }
    }
  }

  vm.runInNewContext(componentSource, context)

  const instance = {
    data: {
      ...definition.data,
      current
    },
    setData (next) {
      Object.assign(this.data, next)
    }
  }
  Object.assign(instance, definition.methods)

  return {
    definition,
    instance,
    storage,
    switchCalls,
    setActiveRoute (route) {
      activeRoute = route
    }
  }
}

test('switches from a stale selected state using the actual current route', () => {
  const { definition, instance, switchCalls } = createComponent('pages/orders/index', 'menu')

  definition.methods.navigate.call(instance, {
    currentTarget: { dataset: { route: '/pages/menu/index' } }
  })

  assert.deepEqual(switchCalls, ['/pages/menu/index'])
  assert.equal(instance.data.current, 'menu')
})

test('clicking discover always uses the discover route', () => {
  const { definition, instance, switchCalls } = createComponent('pages/orders/index')

  definition.methods.navigate.call(instance, {
    currentTarget: { dataset: { route: '/pages/discover/index' } }
  })

  assert.deepEqual(switchCalls, ['/pages/discover/index'])
  assert.equal(instance.data.current, 'discover')
})

test('does not issue a redundant switch for the actual current tab', () => {
  const { definition, instance, switchCalls } = createComponent('/pages/orders/index', 'menu')

  definition.methods.navigate.call(instance, {
    currentTarget: { dataset: { route: '/pages/orders/index' } }
  })

  assert.deepEqual(switchCalls, [])
  assert.equal(instance.data.current, 'orders')
})

test('keeps the pending target during the source page show transition', () => {
  const { definition, instance, setActiveRoute } = createComponent('pages/menu/index', 'menu')

  definition.methods.navigate.call(instance, {
    currentTarget: { dataset: { route: '/pages/discover/index' } }
  })

  setActiveRoute('pages/menu/index')
  definition.pageLifetimes.show.call(instance)

  assert.equal(instance.data.current, 'discover')
})

test('syncs a reused destination instance before page rendering', () => {
  const { definition, instance } = createComponent('pages/discover/index', 'orders')

  definition.pageLifetimes.show.call(instance)

  assert.equal(instance.data.current, 'discover')
})

test('registers a guarded component show hook for reused tab instances', () => {
  const { definition } = createComponent('pages/menu/index')

  assert.equal(typeof definition.pageLifetimes?.show, 'function')
})

test('falls back to sakura when storage contains a removed theme name', () => {
  const { definition, instance, storage } = createComponent('pages/menu/index')
  storage.set('couple-meal-theme', 'suzukaze')
  instance.data.theme = 'warm-cream'

  definition.methods.syncTheme.call(instance)

  assert.equal(instance.data.theme, 'sakura')
  assert.equal(instance.data.tabs[0].icon, '/assets/theme/sakura/icons/menu.png')
})
