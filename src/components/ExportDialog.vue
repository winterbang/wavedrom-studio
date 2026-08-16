<template>
  <div class="export-modal" @click.self="$emit('close')">
    <div class="export-dialog">
      <div class="dialog-header">
        <h3>导出时序图</h3>
        <button class="close-btn" @click="$emit('close')">✕</button>
      </div>

      <div class="dialog-body">
        <div class="export-section">
          <div class="section-title">导出为矢量图 (SVG)</div>
          <div class="section-desc">无损缩放，适合嵌入 Word、Markdown 或设计文档</div>
          <div class="action-row">
            <button class="btn btn-secondary" @click="copySvg">复制 SVG 代码</button>
            <button class="btn btn-primary" @click="downloadSvg">下载 SVG 文件</button>
          </div>
        </div>

        <div class="divider" />

        <div class="export-section">
          <div class="section-title">导出为位图 (PNG)</div>
          <div class="section-desc">高清光栅图，适合 PPT 演讲和即时通讯分享</div>
          <div class="form-row">
            <label>缩放分辨率：</label>
            <div class="radio-group">
              <label><input type="radio" value="1" v-model="scale" /> 1x (标准)</label>
              <label><input type="radio" value="2" v-model="scale" /> 2x (高清)</label>
              <label><input type="radio" value="4" v-model="scale" /> 4x (超清)</label>
            </div>
          </div>
          <div class="action-row">
            <button class="btn btn-primary" :disabled="isExporting" @click="downloadPng">
              {{ isExporting ? '生成中...' : '下载 PNG 图片' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useDocumentStore } from '../store/document'

const emit = defineEmits<{
  (e: 'close'): void
}>()

const docStore = useDocumentStore()
const scale = ref<string>('2')
const isExporting = ref(false)

function getSvgElement(): SVGSVGElement | null {
  return document.querySelector('#WaveDrom_Display_0 svg')
}

function getSvgString(): string {
  const svg = getSvgElement()
  if (!svg) return ''
  return new XMLSerializer().serializeToString(svg)
}

async function copySvg(): Promise<void> {
  const svgStr = getSvgString()
  if (!svgStr) {
    alert('暂无可导出的 SVG 内容')
    return
  }
  await navigator.clipboard.writeText(svgStr)
  alert('SVG 代码已复制到剪贴板！')
}

function downloadSvg(): void {
  const svgStr = getSvgString()
  if (!svgStr) {
    alert('暂无可导出的 SVG 内容')
    return
  }
  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = (docStore.fileName ? docStore.fileName.replace(/\.[^/.]+$/, '') : 'waveform') + '.svg'
  a.click()
  URL.revokeObjectURL(url)
  emit('close')
}

async function downloadPng(): Promise<void> {
  const svgEl = getSvgElement()
  if (!svgEl) {
    alert('暂无可导出的波形内容')
    return
  }

  isExporting.value = true

  try {
    const scaleFactor = parseInt(scale.value, 10) || 2
    const bbox = svgEl.getBoundingClientRect()
    const width = bbox.width * scaleFactor
    const height = bbox.height * scaleFactor

    const svgStr = new XMLSerializer().serializeToString(svgEl)
    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(svgBlob)

    const img = new Image()
    img.crossOrigin = 'anonymous'

    await new Promise<void>((resolve, reject) => {
      img.onload = () => {
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('无法创建 Canvas 2D 上下文'))
          return
        }

        // 背景填充纯白
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, width, height)
        ctx.drawImage(img, 0, 0, width, height)

        canvas.toBlob((blob) => {
          if (!blob) {
            reject(new Error('Canvas 转 PNG Blob 失败'))
            return
          }
          const pngUrl = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = pngUrl
          a.download = (docStore.fileName ? docStore.fileName.replace(/\.[^/.]+$/, '') : 'waveform') + `@${scaleFactor}x.png`
          a.click()
          URL.revokeObjectURL(pngUrl)
          resolve()
        }, 'image/png')
      }
      img.onerror = reject
      img.src = url
    })

    URL.revokeObjectURL(url)
    emit('close')
  } catch (err) {
    console.error('PNG 导出错误:', err)
    alert('导出 PNG 失败，请检查波形是否完整')
  } finally {
    isExporting.value = false
  }
}
</script>

<style scoped>
.export-modal {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.65);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  backdrop-filter: blur(2px);
}

.export-dialog {
  width: 500px;
  max-width: 92vw;
  background: var(--color-header-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.5);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.dialog-header {
  padding: 14px 20px;
  border-bottom: 1px solid var(--color-border);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.dialog-header h3 {
  font-size: 15px;
  font-weight: 600;
  color: var(--color-text);
}

.close-btn {
  background: transparent;
  border: none;
  color: var(--color-text-muted);
  cursor: pointer;
  font-size: 16px;
  padding: 4px;
}

.close-btn:hover {
  color: var(--color-text);
}

.dialog-body {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.export-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
}

.section-desc {
  font-size: 12px;
  color: var(--color-text-muted);
}

.form-row {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 13px;
  color: var(--color-text);
  margin-top: 4px;
}

.radio-group {
  display: flex;
  gap: 12px;
}

.radio-group label {
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 4px;
}

.action-row {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 6px;
}

.divider {
  height: 1px;
  background: var(--color-border);
}

.btn {
  padding: 6px 14px;
  font-size: 12px;
  border-radius: 4px;
  cursor: pointer;
  border: 1px solid var(--color-border);
  transition: all 0.15s;
}

.btn-secondary {
  background: var(--color-chip-bg);
  color: var(--color-text);
}

.btn-secondary:hover {
  background: var(--color-btn-hover);
  border-color: var(--color-text-muted);
}

.btn-primary {
  background: var(--color-accent);
  color: #0d1117;
  font-weight: 600;
  border-color: var(--color-accent);
}

.btn-primary:hover:not(:disabled) {
  filter: brightness(1.1);
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
