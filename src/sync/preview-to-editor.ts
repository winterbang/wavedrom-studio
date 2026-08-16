/**
 * 预览图 → 编辑器高亮
 * 监听 SVG 元素 hover/click，通过 data-* 属性反查 PositionMap，高亮编辑器
 */
import type * as Monaco from 'monaco-editor'
import type { PositionMap } from '../engine/parser/position-map'
import { highlightManager } from './highlight-manager'
import { debounce } from '../utils/debounce'

// Monaco Decoration 集合 ID
let hoverDecorations: string[] = []
let clickDecorations: string[] = []

/**
 * 绑定预览图 SVG → 编辑器高亮
 */
export function bindPreviewToEditor(
  previewContainer: Element,
  getEditor: () => Monaco.editor.IStandaloneCodeEditor | null,
  getPositionMap: () => PositionMap | null
): () => void {
  // Hover 高亮（100ms 防抖）
  const onMouseMove = debounce((e: Event) => {
    if (highlightManager.source === 'editor') return
    const target = (e as MouseEvent).target as Element | null
    if (!target) return

    const cycleEl = target.closest('.wave-cycle') as Element | null
    if (!cycleEl) {
      clearHoverDecoration(getEditor())
      return
    }

    highlightManager.withLock('preview', () => {
      const editor = getEditor()
      const posMap = getPositionMap()
      if (!editor || !posMap) return

      const signalName = cycleEl.getAttribute('data-signal-name') ?? ''
      const signalIndexStr = cycleEl.getAttribute('data-signal-index')
      const signalIndex = signalIndexStr !== null ? Number(signalIndexStr) : -1
      const cycleSource = Number(cycleEl.getAttribute('data-cycle-source') ?? '-1')

      if (cycleSource < 0) return

      const result = findRangeBySignalAndCycle(posMap, signalIndex, signalName, cycleSource)
      if (!result) return

      applyHoverDecoration(editor, result.startLine, result.startColumn, result.endColumn)
      showTooltip(cycleEl, signalName, cycleSource, cycleEl.getAttribute('data-char') ?? '?')
    })
  }, 100)

  // Click → 移动光标（持久高亮）
  const onClick = (e: Event) => {
    const target = (e as MouseEvent).target as Element | null
    if (!target) return
    const cycleEl = target.closest('.wave-cycle') as Element | null
    if (!cycleEl) return

    const editor = getEditor()
    const posMap = getPositionMap()
    if (!editor || !posMap) return

    const signalName = cycleEl.getAttribute('data-signal-name') ?? ''
    const signalIndexStr = cycleEl.getAttribute('data-signal-index')
    const signalIndex = signalIndexStr !== null ? Number(signalIndexStr) : -1
    const cycleSource = Number(cycleEl.getAttribute('data-cycle-source') ?? '-1')
    if (cycleSource < 0) return

    const result = findRangeBySignalAndCycle(posMap, signalIndex, signalName, cycleSource)
    if (!result) return

    // 移动光标到对应字符
    editor.setPosition({ lineNumber: result.startLine, column: result.startColumn })
    editor.revealPositionInCenterIfOutsideViewport({
      lineNumber: result.startLine,
      column: result.startColumn,
    })
    editor.focus()

    // 持久高亮
    applyClickDecoration(editor, result.startLine, result.startColumn, result.endColumn)
  }

  const onMouseLeave = () => {
    clearHoverDecoration(getEditor())
    removeTooltip()
  }

  previewContainer.addEventListener('mousemove', onMouseMove)
  previewContainer.addEventListener('click', onClick)
  previewContainer.addEventListener('mouseleave', onMouseLeave)

  // 返回清理函数
  return () => {
    previewContainer.removeEventListener('mousemove', onMouseMove)
    previewContainer.removeEventListener('click', onClick)
    previewContainer.removeEventListener('mouseleave', onMouseLeave)
    removeTooltip()
  }
}

// =================== Decoration 操作 ===================

