let pendingTab = ''
const PENDING_TAB_STORAGE_KEY = 'couple-kitchen.pending-tab'
const AUTH_TOKEN_STORAGE_KEY = 'couple-meal-auth-token'
const SUBSCRIPTION_TOPUP_CACHE_KEY = 'couple-meal-subscription-topup'
const THEME_STORAGE_KEY = 'couple-meal-theme'
const DEFAULT_THEME = 'sakura'
// Keep in sync with frontend/src/themes/registry.ts registered packs.
const REGISTERED_THEMES = ['sakura', 'warm-cream', 'suzukaze', 'moon-tuantuan']
// Physical filenames under /assets/theme/<theme>/icons/
const TAB_ICON_FILES = {
  menu: 'menu.png',
  orders: 'history-file.png',
  discover: 'discover.png',
  profile: 'profile.png'
}
const TOPUP_BATCH_SIZE = 3
const RECONCILE_EVERY_MS = 60000
const ALL_TOPUP_KINDS = [
  'anniversary_reminder',
  'health_cycle_reminder',
  'medicine_restock_reminder',
  'couple_note_reminder',
  'work_task_completion'
]

let topUpInFlight = false
let lastReconcileAt = 0

function readPendingTab () {
  try {
    const value = wx.getStorageSync(PENDING_TAB_STORAGE_KEY)
    return typeof value === 'string' ? value : ''
  } catch {
    return ''
  }
}

function writePendingTab (value) {
  pendingTab = value
  try {
    wx.setStorageSync(PENDING_TAB_STORAGE_KEY, value)
  } catch {
    // Storage is only a transition hint; route sync remains authoritative.
  }
}

function clearPendingTab () {
  pendingTab = ''
  try {
    wx.removeStorageSync(PENDING_TAB_STORAGE_KEY)
  } catch {
    // Ignore storage cleanup failures.
  }
}

function resolveStoredTheme () {
  try {
    const stored = wx.getStorageSync(THEME_STORAGE_KEY)
    if (typeof stored === 'string' && REGISTERED_THEMES.indexOf(stored) !== -1) {
      return stored
    }
  } catch {
    // Fall through to default theme.
  }
  return DEFAULT_THEME
}

function buildThemeIconPath (theme, fileName) {
  return '/assets/theme/' + theme + '/icons/' + fileName
}

function buildTabs (theme) {
  return [
    { key: 'menu', label: '菜单', route: '/pages/menu/index', icon: buildThemeIconPath(theme, TAB_ICON_FILES.menu) },
    { key: 'orders', label: '订单', route: '/pages/orders/index', icon: buildThemeIconPath(theme, TAB_ICON_FILES.orders) },
    { key: 'discover', label: '发现', route: '/pages/discover/index', icon: buildThemeIconPath(theme, TAB_ICON_FILES.discover) },
    { key: 'profile', label: '我们', route: '/pages/profile/index', icon: buildThemeIconPath(theme, TAB_ICON_FILES.profile) }
  ]
}

Component({
  data: {
    current: pendingTab,
    theme: DEFAULT_THEME,
    tabs: buildTabs(DEFAULT_THEME)
  },

  lifetimes: {
    attached () {
      this.syncTheme()
      const target = pendingTab || readPendingTab()
      if (target) this.setData({ current: target })
      void prefetchTopUpCache()
    }
  },

  pageLifetimes: {
    show () {
      this.syncTheme()
      this.syncCurrent()
      void prefetchTopUpCache()
    }
  },

  methods: {
    navigate (event) {
      const route = normalizeRoute(event.currentTarget.dataset.route)
      const item = this.data.tabs.find(tab => normalizeRoute(tab.route) === route)
      if (!item || normalizeRoute(getCurrentRoute()) === route) {
        this.syncCurrent()
        return
      }

      // Real user gesture: subtle tactile tick and subscription top-up.
      try {
        if (typeof wx !== 'undefined' && typeof wx.vibrateShort === 'function') {
          wx.vibrateShort({ type: 'light' })
        }
      } catch {
        // Ignore unsupported environments.
      }
      topUpSubscriptionsOnTabSwitch()

      writePendingTab(item.key)
      this.setData({ current: item.key })
      wx.switchTab({
        url: item.route,
        fail: () => this.syncCurrent()
      })
    },

    // Re-read theme storage and rebuild tab icon URLs (no Vue resolver available here).
    syncTheme () {
      const theme = resolveStoredTheme()
      if (theme === this.data.theme) return
      this.setData({
        theme,
        tabs: buildTabs(theme)
      })
    },

    syncCurrent () {
      const pending = pendingTab || readPendingTab()
      if (pending) {
        this.setData({ current: pending })

        // Keep the hint while the source page is still the active route. The
        // destination instance clears it once its own page is visible.
        const route = normalizeRoute(getCurrentRoute())
        const target = this.data.tabs.find(tab => tab.key === pending)
        if (!target || normalizeRoute(target.route) === route) {
          clearPendingTab()
        }
        return
      }

      const route = normalizeRoute(getCurrentRoute())
      const item = this.data.tabs.find(tab => normalizeRoute(tab.route) === route)
      if (item) {
        this.setData({ current: item.key })
      }
    }
  }
})

function getCurrentRoute () {
  const pages = getCurrentPages()
  return pages.length ? pages[pages.length - 1].route || '' : ''
}

