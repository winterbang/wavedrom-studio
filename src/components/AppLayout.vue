<template>
  <div class="app-layout" ref="layoutRef">
    <!-- 波形预览区（上） -->
    <div
      class="pane pane--preview"
      :style="{ height: previewHeight + 'px' }"
    >
      <slot name="preview" />
    </div>

    <!-- 分隔条 -->
    <div
      class="divider"
      :class="{ 'divider--dragging': isDragging }"
      @mousedown="startDrag"
      @dblclick="resetSplit"
      title="拖拽调整比例 / 双击重置"
    >
      <div class="divider__handle" />
    </div>

    <!-- 代码编辑区（下） -->
    <div
      class="pane pane--editor"
      :style="{ height: editorHeight + 'px' }"
    >
      <slot name="editor" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'

const DIVIDER_HEIGHT = 8
const MIN_PANE_HEIGHT = 150
const DEFAULT_RATIO = 0.45 // 预览区占 45%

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

// =================== 拖拽逻辑 ===================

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
  // 持久化比例
  localStorage.setItem('ws-split-ratio', String(ratio.value))
}

function resetSplit(): void {
  ratio.value = DEFAULT_RATIO
  localStorage.removeItem('ws-split-ratio')
}

onMounted(() => {
  // 恢复上次保存的比例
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

<style scoped>
.app-layout {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--color-bg);
}

.pane {
  flex-shrink: 0;
  overflow: hidden;
  min-height: v-bind('MIN_PANE_HEIGHT + "px"');
}

.divider {
  flex-shrink: 0;
  height: 8px;
  background: var(--color-divider);
  cursor: row-resize;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.15s;
  user-select: none;
  position: relative;
  z-index: 10;
}

.divider:hover,
.divider--dragging {
  background: var(--color-divider-hover);
}

.divider__handle {
  width: 40px;
  height: 3px;
  border-radius: 2px;
  background: var(--color-divider-handle);
  transition: background 0.15s;
}

.divider:hover .divider__handle,
.divider--dragging .divider__handle {
  background: var(--color-accent);
}
</style>
