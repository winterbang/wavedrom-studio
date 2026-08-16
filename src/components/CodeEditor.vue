<template>
  <div class="code-editor" ref="editorContainerRef" />
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue'
import * as monaco from 'monaco-editor'
import { useDocumentStore } from '../store/document'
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
const editorContainerRef = ref<HTMLElement | null>(null)
let editor: monaco.editor.IStandaloneCodeEditor | null = null
let editorToPreviewDisposable: monaco.IDisposable | null = null

// =================== 初始化 ===================

onMounted(async () => {
  if (!editorContainerRef.value) return

  // 注册 WaveJSON 语言
  registerWaveJsonLanguage()

  editor = monaco.editor.create(editorContainerRef.value, {
    value: docStore.source,
    language: 'wavejson',
    theme: 'wavejson-dark',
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

// store 的 positionMap 变化时重新绑定高亮（SVG 重新渲染了）
watch(() => docStore.positionMap, bindEditorHighlight)

onUnmounted(() => {
  editorToPreviewDisposable?.dispose()
  editor?.dispose()
})

// =================== WaveJSON 语言注册 ===================

function registerWaveJsonLanguage(): void {
  // 注册语言 ID
  monaco.languages.register({ id: 'wavejson' })

  // 语法高亮（简单 tokenizer）
  monaco.languages.setMonarchTokensProvider('wavejson', {
    tokenizer: {
      root: [
        // 注释（JS 对象格式支持）
        [/\/\/.*$/, 'comment'],
        [/\/\*/, 'comment', '@comment'],
        // 波形字符串高亮（wave 字段值中的字符）
        [/"wave"\s*:\s*"/, { token: 'string', next: '@waveString' }],
        [/'wave'\s*:\s*'/, { token: 'string', next: '@waveStringSingle' }],
        // 字符串
        [/"([^"\\]|\\.)*"/, 'string'],
        [/'([^'\\]|\\.)*'/, 'string'],
        // 数字
        [/-?\d+(\.\d+)?/, 'number'],
        // 关键字/字段名
        [/(signal|name|wave|node|phase|period|config|hscale|data)(?=\s*:)/, 'keyword'],
        // 标点
        [/[{}[\],:]/, 'delimiter'],
      ],
      waveString: [
        // 波形字符颜色区分
        [/[pPnN]/, 'wave-clock'],
        [/[01]/, 'wave-binary'],
        [/[xz]/, 'wave-unknown'],
        [/[=2-9]/, 'wave-data'],
        [/[ud]/, 'wave-pull'],
        [/[.|]/, 'wave-dot'],
        [/"/, { token: 'string', next: '@pop' }],
      ],
      waveStringSingle: [
        [/[pPnN]/, 'wave-clock'],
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

<style scoped>
.code-editor {
  width: 100%;
  height: 100%;
}
</style>
