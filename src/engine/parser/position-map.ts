// PositionMap：WaveJSON 源码位置 ↔ SVG 元素的双向映射表
// 这是双向高亮的核心数据结构

export interface TextRange {
  /** 字节偏移（用于 Monaco Decoration API） */
  startOffset: number
  endOffset: number
  /** 行列号（1-based，Monaco 格式） */
  startLine: number
  startColumn: number
  endLine: number
  endColumn: number
}

export interface CyclePosition {
  /** 在 wave 字符串中的字符索引（0-based），对应源码位置 */
  sourceIndex: number
  /**
   * 在渲染 SVG 中的视觉周期索引（考虑 period 倍数）
   * 换算：visualIndex = sourceIndex * period + Math.floor(phase)
   */
  visualIndex: number
  /** 原始波形字符（"0"/"1"/"p"/"." 等） */
  char: string
  /**
   * 实际生效字符：
   * - "." → 前一个非"."字符
   * - "|" → 间隔，特殊处理
   * - 其他 → 同 char
   */
  effectiveChar: string
  /** 该字符在整个源码字符串中的绝对字节偏移 */
  sourceOffset: number
  /** 对应 SVG <g> 元素的 data-wave-id（注入的标识符） */
  svgGroupId: string
  /** 在渲染 SVG 中对应的起始 brick 下标 */
  brickStart: number
  /** 该周期占用的 brick 数量 */
  brickCount: number
}

export interface NodeMarker {
  sourceIndex: number
  sourceOffset: number
  char: string
}

export interface SignalPosition {
  signalName: string
  /** 在原始 signal 数组中的绝对索引（包含空行/分组元素） */
  signalIndex: number
  /** "name" 字段值在源码中的文本范围 */
  nameRange: TextRange
  /** "wave" 字段整个字符串值在源码中的文本范围 */
  waveRange: TextRange
  /** 来自 period 字段，默认 1 */
  period: number
  /** 来自 phase 字段，默认 0 */
  phase: number
  cycles: CyclePosition[]
  /** wave 字符串中 | 分隔符的源码绝对偏移 */
  separatorOffsets: number[]
  /** "node" 字段值在源码中的文本范围 */
  nodeRange: TextRange | null
  /** node 字段中非 "." 标记对应的源码位置 */
  nodeMarkers: NodeMarker[]
}

export interface PositionMap {
  /** 记录解析来源，影响格式化行为 */
  sourceFormat: 'json' | 'js-object'
  signals: SignalPosition[]
}

// =================== 工具函数 ===================

/**
 * 将绝对字节偏移转换为行列号（1-based）
 */
export function offsetToLineCol(
  source: string,
  offset: number
): { line: number; column: number } {
  let line = 1
  let column = 1
  for (let i = 0; i < offset && i < source.length; i++) {
    if (source[i] === '\n') {
      line++
      column = 1
    } else {
      column++
    }
  }
  return { line, column }
}

/**
 * 构建单个 TextRange
 */
export function buildTextRange(
  source: string,
  startOffset: number,
  endOffset: number
): TextRange {
  const start = offsetToLineCol(source, startOffset)
  const end = offsetToLineCol(source, endOffset)
  return {
    startOffset,
    endOffset,
    startLine: start.line,
    startColumn: start.column,
    endLine: end.line,
    endColumn: end.column,
  }
}

/**
 * 计算 wave 字符串中每个字符的有效字符（处理 "." 延续逻辑）
 */
export function resolveEffectiveChars(wave: string): string[] {
  const result: string[] = []
  let lastEffective = 'x'
  for (const ch of wave) {
    if (ch === '.' || ch === '|') {
      result.push(ch === '|' ? '|' : lastEffective)
    } else {
      lastEffective = ch
      result.push(ch)
    }
  }
  return result
}

/**
 * 生成 SVG Group ID（用于 data-wave-id 属性注入）
 */
export function makeSvgGroupId(signalIndex: number, cycleVisual: number): string {
  return `ws-${signalIndex}-${cycleVisual}`
}