function applyHoverDecoration(
  editor: Monaco.editor.IStandaloneCodeEditor,
  line: number,
  startCol: number,
  endCol: number
): void {
  const model = editor.getModel()
  if (!model) return

  hoverDecorations = editor.deltaDecorations(hoverDecorations, [
    {
      range: { startLineNumber: line, startColumn: startCol, endLineNumber: line, endColumn: endCol },
      options: {
        inlineClassName: 'wave-hover-decoration',
        stickiness: 1, // NeverGrowsWhenTypingAtEdges
      },
    },
  ])
}

function applyClickDecoration(
  editor: Monaco.editor.IStandaloneCodeEditor,
  line: number,
  startCol: number,
  endCol: number
): void {
  const model = editor.getModel()
  if (!model) return

  clickDecorations = editor.deltaDecorations(clickDecorations, [
    {
      range: { startLineNumber: line, startColumn: startCol, endLineNumber: line, endColumn: endCol },
      options: {
        inlineClassName: 'wave-click-decoration',
        stickiness: 1,
      },
    },
  ])
}

function clearHoverDecoration(editor: Monaco.editor.IStandaloneCodeEditor | null): void {
  if (!editor || hoverDecorations.length === 0) return
  hoverDecorations = editor.deltaDecorations(hoverDecorations, [])
}

export function clearAllDecorations(editor: Monaco.editor.IStandaloneCodeEditor | null): void {
  if (!editor) return
  if (hoverDecorations.length > 0) {
    hoverDecorations = editor.deltaDecorations(hoverDecorations, [])
  }
  if (clickDecorations.length > 0) {
    clickDecorations = editor.deltaDecorations(clickDecorations, [])
  }
  removeTooltip()
}

// =================== Tooltip (单例模式) ===================

let tooltipEl: HTMLElement | null = null

function getOrCreateTooltip(): HTMLElement {
  if (!tooltipEl) {
    tooltipEl = document.createElement('div')
    tooltipEl.className = 'wave-tooltip'
    tooltipEl.style.cssText = 'position:fixed;display:none;z-index:9999;pointer-events:none;'
    document.body.appendChild(tooltipEl)
  }
  return tooltipEl
}

function showTooltip(target: Element, signalName: string, cycleIndex: number, char: string): void {
  const el = getOrCreateTooltip()
  const rect = target.getBoundingClientRect()

  el.innerHTML = `
    <span class="wave-tooltip__signal">${escapeHtml(signalName)}</span>
    <span class="wave-tooltip__sep">·</span>
    <span>第 ${cycleIndex + 1} 周期</span>
    <span class="wave-tooltip__sep">·</span>
    <span class="wave-tooltip__char">${escapeHtml(char)}</span>
  `
  el.style.left = `${rect.left + rect.width / 2}px`
  el.style.top = `${rect.top - 8}px`
  el.style.transform = 'translate(-50%, -100%)'
  el.style.display = 'flex'
}

function removeTooltip(): void {
  if (tooltipEl) {
    tooltipEl.style.display = 'none'
  }
}

function escapeHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

// =================== PositionMap 查询 ===================

interface CycleRange {
  startLine: number
  startColumn: number
  endColumn: number
  sourceOffset: number
}

function findRangeBySignalAndCycle(
  posMap: PositionMap,
  signalIndex: number,
  signalName: string,
  cycleSourceIndex: number
): CycleRange | null {
  // 优先通过 signalIndex 绝对匹配（即使中间有空行或同名信号也绝对准确）
  let targetSignal = posMap.signals.find((s) => s.signalIndex === signalIndex)
  if (!targetSignal && signalName) {
    targetSignal = posMap.signals.find((s) => s.signalName === signalName)
  }
  if (!targetSignal) return null

  const cycle = targetSignal.cycles.find((c) => c.sourceIndex === cycleSourceIndex)
  if (!cycle) return null

  return {
    startLine: targetSignal.waveRange.startLine,
    startColumn: targetSignal.waveRange.startColumn + cycle.sourceIndex + 1, // +1 跳过引号
    endColumn: targetSignal.waveRange.startColumn + cycle.sourceIndex + 2,
    sourceOffset: cycle.sourceOffset,
  }
}
