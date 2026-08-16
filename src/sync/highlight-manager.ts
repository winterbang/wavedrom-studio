/**
 * 高亮管理器
 * 统一管理编辑器←→预览的高亮状态，防止循环触发
 */

export type HighlightSource = 'editor' | 'preview' | 'none'

class HighlightManager {
  private _source: HighlightSource = 'none'
  private _locked = false

  /** 当前高亮来源（防止循环触发） */
  get source(): HighlightSource {
    return this._source
  }

  /** 是否处于高亮更新中（防止重入） */
  get isLocked(): boolean {
    return this._locked
  }

  /**
   * 执行高亮操作，自动加锁防止重入
   */
  async withLock(source: HighlightSource, fn: () => void | Promise<void>): Promise<void> {
    if (this._locked) return
    this._locked = true
    this._source = source
    try {
      await fn()
    } finally {
      this._locked = false
      this._source = 'none'
    }
  }
}

export const highlightManager = new HighlightManager()
