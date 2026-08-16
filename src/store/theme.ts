import { ref } from 'vue'
import { defineStore } from 'pinia'

export type AppTheme = 'light' | 'dark'

const THEME_STORAGE_KEY = 'wavedrom_studio_theme'

export const useThemeStore = defineStore('theme', () => {
  const getSavedTheme = (): AppTheme => {
    try {
      if (typeof localStorage !== 'undefined') {
        const saved = localStorage.getItem(THEME_STORAGE_KEY) as AppTheme | null
        if (saved === 'light' || saved === 'dark') return saved
      }
    } catch {
      // 忽略存储读取异常
    }
    return 'light'
  }

  const currentTheme = ref<AppTheme>(getSavedTheme())

  function applyTheme(theme: AppTheme): void {
    currentTheme.value = theme
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(THEME_STORAGE_KEY, theme)
      }
      if (typeof document !== 'undefined') {
        document.documentElement.setAttribute('data-theme', theme)
      }
    } catch {
      // 忽略异常
    }
  }

  function toggleTheme(): void {
    const nextTheme: AppTheme = currentTheme.value === 'dark' ? 'light' : 'dark'
    applyTheme(nextTheme)
  }

  function init(): void {
    applyTheme(currentTheme.value)
  }

  return {
    currentTheme,
    applyTheme,
    toggleTheme,
    init,
  }
})
