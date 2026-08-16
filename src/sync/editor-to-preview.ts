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
  const handler = debounce((e: Monaco.editor.ICursorPositionChangedEvent) => {
    if (highlightManager.source === 'preview') return

    highlightManager.withLock('editor', () => {
      const posMap = getPositionMap()
      const container = getPreviewContainer()
      if (!posMap || !container) {
        clearHighlights(container)
        return
      }

      const model = editor.getModel()
      if (!model) return

      // Monaco 位置是 1-based
      const offset = model.getOffsetAt(e.position)
      const match = findCycleByOffset(posMap, offset)

      clearHighlights(container)

      if (!match) return

      if (match.type === 'cycle') {
        highlightCycle(container, match.cycle)
      } else if (match.type === 'signal') {
        highlightSignal(container, match.signal)
      }
    })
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

    // 确保高亮周期在视口内
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' })
  }
}

/** 高亮整条信号（光标在 name 字段时） */
function highlightSignal(container: Element, signal: SignalPosition): void {
  // 找到信号对应的 wavelane_N_0 元素
  const signalIndex = signal.cycles[0]?.svgGroupId.split('-')[1]
  if (!signalIndex) return

  const laneEl = container.querySelector(`[data-signal-index="${signalIndex}"]`)
  if (laneEl) {
    laneEl.classList.add(SIGNAL_HIGHLIGHT_CLASS)
    activeElements.push(laneEl)
  }
}

// =================== 位置查找逻辑 ===================

type FindResult =
  | { type: 'cycle'; cycle: CyclePosition; signal: SignalPosition }
  | { type: 'signal'; signal: SignalPosition }
  | null

/**
 * 根据源码偏移量找到对应的信号/周期
 */
function findCycleByOffset(posMap: PositionMap, offset: number): FindResult {
  for (const signal of posMap.signals) {
    // 检查是否在 name 字段范围内
    if (
      offset >= signal.nameRange.startOffset &&
      offset <= signal.nameRange.endOffset
    ) {
      return { type: 'signal', signal }
    }

    // 检查是否在 wave 字段范围内
    if (
      offset >= signal.waveRange.startOffset &&
      offset <= signal.waveRange.endOffset
    ) {
      // 在 wave 字符串中，找到对应的具体字符
      for (const cycle of signal.cycles) {
        if (offset === cycle.sourceOffset) {
          return { type: 'cycle', cycle, signal }
        }
      }
      // 偏移在 wave 范围内但没匹配到具体字符，返回最近的
      const nearest = signal.cycles.reduce<CyclePosition | null>((best, cycle) => {
        if (!best) return cycle
        return Math.abs(cycle.sourceOffset - offset) < Math.abs(best.sourceOffset - offset)
          ? cycle
          : best
      }, null)
      if (nearest) return { type: 'cycle', cycle: nearest, signal }
    }
  }
  return null
}
