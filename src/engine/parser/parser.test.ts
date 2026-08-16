import { describe, it, expect } from 'vitest'
import { parse } from './index'
import { resolveEffectiveChars } from './position-map'

describe('WaveJSON Parser & PositionMap', () => {
  it('应正确解析严格 JSON 格式', () => {
    const jsonStr = `{
  "signal": [
    { "name": "CLK", "wave": "p...." },
    { "name": "DATA", "wave": "x.=.x" }
  ]
}`
    const result = parse(jsonStr)
    expect(result.error).toBeUndefined()
    expect(result.positionMap).toBeDefined()
    expect(result.positionMap?.sourceFormat).toBe('json')
    expect(result.positionMap?.signals.length).toBe(2)

    const clk = result.positionMap?.signals[0]
    expect(clk?.signalName).toBe('CLK')
    expect(clk?.cycles.length).toBe(5)
    expect(clk?.cycles[0].char).toBe('p')
    expect(clk?.cycles[1].char).toBe('.')
    expect(clk?.cycles[1].effectiveChar).toBe('p')
  })

  it('应正确解析 JS 对象松散语法（单引号与无引号键名、注释）', () => {
    const jsStr = `{
  // 时钟与数据
  signal: [
    { name: 'CLK', wave: 'p...' },
    { name: 'DATA', wave: '0.1.' }
  ]
}`
    const result = parse(jsStr)
    expect(result.error).toBeUndefined()
    expect(result.positionMap).toBeDefined()
    expect(result.positionMap?.sourceFormat).toBe('js-object')
    expect(result.positionMap?.signals.length).toBe(2)

    const dataSig = result.positionMap?.signals[1]
    expect(dataSig?.signalName).toBe('DATA')
    expect(dataSig?.cycles.length).toBe(4)
    expect(dataSig?.cycles[2].char).toBe('1')
    expect(dataSig?.cycles[3].effectiveChar).toBe('1')
  })

  it('应正确计算有效波形字符（resolveEffectiveChars）', () => {
    expect(resolveEffectiveChars('p....')).toEqual(['p', 'p', 'p', 'p', 'p'])
    expect(resolveEffectiveChars('0.1.x.')).toEqual(['0', '0', '1', '1', 'x', 'x'])
    expect(resolveEffectiveChars('x.=.x')).toEqual(['x', 'x', '=', '=', 'x'])
  })

  it('应正确处理 period 和 phase 的视觉周期计算', () => {
    const jsonStr = `{
  "signal": [
    { "name": "SLOW_CLK", "wave": "p.", "period": 2, "phase": 0.5 }
  ]
}`
    const result = parse(jsonStr)
    expect(result.error).toBeUndefined()
    const slowClk = result.positionMap?.signals[0]
    expect(slowClk?.period).toBe(2)
    expect(slowClk?.phase).toBe(0.5)

    // sourceIndex 0 -> visualIndex: 0 * 2 + floor(0.5) = 0
    expect(slowClk?.cycles[0].visualIndex).toBe(0)
    // sourceIndex 1 -> visualIndex: 1 * 2 + floor(0.5) = 2
    expect(slowClk?.cycles[1].visualIndex).toBe(2)
  })

  it('应正确保留包含空行 {} 时的原始 signalIndex 下标', () => {
    const jsonWithBlank = `{
  "signal": [
    { "name": "clk", "wave": "p....." },
    { "name": "data", "wave": "x.=.x." },
    {},
    { "name": "ack", "wave": "1...0." }
  ]
}`
    const result = parse(jsonWithBlank)
    expect(result.error).toBeUndefined()
    expect(result.positionMap?.signals.length).toBe(3)

    const clk = result.positionMap?.signals[0]
    expect(clk?.signalName).toBe('clk')
    expect(clk?.signalIndex).toBe(0)

    const data = result.positionMap?.signals[1]
    expect(data?.signalName).toBe('data')
    expect(data?.signalIndex).toBe(1)

    const ack = result.positionMap?.signals[2]
    expect(ack?.signalName).toBe('ack')
    expect(ack?.signalIndex).toBe(3) // 原始索引为 3，正确跳过了空行索引 2
    expect(ack?.cycles[0].svgGroupId).toBe('ws-3-0')
  })
})
