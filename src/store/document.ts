/**
 * 文档 Store
 * 管理多个 WaveJSON 文档、当前活动文档、解析状态与渲染结果
 */
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { parse } from '../engine/parser'
import { debounce } from '../utils/debounce'
import type { PositionMap } from '../engine/parser/position-map'

const DEFAULT_WAVEJSON = `{
  "signal": [
    { "name": "clk",   "wave": "p.....|..." },
    { "name": "Data",  "wave": "x.345x|=.x", "data": ["head", "body", "tail", "data"] },
    { "name": "Request","wave": "0.1..0|1.0" },
    {},
    { "name": "Ack",   "wave": "1.....|01." }
  ]
}`

const STORAGE_KEY = 'wavedrom_studio_documents'
const LEGACY_STORAGE_KEY = 'wavedrom_studio_document'

interface TabDocument {
  id: string
  source: string
  projectName: string
  fileName: string | null
  isDirty: boolean
}

interface PersistedDocuments {
  activeId: string | null
  tabs: TabDocument[]
}

function makeId(): string {
  return `doc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

function createTab(): TabDocument {
  return {
    id: makeId(),
    source: DEFAULT_WAVEJSON,
    projectName: '未命名',
    fileName: null,
    isDirty: false,
  }
}

function stripExtension(name: string): string {
  return name.replace(/\.[^/.]+$/, '') || '未命名'
}

function loadPersisted(): PersistedDocuments {
  const fallback = createTab()

  try {
    if (typeof localStorage === 'undefined') {
      return { activeId: fallback.id, tabs: [fallback] }
    }

    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY)
      if (legacyRaw) {
        try {
          const legacy = JSON.parse(legacyRaw) as Partial<TabDocument>
          if (typeof legacy.source === 'string') {
            const migrated = createTab()
            migrated.source = legacy.source
            migrated.projectName = typeof legacy.projectName === 'string' ? legacy.projectName : '未命名'
            migrated.fileName = typeof legacy.fileName === 'string' ? legacy.fileName : null
            return { activeId: migrated.id, tabs: [migrated] }
          }
        } catch {
          // 忽略旧数据迁移异常
        }
      }
      return { activeId: fallback.id, tabs: [fallback] }
    }

    const data = JSON.parse(raw) as Partial<PersistedDocuments>
    const tabs = Array.isArray(data.tabs)
      ? data.tabs
          .filter((tab): tab is TabDocument => Boolean(tab && typeof tab.id === 'string' && typeof tab.source === 'string'))
          .map((tab) => ({
            id: tab.id,
            source: tab.source,
            projectName: typeof tab.projectName === 'string' ? tab.projectName : '未命名',
            fileName: typeof tab.fileName === 'string' ? tab.fileName : null,
            isDirty: Boolean(tab.isDirty),
          }))
      : []

    if (tabs.length === 0) tabs.push(fallback)
    const activeId = data.activeId && tabs.some((tab) => tab.id === data.activeId)
      ? data.activeId
      : tabs[0].id

    return { activeId, tabs }
  } catch {
    return { activeId: fallback.id, tabs: [fallback] }
  }
}

export const useDocumentStore = defineStore('document', () => {
  // =================== State ===================

  const persisted = loadPersisted()
  const tabs = ref<TabDocument[]>(persisted.tabs)
  const activeTabId = ref<string>(persisted.activeId ?? persisted.tabs[0].id)

  const activeTab = computed(() => tabs.value.find((tab) => tab.id === activeTabId.value) ?? tabs.value[0])

  /** 编辑器中的原始源码 */
  const source = ref<string>(activeTab.value.source)

  /** 程序化替换源码的版本号，用于通知编辑器刷新内容 */
  const sourceRevision = ref(0)

  /** 上一次成功解析的 PositionMap */
  const positionMap = ref<PositionMap | null>(null)

  /** 上一次成功渲染的 waveData（传给渲染引擎） */
  const waveData = ref<unknown>(null)

  /** 当前解析错误信息（null 表示无错误） */
  const parseError = ref<string | null>(null)

  /** 是否正在解析中 */
  const isParsing = ref(false)

  /** 输入格式：json / js-object */
  const sourceFormat = ref<'json' | 'js-object'>('json')

  /** 文件名（null 表示未保存的新文件） */
  const fileName = ref<string | null>(activeTab.value.fileName)

  /** 可编辑的项目名称（用于标题栏展示与导出文件名） */
  const projectName = ref<string>(activeTab.value.projectName)

  /** 是否有未保存的修改 */
  const isDirty = ref(activeTab.value.isDirty)

  // =================== Computed ===================

  /** 当前信号数量 */
  const signalCount = computed(() => positionMap.value?.signals.length ?? 0)

  /** 最大周期数 */
  const maxCycles = computed(() => {
    if (!positionMap.value) return 0
    return Math.max(0, ...positionMap.value.signals.map((signal) => signal.cycles.length))
  })

  /** 文档标题 */
  const title = computed(() => {
    const name = projectName.value
    return isDirty.value ? `${name} ●` : name
  })

  // =================== Actions ===================

  const debouncedParse = debounce((newSource: string) => {
    triggerParse(newSource)
  }, 300)

  function syncActiveTabMeta(): void {
    const tab = activeTab.value
    if (!tab) return
    tab.source = source.value
    tab.projectName = projectName.value
    tab.fileName = fileName.value
    tab.isDirty = isDirty.value
  }

  function persist(): void {
    syncActiveTabMeta()
    try {
      if (typeof localStorage === 'undefined') return
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        activeId: activeTabId.value,
        tabs: tabs.value,
      }))
    } catch {
      // 忽略存储异常
    }
  }

  /** 更新源码：立即写入状态，仅解析/渲染做防抖 */
  function updateSource(newSource: string): void {
    source.value = newSource
    isDirty.value = true
    persist()
    debouncedParse(newSource)
  }

  /** 程序化替换源码（应用模板等场景） */
  function replaceSource(newSource: string): void {
    source.value = newSource
    isDirty.value = true
    sourceRevision.value += 1
    persist()
    triggerParse(newSource)
  }

  /** 立即触发解析（不经过防抖） */
  function triggerParse(src: string): void {
    isParsing.value = true
    const result = parse(src)

    if (result.error || !result.positionMap) {
      parseError.value = result.error || '解析失败'
      // 保留上次成功的 positionMap 和 waveData（不清空预览）
    } else {
      parseError.value = null
      positionMap.value = result.positionMap
      waveData.value = result.waveData
      sourceFormat.value = result.positionMap.sourceFormat
    }

    isParsing.value = false
  }

  /** 初始化（加载默认内容） */
  function init(): void {
    triggerParse(source.value)
  }

  /** 打开文件内容 */
  function openFile(content: string, name: string): void {
    source.value = content
    fileName.value = name
    projectName.value = stripExtension(name)
    isDirty.value = false
    sourceRevision.value += 1
    persist()
    triggerParse(content)
  }

  /** 在新标签页中打开文件 */
  function openFileInNewTab(content: string, name: string): void {
    const tab = createTab()
    tab.source = content
    tab.fileName = name
    tab.projectName = stripExtension(name)
    tab.isDirty = false
    tabs.value.push(tab)
    switchToTab(tab.id)
  }

  /** 标记已保存 */
  function markSaved(name?: string): void {
    if (name) {
      fileName.value = name
      projectName.value = stripExtension(name)
    }
    isDirty.value = false
    persist()
  }

  /** 修改项目名称 */
  function setProjectName(name: string): void {
    const trimmed = name.trim()
    projectName.value = trimmed || '未命名'
    persist()
  }

  /** 新建标签页 */
  function addTab(): void {
    const tab = createTab()
    tabs.value.push(tab)
    switchToTab(tab.id)
  }

  /** 切换到指定标签页 */
  function switchToTab(id: string): void {
    if (id === activeTabId.value) return
    const target = tabs.value.find((tab) => tab.id === id)
    if (!target) return

    syncActiveTabMeta()
    activeTabId.value = id
    source.value = target.source
    projectName.value = target.projectName
    fileName.value = target.fileName
    isDirty.value = target.isDirty
    sourceRevision.value += 1

    persist()
    triggerParse(source.value)
  }

  /** 关闭指定标签页 */
  function closeTab(id: string): void {
    if (tabs.value.length <= 1) return
    const index = tabs.value.findIndex((tab) => tab.id === id)
    if (index === -1) return

    tabs.value.splice(index, 1)

    if (activeTabId.value === id) {
      const nextIndex = Math.min(index, tabs.value.length - 1)
      const next = tabs.value[nextIndex]
      activeTabId.value = next.id
      source.value = next.source
      projectName.value = next.projectName
      fileName.value = next.fileName
      isDirty.value = next.isDirty
      triggerParse(source.value)
    }

    persist()
  }

  return {
    // State
    tabs,
    activeTabId,
    source,
    sourceRevision,
    positionMap,
    waveData,
    parseError,
    isParsing,
    sourceFormat,
    fileName,
    projectName,
    isDirty,
    // Computed
    signalCount,
    maxCycles,
    title,
    // Actions
    updateSource,
    replaceSource,
    triggerParse,
    init,
    openFile,
    openFileInNewTab,
    markSaved,
    setProjectName,
    addTab,
    switchToTab,
    closeTab,
  }
})
