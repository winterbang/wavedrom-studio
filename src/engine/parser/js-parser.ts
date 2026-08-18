/**
 * JS 对象格式解析器
 * 使用 acorn 保留 AST 位置信息，支持单引号、无引号键名、注释等
 */
import * as acorn from 'acorn'
import type { PositionMap, SignalPosition, CyclePosition, NodeMarker } from './position-map'
import {
  buildTextRange,
  resolveEffectiveChars,
  makeSvgGroupId,
} from './position-map'
import { computeBrickLayout } from './brick-layout'

type AcornNode = acorn.Node & Record<string, unknown>

/**
 * 解析 JS 对象格式的 WaveJSON，返回 PositionMap
 */
export function parseJsObject(source: string): PositionMap {
  // acorn 默认不支持注释，需要 onComment 收集
  // 包裹在括号中让 acorn 识别为表达式
  const wrapped = `(${source})`
  let ast: AcornNode

  try {
    ast = acorn.parse(wrapped, {
      ecmaVersion: 2020,
      sourceType: 'script',
      locations: true,     // 保留 loc 信息（行列）
      ranges: true,        // 保留 range 信息（字节偏移）
    }) as unknown as AcornNode
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e)
    throw new Error(`JS 对象解析失败：${msg}`)
  }

  // 提取顶层对象表达式
  const program = ast as unknown as { body: AcornNode[] }
  const exprStmt = program.body[0] as AcornNode
  const objectExpr = (exprStmt.expression ?? exprStmt) as AcornNode

  if (objectExpr.type !== 'ObjectExpression') {
    throw new Error('顶层必须是一个对象')
  }

  // 包裹时偏移了 1（左括号），所有偏移需要 -1 还原到原始位置
  const WRAP_OFFSET = 1

  const signals: SignalPosition[] = []
  const signalArray = getSignalArray(objectExpr)

  signalArray.forEach(({ value: sig, node: sigNode, rawIndex }) => {
    if (!sig || typeof sig !== 'object' || sigNode.type !== 'ObjectExpression') return

    const sigObj = sig as Record<string, unknown>
    const name = typeof sigObj.name === 'string' ? sigObj.name : ''
    const wave = typeof sigObj.wave === 'string' ? sigObj.wave : ''
    const period = typeof sigObj.period === 'number' ? sigObj.period : 1
    const phase = typeof sigObj.phase === 'number' ? sigObj.phase : 0

    if (!wave) return

    // 在 sigNode 属性中找 name/wave 的 AST 节点
    const props = (sigNode as AcornNode & { properties: AcornNode[] }).properties
    const nameProp = props.find((p: AcornNode) => getPropKeyName(p) === 'name')
    const waveProp = props.find((p: AcornNode) => getPropKeyName(p) === 'wave')
    const nodeProp = props.find((p: AcornNode) => getPropKeyName(p) === 'node')

    const nameValueNode = nameProp ? (nameProp.value as AcornNode) : null
    const waveValueNode = waveProp ? (waveProp.value as AcornNode) : null
    const nodeValueNode = nodeProp ? (nodeProp.value as AcornNode) : null

    const nameRange = nameValueNode
      ? buildTextRange(
          source,
          (nameValueNode.start as number) - WRAP_OFFSET,
          (nameValueNode.end as number) - WRAP_OFFSET
        )
      : buildTextRange(source, 0, 0)

    const waveRange = waveValueNode
      ? buildTextRange(
          source,
          (waveValueNode.start as number) - WRAP_OFFSET,
          (waveValueNode.end as number) - WRAP_OFFSET
        )
      : buildTextRange(source, 0, 0)

    const nodeRange = nodeValueNode
      ? buildTextRange(
          source,
          (nodeValueNode.start as number) - WRAP_OFFSET,
          (nodeValueNode.end as number) - WRAP_OFFSET
        )
      : null

    // wave 字符串值起始（跳过引号）
    const waveStringStart = waveValueNode
      ? (waveValueNode.start as number) - WRAP_OFFSET + 1
      : 0

    const effectiveChars = resolveEffectiveChars(wave)
    const brickLayout = computeBrickLayout(wave, period, phase)
    const cycles: CyclePosition[] = []
    const separatorOffsets: number[] = []
    const nodeMarkers: NodeMarker[] = []

    for (let i = 0; i < wave.length; i++) {
      const char = wave[i]
      if (char === '|') {
        separatorOffsets.push(waveStringStart + i)
        continue
      }

      const sourceIndex = i
      const sourceOffset = waveStringStart + i
      const brick = brickLayout[i]
      const visualIndex = Math.round(sourceIndex * period + Math.floor(phase))

      cycles.push({
        sourceIndex,
        visualIndex,
        char,
        effectiveChar: effectiveChars[i],
        sourceOffset,
        svgGroupId: makeSvgGroupId(rawIndex, brick.groupIndex),
        brickStart: brick.start,
        brickCount: brick.count,
      })
    }

    if (nodeValueNode && typeof sigObj.node === 'string') {
      const nodeString = sigObj.node as string
      const nodeStringStart = (nodeValueNode.start as number) - WRAP_OFFSET + 1
      for (let i = 0; i < nodeString.length; i += 1) {
        if (nodeString[i] !== '.') {
          nodeMarkers.push({
            sourceIndex: i,
            sourceOffset: nodeStringStart + i,
            char: nodeString[i],
          })
        }
      }
    }

    signals.push({
      signalName: name,
      signalIndex: rawIndex,
      nameRange,
      waveRange,
      period,
      phase,
      cycles,
      separatorOffsets,
      nodeRange,
      nodeMarkers,
    })
  })

  return { sourceFormat: 'js-object', signals }
}

