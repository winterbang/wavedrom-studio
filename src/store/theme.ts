import { ref } from 'vue'
import { defineStore } from 'pinia'

export type AppTheme = 'light' | 'dark'

const THEME_STORAGE_KEY = 'wavedrom_studio_theme'

export const useThemeStore = defineStore('theme', () => {
  const savedTheme = localStorage.getItem(THEME_STORAGE_KEY) as AppTheme | null
  const currentTheme = ref<AppTheme>(savedTheme || 'light')

  function applyTheme(theme: AppTheme): void {
    currentTheme.value = theme
    localStorage.setItem(THEME_STORAGE_KEY, theme)
    document.documentElement.setAttribute('data-theme', theme)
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
