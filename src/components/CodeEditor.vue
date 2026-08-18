<template>
  <div class="relative h-full w-full">
    <div class="h-full w-full" ref="editorContainerRef" />
    <button
      class="absolute right-3 top-3 z-20 rounded-md border border-[var(--color-border)] bg-[var(--color-header-bg)] p-2 text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
      title="复制 JSON"
      @click="copyJson"
    >
      <Copy :size="16" />
    </button>
    <div
      v-if="copySuccess"
      class="absolute right-3 top-14 z-30 rounded-md border border-[var(--color-border)] bg-[var(--color-header-bg)] px-3 py-2 text-xs text-[var(--color-text)] shadow-lg"
    >
      复制成功
    </div>
    <div
      v-if="copyError"
      class="absolute right-3 top-14 z-30 rounded-md border border-[var(--color-error)] bg-[var(--color-header-bg)] px-3 py-2 text-xs text-[var(--color-error)] shadow-lg"
    >
      复制失败
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue'
import * as monaco from 'monaco-editor'
import { Copy } from '@lucide/vue'
import { useDocumentStore } from '../store/document'
import { useThemeStore } from '../store/theme'
import { bindEditorToPreview } from '../sync/editor-to-preview'

// Monaco Worker 配置（Vite 环境）
import editorWorker from 'monaco-editor/esm/vs/editor/editor.worker.js?worker'
import jsonWorker from 'monaco-editor/esm/vs/language/json/json.worker.js?worker'

self.MonacoEnvironment = {
  getWorker(_: string, label: string) {
    if (label === 'json') return new jsonWorker()
    return new editorWorker()
  },
}

const emit = defineEmits<{
  (e: 'ready', editor: monaco.editor.IStandaloneCodeEditor): void
}>()

const docStore = useDocumentStore()
const themeStore = useThemeStore()
const editorContainerRef = ref<HTMLElement | null>(null)
let editor: monaco.editor.IStandaloneCodeEditor | null = null
let editorToPreviewDisposable: monaco.IDisposable | null = null
let applyingTabSwitch = false
const copySuccess = ref(false)
const copyError = ref(false)

// =================== 初始化 ===================

onMounted(async () => {
  if (!editorContainerRef.value) return

  // 注册 WaveJSON 语言及深浅色主题
  registerWaveJsonLanguage()

  const initialTheme = themeStore.currentTheme === 'dark' ? 'wavejson-dark' : 'wavejson-light'

  editor = monaco.editor.create(editorContainerRef.value, {
    value: docStore.source,
    language: 'wavejson',
    theme: initialTheme,
    fontSize: 14,
    fontFamily: '"JetBrains Mono", "Fira Code", "Cascadia Code", monospace',
    fontLigatures: true,
    lineNumbers: 'on',
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    automaticLayout: true,
    tabSize: 2,
    wordWrap: 'off',
    renderLineHighlight: 'gutter',
    cursorBlinking: 'smooth',
    smoothScrolling: true,
    padding: { top: 12, bottom: 12 },
    bracketPairColorization: { enabled: true },
    formatOnPaste: true,
    formatOnType: false,
  })

  // 内容变化 → 更新 store（带防抖）
  editor.onDidChangeModelContent(() => {
    if (applyingTabSwitch) return
    const value = editor!.getValue()
    docStore.updateSource(value)
  })

  // 绑定编辑器→预览高亮
  bindEditorHighlight()

  emit('ready', editor)
})

function bindEditorHighlight(): void {
  if (!editor) return
  editorToPreviewDisposable?.dispose()
  editorToPreviewDisposable = bindEditorToPreview(
    editor,
    () => docStore.positionMap,
    () => document.getElementById('WaveDrom_Display_0')
  )
}

async function copyJson(): Promise<void> {
  try {
    await navigator.clipboard.writeText(docStore.source)
    copySuccess.value = true
    setTimeout(() => {
      copySuccess.value = false
    }, 2000)
  } catch (error) {
    console.error('[CodeEditor] 复制 JSON 失败:', error)
    copyError.value = true
    setTimeout(() => {
      copyError.value = false
    }, 2000)
  }
}

