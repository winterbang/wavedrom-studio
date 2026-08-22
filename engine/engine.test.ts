import { describe, it, expect } from 'vitest'
import engine, { skins, renderAny } from './index'

describe('WaveDrom Engine 模块集成测试', () => {
  it('应成功导出预编译内置皮肤', () => {
    expect(skins).toBeDefined()
    expect(skins.default).toBeDefined()
    expect(skins.dark).toBeDefined()
    expect(skins.narrow).toBeDefined()
  })

  it('应成功使用 renderAny 生成波形 AST 结构', () => {
    const waveSource = {
      signal: [
        { name: 'clk', wave: 'p.....' },
        { name: 'req', wave: '0.1..0' },
      ],
      config: { hscale: 1 },
    }

    const ast = renderAny(0, waveSource, skins)
    expect(ast).toBeDefined()
    expect(Array.isArray(ast)).toBe(true)
    expect(ast[0]).toBe('svg')
    expect(ast[1]).toHaveProperty('class', 'WaveDrom')
  })

  it('engine 默认导出应包含核心渲染 API', () => {
    expect(typeof engine.renderWaveElement).toBe('function')
    expect(typeof engine.renderWaveForm).toBe('function')
    expect(typeof engine.renderAny).toBe('function')
    expect(typeof engine.processAll).toBe('function')
  })
})
