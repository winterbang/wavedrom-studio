export type JsonMLNode = [string, Record<string, unknown>, ...(JsonMLNode | string)[]]

export interface WaveLaneSignal {
  name?: string
  wave?: string
  data?: string | string[]
  period?: number
  phase?: number
  node?: string
  [key: string]: unknown
}

export interface WaveGroup {
  [index: number]: string | WaveLaneSignal | WaveGroup
  name?: string
}

export interface WaveData {
  signal?: (WaveLaneSignal | WaveGroup | string[])[]
  head?: Record<string, unknown>
  foot?: Record<string, unknown>
  config?: {
    skin?: string
    hscale?: number
    [key: string]: unknown
  }
  edge?: string[]
  [key: string]: unknown
}

export interface WaveSkinDictionary {
  [skinName: string]: unknown
}

export interface WaveDromEngine {
  renderWaveElement: (
    index: number,
    source: unknown,
    outputElement: Element | null,
    waveSkin?: unknown,
    notFirstSignal?: boolean
  ) => void
  renderWaveForm: (
    index: number,
    source: unknown,
    output: string | Element,
    notFirstSignal?: boolean,
    customSkin?: unknown
  ) => void
  renderAny: (
    index: number,
    source: unknown,
    waveSkin?: unknown,
    notFirstSignal?: boolean
  ) => JsonMLNode
  eva: (id: string) => unknown
  processAll: () => void
  skins: WaveSkinDictionary
  waveSkin: Record<string, unknown>
}
