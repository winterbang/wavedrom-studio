<template>
  <div class="app">
    <!-- 标题栏 -->
    <header class="app-header">
      <div class="app-header__brand">
        <span class="app-header__logo">〜</span>
        <span class="app-header__name">WaveDrom Studio</span>
      </div>

      <div class="app-header__file" v-if="docStore.fileName || docStore.isDirty">
        <span class="app-header__filename">{{ docStore.fileName ?? '未命名' }}</span>
        <span v-if="docStore.isDirty" class="app-header__dirty" title="未保存">●</span>
      </div>

      <nav class="app-header__actions">
        <button class="header-btn" @click="showTemplateDialog = true" title="时序图模板库 (Ctrl+T)">模板库</button>
        <button class="header-btn" @click="showExportDialog = true" title="导出 SVG / PNG (Ctrl+E)">导出...</button>
        <div class="header-divider" />
        <button class="header-btn" @click="newFile" title="新建 (Ctrl+N)">新建</button>
        <button class="header-btn" @click="openFile" title="打开 (Ctrl+O)">打开</button>
        <button class="header-btn" @click="saveFile" title="保存 (Ctrl+S)">保存</button>
        <div class="header-divider" />
        <button
          class="header-btn header-btn--theme"
          @click="themeStore.toggleTheme"
          :title="`切换到${themeStore.currentTheme === 'light' ? '深色' : '浅色'}主题`"
        >
          {{ themeStore.currentTheme === 'light' ? '🌙 深色模式' : '☀ 浅色模式' }}
        </button>
        <div class="header-divider" />
        <div class="format-badge" :class="docStore.sourceFormat === 'json' ? 'format-badge--json' : 'format-badge--js'">
          {{ docStore.sourceFormat === 'json' ? 'JSON' : 'JS' }}
        </div>
      </nav>
    </header>

    <!-- 主内容区 -->
    <main class="app-main">
      <AppLayout>
        <template #preview>
          <WavePreview :editor="editorInstance" />
        </template>
        <template #editor>
          <CodeEditor @ready="onEditorReady" />
        </template>
      </AppLayout>

      <!-- 右下角波形字符速查面板 -->
      <WaveCharPanel :editor="editorInstance" />
    </main>

    <!-- 状态栏 -->
    <footer class="app-statusbar">
      <span v-if="docStore.parseError" class="statusbar-error">
        ✖ {{ docStore.parseError }}
      </span>
      <span v-else class="statusbar-ok">
        {{ docStore.signalCount }} 信号 · {{ docStore.maxCycles }} 周期
      </span>
      <span class="statusbar-spacer" />
      <span class="statusbar-item">UTF-8</span>
    </footer>
  </div>

  <!-- 模板库弹窗 -->
  <TemplatePanel v-if="showTemplateDialog" @close="showTemplateDialog = false" />

  <!-- 导出对话框 -->
  <ExportDialog v-if="showExportDialog" @close="showExportDialog = false" />

  <!-- 隐藏的文件输入 -->
  <input ref="fileInputRef" type="file" accept=".json,.js,.wavejson,.wds" style="display:none" @change="onFileSelected" />
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import AppLayout from './components/AppLayout.vue'
import WavePreview from './components/WavePreview.vue'
import CodeEditor from './components/CodeEditor.vue'
import TemplatePanel from './components/TemplatePanel.vue'
import ExportDialog from './components/ExportDialog.vue'
import WaveCharPanel from './components/WaveCharPanel.vue'
import { useDocumentStore } from './store/document'
import { useThemeStore } from './store/theme'
import type * as Monaco from 'monaco-editor'

const docStore = useDocumentStore()
const themeStore = useThemeStore()
const editorInstance = ref<Monaco.editor.IStandaloneCodeEditor | null>(null)
const fileInputRef = ref<HTMLInputElement | null>(null)
const showTemplateDialog = ref(false)
const showExportDialog = ref(false)

onMounted(() => {
  themeStore.init()
})

function onEditorReady(editor: Monaco.editor.IStandaloneCodeEditor): void {
  editorInstance.value = editor
}

// =================== 文件操作 ===================

function newFile(): void {
  if (docStore.isDirty && !confirm('有未保存的修改，确定新建吗？')) return
  docStore.newFile()
}

function openFile(): void {
  fileInputRef.value?.click()
}

async function onFileSelected(e: Event): Promise<void> {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  const content = await file.text()
  docStore.openFile(content, file.name)
  input.value = ''
}

async function saveFile(): Promise<void> {
  const content = docStore.source
  const fileName = docStore.fileName ?? 'waveform.json'

  // 优先使用 File System Access API
  if ('showSaveFilePicker' in window) {
    try {
      const handle = await (window as unknown as {
        showSaveFilePicker: (opts: unknown) => Promise<FileSystemFileHandle>
      }).showSaveFilePicker({
        suggestedName: fileName,
        types: [{ description: 'WaveJSON', accept: { 'application/json': ['.json', '.wavejson', '.wds'] } }],
      })
      const writable = await handle.createWritable()
      await writable.write(content)
      await writable.close()
      docStore.markSaved(handle.name)
      return
    } catch {
      // 用户取消，降级处理
    }
  }

  // 降级：触发下载
  const blob = new Blob([content], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  URL.revokeObjectURL(url)
  docStore.markSaved()
}

// =================== 键盘快捷键 ===================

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

onMounted(() => {
  docStore.init()
  setupKeyboard()
})
</script>

<style scoped>
.app {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
}

/* 标题栏 */
.app-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 16px;
  height: 42px;
  background: var(--color-header-bg);
  border-bottom: 1px solid var(--color-border);
  flex-shrink: 0;
  user-select: none;
}

.app-header__brand {
  display: flex;
  align-items: center;
  gap: 8px;
}

.app-header__logo {
  font-size: 20px;
  color: var(--color-accent);
}

.app-header__name {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
  letter-spacing: -0.02em;
}

.app-header__file {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  background: var(--color-chip-bg);
  border-radius: 4px;
  font-size: 12px;
  color: var(--color-text-muted);
}

.app-header__dirty {
  color: var(--color-warning);
  font-size: 10px;
}

.app-header__actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 6px;
}

.header-btn {
  padding: 4px 10px;
  font-size: 13px;
  background: transparent;
  border: 1px solid var(--color-border);
  border-radius: 5px;
  color: var(--color-text);
  cursor: pointer;
  transition: background 0.1s;
}

.header-btn:hover {
  background: var(--color-btn-hover);
}

.header-divider {
  width: 1px;
  height: 16px;
  background: var(--color-border);
}

.format-badge {
  padding: 2px 7px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.05em;
}

.format-badge--json {
  background: rgba(88, 166, 255, 0.15);
  color: #58a6ff;
}

.format-badge--js {
  background: rgba(255, 166, 87, 0.15);
  color: #ffa657;
}

/* 主内容区 */
.app-main {
  flex: 1;
  overflow: hidden;
}

/* 状态栏 */
.app-statusbar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 16px;
  height: 24px;
  background: var(--color-statusbar-bg);
  border-top: 1px solid var(--color-border);
  flex-shrink: 0;
  font-size: 12px;
}

.statusbar-error {
  color: var(--color-error);
}

.statusbar-ok {
  color: var(--color-text-muted);
}

.statusbar-spacer {
  flex: 1;
}

.statusbar-item {
  color: var(--color-text-muted);
}
</style>
