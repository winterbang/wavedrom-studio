export interface BrickRange {
  start: number
  count: number
  groupIndex: number
}

/**
 * 计算 wave 字符串每个源字符对应的 SVG brick 范围。
 *
 * WaveDrom 会把 "." 和 "|" 合并进相邻状态的重复计数，因此不能假设
 * 每个源字符固定占 period * 2 个 brick。这里按 WaveDrom 的
 * parseWaveLane 规则做等价计算。
 */
export function computeBrickLayout(
  wave: string,
  period: number,
  phase: number
): BrickRange[] {
  const extra = Math.max(0, period - 1)
  const bricksForGroup = (times: number) => times * 2 * (extra + 1)
  const chars = wave.split('')
  const layout: BrickRange[] = new Array(chars.length)

  let brickCursor = 0
  let idx = 0

  // 第一段：首字符会吸收紧随其后的 "." / "|"
  idx += 1
  let repeats = 1
  while (idx < chars.length && (chars[idx] === '.' || chars[idx] === '|')) {
    repeats += 1
    idx += 1
  }

  let groupStart = brickCursor
  let groupCount = bricksForGroup(repeats)
  const subCount = 2 * (extra + 1)
  for (let i = 0; i < idx; i += 1) {
    const start = groupStart + i * subCount
    layout[i] = { start, count: subCount, groupIndex: start }
  }
  brickCursor += groupCount

  // 后续段：当前字符会吸收其后的 "." / "|"
  while (idx < chars.length) {
    const startIdx = idx
    idx += 1
    repeats = 1
    while (idx < chars.length && (chars[idx] === '.' || chars[idx] === '|')) {
      repeats += 1
      idx += 1
    }

    groupStart = brickCursor
    groupCount = bricksForGroup(repeats)
    for (let i = startIdx; i < idx; i += 1) {
      const start = groupStart + (i - startIdx) * subCount
      layout[i] = { start, count: subCount, groupIndex: start }
    }
    brickCursor += groupCount
  }

  // WaveDrom 会按 phase 移除起始 brick，因此展示位置整体前移
  if (phase > 0) {
    for (const range of layout) {
      if (range) range.start = Math.max(0, range.start - phase)
    }
  }

  return layout
}
