import { createPinia, setActivePinia } from 'pinia'
import { parse } from '../src/engine/parser/index'
import { useDocumentStore } from '../src/store/document'
import { useThemeStore } from '../src/store/theme'
import { triggerEditorHighlight } from '../src/sync/editor-to-preview'
import { bindPreviewToEditor, clearAllDecorations } from '../src/sync/preview-to-editor'

console.log('Testing imports and store initialization...')
setActivePinia(createPinia())

try {
  const docStore = useDocumentStore()
  console.log('docStore initialized:', docStore.source.length, 'chars')
  console.log('signals parsed:', docStore.signalCount)
  console.log('waveData exists:', !!docStore.waveData)

  const themeStore = useThemeStore()
  console.log('themeStore initialized:', themeStore.currentTheme)

  console.log('All TS modules loaded and executed successfully without runtime errors!')
} catch (e) {
  console.error('Error during execution:', e)
}
