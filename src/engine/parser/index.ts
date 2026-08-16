/**
 * 解析器统一入口
 * 自动识别 JSON / JS 对象格式，返回统一的 PositionMap
 */
import type { PositionMap } from './position-map'
import { parseJson } from './json-parser'
import { parseJsObject } from './js-parser'

export type { PositionMap, SignalPosition, CyclePosition, TextRange } from './position-map'

export interface ParseResult {
  positionMap: PositionMap
  /** 解析出的原始数据对象（传给渲染引擎） */
  waveData: unknown
  error?: undefined
}

export interface ParseError {
  positionMap?: undefined
  waveData?: undefined
  error: string
}

/**
 * 解析 WaveJSON 源码
 * 优先尝试严格 JSON，失败后降级到 JS 对象解析
 */
export function parse(source: string): ParseResult | ParseError {
  if (!source.trim()) {
    return { error: '内容为空' }
  }

  // 尝试严格 JSON 解析
  try {
    JSON.parse(source) // 快速预检
    const positionMap = parseJson(source)
    const waveData = JSON.parse(source)
    return { positionMap, waveData }
  } catch {
    // JSON 失败，尝试 JS 对象解析
  }

  try {
    const positionMap = parseJsObject(source)
    // 同时对 wave data 求值（用于渲染引擎）
    const waveData = evalJsWaveData(source)
    return { positionMap, waveData }
  } catch (e) {
    return { error: e instanceof Error ? e.message : '解析失败' }
  }
}

/**
 * 安全地将 JS 对象字符串转换为普通 JS 值（用于传给渲染引擎）
 * 使用 Function 构造器，比 eval 稍安全（限制了作用域访问）
 */
function evalJsWaveData(source: string): unknown {
  try {
    // eslint-disable-next-line no-new-func
    return new Function(`return (${source})`)()
  } catch (e) {
    throw new Error(`求值失败：${e instanceof Error ? e.message : String(e)}`)
  }
}
