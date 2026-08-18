<template>
  <div class="flex h-full w-full flex-col overflow-hidden bg-[var(--color-bg)]" ref="layoutRef">
    <div class="shrink-0 overflow-hidden" :style="{ height: previewHeight + 'px' }">
      <slot name="preview" />
    </div>

    <div
      class="relative z-10 flex h-2 shrink-0 cursor-row-resize select-none items-center justify-center bg-[var(--color-divider)] transition-colors hover:bg-[var(--color-divider-hover)]"
      :class="{ 'bg-[var(--color-divider-hover)]': isDragging }"
      title="拖拽调整比例 / 双击重置"
      @mousedown="startDrag"
      @dblclick="resetSplit"
    >
      <div class="h-[3px] w-10 rounded bg-[var(--color-divider-handle)]" :class="{ 'bg-[var(--color-accent)]': isDragging }" />
    </div>

    <div class="shrink-0 overflow-hidden" :style="{ height: editorHeight + 'px' }">
      <slot name="editor" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'

const DIVIDER_HEIGHT = 8
const MIN_PANE_HEIGHT = 150
const DEFAULT_RATIO = 0.45

const layoutRef = ref<HTMLElement | null>(null)
const ratio = ref(DEFAULT_RATIO)
const isDragging = ref(false)

const totalHeight = computed(() => {
  if (!layoutRef.value) return 600
  return layoutRef.value.clientHeight - DIVIDER_HEIGHT
})

const previewHeight = computed(() =>
  Math.max(MIN_PANE_HEIGHT, Math.round(totalHeight.value * ratio.value))
)

const editorHeight = computed(() =>
  Math.max(MIN_PANE_HEIGHT, totalHeight.value - previewHeight.value)
)

let dragStartY = 0
let dragStartRatio = 0

function startDrag(e: MouseEvent): void {
  isDragging.value = true
  dragStartY = e.clientY
  dragStartRatio = ratio.value
  e.preventDefault()
  window.addEventListener('mousemove', onMouseMove)
  window.addEventListener('mouseup', stopDrag)
}

function onMouseMove(e: MouseEvent): void {
  if (!isDragging.value || !layoutRef.value) return
  const delta = e.clientY - dragStartY
  const total = totalHeight.value
  if (total <= 0) return

  const newPreviewH = Math.round(dragStartRatio * total + delta)
  const clampedPreviewH = Math.max(MIN_PANE_HEIGHT, Math.min(total - MIN_PANE_HEIGHT, newPreviewH))
  ratio.value = clampedPreviewH / total
}

function stopDrag(): void {
  if (!isDragging.value) return
  isDragging.value = false
  window.removeEventListener('mousemove', onMouseMove)
  window.removeEventListener('mouseup', stopDrag)
  localStorage.setItem('ws-split-ratio', String(ratio.value))
}

function resetSplit(): void {
  ratio.value = DEFAULT_RATIO
  localStorage.removeItem('ws-split-ratio')
}

onMounted(() => {
  const saved = localStorage.getItem('ws-split-ratio')
  if (saved) {
    const v = parseFloat(saved)
    if (!isNaN(v) && v > 0.1 && v < 0.9) ratio.value = v
  }
})

onUnmounted(() => {
  window.removeEventListener('mousemove', onMouseMove)
  window.removeEventListener('mouseup', stopDrag)
})
</script>