// 监听主题变化更新 Monaco 主题
watch(
  () => themeStore.currentTheme,
  (newTheme) => {
    monaco.editor.setTheme(newTheme === 'dark' ? 'wavejson-dark' : 'wavejson-light')
  }
)

// store 的 positionMap 变化时重新绑定高亮（SVG 重新渲染了）
watch(() => docStore.positionMap, bindEditorHighlight)

// 切换文档时同步 Monaco 内容
watch(() => docStore.activeTabId, () => {
  if (!editor) return
  applyingTabSwitch = true
  editor.setValue(docStore.source)
  applyingTabSwitch = false
})

// 程序化替换源码（应用模板/打开文件等）时同步编辑器
watch(() => docStore.sourceRevision, () => {
  if (!editor) return
  applyingTabSwitch = true
  editor.setValue(docStore.source)
  applyingTabSwitch = false
})

onUnmounted(() => {
  editorToPreviewDisposable?.dispose()
  editor?.dispose()
})

// =================== WaveJSON 语言定义 ===================

function registerWaveJsonLanguage(): void {
  // 避免重复注册
  if (monaco.languages.getLanguages().some((l) => l.id === 'wavejson')) return

  monaco.languages.register({ id: 'wavejson' })

  // 语法高亮 Tokenizer
  monaco.languages.setMonarchTokensProvider('wavejson', {
    tokenizer: {
      root: [
        [/[{}[\]:,]/, 'delimiter'],
        [/"(\w+)"\s*:/, 'keyword'],
        [/'(\w+)'\s*:/, 'keyword'],
        [/(\w+)\s*:/, 'keyword'],
        [/"wave"\s*:\s*"/, { token: 'keyword', next: '@waveString' }],
        [/'wave'\s*:\s*'/, { token: 'keyword', next: '@waveSingleString' }],
        [/"[^"]*"/, 'string'],
        [/'[^']*'/, 'string'],
        [/-?\d+(\.\d+)?/, 'number'],
        [/\/\/.*$/, 'comment'],
        [/\/\*/, 'comment', '@comment'],
        [/\s+/, 'white'],
      ],
      waveString: [
        [/[pPnNhHlL]/, 'wave-clock'],
        [/[01]/, 'wave-binary'],
        [/[xz]/, 'wave-unknown'],
        [/[=2-9]/, 'wave-data'],
        [/[ud]/, 'wave-pull'],
        [/[.|]/, 'wave-dot'],
        [/"/, { token: 'string', next: '@pop' }],
      ],
      waveSingleString: [
        [/[pPnNhHlL]/, 'wave-clock'],
        [/[01]/, 'wave-binary'],
        [/[xz]/, 'wave-unknown'],
        [/[=2-9]/, 'wave-data'],
        [/[ud]/, 'wave-pull'],
        [/[.|]/, 'wave-dot'],
        [/'/, { token: 'string', next: '@pop' }],
      ],
      comment: [
        [/[^/*]+/, 'comment'],
        [/\*\//, 'comment', '@pop'],
        [/[/*]/, 'comment'],
      ],
    },
  })

  // 深色主题
  monaco.editor.defineTheme('wavejson-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '6a737d', fontStyle: 'italic' },
      { token: 'keyword', foreground: '79b8ff' },
      { token: 'string', foreground: '9ecbff' },
      { token: 'number', foreground: 'f8c555' },
      { token: 'delimiter', foreground: 'e1e4e8' },
      { token: 'wave-clock', foreground: '79c0ff', fontStyle: 'bold' },
      { token: 'wave-binary', foreground: '56d364' },
      { token: 'wave-unknown', foreground: 'f85149' },
      { token: 'wave-data', foreground: 'ffa657' },
      { token: 'wave-pull', foreground: 'bc8cff' },
      { token: 'wave-dot', foreground: '6e7681' },
    ],
    colors: {
      'editor.background': '#0d1117',
      'editor.foreground': '#e6edf3',
      'editorLineNumber.foreground': '#484f58',
      'editorLineNumber.activeForeground': '#e6edf3',
      'editor.lineHighlightBackground': '#161b22',
      'editor.selectionBackground': '#264f7840',
      'editorCursor.foreground': '#58a6ff',
    },
  })

  // 浅色主题
  monaco.editor.defineTheme('wavejson-light', {
    base: 'vs',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '6e7781', fontStyle: 'italic' },
      { token: 'keyword', foreground: '0550ae' },
      { token: 'string', foreground: '0a3069' },
      { token: 'number', foreground: '953800' },
      { token: 'delimiter', foreground: '24292f' },
      { token: 'wave-clock', foreground: '0969da', fontStyle: 'bold' },
      { token: 'wave-binary', foreground: '1a7f37' },
      { token: 'wave-unknown', foreground: 'cf222e' },
      { token: 'wave-data', foreground: '953800' },
      { token: 'wave-pull', foreground: '8250df' },
      { token: 'wave-dot', foreground: '8c959f' },
    ],
    colors: {
      'editor.background': '#ffffff',
      'editor.foreground': '#1f2328',
      'editorLineNumber.foreground': '#8c959f',
      'editorLineNumber.activeForeground': '#1f2328',
      'editor.lineHighlightBackground': '#f6f8fa',
      'editor.selectionBackground': '#b6e3ff50',
      'editorCursor.foreground': '#0969da',
    },
  })

  // Hover Provider（波形字符说明）
  monaco.languages.registerHoverProvider('wavejson', {
    provideHover(model, position) {
      const word = model.getWordAtPosition(position)
      if (!word) return null

      const lineContent = model.getLineContent(position.lineNumber)
      const isInWaveField = /"wave"\s*:\s*"/.test(lineContent) || /'wave'\s*:\s*'/.test(lineContent)
      if (!isInWaveField) return null

      const char = word.word[0]
      const info = WAVE_CHAR_INFO[char]
      if (!info) return null

      return {
        range: new monaco.Range(
          position.lineNumber, word.startColumn,
          position.lineNumber, word.startColumn + 1
        ),
        contents: [
          { value: `**波形字符: \`${char}\`**` },
          { value: info.description },
          { value: `预览: \`${info.preview}\`` },
        ],
      }
    },
  })

  // 补全 Provider
  monaco.languages.registerCompletionItemProvider('wavejson', {
    triggerCharacters: ['"', "'", ':'],
    provideCompletionItems(model, position) {
      const lineContent = model.getLineContent(position.lineNumber)
      const suggestions: monaco.languages.CompletionItem[] = []
      const range = new monaco.Range(position.lineNumber, position.column, position.lineNumber, position.column)

      // 字段名补全
      if (/^\s*[{"']?\s*$/.test(lineContent.slice(0, position.column))) {
        const fields = ['name', 'wave', 'node', 'phase', 'period', 'data']
        fields.forEach((f) => {
          suggestions.push({
            label: f,
            kind: monaco.languages.CompletionItemKind.Field,
            insertText: `"${f}": `,
            range,
          })
        })
      }

      return { suggestions }
    },
  })
}

// 波形字符知识库
const WAVE_CHAR_INFO: Record<string, { description: string; preview: string }> = {
  p: { description: '正时钟脉冲（上升沿触发），绘制 ‾|_|‾ 形状', preview: '‾|_' },
  P: { description: '正时钟脉冲 + 箭头标注', preview: '‾↑_' },
  n: { description: '负时钟脉冲（下降沿触发），绘制 _|‾|_ 形状', preview: '_|‾' },
  N: { description: '负时钟脉冲 + 箭头标注', preview: '_↓‾' },
  '0': { description: '低电平信号', preview: '___' },
  '1': { description: '高电平信号', preview: '‾‾‾' },
  x: { description: '不定态（Unknown）', preview: 'XXX' },
  z: { description: '高阻态（Hi-Z）', preview: '---' },
  '=': { description: '数据有效（可用 data 字段指定标注文字）', preview: '═══' },
  u: { description: '上拉（Pull-up）', preview: '↑‾‾' },
  d: { description: '下拉（Pull-down）', preview: '↓__' },
  '.': { description: '延续上一个状态（重复前一字符）', preview: '···' },
  '|': { description: '间隔线（竖线分隔）', preview: ' | ' },
  h: { description: '高电平（时钟风格，相当于 1）', preview: '‾‾‾' },
  l: { description: '低电平（时钟风格，相当于 0）', preview: '___' },
}
</script>
