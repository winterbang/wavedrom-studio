/**
 * WaveDrom Studio 内嵌渲染引擎
 *
 * 包装 wavedrom npm 包的渲染能力，并在渲染后注入 data-* 属性
 * 实现 SVG 元素 ↔ 波形字符 的精确映射
 *
 * 上游版本：wavedrom@3.6.2
 * 本地修改：渲染完成后注入 data-signal-name / data-cycle-source / data-cycle-visual
 */

import type { PositionMap } from '../parser/position-map'

// wavedrom 的类型声明（npm 包无类型，手写）
declare const WaveDrom: {
  renderWaveElement: (
    index: number,
    source: unknown,
    output: Element | null,
    skin: unknown,
    notFirstSignal?: boolean
  ) => void
  processAll: () => void
}

export interface RenderResult {
  svg: string
  /** 渲染时是否成功注入了 data-* 属性 */
  dataInjected: boolean
}

/**
 * 将 WaveJSON 数据渲染为带 data-* 属性的 SVG 字符串
 *
 * @param waveData - 解析后的 WaveJSON 对象（来自 parser）
 * @param positionMap - 位置映射表（用于注入精确的 cycle 索引）
 * @param containerId - 临时挂载的 DOM 容器 ID
 */
export function renderToSvg(
  waveData: unknown,
  positionMap: PositionMap,
  containerId = '__wavedrom_render__'
): RenderResult {
  // 创建临时容器
  let container = document.getElementById(containerId)
  if (!container) {
    container = document.createElement('div')
    container.id = containerId
    container.style.cssText = 'position:absolute;left:-9999px;top:-9999px;visibility:hidden'
    document.body.appendChild(container)
  }
  container.innerHTML = ''

  // 调用 wavedrom 渲染
  try {
    const waveDromLib = window.WaveDrom

    if (!waveDromLib) {
      throw new Error('WaveDrom 库未加载')
    }

    // 确保有 ID 便于 WaveDrom.RenderWaveForm(0, ..., prefix) 定位
    container.id = `${containerId}_0`
    waveDromLib.RenderWaveForm(0, waveData, `${containerId}_`)
  } catch (e) {
    console.error('[wavedrom-engine] 渲染失败:', e)
    return { svg: '', dataInjected: false }
  }

  // 注入 data-* 属性
  const dataInjected = injectDataAttributes(container, positionMap)

  const svgEl = container.querySelector('svg')
  const svg = svgEl ? svgEl.outerHTML : ''

  return { svg, dataInjected }
}

/**
 * 核心修改点：将 PositionMap 中的信号/周期信息注入到 SVG 元素的 data-* 属性
 *
 * wavedrom 生成的 SVG 结构：
 * <g id="wavelane_j_0">          ← 第 j 个信号
 *   <text>信号名</text>
 *   <g id="wavelane_draw_j_0">   ← 波形绘制容器
 *     <use xlink:href="#pclk" x="0"/>   ← 每个 brick（半周期）
 *     <use xlink:href="#nclk" x="20"/>
 *     ...
 *   </g>
 * </g>
 */
function injectDataAttributes(container: Element, positionMap: PositionMap): boolean {
  let injected = false

  positionMap.signals.forEach((signal) => {
    const rawIdx = signal.signalIndex
    // 找到对应的信号 <g> 元素（wavedrom 的命名规则）
    const laneEl = container.querySelector(`[id="wavelane_${rawIdx}_0"]`)
    if (!laneEl) return

    // 注入信号级属性
    laneEl.setAttribute('data-signal-name', signal.signalName)
    laneEl.setAttribute('data-signal-index', String(rawIdx))

    // 找到 wavelane_draw 元素（包含所有 use 元素）
    const drawEl = container.querySelector(`[id="wavelane_draw_${rawIdx}_0"]`)
    if (!drawEl) return

    // wavedrom 生成的每个 <use> 对应一个"半周期"（brick）
    // 一个完整的源码字符可能对应多个 brick（由 period 决定）
    // 我们按 visualIndex 注入，每组 brick 用一个包装 <g>
    injectCycleAttributes(drawEl, signal.cycles, signal.period, rawIdx, signal.signalName)
    injected = true
  })

  return injected
}

/**
 * 给波形绘制容器内的每个周期注入 data-* 属性
 * wavedrom 的 <use> 元素按 x 坐标排列，我们给每个周期组包一个 <g>
 */
function injectCycleAttributes(
  drawEl: Element,
  cycles: PositionMap['signals'][0]['cycles'],
  period: number,
  signalIndex: number,
  signalName: string
): void {
  const uses = Array.from(drawEl.querySelectorAll('use'))
  if (!uses.length) return

  // 每个源码字符对应 period * 2 个 brick（每个字符 2 个半周期 brick）
  const bricksPerSourceChar = Math.max(1, Math.round(period * 2))

  cycles.forEach((cycle, cycleIdx) => {
    const startBrick = cycleIdx * bricksPerSourceChar
    const endBrick = startBrick + bricksPerSourceChar

    const brickGroup = uses.slice(startBrick, endBrick)
    if (!brickGroup.length) return

    // 创建包装 <g>，注入 data-* 属性
    const wrapG = document.createElementNS('http://www.w3.org/2000/svg', 'g')
    wrapG.setAttribute('data-wave-id', cycle.svgGroupId)
    wrapG.setAttribute('data-signal-index', String(signalIndex))
    wrapG.setAttribute('data-signal-name', signalName)
    wrapG.setAttribute('data-cycle-source', String(cycle.sourceIndex))
    wrapG.setAttribute('data-cycle-visual', String(cycle.visualIndex))
    wrapG.setAttribute('data-char', cycle.char)
    wrapG.classList.add('wave-cycle')

    // 将 brick 元素移入包装 <g>
    const firstBrick = brickGroup[0]
    drawEl.insertBefore(wrapG, firstBrick)
    brickGroup.forEach((b) => wrapG.appendChild(b))
  })
}
