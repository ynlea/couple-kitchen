import { createPinia } from 'pinia'
import { createApp } from 'vue'

import './app.scss'

const App = createApp({
  onShow () {
    console.log('Couple meal app onShow.')
  }
})

App.use(createPinia())

export default App
