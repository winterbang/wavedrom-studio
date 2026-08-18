/**
 * 编辑器 → 预览图高亮
 * 监听 Monaco 光标位置，查询 PositionMap，高亮对应 SVG 元素
 */
import type * as Monaco from 'monaco-editor'
import type { PositionMap, CyclePosition, SignalPosition } from '../engine/parser/position-map'
import { highlightManager } from './highlight-manager'
import { debounce } from '../utils/debounce'

const HIGHLIGHT_CLASS = 'wave-cycle--editor-active'
const SIGNAL_HIGHLIGHT_CLASS = 'wavelane--editor-active'

/** 当前活跃的高亮元素（用于清除） */
let activeElements: Element[] = []

/**
 * 主动触发一次编辑器当前光标到预览图的高亮
 * 在波形重新渲染后调用，避免增删字符后高亮丢失
 */
export function triggerEditorHighlight(
  editor: Monaco.editor.IStandaloneCodeEditor | null,
  getPositionMap: () => PositionMap | null,
  getPreviewContainer: () => Element | null
): void {
  if (!editor) return
  if (highlightManager.source === 'preview') return

  highlightManager.withLock('editor', () => {
    const posMap = getPositionMap()
    const container = getPreviewContainer()
    if (!posMap || !container) {
      clearHighlights(container)
      return
    }

    const model = editor.getModel()
    const position = editor.getPosition()
    if (!model || !position) return

    const offset = model.getOffsetAt(position)
    const match = findCycleByOffset(posMap, offset)

    clearHighlights(container)

    if (!match) return

    if (match.type === 'cycle') {
      highlightCycle(container, match.cycle)
    } else if (match.type === 'signal') {
      highlightSignal(container, match.signal)
    } else if (match.type === 'node') {
      highlightNode(container, match.nodeId)
    }
  })
}

/**
 * 绑定编辑器光标事件 → 预览高亮
 *
 * @param editor - Monaco 编辑器实例
 * @param getPositionMap - 获取当前 PositionMap 的函数
 * @param getPreviewContainer - 获取预览 SVG 容器的函数
 */
export function bindEditorToPreview(
  editor: Monaco.editor.IStandaloneCodeEditor,
  getPositionMap: () => PositionMap | null,
  getPreviewContainer: () => Element | null
): Monaco.IDisposable {
  const handler = debounce(() => {
    triggerEditorHighlight(editor, getPositionMap, getPreviewContainer)
  }, 50)

  return editor.onDidChangeCursorPosition(handler)
}

/** 清除所有高亮 */
function clearHighlights(container: Element | null): void {
  activeElements.forEach((el) => {
    el.classList.remove(HIGHLIGHT_CLASS, SIGNAL_HIGHLIGHT_CLASS)
  })
  activeElements = []

  if (container) {
    container.querySelectorAll(`.${HIGHLIGHT_CLASS}`).forEach((el) => {
      el.classList.remove(HIGHLIGHT_CLASS)
    })
    container.querySelectorAll(`.${SIGNAL_HIGHLIGHT_CLASS}`).forEach((el) => {
      el.classList.remove(SIGNAL_HIGHLIGHT_CLASS)
    })
  }
}

/** 高亮单个周期 */
function highlightCycle(
  container: Element,
  cycle: CyclePosition
): void {
  // 通过 data-wave-id 定位 SVG 元素
  const el = container.querySelector(`[data-wave-id="${cycle.svgGroupId}"]`)
  if (el) {
    el.classList.add(HIGHLIGHT_CLASS)
    activeElements.push(el)
  }
}

/** 高亮整条信号（光标在 name 字段时） */
function highlightSignal(container: Element, signal: SignalPosition): void {
  const laneEl = container.querySelector(`[data-signal-index="${signal.signalIndex}"]`)
  if (laneEl) {
    laneEl.classList.add(SIGNAL_HIGHLIGHT_CLASS)
    activeElements.push(laneEl)
  }
}

/** 高亮 node 边沿对应的竖线 brick */
function highlightNode(container: Element, nodeId: string): void {
  const el = container.querySelector(`[data-node-id="${nodeId}"]`)
  if (el) {
    el.classList.add(HIGHLIGHT_CLASS)
    activeElements.push(el)
  }
}

// =================== 位置查找逻辑 ===================

type FindResult =
  | { type: 'cycle'; cycle: CyclePosition; signal: SignalPosition }
  | { type: 'signal'; signal: SignalPosition }
  | { type: 'node'; nodeId: string }
  | null

/**
 * 根据源码偏移量找到对应的信号/周期
 */
function findCycleByOffset(posMap: PositionMap, offset: number): FindResult {
  for (const signal of posMap.signals) {
    // 检查是否在 name 字段字符串内容中（跳过两端引号）
    if (
      offset >= signal.nameRange.startOffset + 1 &&
      offset < signal.nameRange.endOffset - 1
    ) {
      return { type: 'signal', signal }
    }

    // 光标在 node 边沿标记上时，高亮同拍子的波形线
    const nodeMarker = signal.nodeMarkers.find((marker) => marker.sourceOffset === offset)
    if (nodeMarker) {
      return { type: 'node', nodeId: `ws-node-${signal.signalIndex}-${nodeMarker.sourceIndex}` }
    }

    // wave 字符串值的内容范围（去掉两端引号）
    const waveContentStart = signal.waveRange.startOffset + 1
    const waveContentEnd = signal.waveRange.endOffset - 1

    // 光标在结尾引号处或范围外时不高亮
    if (offset < waveContentStart || offset >= waveContentEnd) continue

    // 只高亮光标正对字符对应的节拍
    const exact = signal.cycles.find((cycle) => cycle.sourceOffset === offset)
    if (exact) return { type: 'cycle', cycle: exact, signal }
  }
  return null
}
