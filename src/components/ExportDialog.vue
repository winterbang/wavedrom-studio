<template>
  <div class="fixed inset-0 z-[1000] flex items-center justify-center bg-black/65 backdrop-blur-sm" @click.self="$emit('close')">
    <div class="flex max-w-[92vw] flex-col overflow-hidden rounded-md border border-[var(--color-border)] bg-[var(--color-header-bg)] shadow-2xl" style="width:500px">
      <div class="flex items-center justify-between border-b border-[var(--color-border)] px-5 py-3.5">
        <h3 class="text-[15px] font-semibold text-[var(--color-text)]">导出时序图</h3>
        <button class="cursor-pointer border-none bg-transparent p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text)]" @click="$emit('close')"><X :size="16" /></button>
      </div>

      <div class="flex flex-col gap-4 p-5">
        <div class="flex flex-col gap-2">
          <div class="text-sm font-semibold text-[var(--color-text)]">导出为矢量图 (SVG)</div>
          <div class="text-xs text-[var(--color-text-muted)]">无损缩放，适合嵌入 Word、Markdown 或设计文档</div>
          <div class="mt-1.5 flex justify-end gap-2.5">
            <button class="rounded border border-[var(--color-border)] bg-[var(--color-chip-bg)] px-3.5 py-1.5 text-xs text-[var(--color-text)] hover:bg-[var(--color-btn-hover)]" @click="copySvg">复制 SVG 代码</button>
            <button class="rounded border border-[var(--color-accent)] bg-[var(--color-accent)] px-3.5 py-1.5 text-xs font-semibold text-[#0d1117] hover:brightness-110" @click="downloadSvg">下载 SVG 文件</button>
          </div>
        </div>

        <div class="h-px bg-[var(--color-border)]" />

        <div class="flex flex-col gap-2">
          <div class="text-sm font-semibold text-[var(--color-text)]">导出为位图 (PNG)</div>
          <div class="text-xs text-[var(--color-text-muted)]">高清光栅图，适合 PPT 演讲和即时通讯分享</div>
          <div class="mt-1 flex items-center gap-3 text-[13px] text-[var(--color-text)]">
            <label>缩放分辨率：</label>
            <div class="flex gap-3">
              <label class="flex cursor-pointer items-center gap-1"><input type="radio" value="1" v-model="scale" /> 1x (标准)</label>
              <label class="flex cursor-pointer items-center gap-1"><input type="radio" value="2" v-model="scale" /> 2x (高清)</label>
              <label class="flex cursor-pointer items-center gap-1"><input type="radio" value="4" v-model="scale" /> 4x (超清)</label>
            </div>
          </div>
          <div class="mt-1.5 flex justify-end">
            <button class="rounded border border-[var(--color-accent)] bg-[var(--color-accent)] px-3.5 py-1.5 text-xs font-semibold text-[#0d1117] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50" :disabled="isExporting" @click="downloadPng">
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
import { X } from '@lucide/vue'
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

function getExportBaseName(): string {
  const raw = docStore.projectName || 'waveform'
  return raw.trim().replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, '_') || 'waveform'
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
  a.download = `${getExportBaseName()}.svg`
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
          a.download = `${getExportBaseName()}@${scaleFactor}x.png`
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
