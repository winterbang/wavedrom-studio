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
      const cycleSource = Number(cycleEl.getAttribute('data-cycle-source') ?? '-1')

      if (cycleSource < 0) return

      const result = findRangeBySignalAndCycle(posMap, signalName, cycleSource)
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
    const cycleSource = Number(cycleEl.getAttribute('data-cycle-source') ?? '-1')
    if (cycleSource < 0) return

    const result = findRangeBySignalAndCycle(posMap, signalName, cycleSource)
    if (!result) return

    // 移动光标到对应位置
    editor.setPosition({ lineNumber: result.startLine, column: result.startColumn + 1 })
    editor.revealPositionInCenterIfOutsideViewport({
      lineNumber: result.startLine,
      column: result.startColumn + 1,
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
      range: { startLineNumber: line, startColumn: startCol + 1, endLineNumber: line, endColumn: endCol + 1 },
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
      range: { startLineNumber: line, startColumn: startCol + 1, endLineNumber: line, endColumn: endCol + 1 },
      options: {
        inlineClassName: 'wave-click-decoration',
        stickiness: 1,
      },
    },
  ])
}

function clearHoverDecoration(editor: Monaco.editor.IStandaloneCodeEditor | null): void {
  if (!editor) return
  hoverDecorations = editor.deltaDecorations(hoverDecorations, [])
}

// =================== Tooltip ===================

let tooltipEl: HTMLElement | null = null

function showTooltip(target: Element, signalName: string, cycleIndex: number, char: string): void {
  removeTooltip()
  const rect = target.getBoundingClientRect()
  tooltipEl = document.createElement('div')
  tooltipEl.className = 'wave-tooltip'
  tooltipEl.innerHTML = `
    <span class="wave-tooltip__signal">${escapeHtml(signalName)}</span>
    <span class="wave-tooltip__sep">·</span>
    <span>第 ${cycleIndex + 1} 周期</span>
    <span class="wave-tooltip__sep">·</span>
    <span class="wave-tooltip__char">${escapeHtml(char)}</span>
  `
  tooltipEl.style.cssText = `
    position: fixed;
    left: ${rect.left + rect.width / 2}px;
    top: ${rect.top - 8}px;
    transform: translate(-50%, -100%);
    z-index: 9999;
  `
  document.body.appendChild(tooltipEl)
}

function removeTooltip(): void {
  if (tooltipEl) {
    tooltipEl.remove()
    tooltipEl = null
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
  signalName: string,
  cycleSourceIndex: number
): CycleRange | null {
  for (const signal of posMap.signals) {
    if (signal.signalName !== signalName) continue
    const cycle = signal.cycles.find((c) => c.sourceIndex === cycleSourceIndex)
    if (!cycle) continue
    return {
      startLine: signal.waveRange.startLine,
      startColumn: signal.waveRange.startColumn + cycle.sourceIndex + 1, // +1 跳过引号
      endColumn: signal.waveRange.startColumn + cycle.sourceIndex + 2,
      sourceOffset: cycle.sourceOffset,
    }
  }
  return null
}
