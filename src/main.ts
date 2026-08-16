import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import './style.css'

// wavedrom 是 UMD 格式，通过 index.html script 标签加载
// 见 index.html 中的 <script src="/wavedrom/...">

const app = createApp(App)
app.use(createPinia())
app.mount('#app')

