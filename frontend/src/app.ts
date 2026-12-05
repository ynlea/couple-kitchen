import { createPinia } from 'pinia'
import { createApp } from 'vue'
import { resolveStoredActiveTheme, syncNativeWindowChrome } from './utils/page-theme-meta'

import './app.scss'

const App = createApp({
  onLaunch () {
    syncNativeWindowChrome(resolveStoredActiveTheme())
  }
})

App.use(createPinia())

export default App
