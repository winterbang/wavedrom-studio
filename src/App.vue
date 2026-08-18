<template>
  <div class="flex h-screen flex-col overflow-hidden">
    <AppHeader
      @template="showTemplateDialog = true"
      @export="showExportDialog = true"
      @new-file="newFile"
      @open-file="openFile"
      @save-file="saveFile"
      @toggle-theme="themeStore.toggleTheme"
      @request-close-tab="requestCloseTab"
    />

    <main class="flex-1 overflow-hidden">
      <AppLayout>
        <template #preview>
          <WavePreview :editor="editorInstance" />
        </template>
        <template #editor>
          <CodeEditor @ready="onEditorReady" />
        </template>
      </AppLayout>

      <WaveCharPanel :editor="editorInstance" />
    </main>

    <StatusBar />
  </div>

  <TemplatePanel v-if="showTemplateDialog" @close="showTemplateDialog = false" />
  <ExportDialog v-if="showExportDialog" @close="showExportDialog = false" />

  <ConfirmDialog
    :open="Boolean(pendingCloseTabId)"
    title="关闭文档"
    message="确定关闭该文档吗？未保存的修改会丢失。"
    confirm-text="关闭"
    cancel-text="取消"
    danger
    @confirm="confirmCloseNow"
    @cancel="pendingCloseTabId = null"
  />

  <input
    ref="fileInputRef"
    type="file"
    accept=".json,.js,.wavejson,.wds"
    style="display:none"
    @change="onFileSelected"
  />

  <div
    v-if="importError"
    class="fixed left-1/2 top-4 z-[1100] -translate-x-1/2 rounded-md border border-[var(--color-error)] bg-[var(--color-header-bg)] px-4 py-2 text-xs text-[var(--color-error)] shadow-lg"
  >
    {{ importError }}
  </div>
</template>

<script setup lang="ts">
import { ref, shallowRef, onMounted } from 'vue'
import AppHeader from './components/AppHeader.vue'
import AppLayout from './components/AppLayout.vue'
import WavePreview from './components/WavePreview.vue'
import CodeEditor from './components/CodeEditor.vue'
import TemplatePanel from './components/TemplatePanel.vue'
import ExportDialog from './components/ExportDialog.vue'
import WaveCharPanel from './components/WaveCharPanel.vue'
import ConfirmDialog from './components/ConfirmDialog.vue'
import StatusBar from './components/StatusBar.vue'
import { useDocumentStore } from './store/document'
import { useThemeStore } from './store/theme'
import { parse } from './engine/parser'
import type * as Monaco from 'monaco-editor'

const docStore = useDocumentStore()
const themeStore = useThemeStore()
const editorInstance = shallowRef<Monaco.editor.IStandaloneCodeEditor | null>(null)
const fileInputRef = ref<HTMLInputElement | null>(null)
const showTemplateDialog = ref(false)
const showExportDialog = ref(false)
const pendingCloseTabId = ref<string | null>(null)
const importError = ref<string | null>(null)

onMounted(() => {
  themeStore.init()
  docStore.init()
  setupKeyboard()
})

function onEditorReady(editor: Monaco.editor.IStandaloneCodeEditor): void {
  editorInstance.value = editor
}

function requestCloseTab(id: string): void {
  if (docStore.tabs.length <= 1) return
  pendingCloseTabId.value = id
}

function confirmCloseNow(): void {
  if (pendingCloseTabId.value) {
    docStore.closeTab(pendingCloseTabId.value)
  }
  pendingCloseTabId.value = null
}

function newFile(): void {
  docStore.addTab()
}

function openFile(): void {
  fileInputRef.value?.click()
}

async function onFileSelected(e: Event): Promise<void> {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  const content = await file.text()
  const result = parse(content)
  if (result.error) {
    importError.value = `导入失败：${result.error}`
    setTimeout(() => {
      importError.value = null
    }, 3000)
    input.value = ''
    return
  }
  docStore.openFileInNewTab(content, file.name)
  input.value = ''
}

async function saveFile(): Promise<void> {
  const content = docStore.source
  const fileName = buildProjectFileName()
  const blob = new Blob([content], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  docStore.markSaved()
}

function buildProjectFileName(): string {
  const base = docStore.projectName.trim().replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, '_') || 'waveform'
  return `${base}.json`
}

function setupKeyboard(): void {
  window.addEventListener('keydown', (e: KeyboardEvent) => {
    const ctrl = e.ctrlKey || e.metaKey
    if (!ctrl) return

    switch (e.key.toLowerCase()) {
      case 'n': e.preventDefault(); newFile(); break
      case 'o': e.preventDefault(); openFile(); break
      case 's': e.preventDefault(); saveFile(); break
      case 't': e.preventDefault(); showTemplateDialog.value = true; break
      case 'e': e.preventDefault(); showExportDialog.value = true; break
    }
  })
}
</script>
