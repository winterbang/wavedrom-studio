/**
 * WaveDrom Studio 核心渲染引擎封装
 * 直接引用 engine/wavedrom 源码并暴露现代 ESM / TypeScript 接口
 */

// 从官方 index 入口导入核心库
import * as rawWavedrom from './wavedrom/lib/index.js'

// 导入官方预编译皮肤
import * as skinDefault from './wavedrom/skins/default.js'
import * as skinDark from './wavedrom/skins/dark.js'
import * as skinLowkey from './wavedrom/skins/lowkey.js'
import * as skinNarrow from './wavedrom/skins/narrow.js'
import * as skinNarrower from './wavedrom/skins/narrower.js'
import * as skinNarrowerer from './wavedrom/skins/narrowerer.js'

import type { WaveSkinDictionary, JsonMLNode, WaveDromEngine } from './types'

function extractSkin(moduleObj: any, skinKey: string) {
  if (!moduleObj) return undefined
  return moduleObj[skinKey] || moduleObj.default?.[skinKey] || moduleObj.default || moduleObj
}

const lib: any = (rawWavedrom as any).default || rawWavedrom

/**
 * 汇总官方内置的所有皮肤字典
 */
export const skins: WaveSkinDictionary = {
  default: extractSkin(skinDefault, 'default'),
  dark: extractSkin(skinDark, 'dark'),
  lowkey: extractSkin(skinLowkey, 'lowkey'),
  narrow: extractSkin(skinNarrow, 'narrow'),
  narrower: extractSkin(skinNarrower, 'narrower'),
  narrowerer: extractSkin(skinNarrowerer, 'narrowerer'),
}

// 同步初始化全局 window.WaveSkin（兼容源码内潜在的回退引用）
if (typeof window !== 'undefined') {
  window.WaveSkin = skins as Record<string, unknown>
}

export const renderWaveElement = (lib.renderWaveElement || lib.default?.renderWaveElement) as (
  index: number,
  source: unknown,
  outputElement: Element | null,
  waveSkin?: unknown,
  notFirstSignal?: boolean
) => void

export const renderAny = (lib.renderAny || lib.default?.renderAny) as (
  index: number,
  source: unknown,
  waveSkin?: unknown,
  notFirstSignal?: boolean
) => JsonMLNode

export const processAll = (lib.processAll || lib.default?.processAll) as () => void

export const eva = (lib.eva || lib.default?.eva) as (id: string) => unknown

/**
 * 将 WaveJSON 渲染到指定 DOM 容器中
 *
 * @param index - 图形索引（默认为 0）
 * @param source - WaveJSON 源数据对象
 * @param output - 挂载目标，可以是 HTMLElement 实例或 DOM ID 前缀
 * @param notFirstSignal - 是否非首个信号
 * @param customSkin - 自定义皮肤（默认使用 skins 字典）
 */
export function renderWaveForm(
  index: number,
  source: unknown,
  output: string | Element,
  notFirstSignal?: boolean,
  customSkin?: unknown
): void {
  let targetElement: Element | null = null

  if (typeof output === 'string') {
    targetElement = document.getElementById(`${output}${index}`) || document.getElementById(output)
  } else {
    targetElement = output
  }

  if (!targetElement) {
    console.warn(`[WaveDrom Engine] 未找到挂载目标 DOM 元素:`, output)
    return
  }

  const effectiveSkin = customSkin || skins
  if (typeof window !== 'undefined') {
    window.WaveSkin = effectiveSkin as Record<string, unknown>
  }

  renderWaveElement(index, source, targetElement, effectiveSkin, notFirstSignal)
}

const engine: WaveDromEngine = {
  renderWaveElement,
  renderWaveForm,
  renderAny,
  eva,
  processAll,
  skins,
  waveSkin: skins as Record<string, unknown>,
}

export default engine
