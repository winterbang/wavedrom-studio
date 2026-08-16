/**
 * 文档 Store
 * 管理 WaveJSON 内容、解析状态、渲染结果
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

export const useDocumentStore = defineStore('document', () => {
  // =================== State ===================

  /** 编辑器中的原始源码 */
  const source = ref<string>(DEFAULT_WAVEJSON)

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
  const fileName = ref<string | null>(null)

  /** 是否有未保存的修改 */
  const isDirty = ref(false)

  // =================== Computed ===================

  /** 当前信号数量 */
  const signalCount = computed(() => positionMap.value?.signals.length ?? 0)

  /** 最大周期数 */
  const maxCycles = computed(() => {
    if (!positionMap.value) return 0
    return Math.max(0, ...positionMap.value.signals.map((s) => s.cycles.length))
  })

  /** 文档标题 */
  const title = computed(() => {
    const name = fileName.value ?? '未命名'
    return isDirty.value ? `${name} ●` : name
  })

  // =================== Actions ===================

  /**
   * 更新源码（编辑器内容变化时调用）
   * 立即更新 source，300ms 防抖后触发解析
   */
  const updateSource = debounce((newSource: string) => {
    source.value = newSource
    isDirty.value = true
    triggerParse(newSource)
  }, 300)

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

  // Store 实例化时立即解析默认内容
  init()

  /** 打开文件内容 */
  function openFile(content: string, name: string): void {
    source.value = content
    fileName.value = name
    isDirty.value = false
    triggerParse(content)
  }

  /** 标记已保存 */
  function markSaved(name?: string): void {
    if (name) fileName.value = name
    isDirty.value = false
  }

  /** 新建文件 */
  function newFile(): void {
    source.value = DEFAULT_WAVEJSON
    fileName.value = null
    isDirty.value = false
    triggerParse(DEFAULT_WAVEJSON)
  }

  return {
    // State
    source,
    positionMap,
    waveData,
    parseError,
    isParsing,
    sourceFormat,
    fileName,
    isDirty,
    // Computed
    signalCount,
    maxCycles,
    title,
    // Actions
    updateSource,
    triggerParse,
    init,
    openFile,
    markSaved,
    newFile,
  }
})