function normalizeRoute (route) {
  return String(route || '').replace(/^\/+/, '').split(/[?#]/, 1)[0]
}

function topUpSubscriptionsOnTabSwitch () {
  // Only block while the WeChat subscribe UI/call is in flight.
  if (topUpInFlight) return

  const cache = readTopUpCache()
  const token = (cache && cache.token) || readAuthToken()
  let grants = (cache && Array.isArray(cache.grants) ? cache.grants : []).filter(isUsableGrant)
  if (!token || !grants.length) {
    void prefetchTopUpCache(token)
    return
  }

  const batch = pickLowestCountGrants(grants, TOPUP_BATCH_SIZE)
  if (!batch.length) return

  const apiBaseUrl = (cache && cache.apiBaseUrl) || ''
  if (!apiBaseUrl) {
    void prefetchTopUpCache(token)
    return
  }

  topUpInFlight = true
  const templateIds = batch.map(item => item.templateId)

  wx.requestSubscribeMessage({
    tmplIds: templateIds,
    success (result) {
      // Release ASAP so the next tab switch can top up immediately.
      topUpInFlight = false

      const accepted = []
      const rejected = []
      batch.forEach((item, index) => {
        const status = result[templateIds[index]]
        if (status === 'accept') accepted.push(item)
        else if (status === 'reject' || status === 'ban') rejected.push(item)
      })

      if (!accepted.length && !rejected.length) return

      // Optimistic count update before network round-trips.
      const nextGrants = grants.map(item => {
        if (accepted.some(entry => entry.kind === item.kind)) {
          return {
            ...item,
            status: 'accepted',
            availableCount: Math.max(0, Number(item.availableCount) || 0) + 1
          }
        }
        if (rejected.some(entry => entry.kind === item.kind)) {
          return { ...item, status: 'rejected' }
        }
        return item
      })
      writeTopUpCache({
        token,
        apiBaseUrl,
        grants: nextGrants,
        updatedAt: Date.now()
      })
      grants = nextGrants

      const items = [
        ...accepted.map(item => ({ kind: item.kind, status: 'accepted' })),
        ...rejected.map(item => ({ kind: item.kind, status: 'rejected' }))
      ]
      void saveGrantsBatch(apiBaseUrl, token, items)
        .then(() => maybeReconcile(apiBaseUrl, token))
        .catch(() => undefined)
    },
    fail () {
      topUpInFlight = false
    }
  })
}

function pickLowestCountGrants (grants, limit) {
  return grants
    .filter(item => item && item.templateId && item.status !== 'rejected')
    .slice()
    .sort((left, right) => {
      const leftCount = Math.max(0, Number(left.availableCount) || 0)
      const rightCount = Math.max(0, Number(right.availableCount) || 0)
      if (leftCount !== rightCount) return leftCount - rightCount
      return ALL_TOPUP_KINDS.indexOf(left.kind) - ALL_TOPUP_KINDS.indexOf(right.kind)
    })
    .slice(0, limit)
}

function isUsableGrant (item) {
  return item
    && typeof item.kind === 'string'
    && typeof item.templateId === 'string'
    && item.templateId.length > 0
}

function readAuthToken () {
  try {
    const token = wx.getStorageSync(AUTH_TOKEN_STORAGE_KEY)
    return typeof token === 'string' && token ? token : ''
  } catch {
    return ''
  }
}

function readTopUpCache () {
  try {
    const value = wx.getStorageSync(SUBSCRIPTION_TOPUP_CACHE_KEY)
    if (!value || typeof value !== 'object') return null
    return value
  } catch {
    return null
  }
}

function writeTopUpCache (payload) {
  try {
    wx.setStorageSync(SUBSCRIPTION_TOPUP_CACHE_KEY, payload)
  } catch {
    // best-effort
  }
}

function saveGrantsBatch (apiBaseUrl, token, items) {
  if (!items.length) return Promise.resolve()
  return new Promise((resolve, reject) => {
    wx.request({
      url: `${String(apiBaseUrl).replace(/\/$/, '')}/notifications/subscriptions/grants`,
      method: 'POST',
      header: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      data: { items },
      success (response) {
        if (response.statusCode >= 200 && response.statusCode < 300) resolve()
        else reject(new Error(`grant_batch_${response.statusCode}`))
      },
      fail: reject
    })
  })
}

function maybeReconcile (apiBaseUrl, token) {
  const now = Date.now()
  if (now - lastReconcileAt < RECONCILE_EVERY_MS) return Promise.resolve()
  lastReconcileAt = now
  return refreshTopUpCache(apiBaseUrl, token)
}

function prefetchTopUpCache (tokenHint) {
  const token = tokenHint || readAuthToken()
  const cache = readTopUpCache()
  const apiBaseUrl = (cache && cache.apiBaseUrl) || ''
  if (!token || !apiBaseUrl) return Promise.resolve()
  if (cache && Array.isArray(cache.grants) && cache.grants.length) {
    // Already warm; occasional reconcile only.
    return maybeReconcile(apiBaseUrl, token)
  }
  return refreshTopUpCache(apiBaseUrl, token)
}

function refreshTopUpCache (apiBaseUrl, token) {
  return new Promise((resolve) => {
    wx.request({
      url: `${String(apiBaseUrl).replace(/\/$/, '')}/notifications/preferences`,
      method: 'GET',
      header: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      success (response) {
        if (response.statusCode < 200 || response.statusCode >= 300) {
          resolve()
          return
        }
        const body = response.data || {}
        const grants = Array.isArray(body.grants) ? body.grants : []
        writeTopUpCache({
          token,
          apiBaseUrl: String(apiBaseUrl).replace(/\/$/, ''),
          grants,
          updatedAt: Date.now()
        })
        lastReconcileAt = Date.now()
        resolve()
      },
      fail: () => resolve()
    })
  })
}