// =================== 私有工具函数 ===================

/** 从 AST Property 节点提取键名 */
function getPropKeyName(prop: AcornNode): string {
  const key = prop.key as AcornNode
  if (!key) return ''
  if (key.type === 'Identifier') return key.name as string
  if (key.type === 'Literal') return String(key.value)
  return ''
}

/** 从 ObjectExpression AST 求值为普通 JS 对象（仅支持字面量） */
function evalObjectNode(node: AcornNode): Record<string, unknown> {
  if (node.type !== 'ObjectExpression') return {}
  const result: Record<string, unknown> = {}
  const properties = (node as AcornNode & { properties: AcornNode[] }).properties
  for (const prop of properties) {
    const key = getPropKeyName(prop)
    result[key] = evalNode(prop.value as AcornNode)
  }
  return result
}

function evalNode(node: AcornNode): unknown {
  if (!node) return undefined
  if (node.type === 'Literal') return node.value
  if (node.type === 'ObjectExpression') return evalObjectNode(node)
  if (node.type === 'ArrayExpression') {
    const elements = (node as AcornNode & { elements: AcornNode[] }).elements
    return elements.map(evalNode)
  }
  if (node.type === 'UnaryExpression' && node.operator === '-') {
    const val = evalNode(node.argument as AcornNode)
    return typeof val === 'number' ? -val : undefined
  }
  return undefined
}

interface SignalEntry {
  value: unknown
  node: AcornNode
  rawIndex: number
}

/**
 * 提取信号数组，同时保留每个元素的 AST 节点引用与原始数组下标
 */
function getSignalArray(
  rootNode: AcornNode
): SignalEntry[] {
  const properties = (rootNode as AcornNode & { properties: AcornNode[] }).properties
  const signalProp = properties.find((p) => getPropKeyName(p) === 'signal')
  if (!signalProp) return []

  const signalNode = signalProp.value as AcornNode
  if (signalNode.type !== 'ArrayExpression') return []

  const elements = (signalNode as AcornNode & { elements: AcornNode[] }).elements
  const results: SignalEntry[] = []

  elements.forEach((el, rawIndex) => {
    if (el && el.type === 'ObjectExpression') {
      results.push({ value: evalObjectNode(el), node: el, rawIndex })
    }
  })

  return results
}
