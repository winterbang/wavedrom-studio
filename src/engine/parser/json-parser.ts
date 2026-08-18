/**
 * JSON 格式解析器
 * 使用 json-source-map 保留精确的字节偏移信息
 */
import jsonSourceMap from 'json-source-map'
import type { PositionMap, SignalPosition, CyclePosition, NodeMarker } from './position-map'
import {
  buildTextRange,
  resolveEffectiveChars,
  makeSvgGroupId,
} from './position-map'
import { computeBrickLayout } from './brick-layout'

interface JsonPointerEntry {
  value: { line: number; column: number; pos: number }
  valueEnd: { line: number; column: number; pos: number }
  key?: { line: number; column: number; pos: number }
  keyEnd?: { line: number; column: number; pos: number }
}

/**
 * 解析严格 JSON 格式的 WaveJSON，返回 PositionMap
 */
export function parseJson(source: string): PositionMap {
  let parsed: { data: unknown; pointers: Record<string, JsonPointerEntry> }
  try {
    parsed = jsonSourceMap.parse(source)
  } catch {
    throw new Error('JSON 解析失败，请检查语法')
  }

  const data = parsed.data as Record<string, unknown>
  const pointers = parsed.pointers

  const signals: SignalPosition[] = []
  const signalArray = getSignalArray(data)

  signalArray.forEach((sig: unknown, signalIndex: number) => {
    if (!sig || typeof sig !== 'object') return
    const sigObj = sig as Record<string, unknown>

    const name = typeof sigObj.name === 'string' ? sigObj.name : ''
    const wave = typeof sigObj.wave === 'string' ? sigObj.wave : ''
    const period = typeof sigObj.period === 'number' ? sigObj.period : 1
    const phase = typeof sigObj.phase === 'number' ? sigObj.phase : 0

    if (!wave) return

    // 通过 json-source-map 的 pointer 找到 name/wave 字段的源码位置
    // pointer 格式示例: /signal/0/name, /signal/0/wave
    const signalPrefix = findSignalPointerPrefix(pointers, signalIndex)

    const namePointerKey = `${signalPrefix}/name`
    const wavePointerKey = `${signalPrefix}/wave`
    const nodePointerKey = `${signalPrefix}/node`

    const nameEntry = pointers[namePointerKey]
    const waveEntry = pointers[wavePointerKey]
    const nodeEntry = pointers[nodePointerKey]

    const nameRange = nameEntry
      ? buildTextRange(source, nameEntry.value.pos, nameEntry.valueEnd.pos)
      : buildTextRange(source, 0, 0)

    const waveRange = waveEntry
      ? buildTextRange(source, waveEntry.value.pos, waveEntry.valueEnd.pos)
      : buildTextRange(source, 0, 0)

    const nodeRange = nodeEntry
      ? buildTextRange(source, nodeEntry.value.pos, nodeEntry.valueEnd.pos)
      : null

    // wave 字符串值的起始偏移（跳过开头的引号）
    const waveStringStart = waveEntry ? waveEntry.value.pos + 1 : 0

    const effectiveChars = resolveEffectiveChars(wave)
    const brickLayout = computeBrickLayout(wave, period, phase)
    const cycles: CyclePosition[] = []
    const separatorOffsets: number[] = []
    const nodeMarkers: NodeMarker[] = []

    for (let i = 0; i < wave.length; i++) {
      const char = wave[i]
      // | 分隔符不生成独立周期，但记录其源码偏移用于高亮定位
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
        svgGroupId: makeSvgGroupId(signalIndex, brick.groupIndex),
        brickStart: brick.start,
        brickCount: brick.count,
      })
    }

    if (nodeEntry && typeof sigObj.node === 'string') {
      const nodeString = sigObj.node as string
      const nodeStringStart = nodeEntry.value.pos + 1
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
      signalIndex,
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

  return { sourceFormat: 'json', signals }
}

// =================== 私有工具函数 ===================

function getSignalArray(data: Record<string, unknown>): unknown[] {
  if (Array.isArray(data.signal)) return data.signal
  // WaveDrom 也支持顶层直接是数组
  if (Array.isArray(data)) return data as unknown as unknown[]
  return []
}

/**
 * 在 pointers 中找到第 signalIndex 个信号的 json-pointer 前缀
 * 处理信号数组可能包含字符串（分组标签）的情况
 */
function findSignalPointerPrefix(
  pointers: Record<string, JsonPointerEntry>,
  signalIndex: number
): string {
  // 尝试常见路径
  const candidates = [
    `/signal/${signalIndex}`,
    `/${signalIndex}`,
  ]
  for (const c of candidates) {
    if (pointers[`${c}/wave`] || pointers[`${c}/name`]) return c
  }
  return `/signal/${signalIndex}`
}
