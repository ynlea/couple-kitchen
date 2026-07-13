let pendingTab = ''
const PENDING_TAB_STORAGE_KEY = 'couple-kitchen.pending-tab'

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

Component({
  data: {
    current: pendingTab,
    tabs: [
      { key: 'menu', label: '菜单', route: '/pages/menu/index', icon: '/assets/theme/sakura/icons/menu.png' },
      { key: 'orders', label: '订单', route: '/pages/orders/index', icon: '/assets/theme/sakura/icons/history-file.png' },
      { key: 'discover', label: '发现', route: '/pages/discover/index', icon: '/assets/theme/sakura/icons/discover.png' },
      { key: 'profile', label: '我们', route: '/pages/profile/index', icon: '/assets/theme/sakura/icons/profile.png' }
    ]
  },

  lifetimes: {
    attached () {
      const target = pendingTab || readPendingTab()
      if (target) this.setData({ current: target })
    }
  },

  pageLifetimes: {
    show () {
      this.syncCurrent()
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

      writePendingTab(item.key)
      this.setData({ current: item.key })
      wx.switchTab({
        url: item.route,
        fail: () => this.syncCurrent()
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
