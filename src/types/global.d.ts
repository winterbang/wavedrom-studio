declare module 'json-source-map' {
  export interface PointerEntry {
    value: { line: number; column: number; pos: number }
    valueEnd: { line: number; column: number; pos: number }
    key?: { line: number; column: number; pos: number }
    keyEnd?: { line: number; column: number; pos: number }
  }

  export interface ParseResult {
    data: unknown
    pointers: Record<string, PointerEntry>
  }

  export function parse(source: string): ParseResult
  export function stringify(data: unknown, replacer?: unknown, space?: number | string): { json: string; pointers: Record<string, PointerEntry> }
}

declare module '*?worker' {
  const workerConstructor: {
    new (): Worker
  }
  export default workerConstructor
}

interface Window {
  WaveDrom?: {
    renderWaveElement: (
      index: number,
      source: unknown,
      output: Element | null,
      skin: unknown,
      notFirstSignal?: boolean
    ) => void
    processAll: () => void
  }
  WaveSkin?: unknown
}
