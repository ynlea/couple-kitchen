import { createPinia } from 'pinia'
import { createApp } from 'vue'

import './app.scss'

const App = createApp({})

App.use(createPinia())

export default App
